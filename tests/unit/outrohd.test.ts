// Outros drawn anew in high detail (designer 2026-12-24), Void Seal first: the earlier film stays in the
// gallery to compare with, is never played after a won Campaign, and a page without fast graphics gets it.
import { expect, it } from "vitest";
import { FIRST_OUTROS, LOSS_OUTROS, lossOutroFor, outroFor, OUTROS, pickVictoryOutro } from "../../src/web/outro/index.js";
import { camPath, LEVELS, noiseBlock, Ribbons, type CamKey } from "../../src/web/outro/hd/kit.js";
import { buildJaw, buildStation } from "../../src/web/outro/victory/homecoming/station.js";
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
    expect(card(f.id).seconds).toBe(card(f.of).seconds);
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
