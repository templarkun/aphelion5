// Pictures of the test page: node shoot.mjs <folder>   (each way to open, at several moments)
import { createRequire } from "node:module"; import { pathToFileURL, fileURLToPath } from "node:url"; import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const out = process.argv[2]; const only = process.argv[3];
// drag: turn the ship by this many pixels first; live: let it play, then report how fast it draws.
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const url = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), "index.html")).href;
const S = (pick, g, more) => [1200, 800, { pick, g, ...more }];
const shots = { closed: S(0, 0), together: S(0, 1), wave1: S(1, 0.25), wave2: S(1, 0.5), wave3: S(1, 0.75), one1: S(2, 0.25), one2: S(2, 0.5), one3: S(2, 0.75), little: S(1, 0.5, { wide: 0 }), all: [1600, 800, { all: true, g: 0.5 }], under: [1200, 800, { pick: 1, g: 0.5 }, [-60, -150]], live: [1180, 820, null], phone: [390, 844, { pick: 1, g: 0.5 }] };
for (const [name, [width, height, s, drag]] of Object.entries(shots)) { if (only && !only.split(",").includes(name)) continue;
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: ["live", "all"].includes(name) ? 2 : 1 }); p.on("console", (m) => console.log(name, m.text())); p.on("pageerror", (e) => console.log(name, "ERROR", e.message));
  if (s) await p.addInitScript((s) => { window.__still = { all: false, play: false, ...s }; }, s); await p.goto(url); await p.waitForTimeout(1800); if (drag) { await p.mouse.move(700, 400); await p.mouse.down(); await p.mouse.move(700 + drag[0], 400 + drag[1], { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(200); }
  if (!s) { const n = await p.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(); const f = () => { n++; performance.now() - t > 6000 ? r(n / 6) : requestAnimationFrame(f); }; f(); })); console.log("pictures a second", n); await p.click("#all"); await p.click('#small [data-k="2"]'); console.log(await p.evaluate(() => document.querySelector('#small [data-k="2"]').getAttribute("aria-pressed"))); }
  await p.screenshot({ path: path.join(out, name + ".png") }); console.log(name, JSON.stringify(await p.evaluate(() => window.__info))); await p.close(); }
await b.close();
