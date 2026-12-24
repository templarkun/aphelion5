// Browser check of the Flagship in 3D on the Vessel screen (designer 2026-12-24): she appears, turns by herself, turns
// under a drag, turns to a Bay touched in the list and on her hull; the page still scrolls and fits on a phone; V2 and
// a device without fast graphics keep the blueprint; with reduced motion she stands still. Drawn without a graphics
// card here (`aphelion5.softgl`), slowly, so only what happens is checked, not how smoothly.
// Called by ui-smoke.mjs (group "vessel"); alone: node scripts/ui-vessel.mjs [url] [outDir] (with the graphics card).
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

async function open(browser, url, w, h, { soft = false, reduced = false, scale = 1 } = {}) {
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: reduced ? "reduce" : "no-preference" });
  await pg.addInitScript((s) => {
    try {
      localStorage.setItem("aphelion5.intro", "off");
      localStorage.setItem("aphelion5.intro.intro2", "seen");
      if (s) localStorage.setItem("aphelion5.softgl", "1");
    } catch {}
  }, soft);
  await pg.goto(url);
  await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 15000 });
  await pg.locator("[data-campaign]").first().click();
  await pg.locator("[data-action=campaign]").click();
  await pg.waitForSelector('.brief[data-step=vessel][data-busy="0"]', { timeout: 15000 });
  return pg;
}
const yaw = async (pg) => Number(await pg.locator("[data-shipview]").getAttribute("data-yaw"));
const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
/** Wait until her heading passes the test; a slow machine draws her in few pictures, so it may take a while. */
async function until(pg, ok, ms) {
  const end = Date.now() + ms;
  let y = await yaw(pg);
  while (!ok(y) && Date.now() < end) {
    await pg.waitForTimeout(250);
    y = await yaw(pg);
  }
  return y;
}

export async function vesselCheck(browser, url, out, soft = true) {
  const fails = [];
  const errors = [];
  const one = async (w, h, opt, name) => {
    const pg = await open(browser, url, w, h, { soft, ...opt });
    pg.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
    await pg.locator("[data-company=V1]").click();
    const there = await pg.waitForSelector("[data-shipview=V1][data-ship='1']", { timeout: 40000 }).then(() => true, () => false);
    if (!there) {
      fails.push(`${name}: the ship did not appear`);
      return pg.close();
    }
    const plans = Number(await pg.locator("[data-shipview] .sv-bay").count());
    await pg.waitForTimeout(700);
    await pg.screenshot({ path: `${out}/ui-ship-${name}-1.png` });
    await pg.waitForTimeout(3200);
    const a = await yaw(pg);
    await pg.waitForTimeout(3000);
    const b = opt.reduced ? await yaw(pg) : await until(pg, (y) => apart(a, y) >= 2, soft ? 30000 : 0);
    await pg.screenshot({ path: `${out}/ui-ship-${name}-2.png` });
    const turns = opt.reduced ? a === b : apart(a, b) >= 2;
    await pg.locator("[data-shipview]").evaluate((e) => e.scrollIntoView({ block: "center" }));
    await pg.waitForTimeout(300);
    const box = await pg.locator("[data-shipview]").boundingBox();
    // A place on the picture clear of the Bays' marks (they move with her as she turns, and are buttons).
    const [cx, cy] = await pg.evaluate((b) => {
      for (const fy of [0.86, 0.94, 0.08, 0.7, 0.2])
        for (const fx of [0.5, 0.3, 0.12]) {
          const [x, y] = [b.x + b.width * fx, b.y + b.height * fy];
          const e = document.elementFromPoint(x, y);
          if (e?.closest("[data-shipview]") && !e.closest("button")) return [x, y];
        }
      return [b.x + b.width * 0.5, b.y + b.height * 0.86];
    }, box);
    await pg.mouse.move(cx, cy);
    await pg.mouse.down();
    await pg.mouse.move(cx + box.width * 0.15, cy, { steps: 4 });
    await pg.mouse.move(cx + box.width * 0.3, cy, { steps: 4 });
    await pg.waitForTimeout(400);
    const c = await until(pg, (y) => apart(b, y) > 30, soft ? 15000 : 0);
    await pg.mouse.up();
    const dragged = apart(b, c) > 30;
    // A Bay on her hull: she turns to it, and its line in the list lights up.
    await pg.locator("[data-shipbay='2']").click({ force: true });
    await pg.waitForTimeout(soft ? 4000 : 1800);
    const d = await until(pg, (y) => apart(y, 78) < 12, soft ? 30000 : 0);
    const pressed = await pg.locator("[data-shipbay='2']").getAttribute("aria-pressed");
    await pg.screenshot({ path: `${out}/ui-ship-${name}-3.png` });
    const toBay = apart(d, 78) < 12 && pressed === "true";
    const sw = await pg.evaluate(() => document.documentElement.scrollWidth);
    // Without a ship of its own yet: the blueprint.
    await pg.locator("[data-company=V2]").click();
    await pg.waitForTimeout(400);
    const v2 = (await pg.locator("[data-shipview=V2] svg[role=img]").count()) === 1 && (await pg.locator("[data-shipview=V2][data-ship]").count()) === 0;
    if (!(plans === 3 && turns && dragged && toBay && v2 && sw <= w + 2)) fails.push(`${name}: bays ${plans}, by herself ${a}>${b}, drag >${c}, bay 2 >${d} (${pressed}), V2 blueprint ${v2}, width ${sw}`);
    await pg.close();
  };
  await Promise.all([one(1400, 900, {}, "pc"), one(390, 844, soft ? {} : { scale: 3 }, "phone"), one(1100, 800, { reduced: true }, "still")]);
  if (!soft) await one(1920, 1080, {}, "big");
  // Without fast graphics: the blueprint, and nothing breaks.
  const pg = await open(browser, url, 1100, 800, {});
  await pg.evaluate(() => localStorage.setItem("aphelion5.films", "light"));
  await pg.locator("[data-company=V2]").click();
  await pg.locator("[data-company=V1]").click();
  await pg.waitForTimeout(900);
  await pg.screenshot({ path: `${out}/ui-ship-plan.png` });
  if ((await pg.locator("[data-shipview=V1][data-ship]").count()) !== 0 || (await pg.locator("[data-shipview=V1] svg[role=img]").count()) !== 1) fails.push("light films: no blueprint");
  await pg.close();
  if (errors.length) fails.push(`errors ${errors.join(" | ").slice(0, 300)}`);
  return fails.length ? `failed (${fails.join("; ")})` : "ok";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
  console.log(await vesselCheck(b, process.argv[2] ?? "http://localhost:5199", process.argv[3] ?? "dist/ui-check", false));
  await b.close();
}
