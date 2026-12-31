// Browser check of round 30 (designer 2026-11-22): each End the Overload look plays its own end on the page
// before Exposure; the Overload edge looks' new second parts and the two new looks draw without an error;
// the new ready looks. Called by ui-smoke.mjs (group "round30"); can also run alone:
// node scripts/ui-round30.mjs [url] [outDir].
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

async function open(browser, url, w, h, light = false) {
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  // "Light" films: the first versions of the gameplay effects.
  await pg.addInitScript((l) => { try { l ? localStorage.setItem("aphelion5.films", "light") : localStorage.setItem("aphelion5.softgl", "1"); } catch {} }, light);
  await pg.addInitScript(() => {
    try {
      localStorage.setItem("aphelion5.intro", "off");
      localStorage.setItem("aphelion5.intro.intro2", "seen");
      localStorage.removeItem("aphelion5.features");
    } catch {}
  });
  await pg.goto(url);
  await pg.waitForSelector(".brief[data-step=campaign]", { timeout: 10000 });
  return pg;
}
async function paste(pg, file, wait = ".game[data-prompt]") {
  await pg.getByRole("button", { name: "System options" }).click();
  await pg.getByRole("button", { name: "Paste a save…" }).click();
  await pg.locator("#textbox-text").fill(readFileSync(file, "utf8"));
  await pg.getByRole("button", { name: "Load" }).click();
  await pg.waitForSelector(wait, { timeout: 15000 }).catch(() => {});
  await pg.waitForTimeout(1200);
}
async function choose(pg, ids) {
  await pg.getByRole("button", { name: "Menu" }).click();
  if (!(await pg.locator(".features-menu[open]").count())) await pg.locator(".features-menu summary").click();
  for (const id of ids) await pg.locator(`[data-feature="${id}"]`).click();
  await pg.locator(".menu-wrap > button").click();
  await pg.waitForTimeout(400);
}
export async function round30Check(browser, url, out) {
  const fails = [];
  const errors = [];
  const watch = (pg) => pg.on("pageerror", (e) => errors.push(e.message));

  if (existsSync(`${out}/exposure-save.json`)) {
    // 1. Every button look plays its own end on the page, then the Overload ends and Exposure follows.
    const bad = [];
    const looks = ["sun", "reactor", "singularity", "orb", "hazard", "forge", "gate"];
    for (const look of looks) {
      // CHANGED 2026-12-25: Exposure is drawn on the battle stage; two looks also check its first version.
      const light = look === "orb" || look === "forge";
      const pg = await open(browser, url, 1400, 900, light);
      watch(pg);
      await paste(pg, `${out}/exposure-save.json`);
      await choose(pg, [`endButton:${look}`, "exposure:strike"]);
      // The page itself keeps the brightest picture: a slow machine can miss the whole second from outside.
      await pg.evaluate(() => {
        window.__end = { look: null, lit: -1 };
        // CHANGED 2026-12-26: the button and its splash by the graphics card.
        // CHANGED 2026-12-31: also looked at on every change of the page: the two are together for 0.44 s only,
        // and on a slow machine a timer alone could come after the Overload had ended.
        const look = () => {
          const b = document.querySelector(".end-overload.going");
          const fx = document.querySelector("canvas.battle-fx");
          if (b?.querySelector("canvas.eo-gl") && fx && fx.style.display !== "none") window.__end = { look: b.dataset.eoLook, lit: 1000 };
        };
        setInterval(look, 20);
        new MutationObserver(look).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style"] });
        const c = document.createElement("canvas");
        c.width = 160;
        c.height = 100;
        const g = c.getContext("2d", { willReadFrequently: true });
        setInterval(() => {
          const cv = document.querySelector("canvas.end-burst-fx");
          if (!cv) return;
          window.__end.look = cv.getAttribute("data-look");
          g.clearRect(0, 0, 160, 100);
          g.drawImage(cv, 0, 0, 160, 100);
          const d = g.getImageData(0, 0, 160, 100).data;
          let n = 0;
          for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++;
          window.__end.lit = Math.max(window.__end.lit, n);
        }, 60);
      });
      await pg.locator(".end-overload").click();
      await pg.waitForTimeout(250);
      await pg.screenshot({ path: `${out}/ui-end-${look}.png` });
      // Gone after its time; Exposure's canvas comes after it; the Overload over.
      await pg.waitForFunction(() => !document.querySelector("canvas.end-burst-fx"), null, { timeout: 4000 }).catch(() => {});
      const left = await pg.locator("canvas.end-burst-fx").count();
      const exp = await pg.waitForFunction((l) => (l ? !!document.querySelector("canvas.exposure-fx") : document.querySelector("canvas.battle-fx")?.style.display === ""), light, { timeout: 2500 }).then(() => 1).catch(() => 0);
      await pg.waitForTimeout(2200);
      const btn = await pg.locator(".end-overload").count();
      const { look: tag, lit } = await pg.evaluate(() => window.__end);
      await pg.close();
      if (!(tag === look && lit > 60 && left === 0 && exp === 1 && btn === 0)) bad.push(`${look} (look ${tag}, lit ${lit}, left ${left}, exposure ${exp}, button ${btn})`);
    }
    if (bad.length) fails.push(`end animations: ${bad.join(", ")}`);

    // 2. The Overload edges: Inflow by default; every other one with its partner; the two new ones.
    const pg2 = await open(browser, url, 1400, 900);
    watch(pg2);
    await paste(pg2, `${out}/exposure-save.json`);
    const def = await pg2.evaluate(() => document.querySelector('[data-feature="overload:inflow"]') ? 1 : 0);
    await pg2.getByRole("button", { name: "Menu" }).click();
    if (!(await pg2.locator(".features-menu[open]").count())) await pg2.locator(".features-menu summary").click();
    const inflowOn = await pg2.locator('[data-feature="overload:inflow"]').getAttribute("aria-pressed");
    await pg2.locator(".menu-wrap > button").click();
    const shots = new Set();
    for (const edge of ["original", "loops", "tempest", "torrent", "breath", "embers", "rift", "pulsar", "swarm"]) {
      await choose(pg2, [`overload:${edge}`]);
      await pg2.waitForTimeout(900);
      const buf = await pg2.locator(".field").screenshot({ path: `${out}/ui-edge30-${edge}.png` });
      shots.add(buf.toString("base64").slice(-4000));
    }
    await pg2.close();
    if (inflowOn !== "true" || shots.size < 9) fails.push(`edges: Inflow default ${inflowOn} (${def}), different pictures ${shots.size} of 9`);
  } else fails.push("no exposure save");

  // 3. The new ready looks for units (and the sectors' list).
  if (existsSync(`${out}/gyro-save.json`)) {
    const pg = await open(browser, url, 1400, 900);
    watch(pg);
    await paste(pg, `${out}/gyro-save.json`);
    for (const look of ["thrusters", "plasma", "cells", "charge", "phase", "mist", "cutter", "shutters", "coil", "stardust", "liquid", "lift"]) {
      await choose(pg, [`readyUnit:${look}`]);
      await pg.waitForTimeout(500);
      await pg.locator(".field").screenshot({ path: `${out}/ui-ready-${look}.png` });
    }
    for (const look of ["nebula", "well", "circuit", "pools", "landing", "caustics", "iris"]) {
      await choose(pg, [`readySector:${look}`]);
      await pg.waitForTimeout(500);
      await pg.locator(".field").screenshot({ path: `${out}/ui-ready-${look}.png` });
    }
    const gone = await pg.locator('[data-feature="readyUnit:comet"], [data-feature="readyUnit:fountain"], [data-feature="readyUnit:sparkle"], [data-feature="readyUnit:motes"], [data-feature="readySector:embers"], [data-feature="readySector:rain"], [data-feature="readyUnit:helix"], [data-feature="readyUnit:radar"], [data-feature="readySector:tide"], [data-feature="readySector:beacon"], [data-feature="readyUnit:original"], [data-feature="readyUnit:scan"], [data-feature="readySector:fill"], [data-feature="readySector:warp"]').count();
    await pg.close();
    if (gone) fails.push(`removed ready looks still offered (${gone})`);
  } else fails.push("no gyro save");

  if (errors.length) fails.push(`page errors: ${errors.slice(0, 3).join(" | ")}`);
  return fails.length ? `failed (${fails.join("; ")})` : "ok";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch();
  const r = await round30Check(browser, process.argv[2] ?? "http://localhost:4174", process.argv[3] ?? "dist/ui-check");
  console.log(JSON.stringify({ round30Check: r }));
  await browser.close();
}
