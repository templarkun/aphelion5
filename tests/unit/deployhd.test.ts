// The 3D logo gate and Mission intro (designer 2026-12-25; src/web/briefing/gate/, src/web/briefing/deploy/):
// their moments in order and no longer than before, the arrivals, the plates of the Field, and the ships.
import { describe, expect, it } from "vitest";
import { ARRIVALS, DEPLOY, deployFilm, landings, mirrored } from "../../src/web/briefing/deploy/film.js";
import { pickArrival } from "../../src/web/briefing/deploy/play.js";
import { FLAGSHIPS, flagshipOf } from "../../src/web/briefing/deploy/ships.js";
import { GALLERY_ITEMS, shotsOf } from "../../src/web/briefing/gallery.js";
import { buildGate, GATE, PARTS, STRIDE } from "../../src/web/briefing/gate/doors.js";
import { apart, irisAt, moves } from "../../src/web/briefing/gate/scene.js";
import { MOST } from "../../src/web/celebrate/hd/stage.js";
import { WinSet } from "../../src/web/celebrate/hd/win.js";

const size = 60;
/** A board of `rings` rings, as the Field gives it. */
const board = (rings: number) => {
  const centres: [string, number, number][] = [];
  for (let q = -rings; q <= rings; q++)
    for (let r = Math.max(-rings, -q - rings); r <= Math.min(rings, -q + rings); r++) centres.push([`${q},${r}`, size * Math.sqrt(3) * (r + q / 2), -size * 1.5 * q]);
  return { centres, size, cx: 0, cy: 0 };
};
const rising = (xs: readonly number[]) => xs.every((x, i) => i === 0 || x > xs[i - 1]!);

describe("3D logo gate", () => {
  it("is no longer than the first version (2.2 s), its moments in order", () => {
    expect(GATE.total).toBeLessThanOrEqual(2.2);
    expect(rising([GATE.slam, GATE.plug, GATE.lock, GATE.mid, GATE.unlock, GATE.open, GATE.total])).toBe(true);
  });

  it("is shut, plug and all, while the next screen is put in place, and wide open at the end", () => {
    for (let t = GATE.plug; t <= GATE.unlock; t += 0.02) {
      expect(apart(t), `doors at ${t.toFixed(2)}`).toBeLessThan(0.02);
      expect(irisAt(t), `plug at ${t.toFixed(2)}`).toBe(0);
    }
    expect(apart(0)).toBeGreaterThan(0.9);
    expect(apart(GATE.total)).toBeGreaterThan(0.9);
    expect(moves(GATE.mid, 1)).toHaveLength(PARTS);
  });

  it("builds its doors as whole triangles", () => {
    const g = buildGate();
    expect(g.count % 3).toBe(0);
    expect(g.data.length).toBe(g.count * STRIDE);
    expect(g.data.every(Number.isFinite)).toBe(true);
  });
});

describe("3D Mission intro", () => {
  it("is about as long as before, its moments in order; the jump away falls where the ring opened", () => {
    expect(rising([DEPLOY.jump, DEPLOY.first, DEPLOY.last, DEPLOY.away, DEPLOY.home, DEPLOY.total])).toBe(true);
    expect(DEPLOY.total).toBeLessThanOrEqual(5.2);
    expect(DEPLOY.total - DEPLOY.away).toBeCloseTo(0.8, 5);
  });

  it("lands every plate once, before she jumps away, on any board", () => {
    for (const rings of [0, 1, 2, 4]) {
      const set = new WinSet(board(rings), undefined);
      const at = landings(set.tiles);
      expect(at.size).toBe(set.tiles.length);
      for (const t of at.values()) {
        expect(t).toBeGreaterThanOrEqual(DEPLOY.first - 1e-6);
        expect(t).toBeLessThanOrEqual(DEPLOY.last + 1e-6);
      }
      for (const a of ARRIVALS) for (const x of [a, mirrored(a)]) expect(typeof deployFilm(new WinSet(board(rings), undefined), flagshipOf("V1"), x)).toBe("function");
      deployFilm(set, flagshipOf("V1"), ARRIVALS[0]!);
      expect(set.b.pieces.length).toBeLessThanOrEqual(MOST);
    }
  });

  it("never shows the same arrival twice running, and shows each, from both sides", () => {
    const seen = new Set<string>();
    let last: string | null = null;
    let x = 7;
    const R = () => (x = (x * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 200; i++) {
      const p = pickArrival(last, R);
      expect(p.name.replace(/-$/, "")).not.toBe(last?.replace(/-$/, ""));
      seen.add(p.name);
      last = p.name;
    }
    expect(seen.size).toBe(ARRIVALS.length * 2);
  });

  it("shows V1's Capital Ship, also for a Company that has no ship yet", () => {
    expect(flagshipOf("V1").name).toBe("Capital Ship");
    expect(flagshipOf("V2")).toBe(FLAGSHIPS.V2 ?? FLAGSHIPS.V1);
  });

  it("keeps the first versions of both in the gallery, for comparison only", () => {
    for (const id of ["logo-gate", "mission-intro"]) {
      const now = GALLERY_ITEMS.find((i) => i.id === id)!;
      expect(shotsOf(now).every((t) => t < now.seconds)).toBe(true);
      expect(GALLERY_ITEMS.find((i) => i.id === `${id}-first`)!.tag).toBe("Comparison only");
    }
  });
});
