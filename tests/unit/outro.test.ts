// The outro at Game End (designer 2026-11-16; screen only): its timing, and the numbers of the
// Campaign Debrief, which are read from the finished game (Core Rules 10.3) and never worked out anew.
import { expect, test } from "vitest";
import { newRng } from "../../src/engine/rng.js";
import { playAnswer, startGame, type Game } from "../../src/engine/save.js";
import { emptyProfile } from "../../src/engine/state.js";
import { DEFAULT_OUTRO, LOSS_OUTROS, lossOutroFor, OUTROS, outroFor, VICTORY_POOL } from "../../src/web/outro/index.js";
import * as LS from "../../src/web/outro/loss/timeline.js";
import * as VT from "../../src/web/outro/victory/timeline.js";
import { buildShell, worldOf } from "../../src/web/outro/victory/forgeShell.js";
import { pickLossOutro } from "../../src/web/outro/loss/timeline.js";
import { newEvents, type GameEvent } from "../../src/engine/events.js";
import { campaignStatsOf, overloadsOf, sampleStats } from "../../src/web/outro/stats.js";
import { ACT_AT, actAt, DEBRIEF_AT, DOORS_AT, DOORS_OPEN_AT, FILM_SECONDS, impactsBy, impactTimes, LAST_IMPACT, pylonCount, REENTRY_AT, releaseTimes, RESOLVE_AT, sitePlaces } from "../../src/web/outro/terraformer/timeline.js";
import { companyTheme, FALLBACK_THEME } from "../../src/web/outro/themes.js";
import * as T2 from "../../src/web/outro/terraformer2/timeline.js";
import * as TS from "../../src/web/outro/surface/timeline.js";
import { BLOOM_AT, BLOOM_FULL, WATER_AT, WATER_FULL } from "../../src/web/outro/surface/timeline.js";
import { bloomAt, poolAt, POOL_DEFS, SPIRE_PLACES, streamPaths, waterAt, waterReach } from "../../src/web/outro/surface/world.js";
import { createSky, vortexRadius } from "../../src/web/outro/surface/sky.js";
import { FAR_PLACES } from "../../src/web/outro/surface/world.js";
import { o2At, readoutAt } from "../../src/web/outro/surface/telemetry.js";
import * as TO from "../../src/web/outro/orbital/timeline.js";
import { facing, groundPoint, RP } from "../../src/web/outro/orbital/globe.js";
import * as sound from "../../src/web/briefing/soundHooks.js";
import { hasOutro } from "../../src/web/outro/VictoryOutro.js";
import { randomAnswer } from "./campaignFuzz.js";
import { data } from "./helpers.js";

/** A Developer-mode game played to Game End: every mission won with the Developer shortcut, the rest answered at random. */
function playToEnd(seed: number, concedeAt?: number): Game {
  const r = newRng(seed * 13 + 5);
  let g = startGame(data(), { seed, date: "2026-11-16", profile: emptyProfile(), developerMode: true, autoAnswer: true });
  let wins = 0;
  for (let n = 0; n < 2000 && g.view.status === "question"; n++) {
    const q = g.view.question;
    let a = randomAnswer(r, q);
    if (q.kind === "option" && q.options.some((o) => o.id === "devWin")) {
      a = { kind: "option", value: wins === concedeAt ? "concede" : "devWin" };
      wins++;
    } else if (q.upgrade) a = q.kind === "yesno" ? { kind: "yesno", value: true } : { kind: "option", value: "done" };
    const res = playAnswer(data(), g, a);
    expect(res.result.status === "illegal" || res.result.status === "blocked").toBe(false);
    g = res.game;
  }
  return g;
}

test("the film is 10 to 12 seconds, in four acts, and every cue falls in its act", () => {
  expect(FILM_SECONDS).toBeGreaterThanOrEqual(10);
  expect(FILM_SECONDS).toBeLessThanOrEqual(12);
  expect([...ACT_AT]).toEqual([0, 2.5, 5.5, 8.5]);
  expect([0, 2.4, 2.5, 5.4, 5.5, 8.4, 8.5, 30].map(actAt)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  // Act 1: doors, then every pylon away. Act 2: re-entry. Act 3: every hit. Act 4: the sun, then the Debrief.
  expect(actAt(DOORS_AT)).toBe(1);
  expect(DOORS_OPEN_AT).toBeLessThan(ACT_AT[1]);
  expect(actAt(REENTRY_AT)).toBe(2);
  expect(actAt(RESOLVE_AT)).toBe(4);
  expect(DEBRIEF_AT).toBeGreaterThan(RESOLVE_AT);
  expect(DEBRIEF_AT).toBeLessThan(FILM_SECONDS);
});

test("one pylon per mission won: all leave the bay in Act 1 and hit one by one in Act 3", () => {
  for (const n of [1, 2, 5, 7, 9, 12]) {
    const hits = impactTimes(n);
    const rel = releaseTimes(n);
    expect(hits.length).toBe(n);
    expect(rel.length).toBe(n);
    for (let i = 0; i < n; i++) {
      expect(actAt(rel[i]!)).toBe(1);
      expect(rel[i]!).toBeGreaterThan(DOORS_AT);
      expect(actAt(hits[i]!)).toBe(3);
      expect(hits[i]!).toBeLessThanOrEqual(LAST_IMPACT + 1e-9);
      if (i) {
        expect(hits[i]!).toBeGreaterThan(hits[i - 1]!);
        expect(rel[i]!).toBeGreaterThan(rel[i - 1]!);
      }
    }
    expect(impactsBy(hits[0]! - 0.01, n)).toBe(0);
    expect(impactsBy(hits[n - 1]!, n)).toBe(n);
    // Each has its own place in the sector, on a wide screen and on a tall one.
    for (const tall of [false, true]) {
      const places = sitePlaces(n, tall);
      expect(places.length).toBe(n);
      expect(new Set(places.map((p) => `${p.lon.toFixed(3)}:${p.lat.toFixed(3)}`)).size).toBe(n);
      for (const p of places) expect(Math.hypot(p.lon, p.lat)).toBeLessThan(12);
    }
  }
  expect(pylonCount(7)).toBe(7);
  expect(pylonCount(0)).toBe(7);
  expect(pylonCount(40)).toBe(12);
});

test("the Debrief shows the finished game: the engine's score, every mission won with its Threat columns, the Modules held", () => {
  const g = playToEnd(3);
  const s = g.view.state;
  expect(s.outcome?.result).toBe("won");
  expect(s.ending).toBeDefined();
  expect(hasOutro(s)).toBe(true);
  const st = campaignStatsOf(data(), s);
  expect(st.campaignName).toBe("Campaign 1");
  expect(st.vesselName).toBe(data().companies.byId.get(s.player.company)!.name);
  expect(st.freshness).toBe(s.run.freshness);
  // Campaign 1 has seven mission numbers: seven missions won, in order, one of each alternative pair.
  expect(st.missions.map((m) => m.id)).toEqual(s.run.completed.map((r) => r.mission));
  expect(st.missions.length).toBe(7);
  expect(st.missions.map((m) => m.tag.replace(/[XY]$/, ""))).toEqual(["M1", "M2", "M3", "M4", "M5", "M6", "M7"]);
  expect(st.missions[0]!.label).toBe("Mission 1");
  for (const [i, m] of st.missions.entries()) expect(m.threat).toEqual([...s.run.completed[i]!.threat].sort());
  // 10.3: +1 for each Threat column of every mission completed, +5 for the whole Campaign, modifiers.
  expect(st.threatLevelsConquered).toBe(s.run.completed.reduce((n, r) => n + r.threat.length, 0));
  expect(st.score).toBe(s.ending!.score);
  expect(st.score).toBe(st.threatLevelsConquered + 5 - (s.settings.heatModule ? 2 : 0));
  expect(st.scoreParts).toEqual(s.ending!.parts);
  expect(st.highScore).toBeUndefined(); // Developer mode never writes a high score
  expect(st.modules.map((m) => m.id).sort((a, b) => a - b)).toEqual(s.player.modules.map((m) => m.id).sort((a, b) => a - b));
  for (const m of st.modules) expect(m.name).toBe(data().modules.byId.get(m.id)!.name);
  // "Overloads" (I13, designer 2026-11-17): the Overloads of the whole Campaign; without the game's numbers, from the log.
  expect(st.overloads).toBe(s.log.filter((e) => e.text === "an Overload starts").length);
  const { stats: _counted, ...uncounted } = s;
  expect(overloadsOf({ ...uncounted, log: [...s.log, { text: "an Overload starts", rule: "9.1" }] })).toBe(st.overloads + 1);
  expect(st.expansions).toEqual(s.settings.heatModule ? ["Heat module"] : []);
});

/** A Developer-mode game with real play: in each mission some random actions, then the mission won by the Developer shortcut. Every event of every answer is kept. */
function playWithEvents(seed: number, actions: number): { game: Game; events: GameEvent[] } {
  const r = newRng(seed * 7 + 1);
  let g = startGame(data(), { seed, date: "2026-11-17", profile: emptyProfile(), developerMode: true, autoAnswer: true });
  const events: GameEvent[] = [];
  let done = 0;
  for (let n = 0; n < 4000 && g.view.status === "question"; n++) {
    const q = g.view.question;
    let a = randomAnswer(r, q);
    for (let k = 0; k < 40 && a.kind === "option" && a.value === "concede"; k++) a = randomAnswer(r, q);
    if (q.kind === "option" && q.options.some((o) => o.id === "devWin")) {
      if (done++ < actions) {
        for (let k = 0; k < 40 && a.kind === "option" && (a.value === "devWin" || a.value === "concede"); k++) a = randomAnswer(r, q);
        if (a.kind === "option" && (a.value === "devWin" || a.value === "concede")) a = { kind: "option", value: "devWin" };
      } else {
        a = { kind: "option", value: "devWin" };
        done = 0;
      }
    } else if (q.upgrade) a = q.kind === "yesno" ? { kind: "yesno", value: true } : { kind: "option", value: "done" };
    const before = g.view.state.events;
    const res = playAnswer(data(), g, a);
    if (res.result.status === "illegal" || res.result.status === "blocked") continue;
    g = res.game;
    events.push(...newEvents(before, g.view.state.events));
  }
  return { game: g, events };
}

test("the game counts its own numbers from its events: Overloads, Module runs, units destroyed, Alerts resolved, Gyros drained", () => {
  for (const seed of [11, 12]) {
    const { game, events } = playWithEvents(seed, 30);
    const s = game.view.state;
    expect(s.stats).toBeDefined();
    const st = s.stats!;
    const count = (f: (e: GameEvent) => boolean) => events.filter(f).length;
    expect(st.overloads).toBe(count((e) => e.kind === "overload" && e.how === "start"));
    expect(st.overloads).toBe(s.log.filter((e) => e.text === "an Overload starts").length);
    expect(st.drained).toBe(count((e) => e.kind === "activated" && e.how === "drain"));
    for (const type of ["Bot", "Sentinel", "Gyro", "Sleeper", "Omega", "Flare"]) {
      expect(st.destroyed[type] ?? 0).toBe(count((e) => e.kind === "destroyed" && e.type === type));
      expect(st.triggered[type] ?? 0).toBe(count((e) => e.kind === "activated" && e.how === "alert" && !e.wreck && e.type === type));
    }
    const runs = Object.values(st.moduleRuns).reduce((a, b) => a + b, 0);
    expect(runs).toBe(count((e) => e.kind === "used" && e.what === "module"));
    // Something really happened in these games.
    expect(runs + Object.values(st.destroyed).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
    // The Debrief shows them: held Modules first with their runs, then Modules run but no longer held.
    const d = campaignStatsOf(data(), s);
    expect(d.overloads).toBe(st.overloads);
    expect(d.drained).toBe(st.drained);
    expect(d.destroyed.Bot).toBe(st.destroyed.Bot ?? 0);
    expect(d.triggered.Omega).toBe(st.triggered.Omega ?? 0);
    expect(d.triggered.Sentinel).toBe(st.triggered.Sentinel ?? 0);
    expect(d.triggered.Flare).toBe(st.triggered.Flare ?? 0);
    expect(d.triggered.Sleeper).toBe(st.triggered.Sleeper ?? 0);
    expect(d.modules.filter((m) => m.held).map((m) => m.id).sort((a, b) => a - b)).toEqual(s.player.modules.map((m) => m.id).sort((a, b) => a - b));
    for (const m of d.modules) expect(m.runs).toBe(st.moduleRuns[m.id] ?? 0);
    for (const m of d.modules.filter((x) => !x.held)) expect(m.runs).toBeGreaterThan(0);
    expect(d.modules.reduce((n, m) => n + m.runs, 0)).toBe(runs);
    const firstGone = d.modules.findIndex((m) => !m.held);
    if (firstGone >= 0) expect(d.modules.slice(firstGone).every((m) => !m.held)).toBe(true);
  }
});

// CHANGED 2026-11-24 (designer): a lost or conceded game now plays a loss outro (was: the plain Game over card).
test("a conceded or lost game gets a loss outro, with the Debrief saying how it ended", () => {
  const g = playToEnd(4, 2);
  const s = g.view.state;
  expect(s.outcome?.result).toBe("conceded");
  expect(s.ending).toBeDefined();
  expect(hasOutro(s)).toBe(true);
  // The numbers still read: two missions completed, no "+5" for the whole campaign.
  const st = campaignStatsOf(data(), s);
  expect(st.result).toBe("conceded");
  expect(st.missions.length).toBe(2);
  expect(st.scoreParts.some((p) => /whole campaign/.test(p))).toBe(false);
  expect(campaignStatsOf(data(), playToEnd(3).view.state).result).toBe("won");
});

test("the two loss outros: for any Company and any Campaign, one of the two at random", () => {
  expect(LOSS_OUTROS.map((o) => o.id)).toEqual(["signal", "withdrawal"]);
  expect(LOSS_OUTROS.every((o) => o.kind === "loss")).toBe(true);
  // Random: both come up; r below a half Signal Lost, from a half Withdrawal.
  expect(lossOutroFor(undefined, 0).id).toBe("signal");
  expect(lossOutroFor(undefined, 0.49).id).toBe("signal");
  expect(lossOutroFor(undefined, 0.5).id).toBe("withdrawal");
  expect(lossOutroFor(undefined, 0.999).id).toBe("withdrawal");
  const seen = new Set(Array.from({ length: 200 }, () => pickLossOutro()));
  expect([...seen].sort()).toEqual(["signal", "withdrawal"]);
  // Named (System options preview): that one, whatever the Company.
  for (const c of ["V1", "V2", "V9"]) {
    expect(lossOutroFor("withdrawal").id).toBe("withdrawal");
    expect(outroFor(c, "signal").id).toBe("signal");
    // A victory never picks a loss outro by itself.
    expect(outroFor(c).kind).toBeUndefined();
  }
  // Their preview numbers are a lost game's.
  const st = sampleStats(data(), "C1", "V1", "lost");
  expect(st.result).toBe("lost");
  expect(st.missions.length).toBe(2);
  expect(st.score).toBe(st.threatLevelsConquered - 2);
  expect(st.highScore).toBeUndefined();
});

test("Signal Lost: about 10 s in four acts; the outer sectors fall first, the middle beacon last; the link fails to 0", () => {
  expect(LS.SIGNAL.FILM_SECONDS).toBeGreaterThanOrEqual(9);
  expect(LS.SIGNAL.FILM_SECONDS).toBeLessThanOrEqual(12);
  const at = LS.SIGNAL.ACT_AT;
  expect(LS.actOf(at, LS.SIGNAL.BREACH_AT)).toBe(1);
  expect(LS.actOf(at, LS.SIGNAL.GLITCH_AT)).toBe(2);
  expect(LS.actOf(at, LS.SIGNAL.LAST_AT)).toBe(3);
  expect(LS.actOf(at, LS.SIGNAL.COLLAPSE_AT)).toBe(3);
  expect(LS.actOf(at, LS.SIGNAL.RESOLVE_AT)).toBe(4);
  expect(LS.SIGNAL.DEBRIEF_AT).toBeGreaterThan(LS.SIGNAL.RESOLVE_AT);
  expect(LS.SIGNAL.DEBRIEF_AT).toBeLessThan(LS.SIGNAL.FILM_SECONDS);
  const sec = LS.displaySectors();
  expect(sec.length).toBe(61);
  const falls = LS.fallTimes();
  for (let i = 0; i < sec.length; i++)
    for (let j = 0; j < sec.length; j++) if (sec[i]!.ring > sec[j]!.ring) expect(falls[i]!).toBeLessThan(falls[j]!);
  expect(Math.max(...falls)).toBe(LS.SIGNAL.LAST_AT);
  expect(LS.heldAt(0)).toBe(61);
  expect(LS.heldAt(LS.SIGNAL.LAST_AT)).toBe(0);
  expect(LS.uplinkAt(0)).toBe(100);
  expect(LS.uplinkAt(LS.SIGNAL.LAST_AT)).toBe(0);
  for (let t = 0; t < 9; t += 0.1) expect(LS.uplinkAt(t + 0.1)).toBeLessThanOrEqual(LS.uplinkAt(t));
  expect(LS.glitchAt(LS.SIGNAL.GLITCH_AT - 0.01)).toBe(0);
  expect(LS.glitchAt(LS.SIGNAL.GLITCH_FULL)).toBe(1);
});

// CHANGED 2026-12-01 (designer): Withdrawal reworked (the intro's capital ship, heavy attacks), then cut to 10 s.
test("Withdrawal: 10 s in four acts; the craft climb in Act 2 (one lost), the jump in Act 3, and the veins spread", () => {
  const W = LS.WITHDRAW;
  expect(W.FILM_SECONDS).toBe(10);
  expect(LS.actOf(W.ACT_AT, W.OVERRUN_AT)).toBe(1);
  expect(LS.actOf(W.ACT_AT, W.CRAFT_AT)).toBe(2);
  for (let k = 0; k < W.CRAFTS; k++) {
    expect(LS.actOf(W.ACT_AT, LS.craftLaunch(k))).toBe(2);
    expect(LS.craftEnd(k)).toBeLessThan(W.JUMP_AT);
  }
  expect(LS.aboardBy(W.CRAFT_AT)).toBe(0);
  expect(LS.aboardBy(W.JUMP_AT)).toBe(W.CRAFTS - 1);
  expect(LS.actOf(W.ACT_AT, W.CHARGE_AT)).toBe(3);
  expect(LS.actOf(W.ACT_AT, W.JUMP_AT)).toBe(3);
  expect(LS.actOf(W.ACT_AT, W.RESOLVE_AT)).toBe(4);
  expect(W.DEBRIEF_AT).toBeLessThan(W.FILM_SECONDS);
  expect(LS.veinReach(0)).toBe(0);
  expect(LS.veinReach(W.VEINS_FULL)).toBe(1);
  for (let t = 0; t < 9; t += 0.25) expect(LS.veinReach(t + 0.25)).toBeGreaterThanOrEqual(LS.veinReach(t));
});

// Designer 2026-12-01: "real, impactful, real dramatic attacks ... screen shake on each impact, and deal real visible damage to the ship."
test("Withdrawal: the Flagship is hit again and again before the jump, each hit shakes the picture and takes hull", () => {
  const W = LS.WITHDRAW;
  const H = LS.WITHDRAW_HITS;
  expect(H.length).toBeGreaterThanOrEqual(8);
  expect(H.filter((h) => h.kind === "lance").length).toBeGreaterThanOrEqual(3);
  // In order, all before the jump; the heaviest (the breach) is the last, in the jump charge.
  for (let i = 1; i < H.length; i++) expect(H[i]!.at).toBeGreaterThan(H[i - 1]!.at);
  expect(H[H.length - 1]!.at).toBeLessThan(W.JUMP_AT);
  expect(H[LS.BREACH]!.at).toBeGreaterThan(W.CHARGE_AT);
  expect(Math.max(...H.map((h) => h.dmg))).toBe(H[LS.BREACH]!.dmg);
  // A lance gathers its charge on the ground first.
  H.forEach((h, i) => {
    if (h.kind === "lance") expect(LS.lanceChargeAt(i)).toBeLessThan(h.at);
  });
  // Every hit kicks the picture: still before it, shaking just after, settled again within about a second.
  expect(LS.shakeAt(0.5)).toBe(0);
  for (const h of H) {
    expect(LS.shakeAt(h.at + 0.02)).toBeGreaterThan(LS.shakeAt(h.at - 0.01) + h.shake * 0.6);
  }
  expect(LS.shakeAt(W.JUMP_AT + 1.5)).toBe(0);
  // The damage adds up and stays.
  expect(LS.integrityAt(0)).toBe(100);
  expect(LS.hitsBy(W.JUMP_AT)).toBe(H.length);
  for (let t = 0; t < W.FILM_SECONDS; t += 0.1) expect(LS.integrityAt(t + 0.1)).toBeLessThanOrEqual(LS.integrityAt(t));
  expect(LS.integrityAt(W.JUMP_AT)).toBeLessThan(30);
  expect(LS.integrityAt(W.JUMP_AT)).toBeGreaterThan(0);
});

test("the loss outros call their own sound hooks; the last chord is batch 2's mission-lost", () => {
  for (const f of [sound.playHostileSurge, sound.playSignalGlitch, sound.playBeaconLost, sound.playScreenCollapse, sound.playSectorOverrun, sound.playEvacLaunch, sound.playCraftLost, sound.playSiegeLance, sound.playHullImpact, sound.playHullBreach, sound.playJumpCharge, sound.playJumpFlash, sound.playDefeatResolve]) {
    expect(typeof f).toBe("function");
    expect(() => f()).not.toThrow();
  }
  expect(sound.playDefeatResolve.toString()).toMatch(/mission-lost/);
});

// CHANGED 2026-11-27 (designer): Homecoming and Star Chart added to System options.
test("every Company gets an outro (Terraformer 2.0 until the designer deals them out; Surface Terraform, Orbital Claim, Homecoming, Star Chart and 1.0 in System options) and colours", () => {
  // CHANGED 2026-11-28 (designer): Sunforge added, in the random pool. CHANGED 2026-12-05: Void Seal too.
  expect(OUTROS.map((o) => o.id)).toEqual(["terraformer2", "surface", "orbital", "homecoming", "starchart", "sunforge", "voidseal", "terraformer"]);
  expect(outroFor("V1", "sunforge").name).toBe("Sunforge");
  expect(outroFor("V2", "voidseal").name).toBe("Void Seal");
  expect(outroFor("V1", "homecoming").name).toBe("Homecoming");
  expect(outroFor("V2", "starchart").name).toBe("Star Chart");
  expect(outroFor("V2", "surface").name).toBe("Surface Terraform");
  expect(outroFor("V1", "orbital").name).toBe("Orbital Claim");
  expect(DEFAULT_OUTRO).toBe("terraformer2");
  expect(outroFor("V1", "terraformer").id).toBe("terraformer");
  // CHANGED 2026-11-27 (designer): a won game picks one of VICTORY_POOL at random, for any Company (1.0 left out).
  expect([...VICTORY_POOL]).toEqual(["terraformer2", "surface", "orbital", "homecoming", "starchart", "sunforge", "voidseal"]);
  expect(outroFor("V1", "nonsense", 0).id).toBe("terraformer2");
  expect(outroFor("V1", undefined, 0.8).id).toBe("sunforge");
  expect(outroFor("V1", undefined, 0.99).id).toBe("voidseal");
  for (const c of ["V1", "V2", "V9"]) {
    const seen = new Set(Array.from({ length: 300 }, () => outroFor(c).id));
    expect([...seen].sort()).toEqual([...VICTORY_POOL].sort());
  }
  for (const c of [...data().companies.companies.map((x) => x.id), "V9"]) {
    expect(VICTORY_POOL as readonly string[]).toContain(outroFor(c).id);
    const th = companyTheme(c);
    expect(th.id).toBe(c);
    for (const rgb of [th.primary, th.secondary, th.glow, th.hull, th.livery]) expect(rgb).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/);
  }
  expect(companyTheme("V9").primary).toBe(FALLBACK_THEME.primary);
  expect(companyTheme("V1").primary).not.toBe(companyTheme("V2").primary);
});

test("the preview's sample numbers add up like a real score", () => {
  const st = sampleStats(data(), "C1", "V2");
  expect(st.missions.length).toBe(7);
  expect(st.vesselName).toBe("Kew'n X2");
  expect(st.expansions).toEqual(["Heat module"]);
  expect(st.score).toBe(st.threatLevelsConquered + 5 - 2);
  expect(st.scoreParts).toContain("Heat module (-2)");
});

test("Terraformer 2.0: slower and heavier than 1.0, in four acts; every pylon lowered, drifting 1.2 s, then braking, anchoring one by one", () => {
  // Deployment and descent (first pylon away to first anchor) 2.5 to 4 s longer than 1.0's (release to first hit).
  const longer = T2.FIRST_ANCHOR - T2.RELEASE_AT - (impactTimes(7)[0]! - releaseTimes(7)[0]!);
  expect(longer).toBeGreaterThanOrEqual(2.5);
  expect(longer).toBeLessThanOrEqual(4);
  expect(T2.DRIFT).toBe(1.2);
  expect([0, 4.1, 4.2, 8.9, 9.0, 12.1, 12.2, 30].map(T2.actAt)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  expect(T2.actAt(T2.DOORS_AT)).toBe(1);
  expect(T2.actAt(T2.ENTRY_AT)).toBe(2);
  expect(T2.actAt(T2.RESOLVE_AT)).toBe(4);
  expect(T2.DEBRIEF_AT).toBeGreaterThan(T2.RESOLVE_AT);
  expect(T2.DEBRIEF_AT).toBeLessThan(T2.FILM_SECONDS);
  for (const n of [1, 2, 5, 7, 9, 12]) {
    const rel = T2.releaseTimes(n);
    const ign = T2.ignitionTimes(n);
    const anc = T2.anchorTimes(n);
    for (let i = 0; i < n; i++) {
      expect(rel[i]!).toBeGreaterThan(T2.DOORS_AT);
      // Lowered, drifting, thrusters lit: all within the first act.
      expect(ign[i]! - rel[i]!).toBeCloseTo(T2.LOWER + T2.DRIFT, 9);
      expect(T2.actAt(ign[i]!)).toBe(1);
      expect(T2.actAt(anc[i]!)).toBe(3);
      // Each fires its beam before the dawn.
      expect(T2.actAt(anc[i]! + T2.BEAM_DELAY)).toBe(3);
      if (i) expect(anc[i]!).toBeGreaterThan(anc[i - 1]!);
    }
    expect(T2.anchorsBy(anc[0]! - 0.01, n)).toBe(0);
    expect(T2.anchorsBy(anc[n - 1]!, n)).toBe(n);
  }
});

test("Surface Terraform: 11 to 13 seconds in four acts; three spires fire in Act 1, the vortex opens in Act 2, water and the wet front in Act 3", () => {
  expect(TS.FILM_SECONDS).toBeGreaterThanOrEqual(11);
  expect(TS.FILM_SECONDS).toBeLessThanOrEqual(13);
  expect([...TS.ACT_AT]).toEqual([0, 3.0, 6.5, 10.0]);
  expect([0, 2.9, 3.0, 6.4, 6.5, 9.9, 10.0, 30].map(TS.actAt)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  expect(TS.SPIRES).toBe(3);
  expect(SPIRE_PLACES.length).toBe(3);
  const fire = TS.fireTimes();
  expect(fire.length).toBe(3);
  for (const [i, f] of fire.entries()) {
    expect(TS.actAt(TS.FLARE_AT[i]!)).toBe(1);
    expect(TS.actAt(f)).toBe(1);
    // Each beam reaches the storm before the vortex opens.
    expect(f + TS.CLIMB).toBeLessThan(TS.VORTEX_AT);
    if (i) expect(f).toBeGreaterThan(fire[i - 1]!);
  }
  expect(TS.firedBy(fire[0]! - 0.01)).toBe(0);
  expect(TS.firedBy(fire[2]!)).toBe(3);
  expect(TS.actAt(TS.VORTEX_AT)).toBe(2);
  expect(TS.actAt(TS.SUN_AT)).toBe(2);
  expect(TS.actAt(TS.RAIN[1])).toBe(2);
  expect(TS.actAt(WATER_AT)).toBe(3);
  expect(TS.actAt(BLOOM_AT)).toBe(3);
  expect(WATER_FULL).toBeLessThan(TS.ACT_AT[3]);
  expect(BLOOM_FULL).toBeLessThanOrEqual(TS.ACT_AT[3]);
  expect(TS.actAt(TS.RESOLVE_AT)).toBe(4);
  expect(TS.DEBRIEF_AT).toBeGreaterThan(TS.RESOLVE_AT);
  expect(TS.DEBRIEF_AT).toBeLessThan(TS.FILM_SECONDS);
  expect(TS.STILL_AT).toBeGreaterThan(TS.FILM_SECONDS);
});

test("Surface Terraform: the sky opens over the great spire and the sun shows in Act 2; water and the wet front come from the spires' feet in Act 3, worked out from the time alone", () => {
  // The vortex only grows; the sun is hidden in the storm, then shows through the opening.
  for (let t = 0; t < 14; t += 0.25) expect(vortexRadius(t + 0.25)).toBeGreaterThanOrEqual(vortexRadius(t));
  const sky = createSky();
  expect(sky.sunShows(1)).toBeLessThan(0.05);
  expect(sky.sunShows(TS.VORTEX_AT)).toBeLessThan(0.05);
  expect(sky.sunShows(TS.ACT_AT[2])).toBeGreaterThan(0.9);
  expect(sky.coverOver(0, 1)).toBeGreaterThan(0.95);
  expect(sky.coverOver(0, TS.ACT_AT[2])).toBeLessThan(0.05);
  // The same moment always gives the same answer (nothing is counted from frame to frame).
  expect(sky.sunShows(5.123)).toBe(createSky().sunShows(5.123));
  // Each canyon bed fills from its spire's foot, all of them by WATER_FULL; each pool when its stream reaches it.
  const paths = streamPaths();
  expect(paths.length).toBeGreaterThanOrEqual(3);
  for (const [k, p] of paths.entries()) {
    const sp = SPIRE_PLACES[p.def.from]!;
    expect(Math.hypot(p.x[0]! - sp.X, p.z[0]! - sp.Z)).toBeLessThan(1e-9);
    expect(waterReach(k, WATER_AT - 0.01)).toBe(0);
    expect(waterReach(k, WATER_FULL)).toBeCloseTo(p.length, 6);
    for (const d of [0.2, 0.5, 0.9].map((x) => x * p.length)) expect(waterReach(k, waterAt(k, d))).toBeCloseTo(d, 6);
  }
  for (let i = 0; i < POOL_DEFS.length; i++) expect(TS.actAt(poolAt(i))).toBe(3);
  // The wet front: first at the spires' feet, everywhere in the valley by BLOOM_FULL.
  for (const s of SPIRE_PLACES) expect(bloomAt(s.X, s.Z)).toBeLessThan(BLOOM_AT + 1.2);
  for (const [X, Z] of [[0, 1], [-3, 2], [4, 6], [-8, 20], [10, 40], [0.3, 2.25]]) {
    const a = bloomAt(X!, Z!);
    expect(a).toBeGreaterThanOrEqual(BLOOM_AT);
    expect(a).toBeLessThanOrEqual(BLOOM_FULL + 0.06);
  }
});

test("Surface Terraform (2026-11-21): the recon feed's telemetry, worked out from the time alone", () => {
  expect(readoutAt(0)).toEqual({ clock: "T+00:00.00", o2: "02.4%", particulate: "CRITICAL", water: "00.0%", biome: "DORMANT" });
  expect(readoutAt(TS.FILM_SECONDS)).toEqual({ clock: "T+00:12.50", o2: "20.1%", particulate: "NOMINAL", water: "31.6%", biome: "STABILIZING" });
  // Oxygen only rises, from the vortex to the living world; the storm reads critical through Act 1.
  for (let t = 0; t < 14; t += 0.25) expect(o2At(t + 0.25)).toBeGreaterThanOrEqual(o2At(t));
  expect(readoutAt(TS.VORTEX_AT - 0.01).o2).toBe("02.4%");
  expect(readoutAt(TS.ACT_AT[1] - 0.01).particulate).toBe("CRITICAL");
  expect(readoutAt(TS.ACT_AT[2]).biome).toBe("STABILIZING");
  expect(readoutAt(WATER_AT - 0.01).water).toBe("00.0%");
  expect(readoutAt(7.777)).toEqual(readoutAt(7.777));
});

test("Surface Terraform calls its own silent sound hooks", () => {
  for (const f of [sound.playSpireIgnition, sound.playAtmosphereClear, sound.playWaterFlow, sound.playVictoryResolve]) {
    expect(typeof f).toBe("function");
    expect(f()).toBeUndefined();
  }
});

test("Surface Terraform (I17): the pylons beyond the three spires stand far off as beams, one for every other mission won, all fired in Act 1", () => {
  expect(TS.farCount(7)).toBe(4);
  expect(TS.farCount(3)).toBe(0);
  expect(TS.farCount(1)).toBe(0);
  // 2.0 drops at most twelve pylons: nine far places are enough.
  expect(FAR_PLACES.length).toBeGreaterThanOrEqual(T2.pylonCount(99) - TS.SPIRES);
  for (const n of [1, 4, 9]) {
    const at = TS.farTimes(n);
    expect(at.length).toBe(n);
    for (const [i, x] of at.entries()) {
      // After the spires' own beams, before the storm opens.
      expect(x).toBeGreaterThan(TS.fireTimes()[2]!);
      expect(TS.actAt(x)).toBe(1);
      if (i) expect(x).toBeGreaterThan(at[i - 1]!);
    }
  }
  // Far beyond the valley's far mountains.
  for (const p of FAR_PLACES) expect(p.Z).toBeGreaterThan(40);
});

test("Orbital Claim: 10 to 12 seconds in four acts; the beacon fires in Act 1, the lock in Act 2, lattice and grid in Act 3", () => {
  expect(TO.FILM_SECONDS).toBeGreaterThanOrEqual(10);
  expect(TO.FILM_SECONDS).toBeLessThanOrEqual(12);
  expect([...TO.ACT_AT]).toEqual([0, 3.0, 6.5, 9.5]);
  expect([0, 2.9, 3.0, 6.4, 6.5, 9.4, 9.5, 30].map(TO.actAt)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  expect(TO.actAt(TO.BEAM_AT)).toBe(1);
  expect(TO.actAt(TO.BEAM_AT + TO.BEAM_CLIMB)).toBe(1);
  expect(TO.actAt(TO.ARRIVE_AT)).toBe(2);
  expect(TO.actAt(TO.LOCK_AT)).toBe(2);
  expect(TO.LOCK_AT).toBeGreaterThan(TO.ARRIVE_AT);
  expect(TO.actAt(TO.TETHER_FULL)).toBe(2);
  // Twelve relay satellites leave the tether point one after another and are all in the lattice within Act 3.
  expect(TO.SATS).toBe(12);
  expect(TO.actAt(TO.satLaunch(0))).toBe(3);
  expect(TO.actAt(TO.satSnap(TO.SATS - 1))).toBe(3);
  expect(TO.snappedBy(TO.satSnap(0) - 0.01)).toBe(0);
  expect(TO.snappedBy(TO.satSnap(TO.SATS - 1))).toBe(TO.SATS);
  // The grid sweeps out (sound hook) and claims the whole region in Act 3; only ever growing.
  expect(TO.actAt(TO.GRID_AT)).toBe(3);
  expect(TO.gridReach(TO.GRID_AT)).toBe(0);
  expect(TO.gridReach(TO.GRID_FULL)).toBe(1);
  for (let t = 0; t < 14; t += 0.1) expect(TO.gridReach(t + 0.1)).toBeGreaterThanOrEqual(TO.gridReach(t));
  expect(TO.GRID_FULL).toBeLessThan(TO.ACT_AT[3]);
  expect(TO.actAt(TO.SECURED_AT)).toBe(3);
  expect(TO.actAt(TO.RESOLVE_AT)).toBe(4);
  expect(TO.DEBRIEF_AT).toBeGreaterThan(TO.RESOLVE_AT);
  expect(TO.DEBRIEF_AT).toBeLessThan(TO.FILM_SECONDS);
  expect(TO.STILL_AT).toBeGreaterThan(TO.FILM_SECONDS);
});

test("Orbital Claim: the territory grid lies on the curve of the planet, and only its near side is drawn", () => {
  // A place of the grid's plane lands on the ground (radius RP from the planet's middle), the sector itself at the origin.
  expect(groundPoint(0, 0)).toEqual([0, 0, 0]);
  for (const [a, b] of [[10, 0], [-60, 40], [110, 110]]) {
    const p = groundPoint(a!, b!, 0);
    expect(Math.hypot(p[0], p[1] + RP, p[2])).toBeCloseTo(RP, 6);
    expect(p[1]).toBeLessThan(0);
    const q = groundPoint(a!, b!, 2);
    expect(Math.hypot(q[0], q[1] + RP, q[2])).toBeCloseTo(RP + 2, 6);
  }
  const cam = { pos: [0, 40, 30] as [number, number, number], r: [1, 0, 0] as [number, number, number], d: [0, -1, 0] as [number, number, number], f: [0, 0, -1] as [number, number, number], focal: 900, cx: 0, cy: 0, w: 1, h: 1 };
  expect(facing(cam, groundPoint(0, 0))).toBe(true);
  // The far side of the planet faces away.
  expect(facing(cam, [0, -2 * RP, 0])).toBe(false);
});

test("Orbital Claim calls its own silent sound hooks", () => {
  for (const f of [sound.playSkyBeamFire, sound.playOrbitalLock, sound.playGridSweep, sound.playVictoryResolve]) {
    expect(typeof f).toBe("function");
    expect(f()).toBeUndefined();
  }
});

// Homecoming and Star Chart (designer 2026-11-27): two more victory outros, generic for any Company.
test("Homecoming: four acts; the jump, the honour guard formed before the salute, one burst per mission won, the ring lit, then the dock", () => {
  const H = VT.HOME;
  expect([0, H.ARRIVE_AT, H.ESCORT_AT, H.SALUTE_AT, H.DOCK_AT, H.FILM_SECONDS].map((t) => LS.actOf(H.ACT_AT, t))).toEqual([1, 1, 2, 3, 4, 4]);
  expect(VT.escortsFormed(H.ESCORT_AT)).toBe(0);
  expect(VT.escortSet(H.ESCORTS - 1)).toBeLessThan(H.ACT_AT[2]);
  expect(VT.escortsFormed(H.ACT_AT[2])).toBe(H.ESCORTS);
  for (const n of [1, 2, 5, 7, 12]) {
    const b = VT.saluteTimes(n);
    expect(b.length).toBe(n);
    for (const x of b) expect(LS.actOf(H.ACT_AT, x)).toBe(3);
    for (let i = 1; i < n; i++) expect(b[i]!).toBeGreaterThan(b[i - 1]!);
    expect(VT.burstsBy(H.ACT_AT[3], n)).toBe(n);
    expect(VT.burstsBy(H.SALUTE_AT, n)).toBe(0);
  }
  expect(VT.ringLit(H.RING_AT - 0.01)).toBe(0);
  expect(VT.ringLit(H.RING_FULL)).toBe(H.RING_SEGMENTS);
  for (let t = 0; t < 12; t += 0.2) {
    expect(VT.ringLit(t + 0.2)).toBeGreaterThanOrEqual(VT.ringLit(t));
    expect(VT.shipTravel(t + 0.2)).toBeGreaterThanOrEqual(VT.shipTravel(t));
  }
  expect(VT.shipTravel(H.ARRIVE_AT)).toBe(0);
  expect(VT.shipTravel(H.DOCK_AT)).toBe(1);
  // It comes to rest at the berth: hardly moving in the last tenth of a second.
  expect(VT.shipTravel(H.DOCK_AT) - VT.shipTravel(H.DOCK_AT - 0.1)).toBeLessThan(0.001);
  expect(H.DEBRIEF_AT).toBeGreaterThan(H.RESOLVE_AT);
  expect(H.DEBRIEF_AT).toBeLessThan(H.FILM_SECONDS);
  expect(H.STILL_AT).toBeGreaterThan(H.DEBRIEF_AT);
});

// CHANGED 2026-11-27 (designer): Star Chart made longer and bigger (comet, star chart, new star, flight back, galaxy wave).
test("Star Chart: one star per mission won in act 1, links and the star chart in act 2, the new star and the flight back in act 3, the wave in act 4; the constellation's stars kept apart", () => {
  const C = VT.CHART;
  expect([0, C.IGNITE_AT, C.LINK_AT, C.CHART_AT, C.GATHER_AT, C.NOVA_AT, C.PULL_AT, C.WAVE_AT, C.FILM_SECONDS].map((t) => LS.actOf(C.ACT_AT, t))).toEqual([1, 1, 2, 2, 3, 3, 3, 4, 4]);
  // The longest victory film.
  expect(C.FILM_SECONDS).toBeGreaterThanOrEqual(20);
  expect(C.FILM_SECONDS).toBeGreaterThan(VT.HOME.FILM_SECONDS);
  for (const n of [1, 2, 4, 7, 12]) {
    const s = VT.starTimes(n);
    expect(s.length).toBe(n);
    for (const x of s) expect(LS.actOf(C.ACT_AT, x)).toBe(1);
    expect(VT.starsLit(C.ACT_AT[1], n)).toBe(n);
    // The comet passes through each star as it ignites, and is gone before act 2.
    const p = VT.starPlaces(n);
    s.forEach((x, i) => {
      const c = VT.cometAt(x, n)!;
      expect(Math.hypot(c.x - p[i]!.x, c.y - p[i]!.y)).toBeLessThan(1e-9);
    });
    expect(VT.cometAt(C.COMET_AT - 0.01, n)).toBeUndefined();
    expect(VT.cometAt(C.ACT_AT[1], n)).toBeUndefined();
    const l = VT.linkTimes(n);
    expect(l.length).toBe(n - 1);
    for (const x of l) {
      expect(LS.actOf(C.ACT_AT, x)).toBe(2);
      expect(x + C.LINK_FLY).toBeLessThanOrEqual(C.CHART_AT);
    }
    expect(VT.linksBy(C.CHART_AT, n)).toBe(n - 1);
    expect(p.length).toBe(n);
    for (const q of p) expect(Math.hypot(q.x, q.y)).toBeLessThanOrEqual(1.1);
    for (let i = 1; i < n; i++) {
      expect(p[i]!.x).toBeGreaterThan(p[i - 1]!.x);
      expect(Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.y - p[i - 1]!.y)).toBeGreaterThanOrEqual(0.15);
    }
  }
  expect(VT.chartOpen(C.CHART_AT)).toBe(0);
  expect(VT.chartOpen(C.CHART_FULL)).toBe(1);
  expect(C.CHART_FULL).toBeLessThan(C.GATHER_AT);
  expect(C.NOVA_AT).toBeLessThan(C.PULL_AT);
  expect(VT.pullBack(C.PULL_AT)).toBe(0);
  expect(VT.pullBack(C.PULL_END)).toBe(1);
  expect(VT.waveRadius(C.WAVE_AT)).toBe(0);
  expect(VT.waveRadius(C.WAVE_END)).toBeCloseTo(C.WAVE_REACH, 9);
  // The core flares when the wave reaches it, inside act 4 and before the Debrief.
  expect(VT.waveRadius(VT.coreFlareAt())).toBeCloseTo(C.CHART_RADIUS, 9);
  expect(VT.coreFlareAt()).toBeGreaterThan(C.WAVE_AT);
  expect(VT.coreFlareAt()).toBeLessThan(C.DEBRIEF_AT);
  for (let t = 0; t < C.FILM_SECONDS; t += 0.2) {
    expect(VT.pullBack(t + 0.2)).toBeGreaterThanOrEqual(VT.pullBack(t));
    expect(VT.waveRadius(t + 0.2)).toBeGreaterThanOrEqual(VT.waveRadius(t));
    expect(VT.chartOpen(t + 0.2)).toBeGreaterThanOrEqual(VT.chartOpen(t));
  }
  expect(C.WAVE_END).toBeLessThan(C.DEBRIEF_AT);
  expect(C.DEBRIEF_AT).toBeGreaterThan(C.RESOLVE_AT);
  expect(C.DEBRIEF_AT).toBeLessThan(C.FILM_SECONDS);
  expect(C.STILL_AT).toBeGreaterThan(C.DEBRIEF_AT);
});

test("Homecoming and Star Chart call their own sound hooks (audio batch 4)", () => {
  for (const f of [sound.playJumpArrival, sound.playEscortFlyby, sound.playDockingClamp, sound.playConstellationLink, sound.playStarChartAscend, sound.playStarChartUnfold, sound.playStarChartNova, sound.playStarChartWave]) expect(() => f()).not.toThrow();
  expect(() => sound.playSaluteBurst(0, 3)).not.toThrow();
  expect(() => sound.playStarIgnite(2, 3)).not.toThrow();
  expect(sound.playSaluteBurst.toString()).toMatch(/salute-burst/);
  expect(sound.playStarIgnite.toString()).toMatch(/star-ignite/);
});

// Sunforge (designer 2026-11-28: "Create a spectacular end-of-campaign victory outro animation ... Be ambitious.").
test("Sunforge: the longest victory film, in five acts; the swarm in act 1, the shell in act 2, the keystones and the eclipse in act 3, ignition and the jets in act 4, the worlds and the lattice in act 5", () => {
  const F = VT.FORGE;
  expect(F.ACT_AT.length).toBe(5);
  expect(F.ACT_NAMES.length).toBe(5);
  for (const o of [VT.HOME, VT.CHART]) expect(F.FILM_SECONDS).toBeGreaterThan(o.FILM_SECONDS + 4);
  const act = (t: number) => VT.actAt(F.ACT_AT, t);
  expect([0, F.SWARM_AT, F.PANEL_AT, F.PANEL_END, F.KEY_AT, F.DARK_AT, ...F.THRUM, F.IGNITE_AT, F.JETS_AT, F.RELAY_AT, F.LATTICE_AT, F.FILM_SECONDS].map(act)).toEqual([1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 5, 5, 5]);
  // Act 1's swarm has left the ship and reached its orbit before the panels start.
  expect(F.SWARM_AT + F.SWARM_SPAN + F.SWARM_FLY).toBeLessThan(F.PANEL_AT);
  for (const n of [1, 2, 5, 7, 12, 15]) {
    const keys = VT.keystoneTimes(n);
    expect(keys.length).toBe(Math.min(12, n));
    for (const k of keys) expect(act(k)).toBe(3);
    // Each is heard as it touches the shell, a moment before its flash, after the last ordinary panel (designer 2026-12-24).
    expect(keys[0]! - F.KEY_LAND).toBeGreaterThan(F.PANEL_END);
    expect(VT.panelsBy(F.PANEL_AT - 0.01, n)).toBe(0);
    expect(VT.panelsBy(F.PANEL_END, n)).toBe(VT.panelCount(n));
    expect(VT.panelCount(n) + VT.keystoneCount(n)).toBe(VT.FORGE_TILES);
    // The count shown always agrees with each panel's own lock time.
    for (let t = F.PANEL_AT; t <= F.PANEL_END; t += 0.137) {
      const c = VT.panelsBy(t, n);
      if (c > 0) expect(VT.panelLockAt(c - 1, n)).toBeLessThanOrEqual(t);
      if (c < VT.panelCount(n)) expect(VT.panelLockAt(c, n)).toBeGreaterThan(t);
    }
    expect(VT.keysBy(F.DARK_AT, n)).toBe(keys.length);
    const relays = VT.relayTimes(n);
    expect(relays.length).toBe(Math.min(10, n));
    for (const r of relays) {
      expect(act(r)).toBe(5);
      expect(r + F.RELAY_FLY).toBeLessThanOrEqual(F.RELAY_END + 1e-9);
    }
    expect(VT.relaysBy(F.RELAY_END, n)).toBe(relays.length);
  }
  // The eclipse comes after the last keystone; the seams light pole to pole before the jets.
  expect(F.KEY_END).toBeLessThan(F.DARK_AT);
  expect(VT.igniteAt(1)).toBe(F.IGNITE_AT);
  expect(VT.igniteAt(-1)).toBeCloseTo(F.IGNITE_AT + F.IGNITE_SPAN, 9);
  expect(VT.igniteAt(-1)).toBeLessThan(F.JETS_AT);
  expect(VT.jetLength(F.JETS_AT - 0.01)).toBe(0);
  expect(VT.forgeShake(F.JETS_AT)).toBe(1);
  expect(VT.forgeShake(F.ACT_AT[4])).toBeLessThan(0.05);
  // The shock ring passes the camera (about 3.4 shell radii away) within a second.
  expect(VT.shockRadius(F.JETS_AT + 1)).toBeGreaterThan(4);
  expect(VT.forgePull(F.PULL_AT)).toBe(0);
  expect(VT.forgePull(F.PULL_END)).toBe(1);
  expect(VT.latticeReach(F.LATTICE_END)).toBe(1);
  for (let t = 0; t < F.FILM_SECONDS; t += 0.2) {
    for (const f of [VT.jetLength, VT.shockRadius, VT.forgePull, VT.latticeReach]) expect(f(t + 0.2)).toBeGreaterThanOrEqual(f(t));
    expect(VT.panelsBy(t + 0.2, 7)).toBeGreaterThanOrEqual(VT.panelsBy(t, 7));
  }
  expect(F.DEBRIEF_AT).toBeGreaterThan(F.RESOLVE_AT);
  expect(F.DEBRIEF_AT).toBeLessThan(F.FILM_SECONDS);
  expect(F.STILL_AT).toBeGreaterThan(F.LATTICE_END);
  expect(F.STILL_AT).toBeLessThan(F.FILM_SECONDS);
});

test("Sunforge: the shell is 362 panels (12 pentagons) covering the whole sphere; the poles lock first, the equator last; one keystone per mission won round the equator", () => {
  for (const n of [1, 3, 7, 12]) {
    const tiles = buildShell(n);
    expect(tiles.length).toBe(VT.FORGE_TILES);
    expect(tiles.length).toBe(362);
    expect(tiles.filter((t) => t.corners.length === 5).length).toBe(12);
    expect(tiles.filter((t) => t.corners.length === 6).length).toBe(350);
    // The panels tile the sphere: their areas (fans of spherical triangles) add up to 4 pi.
    let area = 0;
    for (const t of tiles) {
      for (let k = 0; k < t.corners.length; k++) {
        const a = t.c;
        const b = t.corners[k]!;
        const c = t.corners[(k + 1) % t.corners.length]!;
        const triple = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
        const d = 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + b[0] * c[0] + b[1] * c[1] + b[2] * c[2] + c[0] * a[0] + c[1] * a[1] + c[2] * a[2];
        area += 2 * Math.abs(Math.atan2(triple, d));
      }
    }
    expect(area).toBeCloseTo(4 * Math.PI, 6);
    const keys = tiles.filter((t) => t.key >= 0);
    expect(keys.length).toBe(VT.keystoneCount(n));
    expect(new Set(keys.map((t) => t.key)).size).toBe(keys.length);
    for (const k of keys) {
      expect(Math.abs(k.c[1])).toBeLessThan(0.2);
      expect(k.rank).toBe(-1);
    }
    const ranked = tiles.filter((t) => t.key < 0).sort((a, b) => a.rank - b.rank);
    expect(ranked.map((t) => t.rank)).toEqual(ranked.map((_, i) => i));
    const tenth = Math.floor(ranked.length / 10);
    const mean = (xs: typeof ranked) => xs.reduce((s, t) => s + Math.abs(t.c[1]), 0) / xs.length;
    expect(mean(ranked.slice(0, tenth))).toBeGreaterThan(0.85);
    expect(mean(ranked.slice(-tenth))).toBeLessThan(0.2);
  }
  // One world per mission won (at most 10), each on its own orbit, outside the shell, the same at the same moment.
  for (const n of [1, 7, 10]) {
    const orbits = Array.from({ length: VT.worldCount(n) }, (_, i) => worldOf(i, n, 21).orbit);
    for (let i = 1; i < orbits.length; i++) expect(orbits[i]!).toBeGreaterThan(orbits[i - 1]!);
    for (const o of orbits) expect(o).toBeGreaterThan(3);
  }
  expect(worldOf(2, 7, 21.5)).toEqual(worldOf(2, 7, 21.5));
});

test("Sunforge calls its own sound hooks (audio batch 5)", () => {
  for (const f of [sound.playSunforgeSwarm, sound.playSunforgeShell, sound.playSunforgeEclipse, sound.playSunforgeIgnite, sound.playSunforgeJets, sound.playSunforgeLattice]) expect(() => f()).not.toThrow();
  expect(() => sound.playSunforgeKeystone(0, 7)).not.toThrow();
  expect(() => sound.playSunforgeThrum(1)).not.toThrow();
  expect(() => sound.playSunforgeRelay(3, 7)).not.toThrow();
  expect(sound.playSunforgeJets.toString()).toMatch(/forge-jets/);
  expect(sound.playSunforgeKeystone.toString()).toMatch(/forge-keystone/);
});

// Void Seal (designer 2026-12-05: "Create another spectacular end-of-campaign victory outro animation ... be ambitious.").
test("Void Seal: five acts; one anchor per mission won strikes in act 2, the web is spun before the net pulls, the lance, the collapse, the held breath, the release; every swallowed star is back before the Debrief", () => {
  const V = VT.VOID;
  expect(V.ACT_AT.length).toBe(5);
  expect(V.ACT_NAMES.length).toBe(5);
  const act = (t: number) => VT.actAt(V.ACT_AT, t);
  expect([0, V.DRONE_AT, V.SETTLE_AT, V.ANCHOR_AT, V.RING_AT, V.WEAVE_AT, V.TIGHT_AT, ...V.THRUM, V.CHARGE_AT, V.FIRE_AT, V.COLLAPSE_AT, V.FREEZE_AT, V.RELEASE_AT, V.STARS_END, V.DEBRIEF_AT].map(act)).toEqual([1, 1, 1, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5]);
  expect(V.FIRE_AT).toBeLessThan(V.COLLAPSE_AT);
  expect(V.COLLAPSE_AT).toBeLessThan(V.FREEZE_AT);
  expect(V.FREEZE_AT).toBeLessThan(V.RELEASE_AT);
  for (const n of [1, 2, 3, 4, 5, 7, 9, 12, 15]) {
    const launches = VT.anchorTimes(n);
    expect(launches.length).toBe(Math.min(12, n));
    for (const a of launches) {
      expect(act(a)).toBe(2);
      // Every anchor has struck before the threads start round the rim.
      expect(a + V.ANCHOR_FLY).toBeLessThan(V.RING_AT);
    }
    expect(VT.anchorsBy(V.RING_AT, n)).toBe(launches.length);
    // The net: every thread is spun from a knot already lit, the rim's first; all whole before the net pulls.
    const net = VT.netOf(n);
    const m = VT.netPoints(n);
    expect(net.nodes.filter((p) => p.rim).length).toBe(m);
    expect(net.threads.slice(0, m).every((th) => th.rim)).toBe(true);
    for (const th of net.threads) {
      expect(net.litAt[th.a]!).toBeLessThanOrEqual(th.at + 1e-9);
      expect(th.at + V.THREAD_FLY).toBeLessThan(V.TIGHT_AT);
      if (!th.rim) expect(th.at).toBeGreaterThanOrEqual(V.WEAVE_AT);
    }
    for (const lit of net.litAt) expect(lit).toBeLessThan(V.TIGHT_AT);
    for (const p of net.nodes) if (!p.rim) expect(p.rho).toBeLessThan(1);
    expect(VT.threadsBy(V.WEAVE_AT - 0.01, n)).toBe(m);
    expect(VT.threadsBy(V.TIGHT_AT, n)).toBe(net.threads.length);
    // A web of triangles, never star polygons: no two threads across the void cross each other.
    const xy = net.nodes.map((p) => [Math.cos(p.a) * p.rho, Math.sin(p.a) * p.rho] as const);
    const across = net.threads.filter((th) => !th.rim);
    const side = (a: readonly number[], b: readonly number[], c: readonly number[]) => (b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!);
    for (let i = 0; i < across.length; i++)
      for (let j = i + 1; j < across.length; j++) {
        const [p, q] = [xy[across[i]!.a]!, xy[across[i]!.b]!];
        const [r, s2] = [xy[across[j]!.a]!, xy[across[j]!.b]!];
        const shared = new Set([across[i]!.a, across[i]!.b, across[j]!.a, across[j]!.b]).size < 4;
        if (shared) continue;
        const crosses = side(p, q, r) * side(p, q, s2) < -1e-12 && side(r, s2, p) * side(r, s2, q) < -1e-12;
        expect(crosses).toBe(false);
      }
    const beacons = VT.beaconTimes(n);
    expect(beacons.length).toBe(launches.length);
    for (const b of beacons) {
      expect(b).toBeGreaterThan(V.RELEASE_AT);
      expect(b).toBeLessThan(V.DEBRIEF_AT);
    }
  }
  // The void: whole until the net pulls, drawn in to TIGHT_TO in two pulls, gone at the held breath; it never grows back.
  expect(VT.voidSize(V.TIGHT_AT - 0.01)).toBe(1);
  expect(VT.voidSize(V.TIGHT_END)).toBeCloseTo(V.TIGHT_TO, 9);
  expect(VT.voidSize(V.FREEZE_AT)).toBe(0);
  for (let t = 0; t < V.FILM_SECONDS; t += 0.05) {
    expect(VT.voidSize(t + 0.05)).toBeLessThanOrEqual(VT.voidSize(t) + 1e-12);
    expect(VT.voidTurn(t + 0.05)).toBeGreaterThanOrEqual(VT.voidTurn(t));
    expect(VT.starsBack(t + 0.05)).toBeGreaterThanOrEqual(VT.starsBack(t));
    expect(VT.sealWave(t + 0.05)).toBeGreaterThanOrEqual(VT.sealWave(t));
    expect(VT.voidPull(t + 0.05)).toBeGreaterThanOrEqual(VT.voidPull(t));
  }
  // The swallowed stars come back as the ring passes them: none before the release, all by STARS_END.
  expect(VT.starsBack(V.RELEASE_AT - 0.01)).toBe(0);
  expect(VT.starsBack(V.STARS_END)).toBe(V.HIDDEN);
  expect(V.WAVE_REACH).toBeGreaterThan(V.SKY_REACH);
  for (let k = 0; k < V.HIDDEN; k += 37) {
    const p = VT.hiddenStar(k);
    expect(p.d).toBeLessThanOrEqual(V.SKY_REACH);
    expect(VT.sealWave(VT.waveReaches(p.d))).toBeCloseTo(p.d, 6);
  }
  expect(VT.voidShake(V.RELEASE_AT)).toBe(1);
  expect(VT.voidShake(V.ACT_AT[4])).toBeLessThan(0.05);
  expect(VT.voidPull(V.PULL_AT)).toBe(0);
  expect(VT.voidPull(V.PULL_END)).toBe(1);
  expect(V.DEBRIEF_AT).toBeGreaterThan(V.RESOLVE_AT);
  expect(V.DEBRIEF_AT).toBeLessThan(V.FILM_SECONDS);
  expect(V.STILL_AT).toBeGreaterThan(V.SEAL_END);
  expect(V.STILL_AT).toBeLessThan(V.FILM_SECONDS);
});

test("Void Seal calls its own sound hooks (audio batch 7)", () => {
  for (const f of [sound.playVoidDrone, sound.playSealWeave, sound.playSealLanceCharge, sound.playSealLanceFire, sound.playVoidCollapse, sound.playVoidRelease, sound.playStarlightReturn]) expect(() => f()).not.toThrow();
  expect(() => sound.playSealAnchorLaunch(0, 7)).not.toThrow();
  expect(() => sound.playSealAnchorStrike(6, 7)).not.toThrow();
  expect(() => sound.playSealThrum(1)).not.toThrow();
  expect(sound.playVoidRelease.toString()).toMatch(/void-release/);
  expect(sound.playSealAnchorStrike.toString()).toMatch(/seal-anchor-strike/);
});
