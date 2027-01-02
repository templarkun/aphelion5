// The planet of the Campaign screen: where the missions stand on it, the road between them, a mission's Field on the ground.
import { expect, test } from "vitest";
import { facing, fieldOn, missionSites, onRoad, roads, seen, turned } from "../../src/web/briefing/globe/sites.js";
import { missionGroups } from "../../src/web/briefing/missionText.js";
import { data } from "./helpers.js";

const camp = data().campaigns[0]!;
const sites = missionSites(missionGroups(camp));
const len = (v: readonly number[]) => Math.hypot(...v);

test("every mission of the Campaign has its own place, all on the side that faces the player", () => {
  expect(sites.map((s) => s.id).sort()).toEqual([...camp.missionById.keys()].sort());
  for (const s of sites) {
    expect(len(s.at)).toBeCloseTo(1);
    expect(turned(s.at, 0, 0)[2]).toBeGreaterThan(0.2);
    for (const o of sites) if (o !== s) expect(len(s.at.map((x, i) => x - o.at[i]!))).toBeGreaterThan(0.2);
  }
});

test("choosing a mission brings its place to the middle of the picture", () => {
  for (const s of sites) {
    const { yaw, pitch } = facing(s);
    const [x, y, z] = turned(s.at, yaw, pitch);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(0);
    expect(z).toBeCloseTo(1);
  }
});

test("the road joins each mission to those of the next number, both alternative routes", () => {
  const named = roads(sites).map(([a, b]) => `${a.label}-${b.label}`);
  expect(named).toEqual(expect.arrayContaining(["01-02X", "01-02Y", "02X-03", "02Y-03", "06-07"]));
  expect(named).not.toContain("02X-02Y");
  const [a, b] = roads(sites)[0]!;
  expect(len(onRoad(a.at, b.at, 0).map((x, i) => x - a.at[i]!))).toBeCloseTo(0);
  expect(len(onRoad(a.at, b.at, 1).map((x, i) => x - b.at[i]!))).toBeCloseTo(0);
  expect(len(onRoad(a.at, b.at, 0.5))).toBeGreaterThan(1);
  expect(seen([0, 0, -1])).toBe(0);
});

test("a mission's Field on the planet has all its sectors, and gold where an Omega unit starts", () => {
  for (const s of sites) {
    const m = camp.missionById.get(s.id)!;
    const f = fieldOn(s, m);
    expect(f.length).toBe(m.mapSectorCount);
    expect(f.filter((x) => x.omega).length).toBe(m.omegaSectors.length);
    // r+1 is right, q+1 is up (Core Rules 3.8), also on the planet.
    const { yaw, pitch } = facing(s);
    const at = (q: number, r: number) => turned(f[m.map.findIndex((p) => p.q === q && p.r === r)]!.mid, yaw, pitch);
    const p = m.map.find((c) => m.map.some((o) => o.q === c.q && o.r === c.r + 1) && m.map.some((o) => o.q === c.q + 1 && o.r === c.r));
    if (!p) continue;
    expect(at(p.q, p.r + 1)[0]).toBeGreaterThan(at(p.q, p.r)[0]);
    expect(at(p.q + 1, p.r)[1]).toBeGreaterThan(at(p.q, p.r)[1]);
  }
});
