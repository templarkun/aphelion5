/**
 * Homecoming's things made of hard light, as triangles in hull.ts's layout (15 numbers a corner:
 * place, normal, then two pairs the shaders read as they like). Pure numbers, so the tests can check them.
 */

import { buildShell } from "../forgeShell.js";
import { unit, type V3 } from "../../../briefing/styles/intro2/math3.js";
import { hash01 } from "../timeline.js";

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
