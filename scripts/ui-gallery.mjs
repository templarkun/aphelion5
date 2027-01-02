// Browser check of the Animations gallery (designer 2026-12-01), called by ui-smoke.mjs (group
// `gallery`); can also run alone: node scripts/ui-gallery.mjs [url] [outDir].
// The button beside Features opens it; every card has its three pictures; a played animation of each
// kind (gate, Mission intro, intro, kill, win on another mission, outro) comes back to the gallery.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

export async function galleryCheck(browser, url, out) {
  const fails = [];
  const errors = [];
  for (const [w, h] of [
    [1400, 900],
    [390, 844],
  ]) {
    const phone = w < 600;
    const name = phone ? "-phone" : "";
    const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    pg.on("pageerror", (e) => errors.push(e.message));
    pg.on("dialog", (d) => d.accept());
    await pg.addInitScript(() => {
      try {
        localStorage.setItem("aphelion5.intro", "off");
      } catch {}
      // Every picture the menu's background and sparks draw (they rest under a film, 2026-12-24).
      window.__menuDraws = 0;
      const own = CanvasRenderingContext2D.prototype.setTransform;
      CanvasRenderingContext2D.prototype.setTransform = function (...a) {
        if (/bf-ambient|bf-fx/.test(this.canvas.className)) window.__menuDraws++;
        return own.apply(this, a);
      };
    });
    await pg.goto(url);
    await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 15000 });
    // The button sits right after Features in the top bar.
    const beside = await pg.evaluate(() => document.querySelector("[data-action=open-features]")?.nextElementSibling?.getAttribute("data-action"));
    if (beside !== "open-animations") fails.push(`${w}: after Features comes ${beside}`);
    await pg.click("[data-action=open-animations]");
    await pg.waitForSelector("[data-page=animations] [data-anim-play]", { timeout: 10000 });
    await pg.waitForTimeout(600);
    const cards = await pg.$$eval("[data-anim-play]", (els) => els.map((e) => ({ id: e.dataset.animPlay, imgs: [...e.querySelectorAll(".ag-frame")].filter((i) => getComputedStyle(i).backgroundImage.startsWith("url(")).length })));
    const sections = await pg.$$eval("[data-gallery-section]", (els) => els.map((e) => e.dataset.gallerySection));
    const noPics = cards.filter((c) => c.imgs !== 3).map((c) => c.id);
    if (cards.length < 40 || noPics.length) fails.push(`${w}: ${cards.length} cards, without three pictures: ${noPics.join(",")}`);
    if (sections.join(",") !== "intros,victory,loss,wins,kills,salvage,effects") fails.push(`${w}: sections ${sections.join(",")}`);
    const sw = await pg.evaluate(() => document.documentElement.scrollWidth);
    if (sw > w) fails.push(`${w}: page ${sw} px wide`);
    await pg.screenshot({ path: `${out}/ui-gallery${name}.png` });
    // A chip scrolls its section into view.
    await pg.click("[data-gallery-jump=kills]");
    await pg.waitForTimeout(900);
    const killsTop = await pg.$eval("[data-gallery-section=kills]", (e) => e.getBoundingClientRect().top);
    if (killsTop < 0 || killsTop > h * 0.4) fails.push(`${w}: kills section at ${Math.round(killsTop)} px after its chip`);
    await pg.screenshot({ path: `${out}/ui-gallery-kills${name}.png` });

    const back = async (what, ms) => {
      const ok = await pg.waitForFunction(() => !document.querySelector("[data-page=animations] [data-busy]") && !document.querySelector(".gate, .cb-preview, .mi, .bf-intro, .ou"), null, { timeout: ms }).then(() => true, () => false);
      const there = await pg.locator("[data-page=animations]").isVisible();
      if (!ok || !there) fails.push(`${w}: ${what} did not come back to the gallery (${ok}, ${there})`);
      // The menu's background and sparks draw again.
      const from = await pg.evaluate(() => window.__menuDraws);
      const moving = await pg.waitForFunction((n) => window.__menuDraws > n + 8 && !document.documentElement.classList.contains("film-over") && getComputedStyle(document.querySelector("[data-page=animations] .bf-ambient")).display !== "none", from, { timeout: 6000 }).then(() => true, () => false);
      if (!moving) fails.push(`${w}: the menu stands still after ${what}`);
    };
    // While a film covers it, the menu draws nothing.
    const rests = async (what) => {
      const a = await pg.evaluate(() => window.__menuDraws);
      await pg.waitForTimeout(700);
      const b = await pg.evaluate(() => window.__menuDraws);
      if (b !== a) fails.push(`${w}: the menu drew ${b - a} pictures under ${what}`);
    };
    const play = async (id) => {
      const c = pg.locator(`[data-anim-play="${id}"]`);
      await c.scrollIntoViewIfNeeded();
      await c.click();
    };
    // The logo gate plays over the gallery.
    await play("logo-gate");
    if (!(await pg.waitForSelector(".gate", { timeout: 3000 }).then(() => true, () => false))) fails.push(`${w}: no gate`);
    await back("the gate", 8000);
    // A kill on its made-up Field, then back.
    const killId = phone ? "kill-betaCryo" : "kill-alphaTether";
    await play(killId);
    if (!(await pg.waitForSelector(".cb-preview[data-celebration-preview=kill]", { timeout: 4000 }).then(() => true, () => false))) fails.push(`${w}: ${killId} not shown`);
    await rests(killId);
    await back(killId, 20000);
    if (!phone) {
      // The Mission intro.
      await play("mission-intro");
      if (!(await pg.waitForSelector(".mi", { timeout: 12000 }).then(() => true, () => false))) fails.push(`${w}: no Mission intro`);
      await rests("the Mission intro");
      await back("the Mission intro", 15000);
      // A win played on a Salvage mission.
      await pg.click("[data-win-on=Salvage]");
      await play("win-perimeterSweep");
      const omega = await pg.waitForSelector(".cb-preview", { timeout: 4000 }).then((e) => e.getAttribute("data-omega"), () => "");
      if (omega !== "Salvage") fails.push(`${w}: win played on ${omega}`);
      await back("the win", 20000);
    }
    // An intro, skipped with two taps.
    await play(phone ? "intro-intro2" : "intro-intro1");
    const style = await pg.waitForSelector(".bf-intro", { timeout: 4000 }).then((e) => e.getAttribute("data-intro-style"), () => "");
    if (style !== (phone ? "intro2" : "intro1")) fails.push(`${w}: intro style ${style}`);
    await rests("the intro");
    await pg.waitForTimeout(500);
    await pg.mouse.click(w / 2, h / 2);
    await pg.waitForTimeout(150);
    await pg.mouse.click(w / 2, h / 2);
    await back("the intro", 6000);
    if (!phone) {
      // The capital ship intro as first made, kept for comparison (designer 2026-12-24).
      await play("intro-intro2-first");
      if (!(await pg.waitForSelector(".bf-intro[data-intro-style=intro2]", { timeout: 4000 }).then(() => true, () => false))) fails.push(`${w}: no first version of the intro`);
      await pg.waitForTimeout(1200);
      await pg.mouse.click(w / 2, h / 2);
      await pg.waitForTimeout(150);
      await pg.mouse.click(w / 2, h / 2);
      await back("the first version of the intro", 6000);
    }
    if (!phone) {
      // Void Seal as first made, kept for comparison (designer 2026-12-24).
      await play("outro-voidseal-first");
      if (!(await pg.waitForSelector(".ou[data-outro=voidseal]", { timeout: 5000 }).then(() => true, () => false))) fails.push(`${w}: no first version of Void Seal`);
      await pg.waitForTimeout(1500);
      await pg.mouse.click(w / 2, h / 3);
      await pg.waitForTimeout(150);
      await pg.mouse.click(w / 2, h / 3);
      const r1 = pg.locator("[data-action=outro-return]");
      await r1.waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
      await pg.waitForTimeout(1200);
      await r1.click().catch(() => {});
      await back("the first version of Void Seal", 10000);
    }
    // An outro: skipped to its Debrief, whose button says Gallery and goes back there through the gate.
    await play(phone ? "outro-withdrawal" : "outro-starchart");
    await pg.waitForSelector(".ou", { timeout: 5000 }).catch(() => {});
    await rests("the outro");
    await pg.waitForTimeout(800);
    await pg.mouse.click(w / 2, h / 3);
    await pg.waitForTimeout(150);
    await pg.mouse.click(w / 2, h / 3);
    const ret = pg.locator("[data-action=outro-return]");
    await ret.waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
    await pg.waitForTimeout(1200);
    const label = ((await ret.textContent().catch(() => "")) ?? "").trim();
    if (label !== "Return to Gallery") fails.push(`${w}: outro button "${label}"`);
    await pg.screenshot({ path: `${out}/ui-gallery-outro${name}.png` });
    await ret.click().catch(() => {});
    await back("the outro", 10000);
    await pg.screenshot({ path: `${out}/ui-gallery-back${name}.png` });
    // Back to the Command Deck.
    await pg.click("[data-page=animations] [data-action=page-back]");
    if (!(await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 4000 }).then(() => true, () => false))) fails.push(`${w}: no Command Deck after Back`);
    await pg.close();
  }
  if (errors.length) fails.push(`page errors: ${errors.join(" / ")}`);
  return fails.length ? `failed (${fails.join(" | ")})` : "ok";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const r = await galleryCheck(browser, process.argv[2] ?? "http://localhost:4174", process.argv[3] ?? "dist/ui-check");
  await browser.close();
  console.log(JSON.stringify({ galleryCheck: r }));
  process.exit(r === "ok" ? 0 : 1);
}
