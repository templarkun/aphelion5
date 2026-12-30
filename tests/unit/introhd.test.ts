// The high-detail capital ship intro (designer 2026-12-24): its ship is whole and sound, and it
// keeps the first film's length and moments, so the sound made for the film still fits.
import { describe, expect, it } from "vitest";
import { buildEscort, buildHull, STRIDE, VOX, voxels } from "../../src/web/briefing/styles/intro2/hd/hull.js";
import { buildShip } from "../../src/web/briefing/styles/intro2/ship.js";
import { intro2 } from "../../src/web/briefing/styles/intro2/index.js";

describe("the high-detail capital ship intro", () => {
  it("builds the ship: whole triangles, sound numbers, unit normals, six drives", () => {
    for (const m of [buildHull(), buildEscort()]) {
      expect(m.count % 3).toBe(0);
      expect(m.data.length).toBe(m.count * STRIDE);
      let bad = 0;
      for (let i = 0; i < m.data.length; i += STRIDE) {
        for (let k = 0; k < STRIDE; k++) if (!Number.isFinite(m.data[i + k]!)) bad++;
        if (Math.abs(Math.hypot(m.data[i + 3]!, m.data[i + 4]!, m.data[i + 5]!) - 1) > 0.01) bad++;
      }
      expect(bad).toBe(0);
    }
    const h = buildHull();
    expect(h.count / 3).toBeGreaterThan(20000);
    expect(h.count / 3).toBeLessThan(400000);
    expect(h.nozzles.length).toBe(6);
    expect(h.nozzles).toBe(buildShip().nozzles);
    expect(h.spinFrom).toBeLessThan(h.count);
  });

  it("knows which space the ship fills", () => {
    const v = voxels();
    const at = (x: number, y: number, z: number) => {
      const c = [x, y, z].map((p, k) => Math.floor(((p - VOX.min[k]!) / VOX.size[k]!) * VOX.n[k]!)) as [number, number, number];
      return v[(c[2] * VOX.n[1] + c[1]) * VOX.n[0] + c[0]];
    };
    expect(at(0, 0, 0)).toBe(255);
    expect(at(0, 3, 3)).toBe(0);
  });

  it("keeps the first film's length and moments, and the first film itself", () => {
    const { create: a, ...now } = intro2.intro;
    const { create: b, ...then } = intro2.firstIntro!;
    expect(now).toEqual(then);
    expect(a).not.toBe(b);
    expect([now.fullSeconds, now.lockAt, now.titleAt]).toEqual([10.4, 6.5, 7.5]);
  });
});
