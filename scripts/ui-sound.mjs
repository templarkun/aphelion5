// Browser check of the sound (designer 2026-11-22): the three sliders in System options and in the game's
// Menu (kept after a reload, the Menu stays open while dragging), every packed file unpacks in the browser,
// and the game asks for the right sounds as things happen (End the Overload: its button, the Overload's end).
// Music (designer 2026-12-19): the Command Deck plays the theme; an Overload plays a piece from the Overload
// pool; the Menu names it with a Copy button; after the Overload's end the music leaves the Overload pool.
// Called by ui-smoke.mjs (group "sound"); can also run alone: node scripts/ui-sound.mjs [url] [outDir].
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { openGallery, playOutro } from "./ui-play.mjs";

async function open(browser, url, w, h) {
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await pg.addInitScript(() => {
    try {
      localStorage.setItem("aphelion5.intro", "off");
      localStorage.setItem("aphelion5.intro.intro2", "seen");
    } catch {}
  });
  await pg.goto(url);
  await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 10000 });
  return pg;
}
const setRange = (pg, sel, v) =>
  pg.locator(sel).first().evaluate((el, v) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    set.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, v);

/**
 * The films' sound (designer 2026-12-24): from the gallery, the capital ship intro, Void Seal and Withdrawal
 * each play their score and background with the Command Deck's theme silent, and ask for their effects in
 * order; a skipped film keeps its score's calm end under the Debrief; afterwards the theme comes back.
 */
async function filmSounds(browser, url, errors) {
  const fails = [];
  const pg = await open(browser, url, 900, 600);
  pg.on("pageerror", (e) => errors.push(e.message));
  const film = () => pg.evaluate(() => window.__film());
  const playing = (id) => pg.waitForFunction((id) => window.__film()?.id === id && window.__film().playing.some((f) => f.startsWith("music-film-")) && window.__film().playing.some((f) => f.startsWith("ambient-film-")), id, { timeout: 25000 }).catch(() => {});
  const inOrder = (log, want) => want.reduce((i, w) => (i < 0 ? i : log.indexOf(w, i) < 0 ? -1 : log.indexOf(w, i) + 1), 0) >= 0;
  const clear = () => pg.evaluate(() => window.__soundLog.splice(0));

  await openGallery(pg);
  await clear();
  await pg.locator('[data-anim-play="intro-intro2-first"]').click();
  await playing("intro");
  const i = await film();
  const deck = await pg.evaluate(() => window.__music().mode);
  if (!i || i.score !== "music-film-intro" || !i.playing.includes("ambient-film-intro") || deck !== "off") fails.push(`intro film: ${JSON.stringify(i)}, deck music ${deck}`);
  await pg.waitForSelector(".bf-intro", { state: "detached", timeout: 30000 }).catch(() => fails.push("intro film did not end"));
  let log = await pg.evaluate(() => [...window.__soundLog]);
  if (!inOrder(log, ["intro-ignite", "orbit-lock", "intro-burn"])) fails.push(`intro effects: ${log.join(", ")}`);
  await pg.waitForFunction(() => window.__music().mode === "menu", null, { timeout: 5000 }).catch(() => fails.push("the theme is not back after the intro"));

  for (const [id, score, want] of [
    ["voidseal", /^music-film-voidseal$/, ["void-drone", "voidseal-ship-pass", "seal-anchor-launch", "seal-anchor-strike", "seal-weave", "seal-weave-web", "seal-thrum", "seal-lance-charge", "seal-lance-fire", "void-collapse", "void-release", "starlight-return", "seal-beacon"]],
    ["withdrawal", /^music-film-withdrawal(-2)?$/, ["overrun", "siege-lance", "evac-launch", "hull-impact", "jump-charge", "hull-breach", "jump"]],
    ["homecoming", /^music-film-homecoming$/, ["jump-arrival", "home-ship-pass", "escort-flyby", "escort-spiral", "home-stream", "home-crystal", "dock-clamp", "home-shell", "home-wave"]],
    ["orbital", /^music-film-orbital$/, ["sky-beam", "flagship-arrive", "orbital-lock", "sat-snap", "grid-sweep", "asset-secured", "claim-build", "claim-beacon", "claim-dawn"]],
    ["terraformer2", /^music-film-terraformer2(-2)?$/, ["bay-doors", "retro-thrust", "reentry-streak", "terraform-shockwave", "world-dawn", "world-wave"]],
    ["sunforge", /^music-film-sunforge(-2)?$/, ["forge-swarm", "forge-shell", "forge-keystone", "forge-eclipse", "forge-thrum", "forge-ignite", "forge-jets", "forge-relay", "forge-lattice"]],
    ["surface", /^music-film-surface(-2)?$/, ["spire-ignition", "atmosphere-clear", "water-flow", "lifter-pass", "river-flight", "bridge-lock", "river-sea", "ship-descend"]],
    ["starchart", /^music-film-starchart$/, ["chart-charge", "chart-jump", "star-ignite", "constellation-link", "chart-return", "chart-unfold", "star-nova", "chart-ascend", "galaxy-wave"]],
    ["signal", /^music-film-signal$/, ["hostile-surge", "sector-fall", "signal-glitch", "beacon-lost", "screen-off"]],
  ]) {
    await clear();
    await playOutro(pg, id);
    await playing(id);
    const f = await film();
    if (!f || !score.test(f.score ?? "") || f.playing.length < 2) fails.push(`${id}: ${JSON.stringify(f)}`);
    await pg.waitForSelector(`[data-outro=${id}][data-phase=debrief]`, { timeout: 60000 }).catch(() => fails.push(`${id}: no Debrief`));
    log = await pg.evaluate(() => [...window.__soundLog]);
    if (!inOrder(log, want)) fails.push(`${id} effects: ${log.join(", ")}`);
    await pg.locator(".ou button", { hasText: /Return/ }).click();
    await pg.waitForSelector(".ou", { state: "detached", timeout: 15000 }).catch(() => fails.push(`${id}: did not close`));
    if (await film()) fails.push(`${id}: its sound goes on after it closed`);
  }
  // Skipped at the start: the score jumps to its calm end, and the light's background plays, not the dark's.
  await playOutro(pg, "voidseal");
  await playing("voidseal");
  const at = { position: { x: 30, y: 300 } };
  await pg.locator(".ou").click(at);
  await pg.locator(".ou").click(at);
  await pg.waitForFunction(() => window.__film()?.playing.includes("ambient-film-nebula"), null, { timeout: 8000 }).catch(() => {});
  const sk = await film();
  if (!sk || !sk.playing.includes("music-film-voidseal") || !sk.playing.includes("ambient-film-nebula") || sk.playing.includes("ambient-film-void")) fails.push(`skipped: ${JSON.stringify(sk)}`);
  // Back in the gallery after a skipped film the theme plays again (2026-12-24).
  const theme = (what) => pg.waitForFunction(() => window.__music().mode === "menu" && window.__music().playing.includes("music-theme"), null, { timeout: 12000 }).catch(() => fails.push(`the theme is not back after ${what}`));
  await pg.locator(".ou button", { hasText: /Return/ }).click({ timeout: 10000 }).catch(() => fails.push("no Return after a skipped outro"));
  await pg.waitForSelector(".ou", { state: "detached", timeout: 15000 }).catch(() => {});
  await theme("a skipped outro");
  await pg.locator('[data-anim-play="intro-intro2-first"]').click();
  await playing("intro");
  // Straight with the mouse: on a slow machine one locator click takes over a second, longer than the two taps may be apart.
  for (let k = 0; k < 3 && !(await pg.locator(".bf-intro.bf-leave").count()) && (await pg.locator(".bf-intro").count()); k++) {
    await pg.mouse.click(30, 300);
    await pg.mouse.click(30, 300);
  }
  await pg.waitForSelector(".bf-intro", { state: "detached", timeout: 8000 }).catch(() => fails.push("the intro did not skip"));
  await theme("a skipped intro");

  // The mission intro before the Field (designer 2026-12-24): the main intro's score; the music waits for it.
  await clear();
  await pg.locator('[data-anim-play="mission-intro"]').click();
  await playing("intro");
  const mi = await film();
  const miMode = await pg.evaluate(() => window.__music().mode);
  if (mi?.id !== "intro" || miMode !== "off") fails.push(`mission intro: ${JSON.stringify(mi)}, music ${miMode}`);
  await pg.waitForSelector("[data-mission-intro]", { state: "detached", timeout: 15000 }).catch(() => fails.push("mission intro did not end"));
  const waits = await pg.evaluate(() => window.__music().mode);
  log = await pg.evaluate(() => [...window.__soundLog]);
  if (waits !== "off" || !inOrder(log, ["orbit-lock", "intro-burn"])) fails.push(`mission intro: music ${waits} as it ends, effects ${log.join(", ")}`);
  await pg.waitForFunction(() => window.__music().mode === "menu", null, { timeout: 6000 }).catch(() => fails.push("the theme is not back after the mission intro"));
  await pg.close();

  // The short intro of a returning player: the end of the same score; the theme waits.
  const sh = await browser.newPage({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 });
  sh.on("pageerror", (e) => errors.push(e.message));
  await sh.addInitScript(() => {
    localStorage.setItem("aphelion5.intro", "seen"); // ui-smoke.mjs switches the intro off otherwise
    localStorage.setItem("aphelion5.intro.intro2", "seen");
  });
  await sh.goto(url);
  await sh.waitForSelector(".bf-intro[data-intro=short]", { timeout: 20000, state: "attached" }).catch(() => fails.push("no short intro"));
  await sh.locator("[data-action=begin]").click({ timeout: 20000 }).catch(() => fails.push("short intro: no tap to begin"));
  await sh.waitForFunction(() => window.__film()?.playing.includes("music-film-intro"), null, { timeout: 8000 }).catch(() => fails.push("short intro: no score"));
  const shMode = await sh.evaluate(() => window.__music().mode);
  await sh.waitForSelector(".bf-intro", { state: "detached", timeout: 15000 }).catch(() => fails.push("short intro did not end"));
  const shLog = await sh.evaluate(() => [...window.__soundLog]);
  const shAfter = await sh.evaluate(() => window.__music().mode);
  if (shMode !== "off" || shAfter !== "off" || !shLog.includes("intro-burn")) fails.push(`short intro: music ${shMode}, then ${shAfter}, effects ${shLog.join(", ")}`);
  await sh.waitForFunction(() => window.__music().mode === "menu", null, { timeout: 6000 }).catch(() => fails.push("no theme after the short intro"));
  await sh.close();
  return fails;
}

/**
 * The sounds are files of their own (2026-12-24). With every sound file refused the game plays on, silent,
 * with no error; on a slow connection a film starts all the same, waits only a short while, and its score
 * joins in at the film's own second; "Tap to begin" has its score from the start.
 */
async function hardConnection(browser, url) {
  const fails = [];
  const errors = [];
  // Refused: the intro runs to its end and the briefing works.
  const no = await browser.newPage({ viewport: { width: 900, height: 600 } });
  no.on("pageerror", (e) => errors.push(e.message));
  await no.addInitScript(() => localStorage.setItem("aphelion5.intro", "")); // the intro on, a first visit
  let refused = 0;
  await no.route("**/audio/*.mp3", (r) => (refused++, r.abort()));
  await no.goto(url);
  await no.locator("[data-action=begin]").click({ timeout: 15000 });
  await no.waitForSelector(".bf-intro", { state: "detached", timeout: 40000 }).catch(() => fails.push("no sound files: the intro did not end"));
  await no.getByRole("button", { name: "System options" }).click({ timeout: 8000 }).catch(() => fails.push("no sound files: the briefing does not answer"));
  const none = await no.evaluate(() => window.__soundDecoded());
  if (!refused || none) fails.push(`no sound files: ${refused} refused, ${none} unpacked`);
  await no.close();

  // Slow: each sound file takes 5 seconds.
  const slow = await open(browser, url, 900, 600);
  slow.on("pageerror", (e) => errors.push(e.message));
  await slow.route("**/music-film-*.mp3", async (r) => {
    await new Promise((f) => setTimeout(f, 5000));
    await r.continue().catch(() => {});
  });
  await slow.reload();
  await slow.waitForSelector(".brief[data-step=campaign]", { timeout: 10000 });
  await openGallery(slow);
  await slow.locator('[data-anim-play="intro-intro2-first"]').click();
  await slow.waitForFunction(() => window.__film(), null, { timeout: 4500 }).catch(() => fails.push("slow files: the film waited too long"));
  const before = await slow.evaluate(() => window.__film());
  await slow.waitForFunction(() => window.__film()?.drift !== undefined, null, { timeout: 9000 }).catch(() => fails.push("slow files: the score never joined in"));
  await slow.waitForTimeout(500);
  const after = await slow.evaluate(() => window.__film());
  if (before?.playing.some((f) => f.startsWith("music-")) || Math.abs(after?.drift ?? 9) > 0.15) fails.push(`slow files: before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`);
  await slow.close();
  if (errors.length) fails.push(`hard connection, page errors: ${errors.slice(0, 3).join(" | ")}`);
  return fails;
}

export async function soundCheck(browser, url, out) {
  const fails = [];
  const errors = [];
  const pg = await open(browser, url, 1400, 900);
  pg.on("pageerror", (e) => errors.push(e.message));
  // 1. System options: three sliders; a change is kept after a reload.
  await pg.getByRole("button", { name: "System options" }).click();
  const n = await pg.locator('[role=dialog] input[type=range][data-volume]').count();
  await setRange(pg, '[role=dialog] [data-volume="music"]', 30);
  await pg.screenshot({ path: `${out}/ui-sound-options.png` });
  // The first tap made the player: every file unpacks.
  const known = await pg.evaluate(() => window.__sounds().length);
  const files = await pg.evaluate(() => window.__soundFiles());
  // Two versions of each effect and the ambient files unpack ahead (sound.ts unpackedAhead).
  const ahead = await pg.evaluate(() => window.__soundAhead());
  await pg.waitForFunction((k) => window.__soundDecoded() >= k, ahead, { timeout: 15000 }).catch(() => {});
  const decoded = await pg.evaluate(() => window.__soundDecoded());
  // Music is unpacked only when it plays: the Command Deck's theme.
  await pg.waitForFunction(() => window.__music().playing.includes("music-theme"), null, { timeout: 15000 }).catch(() => {});
  const deck = await pg.evaluate(() => window.__music());
  if (deck.mode !== "menu" || !deck.playing.includes("music-theme")) fails.push(`deck music: ${JSON.stringify(deck)}`);
  await pg.reload();
  await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 10000 });
  await pg.getByRole("button", { name: "System options" }).click();
  const kept = await pg.locator('[role=dialog] [data-volume="music"]').inputValue();
  if (n !== 3 || kept !== "30") fails.push(`options: sliders ${n}, music kept ${kept}`);
  if (known < 19 || files < 57 || decoded < ahead - 1) fails.push(`files: ${known} sounds, ${decoded} of ${ahead} unpacked`);

  // 2. In the game: the Menu's sliders, the Menu stays open; End the Overload asks for its sounds.
  if (existsSync(`${out}/exposure-save.json`)) {
    await pg.getByRole("button", { name: "Paste a save…" }).click();
    await pg.locator("#textbox-text").fill(readFileSync(`${out}/exposure-save.json`, "utf8"));
    await pg.getByRole("button", { name: "Load" }).click();
    await pg.waitForSelector(".game[data-prompt]", { timeout: 15000 }).catch(() => {});
    await pg.waitForTimeout(1200);
    await pg.getByRole("button", { name: "Menu" }).click();
    const inMenu = await pg.locator('.menu input[type=range][data-volume]').count();
    await setRange(pg, '.menu [data-volume="sfx"]', 55);
    await pg.locator('.menu [data-volume="ambient"]').click();
    const stillOpen = await pg.locator(".menu").count();
    await pg.waitForFunction(() => window.__music().playing.some((f) => f.startsWith("music-overload-")), null, { timeout: 15000 }).catch(() => {});
    const ov = await pg.evaluate(() => window.__music());
    const np = await pg.locator(".menu [data-np-name]").textContent().catch(() => "");
    const copyBtn = await pg.locator('.menu [data-action="copy-track"]').count();
    if (ov.mode !== "overload" || !ov.playing.some((f) => f.startsWith("music-overload-")) || !ov.ambient) fails.push(`overload music: ${JSON.stringify(ov)}`);
    if (!np || !/Overload/.test(np) || copyBtn !== 1) fails.push(`now playing: "${np}", copy buttons ${copyBtn}`);
    // Ambience (designer 2026-12-19): one of the three beds; a ship sound on demand, in an Overload only a reactor one.
    const shot = await pg.evaluate(() => window.__ambientShot());
    if (!/^ambient-(field|bridge|hull)$/.test(ov.bed ?? "") || !/^ambient-oneshot-(reactor-swell|coolant-vent|power-shift)$/.test(shot ?? "")) fails.push(`ambience: bed ${ov.bed}, Overload shot ${shot}`);
    await pg.locator(".menu").screenshot({ path: `${out}/ui-sound-menu.png` });
    await pg.locator(".menu-wrap > button").click();
    if (inMenu !== 3 || !stillOpen) fails.push(`menu: sliders ${inMenu}, open after a slider tap ${stillOpen}`);
    await pg.evaluate(() => window.__soundLog.splice(0));
    await pg.locator(".end-overload").click();
    await pg.waitForTimeout(4500);
    const log = await pg.evaluate(() => [...window.__soundLog]);
    for (const want of ["tap", "end-button", "overload-end", "exposure"]) if (!log.includes(want)) fails.push(`End the Overload: no "${want}" (${log.join(", ")})`);
    const after = await pg.evaluate(() => window.__music());
    if (after.mode === "overload") fails.push(`music after the Overload: ${JSON.stringify(after)}`);
    if (after.bed !== ov.bed) fails.push(`the bed changed after the Overload: ${ov.bed} -> ${after.bed}`);
    // Continuous (default): a gameplay piece plays after the Overload, no silence (designer 2026-12-19).
    await pg.waitForFunction(() => window.__music().playing.some((f) => f.startsWith("music-wave-")), null, { timeout: 20000 }).catch(() => {});
    const cont = await pg.evaluate(() => window.__music());
    if (cont.style !== "continuous" || cont.want !== "play" || !cont.playing.some((f) => f.startsWith("music-wave-"))) fails.push(`continuous: ${JSON.stringify(cont)}`);
    // An Omega revealed brings the Overload music for a while.
    await pg.evaluate(() => window.__musicTrigger("omega-reveal"));
    await pg.waitForTimeout(300);
    const boost = await pg.evaluate(() => window.__music());
    if (!boost.boost || boost.want !== "overload" || !/^Overload/.test(boost.now ?? "")) fails.push(`omega reveal: ${JSON.stringify(boost)}`);
    // The switch in the Menu: Waves; a quiet phase is quiet, not silent, and a Sentinel revealed ends it.
    await pg.screenshot({ path: `${out}/ui-music-before-menu.png` });
    await pg.locator(".menu-wrap > button").first().click({ timeout: 8000 }).catch((e) => fails.push(`menu after the Overload: ${String(e).slice(0, 80)}`));
    await pg.locator('.menu [data-music-style="waves"]').click();
    const pressed = await pg.locator('.menu [data-music-style="waves"][aria-pressed="true"]').count();
    const stored = await pg.evaluate(() => localStorage.getItem("aphelion5.musicStyle"));
    if (pressed !== 1 || stored !== "waves") fails.push(`style switch: pressed ${pressed}, stored ${stored}`);
    await pg.evaluate(() => window.__musicQuiet());
    await pg.waitForTimeout(9000);
    const q = await pg.evaluate(() => window.__music());
    const qText = await pg.locator(".menu [data-np-name]").textContent().catch(() => "");
    if (!q.quiet || q.level <= 0 || q.level > 0.2 || !q.playing.length || !/quiet/.test(qText ?? "")) fails.push(`quiet phase: ${JSON.stringify(q)} "${qText}"`);
    await pg.locator(".menu").screenshot({ path: `${out}/ui-music-style.png` });
    await pg.evaluate(() => window.__musicTrigger("sentinel-reveal"));
    await pg.waitForTimeout(4600);
    const back = await pg.evaluate(() => window.__music());
    if (back.quiet || back.level < 0.95) fails.push(`back after a Sentinel: ${JSON.stringify(back)}`);
    await pg.locator('.menu [data-music-style="continuous"]').click();
    await pg.locator(".menu-wrap > button").click();
  } else fails.push("no exposure save");
  await pg.close();
  fails.push(...(await filmSounds(browser, url, errors)));
  fails.push(...(await hardConnection(browser, url)));
  if (errors.length) fails.push(`page errors: ${errors.slice(0, 3).join(" | ")}`);
  return fails.length ? `failed (${fails.join("; ")})` : "ok";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const r = await soundCheck(browser, process.argv[2] ?? "http://localhost:4174", process.argv[3] ?? "dist/ui-check");
  console.log(JSON.stringify({ soundCheck: r }));
  await browser.close();
}
