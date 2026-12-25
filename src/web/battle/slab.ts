/**
 * A tile as a solid plate, whole or broken into pieces (stage.ts draws them). The pieces come from a few
 * fixed patterns, made once per corner shape: points scattered over the plate, each owning what is nearest to it.
 * Lengths in tile sizes (centre to corner = 1), x right, y down, z towards the player.
 */

import { hexOutline } from "../features.js";

type P2 = [number, number];
export interface SlabMesh {
  data: Float32Array;
  count: number;
  /** The middle of each piece. */
  mids: P2[];
}
/** Numbers a corner of a triangle. */
export const SLAB_STRIDE = 10;
/** The most pieces one plate breaks into (the shader's tables). */
export const MOST_PIECES = 18;
const THICK = 0.2;
/** The plate's radius on the board (FieldView draws tiles at 0.9 of the sector's size). */
export const PLATE = 0.9;

export function rng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Keeps the side of a convex shape nearer to a than to b. */
function clip(shape: P2[], a: P2, b: P2): P2[] {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const nx = b[0] - a[0];
  const ny = b[1] - a[1];
  const side = (p: P2) => (p[0] - mx) * nx + (p[1] - my) * ny;
  const out: P2[] = [];
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length]!;
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp * sq < 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}

/** The pieces of a plate: `pattern` 0 whole, 1.. broken. */
export function pieces(pattern: number, outline: P2[]): P2[][] {
  if (pattern === 0) return [outline];
  const R = rng(pattern * 77 + 5);
  const sites: P2[] = [];
  // Small pieces near the middle, larger ones round them.
  for (let i = 0; i < 5; i++) sites.push([Math.cos((i / 5) * 6.283 + R()) * (0.1 + 0.2 * R()), Math.sin((i / 5) * 6.283 + R()) * (0.1 + 0.2 * R())]);
  const turn = R() * 6.283;
  for (let i = 0; i < 11; i++) {
    const a = turn + ((i + 0.6 * R()) / 11) * 6.283;
    const r = 0.5 + 0.28 * R();
    sites.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return sites.map((s, i) => sites.reduce<P2[]>((shape, o, j) => (i === j || shape.length < 3 ? shape : clip(shape, s, o)), outline)).filter((s) => s.length >= 3);
}

export function slabMesh(pattern: number): SlabMesh {
  const flat = hexOutline(0, 0, PLATE);
  const outline: P2[] = [];
  for (let i = 0; i < flat.length; i += 2) outline.push([flat[i]!, flat[i + 1]!]);
  const v: number[] = [];
  const mids: P2[] = [];
  pieces(pattern, outline).forEach((shape, id) => {
    const m: P2 = [shape.reduce((s, p) => s + p[0], 0) / shape.length, shape.reduce((s, p) => s + p[1], 0) / shape.length];
    mids.push(m);
    /** `z` from the plate's top, which lies exactly on the board's own picture. */
    const put = (p: P2, z: number, n: readonly [number, number, number], mat: number, e: number) =>
      v.push(p[0] - m[0], p[1] - m[1], z + THICK / 2, n[0], n[1], n[2], (p[0] + 1) / 2, (p[1] + 1) / 2, mat + Math.min(0.98, e), id);
    shape.forEach((p, i) => {
      const q = shape[(i + 1) % shape.length]!;
      put(m, -THICK / 2, [0, 0, 1], 0, 0.98);
      put(p, -THICK / 2, [0, 0, 1], 0, 0);
      put(q, -THICK / 2, [0, 0, 1], 0, 0);
      put(m, -THICK * 1.5, [0, 0, -1], 2, 0.98);
      put(p, -THICK * 1.5, [0, 0, -1], 2, 0);
      put(q, -THICK * 1.5, [0, 0, -1], 2, 0);
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l, 0] as const;
      for (const [a, z, e] of [
        [p, -0.5, 0],
        [q, -0.5, 0],
        [q, -1.5, 0.9],
        [p, -0.5, 0],
        [q, -1.5, 0.9],
        [p, -1.5, 0.9],
      ] as const)
        put(a, z * THICK, n, 1, e);
    });
  });
  return { data: new Float32Array(v), count: v.length / SLAB_STRIDE, mids };
}
