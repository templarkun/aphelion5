// Browser check of the gameplay effects in 3D and particles (designer 2026-12-25; src/web/battle/), called by
// ui-smoke.mjs (group `effects`); can also run alone: node scripts/ui-effects.mjs [url] [outDir].
// Every effect of the gallery is drawn without failing and leaves the page clean; its first version can be
// shown; in a real game an Omega's Reveal is drawn, the game goes on after it, and a tap ends it at once.
// The first versions are checked with the films on "Light" (bay3 and fx in ui-smoke.mjs, two looks in ui-round30.mjs).
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const showing = () => {
  const c = document.querySelector("canvas.battle-fx");
  return !!c && c.style.display !== "none";
};

export async function effectsCheck(browser, url, out) {
  const fails = [];
  const open = async (w, h) => {
    const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    pg.on("pageerror", (e) => fails.push(`page error: ${e.message}`));
    pg.on("console", (m) => /cannot be drawn here/.test(m.text()) && fails.push(`gave up: ${m.text().slice(0, 300)}`));
    await pg.addInitScript(() => {
      localStorage.setItem("aphelion5.intro", "off");
      localStorage.setItem("aphelion5.softgl", "1");
    });
    await pg.goto(url);
    await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 45000 });
    return pg;
  };

  const gallery = async (w, h, part, of) => {
    const pg = await open(w, h);
    await pg.click("[data-action=open-animations]");
    await pg.waitForSelector("[data-anim-play]", { timeout: 10000 });
    const ids = (await pg.$$eval('[data-kind="effect"]', (els) => els.map((e) => e.dataset.animPlay.slice(3)))).filter((_, i) => i % of === part);
    if (ids.length * of < 40) fails.push(`only ${ids.length} effects listed`);
    // Its clock is moved by hand: the same pictures on any machine.
    const clock = (ms) => pg.evaluate((now) => new Promise((r) => ((window.__fxClock = now), requestAnimationFrame(() => requestAnimationFrame(r)))), ms);
    for (const id of ids) {
      await pg.evaluate(() => (window.__fxClock = 1000));
      await pg.locator(`[data-anim-play="fx-${id}"]`).evaluate((e) => e.click());
      if (!(await pg.waitForSelector('.fx-preview .field[data-anim="1"], .fx-preview .end-overload.going', { timeout: 20000 }).then(() => true, () => false))) {
        fails.push(`${id} did not start`);
        break;
      }
      let seen = 0;
      for (const t of [60, 150, 260, 400, 600, 900]) {
        await clock(1000 + t);
        if (await pg.evaluate(showing)) seen++;
      }
      // (A clock that jumps loses a picture where one step of an attack hands on to the next.)
      if (seen < 3) fails.push(`${id} drawn in ${seen} of 6 pictures`);
      for (let i = 1; i <= 6; i++) await clock(1000 + 6000 * i);
      const left = await pg.evaluate(() => ({ anim: document.querySelector(".fx-preview .field")?.dataset.anim, tags: document.querySelectorAll(".battle-tag").length }));
      if (left.anim !== "0" || left.tags || (await pg.evaluate(showing))) fails.push(`${id} leaves something behind (${JSON.stringify(left)})`);
      await pg.click("[data-action=effect-close]");
    }
    if (part === 0) {
      // Compared with its first version, played again, and on to the next one.
      await pg.evaluate(() => (window.__fxClock = undefined));
      await pg.locator('[data-anim-play="fx-reveal-sentinel"]').evaluate((e) => e.click());
      await pg.waitForSelector(".fx-preview .field[data-sectors] canvas");
      await pg.click("[data-action=effect-version]");
      if ((await pg.locator(".fx-preview").getAttribute("data-version")) !== "first") fails.push("no first version");
      await pg.waitForTimeout(700);
      if (await pg.evaluate(showing)) fails.push("the first version is drawn on the new stage");
      await pg.click("[data-action=effect-version]");
      await pg.click("[data-action=effect-next]");
      if ((await pg.locator(".fx-preview").getAttribute("data-effect-preview")) !== "reveal-sleeper") fails.push("Next does not go on");
      await pg.screenshot({ path: `${out}/ui-effects.png` });
      const wide = await pg.evaluate(() => document.documentElement.scrollWidth);
      if (wide > w) fails.push(`page ${wide} px wide at ${w}`);
      await pg.keyboard.press("Escape");
      if (!(await pg.waitForSelector(".fx-preview", { state: "detached", timeout: 3000 }).then(() => true, () => false))) fails.push("Escape does not go back");
    }
    await pg.close();
  };

  const game = async () => {
    const file = `${out}/reveal-Omega-save.json`;
    if (!existsSync(file)) return;
    const k = JSON.parse(readFileSync(`${file}.plan.json`, "utf8")).shortcut.slice(7);
    for (const tapped of [false, true]) {
      const pg = await open(1200, 820);
      await pg.getByRole("button", { name: "System options" }).click();
      await pg.getByRole("button", { name: "Paste a save…" }).click();
      await pg.locator("#textbox-text").fill(readFileSync(file, "utf8"));
      await pg.getByRole("button", { name: "Load" }).click();
      await pg.waitForSelector(".game[data-prompt] .field[data-sectors] canvas", { timeout: 60000 });
      await pg.waitForTimeout(2500); // the stage gets ready meanwhile
      const box = await pg.locator(".field").boundingBox();
      const s = JSON.parse(await pg.locator(".field").getAttribute("data-sectors"));
      await pg.mouse.click(box.x + s[k][0], box.y + s[k][1]);
      await pg.waitForTimeout(400);
      await pg.locator(".popup [role=menuitem]", { hasText: "Reveal" }).click();
      const drawn = await pg.waitForFunction(showing, null, { timeout: 5000 }).then(() => true, () => false);
      if (!drawn) fails.push("game: the Reveal is not drawn on the stage");
      if (await pg.locator(".reveal-flash").count()) fails.push("game: the first version plays as well");
      if (tapped) {
        await pg.mouse.click(box.x + 6, box.y + box.height - 6);
        const gone = await pg.waitForFunction(() => document.querySelector("canvas.battle-fx")?.style.display === "none", null, { timeout: 1500 }).then(() => true, () => false);
        if (!gone) fails.push("game: a tap does not end the effect");
      } else await pg.screenshot({ path: `${out}/ui-effects-game.png` });
      const on = await pg.waitForFunction(() => document.querySelector(".field")?.dataset.anim === "0" && document.querySelector(".game")?.dataset.prompt, null, { timeout: 15000 }).then(() => true, () => false);
      if (!on) fails.push("game: it does not go on after the Reveal");
      await pg.close();
    }
  };

  // Two M_02 on the Field: Expend is drawn from the one that used it (designer 2027-01-02). Read from the first versions, which say where a shot starts.
  const twins = async () => {
    const file = `${out}/twins-save.json`;
    if (!existsSync(file)) return;
    const plan = JSON.parse(readFileSync(`${file}.plan.json`, "utf8"));
    const pg = await open(1200, 820);
    await pg.evaluate(() => {
      localStorage.setItem("aphelion5.films", "light");
      window.__from = [];
      new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.dataset?.from && window.__from.push(n.dataset.from.split(",").map(Number))))).observe(document.body, { childList: true });
    });
    await pg.getByRole("button", { name: "System options" }).click();
    await pg.getByRole("button", { name: "Paste a save…" }).click();
    await pg.locator("#textbox-text").fill(readFileSync(file, "utf8"));
    await pg.getByRole("button", { name: "Load" }).click();
    await pg.waitForSelector(".game[data-prompt] .field[data-sectors] canvas", { timeout: 60000 });
    await pg.waitForTimeout(1000);
    const box = await pg.locator(".field").boundingBox();
    const s = JSON.parse(await pg.locator(".field").getAttribute("data-sectors"));
    const at = { x: box.x + s[plan.from][0], y: box.y + s[plan.from][1] };
    await pg.mouse.click(at.x, at.y);
    await pg.waitForTimeout(400);
    await pg.locator(".popup [role=menuitem]", { hasText: "Expend" }).click({ timeout: 5000 }).catch(() => fails.push("twins: no Expend in the pop-up"));
    await pg.waitForFunction(() => window.__from.length, null, { timeout: 5000 }).catch(() => {});
    await pg.screenshot({ path: `${out}/ui-twins.png` });
    const from = await pg.evaluate(() => window.__from);
    if (!from.length) fails.push("twins: no shot drawn");
    for (const [x, y] of from) if (Math.hypot(x - at.x, y - at.y) > 12) fails.push(`twins: the shot starts at ${x},${y}, not at the unit that fired (${Math.round(at.x)},${Math.round(at.y)})`);
    await pg.close();
  };

  // A unit keeps its picture while it moves (designer 2027-01-02): a Mecha carried by hand, a unit a Bay takes hold of (first versions).
  const pictures = async () => {
    for (const [what, file] of [["lifted", `${out}/m01-save.json`], ["stood", `${out}/baymove-save.json`]]) {
      if (!existsSync(file)) continue;
      const plan = JSON.parse(readFileSync(`${file}.plan.json`, "utf8"));
      const pg = await open(1200, 820);
      await pg.evaluate(() => localStorage.setItem("aphelion5.films", "light"));
      await pg.getByRole("button", { name: "System options" }).click();
      await pg.getByRole("button", { name: "Paste a save…" }).click();
      await pg.locator("#textbox-text").fill(readFileSync(file, "utf8"));
      await pg.getByRole("button", { name: "Load" }).click();
      await pg.waitForSelector(".game[data-prompt] .field[data-sectors] canvas", { timeout: 60000 });
      await pg.waitForTimeout(1000);
      const box = await pg.locator(".field").boundingBox();
      const s = JSON.parse(await pg.locator(".field").getAttribute("data-sectors"));
      const at = (k) => [box.x + s[k][0], box.y + s[k][1]];
      if (what === "lifted") {
        const [x, y] = at(plan.from);
        await pg.mouse.move(x, y);
        await pg.mouse.down();
        for (let i = 1; i <= 8; i++) await pg.mouse.move(x + i * 6, y + i * 4);
      } else {
        await pg.mouse.click(...at(plan.from));
        await pg.waitForFunction((k) => !document.querySelector(".popup") && /where/.test(document.querySelector(".game")?.dataset.prompt ?? "") && JSON.parse(document.querySelector(".field").dataset.choosable).some((h) => h.k === k), plan.to, { timeout: 8000 }).catch(() => {});
        await pg.waitForTimeout(600); // its bubbles have sprung in
        await pg.mouse.click(...at(plan.to));
      }
      const got = await pg.waitForFunction((w) => document.querySelector(".field")?.dataset[w], what, { timeout: 5000 }).then((h) => h.jsonValue(), () => "nothing");
      await pg.screenshot({ path: `${out}/ui-moving-${what}.png` });
      if (got !== "art") fails.push(`moving (${what}): drawn with ${got}, not its picture`);
      await pg.close();
    }
  };

  // A unit that buries itself (designer 2027-01-02: "happens too quick, and it's unclear what happening"): its clock is
  // moved by hand; "Buried" is read on it for the time it takes, a tap ends it, and the game goes on.
  const buried = async () => {
    const file = `${out}/bury-save.json`;
    if (!existsSync(file)) return;
    const plan = JSON.parse(readFileSync(`${file}.plan.json`, "utf8"));
    for (const tapped of [false, true]) {
      const pg = await open(1200, 820);
      await pg.getByRole("button", { name: "System options" }).click();
      await pg.getByRole("button", { name: "Paste a save…" }).click();
      await pg.locator("#textbox-text").fill(readFileSync(file, "utf8"));
      await pg.getByRole("button", { name: "Load" }).click();
      await pg.waitForSelector(".game[data-prompt] .field[data-sectors] canvas", { timeout: 45000 });
      await pg.waitForTimeout(2000);
      const box = await pg.locator(".field").boundingBox();
      const s = JSON.parse(await pg.locator(".field").getAttribute("data-sectors"));
      const at = { x: box.x + s[plan.sector][0], y: box.y + s[plan.sector][1] };
      await pg.mouse.click(at.x, at.y);
      await pg.waitForTimeout(400);
      await pg.evaluate(() => (window.__fxClock = performance.now()));
      const t0 = await pg.evaluate(() => window.__fxClock);
      await pg.locator(".popup [role=menuitem]").first().click({ timeout: 5000 }).catch(() => fails.push("bury: no Alert in the pop-up"));
      if (!(await pg.waitForSelector('.field[data-anim="1"]', { timeout: 5000 }).then(() => true, () => false))) fails.push("bury: nothing plays");
      const clock = (ms) => pg.evaluate((now) => new Promise((r) => ((window.__fxClock = now), requestAnimationFrame(() => requestAnimationFrame(r)))), t0 + ms);
      let read = 0;
      let far = 0;
      for (let ms = 50; ms <= 3600; ms += 50) {
        await clock(ms);
        const r = await pg.evaluate(() => {
          const e = document.querySelector(".battle-tag.buried");
          if (!e || Number(e.style.opacity) < 0.6) return undefined;
          const b = e.getBoundingClientRect();
          return b.left + b.width / 2;
        });
        if (r === undefined) continue;
        read += 50;
        if (Math.abs(r - at.x) > far) {
          far = Math.abs(r - at.x);
          await pg.screenshot({ path: `${out}/ui-bury.png` });
        }
        if (tapped && read >= 200) break;
      }
      if (tapped) {
        await pg.evaluate(() => (window.__fxClock = undefined));
        await pg.mouse.click(box.x + 6, box.y + box.height - 6);
        if (!(await pg.waitForFunction(() => !document.querySelector(".battle-tag"), null, { timeout: 1500 }).then(() => true, () => false))) fails.push("bury: a tap does not end it");
      } else {
        if (read < 800) fails.push(`bury: "Buried" can be read for ${read} ms only`);
        if (far < 60) fails.push(`bury: the unit is drawn out ${Math.round(far)} px only`);
        await pg.evaluate(() => (window.__fxClock = undefined));
      }
      if (!(await pg.waitForFunction(() => document.querySelector(".field")?.dataset.anim === "0" && document.querySelector(".game")?.dataset.prompt, null, { timeout: 15000 }).then(() => true, () => false))) fails.push("bury: the game does not go on");
      await pg.close();
    }
  };

  // FX_ONLY=twins or bury: that check alone.
  const alone = { twins, bury: buried }[process.env.FX_ONLY];
  // Three pages at a time: six together starve each other without a graphics card (2027-01-02).
  if (alone) await alone();
  else {
    await Promise.all([gallery(1200, 820, 0, 2), game(), twins()]);
    await Promise.all([gallery(390, 844, 1, 2), pictures(), buried()]);
  }
  return fails.length ? `failed (${[...new Set(fails)].slice(0, 12).join(" | ")})` : "ok";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const r = await effectsCheck(browser, process.argv[2] ?? "http://localhost:4174", process.argv[3] ?? "dist/ui-check");
  await browser.close();
  console.log(JSON.stringify({ effectsCheck: r }));
  process.exit(r === "ok" ? 0 : 1);
}
