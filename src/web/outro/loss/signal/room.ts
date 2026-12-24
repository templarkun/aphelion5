/**
 * Signal Lost's set in the high-detail film, as triangles in hull.ts's layout of 15 numbers a corner: the
 * Flagship's dark bridge with its tactical table (`buildBridge`), and the sectors of the display (`buildCells`).
 * A plain bridge of no Company's. Units: one sector's corner radius is 1; y up, the great window at -z.
 */

import { displaySectors, fallTimes, hash01, SIGNAL } from "../timeline.js";
import { cross, sub, unit, type V3 } from "../../../briefing/styles/intro2/math3.js";

const SQ3 = Math.sqrt(3);
/** Pointy-top, as the Field (Core Rules 3.8: r+1 right, q+1 up-right). */
export const CENTRES = displaySectors(SIGNAL.RINGS).map((s) => [SQ3 * (s.r + s.q / 2), -1.5 * s.q] as const);
export const FALLS = fallTimes(SIGNAL.RINGS);
/** The table's top, the floor; the display floats a little over the table. */
export const TABLE = -1.0;
export const FLOOR = -6.2;
/** The great window: how far off, and its half width and heights. */
export const PANE = { z: -27, w: 27, y0: -1.5, y1: 17 } as const;

/** The land the display shows: one height for every place, 0..1. */
export function reliefAt(x: number, z: number): number {
  const v = (i: number, j: number): number => hash01(i * 157 + j * 7919 + 11);
  const n = (a: number, b: number): number => {
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const [u, w] = [a - i, b - j].map((q) => q * q * (3 - 2 * q)) as [number, number];
    return (v(i, j) * (1 - u) + v(i + 1, j) * u) * (1 - w) + (v(i, j + 1) * (1 - u) + v(i + 1, j + 1) * u) * w;
  };
  const r = (a: number): number => 1 - Math.abs(2 * a - 1);
  const h = 0.5 * r(n(x * 0.31 + 9, z * 0.31 + 4)) + 0.28 * r(n(x * 0.74 + 2, z * 0.74 + 31)) + 0.22 * n(x * 1.9, z * 1.9 + 7);
  return Math.pow(h, 1.7);
}

/** Every sector as its own piece of land: [place], [height, wall foot 0 / top 1, wall?], [across the hexagon], [falls at, number], .. */
export function buildCells(): Float32Array {
  const out: number[] = [];
  const N = 7;
  const R = 0.95;
  CENTRES.forEach(([cx, cz], i) => {
    const put = (x: number, z: number, top: number, wall: number) => {
      out.push(cx + x, 0, cz + z, reliefAt(cx + x, cz + z), top, wall, x, z, FALLS[i]!, i, 0, 0, 0, cx, cz);
    };
    for (let k = 0; k < 6; k++) {
      const c = (j: number): [number, number] => {
        const a = Math.PI / 6 + (j * Math.PI) / 3;
        return [Math.cos(a) * R, Math.sin(a) * R];
      };
      const [a, b] = [c(k), c(k + 1)];
      const at = (u: number, v: number): [number, number] => [(a[0] * u + b[0] * v) / N, (a[1] * u + b[1] * v) / N];
      for (let u = 0; u < N; u++)
        for (let v = 0; u + v < N; v++) {
          for (const p of [at(u, v), at(u + 1, v), at(u, v + 1)]) put(p[0], p[1], 1, 0);
          if (u + v < N - 1) for (const p of [at(u + 1, v), at(u + 1, v + 1), at(u, v + 1)]) put(p[0], p[1], 1, 0);
        }
      for (let u = 0; u < N; u++) {
        const [p, q] = [at(N - u, u), at(N - u - 1, u + 1)];
        for (const [e, top] of [[p, 0], [q, 0], [q, 1], [p, 0], [q, 1], [p, 1]] as const) put(e[0], e[1], top, 1);
      }
    }
  });
  return new Float32Array(out);
}

/** kk: [what it is: 0 metal, 1 a strip of the ship's light, 2 a console's screen, 3 the table's emitter], [a number of its own]. */
export function buildBridge(): Float32Array {
  const out: number[] = [];
  let what = 0;
  let id = 0.5;
  let c: V3 = [0.10, 0.105, 0.115];
  const quad = (p: [V3, V3, V3, V3], u = 1, v = 1): void => {
    const n = unit(cross(sub(p[1], p[0]), sub(p[3], p[0])));
    const st = [[0, 0], [u, 0], [u, v], [0, v]] as const;
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(...p[i]!, ...n, ...st[i]!, 0, 0, ...c, what, id);
  };
  const size = (p: V3, q: V3): number => Math.hypot(...sub(p, q));
  /** A block from its foot's four corners and its top's. */
  const block = (a: [V3, V3, V3, V3], b: [V3, V3, V3, V3]): void => {
    const h = size(a[0], b[0]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad([a[i]!, a[j]!, b[j]!, b[i]!], size(a[i]!, a[j]!), h);
    }
    quad([b[0], b[1], b[2], b[3]], size(b[0], b[1]), size(b[1], b[2]));
    quad([a[3], a[2], a[1], a[0]], size(a[0], a[1]), size(a[1], a[2]));
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void =>
    block([[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]);
  /** A drum of six or more sides. */
  const drum = (n: number, y0: number, y1: number, r0: number, r1: number): void => {
    const at = (i: number, r: number, y: number): V3 => {
      const a = Math.PI / 6 + (i / n) * Math.PI * 2;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    };
    for (let i = 0; i < n; i++) quad([at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1)], r0, Math.max(0.3, Math.hypot(y1 - y0, r1 - r0)));
  };
  // The floor in great plates, and two steps down to the table.
  c = [0.050, 0.053, 0.060];
  quad([[-44, FLOOR, 30], [44, FLOOR, 30], [44, FLOOR, -28], [-44, FLOOR, -28]], 88, 58);
  c = [0.075, 0.078, 0.088];
  drum(6, FLOOR, FLOOR + 0.5, 13.6, 13.2);
  drum(6, FLOOR + 0.5, FLOOR + 0.5, 13.2, 0.01);
  what = 1;
  drum(6, FLOOR + 0.16, FLOOR + 0.28, 13.56, 13.5);
  what = 0;
  // The table: foot, waist, a wide rim with a lit groove, the dark glass with the emitters under it.
  c = [0.12, 0.125, 0.135];
  drum(6, FLOOR + 0.5, -3.4, 6.4, 5.2);
  drum(6, -3.4, -2.1, 5.2, 9.9);
  drum(6, -2.1, TABLE + 0.12, 10.3, 10.5);
  drum(6, TABLE + 0.12, TABLE + 0.12, 10.5, 9.6);
  drum(6, TABLE + 0.12, TABLE, 9.6, 9.5);
  what = 1;
  drum(6, -1.72, -1.58, 10.42, 10.44);
  what = 3;
  drum(6, TABLE, TABLE, 9.5, 0.01);
  what = 0;
  // The great window: sill, lintel, slanted struts.
  const { z, w, y0, y1 } = PANE;
  c = [0.085, 0.088, 0.098];
  box(-46, 46, FLOOR - 1, y0, z - 1, z + 1.6);
  box(-46, 46, y1, y1 + 12, z - 1, z + 2);
  for (const s of [-1, 1]) block([[s * w, y0, z + 2], [s * 48, y0, z + 2], [s * 48, y0, z - 1], [s * w, y0, z - 1]].map((p) => p as V3) as [V3, V3, V3, V3], [[s * (w - 6), y1, z + 2], [s * 48, y1, z + 2], [s * 48, y1, z - 1], [s * (w - 6), y1, z - 1]]);
  for (const x of [-16.5, -5.6, 5.6, 16.5]) {
    const t = x * 0.80;
    block([[x - 0.42, y0, z + 1], [x + 0.42, y0, z + 1], [x + 0.42, y0, z - 0.5], [x - 0.42, y0, z - 0.5]], [[t - 0.42, y1, z + 1], [t + 0.42, y1, z + 1], [t + 0.42, y1, z - 0.5], [t - 0.42, y1, z - 0.5]]);
  }
  box(-w, w, 11.6, 12.1, z - 0.4, z + 0.7);
  // The side walls with ribs, the ceiling's beams.
  c = [0.066, 0.069, 0.078];
  for (const s of [-1, 1]) {
    quad(s < 0 ? [[-34, FLOOR, 30], [-34, FLOOR, -28], [-28, 22, -28], [-28, 22, 30]] : [[34, FLOOR, -28], [34, FLOOR, 30], [28, 22, 30], [28, 22, -28]], 58, 28);
    for (let k = 0; k < 6; k++) {
      const q = -24 + k * 8.5;
      c = [0.095, 0.098, 0.108];
      block([[s * 34, FLOOR, q + 0.8], [s * 31.6, FLOOR, q + 0.8], [s * 31.6, FLOOR, q - 0.8], [s * 34, FLOOR, q - 0.8]], [[s * 28, 22, q + 0.8], [s * 25, 22, q + 0.8], [s * 25, 22, q - 0.8], [s * 28, 22, q - 0.8]]);
      what = 1;
      id = hash01(k * 3 + s);
      quad([[s * 31.5, -3, q + 0.12 * s], [s * 31.5, -3, q - 0.12 * s], [s * 29.4, 6, q - 0.12 * s], [s * 29.4, 6, q + 0.12 * s]], 1, 9);
      what = 0;
    }
  }
  c = [0.05, 0.052, 0.06];
  quad([[-46, 21, -30], [46, 21, -30], [46, 21, 34], [-46, 21, 34]], 92, 64);
  c = [0.07, 0.073, 0.082];
  for (let k = 0; k < 5; k++) box(-30, 30, 19.4, 21, -22 + k * 9, -20.4 + k * 9);
  // Consoles in two curved rows on both sides, each with its screens: they go out one by one.
  let n = 0;
  for (const s of [-1, 1])
    for (let k = 0; k < 6; k++) {
      const row = k < 3 ? 0 : 1;
      const a = (0.42 + (k % 3) * 0.30) * (row ? 0.92 : 1);
      const r = row ? 23.5 : 17.6;
      const [x, zz] = [s * Math.sin(a) * r, -Math.cos(a) * r * 0.92];
      const [ex, ez] = [Math.cos(a), s * Math.sin(a)];
      // `o` out from the table, `e` along the desk.
      const P = (e: number, y: number, o: number): V3 => [x + ex * e + s * Math.sin(a) * o, FLOOR + y, zz + ez * e - Math.cos(a) * o];
      const lift = row * 0.9;
      c = [0.11, 0.115, 0.125];
      block([P(-2.4, 0, 0.9), P(2.4, 0, 0.9), P(2.4, 0, -0.9), P(-2.4, 0, -0.9)], [P(-2.5, 2.2 + lift, 1.5), P(2.5, 2.2 + lift, 1.5), P(2.5, 2.7 + lift, -0.9), P(-2.5, 2.7 + lift, -0.9)]);
      what = 2;
      for (const e of [-1.62, 0, 1.62]) {
        id = n++ + 0.5;
        quad([P(e - 0.74, 2.62 + lift, -1.0), P(e + 0.74, 2.62 + lift, -1.0), P(e + 0.78, 4.0 + lift, -1.35), P(e - 0.78, 4.0 + lift, -1.35)], 1.5, 1.4);
      }
      what = 0;
      id = hash01(n);
      // An empty seat before each desk.
      c = [0.05, 0.05, 0.056];
      block([P(-0.62, 1.2, 3.6), P(0.62, 1.2, 3.6), P(0.62, 1.2, 2.4), P(-0.62, 1.2, 2.4)], [P(-0.62, 1.5, 3.6), P(0.62, 1.5, 3.6), P(0.62, 1.5, 2.4), P(-0.62, 1.5, 2.4)]);
      block([P(-0.6, 1.5, 3.7), P(0.6, 1.5, 3.7), P(0.6, 1.5, 3.4), P(-0.6, 1.5, 3.4)], [P(-0.45, 3.6, 4.1), P(0.45, 3.6, 4.1), P(0.45, 3.6, 3.9), P(-0.45, 3.6, 3.9)]);
      block([P(-0.15, 0, 3.1), P(0.15, 0, 3.1), P(0.15, 0, 2.8), P(-0.15, 0, 2.8)], [P(-0.15, 1.2, 3.1), P(0.15, 1.2, 3.1), P(0.15, 1.2, 2.8), P(-0.15, 1.2, 2.8)]);
    }
  return new Float32Array(out);
}
