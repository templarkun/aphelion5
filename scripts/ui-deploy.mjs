// Browser check of the 3D logo gate and Mission intro (designer 2026-12-25), drawn here without a graphics
// card: both play from the Animations gallery and come back; a tap cuts the Mission intro short, the next one shows
// another arrival; the gate opens again. (In a game: the groups intro, round25.)
// Called by ui-smoke.mjs (group "deploy"); alone: node scripts/ui-deploy.mjs [url] [outDir].
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { openGallery } from "./ui-play.mjs";

export async function deployCheck(browser, url, out) {
  const fails = [];
  const one = async ([w, h]) => {
    const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    pg.on("pageerror", (e) => fails.push(`${w}: page error ${e.message}`));
    await pg.addInitScript(() => { try { localStorage.setItem("aphelion5.intro", "off"); localStorage.setItem("aphelion5.softgl", "1"); } catch {} });
    // The page's own clock says how long the Mission intro ran: on a slow machine this script hears of its start seconds late.
    await pg.addInitScript(() => {
      new MutationObserver(() => {
        const t = (window.__miTimes ??= {});
        if (document.querySelector("[data-mission-film=hd] .mi-hud.on")) t.on ??= performance.now();
        else if (t.on !== undefined && !document.querySelector(".mi")) t.off ??= performance.now();
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "data-mission-film"] });
    });
    await pg.goto(url);
    await pg.waitForSelector('.brief[data-step=campaign][data-busy="0"]', { timeout: 15000 });
    await openGallery(pg);
    const card = (id) => pg.locator(`[data-anim-play="${id}"]`).click();
    const gone = (sel, ms) => pg.waitForSelector(sel, { state: "detached", timeout: ms }).then(() => true, () => false);
    // The Mission intro by itself: 3D, its words on the page, then the Field with nothing over it.
    const arrivals = [];
    for (const tap of [false, true]) {
      await pg.evaluate(() => { window.__miTimes = {}; });
      await card("mission-intro");
      if (!(await pg.waitForSelector("[data-mission-film=hd] .mi-hud.on", { timeout: 20000 }).then(() => true, () => false))) { fails.push(`${w}: no 3D Mission intro`); break; }
      arrivals.push((await pg.locator(".mi").getAttribute("data-arrival", { timeout: 1000 }).catch(() => "")) ?? "");
      const t0 = Date.now();
      if (tap) await pg.mouse.click(w / 2, h / 2);
      else {
        await pg.waitForTimeout(1800);
        const words = await pg.locator(".mi-hud").innerText();
        if (!/MISSION 1/.test(words) || !/objective/i.test(words)) fails.push(`${w}: words "${words}"`);
        await pg.screenshot({ path: `${out}/ui-deploy-${w}.png` });
      }
      if (!(await gone(".mi", 9000))) fails.push(`${w}: the Mission intro stayed (tap ${tap})`);
      // Tapped: from the tap until it is gone. Left alone: it plays its whole length (5.2 s).
      const ms = tap ? Date.now() - t0 : await pg.evaluate(() => Math.round(window.__miTimes.off - window.__miTimes.on));
      if (tap ? ms > 3500 : !(ms >= 4500)) fails.push(`${w}: Mission intro ${ms} ms, tap ${tap}`);
      if (await pg.locator(".cb-kill3d").count()) fails.push(`${w}: its picture was left behind`);
      await gone(".cb-preview", 6000);
    }
    if (arrivals.length === 2 && arrivals[0].replace("-", "") === arrivals[1].replace("-", "")) fails.push(`${w}: the same arrival twice (${arrivals})`);
    await card("logo-gate");
    if (!(await pg.waitForSelector("[data-gate-hd]", { timeout: 4000 }).then(() => true, () => false))) fails.push(`${w}: no 3D gate`);
    if (!(await gone(".gate", 5000))) fails.push(`${w}: the gate stayed`);
    await pg.close();
  };
  await one([700, 440]);
  await one([390, 700]);
  return fails.length ? `failed (${fails.join(" | ")})` : "ok";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  console.log(JSON.stringify({ deployCheck: await deployCheck(browser, process.argv[2] ?? "http://localhost:4174", process.argv[3] ?? "dist/ui-check") }));
  await browser.close();
}
