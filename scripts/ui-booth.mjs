// Browser check of the Soundbooth (designer 2026-12-29; Developer mode), group "booth" of ui-smoke.mjs; can also run
// alone: node scripts/ui-booth.mjs [url] [outDir]. At 1400 and 390 px: hidden without Developer mode; every
// card there; a version played; versions off, louder, another sound, a note; the game follows; kept after a
// reload; the text to copy; Reset; opened from a Developer game's Menu and back to the same game.
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const setRange = (loc, v) =>
  loc.evaluate((el, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, v);

export async function boothCheck(browser, url, out) {
  const fails = [];
  for (const [w, h, name] of [[1400, 900, ""], [390, 844, "-phone"]]) {
    const fail = (t) => fails.push(`${w}px ${t}`);
    const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    pg.on("pageerror", (e) => fail(`page error: ${e.message}`));
    pg.on("dialog", (d) => d.accept());
    await pg.addInitScript(() => localStorage.setItem("aphelion5.intro", "off"));
    const deck = async () => {
      await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 15000 });
      if (await pg.locator("[data-action=open-soundbooth]").count()) fail("the button shows without Developer mode");
      await pg.getByRole("button", { name: "System options" }).click();
      await pg.getByLabel("Developer mode").check();
      await pg.locator("[role=dialog]").getByRole("button", { name: /close/i }).first().click();
      await pg.locator("[data-action=open-soundbooth]").click();
      await pg.waitForSelector("[data-page=soundbooth]", { timeout: 5000 });
    };
    await pg.goto(url);
    await deck();
    const card = (id) => pg.locator(`[data-booth-card="${id}"]`);
    const cards = await pg.locator("[data-booth-card]").count();
    if (cards < 100) fail(`only ${cards} cards`);
    await pg.waitForTimeout(500);
    await pg.screenshot({ path: `${out}/ui-booth${name}.png` });
    const wide = await pg.evaluate(() => document.querySelector("[data-page=soundbooth] .bf-scroll")?.scrollWidth - document.querySelector("[data-page=soundbooth] .bf-scroll")?.clientWidth);
    if (wide > 1) fail(`the page is ${wide} px too wide`);

    // A version by itself, and the music quiet meanwhile.
    const rail = card("sfx-rail");
    await rail.scrollIntoViewIfNeeded();
    await rail.locator('[data-booth-file="sfx-rail-2"] .sb-ver-play').click();
    await pg.waitForFunction(() => window.__soundPlayed.at(-1) === "sfx-rail-2", null, { timeout: 8000 }).catch(() => fail("version 2 did not play"));
    if ((await pg.evaluate(() => window.__music().mode)) !== "off") fail("the music plays on");
    // Changes.
    await rail.locator('[data-booth-file="sfx-rail"] .sb-ver-on').click();
    await setRange(rail.locator("[data-booth-loud]"), 5);
    await rail.locator("[data-action=booth-note]").click();
    await rail.locator("[data-booth-note]").fill("More bass");
    await card("sfx-laser").locator("select").selectOption("sfx-missile");
    await card("music-command").locator('[data-booth-file="music-wave-halo"] .sb-ver-on').click();
    await rail.scrollIntoViewIfNeeded();
    await pg.waitForTimeout(300);
    await pg.screenshot({ path: `${out}/ui-booth-changed${name}.png` });
    if ((await pg.locator("[data-booth-changed]").getAttribute("data-booth-changed")) !== "3") fail("the bar does not say 3 changes");
    // The big button plays what the game would: the laser's card a missile, the rail never its first version.
    await card("sfx-laser").locator(".sb-stage").click();
    await pg.waitForFunction(() => /^sfx-missile/.test(window.__soundPlayed.at(-1) ?? ""), null, { timeout: 8000 }).catch(() => fail("the swap is not heard"));

    // Step 2 (2026-12-29): an animation on the card's small Field with its sound; a version pressed is heard in it; only its own sound.
    const heardIn = async (what, name) => {
      if (!(await pg.waitForFunction((n) => window.__soundLog.includes(n), name, { timeout: 15000 }).then(() => true, () => false))) fail(`${what}: no ${name}`);
    };
    const clear = () => pg.evaluate(() => (window.__soundLog.splice(0), window.__soundPlayed.splice(0)));
    await clear();
    await rail.locator(".sb-stage").click();
    await rail.locator('[data-booth-live="bay-rail"] .field[data-sectors] canvas').first().waitFor({ timeout: 10000 }).catch(() => fail("no small Field"));
    await heardIn("the rail gun", "rail");
    await pg.waitForFunction(() => window.__soundPlayed.some((f) => /^sfx-hit|^sfx-destroyed/.test(f)), null, { timeout: 5000 }).catch(() => fail("the hit is not heard"));
    await rail.locator("[data-action=booth-solo]").click();
    await clear();
    await rail.locator('[data-booth-file="sfx-rail-3"] .sb-ver-play').click();
    await heardIn("version 3", "rail");
    await pg.waitForTimeout(1500);
    const one = await pg.evaluate(() => window.__soundPlayed.filter((f) => f.startsWith("sfx-")).join());
    if (one !== "sfx-rail-3") fail(`only version 3 was to be heard: ${one}`);
    await pg.screenshot({ path: `${out}/ui-booth-live${name}.png` });
    // Another card: the first Field is gone; its next effect.
    const reveal = card("sfx-reveal");
    await reveal.scrollIntoViewIfNeeded();
    await reveal.locator(".sb-stage").click();
    await heardIn("a Reveal", "reveal");
    if ((await pg.locator("[data-booth-live]").count()) !== 1) fail("two small Fields at once");
    await clear();
    await reveal.locator("[data-action=booth-next]").click();
    await heardIn("the next Reveal", "reveal");
    if (!(await reveal.locator('[data-booth-live="reveal-sentinel"]').count())) fail("Next does not go on");
    await reveal.locator("[data-action=booth-close]").click();
    if (await pg.locator("[data-booth-live]").count()) fail("the small Field does not close");
    // A kill fills the screen, with this card's sound alone, and comes back.
    await clear();
    await card("sfx-count-lock").locator('[data-booth-film="alphaDown"]').click();
    await pg.waitForSelector(".cb-preview", { timeout: 5000 }).catch(() => fail("no film"));
    await pg.waitForSelector(".cb-preview", { state: "detached", timeout: 60000 }).catch(() => fail("the film does not end"));
    const alone = await pg.evaluate(() => [...new Set(window.__soundPlayed.filter((f) => f.startsWith("sfx-")))].join());
    if (alone !== "sfx-count-lock") fail(`the film played ${alone}`);
    if (!(await card("sfx-count-lock").isVisible())) fail("not back at the card");

    // Kept after a reload; the text to copy.
    await pg.reload();
    await deck();
    await pg.locator("[data-action=booth-copy]").click();
    const text = await pg.locator("#textbox-text").inputValue();
    if (!/rail \(.*\): remove 1; 5 dB louder; note: More bass/.test(text) || !/laser \(.*\): play missile instead/.test(text) || !/music-wave-halo "Halo" remove/.test(text)) fail(`text: ${text}`);
    await pg.screenshot({ path: `${out}/ui-booth-copy${name}.png` });
    await pg.locator(".textbox").getByRole("button", { name: "Close" }).click();
    // Only the changed ones; the search.
    await pg.locator("[data-action=booth-only]").click();
    if ((await pg.locator("[data-booth-card]").count()) !== 3) fail("\"Show them\" does not show 3");
    await pg.locator("[data-action=booth-only]").click();
    await pg.locator("[data-booth-find]").fill("Beta Breach");
    const found = await pg.locator("[data-booth-card]").count();
    if (found < 4 || found > 12) fail(`the search finds ${found}`);
    await pg.locator("[data-booth-find]").fill("");
    // The music group, then Reset (two presses).
    await pg.locator('[data-booth-group="music"]').evaluate((e) => e.scrollIntoView({ block: "start" }));
    await pg.waitForTimeout(300);
    if ((await pg.locator("[data-booth-jump=music]").getAttribute("aria-current")) !== "true") fail("the Music chip is not lit");
    await pg.screenshot({ path: `${out}/ui-booth-music${name}.png` });

    // From a Developer game's Menu; back to the same game, which follows the changes.
    await pg.locator("[data-page=soundbooth] button[aria-label^=Back]").click();
    if (existsSync(`${out}/devwin-save.json`)) {
      await pg.getByRole("button", { name: "System options" }).click();
      await pg.getByRole("button", { name: "Paste a save…" }).click();
      await pg.locator("#textbox-text").fill(readFileSync(`${out}/devwin-save.json`, "utf8"));
      await pg.getByRole("button", { name: "Load" }).click();
      await pg.waitForSelector(".game[data-prompt]", { timeout: 15000 });
      await pg.waitForTimeout(1200);
      await pg.locator(".menu-wrap > button").click();
      await pg.locator(".menu [data-action=open-soundbooth]").click();
      await pg.waitForSelector("[data-page=soundbooth]", { timeout: 5000 }).catch(() => fail("the Menu does not open it"));
      await pg.waitForTimeout(300);
      await pg.screenshot({ path: `${out}/ui-booth-game${name}.png` });
      // Over a game: the effect starts from the card's own Bay, on the card's own Field; the game's Field rests.
      await pg.evaluate(() => window.__soundLog.splice(0));
      await card("sfx-laser").locator(".sb-stage").click();
      await pg.waitForFunction(() => window.__soundLog.includes("laser"), null, { timeout: 15000 }).catch(() => fail("no animation over a game"));
      await card("sfx-laser").locator("[data-action=booth-close]").click();
      // A button's own click swapped for a deep boom, heard in the game.
      await pg.locator("[data-action=booth-reset]").click();
      await pg.locator("[data-action=booth-reset]").click();
      if (await pg.locator("[data-booth-changed]").count()) fail("Reset leaves changes");
      await card("sfx-tap").locator("select").selectOption("sfx-deep-boom");
      await pg.locator("[data-page=soundbooth] button[aria-label^=Back]").click();
      if (!(await pg.locator(".game[data-prompt]").isVisible())) fail("not back in the game");
      await pg.evaluate(() => window.__soundPlayed.splice(0));
      if (!(await pg.locator(".menu").count())) await pg.locator(".menu-wrap > button").click();
      await pg.waitForFunction(() => window.__soundPlayed.some((f) => /^sfx-deep-boom/.test(f)), null, { timeout: 5000 }).catch(async () => {
        await pg.locator(".menu-wrap > button").click();
        await pg.waitForFunction(() => window.__soundPlayed.some((f) => /^sfx-deep-boom/.test(f)), null, { timeout: 5000 }).catch(() => fail("the game does not follow the swap"));
      });
      const m = await pg.evaluate(() => window.__music().mode);
      if (m !== "play" && m !== "overload") fail(`the game's music did not come back (${m})`);
    } else fail("no devwin save");
    await pg.close();
  }
  return fails.length ? `failed (${fails.join("; ")})` : "ok";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  console.log(JSON.stringify({ boothCheck: await boothCheck(browser, process.argv[2] ?? "http://localhost:4174", process.argv[3] ?? "dist/ui-check") }));
  await browser.close();
}
