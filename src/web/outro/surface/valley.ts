/**
 * Surface Terraform's valley in the high-detail film, as a height for every place (ship units; the camera looks
 * along -z): a canyon between stepped mesas, a river bed winding down it, a mouth, and beyond it a basin that
 * will be a sea, with buttes standing in it and ranges behind. Pure numbers, so the tests can check them.
 */

import type { V3 } from "../../briefing/styles/intro2/math3.js";

const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
const soft = (a: number, b: number, x: number): number => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};

/* Value noise on a 256 x 256 table. */
const TABLE = ((): Float32Array => {
  const t = new Float32Array(65536);
  let s = 1234567;
  for (let i = 0; i < t.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    t[i] = s / 4294967296;
  }
  return t;
})();
function noise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const at = (i: number, k: number): number => TABLE[(((iz + k) & 255) << 8) | ((ix + i) & 255)]!;
  const a = at(0, 0) + (at(1, 0) - at(0, 0)) * u;
  const b = at(0, 1) + (at(1, 1) - at(0, 1)) * u;
  return a + (b - a) * v;
}
/** Soft noise with detail, 0..1; `ridge`: creases instead. */
function fbm(x: number, z: number, oct: number, ridge = false): number {
  let s = 0;
  let a = 0.5;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    const v = noise(x, z);
    s += a * (ridge ? 1 - Math.abs(2 * v - 1) : v);
    n += a;
    a *= 0.5;
    const y = x * 1.62 - z * 1.18 + 17.3;
    z = x * 1.18 + z * 1.62 + 5.9;
    x = y;
  }
  return s / n;
}

/** The three spires: where they stand and how high (the great one, the near one, the far one). */
export const SPIRES_AT: readonly { p: V3; k: number }[] = [
  { p: [17, 0.6, -72], k: 1 },
  { p: [39, 0.6, -40], k: 0.78 },
  { p: [-35, 0.6, -122], k: 0.9 },
];
/** The other pylons, out in the basin. */
export const FAR_AT_SEA: readonly V3[] = [
  [-150, 0, -520], [170, 0, -600], [35, 0, -760], [-330, 0, -720], [330, 0, -470], [-60, 0, -1010], [250, 0, -980], [-460, 0, -480], [480, 0, -800], [-260, 0, -1150],
];
/** The level the water comes to. */
export const WATER_LEVEL = -1.3;
/** Where the canyon ends. */
const MOUTH = -205;

/** The middle of the river bed. */
export const riverX = (z: number): number => 13 * Math.sin(z * 0.021 + 0.6) + 6 * Math.sin(z * 0.047);

/** Steps, as hard layers of rock leave them. */
const steps = (u: number, n: number): number => {
  const x = u * n;
  const i = Math.floor(x);
  return (i + soft(0.55, 1, x - i)) / n;
};

export function heightAt(x: number, z: number): number {
  const rx = riverX(z);
  const d = Math.abs(x - rx);
  const axis = 9 * Math.sin(z * 0.012);
  const off = Math.abs(x - axis);
  const wob = (fbm(x * 0.021 + 3, z * 0.021, 5) - 0.5) * 46 + (fbm(x * 0.075, z * 0.075 + 9, 3) - 0.5) * 9;
  // The canyon's walls, higher in places, cut by gullies.
  const canyon = soft(MOUTH - 26, MOUTH + 22, z + wob * 0.55);
  const high = 30 + 34 * fbm(x * 0.0085 + 40, z * 0.0085, 3);
  const rise = clamp((off + wob - 60) / 34);
  const gully = fbm(x * 0.05 + 7, z * 0.05, 4, true);
  const wall = (0.72 * steps(rise, 4) + 0.28 * rise) * high * (1 - 0.20 * gully * soft(0.05, 0.6, rise)) * canyon;
  const roll = (fbm(x * 0.045, z * 0.045 + 31, 4) - 0.45) * 3.4 + (fbm(x * 0.19, z * 0.19, 3) - 0.5) * 1.1 + (Math.abs(x) < 82 && z > -262 ? (fbm(x * 0.62 + 3, z * 0.62, 3, true) - 0.6) * 0.75 : 0);
  let h = 0.9 + roll + 0.028 * Math.max(0, off - 18) * canyon + wall;
  // The basin beyond the mouth, lower than the water will stand; buttes in it; its far shore and the ranges.
  const out = 1 - canyon;
  if (out > 0) {
    const r = Math.hypot(x, z - MOUTH);
    const shore = soft(1050, 1500, r + 300 * (fbm(x * 0.0021, z * 0.0021 + 70, 4) - 0.5));
    const isle = soft(0.63, 0.74, fbm(x * 0.0072 + 11, z * 0.0072 + 23, 4)) * soft(60, 190, r);
    const side = soft(180, 330, Math.abs(x) + 120 * (fbm(x * 0.006 + 90, z * 0.006, 3) - 0.5)) * soft(MOUTH - 330, MOUTH - 40, z);
    const range = fbm(x * 0.0019 + 5, z * 0.0019, 6, true);
    const b = -7.5 + 3.4 * (fbm(x * 0.013, z * 0.013, 4) - 0.4) + isle * (18 + 42 * fbm(x * 0.021, z * 0.021, 3)) * (0.7 + 0.3 * steps(isle, 3)) + side * (26 + 46 * fbm(x * 0.012 + 50, z * 0.012, 4)) + shore * (14 + 250 * Math.pow(range, 2.6));
    h = h * canyon + b * out;
  }
  // The river bed, wider towards the mouth; level ground round each spire.
  const wide = 4.4 + 2.6 * soft(-90, -200, z) + 2.4 * (fbm(z * 0.03, 4, 2) - 0.5);
  const bed = -3.6 + 0.5 * roll * 0.4;
  const bank = soft(wide, wide + 6.5 + 3 * (fbm(x * 0.08, z * 0.08, 2) - 0.5), d);
  if (z > -330) h = Math.min(h, bed + (h - bed) * Math.max(bank, soft(-250, -330, z)));
  for (const s of SPIRES_AT) {
    const e = Math.hypot(x - s.p[0], z - s.p[2]);
    if (e < 24) h = s.p[1] + (h - s.p[1]) * soft(11 * s.k, 22, e);
  }
  return h;
}

/** The ground as a grid, finer near where the camera flies: places, normals, light. */
export interface Ground {
  cols: number;
  rows: number;
  /** 8 numbers a point: place, normal, how much of the sun reaches it (0..1), how open it lies (0..1). */
  points: Float32Array;
  index: Uint32Array;
}
/** Made a piece at a time: call `step` until it says true. */
export function layGround(sun: V3): { ground: Ground; step(): boolean } {
  const xs: number[] = [];
  for (let i = -84; i <= 84; i++) xs.push(i * 0.95);
  for (let i = 1, x = 79.8; i <= 62; i++) {
    x += 1.2 * Math.pow(1.078, i);
    xs.push(x);
    xs.unshift(-x);
  }
  const zs: number[] = [];
  for (let z = 84; z > -262; z -= 0.98) zs.push(z);
  for (let i = 1, z = zs[zs.length - 1]!; i <= 96; i++) {
    z -= 1.2 * Math.pow(1.045, i);
    zs.push(z);
  }
  const [cols, rows] = [xs.length, zs.length];
  const points = new Float32Array(cols * rows * 8);
  const H = new Float32Array(cols * rows);
  const index = new Uint32Array((cols - 1) * (rows - 1) * 6);
  let row = 0;
  let stage = 0;
  const step = (): boolean => {
    const to = Math.min(rows, row + 26);
    if (stage === 0) {
      for (; row < to; row++) for (let i = 0; i < cols; i++) H[row * cols + i] = heightAt(xs[i]!, zs[row]!);
    } else {
      for (; row < to; row++)
        for (let i = 0; i < cols; i++) {
          const at = row * cols + i;
          const [x, z, h] = [xs[i]!, zs[row]!, H[at]!];
          const [i0, i1] = [Math.max(0, i - 1), Math.min(cols - 1, i + 1)];
          const [j0, j1] = [Math.max(0, row - 1), Math.min(rows - 1, row + 1)];
          const dx = (H[row * cols + i1]! - H[row * cols + i0]!) / (xs[i1]! - xs[i0]!);
          const dz = (H[j1 * cols + i]! - H[j0 * cols + i]!) / (zs[j1]! - zs[j0]!);
          const l = Math.hypot(dx, 1, dz);
          // Towards the sun: does anything stand in the way? And a little to all sides: how open is it?
          let lit = 1;
          let open = 0;
          const near = Math.max(1.5, Math.min(12, (xs[i1]! - xs[i0]!) * 1.5));
          for (let k = 1, s = near; k <= 12; k++, s *= 1.42) lit = Math.min(lit, 0.5 + ((h + 0.4 + sun[1] * s - heightNear(x + sun[0] * s, z + sun[2] * s)) / s) * 7);
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) open += clamp((heightNear(x + a * near * 3, z + b * near * 3) - h) / (near * 3), 0, 1.2);
          points.set([x, h, z, -dx / l, 1 / l, -dz / l, clamp(lit), 1 - 0.72 * Math.min(1, open / 2)], at * 8);
          if (row < rows - 1 && i < cols - 1) index.set([at, at + 1, at + cols, at + 1, at + cols + 1, at + cols], (row * (cols - 1) + i) * 6);
        }
    }
    if (row < rows) return false;
    row = 0;
    return ++stage > 1;
  };
  /** The height from the grid already made. */
  const heightNear = (x: number, z: number): number => {
    const find = (v: number[], y: number, down: boolean): [number, number] => {
      let [a, b] = [0, v.length - 1];
      while (b - a > 1) {
        const m = (a + b) >> 1;
        if (down ? v[m]! >= y : v[m]! <= y) a = m;
        else b = m;
      }
      return [a, clamp((y - v[a]!) / (v[b]! - v[a]!))];
    };
    const [i, u] = find(xs, x, false);
    const [j, v] = find(zs, z, true);
    const p = (c: number, r: number): number => H[r * cols + c]!;
    return (p(i, j) * (1 - u) + p(i + 1, j) * u) * (1 - v) + (p(i, j + 1) * (1 - u) + p(i + 1, j + 1) * u) * v;
  };
  return { ground: { cols, rows, points, index }, step };
}
