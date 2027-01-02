// Browser check of the round of 2026-11-20 (designer): the big PC screen sizes, the Allied Drop look,
// no Ally line, and the features in the Menu. Called by ui-smoke.mjs; can also run alone:
// node scripts/ui-looks.mjs [url] [outDir]  (needs dist/ui-check/allieddrop-save.json and alert-save.json).
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { playCelebration } from "./ui-play.mjs";

async function open(browser, url, w, h, init) {
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await pg.addInitScript((t) => {
    try {
      localStorage.setItem("aphelion5.intro", "off");
      localStorage.setItem("aphelion5.intro.intro2", "seen");
      if (t) localStorage.setItem("aphelion5.features", t);
      else localStorage.removeItem("aphelion5.features");
    } catch {}
  }, init ?? "");
  await pg.goto(url);
  await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 10000 });
  return pg;
}
async function paste(pg, file) {
  await pg.getByRole("button", { name: "System options" }).click();
  await pg.getByRole("button", { name: "Paste a save…" }).click();
  await pg.locator("#textbox-text").fill(readFileSync(file, "utf8"));
  await pg.getByRole("button", { name: "Load" }).click();
  await pg.waitForSelector(".game[data-prompt]", { timeout: 15000 }).catch(() => {});
  await pg.waitForTimeout(1200);
}
const zoomOf = (pg, sel) => pg.locator(sel).first().evaluate((el) => getComputedStyle(el).zoom).catch(() => "?");

export async function looksCheck(browser, url, out) {
  const fails = [];
  const errors = [];
  const watch = (pg) => pg.on("pageerror", (e) => errors.push(e.message));

  // 1. Setup screens: 1.35 times bigger at 1920 px, unchanged at 1366 px (an iPad Pro sideways).
  for (const [w, want] of [
    [1920, "1.35"],
    [1366, "1"],
  ]) {
    const pg = await open(browser, url, w, 1000);
    watch(pg);
    const z = await zoomOf(pg, ".brief header.z-10");
    const allTile = await pg.locator("[data-compact='1'] svg.bf-tile").first().getAttribute("width").catch(() => "?");
    await pg.locator("[data-filter=Sentinel]").click().catch(() => {});
    await pg.waitForTimeout(300);
    const typeTile = await pg.locator("[data-compact='0'] svg.bf-tile").first().getAttribute("width").catch(() => "?");
    if (w === 1920) await pg.screenshot({ path: `${out}/ui-big-briefing.png` });
    const sw = await pg.evaluate(() => document.documentElement.scrollWidth);
    await pg.close();
    const typeWant = w === 1920 ? "96" : "84"; // 84 since T14_ART_10 (was 60)
    if (z !== want || typeTile !== typeWant || sw > w) fails.push(`briefing at ${w} px: zoom ${z} (want ${want}), All tile ${allTile}, type tile ${typeTile} (want ${typeWant}), page width ${sw}`);
  }

  // 2. The game at 1920 px: panels zoomed, Field not; the Anomaly bubbles keep their height; no "Ally" line.
  if (existsSync(`${out}/alert-save.json`)) {
    for (const w of [1920, 1366]) {
      const pg = await open(browser, url, w, 1000);
      watch(pg);
      await paste(pg, `${out}/alert-save.json`);
      const panel = await zoomOf(pg, ".game > .left.panel");
      const field = await zoomOf(pg, ".field");
      const anomalyH = await pg.locator(".anomaly").first().evaluate((el) => Math.round(el.getBoundingClientRect().height)).catch(() => 0);
      const ally = await pg.locator(".left.panel").innerText().then((t) => /\bAlly\b/.test(t));
      if (w === 1920) await pg.screenshot({ path: `${out}/ui-big-game.png` });
      await pg.close();
      const want = w === 1920 ? "1.25" : "1";
      if (panel !== want || field !== "1" || anomalyH < 55 || anomalyH > 66 || ally) fails.push(`game at ${w} px: panel zoom ${panel} (want ${want}), field zoom ${field}, Anomaly height ${anomalyH}, Ally line ${ally}`);
    }
  } else fails.push("no alert save");

  // 3. Allied Drop: the Mecha shown in a free corner of the Field; after "Put here" it is gone and the unit is on the sector.
  if (existsSync(`${out}/allieddrop-save.json`)) {
    const pg = await open(browser, url, 1400, 900);
    watch(pg);
    await paste(pg, `${out}/allieddrop-save.json`);
    const shown = await pg.locator("[data-ally-drop]").getAttribute("data-ally-drop").catch(() => null);
    // The card must not cover a sector centre.
    const clear = await pg.evaluate(() => {
      const card = document.querySelector("[data-ally-drop]")?.getBoundingClientRect();
      const f = document.querySelector(".field");
      if (!card || !f) return false;
      const r = f.getBoundingClientRect();
      const s = JSON.parse(f.dataset.sectors ?? "{}");
      return Object.values(s).every(([x, y]) => !(r.left + x > card.left && r.left + x < card.right && r.top + y > card.top && r.top + y < card.bottom));
    });
    await pg.screenshot({ path: `${out}/ui-allied-drop.png` });
    // Round 29, 2026-12-26: a right-click on the Ally's Mecha shows its card text (as units in the game); the next press closes it.
    await pg.locator("[data-ally-drop] .ally-drop-unit").click({ button: "right" });
    await pg.waitForTimeout(300);
    const cardText = (await pg.locator("[data-ally-card]").innerText().catch(() => "")) ?? "";
    await pg.screenshot({ path: `${out}/ui-allied-drop-card.png` });
    await pg.locator("[data-ally-drop] .ally-drop-unit").click({ button: "right" });
    await pg.waitForTimeout(200);
    const cardGone = (await pg.locator("[data-ally-card]").count()) === 0;
    const prompt0 = await pg.locator(".game").getAttribute("data-prompt");
    const pt = await pg.evaluate(() => {
      const f = document.querySelector(".field");
      const r = f.getBoundingClientRect();
      const [k, [x, y]] = Object.entries(JSON.parse(f.dataset.sectors))[0];
      return { k, x: r.left + x, y: r.top + y };
    });
    await pg.mouse.click(pt.x, pt.y);
    await pg.waitForTimeout(350);
    await pg.screenshot({ path: `${out}/ui-allied-drop-fall.png` });
    await pg.waitForTimeout(400);
    await pg.screenshot({ path: `${out}/ui-allied-drop-dust.png` });
    await pg.waitForTimeout(1400);
    const gone = (await pg.locator("[data-ally-drop]").count()) === 0;
    const prompt1 = await pg.locator(".game").getAttribute("data-prompt");
    await pg.close();
    if (!(shown && /^M_/.test(shown) && clear && gone && prompt1 !== prompt0 && /^Mecha\. Level/.test(cardText) && cardGone)) fails.push(`Allied Drop: shown ${shown}, clear of sectors ${clear}, gone after ${gone}, prompt "${prompt0}" -> "${prompt1}", card "${cardText.slice(0, 40)}" then gone ${cardGone}`);
  } else fails.push("no allied drop save");

  // 4. Features in the Menu: every choice is offered, kept in this browser, and the Field is drawn again.
  if (existsSync(`${out}/alert-save.json`)) {
    const pg = await open(browser, url, 1400, 900);
    watch(pg);
    await paste(pg, `${out}/alert-save.json`);
    await pg.getByRole("button", { name: /Menu/ }).click();
    await pg.locator(".features-menu summary").click();
    const offered = await pg.locator("[data-feature]").count();
    const shot = async () => (await pg.locator(".field canvas:not(.phase-sky)").screenshot()).toString("base64");
    await pg.waitForTimeout(300);
    const before = await shot();
    for (const id of ["corners:round", "depth:stackFine", "readyUnit:arcs", "readySector:pools", "names:hidden"]) {
      await pg.locator(`[data-feature="${id}"]`).click();
      await pg.waitForTimeout(150);
    }
    const pressed = await pg.locator("[data-feature][aria-pressed=true]").evaluateAll((els) => els.map((e) => e.getAttribute("data-feature")).join());
    await pg.waitForTimeout(400);
    const after = await shot();
    const kept = await pg.evaluate(() => localStorage.getItem("aphelion5.features"));
    await pg.screenshot({ path: `${out}/ui-features-menu.png` });
    await pg.close();
    const okKept = /"corners":"round"/.test(kept ?? "") && /stackFine/.test(kept ?? "") && /arcs/.test(kept ?? "") && /pools/.test(kept ?? "") && /"names":"hidden"/.test(kept ?? "");
    if (!(offered === 161 && pressed === "fonts:tektur,unitArt:painted,p07:a,levelLook:pebble,arrowLook:blade,tokenPlace:bottom,tokenSet:diamond,boostLook:gem,shieldLook:crystal,damageLook:shard,alertLook:original,corners:round,plateTexture:flat,plateBorder:none,plateHeight:flat,tilt:flat,depth:stackFine,darkLook:plain,readyUnit:arcs,readySector:pools,barrier:light,names:hidden,ground:none,overload:inflow,next:corner,gyroEnergy:tokens,endButton:sun,unitInfo:right,turnUnit:touch,choiceLook:symbols,stackOrder:bottom" && before !== after && okKept)) fails.push(`features: offered ${offered}, pressed ${pressed}, redrawn ${before !== after}, kept ${kept}`);
  }

  // 4b. The ground round the sectors (designer 2027-01-02, samples): none unless chosen; each choice is drawn, in an
  //     Overload under its sky; None takes it away again.
  if (existsSync(`${out}/alert-save.json`)) {
    const pg = await open(browser, url, 1100, 700);
    watch(pg);
    await pg.evaluate(() => localStorage.setItem("aphelion5.softgl", "1"));
    await paste(pg, `${out}/alert-save.json`);
    const at = () => pg.evaluate(() => { const c = document.querySelector(".field-ground"); return c && c.style.display !== "none" && document.querySelector(".field.has-ground") ? c.dataset.look : "none"; });
    const seen = [await at()];
    await pg.getByRole("button", { name: /Menu/ }).click();
    await pg.locator(".features-menu summary").click();
    for (const g of ["highlands", "painted", "dust", "survey", "faults", "none"]) {
      await pg.locator(`[data-feature="ground:${g}"]`).click();
      await pg.waitForFunction((g) => { const c = document.querySelector(".field-ground"); return g === "none" ? c?.style.display === "none" : c?.style.display !== "none" && c?.dataset.look === g; }, g, { timeout: 30000 }).catch(() => {});
      seen.push(await at());
    }
    await pg.close();
    if (seen.join() !== "none,highlands,painted,dust,survey,faults,none") fails.push(`ground: ${seen}`);
  }

  // 5. The solid plates and the tilted board (designer 2026-12-25), at 1180 and 390 px: chosen in the Menu the Field is
  //    drawn anew and leans back; every sector is tapped where it is seen; flat again, the picture is the first one.
  if (existsSync(`${out}/m03-save.json`)) {
    for (const [w, h, name] of [[1180, 820, ""], [390, 844, "-phone"]]) {
      const pg = await open(browser, url, w, h);
      watch(pg);
      await paste(pg, `${out}/m03-save.json`);
      const read = () => pg.evaluate(() => { const f = document.querySelector(".field"); return { tilt: f.dataset.tilt, sectors: JSON.parse(f.dataset.sectors), hits: JSON.parse(f.dataset.choosable), h: f.clientHeight, w: f.clientWidth }; });
      const flat = await read();
      const menu = async (...ids) => {
        await pg.getByRole("button", { name: /Menu/ }).click();
        await pg.locator(".features-menu summary").click();
        for (const id of ids) await pg.locator(`[data-feature="${id}"]`).click();
        await pg.waitForTimeout(700);
        await pg.keyboard.press("Escape");
        if (await pg.locator(".features-menu").count()) await pg.getByRole("button", { name: /Menu/ }).click();
        await pg.waitForTimeout(700);
      };
      await menu("plateTexture:worn", "plateBorder:dark", "plateHeight:stack", "tilt:strong");
      const leant = await read();
      await pg.screenshot({ path: `${out}/ui-tilt${name}.png` });
      const inside = Object.values(leant.sectors).every(([x, y]) => x > 0 && y > 0 && x < leant.w && y < leant.h);
      const moved = Object.keys(flat.sectors).filter((k) => Math.hypot(flat.sectors[k][0] - leant.sectors[k][0], flat.sectors[k][1] - leant.sectors[k][1]) > 3).length;
      let missed = 0;
      const names = [];
      for (const hit of leant.hits.filter((o, i, all) => all.findIndex((q) => q.k === o.k) === i)) {
        const r = await pg.locator(".field").boundingBox();
        await pg.mouse.click(r.x + hit.x, r.y + hit.y);
        await pg.waitForTimeout(500);
        const t = await pg.locator(".popup").first().innerText().catch(() => "");
        names.push(t.split("\n")[0]);
        if (!t) missed++;
        await pg.keyboard.press("Escape");
        await pg.mouse.click(r.x + 3, r.y + 3);
        await pg.waitForTimeout(350);
      }
      await menu("plateTexture:flat", "plateBorder:none", "plateHeight:flat", "tilt:flat");
      const back = await read();
      const same = JSON.stringify(back.sectors) === JSON.stringify(flat.sectors);
      await pg.close();
      if (!(flat.tilt === "0" && leant.tilt === "32" && back.tilt === "0" && inside && moved > 2 && leant.hits.length > 0 && missed === 0 && same)) fails.push(`tilt at ${w} px: ${flat.tilt} > ${leant.tilt} > ${back.tilt}, inside ${inside}, moved ${moved}, things to tap ${leant.hits.length}, missed ${missed} (${names.join()}), same as before ${same}`);
    }
    // A win starts from the flat board: a tilted Field lies down for it.
    const pg = await open(browser, url, 1180, 820, JSON.stringify({ tilt: "medium", plateHeight: "high" }));
    watch(pg);
    await pg.evaluate(() => {
      window.__tilts = [];
      setInterval(() => { const f = document.querySelector(".field"); if (f) window.__tilts.push([!!document.querySelector("[data-celebration]"), Number(f.dataset.tilt)]); }, 40);
    });
    await playCelebration(pg, "kill", "Alpha", "alphaDown");
    await pg.waitForSelector("[data-celebration]", { timeout: 12000 }).catch(() => {});
    await pg.waitForTimeout(2000);
    await pg.screenshot({ path: `${out}/ui-tilt-kill.png` });
    const ended = await pg.waitForSelector("[data-celebration-preview]", { state: "detached", timeout: 30000 }).then(() => true, () => false);
    const tilts = await pg.evaluate(() => window.__tilts);
    await pg.close();
    const leaned = tilts.some(([on, t]) => !on && t === 22);
    const on = tilts.filter(([c]) => c);
    // A slow machine reads it fewer times: a quarter off each end, never nothing left.
    const cut = Math.floor(on.length / 4);
    const lay = on.slice(cut, on.length - cut).every(([, t]) => t === 0);
    if (!(ended && leaned && on.length >= 20 && lay)) fails.push(`tilted board and a kill: ended ${ended}, leant before ${leaned}, seen ${on.length}, flat during ${lay} ${[...new Set(on.map(([, t]) => t))].join()}`);
  } else fails.push("no m03 save");

  // 6. Unit art, test batch (designer 2026-12-26): each style puts pictures on the units that have one (M_01 ... B_03),
  //    the Field looks different in each, and None (the default) draws none.
  const ART_STYLES = ["insignia", "painted", "insignia-gpt", "insignia-labs"]; // Painted GPT, Painted Labs removed 2027-01-02
  if (existsSync(`${out}/m03-save.json`)) {
    const seen = {};
    for (const style of ["none", ...ART_STYLES]) {
      for (const [w, h, name] of [[1400, 900, ""], [390, 844, "-phone"]]) {
        const pg = await open(browser, url, w, h, JSON.stringify({ unitArt: style, v: 3 }));
        watch(pg);
        await paste(pg, `${out}/m03-save.json`);
        await pg.waitForTimeout(500);
        const art = Number(await pg.locator(".field").getAttribute("data-art"));
        const pic = (await pg.locator(".field canvas:not(.phase-sky)").screenshot()).toString("base64");
        await pg.screenshot({ path: `${out}/ui-unit-art-${style}${name}.png` });
        await pg.close();
        seen[style + name] = { art, pic };
      }
    }
    const differ = new Set(["none", ...ART_STYLES].map((s) => seen[s].pic)).size === 5;
    const counts = Object.entries(seen).map(([k, v]) => `${k} ${v.art}`).join(", ");
    const ok = seen.none.art === 0 && seen["none-phone"].art === 0 && ART_STYLES.every((s) => seen[s].art > 0 && seen[s].art === seen[s + "-phone"].art);
    if (!(ok && differ)) fails.push(`unit art: ${counts}, pictures differ ${differ}`);
  } else fails.push("no m03 save for unit art");

  // 7. Strength, Shields and Damage (families since 2027-01-02) and their place: every family and every Mixed set puts the
  //    same number of pieces on the Field (the number is the Strength, 3.3) and looks different; the animated Alerts
  //    (2026-12-27) each show on every ready Alert; the bottom row and the middle look different. PC and phone.
  if (existsSync(`${out}/alert-save.json`)) {
    const seen = {};
    const mixed = (boostLook, shieldLook, damageLook) => ({ tokenSet: "mixed", boostLook, shieldLook, damageLook });
    const SETS = {
      plain: [{}, "original"],
      diamond: [{ tokenSet: "diamond" }, "core"],
      splinter: [{ tokenSet: "splinter" }, "fuse"],
      arrowhead: [{ tokenSet: "arrowhead" }, "overcharge"],
      slant: [{ tokenSet: "slant" }, "eclipse"],
      spark: [{ tokenSet: "spark" }, "detonator"],
      mix1: [mixed("gem", "aegis", "fissure"), "breach"],
      mix2: [mixed("spearhead", "weave", "1"), "core"],
      mix3: [mixed("ingot", "bubble", "torn"), "core"],
    };
    const LOOKS = Object.keys(SETS).filter((x) => x !== "plain");
    const runs = [...Object.keys(SETS).map((x) => [x, "bottom"]), ["diamond", "middle"]];
    for (const [look, place] of runs) {
      for (const [w, h, name] of [[1400, 900, ""], [390, 844, "-phone"]]) {
        const [set, alertLook] = SETS[look];
        const pg = await open(browser, url, w, h, JSON.stringify({ tokenPlace: place, ...set, alertLook, unitArt: "painted", v: 3 }));
        watch(pg);
        await paste(pg, `${out}/alert-save.json`);
        await pg.waitForTimeout(700);
        const tokens = Number(await pg.locator(".field").getAttribute("data-token-pics"));
        const alerts = Number(await pg.locator(".field").getAttribute("data-alert-lights"));
        const pic = (await pg.locator(".field canvas:not(.phase-sky)").screenshot()).toString("base64");
        await pg.screenshot({ path: `${out}/ui-tokens-${look}-${place}${name}.png` });
        await pg.close();
        seen[`${look}-${place}${name}`] = { tokens, alerts, pic };
      }
    }
    const rows = Object.entries(seen).map(([k, v]) => `${k} ${v.tokens}/${v.alerts}`).join(", ");
    const n = seen["plain-bottom"].tokens;
    const ok =
      n > 0 && Object.values(seen).every((v) => v.tokens === n) && seen["plain-bottom"].alerts === 0 &&
      LOOKS.every((l) => seen[`${l}-bottom`].alerts > 0) &&
      seen["diamond-bottom"].pic !== seen["diamond-middle"].pic &&
      new Set(LOOKS.map((l) => seen[`${l}-bottom`].pic)).size === LOOKS.length;
    if (!ok) fails.push(`token looks: ${rows}`);
  } else fails.push("no alert save for token looks");

  // 8. The attack arrows (designer 2027-01-02): a Field with three units that have two arrows each; every look draws all
  //    six and looks different. PC and phone.
  {
    const ARROWS = ["blade", "tracer", "chevrons", "original"];
    const seen = {};
    for (const [w, h, name] of [[1180, 820, ""], [360, 780, "-phone"]]) {
      await Promise.all(ARROWS.map(async (look) => {
        const pg = await open(browser, url, w, h, JSON.stringify({ arrowLook: look, v: 3 }));
        watch(pg);
        await paste(pg, "tests/fixtures/save-2027-01-02-arrows.json");
        await pg.waitForTimeout(700);
        const arrows = await pg.locator(".field").getAttribute("data-arrows");
        const pic = (await pg.locator(".field canvas:not(.phase-sky)").screenshot()).toString("base64");
        await pg.screenshot({ path: `${out}/ui-arrows-${look}${name}.png` });
        await pg.close();
        seen[look + name] = { arrows, pic };
      }));
    }
    const ok = ARROWS.every((l) => seen[l].arrows === `${l} 6` && seen[`${l}-phone`].arrows === `${l} 6`) && new Set(ARROWS.map((l) => seen[l].pic)).size === ARROWS.length;
    if (!ok) fails.push(`attack arrows: ${Object.entries(seen).map(([k, v]) => `${k}: ${v.arrows}`).join(", ")}`);
  }

  if (errors.length) fails.push(`page errors: ${errors.join(" | ")}`);
  return fails.length ? `failed (${fails.join(" | ")})` : "ok";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  console.log(JSON.stringify({ looksCheck: await looksCheck(browser, process.argv[2] ?? "http://localhost:4174", process.argv[3] ?? "dist/ui-check") }));
  await browser.close();
}
