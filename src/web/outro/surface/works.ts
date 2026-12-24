/**
 * What goes on round Surface Terraform's spires (designer 2026-12-24: from the ninth second they "just stand there
 * doing very little"; on the river "there is nothing to see. As the world is empty"): a first settlement that builds
 * itself along the new river (`WORKS`), two bridges that close over it, cargo lifters, crawlers. Industrial and
 * brutalist like the spires; no plants, no birds. Triangles in hull.ts's layout of 15 numbers a corner, meaning here:
 * place, normal, [along the wall, height], [when its building begins, its ground; or which way a part slides], colour,
 * [1 for light, a number of its own]. Ship units, y up.
 */

import { hash01 } from "../loss/timeline.js";
import { cross, sub, unit, type V3 } from "../../briefing/styles/intro2/math3.js";
import { heightAt, riverX, SPIRES_AT, WATER_LEVEL } from "./valley.js";

const DARK: V3 = [0.075, 0.080, 0.090];
const MID: V3 = [0.135, 0.140, 0.150];
const PALE: V3 = [0.25, 0.245, 0.24];
const RUST: V3 = [0.30, 0.125, 0.045];
const AMBER: V3 = [3.4, 1.55, 0.42];
const ION: V3 = [1.5, 2.2, 3.4];

class Shapes {
  out: number[] = [];
  /** Where the thing stands, how it is turned, and its two numbers (see the top). */
  at: V3 = [0, 0, 0];
  a = 0;
  own: [number, number] = [0, 0];
  seed = 0.5;
  private put(p: V3): V3 {
    const [c, s] = [Math.cos(this.a), Math.sin(this.a)];
    return [this.at[0] + p[0] * c - p[2] * s, this.at[1] + p[1], this.at[2] + p[0] * s + p[2] * c];
  }
  quad(q: [V3, V3, V3, V3], c: V3, lit = 0): void {
    const p = q.map((v) => this.put(v)) as [V3, V3, V3, V3];
    const n = unit(cross(sub(p[1], p[0]), sub(p[3], p[0])));
    const u = Math.hypot(...sub(p[1], p[0]));
    const v = Math.hypot(...sub(p[3], p[0]));
    const st = [[0, 0], [u, 0], [u, v], [0, v]] as const;
    for (const i of [0, 1, 2, 0, 2, 3]) this.out.push(...p[i]!, ...n, ...st[i]!, ...this.own, ...c, lit, this.seed);
  }
  /** A block; `dx`, `dz`: how much its top is drawn in on each side. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: V3, lit = 0, dx = 0, dz = 0): void {
    const P = (x: number, y: number, z: number): V3 => (y ? [x ? x1 - dx : x0 + dx, y1, z ? z1 - dz : z0 + dz] : [x ? x1 : x0, y0, z ? z1 : z0]);
    this.quad([P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)], c, lit);
    this.quad([P(1, 0, 0), P(0, 0, 0), P(0, 1, 0), P(1, 1, 0)], c, lit);
    this.quad([P(1, 0, 1), P(1, 0, 0), P(1, 1, 0), P(1, 1, 1)], c, lit);
    this.quad([P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)], c, lit);
    this.quad([P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), P(0, 1, 0)], c, lit);
    this.quad([P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)], c, lit);
  }
  drum(x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: V3, lit = 0, n = 10): void {
    const P = (i: number, r: number, y: number): V3 => [x + Math.cos((i / n) * Math.PI * 2) * r, y, z + Math.sin((i / n) * Math.PI * 2) * r];
    for (let i = 0; i < n; i++) {
      this.quad([P(i + 1, r0, y0), P(i, r0, y0), P(i, r1, y1), P(i + 1, r1, y1)], c, lit);
      if (!lit) this.quad([P(i + 1, r1, y1), P(i, r1, y1), [x, y1, z], [x + 0.01, y1, z]], c, 0);
    }
  }
}

export type WorkKind = "hall" | "tower" | "tanks" | "pad" | "crane" | "rig";
export interface Work {
  kind: WorkKind;
  x: number;
  z: number;
  /** Its ground, its way round, its size, and when it begins to rise (seconds of film). */
  y: number;
  a: number;
  k: number;
  at: number;
}
/** How fast a building rises, units a second. */
export const RISE = 11;

/** Where everything stands: round the spires first, then down both banks ahead of the camera, last the rigs at sea. */
export const WORKS: readonly Work[] = ((): Work[] => {
  const all: Work[] = [];
  const free = (x: number, z: number, r: number): boolean =>
    Math.abs(x - riverX(z)) > 9.5 + r && SPIRES_AT.every((s) => Math.hypot(x - s.p[0], z - s.p[2]) > 13 * s.k + r) && all.every((o) => Math.hypot(x - o.x, z - o.z) > r + 4.6 * o.k);
  // Nothing in the camera's way, nor so close that it hides the spires (its first steps, hd.ts WAY).
  const EYE = [[-6, 51], [-6, 45], [-4, 36], [1, 24], [4, 8], [7, -10]] as const;
  const clear = (x: number, z: number): boolean => EYE.every(([a, b]) => Math.hypot(x - a, z - b) > 21) && !(z > -34 && x < 6 && x > -26);
  const put = (kind: WorkKind, x: number, z: number, k: number, at: number, y = heightAt(x, z)): void => {
    if (kind !== "rig") {
      const h = [[4, 0], [-4, 0], [0, 4], [0, -4]].map(([a, b]) => heightAt(x + a! * k, z + b! * k));
      if (Math.max(...h, y) - Math.min(...h, y) > 3.2 || y > 9) return;
      y = Math.min(...h, y);
    }
    // Its long side along the water.
    all.push({ kind, x, z, y, a: Math.atan2(1, (riverX(z + 2) - riverX(z - 2)) / 4) + (hash01(all.length * 7) - 0.5) * 0.16, k, at });
  };
  const kinds: WorkKind[] = ["hall", "tower", "tanks", "hall", "pad", "tower", "crane", "hall"];
  let n = 0;
  for (let z = 14; z > -198; z -= 7.5)
    for (const side of [1, -1])
      for (const row of [0, 1]) {
        n++;
        const k = 0.8 + 0.5 * hash01(n * 11);
        const x = riverX(z) + side * (15.5 + row * 14 + 3 * hash01(n * 13));
        const at = z > -96 ? 7.0 + 0.9 * hash01(n * 17) + Math.abs(z + 72) * 0.012 + row * 0.3 : 10.5 + (-96 - z) * 0.021 + 0.5 * hash01(n * 17);
        if (hash01(n * 19) < (row ? 0.62 : 0.86) && free(x, z, 4.6 * k) && clear(x, z)) put(kinds[n % kinds.length]!, x, z, k, at);
      }
  for (const [x, z, k] of [[-52, -268, 1.5], [48, -300, 1.7], [-20, -372, 1.8], [104, -392, 2.1], [-128, -350, 1.8], [30, -470, 2.2]] as const) put("rig", x, z, k, 12.6 + (-268 - z) * 0.006, WATER_LEVEL);
  return all;
})();
/** The landing pads: where the lifters set their cargo down. */
export const PADS = WORKS.filter((w) => w.kind === "pad");

function work(s: Shapes, w: Work, i: number): void {
  s.at = [w.x, w.y, w.z];
  s.a = w.a;
  s.own = [w.at, w.y];
  const k = w.k;
  const r = (n: number) => hash01(i * 31 + n);
  s.seed = r(1);
  // Every one stands on a footing that hides the uneven ground.
  if (w.kind !== "rig") s.box(-4.4 * k, 4.4 * k, -3, 0.7, -2.9 * k, 2.9 * k, DARK, 0, 0.3, 0.3);
  if (w.kind === "hall") {
    s.box(-4 * k, 4 * k, 0.7, 3.6 * k, -2.3 * k, 2.3 * k, MID, 0, 0.5 * k, 0.6 * k);
    s.seed = r(2);
    s.box(-2.8 * k, 1.8 * k, 3.6 * k, 5.4 * k, -1.4 * k, 1.4 * k, PALE, 0, 0.3 * k, 0.3 * k);
    for (const e of [-1, 1]) {
      s.box(-3.4 * k, 3.4 * k, 1.9 * k, 2.12 * k, e * 2.02 * k - 0.06, e * 2.02 * k + 0.06, AMBER, 1);
      s.box(-2.3 * k, 1.3 * k, 4.4 * k, 4.62 * k, e * 1.30 * k - 0.05, e * 1.30 * k + 0.05, AMBER, 1);
    }
    s.box(2.4 * k, 3.1 * k, 3.4 * k, 6.6 * k, -0.4 * k, 0.4 * k, DARK);
  } else if (w.kind === "tower") {
    const h = (9 + 6 * r(3)) * k;
    s.box(-2 * k, 2 * k, 0.7, h * 0.55, -1.8 * k, 1.8 * k, MID, 0, 0.35 * k, 0.3 * k);
    s.seed = r(4);
    s.box(-1.6 * k, 1.1 * k, h * 0.55, h, -1.3 * k, 1.3 * k, DARK, 0, 0.3 * k, 0.2 * k);
    s.box(-1.9 * k, 1.5 * k, h * 0.55, h * 0.55 + 0.5, -1.7 * k, 1.7 * k, PALE);
    s.box(-1.75 * k, 1.35 * k, h * 0.55 + 0.5, h * 0.55 + 0.62, -1.56 * k, 1.56 * k, ION, 1);
    for (const e of [-1, 1]) s.box(-0.9 * k, 0.5 * k, h * 0.8, h * 0.8 + 0.22, e * 1.2 * k - 0.06, e * 1.2 * k + 0.06, AMBER, 1);
    s.box(-0.08, 0.08, h, h + 3.5 * k, -0.08, 0.08, DARK);
  } else if (w.kind === "tanks") {
    for (const [x, z, q] of [[-2.4, 0.8, 1.5], [0.9, -0.9, 1.7], [3, 1.3, 1.1]] as const) {
      s.seed = r(x + 9);
      s.drum(x * k, z * k, q * k, q * k, 0.7, (2.6 + q * 1.5) * k, q > 1.6 ? RUST : MID);
      s.drum(x * k, z * k, (q + 0.03) * k, (q + 0.03) * k, (1.9 + q) * k, (1.9 + q) * k + 0.14, AMBER, 1);
    }
    s.box(-3.6 * k, 3.8 * k, 1.6 * k, 1.95 * k, 2.2 * k, 2.5 * k, PALE);
  } else if (w.kind === "pad") {
    s.drum(0, 0, 4.3 * k, 4.1 * k, 0.6, 1.5, MID, 0, 6);
    s.drum(0, 0, 4.24 * k, 4.24 * k, 1.1, 1.24, ION, 1, 6);
    s.box(3.6 * k, 4.6 * k, 0.6, 5 * k, -0.5 * k, 0.5 * k, DARK, 0, 0.2 * k, 0.1 * k);
    s.box(3.5 * k, 3.62 * k, 3.6 * k, 4.4 * k, -0.4 * k, 0.4 * k, AMBER, 1);
  } else if (w.kind === "crane") {
    const h = 11 * k;
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) s.box(x * 1.1 * k - 0.16 * k, x * 1.1 * k + 0.16 * k, 0.5, h, z * 1.1 * k - 0.16 * k, z * 1.1 * k + 0.16 * k, RUST);
    for (let y = 2; y < h; y += 2.4 * k) s.box(-1.2 * k, 1.2 * k, y, y + 0.2, -1.2 * k, 1.2 * k, DARK);
    s.box(-4 * k, 8 * k, h, h + 0.8 * k, -0.5 * k, 0.5 * k, RUST);
    s.box(-4 * k, -2.4 * k, h - 1.2 * k, h + 1.4 * k, -0.9 * k, 0.9 * k, DARK);
    s.box(7.4 * k, 7.6 * k, h - 4.5 * k, h, -0.05, 0.05, DARK);
    s.box(6.7 * k, 8.3 * k, h - 6 * k, h - 4.5 * k, -0.8 * k, 0.8 * k, PALE);
    s.box(7.7 * k, 8 * k, h + 0.8 * k, h + 1.0 * k, -0.2, 0.2, AMBER, 1);
  } else {
    // A rig at sea: four legs, two decks, a derrick, lights.
    // It rides on two long floats.
    for (const z of [-1, 1]) {
      s.box(-5.6 * k, 5.6 * k, -1.4, 0.95 * k, z * 2.4 * k - 1.15 * k, z * 2.4 * k + 1.15 * k, RUST, 0, 0.7 * k, 0.25 * k);
      s.box(-5.0 * k, 5.0 * k, 0.55 * k, 0.68 * k, z * 2.4 * k - 1.06 * k, z * 2.4 * k + 1.06 * k, AMBER, 1);
    }
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) s.drum(x * 3.2 * k, z * 2.4 * k, 0.7 * k, 0.5 * k, 0, 5 * k, DARK, 0, 8);
    s.box(-4.6 * k, 4.6 * k, 4.4 * k, 5.6 * k, -3.4 * k, 3.4 * k, MID);
    s.box(-4.66 * k, 4.66 * k, 5.0 * k, 5.12 * k, -3.46 * k, 3.46 * k, AMBER, 1);
    s.seed = r(5);
    s.box(-3.6 * k, 0.4 * k, 5.6 * k, 8.4 * k, -2.4 * k, 2.2 * k, PALE, 0, 0.3 * k, 0.3 * k);
    s.box(1.4 * k, 3.4 * k, 5.6 * k, 15 * k, -1 * k, 1 * k, RUST, 0, 0.7 * k, 0.7 * k);
    s.box(2.2 * k, 2.6 * k, 15 * k, 15.3 * k, -0.2 * k, 0.2 * k, ION, 1);
  }
}
export function buildWorks(): Float32Array {
  const s = new Shapes();
  WORKS.forEach((w, i) => work(s, w, i));
  return new Float32Array(s.out);
}

/** The bridges over the river: where, and when their halves begin to run out and meet. */
export const BRIDGES = [
  { z: -92, at: 11.0, y: 8.2 },
  { z: -158, at: 12.4, y: 9.4 },
] as const;
/** How long a bridge's halves take to meet, s. */
export const BRIDGE_RUN = 1.35;
/** One bridge, across x: two piers on the banks and two halves that slide out and meet (own = the way each runs). */
export function buildBridge(): Float32Array {
  const s = new Shapes();
  for (const e of [-1, 1]) {
    s.own = [0, 0];
    s.seed = 0.3 + 0.2 * e;
    s.box(e * 17 - 2.2, e * 17 + 2.2, -14, 2.6, -2.6, 2.6, MID, 0, 0.4, 0.3);
    s.box(e * 17 - 1, e * 17 + 1, 2.6, 7, -1.8, 1.8, DARK, 0, 0.3, 0.3);
    s.box(e * 17 - 0.8, e * 17 + 0.8, 5.6, 5.8, -1.9, 1.9, AMBER, 1);
    // Slid back, a half lies over its own bank: 2.4 x 6.2 units (SPIRE_VS).
    s.own = [-e * 2.4, 0];
    s.seed = 0.7;
    const [a, b] = e > 0 ? [0.05, 15.2] : [-15.2, -0.05];
    s.box(a, b, 0, 1.0, -1.9, 1.9, PALE);
    for (const z of [-1.75, 1.75]) {
      s.box(a, b, 1.0, 1.7, z - 0.12, z + 0.12, DARK);
      s.box(a, b, 0.36, 0.5, z * 1.11 - 0.05, z * 1.11 + 0.05, ION, 1);
    }
    for (let i = 0; i < 5; i++) s.box(e * (1.8 + i * 2.8) - 0.2, e * (1.8 + i * 2.8) + 0.2, -1.1, 0, -1.6, 1.6, RUST, 0, 0, 0.3);
    s.box(e * 0.3 - 0.25, e * 0.3 + 0.25, -0.3, 1.9, -2.1, 2.1, DARK);
  }
  return new Float32Array(s.out);
}

/** A cargo lifter, bow at +x, about 7 long: a heavy frame between four turning drives. */
export const DRIVES: readonly V3[] = [[1.9, 0.1, 2.0], [1.9, 0.1, -2.0], [-2.1, 0.3, 2.2], [-2.1, 0.3, -2.2]];
export function buildLifter(): Float32Array {
  const s = new Shapes();
  s.box(-3.1, 2.4, -0.35, 0.75, -0.8, 0.8, MID, 0, 0.3, 0.2);
  s.seed = 0.2;
  s.box(2.1, 3.6, -0.45, 0.6, -0.66, 0.66, PALE, 0, 0.45, 0.22);
  s.box(2.9, 3.42, 0.12, 0.36, -0.68, 0.68, ION, 1);
  s.seed = 0.8;
  s.box(-2.9, 0.6, 0.75, 1.25, -0.5, 0.5, DARK, 0, 0.4, 0.15);
  s.box(-3.7, -2.9, -0.1, 0.6, -0.5, 0.5, DARK);
  s.box(-3.76, -3.68, 0, 0.5, -0.42, 0.42, ION, 1);
  for (const d of DRIVES) {
    const e = Math.sign(d[2]);
    s.box(d[0] - 0.3, d[0] + 0.3, d[1], d[1] + 0.32, Math.min(0.6 * e, d[2]), Math.max(0.6 * e, d[2]), DARK);
    s.drum(d[0], d[2], 0.52, 0.66, d[1] - 0.62, d[1] + 0.7, RUST, 0, 8);
    s.drum(d[0], d[2], 0.42, 0.42, d[1] - 0.66, d[1] - 0.6, ION, 1, 8);
  }
  for (const e of [-1, 1]) s.box(-1.9, 1.5, 0.28, 0.36, e * 0.8 - 0.05, e * 0.8 + 0.05, AMBER, 1);
  return new Float32Array(s.out);
}
/** Its load: a container that hangs under it. */
export function buildCargo(): Float32Array {
  const s = new Shapes();
  s.box(-1.9, 1.4, -2.0, -0.45, -0.95, 0.95, RUST);
  s.box(-1.94, 1.44, -1.32, -1.2, -0.99, 0.99, AMBER, 1);
  return new Float32Array(s.out);
}
/** A crawler: a long six-tracked hauler, bow at +x. */
export function buildCrawler(): Float32Array {
  const s = new Shapes();
  s.box(-2.6, 1.3, 0.7, 2.1, -1, 1, RUST, 0, 0.15, 0.15);
  s.box(1.4, 2.7, 0.6, 2.0, -0.9, 0.9, PALE, 0, 0.3, 0.15);
  s.box(2.5, 2.74, 1.2, 1.5, -0.8, 0.8, [5, 4.4, 3.4], 1);
  for (const e of [-1, 1]) for (const x of [-1.8, 0, 1.8]) s.box(x - 0.75, x + 0.75, 0, 0.75, e * 1.05 - 0.3, e * 1.05 + 0.3, DARK, 0, 0.15, 0);
  s.box(-2.72, -2.6, 1.2, 1.4, -0.8, 0.8, [2.6, 0.3, 0.1], 1);
  return new Float32Array(s.out);
}
