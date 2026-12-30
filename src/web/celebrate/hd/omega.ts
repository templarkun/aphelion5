/**
 * The Omega units as solid bodies, for the high-detail kills only (the units have no artwork yet; the
 * shapes are Claude's proposal, 2026-12-25). One family: black glass-ceramic plates round a violet
 * light, each bigger and stranger than the last. A world length of 1 is the Field's hex size; a tile
 * reaches 0.9; bodies stand on y = 0.
 */

import type { V3 } from "../../briefing/styles/intro2/math3.js";
import { bevel, clip, hullOf, MAT, moved, prism, shatter, type Build, type Solid } from "./solid.js";

export type OmegaKind = "Alpha" | "Beta" | "Gamma";

export interface Body {
  kind: OmegaKind;
  /** The numbers of its pieces, and the first and last of each part. */
  ids: number[];
  parts: { from: number; to: number; ring?: { y: number; tilt: number; speed: number } }[];
  /** Where its light is, its height, and how wide it is. */
  heart: V3;
  height: number;
  width: number;
}

/** No unit: the board alone. */
export const NO_BODY = (): Body => ({ kind: "Alpha", ids: [], parts: [], heart: [0, 0.6, 0], height: 1, width: 0.5 });

const round = (a: number, s: Solid): Solid => moved(s, (p) => [p[0] * Math.cos(a) - p[2] * Math.sin(a), p[1], p[0] * Math.sin(a) + p[2] * Math.cos(a)]);
/** An upright slab at the distance and height of its lower and upper edge: `[out, y, half width, half thickness]`. */
const slab = (lo: readonly number[], hi: readonly number[], mat: number = MAT.omega): Solid => {
  const q = ([r, y, w, t]: readonly number[]): V3[] => [
    [r! - t!, y!, -w!],
    [r! + t!, y!, -w! * 0.82],
    [r! + t!, y!, w! * 0.82],
    [r! - t!, y!, w!],
  ];
  return hullOf(q(lo), q(hi), mat);
};
const arc = (r0: number, r1: number, y0: number, y1: number, a0: number, a1: number, mat: number = MAT.omega): Solid => {
  const q = (y: number, k: number): V3[] => [
    [Math.cos(a0) * r0, y, Math.sin(a0) * r0],
    [Math.cos(a0) * (r1 - k), y, Math.sin(a0) * (r1 - k)],
    [Math.cos(a1) * (r1 - k), y, Math.sin(a1) * (r1 - k)],
    [Math.cos(a1) * r0, y, Math.sin(a1) * r0],
  ];
  return hullOf(q(y0, 0), q(y1, 0.03), mat);
};
const TURN = Math.PI * 2;
const sliced = (s: Solid, by: readonly Slice[]): Solid[] =>
  by.reduce((list, { n, d }) => list.flatMap((x) => [clip(x, n, d, MAT.inner, true), clip(x, [-n[0], -n[1], -n[2]], -d, MAT.inner, true)].filter((y): y is Solid => !!y)), [s]);

/** A flat cut right through the body. */
export interface Slice {
  n: V3;
  d: number;
}

/** `cuts`: how finely it is broken (1 = as designed). */
export function omegaBody(b: Build, kind: OmegaKind, cuts = 1, slices: readonly Slice[] = []): Body {
  const body: Body = { kind, ids: [], parts: [], heart: [0, 0.74, 0], height: 1.5, width: 0.62 };
  let seed = 11;
  const part = (list: { s: Solid; n: number; bev?: number }[], ring?: { y: number; tilt: number; speed: number }) => {
    const from = b.pieces.length;
    const no = body.parts.length;
    for (const { s, n, bev = 0.014 } of list) for (const f of shatter(bevel(s, bev), Math.max(1, Math.round(n * cuts)), (seed += 7), body.heart)) for (const g of ring ? [f] : sliced(f, slices)) body.ids.push(b.add(g, no));
    body.parts.push({ from, to: b.pieces.length, ...(ring ? { ring } : {}) });
  };
  if (kind === "Alpha") {
    // A gem held in three claws.
    part([
      { s: prism(6, 0.03, 0.3, 0.26, 0.7), n: 13 },
      { s: prism(6, 0.3, 0.035, 0.705, 1.5), n: 20 },
    ]);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TURN + Math.PI / 6;
      part([
        { s: round(a, slab([0.47, 0.07, 0.17, 0.05], [0.56, 0.52, 0.2, 0.06])), n: 6 },
        { s: round(a, slab([0.56, 0.525, 0.2, 0.06], [0.27, 1.22, 0.035, 0.02])), n: 7 },
      ]);
    }
    part(Array.from({ length: 6 }, (_, i) => ({ s: arc(0.6, 0.72, 0.03, 0.12, (i / 6) * TURN + 0.1, ((i + 1) / 6) * TURN - 0.1), n: 1, bev: 0.01 })), { y: 0.07, tilt: 0, speed: 0.5 });
  } else if (kind === "Beta") {
    // A keep: a drum behind six great shields, three horns, a crystal over it.
    body.heart = [0, 0.82, 0];
    body.height = 2.0;
    body.width = 0.86;
    part([
      { s: prism(8, 0.24, 0.42, 0.14, 0.78), n: 18 },
      { s: prism(8, 0.42, 0.16, 0.785, 1.24), n: 16 },
    ]);
    for (let i = 0; i < 6; i++)
      part([
        { s: round((i / 6) * TURN, slab([0.58, 0.05, 0.27, 0.055], [0.71, 0.62, 0.32, 0.06])), n: 6, bev: 0.018 },
        { s: round((i / 6) * TURN, slab([0.71, 0.625, 0.32, 0.06], [0.56, 1.08, 0.15, 0.035])), n: 5, bev: 0.018 },
      ]);
    for (let i = 0; i < 3; i++) part([{ s: round(((i + 0.25) / 3) * TURN, slab([0.36, 0.95, 0.1, 0.06], [0.5, 1.95, 0.012, 0.012])), n: 6 }]);
    part([
      { s: prism(5, 0.01, 0.15, 1.36, 1.56), n: 4 },
      { s: prism(5, 0.15, 0.01, 1.562, 1.92), n: 5 },
    ]);
    part(Array.from({ length: 12 }, (_, i) => ({ s: arc(0.76, 0.87, 0.02, 0.13, (i / 12) * TURN + 0.045, ((i + 1) / 12) * TURN - 0.045), n: 1, bev: 0.01 })), { y: 0.07, tilt: 0, speed: -0.35 });
  } else {
    // A split tower with light between its halves, three great broken rings turning round it, a crown.
    body.heart = [0, 1.25, 0];
    body.height = 3.2;
    body.width = 1.15;
    const half = (side: number, y0: number, y1: number, r0: number, r1: number): Solid => {
      const q = (y: number, r: number): V3[] => [
        [side * 0.035, y, -r],
        [side * r * 0.92, y, -r * 0.48],
        [side * r * 0.92, y, r * 0.48],
        [side * 0.035, y, r],
      ];
      return hullOf(q(y0, r0), q(y1, r1));
    };
    for (const side of [-1, 1])
      part([
        { s: half(side, 0.12, 1.2, 0.3, 0.46), n: 15, bev: 0.02 },
        { s: half(side, 1.205, 2.1, 0.46, 0.33), n: 13, bev: 0.02 },
        { s: half(side, 2.105, side < 0 ? 2.75 : 2.95, 0.33, 0.07), n: 9, bev: 0.016 },
      ]);
    const ring = (n: number, r: number, wide: number, y: number, tall: number, tilt: number, speed: number, gap = 0.06) =>
      part(
        Array.from({ length: n }, (_, i) => ({ s: arc(r - wide, r, y - tall / 2, y + tall / 2, (i / n) * TURN + gap, ((i + 1) / n) * TURN - gap), n: 2, bev: 0.012 })),
        { y, tilt, speed },
      );
    ring(9, 0.8, 0.13, 1.72, 0.15, 0.16, 0.6);
    ring(11, 1.08, 0.15, 1.12, 0.18, -0.1, -0.42);
    ring(13, 0.86, 0.12, 0.5, 0.12, 0.05, 0.8);
    for (let i = 0; i < 6; i++) part([{ s: round((i / 6) * TURN, slab([0.78, 0.0, 0.07, 0.05], [0.34, 0.5, 0.12, 0.06])), n: 3 }]);
    part(
      Array.from({ length: 5 }, (_, i) => ({ s: round((i / 5) * TURN, slab([0.24, 2.72, 0.06, 0.035], [0.33, 3.2, 0.006, 0.006])), n: 2, bev: 0.008 })),
      { y: 2.9, tilt: 0.08, speed: -0.9 },
    );
  }
  return body;
}

/** A tile of the Field as a machined block: its top at y = 0. */
export function tileBlock(b: Build, x: number, z: number, tile: number): number {
  const at = (s: Solid) => moved(s, (p) => [p[0] + x, p[1], p[2] + z]);
  const slabTop = prism(6, 0.885, 0.9, -0.17, 0, MAT.side, Math.PI / 6);
  // Its upper face is the game's own picture of the sector.
  slabTop.faces[1]!.mat = MAT.top;
  const id = b.add(at(slabTop), -1 - tile, [x, 0, z]);
  b.onto(id, at(prism(6, 0.72, 0.8, -0.3, -0.172, MAT.side, Math.PI / 6)));
  b.onto(id, at(prism(6, 0.34, 0.6, -0.46, -0.302, MAT.side, Math.PI / 6)));
  return id;
}
