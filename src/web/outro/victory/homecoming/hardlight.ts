/**
 * Homecoming's things made of hard light, as triangles in hull.ts's layout (15 numbers a corner:
 * place, normal, then two pairs the shaders read as they like). Pure numbers, so the tests can check them.
 */

import { buildShell } from "../forgeShell.js";
import { cross, sub, unit, type V3 } from "../../../briefing/styles/intro2/math3.js";
import { hash01 } from "../timeline.js";

/** One crystal: a long hexagonal prism with pointed ends, along y from -1.6 to 1.6. `st`: how near a facet's edge, which facet. */
export function buildCrystal(): Float32Array {
  const out: number[] = [];
  const r = 0.46;
  // Uneven shoulders, as a grown crystal has.
  const at = (i: number, y: number, k = 1): V3 => [Math.cos((i * Math.PI) / 3) * r * k, y, Math.sin((i * Math.PI) / 3) * r * k];
  const face = (p: V3[], id: number): void => {
    const n = unit(cross(sub(p[2]!, p[0]!), sub(p[1]!, p[0]!)));
    const mid = p.reduce((m, q) => [m[0] + q[0] / p.length, m[1] + q[1] / p.length, m[2] + q[2] / p.length] as V3, [0, 0, 0] as V3);
    const o: V3 = n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0 ? [-n[0], -n[1], -n[2]] : n;
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length]!;
      for (const [q, e] of [[mid, 1], [a, 0], [b, 0]] as const) out.push(...q, ...o, e, id / 18, 0, 0, 0, 0, 0, 0, 0);
    });
  };
  for (let i = 0; i < 6; i++) {
    const [lo0, lo1] = [-0.75 - 0.18 * hash01(i * 7), -0.75 - 0.18 * hash01(((i + 1) % 6) * 7)];
    const [hi0, hi1] = [0.8 + 0.2 * hash01(i * 11 + 3), 0.8 + 0.2 * hash01(((i + 1) % 6) * 11 + 3)];
    face([at(i, lo0), at(i + 1, lo1), at(i + 1, hi1, 0.92), at(i, hi0, 0.92)], i);
    face([at(i, hi0, 0.92), at(i + 1, hi1, 0.92), [0.05, 1.6, 0.03]], 6 + i);
    face([at(i + 1, lo1), at(i, lo0), [-0.04, -1.6, 0.02]], 12 + i);
  }
  return new Float32Array(out);
}

/**
 * The shell's cells on a sphere of radius 1. `st`: 1 in a cell's middle to 0 at its edge, and how far along that
 * edge; `zz`: how far the cell is from the berth's side (0..1), and a number of its own.
 */
export function buildCells(freq = 8): Float32Array {
  const out: number[] = [];
  buildShell(1, freq).forEach((tile, id) => {
    const far = Math.acos(Math.min(1, Math.max(-1, -tile.c[0]))) / Math.PI;
    const own = hash01(id * 13 + 5);
    tile.corners.forEach((a, i) => {
      const b = tile.corners[(i + 1) % tile.corners.length]!;
      for (const [q, e, s] of [[tile.c, 1, 0.5], [a, 0, 0], [b, 0, 1]] as const) out.push(...q, ...unit(q as V3), e, s, far, own, 0, 0, 0, 0, 0);
    });
  });
  return new Float32Array(out);
}
