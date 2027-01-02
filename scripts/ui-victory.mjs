// Browser check of Homecoming and Star Chart (designer 2026-11-27), Sunforge (2026-11-28) and Void Seal (2026-12-05), victory outros, previewed
// from the Animations gallery with sample numbers (7 missions won): four acts in order, what each act shows
// (14 escorts in formation, one salute burst per mission, the clamps locked; one star per mission, the
// links, the star chart, the new star, the flight back, the wave across the galaxy; 2026-11-27 longer), then the Debrief of a won game and back to the Command Deck. At 1400 px the film
// runs untouched (pictures on the way, for looking at); at 390 px two taps skip; reduced motion shows only
// the still picture and the card. Called by ui-smoke.mjs (group "outro"); alone: node scripts/ui-victory.mjs [url] [outDir].
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { playOutro } from "./ui-play.mjs";

async function open(browser, url, w, h, reduced = false) {
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: reduced ? "reduce" : "no-preference" });
  await pg.addInitScript(() => {
    try {
      localStorage.setItem("aphelion5.intro", "off");
      localStorage.setItem("aphelion5.intro.intro2", "seen");
    } catch {}
  });
  await pg.goto(url);
  await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 15000 });
  return pg;
}
/** The whole check takes about 35 minutes without a graphics card: UI_FILMS=homecoming,starchart checks those films only, so that it can run in parts. */
const FILMS = (process.env.UI_FILMS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const wanted = (id) => !FILMS.length || FILMS.includes(id);
const attr = (pg, k) => pg.locator("[data-outro]").getAttribute(k).catch(() => null);

/** What each film must have shown by the end (sample numbers: 7 missions won). */
const DONE = {
  homecoming: { "data-escorts": "14", "data-crystals": "7", "data-ring": "24", "data-docked": "1", "data-shell": "1", "data-wave": "1" },
  starchart: { "data-stars": "7", "data-links": "6", "data-chart": "1", "data-nova": "1", "data-ascended": "1", "data-wave": "1" },
  // Sunforge (designer 2026-11-28): five acts, the whole shell, one keystone and one world per mission won.
  sunforge: { "data-panels": "362", "data-keys": "7", "data-dark": "1", "data-ignited": "1", "data-jets": "1", "data-relays": "7", "data-lattice": "1" },
  // Void Seal (designer 2026-12-05): five acts, one anchor per mission won, the whole web (41 threads for 7), every swallowed star back.
  voidseal: { "data-anchors": "7", "data-threads": "41", "data-sealed": "1", "data-fired": "1", "data-released": "1", "data-starlight": "1800", "data-beacons": "7" },
};
/** The acts each film shows, in order. */
const ACTS = { homecoming: "12345", starchart: "12345", sunforge: "12345", voidseal: "12345" };
/** How long after the Debrief comes in the film still has something to finish (ms). */
const AFTER = { homecoming: 2200, starchart: 1300, sunforge: 3200, voidseal: 1300 };
/** Pictures on the way at 1400 px (seconds of film). */
const SHOTS = { homecoming: [1.0, 5.2, 6.6, 9.6, 12.5, 14.2, 16.3, 17.7], starchart: [2.0, 5.0, 8.8, 11.3, 13.0, 15.0, 17.8, 19.2], sunforge: [3.0, 7.5, 10.5, 12.4, 14.0, 15.7, 17.0, 18.2, 21.5], voidseal: [2.5, 6.8, 9.6, 12.4, 14.8, 15.4, 16.1, 16.6, 19.0] };

export async function victoryCheck(browser, url, out) {
  const fails = [];
  const errors = [];
  for (const id of Object.keys(DONE).filter(wanted)) {
    for (const [w, h] of [[1400, 900], [390, 844]]) {
      const pg = await open(browser, url, w, h);
      pg.on("pageerror", (e) => errors.push(`${id} ${w}: ${e.message}`));
      await playOutro(pg, id);
      const shown = await pg.waitForSelector(`[data-outro=${id}]`, { timeout: 5000 }).then(() => true, () => false);
      if (!shown) {
        fails.push(`${id} ${w}: not shown`);
        await pg.close();
        continue;
      }
      const t0 = Date.now();
      if (w < 600) {
        await pg.waitForTimeout(1500);
        await pg.mouse.click(200, 400);
        await pg.waitForTimeout(150);
        await pg.mouse.click(200, 400);
      } else {
        for (const [i, sec] of SHOTS[id].entries()) {
          await pg.waitForTimeout(Math.max(0, sec * 1000 - (Date.now() - t0)));
          await pg.screenshot({ path: `${out}/ui-${id}-${i + 1}.png` });
        }
      }
      await pg.waitForSelector("[data-outro][data-phase=debrief]", { timeout: 14000 }).catch(() => {});
      await pg.waitForTimeout(AFTER[id]);
      const acts = await attr(pg, "data-acts");
      const card = await pg.locator(".ou-card.in").count();
      const score = await pg.locator(".ou-score-n").getAttribute("data-score").catch(() => null);
      await pg.screenshot({ path: `${out}/ui-${id}-end${w < 600 ? "-phone" : ""}.png` });
      if (w >= 600) {
        if (acts !== ACTS[id]) fails.push(`${id} ${w}: acts ${acts}`);
        for (const [k, v] of Object.entries(DONE[id])) {
          const got = await attr(pg, k);
          if (got !== v) fails.push(`${id} ${w}: ${k} ${got} (want ${v})`);
        }
      }
      if (card !== 1 || score === null) fails.push(`${id} ${w}: card ${card} score ${score}`);
      await pg.locator("[data-action=outro-return]").click();
      const gone = await pg.waitForSelector("[data-outro]", { state: "detached", timeout: 6000 }).then(() => true, () => false);
      if (!gone) fails.push(`${id} ${w}: did not close`);
      await pg.close();
    }
  }
  for (const id of Object.keys(DONE).filter(wanted)) {
    const pg = await open(browser, url, 1400, 900, true);
    pg.on("pageerror", (e) => errors.push(`${id} still: ${e.message}`));
    await playOutro(pg, id);
    await pg.waitForTimeout(900);
    const phase = await attr(pg, "data-phase");
    const act = await attr(pg, "data-act");
    const lastAct = String(ACTS[id].length);
    if (phase !== "debrief" || act !== lastAct) fails.push(`${id} reduced motion: phase ${phase} act ${act}`);
    await pg.screenshot({ path: `${out}/ui-${id}-still.png` });
    await pg.close();
  }
  // The high-detail films (designer 2026-12-24), drawn here without a graphics card ("aphelion5.softgl"), so
  // slowly: each must draw, not fall back to its first version, at its big moments and as the still picture.
  const HD = { signal: [1.6, 4.4, 6.4, 7.0, 8.2, 10], surface: [2.4, 6.2, 8.6, 11.6, 13.4, 17.6], terraformer2: [1.6, 3.8, 9.5, 11.8, 14.6, 18.4], starchart: [1.9, 4.8, 8.4, 11.5, 13, 18.4], sunforge: [2.9, 9.6, 12.7, 16.7, 25], voidseal: [3.4, 12.2, 15.3, 16.6, 24], homecoming: [0.7, 6.6, 9.6, 16.4, 17.8], withdrawal: [1.4, 3.4, 5.8, 6.4, 7.5, 9.4], orbital: [1.8, 5.8, 8.2, 12.8, 18.4] };
  for (const id of Object.keys(HD).filter(wanted))
    for (const [name, w, h, reduced] of [["", 1000, 640, false], ["-phone", 390, 800, false], ["-still", 1000, 640, true]]) {
      const pg = await open(browser, url, w, h, reduced);
      const fell = [];
      pg.on("pageerror", (e) => errors.push(`${id} hd${name}: ${e.message}`));
      pg.on("console", (m) => /high-detail outro|outro film/.test(m.text()) && fell.push(m.text()));
      for (const at of reduced ? [0] : HD[id]) {
        await pg.evaluate((s) => {
          localStorage.setItem("aphelion5.softgl", "1");
          if (s) localStorage.setItem("aphelion5.outroAt", String(s));
        }, at);
        await pg.reload();
        await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 15000 });
        await playOutro(pg, id);
        if (at) await pg.waitForSelector(".ou canvas[data-held]", { timeout: 60000 }).catch(() => fails.push(`${id} hd${name}: nothing drawn at ${at} s`));
        else await pg.waitForTimeout(2500);
        // The film lies under the page's canvas, laid out at the screen's own resolution, however coarsely it is drawn.
        const sizes = await pg.evaluate(() => [...document.querySelectorAll(".ou canvas")].map((c) => `${c.width}x${c.height}`));
        if (sizes.length !== 2 || sizes.some((s) => s !== `${w}x${h}`)) fails.push(`${id} hd${name} at ${at} s: canvases ${sizes.join(", ")}, the screen ${w}x${h}`);
        await pg.screenshot({ path: `${out}/ui-${id}-hd${name}-${at}.png` });
      }
      if (fell.length) fails.push(`${id} hd${name}: fell back (${fell.join(" | ").slice(0, 300)})`);
      await pg.close();
    }
  if (errors.length) fails.push(`page errors: ${errors.slice(0, 3).join(" | ")}`);
  return fails.length ? `failed (${fails.join(" | ")})` : "ok";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const require = createRequire(import.meta.url);
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  console.log(await victoryCheck(browser, process.argv[2] ?? "http://localhost:4174/", process.argv[3] ?? "dist/ui-check"));
  await browser.close();
}
