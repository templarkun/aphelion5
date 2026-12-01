// The Animations gallery's preview pictures (designer 2026-12-01): plays each animation of the
// gallery (src/web/briefing/gallery.ts) in the built page and takes three pictures of it, at the
// moments listed on its card (`data-shots`), into art/gallery/<id>-<n>.webp (320 x 200, WebP).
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
const LEAD = { kill: 1.1, win: 2.1, outro: 0.2, intro: 0.1, missionIntro: 0.1, gate: 0 };

const browser = await chromium.launch();
let made = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("aphelion5.intro", "off");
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
  for (const c of todo) {
    await open();
    const card = pg.locator(`[data-anim-play="${c.id}"]`);
    await card.scrollIntoViewIfNeeded();
    await card.click();
    const t0 = Date.now();
    const lead = LEAD[c.kind] ?? 0;
    for (let i = 0; i < c.shots.length; i++) {
      const at = (lead + c.shots[i]) * 1000;
      const wait = at - (Date.now() - t0);
      if (wait > 0) await pg.waitForTimeout(wait);
      const png = join(tmp, `${c.id}-${i + 1}.png`);
      writeFileSync(png, await pg.screenshot({ type: "png" }));
      const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-vf", "scale=320:200:flags=lanczos", "-quality", "62", join(OUT, `${c.id}-${i + 1}.webp`)]);
      if (r.status !== 0) throw new Error(`ffmpeg failed for ${c.id}: ${r.stderr}`);
    }
    made++;
    console.log(`  ${c.id}: ${c.shots.join(", ")} s`);
  }
} finally {
  await browser.close();
  server.kill();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`Gallery: pictures made for ${made} cards in ${OUT}/.`);
