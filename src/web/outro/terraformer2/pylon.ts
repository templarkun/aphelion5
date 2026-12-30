/**
 * Terraformer 2.0's pylon in the high-detail film, as triangles (hull.ts's Mesh): about 3 long, its spike along x
 * (x points down when it stands), and one of its four wings, hinged at 0 and lying back along -x. Looks only.
 */

import { MAT, Mesh } from "../../briefing/styles/intro2/hd/hull.js";
import { mul, TAU, type V3 } from "../../briefing/styles/intro2/math3.js";

type Ring = { x: number; r: number; mat: number; c: V3 };
const ring = (x: number, r: number, c: V3, mat: number = MAT.bare): Ring => ({ x, r, c, mat });
const STEEL: V3 = [0.19, 0.2, 0.23];
const PALE: V3 = [0.44, 0.44, 0.45];
const DARK: V3 = [0.045, 0.05, 0.06];
const span = (n: number) => Array.from({ length: n }, (_, k) => k);

/** Where the four thrusters' mouths are (the pylon's own frame): x along it, how far out. */
export const JETS = { x: -1.02, r: 0.62 } as const;
/** Where the beam leaves: the top of the mast. */
export const TOP = -1.62;
/** Where the wings are hinged. */
export const HINGE = { x: 0.18, r: 0.36 } as const;

export function buildPylon(leaf: V3, livery: V3): Float32Array {
  const M = new Mesh();
  const lit = mul(leaf, 6);
  // The anchor spike, its collar, the body with the reactor's bright ring, the head.
  M.seed = 0.2;
  M.lathe(0, 0, [ring(1.5, 0.004, PALE), ring(0.98, 0.10, PALE), ring(0.95, 0.16, DARK), ring(0.86, 0.2, STEEL), ring(0.66, 0.24, STEEL), ring(0.64, 0.42, PALE), ring(0.54, 0.46, PALE), ring(0.5, 0.36, DARK), ring(0.44, 0.34, DARK)], 8);
  M.seed = 0.55;
  M.lathe(0, 0, [ring(0.44, 0.34, STEEL), ring(0.4, 0.4, STEEL), ring(0.08, 0.42, STEEL), ring(0.05, 0.36, DARK)], 8);
  M.lathe(0, 0, [ring(0.05, 0.355, lit, MAT.light), ring(-0.03, 0.355, lit, MAT.light)], 16);
  M.lathe(0, 0, [ring(-0.03, 0.36, DARK), ring(-0.06, 0.43, livery), ring(-0.16, 0.44, livery), ring(-0.18, 0.42, STEEL), ring(-0.72, 0.38, STEEL), ring(-0.76, 0.48, PALE), ring(-0.88, 0.5, PALE), ring(-0.94, 0.4, DARK), ring(-1.04, 0.3, DARK), ring(-1.06, 0, DARK)], 8);
  // Lit slits and ribs down the body.
  for (const i of span(8)) {
    const a = ((i + 0.5) / 8) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    M.seed = i / 8;
    if (i % 2) M.stand([-0.45, c * 0.385, s * 0.385], [1, 0, 0], [0, -s, c], [0, c, s], 0.2, 0.018, 0.012, lit, MAT.light);
    else M.stand([-0.45, c * 0.38, s * 0.38], [1, 0, 0], [0, -s, c], [0, c, s], 0.24, 0.05, 0.07, PALE, MAT.bare, 0.2);
  }
  // Four braking thrusters on arms round the head, their mouths down and a little outwards.
  for (const i of span(4)) {
    const a = (i / 4) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    M.seed = 0.1 + i / 5;
    M.rod([-0.9, c * 0.36, s * 0.36], [-1.12, c * JETS.r, s * JETS.r], 0.12, STEEL);
    M.lathe(c * JETS.r, s * JETS.r, [ring(JETS.x, 0.15, DARK), ring(JETS.x - 0.02, 0.165, PALE), ring(JETS.x - 0.2, 0.1, STEEL), ring(JETS.x - 0.36, 0.11, STEEL), ring(JETS.x - 0.4, 0, DARK)], 10);
    M.lathe(c * JETS.r, s * JETS.r, [ring(JETS.x, 0.14, DARK), ring(JETS.x - 0.14, 0.05, [0.4, 0.8, 2.2], MAT.light), ring(JETS.x - 0.14, 0, [0.4, 0.8, 2.2], MAT.light)], 10, true);
  }
  // The emitter mast.
  M.lathe(0, 0, [ring(-1.04, 0.16, STEEL), ring(-1.3, 0.09, STEEL), ring(-1.32, 0.17, PALE), ring(-1.37, 0.17, PALE), ring(-1.39, 0.07, DARK), ring(TOP + 0.06, 0.05, DARK)], 10);
  M.lathe(0, 0, [ring(TOP + 0.06, 0.05, lit, MAT.light), ring(TOP, 0.02, lit, MAT.light), ring(TOP, 0, lit, MAT.light)], 10);
  return new Float32Array(M.out);
}

/** A wing: a long swept plate with a lit edge. Folded it lies along -x; y is outwards. */
export function buildWing(leaf: V3): Float32Array {
  const M = new Mesh();
  M.seed = 0.7;
  const lit = mul(leaf, 4);
  const shape = (z: number): V3[] => [[0.05, 0, z], [-0.16, 0.10, z * 1.1], [-1.05, 0.06, z * 0.55], [-0.98, 0.0, z * 0.55]];
  const w = 0.17;
  const [a, b] = [shape(w), shape(-w)];
  M.quad([a[1]!, a[2]!, b[2]!, b[1]!], [0.05, 1, 0], STEEL, MAT.hull, 0.3);
  M.quad([a[0]!, a[3]!, b[3]!, b[0]!], [0, -1, 0], DARK, MAT.dark, 0.3);
  M.quad(a, [0, 0, 1], PALE, MAT.bare, 9);
  M.quad(b, [0, 0, -1], PALE, MAT.bare, 9);
  M.quad([a[2]!, a[3]!, b[3]!, b[2]!], [-1, 0, 0], lit, MAT.light, 9);
  M.quad([a[0]!, a[1]!, b[1]!, b[0]!], [1, 0.3, 0], PALE, MAT.bare, 9);
  return new Float32Array(M.out);
}

/** The bay under the keel: a lit frame; and one of its two doors, hinged along z = 0. */
export function buildBay(): { frame: Float32Array; door: Float32Array } {
  const F = new Mesh();
  const warm: V3 = [4.6, 2.9, 1.5];
  F.quad([[-2.6, 0.02, -0.8], [2.6, 0.02, -0.8], [2.6, 0.02, 0.8], [-2.6, 0.02, 0.8]], [0, -1, 0], mul(warm, 0.35), MAT.light, 9);
  for (const z of [-0.84, 0.84]) {
    F.stand([0, 0.05, z], [1, 0, 0], [0, 0, 1], [0, -1, 0], 2.75, 0.07, 0.22, PALE, MAT.bare, 0.02);
    for (const i of span(9)) F.stand([-2.4 + i * 0.6, -0.15, z * 0.98], [1, 0, 0], [0, 0, 1], [0, -1, 0], 0.09, 0.03, 0.035, warm, MAT.light);
  }
  for (const x of [-2.7, 2.7]) F.stand([x, 0.05, 0], [0, 0, 1], [1, 0, 0], [0, -1, 0], 0.9, 0.09, 0.24, PALE, MAT.bare, 0.02);
  const D = new Mesh();
  D.seed = 0.4;
  D.stand([0, 0, 0.42], [1, 0, 0], [0, 0, 1], [0, -1, 0], 2.62, 0.41, 0.07, STEEL, MAT.hull, 0.02);
  for (const i of span(5)) D.stand([-2 + i, -0.07, 0.42], [1, 0, 0], [0, 0, 1], [0, -1, 0], 0.06, 0.36, 0.05, PALE, MAT.bare, 0.1);
  return { frame: new Float32Array(F.out), door: new Float32Array(D.out) };
}
