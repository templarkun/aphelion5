/**
 * What the high-detail Salvage milestones share (designer 2026-12-25): the three energies, streams of
 * energy along a way, the answer of the whole Field when a milestone locks, machines set on the board.
 */

import { add, air, board, clamp, cross, CYAN, ease, easeOut, GOLD, len, lerp, mix3, mul, pulse, Q0, ring, rng, shakeOf, smooth, sparks, sub, unit, WHITE, type FilmSet, type FilmTimes, type Shot, type Tile, type V3, type Wave } from "./film.js";
import { MAT, moved, type Build, type Solid } from "./solid.js";
import type { Q4 } from "./stage.js";

/** Yellow, Red and Blue energy, as light. */
export const ENERGY3: readonly V3[] = [
  [1.0, 0.72, 0.14],
  [1.0, 0.13, 0.08],
  [0.10, 0.4, 1.0],
];

export type Way = (u: number) => V3;
/** A bow between two places, `h` high in its middle. */
export const bow = (a: V3, b: V3, h: number): Way => (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + h * 4 * u * (1 - u), lerp(a[2], b[2], u)];
export const straight = (a: V3, b: V3): Way => (u) => add(a, mul(sub(b, a), u));

/** A stream of energy along a way: a hot thread, two strands wound round it, a soft sheath, packets running along it, a head like a comet while it grows. */
export function stream(s: Shot, way: Way, o: { from?: number; to: number; k: number; col: V3; seed: number; wide?: number; steps?: number; packets?: number; speed?: number }): void {
  const from = o.from ?? 0;
  if (o.k <= 0.01 || o.to - from <= 0.004) return;
  const w = o.wide ?? 0.05;
  const N = Math.max(3, Math.round((o.steps ?? 26) * (o.to - from)));
  const side = (u: number): [V3, V3] => {
    const d = unit(sub(way(Math.min(1, u + 0.02)), way(Math.max(0, u - 0.02))));
    const a = unit(cross(d, Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]));
    return [a, cross(a, d)];
  };
  const us = Array.from({ length: N + 1 }, (_, i) => lerp(from, o.to, i / N));
  const mid = us.map(way);
  const { ribbons, dots } = s.st;
  ribbons.strip(mid, () => w * 0.8, () => mul(mix3(o.col, WHITE, 0.45), 1.5 * o.k), 4, o.seed * 0.37, 1.1);
  ribbons.strip(mid, () => w * 5, () => mul(o.col, 0.22 * o.k), 0);
  const turns = Math.max(4, len(sub(way(1), way(0))) * 2.4);
  for (const j of [0, 1]) {
    const way2 = Array.from({ length: N * 2 + 1 }, (_, i) => {
      const u = lerp(from, o.to, i / (N * 2));
      const [a, b] = side(u);
      const an = u * turns - s.t * 9 + j * Math.PI + o.seed;
      const r = w * 1.9 * (0.75 + 0.25 * Math.sin(u * 17 + s.t * 5));
      return add(way(u), add(mul(a, Math.cos(an) * r), mul(b, Math.sin(an) * r)));
    });
    ribbons.strip(way2, () => w * 0.55, () => mul(o.col, 1.15 * o.k), 0);
  }
  const R = rng(o.seed * 97 + 11);
  const P = Math.round((o.packets ?? 26) * s.q);
  for (let i = 0; i < P; i++) {
    const [ph, sp, an0, r0] = [R(), (o.speed ?? 0.9) * (0.7 + 0.6 * R()), R() * 6.283, R()];
    const u = (s.t * sp + ph) % 1;
    if (u < from || u > o.to) continue;
    const [a, b] = side(u);
    const an = an0 + s.t * 3;
    const r = w * (0.4 + 2.6 * r0 * r0);
    const off = add(mul(a, Math.cos(an) * r), mul(b, Math.sin(an) * r));
    const p = add(way(u), off);
    ribbons.strip([add(way(Math.max(0, u - 0.035)), off), p], () => 0.010, () => mul(mix3(o.col, WHITE, 0.55), 3.2 * o.k), 0);
    if (i % 3 === 0) dots.add(p, 0.03, o.col, 1.1 * o.k, 1);
  }
  if (o.to < 0.995) {
    const p = way(o.to);
    dots.add(p, w * 7, o.col, 0.9 * o.k, 0);
    dots.add(p, w * 2.2, WHITE, 1.7 * o.k, 0);
  }
  for (const u of [from, o.to]) dots.add(way(u), w * 4, o.col, 0.45 * o.k, 0);
}

/** 1 through the film, gone before the camera is home. */
export const stays = (t: number, T: FilmTimes): number => 1 - smooth(T.back[0] - 0.1, T.back[1] - 0.35, t);

/** The Field answers the lock: a wave of gold runs out over the edges of all its sectors. */
export function answer(s: Shot, at: number, o: { from?: { x: number; z: number }; speed?: number; before?: (tl: Tile) => { d?: V3; q?: Q4; edge?: number } | undefined; waves?: readonly Wave[]; amp?: number } = {}): void {
  const F = o.from ?? { x: 0, z: 0 };
  const go = stays(s.t, s.T);
  board(s, [...(o.waves ?? []), { at, speed: o.speed ?? 8, amp: o.amp ?? 0.17, from: [F.x, 0, F.z] }], (tl) => {
    const u = s.t - at - Math.hypot(tl.x - F.x, tl.z - F.z) / (o.speed ?? 8);
    const b = o.before?.(tl);
    const e = u > 0 ? 0.7 + 2.6 * Math.exp(-u * 3.2) : 0;
    return { ...(b?.d ? { d: b.d } : {}), ...(b?.q ? { q: b.q } : {}), edge: Math.max(b?.edge ?? 0, e) * go, gold: smooth(-0.02, 0.12, u) };
  });
}

/** The great moment itself: flash, ring, sparks, light, a bent wave of air. */
export function locked(s: Shot, at: number, o: { p?: V3; col?: V3; r?: number; k?: number } = {}): void {
  const u = s.t - at;
  if (u <= 0) return;
  const p = o.p ?? [0, 0.05, 0];
  const col = o.col ?? GOLD;
  const k = o.k ?? 1;
  const lit = pulse(s.t, at, 0.03, 0.35);
  const L = s.look;
  ring(s, [p[0], 0.06, p[2]], 0.4 + (o.r ?? 7) * easeOut(clamp(u / 1.3)), 0.11, col, 1.7 * k * (1 - clamp(u / 1.3)), 0.3);
  ring(s, [p[0], 0.07, p[2]], 0.3 + 0.55 * (o.r ?? 7) * easeOut(clamp(u / 1.0)), 0.2, mix3(col, WHITE, 0.4), 0.9 * k * (1 - clamp(u / 1.0)), 0.7);
  sparks(s, { n: 170, seed: 4021, time: u, from: add(p, [0, 0.12, 0]), v: (R) => { const a = R() * 6.283; const v = (1.3 + 4.4 * R()) * k; return [Math.cos(a) * v, 1.2 + 5.2 * R() * k, Math.sin(a) * v]; }, col: mix3(col, WHITE, 0.55), cool: col, life: 1.5, k: 0.85, spread: 0.2 });
  s.st.dots.add(p, 1.8, col, 1.1 * lit * k, 0);
  L.flash = Math.max(L.flash, 0.20 * lit * k);
  L.flashCol = mix3(col, WHITE, 0.35);
  L.lamps.push({ p: add(p, [0, 1.1, 0]), r: 0.8, col: mul(col, (11 * lit + 1.8 * Math.exp(-u * 0.9)) * k) });
  L.ripple = 0.05 + 0.9 * u;
  L.rippleK = 0.5 * k * Math.exp(-u * 3.5);
}

/** Shakes, its fringe of colour, dust in the air. */
export function feel(s: Shot, hits: readonly (readonly [number, number, number?])[], col: V3 = CYAN): void {
  s.quake = shakeOf(s.t, hits);
  s.look.shake = clamp(s.quake.k * 14);
  air(s, 130, col, 0.5 * stays(s.t, s.T), 0.16, 4.5);
}

/** Several solids as one piece, standing at `c`, turned by `a` round the upright. */
export function machine(b: Build, c: V3, a: number, list: readonly Solid[], part = 90): number {
  const go = (x: Solid) => moved(x, (p) => add(c, [p[0] * Math.cos(a) - p[2] * Math.sin(a), p[1], p[0] * Math.sin(a) + p[2] * Math.cos(a)]));
  const id = b.add(go(list[0]!), part, c);
  for (const x of list.slice(1)) b.onto(id, go(x));
  return id;
}
/** Sets a machine: moved by `d`, turned, its lamps as bright as `light`. */
export const put = (s: Shot, id: number, d: V3 = [0, 0, 0], q: Q4 = Q0, light = 1, size = 1): void => s.st.table.set(id, s.set.b.pieces[id]!.c, d, q, size, 0, 0, 0, light);

/** The other Cleared sectors of the milestone (two of them), the nearest first. */
export const pair = (set: FilmSet): Tile[] => [...set.others].sort((a, b) => a.d - b.d).slice(0, 2);
/** The middle of the three Cleared sectors and how far they reach from it. */
export function span(set: FilmSet): { c: V3; r: number } {
  const P = [{ x: 0, z: 0 }, ...pair(set)];
  const c: V3 = [P.reduce((a, p) => a + p.x, 0) / P.length, 0, P.reduce((a, p) => a + p.z, 0) / P.length];
  return { c, r: Math.max(1.2, ...P.map((p) => Math.hypot(p.x - c[0], p.z - c[2]))) };
}
export { ease, MAT };
