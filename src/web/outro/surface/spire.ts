/**
 * Surface Terraform's spire in the high-detail film, as triangles in hull.ts's layout of 15 numbers a corner, meaning
 * here: place, normal, [along the wall, height], [which way a part slides out: x, z], its colour, [1 for light, a
 * number of its own]. Brutalist tiers of dark metal, buttresses, banks of radiator fins that slide out. H high.
 */

import { hash01 } from "../loss/timeline.js";
import { cross, sub, unit, type V3 } from "../../briefing/styles/intro2/math3.js";

export const H = 46;
/** Where the hazard strobes and the emitter are. */
export const EMITTER = H + 1.6;
export const STROBES: readonly V3[] = [[8.6, 5.2, 0], [-8.6, 5.2, 0], [5.6, 27.6, 0], [-5.6, 27.6, 0], [4.9, 39.2, 0], [-4.9, 39.2, 0]];

export function buildSpire(): Float32Array {
  const out: number[] = [];
  const DARK: V3 = [0.060, 0.064, 0.072];
  const MID: V3 = [0.115, 0.120, 0.130];
  const PALE: V3 = [0.21, 0.21, 0.215];
  let seed = 0.3;
  let slide: [number, number] = [0, 0];
  const quad = (p: [V3, V3, V3, V3], u: number, c: V3, lit = 0): void => {
    const n = unit(cross(sub(p[1], p[0]), sub(p[3], p[0])));
    const us = [0, u, u, 0];
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(...p[i]!, ...n, us[i]!, p[i]![1], ...slide, ...c, lit, seed);
  };
  /** A tier: `n` sides, half as deep as wide where `deep` < 1; closed on top. */
  const tier = (y0: number, y1: number, r0: number, r1: number, c: V3, lit = 0, n = 8, deep = 0.82): void => {
    const at = (i: number, r: number, y: number): V3 => {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      return [Math.cos(a) * r, y, Math.sin(a) * r * deep];
    };
    for (let i = 0; i < n; i++) {
      const side = 2 * r0 * Math.sin(Math.PI / n);
      quad([at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1)], side, c, lit);
      const top: [V3, V3, V3, V3] = [at(i + 1, r1, y1), at(i, r1, y1), [0, y1, 0], [0, y1, 0]];
      if (!lit) {
        for (const k of [0, 1, 2]) out.push(...top[k]!, 0, 1, 0, -60, y1, ...slide, ...DARK, 0, seed);
      }
    }
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: V3, lit = 0): void => {
    const P = (a: number, b: number, d: number): V3 => [a ? x1 : x0, b ? y1 : y0, d ? z1 : z0];
    quad([P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)], x1 - x0, c, lit);
    quad([P(1, 0, 0), P(0, 0, 0), P(0, 1, 0), P(1, 1, 0)], x1 - x0, c, lit);
    quad([P(1, 0, 1), P(1, 0, 0), P(1, 1, 0), P(1, 1, 1)], z1 - z0, c, lit);
    quad([P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)], z1 - z0, c, lit);
    quad([P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), P(0, 1, 0)], x1 - x0, c, lit);
    quad([P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)], x1 - x0, c, lit);
  };
  const AMBER: V3 = [3.4, 1.55, 0.42];
  const ION: V3 = [1.5, 2.2, 3.4];
  // Foundation, plinths, the lower shaft.
  tier(-6, 1.2, 12.5, 11.8, MID);
  seed = 0.6;
  tier(1.2, 2.6, 10.4, 9.8, DARK);
  tier(2.5, 2.62, 9.95, 9.95, AMBER, 1);
  seed = 0.15;
  tier(2.6, 14, 6.6, 5.6, MID);
  tier(13.2, 13.36, 5.78, 5.78, ION, 1);
  seed = 0.8;
  tier(14, 15.6, 6.4, 6.4, PALE);
  // The finned shaft, between its two collars.
  seed = 0.4;
  tier(15.6, 28, 4.3, 3.9, DARK);
  seed = 0.9;
  tier(28, 30.6, 5.6, 5.6, MID);
  tier(29.2, 29.36, 5.68, 5.68, AMBER, 1);
  seed = 0.25;
  tier(30.6, 38, 3.6, 3.1, MID);
  seed = 0.7;
  tier(38, 40.6, 4.9, 4.9, PALE);
  tier(39.1, 39.3, 4.98, 4.98, ION, 1);
  seed = 0.5;
  tier(40.6, 43.6, 3.2, 2.5, DARK);
  tier(43.6, H, 1.7, 1.3, MID);
  tier(H, EMITTER, 0.9, 0.35, ION, 1, 8, 1);
  // Four buttresses up the lower shaft, conduits, a gantry.
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    seed = 0.35 + 0.2 * sx * sz;
    const [x, z] = [sx * 5.6, sz * 4.4];
    const P = (y: number, k: number, w: number, e: number): V3 => [x * k + sx * w * 0.7, y, z * k + e * w];
    for (const e of [1, -1]) quad(e * sx > 0 ? [P(1, 1.75, 0.9, e), P(1, 1.0, 0.9, e), P(17, 0.82, 0.7, e), P(17, 1.02, 0.7, e)] : [P(1, 1.0, 0.9, e), P(1, 1.75, 0.9, e), P(17, 1.02, 0.7, e), P(17, 0.82, 0.7, e)], 3, PALE);
    const o: [V3, V3, V3, V3] = [P(1, 1.75, 0.9, sx), P(1, 1.75, 0.9, -sx), P(17, 1.02, 0.7, -sx), P(17, 1.02, 0.7, sx)];
    quad(o, 1.8, MID);
    quad([o[1], o[0], o[3], o[2]], 1.8, MID);
  }
  for (const s of [1, -1]) {
    seed = 0.55;
    box(s * 1.2 - 0.35, s * 1.2 + 0.35, 2.6, 37, 4.5 * (s > 0 ? 1 : -1) - 0.35, 4.5 * (s > 0 ? 1 : -1) + 0.35, DARK);
    // The radiator fins: thin plates that slide out of the shaft on both sides.
    slide = [s, 0];
    for (let i = 0; i < 13; i++) {
      seed = hash01(i * 7 + s);
      const y = 16.6 + i * 0.86;
      box(s > 0 ? 0.6 : -8.4, s > 0 ? 8.4 : -0.6, y, y + 0.16, -2.5, 2.5, [0.085, 0.080, 0.080]);
      box(s > 0 ? 8.36 : -8.46, s > 0 ? 8.46 : -8.36, y + 0.03, y + 0.13, -2.4, 2.4, [2.6, 0.62, 0.16], 1);
    }
    slide = [0, 0];
  }
  seed = 0.45;
  box(-0.16, 0.16, 40.6, 51, -2.6, -2.3, DARK);
  box(1.4, 1.62, 40.6, 48.5, 1.6, 1.82, DARK);
  return new Float32Array(out);
}
