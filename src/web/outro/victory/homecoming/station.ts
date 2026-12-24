/**
 * Homecoming, the high-detail film: the home station as triangles (hull.ts's Mesh), its axis along x, the
 * berth towards -x. Built at half size (drawn twice as large), so its plating reads as a big thing's.
 * Two pieces: the wheel (it turns) and the hub with its spindle, docking collar and masts. Looks only.
 */

import { MAT, Mesh } from "../../../briefing/styles/intro2/hd/hull.js";
import { add, cross, dot, mul, rng, sub, TAU, unit, type V3 } from "../../../briefing/styles/intro2/math3.js";

/** The wheel's radius (its middle line) and how many lengths it is made of, in the station's own size. */
export const WHEEL = 15;
const FACETS = 72;
const STEEL: V3 = [0.19, 0.205, 0.24];
const PALE: V3 = [0.4, 0.41, 0.43];
const DARK: V3 = [0.06, 0.065, 0.08];

const mean = (q: V3[]): V3 => mul(q.reduce((a, b) => add(a, b), [0, 0, 0] as V3), 1 / q.length);
/** A flat side facing away from `from`. */
function side(M: Mesh, q: V3[], from: V3, c: V3, mat: number, cut?: number): V3 {
  let n = unit(cross(sub(q[1]!, q[0]!), sub(q[3]!, q[0]!)));
  if (dot(n, sub(mean(q), from)) < 0) n = mul(n, -1);
  M.quad(q, n, c, mat, cut);
  return n;
}

export function buildStation(livery: V3): { wheel: Float32Array; hub: Float32Array } {
  const R = rng(5150);
  const pt = (x: number, r: number, a: number): V3 => [x, Math.cos(a) * r, Math.sin(a) * r];
  /** Boxes, and lit windows in rows, over a side a b c d (a-b along). */
  const dress = (M: Mesh, q: V3[], n: V3, boxes: number, rows: number, warm = 0.7) => {
    const T = unit(sub(q[1]!, q[0]!));
    const B = cross(n, T);
    const at = (s: number, t: number): V3 => add(add(mul(q[0]!, (1 - s) * (1 - t)), mul(q[1]!, s * (1 - t))), add(mul(q[2]!, s * t), mul(q[3]!, (1 - s) * t)));
    const L = Math.hypot(...sub(q[1]!, q[0]!));
    for (let i = 0; i < boxes; i++) {
      M.seed = R();
      const g = 0.6 + R() * 0.7;
      const long = R() < 0.3;
      M.stand(at(0.12 + R() * 0.76, 0.14 + R() * 0.72), T, B, n, long ? 0.18 + R() * 0.12 : 0.03 + R() * 0.07, long ? 0.012 : 0.02 + R() * 0.05, 0.02 + R() * 0.06, mul(R() < 0.12 ? PALE : STEEL, g), MAT.bare, 0.1);
    }
    for (let r = 0; r < rows; r++) {
      const v = (r + 1) / (rows + 1);
      const N = Math.floor(L / 0.13);
      for (let i = 0; i < N; i++) {
        const k = R();
        if (k < 0.3) continue;
        const o = add(at((i + 0.5) / N, v), mul(n, 0.006));
        const lit = 0.7 + 3.4 * R() * R();
        const c: V3 = R() < warm ? [1 * lit, 0.66 * lit, 0.34 * lit] : [0.55 * lit, 0.8 * lit, 1 * lit];
        const P = (a: number, b: number): V3 => add(o, add(mul(T, a * 0.046), mul(B, b * 0.034)));
        M.quad([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], n, c, MAT.light, 9);
      }
    }
  };

  /* ---- The wheel: a thick eight-sided tyre, a band of the Company's paint, ribs, six spokes. ---- */
  const W = new Mesh();
  const prof: [number, number][] = [[-1.0, 14.2], [-1.35, 14.6], [-1.35, 15.4], [-0.95, 15.9], [0.95, 15.9], [1.35, 15.4], [1.35, 14.6], [1.0, 14.2]];
  for (let j = 0; j < FACETS; j++) {
    const [a0, a1] = [(j / FACETS) * TAU, ((j + 1) / FACETS) * TAU];
    const mid = pt(0, WHEEL, (a0 + a1) / 2);
    prof.forEach((p, i) => {
      const e = prof[(i + 1) % prof.length]!;
      W.seed = R();
      const q = [pt(p[0], p[1], a0), pt(p[0], p[1], a1), pt(e[0], e[1], a1), pt(e[0], e[1], a0)];
      const paint = i === 3 && j % 6 < 2;
      const n = side(W, q, mid, paint ? livery : mul(STEEL, 0.75 + R() * 0.5), MAT.hull, 0.7);
      if (i === 1 || i === 5) dress(W, q, n, 3, 3);
      else if (i === 7) dress(W, q, n, 2, 2, 0.9);
      else dress(W, q, n, 4, 0);
    });
    // A rib every third length, standing proud of the tyre.
    if (j % 3 === 0) {
      const grow = (p: [number, number]): [number, number] => [p[0] * 1.1, WHEEL + (p[1] - WHEEL) * 1.14];
      const [b0, b1] = [a0 - 0.008, a0 + 0.008];
      prof.forEach((p0, i) => {
        const [p, e] = [grow(p0), grow(prof[(i + 1) % prof.length]!)];
        side(W, [pt(p[0], p[1], b0), pt(p[0], p[1], b1), pt(e[0], e[1], b1), pt(e[0], e[1], b0)], mid, PALE, MAT.bare, 9);
        for (const b of [b0, b1]) side(W, [pt(p[0], p[1], b), pt(e[0], e[1], b), pt(0, WHEEL, b), pt(0, WHEEL, b)], pt(0, WHEEL, a0), STEEL, MAT.bare, 9);
      });
    }
  }
  for (let s = 0; s < 6; s++) {
    const a = ((s + 0.5) / 6) * TAU;
    const o: V3 = [0, Math.cos(a), Math.sin(a)];
    const t: V3 = [0, -Math.sin(a), Math.cos(a)];
    const P = (r: number, x: number, w: number): V3 => add([x, 0, 0], add(mul(o, r), mul(t, w)));
    for (const [r0, r1, h] of [[3, 14.3, 0.34], [6.4, 7.6, 0.62], [11.6, 12.4, 0.5]] as const)
      for (const [x0, w0, x1, w1] of [[-h, -h, h, -h], [h, -h, h, h], [h, h, -h, h], [-h, h, -h, -h]] as const) {
        W.seed = R();
        const q = [P(r0, x0, w0), P(r1, x0, w0), P(r1, x1, w1), P(r0, x1, w1)];
        const n = side(W, q, P((r0 + r1) / 2, 0, 0), h < 0.4 ? STEEL : PALE, MAT.hull, 0.8);
        dress(W, q, n, h < 0.4 ? 14 : 2, h < 0.4 ? 1 : 0);
      }
    // Stays from the spoke to the hub's ends.
    for (const x of [-4.4, 4.4]) W.rod([x, o[1] * 2.6, o[2] * 2.6], P(12, 0, 0), 0.07, STEEL);
  }

  /* ---- An inner wheel of quarters: thin, full of windows. ---- */
  const inner: [number, number][] = [[-0.55, 9.1], [-0.8, 9.4], [-0.8, 9.9], [-0.5, 10.2], [0.5, 10.2], [0.8, 9.9], [0.8, 9.4], [0.55, 9.1]];
  for (let j = 0; j < 48; j++) {
    const [a0, a1] = [(j / 48) * TAU, ((j + 1) / 48) * TAU];
    inner.forEach((p, i) => {
      const e = inner[(i + 1) % inner.length]!;
      W.seed = R();
      const q = [pt(p[0], p[1], a0), pt(p[0], p[1], a1), pt(e[0], e[1], a1), pt(e[0], e[1], a0)];
      const n = side(W, q, pt(0, 9.65, (a0 + a1) / 2), i === 3 && j % 8 === 0 ? livery : mul(PALE, 0.55 + R() * 0.3), MAT.hull, 0.8);
      dress(W, q, n, 1, i === 1 || i === 5 || i === 7 ? 2 : 0, 0.8);
    });
  }

  /* ---- The hub: a stack of drums with blocks and yards round them, the long spindle, the collar that takes the ship's bow. ---- */
  const H = new Mesh();
  const ring = (x: number, r: number, c: V3 = STEEL, mat: number = MAT.hull) => ({ x, r, c, mat });
  const glow: V3 = [2.6, 1.5, 0.6];
  H.seed = 0.4;
  const drums = [
    ring(9.6, 0), ring(9.6, 0.5, PALE), ring(7.6, 0.6), ring(7.5, 1.7, PALE), ring(6.7, 1.7), ring(6.6, 1.1, DARK), ring(6.0, 1.1, DARK), ring(5.9, 2.9), ring(4.4, 2.9), ring(4.3, 2.1, DARK), ring(3.7, 2.1, DARK), ring(3.6, 3.5), ring(2.9, 3.7, PALE), ring(1.3, 3.7),
    ring(1.2, 3.1, glow, MAT.light), ring(1.0, 3.1, glow, MAT.light), ring(0.98, 3.3), ring(-0.98, 3.3), ring(-1.0, 3.1, glow, MAT.light), ring(-1.2, 3.1, glow, MAT.light), ring(-1.3, 3.7), ring(-2.9, 3.7, PALE), ring(-3.6, 3.5), ring(-3.7, 2.1, DARK), ring(-4.3, 2.1, DARK), ring(-4.4, 2.8), ring(-5.3, 2.8), ring(-5.4, 1.5, DARK), ring(-6.2, 1.5, DARK), ring(-6.3, 1.05),
    ring(-8.0, 1.0), ring(-8.1, 1.3, PALE), ring(-8.6, 1.3, PALE), ring(-8.7, 1.0), ring(-10.4, 1.0), ring(-10.5, 1.3, PALE), ring(-11.0, 1.3, PALE), ring(-11.1, 1.0), ring(-12.5, 1.0), ring(-12.7, 1.6), ring(-13.6, 1.85), ring(-14.5, 1.85), ring(-14.55, 1.92, livery), ring(-14.85, 1.92, livery), ring(-14.9, 1.85), ring(-15.4, 1.85), ring(-15.5, 1.7, PALE), ring(-15.55, 1.45, DARK, MAT.dark),
  ];
  H.lathe(0, 0, drums, 48);
  H.lathe(0, 0, [ring(-15.55, 1.45, DARK, MAT.dark), ring(-15.2, 1.4, glow, MAT.light), ring(-15.1, 1.4, STEEL, MAT.bare), ring(-13.4, 1.2, DARK, MAT.bare), ring(-13.4, 0.9, glow, MAT.light), ring(-13.4, 0.82, DARK, MAT.bare), ring(-13.4, 0, DARK, MAT.bare)], 48, true);
  // Windows and fittings round the drums.
  const round = (x0: number, x1: number, r: number, N: number, boxes: number, rows: number) => {
    for (let j = 0; j < N; j++) {
      const [a0, a1] = [(j / N) * TAU, ((j + 1) / N) * TAU];
      const am = (a0 + a1) / 2;
      dress(H, [pt(x0, r, a0), pt(x0, r, a1), pt(x1, r, a1), pt(x1, r, a0)], [0, Math.cos(am), Math.sin(am)], boxes, rows);
    }
  };
  round(1.4, 2.8, 3.71, 24, 2, 4);
  round(-2.8, -1.4, 3.71, 24, 2, 4);
  round(4.5, 5.8, 2.91, 24, 3, 3);
  round(-5.2, -4.5, 2.81, 24, 1, 2);
  round(-7.9, -6.4, 1.03, 12, 5, 1);
  round(-10.3, -8.8, 1.01, 12, 5, 1);
  round(-12.4, -11.2, 1.01, 12, 4, 1);
  round(-14.4, -13.7, 1.86, 24, 1, 2);
  // Blocks standing on the drums: yards, stores, control rooms.
  const block = (a: number, x: number, r: number, hx: number, hw: number, h: number, c: V3) => {
    const o: V3 = [0, Math.cos(a), Math.sin(a)];
    const t: V3 = [0, -Math.sin(a), Math.cos(a)];
    const P = (i: number, j: number, k: number): V3 => add([x + i * hx, 0, 0], add(mul(o, r + (k ? h : -0.15)), mul(t, j * hw)));
    const faces: V3[][] = [
      [P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)],
      [P(-1, -1, 0), P(1, -1, 0), P(1, -1, 1), P(-1, -1, 1)],
      [P(-1, 1, 0), P(1, 1, 0), P(1, 1, 1), P(-1, 1, 1)],
      [P(-1, -1, 0), P(-1, 1, 0), P(-1, 1, 1), P(-1, -1, 1)],
      [P(1, -1, 0), P(1, 1, 0), P(1, 1, 1), P(1, -1, 1)],
    ];
    faces.forEach((q, i) => {
      H.seed = R();
      const n = side(H, q, add([x, 0, 0], mul(o, r + h / 2)), c, MAT.hull, 0.8);
      dress(H, q, n, i ? 2 : 5, i ? Math.max(1, Math.round(h / 0.35)) : 0, 0.75);
    });
  };
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + 0.2;
    const big = k % 3 === 0;
    block(a, 0, 3.25, 0.85, big ? 0.95 : 0.5, big ? 1.5 : 0.8, big ? PALE : STEEL);
    block(a + 0.33, -4.85, 2.75, 0.36, 0.42, 0.4 + 0.5 * R(), STEEL);
    block(a + 0.1, 5.1, 2.85, 0.55, 0.36, 0.35 + 0.8 * R(), k % 4 ? STEEL : livery);
  }
  for (let k = 0; k < 6; k++) block((k / 6) * TAU + 0.5, -14.0, 1.8, 0.42, 0.3, 0.42, k % 2 ? PALE : STEEL);
  for (let k = 0; k < 4; k++) block((k / 4) * TAU + 0.8, -9.55, 0.95, 0.6, 0.3, 0.55, STEEL);
  // Masts, dishes and radiators.
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * TAU + 0.6;
    const o: V3 = [0, Math.cos(a), Math.sin(a)];
    const t: V3 = [0, -Math.sin(a), Math.cos(a)];
    H.rod(add([7.4, 0, 0], mul(o, 1.3)), add([9.6 + s * 0.7, 0, 0], mul(o, 2.6)), 0.06, PALE);
    for (const k of [0, 1, 2]) {
      const c = add([4.3 + 0 * k, 0, 0], mul(o, 3.9 + k * 1.55));
      const q = [add(c, add([-0.75, 0, 0], mul(o, -0.7))), add(c, add([0.75, 0, 0], mul(o, -0.7))), add(c, add([0.75, 0, 0], mul(o, 0.7))), add(c, add([-0.75, 0, 0], mul(o, 0.7)))];
      for (const g of [1, -1]) H.quad(q.map((p) => add(p, mul(t, g * 0.03))), mul(t, g), [0.05, 0.055, 0.075], MAT.dark, 0.7);
    }
    H.rod(add([4.3, 0, 0], mul(o, 3)), add([4.3, 0, 0], mul(o, 7.8)), 0.08, STEEL);
  }
  return { wheel: new Float32Array(W.out), hub: new Float32Array(H.out) };
}

/** One jaw of the berth's clamps: its foot at 0, reaching towards -x, its grip towards -y. About 1 long. */
export function buildJaw(): Float32Array {
  const M = new Mesh();
  M.seed = 0.7;
  M.stand([-0.45, 0, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0], 0.55, 0.16, 0.2, PALE, MAT.bare, 0.08);
  M.stand([-0.95, 0.02, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], 0.12, 0.2, 0.34, STEEL, MAT.bare, 0.2);
  M.stand([0.05, 0.02, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], 0.14, 0.12, 0.5, STEEL, MAT.bare, 0.1);
  for (const s of [1, -1]) M.quad([[-0.85, 0.04, 0.165 * s], [0.0, 0.04, 0.165 * s], [0.0, 0.1, 0.165 * s], [-0.85, 0.1, 0.165 * s]], [0, 0, s], [2.4, 1.3, 0.4], MAT.light, 9);
  return new Float32Array(M.out);
}

/** Where mission i's length of the wheel lies (its middle, as an angle on the wheel) and how far it reaches to each side. */
export const sectionAt = (i: number, n: number): number => ((i + 0.35) / n) * TAU + 0.4;
export const sectionHalf = (n: number): number => Math.min(0.27, (TAU / n) * 0.36);
/** Which mission's length an angle on the wheel belongs to, or -1. */
export function sectionOf(a: number, n: number): number {
  for (let i = 0; i < n; i++) if (Math.abs(Math.atan2(Math.sin(a - sectionAt(i, n)), Math.cos(a - sectionAt(i, n)))) < sectionHalf(n)) return i;
  return -1;
}
export interface Piece {
  /** Its middle on the wheel, and which way it comes from. */
  at: V3;
  from: V3;
  data: Float32Array;
}
/**
 * The wheel before the Campaign was won (designer 2026-12-24, Homecoming's option A: the missions build the
 * station): `rest` stands, and for each mission won one length of the tyre is still missing, in six pieces.
 */
export function splitWheel(wheel: Float32Array, n: number): { rest: Float32Array; sections: Piece[][] } {
  const rest: number[] = [];
  const parts: number[][][] = Array.from({ length: n }, () => Array.from({ length: 6 }, () => []));
  const half = sectionHalf(n);
  for (let i = 0; i < wheel.length; i += 45) {
    const m = [0, 1, 2].map((c) => (wheel[i + c]! + wheel[i + 15 + c]! + wheel[i + 30 + c]!) / 3) as V3;
    const a = Math.atan2(m[2], m[1]);
    const k = Math.hypot(m[1], m[2]) > 13.7 ? sectionOf(a, n) : -1;
    const into =
      k < 0
        ? rest
        : parts[k]![Math.min(2, Math.floor(((Math.atan2(Math.sin(a - sectionAt(k, n)), Math.cos(a - sectionAt(k, n))) + half) / (2 * half)) * 3)) * 2 + (m[0] < 0 ? 0 : 1)]!;
    for (let e = i; e < i + 45; e++) into.push(wheel[e]!);
  }
  return {
    rest: new Float32Array(rest),
    sections: parts.map((six, i) =>
      six.map((d, j) => {
        const a = sectionAt(i, n) + ((Math.floor(j / 2) - 1) * 2 * half) / 3;
        const o: V3 = [0, Math.cos(a), Math.sin(a)];
        const along: V3 = [0, -Math.sin(a), Math.cos(a)];
        const x = j % 2 ? 0.7 : -0.7;
        return { at: add([x, 0, 0], mul(o, WHEEL)), from: add([x * 6, 0, 0], add(mul(o, 3.4), mul(along, (Math.floor(j / 2) - 1) * 3.2))), data: new Float32Array(d) };
      }),
    ),
  };
}
/** What stands in the gaps from the start: an open frame of girders. */
export function buildFrame(n: number): Float32Array {
  const M = new Mesh();
  M.seed = 0.4;
  const P = (x: number, r: number, a: number): V3 => [x, Math.cos(a) * r, Math.sin(a) * r];
  const h = sectionHalf(n) + 0.05;
  for (let i = 0; i < n; i++) {
    const N = 9;
    for (let e = 0; e < N; e++) {
      const [a, b] = [sectionAt(i, n) - h + (2 * h * e) / N, sectionAt(i, n) - h + (2 * h * (e + 1)) / N];
      for (const [x, r] of [[-0.8, 14.7], [0.8, 14.7], [-0.8, 15.4], [0.8, 15.4]] as const) M.rod(P(x, r, a), P(x, r, b), 0.05, STEEL);
      M.rod(P(-0.8, 14.7, a), P(0.8, 14.7, a), 0.035, PALE);
      M.rod(P(-0.8, 15.4, a), P(0.8, 15.4, a), 0.035, PALE);
      M.rod(P(-0.8, e % 2 ? 14.7 : 15.4, a), P(-0.8, e % 2 ? 15.4 : 14.7, b), 0.03, STEEL);
      M.rod(P(0.8, e % 2 ? 14.7 : 15.4, a), P(0.8, e % 2 ? 15.4 : 14.7, b), 0.03, STEEL);
    }
  }
  return new Float32Array(M.out);
}
