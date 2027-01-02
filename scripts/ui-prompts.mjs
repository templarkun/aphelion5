// Browser check of the new question bar and tags (designer 2026-12-27): energy gained is chosen on tags
// that point at the Reserve; "Reveal a unit?" is answered on the sectors at once; a met Anomaly's Claim
// tag points at its card, its reward lights its place. Nothing covers the board on a phone.
// Called by ui-smoke.mjs (group "prompts"); can also run alone: node scripts/ui-prompts.mjs [url] [outDir].
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

async function open(browser, url, w, h, file, errors, features) {
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  if (features) await pg.addInitScript((f) => localStorage.setItem("aphelion5.features", f), JSON.stringify({ ...features, v: 5 }));
  pg.on("pageerror", (e) => errors.push(e.message));
  await pg.addInitScript(() => {
    localStorage.setItem("aphelion5.intro", "off");
    localStorage.setItem("aphelion5.intro.intro2", "seen");
  });
  await pg.goto(url);
  await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 15000 });
  await pg.getByRole("button", { name: "System options" }).click();
  await pg.getByRole("button", { name: "Paste a save…" }).click();
  await pg.locator("#textbox-text").fill(readFileSync(file, "utf8"));
  await pg.getByRole("button", { name: "Load" }).click();
  await pg.waitForSelector(".game[data-prompt]", { timeout: 15000 });
  await pg.waitForTimeout(1800);
  return pg;
}
/** Presses the unit or sector under a symbol: the symbol itself takes no press. */
export async function pressMark(pg, i) {
  const at = await pg.locator(".sector-mark").nth(i).evaluate((e) => [parseFloat(e.style.left), parseFloat(e.style.top)]);
  await pg.mouse.click(...at);
}
const prompt = (pg) => pg.locator(".game").getAttribute("data-prompt");
const box = (pg, sel) => pg.locator(sel).first().boundingBox();
/** How far apart a tag and the thing it points at are, sideways and up. */
async function gap(pg, tag, thing) {
  const a = await box(pg, tag);
  const b = await box(pg, thing);
  return a && b ? { x: Math.abs(a.x + a.width / 2 - (b.x + b.width / 2)), y: a.y - (b.y + b.height) } : { x: 999, y: 999 };
}

/**
 * Animated symbols instead of the buttons (Feature `choiceLook`, designer 2027-01-02): a symbol on every unit or
 * sector that can be chosen, none of today's buttons; the symbol takes no press, a press on the tile answers.
 */
async function symbolsCheck(browser, url, out, w, h, what, kind, errors, fails) {
  const pg = await open(browser, url, w, h, `${out}/${what}-save.json`, errors);
  const at = `symbols, ${what}, ${w} px`;
  await pg.waitForSelector(".sector-mark", { timeout: 15000 }).catch(() => undefined);
  const marks = await pg.locator(`.sector-mark[data-mark=${kind}]`).count();
  const buttons = await pg.locator(".unit-pick").count();
  await pg.screenshot({ path: `${out}/ui-symbols-${what}-${w}.png` });
  const asked = await prompt(pg);
  if (!(marks >= 2 && buttons === 0)) fails.push(`${at}: symbols ${marks}, buttons ${buttons}`);
  else {
    const centre = async (i) => {
      const b = await pg.locator(".sector-mark").nth(i).evaluate((e) => [parseFloat(e.style.left), parseFloat(e.style.top)]);
      return b;
    };
    const first = await centre(0);
    await pg.mouse.move(...first);
    await pg.waitForTimeout(250);
    const aim = await pg.locator(".sector-mark").evaluateAll((els) => els.map((e) => (e.classList.contains("aim") ? "aim" : e.classList.contains("aside") ? "aside" : "-")));
    if (aim[0] !== "aim" || aim.slice(1).some((x) => x !== "aside")) fails.push(`${at}: under the mouse ${aim.join()}`);
    await pg.mouse.click(...first);
    if (what === "pickmany") {
      await pg.waitForTimeout(300);
      const picked = await pg.locator(".mk-selected").count();
      if (picked !== 1) fails.push(`${at}: chosen ${picked}`);
      await pg.locator(".pick-foot .bubble.primary").click({ timeout: 12000 }).catch(() => fails.push(`${at}: no Confirm`));
    }
    await pg.waitForTimeout(900);
    if ((await prompt(pg)) === asked) fails.push(`${at}: a press on the tile did not answer "${asked}"`);
  }
  await pg.close();
}

export async function promptsCheck(browser, url, out) {
  const fails = [];
  const errors = [];
  for (const what of ["gain", "revealask", "anomaly", "pickdamage", "pickmany", "allieddrop"]) if (!existsSync(`${out}/${what}-save.json`)) fails.push(`no ${what} save`);
  if (fails.length) return `failed (${fails.join("; ")})`;
  const run = async ([w, h]) => {
    const at = `${w} px`;
    {
      const pg = await open(browser, url, w, h, `${out}/gain-save.json`, errors);
      await pg.waitForSelector(".point-bubble", { timeout: 10000 }).catch(() => undefined);
      const g = await gap(pg, '.point-bubble[data-point="Red"]', '[data-reserve="Red"]');
      if (g.x > 12 || g.y < 0 || g.y > 30) fails.push(`${at}: the +1 Red tag is not under the Red counter (${g.x.toFixed()}, ${g.y.toFixed()})`);
      const n = async () => Number(await pg.locator('[data-reserve="Red"] b').textContent());
      const before = await n();
      await pg.locator('.point-bubble[data-point="Red"]').click();
      const up = await n();
      const filled = await pg.locator(".hud-socket.full").count();
      await pg.locator(".hud-socket.full").first().click();
      const back = await n();
      if (up !== before + 1 || filled !== 1 || back !== before) fails.push(`${at}: gain: Reserve ${before}, ${up}, ${back}, sockets filled ${filled}`);
      const total = await pg.locator(".hud-socket").count();
      await pg.screenshot({ path: `${out}/ui-prompt-gain-${w}.png` });
      for (let i = 0; i < total; i++) await pg.locator(".point-bubble:not(:disabled)").first().click();
      await pg.waitForTimeout(500);
      if (/^Gain/.test(await prompt(pg))) fails.push(`${at}: the last energy did not answer`);
      await pg.close();
    }
    {
      const pg = await open(browser, url, w, h, `${out}/revealask-save.json`, errors);
      // The tags wait for the Field's first picture (a slow machine).
      await pg.waitForSelector(".sector-mark", { timeout: 10000 }).catch(() => undefined);
      const tags = await pg.locator(".sector-mark").count();
      const yes = await pg.locator(".ask-btn", { hasText: "Yes" }).count();
      const skip = await pg.locator(".pick-foot .bubble").count();
      const asked = await prompt(pg);
      await pg.screenshot({ path: `${out}/ui-prompt-reveal-${w}.png` });
      await pressMark(pg, 0);
      await pg.waitForTimeout(900);
      if (!(tags >= 1 && yes === 0 && skip === 1 && (await prompt(pg)) !== asked)) fails.push(`${at}: reveal: tags ${tags}, Yes ${yes}, Skip ${skip}, prompt after "${await prompt(pg)}"`);
      await pg.close();
    }
    {
      const pg = await open(browser, url, w, h, `${out}/anomaly-save.json`, errors);
      await pg.waitForSelector(".point-bubble", { timeout: 10000 }).catch(() => undefined);
      // The card springs in and the Field's first drawing can hold the page for seconds without a graphics card: the
      // tag follows its card once that is over (2027-01-02), so wait until it is there; it fails if it never is.
      let g = await gap(pg, ".point-bubble.claim", ".anomaly.met");
      for (const end = Date.now() + 10000; (g.x > 12 || g.y < 0 || g.y > 30) && Date.now() < end; g = await gap(pg, ".point-bubble.claim", ".anomaly.met")) await pg.waitForTimeout(200);
      if (g.x > 12 || g.y < 0 || g.y > 30) fails.push(`${at}: the Claim tag is not under its card (${g.x.toFixed()}, ${g.y.toFixed()})`);
      // On a phone the bar lies under the Field, not over the board.
      if (w < 900) {
        const bar = await box(pg, ".hud");
        const field = await box(pg, ".field");
        if (!bar || !field || bar.y < field.y + field.height) fails.push(`${at}: the question bar covers the Field`);
      }
      await pg.screenshot({ path: `${out}/ui-prompt-claim-${w}.png` });
      await pg.locator(".point-bubble.claim").first().click();
      await pg.waitForTimeout(700);
      const cards = await pg.locator(".hud .ask-btn").count();
      if (cards < 2) fails.push(`${at}: reward cards ${cards}`);
      else {
        await pg.locator(".hud .ask-btn[data-option=energy]").hover();
        await pg.waitForTimeout(200);
        const lit = await pg.locator(".game").getAttribute("data-lit");
        if (lit !== "reserve") fails.push(`${at}: the energy reward lights ${lit}`);
      }
      await pg.screenshot({ path: `${out}/ui-prompt-reward-${w}.png` });
      await pg.close();
    }
  };
  await Promise.all([run([1400, 900]), run([390, 844])]);
  await Promise.all([
    symbolsCheck(browser, url, out, 1400, 900, "pickdamage", "damage", errors, fails),
    symbolsCheck(browser, url, out, 390, 844, "pickmany", "bottom", errors, fails),
    symbolsCheck(browser, url, out, 390, 844, "allieddrop", "put", errors, fails),
  ]);
  if (errors.length) fails.push(`page errors: ${errors.slice(0, 3).join(" | ")}`);
  return fails.length ? `failed (${fails.join("; ")})` : "ok";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  console.log(JSON.stringify({ promptsCheck: await promptsCheck(browser, process.argv[2] ?? "http://localhost:4174", process.argv[3] ?? "dist/ui-check") }));
  await browser.close();
}
