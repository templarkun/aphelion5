// Browser check of how a unit's card opens (designer 2026-12-26, Feature "Unit info on PC"): right-click
// (the default, with a hint shown once), slower hover, Shift + hover; a long tap on touch as before.
// Called by ui-smoke.mjs (group "info"); alone: node scripts/ui-info.mjs [url] [outDir].
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

async function open(browser, url, file, mode, more = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, ...more });
  await ctx.addInitScript((m) => {
    try {
      localStorage.setItem("aphelion5.intro", "off");
      localStorage.setItem("aphelion5.intro.intro2", "seen");
      if (m) localStorage.setItem("aphelion5.features", JSON.stringify({ unitInfo: m }));
    } catch {}
    window.__menus = [];
    window.addEventListener("contextmenu", (e) => window.__menus.push(e.defaultPrevented));
  }, mode);
  const pg = await ctx.newPage();
  await pg.goto(url);
  await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 10000 });
  await pg.getByRole("button", { name: "System options" }).click();
  await pg.getByRole("button", { name: "Paste a save…" }).click();
  await pg.locator("#textbox-text").fill(readFileSync(file, "utf8"));
  await pg.getByRole("button", { name: "Load" }).click();
  await pg.waitForSelector(".game[data-prompt]", { timeout: 15000 }).catch(() => {});
  await pg.waitForTimeout(1200);
  return pg;
}

export async function infoCheck(browser, url, out) {
  const file = `${out}/drag-save.json`;
  if (!existsSync(file)) return "failed (no drag save)";
  const fails = [];
  const errors = [];
  const is = (what, got, want) => got === want || fails.push(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
  const watch = (pg) => pg.on("pageerror", (e) => errors.push(e.message));
  /** Two units that can be tapped (they open a pop-up), as places on the page. */
  const places = (pg) =>
    pg.evaluate(() => {
      const f = document.querySelector(".field");
      const r = f.getBoundingClientRect();
      return JSON.parse(f.dataset.choosable ?? "[]").filter((h) => !/^-?\d+,/.test(h.id)).map((h) => ({ x: r.left + h.x, y: r.top + h.y }));
    });
  const cards = (pg) => pg.locator(".info-pair").count();
  const text = (pg) => pg.locator(".info-pair").innerText().catch(() => "");
  const pops = (pg) => pg.locator(".popup").count();
  const hover = async (pg, p, wait) => {
    await pg.mouse.move(p.x - 12, p.y);
    await pg.mouse.move(p.x, p.y);
    await pg.waitForTimeout(wait);
  };

  // 1. Right-click, the default.
  {
    const pg = await open(browser, url, file);
    watch(pg);
    const [a, b] = await places(pg);
    if (!a || !b) return "failed (fewer than two units to tap)";
    await hover(pg, a, 1200);
    is("right: card on hover", await cards(pg), 0);
    is("right: hint", /Right-click a unit/.test(await pg.locator(".field-toast").innerText().catch(() => "")), true);
    await pg.screenshot({ path: `${out}/ui-info-hint.png` });
    await pg.mouse.click(a.x, a.y, { button: "right" });
    await pg.waitForTimeout(300);
    is("right: card", await cards(pg), 1);
    is("right: no pop-up of actions", await pops(pg), 0);
    const first = await text(pg);
    await pg.screenshot({ path: `${out}/ui-info-right.png` });
    await hover(pg, b, 300);
    is("right: stays while the mouse moves", await text(pg), first);
    await pg.mouse.click(b.x, b.y, { button: "right" });
    await pg.waitForTimeout(300);
    is("right: another unit, one card", await cards(pg), 1);
    await pg.keyboard.press("Escape");
    await pg.waitForTimeout(200);
    is("right: closed by Escape", await cards(pg), 0);
    // A left click still opens the actions; a right-click then swaps them for the card.
    await pg.mouse.click(a.x, a.y);
    await pg.waitForTimeout(500);
    is("right: left click opens the actions", await pops(pg), 1);
    await pg.mouse.click(a.x, a.y, { button: "right" });
    await pg.waitForTimeout(600);
    is("right: actions closed", await pops(pg), 0);
    is("right: card instead of them", await text(pg), first);
    await pg.mouse.click(a.x, a.y);
    await pg.waitForTimeout(500);
    is("right: a left click closes the card", await cards(pg), 0);
    is("right: and opens the actions", await pops(pg), 1);
    is("right: the browser's menu", (await pg.evaluate(() => window.__menus)).every(Boolean), true);
    // The hint only once.
    await pg.keyboard.press("Escape");
    await pg.waitForTimeout(5500);
    await hover(pg, b, 1200);
    is("right: hint again", await pg.locator(".field-toast").count(), 0);
    await pg.context().close();
  }
  // 2. Slower hover.
  {
    const pg = await open(browser, url, file, "slow");
    watch(pg);
    const [a, b] = await places(pg);
    await hover(pg, a, 300);
    is("slow: card after 0.3 s", await cards(pg), 0);
    await pg.waitForTimeout(900);
    is("slow: card after 1.2 s", await cards(pg), 1);
    await hover(pg, b, 200);
    is("slow: next unit waits", await cards(pg), 0);
    await pg.waitForTimeout(900);
    is("slow: then shows", await cards(pg), 1);
    is("slow: no hint", await pg.locator(".field-toast").count(), 0);
    await pg.context().close();
  }
  // 3. Shift + hover.
  {
    const pg = await open(browser, url, file, "shift");
    watch(pg);
    const [a, b] = await places(pg);
    await hover(pg, a, 1200);
    is("shift: card without Shift", await cards(pg), 0);
    await pg.keyboard.down("Shift");
    await pg.waitForTimeout(200);
    is("shift: card with Shift", await cards(pg), 1);
    await hover(pg, b, 200);
    is("shift: follows the mouse", await cards(pg), 1);
    await pg.keyboard.up("Shift");
    await pg.waitForTimeout(200);
    is("shift: gone as Shift is let go", await cards(pg), 0);
    await pg.context().close();
  }
  // 4. Touch: a long tap, whatever is chosen for the mouse.
  {
    const pg = await open(browser, url, file, undefined, { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    watch(pg);
    const [a] = await places(pg);
    const cdp = await pg.context().newCDPSession(pg);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [a] });
    await pg.waitForTimeout(800);
    is("touch: card while held", await cards(pg), 1);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await pg.waitForTimeout(300);
    is("touch: gone when let go", await cards(pg), 0);
    await pg.context().close();
  }
  if (errors.length) fails.push(`page errors: ${errors.join(" | ")}`);
  return fails.length ? `failed (${fails.join(" | ")})` : "ok";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const res = await infoCheck(browser, process.argv[2] ?? "http://localhost:4174", process.argv[3] ?? "dist/ui-check");
  console.log(res);
  await browser.close();
  process.exit(res === "ok" ? 0 : 1);
}
