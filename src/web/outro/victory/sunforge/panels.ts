/**
 * Sunforge's shell and spheres as triangles, in hull.ts's layout of 15 numbers a corner. For a panel they mean:
 * place from the panel's middle (unit sphere), normal, [1 in its middle .. 0 at its edge, part: 0 outer face, 1 side,
 * 2 inner face], [when it locks, a number of its own], the panel's middle, [1 for a keystone, when its seams ignite].
 * The shader flies each to its place. Pure numbers, so the tests can check them.
 */

import type { Tile, V3 } from "../forgeShell.js";
import { hash01, igniteAt, keystoneTimes, panelLockAt } from "../timeline.js";

/** How thick a panel is, and how far its raised middle stands out (unit sphere). */
const THICK = 0.035;

export const lockTime = (tl: Tile, missions: number): number => (tl.key >= 0 ? keystoneTimes(missions)[tl.key]! : panelLockAt(tl.rank, missions));

export function buildPanels(tiles: readonly Tile[], missions: number): Float32Array {
  const out: number[] = [];
  tiles.forEach((tl, id) => {
    const c = tl.c;
    const tail = [lockTime(tl, missions), hash01(id * 17 + 3), c[0], c[1], c[2], tl.key >= 0 ? 1 : 0, igniteAt(c[1])];
    const at = (p: V3, k: number, lift: number): V3 => [0, 1, 2].map((i) => c[i]! + (p[i]! - c[i]!) * k + c[i]! * lift - c[i]!) as V3;
    const tri = (a: V3, b: V3, d: V3, n: V3, e: [number, number, number], part: number) => {
      [a, b, d].forEach((p, i) => out.push(...p, ...n, e[i]!, part, ...tail));
    };
    const m = tl.corners.length;
    const zero: V3 = [0, 0, 0];
    const inward: V3 = [-c[0], -c[1], -c[2]];
    const deep = at(c, 1, -THICK);
    for (let i = 0; i < m; i++) {
      const [p, q] = [tl.corners[i]!, tl.corners[(i + 1) % m]!];
      // The outer face, its rim cut off at a slant; the walls; the face that looks at the star.
      const [a1, b1] = [at(p, 0.93, 0), at(q, 0.93, 0)];
      const [a2, b2] = [at(p, 1, -0.010), at(q, 1, -0.010)];
      const [a3, b3] = [at(p, 1, -THICK), at(q, 1, -THICK)];
      const o = [0, 1, 2].map((k) => (p[k]! + q[k]!) / 2 - c[k]!) as V3;
      const l = Math.hypot(...o) || 1;
      const side: V3 = [o[0] / l, o[1] / l, o[2] / l];
      const slant0 = [0, 1, 2].map((k) => side[k]! * 0.7 + c[k]! * 0.7) as V3;
      const sl = Math.hypot(...slant0);
      const slant: V3 = [slant0[0] / sl, slant0[1] / sl, slant0[2] / sl];
      tri(zero, a1, b1, c, [1, 0.07, 0.07], 0);
      tri(a1, a2, b2, slant, [0.07, 0, 0], 0);
      tri(a1, b2, b1, slant, [0.07, 0, 0.07], 0);
      tri(a2, a3, b3, side, [0, 1, 1], 1);
      tri(a2, b3, b2, side, [0, 1, 0], 1);
      tri(deep, b3, a3, inward, [1, 0, 0], 2);
    }
  });
  return new Float32Array(out);
}

/** A sphere of radius 1 (the star's place in depth, the worlds). */
export function buildSphere(rows = 28, cols = 56): Float32Array {
  const out: number[] = [];
  const at = (i: number, j: number): V3 => {
    const [a, b] = [(i / rows) * Math.PI, (j / cols) * Math.PI * 2];
    return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
  };
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++)
      for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
        const p = at(i + x, j + y);
        out.push(...p, ...p, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      }
  return new Float32Array(out);
}
