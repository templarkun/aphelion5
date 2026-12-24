// Outros drawn anew in high detail (designer 2026-12-24), Void Seal first: the earlier film stays in the
// gallery to compare with, is never played after a won Campaign, and a page without fast graphics gets it.
import { expect, it } from "vitest";
import { FIRST_OUTROS, LOSS_OUTROS, lossOutroFor, outroFor, OUTROS, pickVictoryOutro } from "../../src/web/outro/index.js";
import { camPath, LEVELS, noiseBlock, Ribbons, type CamKey } from "../../src/web/outro/hd/kit.js";
import { buildFrame, buildJaw, buildStation, sectionAt, sectionHalf, sectionOf, splitWheel } from "../../src/web/outro/victory/homecoming/station.js";
import { HOME } from "../../src/web/outro/victory/timeline.js";
import { buildCells } from "../../src/web/outro/victory/homecoming/hardlight.js";
import { crystalsBy, crystalTimes, crystalTurn, firstTime, guardFormed, guardSet, HOMEWARD, shellClosed, spiral, waveRun, wheelLit } from "../../src/web/outro/victory/homecoming/times.js";
import { beaconsLit, beaconTimes, buildFront, built, CLAIM, claimAct, dawn, firstClaimTime, worldReach } from "../../src/web/outro/orbital/claim.js";
import * as ORBITAL from "../../src/web/outro/orbital/timeline.js";
import { buildWorks, placeWorks } from "../../src/web/outro/orbital/towers.js";
import { buildShell } from "../../src/web/outro/victory/forgeShell.js";
import { buildPanels, buildSphere, lockTime } from "../../src/web/outro/victory/sunforge/panels.js";
import { CHART, FORGE, FORGE_TILES, starTimes } from "../../src/web/outro/victory/timeline.js";
import { DAWN, dawnAct, firstDawnTime, lifePercent, lifeReach, sunUp } from "../../src/web/outro/terraformer2/dawn.js";
import * as TERRA from "../../src/web/outro/terraformer2/timeline.js";
import { buildBay, buildPylon, buildWing } from "../../src/web/outro/terraformer2/pylon.js";
import { firstRiverTime, RIVER, riverAct, waterRun, wetRun } from "../../src/web/outro/surface/river.js";
import * as SURFACE from "../../src/web/outro/surface/timeline.js";
import { buildSpire } from "../../src/web/outro/surface/spire.js";
import { FAR_AT_SEA, heightAt, layGround, riverX, SPIRES_AT, WATER_LEVEL } from "../../src/web/outro/surface/valley.js";
import { buildBridge, buildCells as buildSectors, CENTRES, FALLS } from "../../src/web/outro/loss/signal/room.js";
import { SIGNAL } from "../../src/web/outro/loss/timeline.js";
import { firstLeapTime, LEAD, LEAP } from "../../src/web/outro/victory/starchart/leap.js";
import { BRIDGES, buildBridge as buildRiverBridge, buildCargo, buildCrawler, buildLifter, buildWorks as buildSettlement, PADS, WORKS } from "../../src/web/outro/surface/works.js";
import { GALLERY_ITEMS } from "../../src/web/briefing/gallery.js";

it("keeps each first version for comparison only", () => {
  for (const f of FIRST_OUTROS) {
    const played = [...OUTROS, ...LOSS_OUTROS];
    expect(played.map((o) => o.id)).toContain(f.of);
    expect(played.map((o) => o.id)).not.toContain(f.id);
    expect(f.kind).toBe(played.find((o) => o.id === f.of)!.kind);
    for (let r = 0; r <= 1; r += 0.05) expect(lossOutroFor(undefined, r).id).not.toBe(f.id);
    if (f.kind === "loss") expect(lossOutroFor(f.id)).toBe(f);
    expect(outroFor("V1", f.id)).toBe(f);
    expect(f.Component).not.toBe(outroFor("V1", f.of).Component);
    for (let r = 0; r <= 1; r += 0.05) expect(pickVictoryOutro(r)).not.toBe(f.id);
    const card = (id: string) => GALLERY_ITEMS.find((i) => i.id === `outro-${id}`)!;
    expect(card(f.id).tag).toBe("Comparison only");
    // Homecoming, Orbital Claim, Terraformer 2.0 and Surface Terraform were made longer (designer 2026-12-24: 16 to 25 seconds, with scenes of its own); their first versions were not.
    if (f.of === "homecoming") expect([card(f.id).seconds, card(f.of).seconds]).toEqual([HOME.DEBRIEF_AT, HOMEWARD.DEBRIEF_AT]);
    else if (f.of === "terraformer2") expect([card(f.id).seconds, card(f.of).seconds]).toEqual([TERRA.DEBRIEF_AT, DAWN.DEBRIEF_AT]);
    else if (f.of === "starchart") expect([card(f.id).seconds, card(f.of).seconds]).toEqual([CHART.DEBRIEF_AT, LEAP.DEBRIEF_AT]);
    else if (f.of === "surface") expect([card(f.id).seconds, card(f.of).seconds]).toEqual([SURFACE.DEBRIEF_AT, RIVER.DEBRIEF_AT]);
    else if (f.of === "orbital") expect([card(f.id).seconds, card(f.of).seconds]).toEqual([ORBITAL.DEBRIEF_AT, CLAIM.DEBRIEF_AT]);
    else expect(card(f.id).seconds).toBe(card(f.of).seconds);
  }
});

it("leads the camera through its moments without a jump", () => {
  const keys: CamKey[] = [
    { t: 0, pos: [0, 0, 0], aim: [10, 0, 0], f: 1, roll: 0 },
    { t: 1, pos: [5, 1, 0], aim: [10, 2, 0], f: 2, roll: 3 },
    { t: 4, pos: [2, 8, 1], aim: [10, 2, 5], f: 1.5, roll: 3 },
  ];
  for (const k of keys) expect(camPath(keys, k.t).pos).toEqual(k.pos);
  expect(camPath(keys, 9).aim).toEqual([10, 2, 5]);
  let last = camPath(keys, 0);
  for (let t = 0.01; t < 4; t += 0.01) {
    const c = camPath(keys, t);
    expect(Math.hypot(...c.pos.map((v, i) => v - last.pos[i]!))).toBeLessThan(0.15);
    expect(c.f).toBeLessThanOrEqual(2.0001);
    last = c;
  }
});

it("goes down in even steps on a slow device, never as coarse as before", () => {
  // The intro remembers its step for the outros too, so both have the same number of steps.
  expect(LEVELS.length).toBe(4);
  expect(LEVELS[0]).toMatchObject({ lite: 0, quality: 1 });
  for (let i = 1; i < LEVELS.length; i++) {
    expect(LEVELS[i]!.points).toBeLessThan(LEVELS[i - 1]!.points);
    expect(LEVELS[i]!.points).toBeGreaterThan(LEVELS[i - 1]!.points * 0.6);
    expect(LEVELS[i]!.quality).toBeLessThan(LEVELS[i - 1]!.quality);
  }
  // The first way of doing it went down to 0.65 million points on an iPad Air 4.
  expect(LEVELS.at(-1)!.points).toBeGreaterThanOrEqual(0.9e6);
});

it("makes sound ribbons and noise", () => {
  const r = new Ribbons();
  r.eye = [0, 0, 10];
  r.strip([[0, 0, 0], [1, 0, 0], [2, 1, 0]], () => 0.1, () => [1, 1, 1], 1);
  expect(r.n).toBe(12);
  expect(r.data.slice(0, r.n * 10).every(Number.isFinite)).toBe(true);
  const b = noiseBlock(16);
  expect(b.length).toBe(16 ** 3 * 4);
  expect(Math.max(...b) - Math.min(...b)).toBeGreaterThan(120);
});

it("builds Homecoming's station: whole triangles, sound numbers, unit normals", () => {
  const s = buildStation([0.5, 0.2, 0.05]);
  for (const d of [s.wheel, s.hub, buildJaw()]) {
    expect(d.length % 45).toBe(0);
    let bad = 0;
    for (let i = 0; i < d.length; i += 15) {
      for (let k = 0; k < 15; k++) if (!Number.isFinite(d[i + k]!)) bad++;
      if (Math.abs(Math.hypot(d[i + 3]!, d[i + 4]!, d[i + 5]!) - 1) > 0.01) bad++;
    }
    expect(bad).toBe(0);
  }
  expect((s.wheel.length + s.hub.length) / 45).toBeLessThan(400000);
});

it("tells Homecoming's longer story in order, 16 to 25 seconds", () => {
  const H = HOMEWARD;
  expect(H.FILM_SECONDS).toBeGreaterThanOrEqual(16);
  expect(H.FILM_SECONDS).toBeLessThanOrEqual(25);
  expect(H.ACT_NAMES.length).toBe(H.ACT_AT.length);
  // The guard is whole before it spirals, and has spiralled before it peels away.
  expect(guardFormed(H.ESCORT_AT)).toBe(0);
  for (let k = 0; k < H.ESCORTS; k++) {
    expect(spiral(k, guardSet(k))).toBeLessThan(0.01);
    expect(spiral(k, H.PEEL_AT)).toBe(1);
  }
  // One crystal per mission won, all in act 3, each stream leaving in it too.
  for (const n of [1, 2, 7, 12]) {
    const c = crystalTimes(n);
    expect(c.length).toBe(n);
    for (const x of c) {
      expect(x - H.RISE).toBeGreaterThanOrEqual(H.ACT_AT[2] - 1e-9);
      expect(x).toBeLessThan(H.ACT_AT[3]);
    }
    expect(crystalsBy(H.ACT_AT[3], n)).toBe(n);
  }
  expect([wheelLit(H.RING_AT - 0.01), wheelLit(H.RING_FULL)]).toEqual([0, H.RING_SEGMENTS]);
  // Dock, shell, wave, then the card; by the end all is done.
  expect(H.DOCK_AT).toBeLessThan(H.WEAVE_AT);
  expect(H.WEAVE_FULL).toBeLessThanOrEqual(H.WAVE_AT);
  expect(H.WAVE_AT).toBeLessThan(H.DEBRIEF_AT);
  expect([shellClosed(H.WEAVE_AT), shellClosed(H.WEAVE_FULL), waveRun(H.WAVE_AT), waveRun(H.STILL_AT)]).toEqual([0, 1, 0, 1]);
  for (let t = 0; t < 22; t += 0.1) expect(crystalTurn(t + 0.1)).toBeGreaterThan(crystalTurn(t));
});

it("leads Homecoming's first film through the longer one's moments", () => {
  for (let t = 0; t < 30; t += 0.05) expect(firstTime(t + 0.05)).toBeGreaterThan(firstTime(t));
  expect(firstTime(HOMEWARD.ARRIVE_AT)).toBeCloseTo(HOME.ARRIVE_AT);
  expect(firstTime(HOMEWARD.DOCK_AT)).toBeCloseTo(HOME.DOCK_AT);
  expect(firstTime(HOMEWARD.FILM_SECONDS)).toBeCloseTo(HOME.FILM_SECONDS);
});

it("builds the shell's cells: whole triangles, sound numbers, unit normals", () => {
  for (const d of [buildCells()]) {
    expect(d.length % 45).toBe(0);
    expect(d.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < d.length; i += 15) expect(Math.hypot(d[i + 3]!, d[i + 4]!, d[i + 5]!)).toBeCloseTo(1, 4);
  }
});

it("goes on with Orbital Claim after the grid: built, beacons, sunrise, 16 to 25 seconds", () => {
  expect(CLAIM.FILM_SECONDS).toBeGreaterThanOrEqual(16);
  expect(CLAIM.FILM_SECONDS).toBeLessThanOrEqual(25);
  expect([...CLAIM.ACT_AT].slice(0, 3)).toEqual([...ORBITAL.ACT_AT].slice(0, 3));
  expect(CLAIM.ACT_AT[3]).toBeGreaterThan(ORBITAL.GRID_FULL);
  expect([0, 3, 6.5, 9.8, 15.2, 30].map(claimAct)).toEqual([1, 2, 3, 4, 5, 5]);
  expect([built(CLAIM.BUILD_AT), built(CLAIM.BUILD_FULL)]).toEqual([0, 1]);
  expect(claimAct(CLAIM.BUILD_FULL)).toBe(4);
  expect(buildFront(CLAIM.BUILD_FULL)).toBeGreaterThanOrEqual(CLAIM.BUILD_REACH + CLAIM.BUILD_DEPTH);
  for (const n of [1, 2, 7, 12]) {
    const b = beaconTimes(n);
    expect(b.length).toBe(n);
    for (const x of b) expect(claimAct(x)).toBe(5);
    expect(beaconsLit(CLAIM.DEBRIEF_AT, n)).toBe(n);
  }
  expect([worldReach(CLAIM.WORLD_AT), worldReach(CLAIM.DEBRIEF_AT), dawn(CLAIM.DAWN_AT), dawn(CLAIM.STILL_AT)]).toEqual([0, 1, 0, 1]);
  // The first film, where it takes over: the same moments until the grid is full, its card with this one's.
  for (const t of [0, 0.7, 5.65, 9.4]) expect(firstClaimTime(t)).toBe(t);
  expect(firstClaimTime(CLAIM.DEBRIEF_AT)).toBeCloseTo(ORBITAL.DEBRIEF_AT);
  for (let t = 0; t < 30; t += 0.05) expect(firstClaimTime(t + 0.05)).toBeGreaterThan(firstClaimTime(t));
});

it("builds one work to a hexagon, none where nothing may stand", () => {
  const all = placeWorks(4, CLAIM.BUILD_REACH, () => false);
  const some = placeWorks(4, CLAIM.BUILD_REACH, (a) => a > 0);
  expect(all.length).toBeGreaterThan(120);
  expect(some.every((w) => w.a <= 0)).toBe(true);
  expect(new Set(all.map((w) => `${w.a.toFixed(2)},${w.b.toFixed(2)}`)).size).toBe(all.length);
  const d = buildWorks(all);
  expect(d.length % 45).toBe(0);
  let bad = 0;
  for (let i = 0; i < d.length; i += 15) {
    if (!(Math.abs(Math.hypot(d[i + 3]!, d[i + 4]!, d[i + 5]!) - 1) < 1e-3)) bad++;
    for (let k = 0; k < 15; k++) if (!Number.isFinite(d[i + k]!)) bad++;
  }
  expect(bad).toBe(0);
});

it("builds Sunforge's panels: every tile, locked in its act, sound numbers, unit normals", () => {
  const tiles = buildShell(7);
  const d = buildPanels(tiles, 7);
  // Six triangles to an edge: 12 pentagons, the rest hexagons.
  expect(d.length / 45).toBe((FORGE_TILES * 6 - 12) * 6);
  let bad = 0;
  for (let i = 0; i < d.length; i += 15) {
    if (!(Math.abs(Math.hypot(d[i + 3]!, d[i + 4]!, d[i + 5]!) - 1) < 1e-3) || d[i + 6]! < 0 || d[i + 6]! > 1) bad++;
    for (let k = 0; k < 15; k++) if (!Number.isFinite(d[i + k]!)) bad++;
  }
  expect(bad).toBe(0);
  for (const tl of tiles) {
    const at = lockTime(tl, 7);
    expect(at).toBeGreaterThanOrEqual(tl.key < 0 ? FORGE.PANEL_AT : FORGE.KEY_AT);
    expect(at).toBeLessThanOrEqual(tl.key < 0 ? FORGE.PANEL_END : FORGE.KEY_END);
  }
  expect(buildSphere(4, 8).length / 45).toBe(4 * 8 * 2);
});

it("goes on with Terraformer 2.0 after the last pylon: sunrise, then a living world, 16 to 25 seconds", () => {
  expect(DAWN.FILM_SECONDS).toBeGreaterThanOrEqual(16);
  expect(DAWN.FILM_SECONDS).toBeLessThanOrEqual(25);
  expect([...DAWN.ACT_AT].slice(0, 3)).toEqual([...TERRA.ACT_AT].slice(0, 3));
  for (const n of [1, 7, 12]) expect(TERRA.anchorTimes(n).at(-1)! + TERRA.BEAM_DELAY).toBeLessThan(DAWN.ACT_AT[3]);
  expect([0, 4.2, 9, 12.4, 16.2, 40].map(dawnAct)).toEqual([1, 2, 3, 4, 5, 5]);
  expect([sunUp(DAWN.SUN_AT), sunUp(DAWN.SUN_FULL), lifeReach(DAWN.WAVE_AT), lifePercent(DAWN.WAVE_FULL)]).toEqual([0, 1, 0, 100]);
  for (let t = DAWN.WAVE_AT; t < DAWN.WAVE_FULL; t += 0.1) expect(lifeReach(t + 0.1)).toBeGreaterThan(lifeReach(t));
  // The first film, where it takes over: the same moments until the pylons stand, its card with this one's.
  for (const t of [0, 4.2, 9.15, 11.7]) expect(firstDawnTime(t)).toBe(t);
  expect(firstDawnTime(DAWN.DEBRIEF_AT)).toBeCloseTo(TERRA.DEBRIEF_AT);
  for (let t = 0; t < 30; t += 0.05) expect(firstDawnTime(t + 0.05)).toBeGreaterThan(firstDawnTime(t));
});

it("builds Terraformer 2.0's pylon, wing and bay: whole triangles, sound numbers", () => {
  const { frame, door } = buildBay();
  for (const d of [buildPylon([0.1, 1, 0.6], [0.5, 0.2, 0.1]), buildWing([0.1, 1, 0.6]), frame, door]) {
    expect(d.length).toBeGreaterThan(45);
    expect(d.length % 45).toBe(0);
    expect(d.every(Number.isFinite)).toBe(true);
  }
});

it("goes on with Surface Terraform down the river and out to sea, 16 to 25 seconds", () => {
  expect(RIVER.FILM_SECONDS).toBeGreaterThanOrEqual(16);
  expect(RIVER.FILM_SECONDS).toBeLessThanOrEqual(25);
  expect([...RIVER.ACT_AT].slice(0, 4)).toEqual([...SURFACE.ACT_AT]);
  expect([...RIVER.ACT_NAMES].slice(0, 3)).toEqual([...SURFACE.ACT_NAMES].slice(0, 3));
  expect([0, 3, 6.5, 10, 14.8, 40].map(riverAct)).toEqual([1, 2, 3, 4, 5, 5]);
  expect([waterRun(6.6), wetRun(6.75)]).toEqual([0, 0]);
  for (let t = 6.8; t < 20; t += 0.1) for (const run of [waterRun, wetRun]) expect(run(t + 0.1)).toBeGreaterThan(run(t));
  // The first film, where it takes over: the same moments until the river is full, its card with this one's.
  for (const t of [0, 3.15, 6.6, 9.9]) expect(firstRiverTime(t)).toBe(t);
  expect(firstRiverTime(RIVER.DEBRIEF_AT)).toBeCloseTo(SURFACE.DEBRIEF_AT);
  for (let t = 0; t < 30; t += 0.05) expect(firstRiverTime(t + 0.05)).toBeGreaterThan(firstRiverTime(t));
});

it("lays Surface Terraform's canyon: the river bed under water to the sea, the spires on dry level ground", () => {
  for (let z = 60; z > -400; z -= 4) expect(heightAt(riverX(z), z)).toBeLessThan(WATER_LEVEL - 0.5);
  for (const s of SPIRES_AT) {
    for (const [dx, dz] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]] as const) expect(Math.abs(heightAt(s.p[0] + dx * s.k, s.p[2] + dz * s.k) - s.p[1])).toBeLessThan(0.05);
    expect(s.p[1]).toBeGreaterThan(WATER_LEVEL + 1);
  }
  expect(FAR_AT_SEA.length).toBeGreaterThanOrEqual(SURFACE.farCount(12));
  const { ground, step } = layGround([-0.4, 0.2, -0.9]);
  while (!step());
  expect(ground.points.every(Number.isFinite)).toBe(true);
  expect(ground.index.reduce((m, i) => Math.max(m, i), 0)).toBe(ground.cols * ground.rows - 1);
  const spire = buildSpire();
  expect(spire.length % 45).toBe(0);
  expect(spire.every(Number.isFinite)).toBe(true);
});

it("builds Signal Lost's bridge and its 61 sectors, and keeps the film as short as it was", () => {
  expect([CENTRES.length, FALLS.length]).toEqual([61, 61]);
  const cells = buildSectors();
  for (const d of [cells, buildBridge()]) {
    expect(d.length % 45).toBe(0);
    expect(d.every(Number.isFinite)).toBe(true);
  }
  // Every sector's own number and moment go with its corners.
  const seen = new Map<number, number>();
  for (let i = 0; i < cells.length; i += 15) seen.set(cells[i + 9]!, cells[i + 8]!);
  expect(seen.size).toBe(61);
  FALLS.forEach((f, i) => expect(seen.get(i)).toBeCloseTo(f, 4));
  expect(SIGNAL.DEBRIEF_AT).toBeLessThan(9);
});

it("leaves one length of Homecoming's wheel missing for each mission won, and every piece of it comes back", () => {
  const { wheel } = buildStation([0.5, 0.2, 0.1]);
  for (const n of [1, 7, 12]) {
    const { rest, sections } = splitWheel(wheel, n);
    expect(sections.length).toBe(n);
    const pieces = sections.flat();
    for (const p of pieces) expect(p.data.length).toBeGreaterThan(45);
    // Nothing is lost: what stands and what is missing make the whole wheel.
    expect(rest.length + pieces.reduce((m, p) => m + p.data.length, 0)).toBe(wheel.length);
    for (let i = 0; i < n; i++) {
      expect(sectionOf(sectionAt(i, n), n)).toBe(i);
      expect(sectionOf(sectionAt(i, n) + sectionHalf(n) + 0.01, n)).not.toBe(i);
    }
    const f = buildFrame(n);
    expect(f.length % 45).toBe(0);
    expect(f.every(Number.isFinite)).toBe(true);
  }
});

it("lets the ship jump before Star Chart's road begins, and brings her back before the constellation is drawn", () => {
  expect(LEAP.FILM_SECONDS).toBeLessThanOrEqual(25);
  expect(LEAP.ACT_AT.length).toBe(LEAP.ACT_NAMES.length);
  expect(LEAP.CHARGE_AT).toBeLessThan(LEAP.JUMP_AT);
  expect(LEAP.JUMP_AT).toBeLessThan(starTimes(7)[0]! + LEAD - 0.5);
  expect(LEAP.BACK_AT).toBeGreaterThan(CHART.IGNITE_END + CHART.COMET_OUT + LEAD);
  expect(LEAP.BACK_AT).toBeLessThan(CHART.CHART_AT + LEAD);
  // The first film, where it takes over: every star on its moment.
  for (const t of starTimes(7)) expect(firstLeapTime(t + LEAD)).toBeCloseTo(t);
  for (let t = 0; t < 30; t += 0.05) expect(firstLeapTime(t + 0.05)).toBeGreaterThan(firstLeapTime(t));
});

it("builds Surface Terraform's settlement on dry, fairly level ground, clear of the river and the spires", () => {
  expect(WORKS.length).toBeGreaterThan(24);
  expect(PADS.length).toBeGreaterThan(1);
  for (const w of WORKS) {
    // Everything is up before the camera is past it.
    expect(w.at).toBeGreaterThanOrEqual(7);
    expect(w.at).toBeLessThan(RIVER.SEA_AT);
    if (w.kind === "rig") continue;
    expect(Math.abs(w.x - riverX(w.z))).toBeGreaterThan(12);
    expect(w.y).toBeGreaterThan(WATER_LEVEL);
    for (const s of SPIRES_AT) expect(Math.hypot(w.x - s.p[0], w.z - s.p[2])).toBeGreaterThan(13 * s.k);
  }
  for (const b of BRIDGES) expect(b.y).toBeGreaterThan(WATER_LEVEL + 6);
  for (const d of [buildSettlement(), buildRiverBridge(), buildLifter(), buildCargo(), buildCrawler()]) {
    expect(d.length % 45).toBe(0);
    expect(d.every(Number.isFinite)).toBe(true);
  }
});
