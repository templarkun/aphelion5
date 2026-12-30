// Browser check of the full-screen button (designer 2026-12-29), group "full" of ui-smoke.mjs; can also run
// alone: node scripts/ui-full.mjs [url] [outDir]. At 1400, 800, 390 and 360 px, on the Command Deck and in a game: in and out,
// a refusal explained, nothing pushed off the screen.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

export async function fullCheck(browser, url, out) {
  const fails = [];
  for (const [w, h] of [[1400, 900], [800, 1100], [390, 844], [360, 780]]) {
    const fail = (t) => fails.push(`${w}px ${t}`);
    const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    pg.on("pageerror", (e) => fail(`page error: ${e.message}`));
    await pg.addInitScript(() => localStorage.setItem("aphelion5.intro", "off"));
    const state = () => pg.evaluate(() => !!document.fullscreenElement);
    const press = async (where) => {
      const b = pg.locator("[data-action=fullscreen]:visible").first();
      const box = await b.boundingBox();
      if (!box || box.x < 0 || box.x + box.width > w + 0.5) fail(`${where}: the button is off the screen`);
      await b.click();
      await pg.waitForFunction(() => document.fullscreenElement, null, { timeout: 4000 }).catch(() => fail(`${where}: not full screen`));
      await pg.locator('[data-action=fullscreen][data-full="1"]:visible').first().click();
      await pg.waitForFunction(() => !document.fullscreenElement, null, { timeout: 4000 }).catch(() => fail(`${where}: did not leave`));
    };
    await pg.goto(url);
    await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 20000 });
    await press("Command Deck");
    const deckFits = async (when) => {
      const over = await pg.evaluate(() => Math.max(...[...document.querySelector(".brief header").children].map((c) => c.getBoundingClientRect().right)) - innerWidth);
      if (over > 0.5) fail(`Command Deck${when}: the top bar is ${over} px too wide`);
    };
    await deckFits("");
    await pg.screenshot({ path: `${out}/ui-full-deck-${w}.png` });
    // Refused: said in words.
    await pg.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.reject(new TypeError("refused")); });
    await pg.locator("[data-action=fullscreen]:visible").first().click();
    await pg.waitForSelector(".full-note", { timeout: 3000 }).catch(() => fail("a refusal is not explained"));
    await pg.screenshot({ path: `${out}/ui-full-refused-${w}.png` });
    if (await state()) fail("full screen although refused");
    // In a game.
    const save = `${out}/drag-save.json`;
    if (existsSync(save)) {
      await pg.reload();
      await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 20000 });
      await pg.getByRole("button", { name: "System options" }).click();
      const [chooser] = await Promise.all([pg.waitForEvent("filechooser"), pg.getByRole("button", { name: /import/i }).first().click()]);
      await chooser.setFiles(save);
      await pg.waitForSelector(".game .bar", { timeout: 20000 });
      await pg.waitForTimeout(1500);
      if (w <= 480) await pg.getByRole("button", { name: "Menu", exact: true }).click();
      await press("game");
      await pg.screenshot({ path: `${out}/ui-full-game-${w}.png` });
      const wide = await pg.evaluate(() => Math.max(...[...document.querySelectorAll(".bar > *")].filter((c) => c.offsetParent).map((c) => c.getBoundingClientRect().right)) - innerWidth);
      if (wide > 0.5) fail(`game: the top bar is ${wide} px too wide`);
      // Back on the Command Deck with a game to resume and Developer mode on: the fullest its top bar gets.
      if (!(await pg.locator(".menu").count())) await pg.getByRole("button", { name: "Menu", exact: true }).click();
      await pg.getByRole("button", { name: "Leave to the start screen" }).click();
      await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 20000 });
      await deckFits(" with Resume");
      await pg.getByRole("button", { name: "System options" }).click();
      await pg.getByLabel("Developer mode").check();
      await pg.locator("[role=dialog]").getByRole("button", { name: /close/i }).first().click();
      await deckFits(" with Resume and Developer mode");
      await pg.waitForTimeout(500);
      await pg.screenshot({ path: `${out}/ui-full-resume-${w}.png` });
    } else fail(`no ${save} (scripts/find-save.ts drag)`);
    await pg.close();
  }
  return fails.length ? fails.join("; ") : "ok";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const b = await chromium.launch();
  const r = await fullCheck(b, process.argv[2] ?? "http://localhost:4174", process.argv[3] ?? "dist/ui-check");
  console.log("fullCheck", r);
  await b.close();
  process.exit(r === "ok" ? 0 : 1);
}
