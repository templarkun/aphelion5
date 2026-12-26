// The Animations gallery's preview pictures (designer 2026-12-01): plays each animation of the
// gallery (src/web/briefing/gallery.ts) in the built page and takes three pictures of it, at the
// moments listed on its card (`data-shots`), into art/gallery/<id>-<n>.webp (320 x 200, WebP), and packs
// them on the sheets the page carries (gallery-sheets.mjs).
//
//   npm run build:gallery            pictures for the cards that have none yet
//   npm run build:gallery -- --all   every card again
//   npm run build:gallery -- <id> …  only these cards (e.g. win-aurora kill-alphaTether)
//
// Needs ffmpeg. Run `npm run build:artifact` (or `npm run build`) afterwards so the page carries them.
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeSheets } from "./gallery-sheets.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const args = process.argv.slice(2);
const all = args.includes("--all");
const only = args.filter((a) => !a.startsWith("--"));
const OUT = "art/gallery";
const PORT = 4177;
mkdirSync(OUT, { recursive: true });
const tmp = join(tmpdir(), `gallery-${process.pid}`);
mkdirSync(tmp, { recursive: true });

if (spawnSync("npx", ["vite", "build"], { stdio: "inherit" }).status !== 0) process.exit(1);
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 2500));
const url = `http://localhost:${PORT}`;

/** Time after the press before the animation itself starts: the celebrations' made-up Field takes 0.9 s, and a win waits for the Trophies' flight. */
const LEAD = { kill: 1.1, win: 2.1, outro: 0.2, missionIntro: 0.1, gate: 0 };

/** The high-detail outros (outro/hd). */
const HELD = ["outro-voidseal", "outro-homecoming", "outro-withdrawal", "outro-orbital", "outro-sunforge", "outro-starchart", "outro-terraformer2", "outro-surface", "outro-signal"];

const browser = await chromium.launch();
let made = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("aphelion5.intro", "off");
      localStorage.setItem("aphelion5.arrivalPick", "overhead-"); // the Mission intro always pictured with the same arrival
      localStorage.setItem("aphelion5.softgl", "1"); // no graphics card here: draw the high-detail films anyway
    } catch {}
  });
  const pg = await ctx.newPage();
  const open = async () => {
    await pg.goto(url);
    await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 15000 });
    await pg.click("[data-action=open-animations]");
    await pg.waitForSelector("[data-anim-play]", { timeout: 10000 });
  };
  await open();
  const cards = await pg.$$eval("[data-anim-play]", (els) => els.map((e) => ({ id: e.dataset.animPlay, kind: e.dataset.kind, shots: e.dataset.shots.split(",").map(Number) })));
  const todo = cards.filter((c) => (only.length ? only.includes(c.id) : all || !existsSync(join(OUT, `${c.id}-1.webp`))));
  console.log(`Gallery: ${cards.length} cards, ${todo.length} to picture.`);
  /**
   * A gameplay effect (battle/): its clock is stepped by hand to each moment, so the picture is the same on
   * any machine; cut out round the middle of the action (an attack from a button: the whole page).
   */
  const effect = async (c) => {
    await pg.setViewportSize({ width: 1200, height: 860 });
    await pg.evaluate(() => (window.__fxClock = 1000));
    await pg.locator(`[data-anim-play="${c.id}"]`).evaluate((e) => e.click());
    // (End the Overload's own cards: from the press, close to the button.)
    await pg.waitForSelector('.fx-preview .field[data-anim="1"], .fx-preview .end-overload.going', { timeout: 30000 });
    const mid = await pg.evaluate(() => {
      const f = document.querySelector(".fx-preview .field");
      const r = f.getBoundingClientRect();
      const b = document.querySelector(".fx-preview .end-overload")?.getBoundingClientRect();
      if (b) return { x: b.left + b.width / 2, y: b.top + b.height / 2, s: b.width * 0.55, all: false, foot: f.getBoundingClientRect().bottom };
      const [x, y] = JSON.parse(f.dataset.sectors)["0,1"];
      return { x: r.left + x, y: r.top + y, s: Number(f.dataset.tile) / 2, all: Boolean(document.querySelector(".fx-pv-panel")) };
    });
    const w = Math.min(1200, mid.all ? 1200 : mid.s * 8.6);
    const h = w / 1.6;
    const clip = { x: Math.min(1200 - w, Math.max(0, mid.x - w / 2)), y: Math.min((mid.foot ?? 860) - h, Math.max(0, mid.y - h / 2)), width: w, height: h };
    let t = 0;
    for (let i = 0; i < c.shots.length; i++) {
      while (t < c.shots[i] - 1e-6) {
        t = Math.min(c.shots[i], t + 0.08);
        await pg.evaluate((now) => new Promise((r) => ((window.__fxClock = now), requestAnimationFrame(() => requestAnimationFrame(r)))), 1000 + t * 1000);
      }
      await picture(c.id, i + 1, { clip });
    }
    await pg.evaluate(() => (window.__fxClock = undefined));
    await pg.click("[data-action=effect-close]");
    await pg.setViewportSize({ width: 960, height: 600 });
  };
  const picture = async (id, n, o = {}) => {
    const png = join(tmp, `${id}-${n}.png`);
    writeFileSync(png, await pg.screenshot({ type: "png", ...o }));
    const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-vf", "scale=320:200:flags=lanczos", "-quality", "62", join(OUT, `${id}-${n}.webp`)]);
    if (r.status !== 0) throw new Error(`ffmpeg failed for ${id}: ${r.stderr}`);
  };
  for (const c of todo) {
    if (c.kind === "effect") {
      await effect(c);
      made++;
      console.log(`  ${c.id}: ${c.shots.join(", ")} s`);
      continue;
    }
    await open();
    const card = pg.locator(`[data-anim-play="${c.id}"]`);
    const press = async () => {
      await card.scrollIntoViewIfNeeded();
      await card.click();
      return Date.now();
    };
    // The films drawn by the graphics card can be slow here: they are held still at each moment wanted.
    const intro = c.kind === "intro";
    const kill = (c.kind === "kill" || c.kind === "win") && !c.id.endsWith("-first"); // the 3D celebrations
    const doors = c.id === "logo-gate"; // the 3D doors and Mission intro (designer 2026-12-25)
    const deploy = c.id === "mission-intro";
    const held = intro || kill || doors || deploy || HELD.includes(c.id);
    const t0 = held ? 0 : await press();
    const lead = LEAD[c.kind] ?? 0;
    for (let i = 0; i < c.shots.length; i++) {
      if (intro) {
        // An intro can be drawn slowly here: it is held still at the moment wanted, one play a picture.
        await pg.evaluate((s) => localStorage.setItem("aphelion5.introAt", String(s)), c.shots[i]);
        await open();
        await press();
        await pg.waitForSelector(".bf-intro canvas[data-held]", { timeout: 60000 });
        await pg.waitForTimeout(1200); // the name and its mark have come up
      }
      const at = (lead + c.shots[i]) * 1000;
      const wait = at - (Date.now() - t0);
      if (held && !intro) {
        await pg.evaluate(([k, s]) => localStorage.setItem(k, String(s)), [kill ? "aphelion5.killAt" : doors ? "aphelion5.gateAt" : deploy ? "aphelion5.deployAt" : "aphelion5.outroAt", c.shots[i]]);
        await open();
        await press();
        await pg.waitForSelector(kill ? ".cb-kill3d[data-held]" : doors ? ".gate[data-held]" : deploy ? ".mi[data-held]" : ".ou canvas[data-held]", { timeout: 60000 });
        await pg.waitForTimeout(kill ? 500 : 1200);
      }
      if (!held && wait > 0) await pg.waitForTimeout(wait);
      await picture(c.id, i + 1);
    }
    if (held) await pg.evaluate(() => ["aphelion5.introAt", "aphelion5.outroAt", "aphelion5.killAt", "aphelion5.gateAt", "aphelion5.deployAt", "aphelion5.arrivalPick"].forEach((k) => localStorage.removeItem(k)));
    made++;
    console.log(`  ${c.id}: ${c.shots.join(", ")} s`);
  }
} finally {
  await browser.close();
  server.kill();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`Gallery: pictures made for ${made} cards in ${OUT}/.`);
makeSheets();
