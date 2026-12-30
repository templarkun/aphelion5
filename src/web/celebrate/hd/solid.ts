/**
 * Solid bodies for the high-detail kills (designer 2026-12-25): convex pieces with bevelled edges, cut
 * into fragments that fit together exactly, so a body stands whole until its pieces are moved. Every
 * piece knows how far each point is from a cut (`e`), which is how light leaks out of the cracks before
 * it breaks. Plain geometry; no game data.
 */

import { add, cross, dot, len, mul, rng, sub, unit, type V3 } from "../../briefing/styles/intro2/math3.js";

/** What a face is made of (the shader's materials). */
export const MAT = { top: 0, side: 1, omega: 2, inner: 3, metal: 4, glow: 5, trim: 6, void: 7, hull: 8, lamp: 9, liquid: 10, star: 11 } as const;

interface Face {
  n: V3;
  pts: V3[];
  /** Edge i (from pts[i] to the next one) was made by a cut. */
  cut: boolean[];
  mat: number;
}
/** A convex solid: its faces, seen from outside. */
export interface Solid {
  faces: Face[];
}

const EPS = 1e-6;

/** A solid from its flat outline at two heights (an upright prism, tapered): `n` sides, radii at the foot and the top. */
export function prism(n: number, r0: number, r1: number, y0: number, y1: number, mat: number = MAT.omega, turn = 0, flat = 1): Solid {
  const ring = (r: number, y: number): V3[] => Array.from({ length: n }, (_, i) => [Math.cos(turn + (i / n) * Math.PI * 2) * r, y, Math.sin(turn + (i / n) * Math.PI * 2) * r * flat]);
  return hullOf(ring(Math.max(r0, 1e-3), y0), ring(Math.max(r1, 1e-3), y1), mat);
}
/** A ball of `r` about `c`, its sides `n` round. */
export function ball(b: Build, r: number, mat: number, part = 95, c: V3 = [0, 0, 0], n = 28): number {
  const K = Math.max(6, Math.round(n / 3));
  const at = (k: number): [number, number] => { const a = (k / K) * Math.PI; return [Math.max(0.004, Math.sin(a)) * r, Math.cos(a) * r]; };
  let id = -1;
  for (let k = 0; k < K; k++) {
    const [[r1, y1], [r0, y0]] = [at(k), at(k + 1)];
    const s = moved(prism(n, r0, r1, y0, y1, mat), (p) => add(p, c));
    if (id < 0) id = b.add(s, part, c);
    else b.onto(id, s);
  }
  b.pieces[id]!.r = r;
  return id;
}
/** The solid between two outlines of the same number of points. */
export function hullOf(a: V3[], b: V3[], mat: number = MAT.omega): Solid {
  const n = a.length;
  const mid = mul([...a, ...b].reduce((s, p) => add(s, p), [0, 0, 0] as V3), 1 / (2 * n));
  const faces: Face[] = [];
  const put = (pts: V3[]) => {
    let nn: V3 = [0, 0, 0];
    for (let i = 1; i + 1 < pts.length; i++) nn = add(nn, cross(sub(pts[i]!, pts[0]!), sub(pts[i + 1]!, pts[0]!)));
    if (len(nn) < 1e-9) return;
    nn = unit(nn);
    const c = mul(pts.reduce((s, p) => add(s, p), [0, 0, 0] as V3), 1 / pts.length);
    if (dot(nn, sub(c, mid)) < 0) {
      nn = mul(nn, -1);
      pts = [...pts].reverse();
    }
    faces.push({ n: nn, pts, cut: pts.map(() => false), mat });
  };
  put([...a]);
  put([...b]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // Two triangles where the four corners do not lie in a plane; one face otherwise.
    const q = [a[i]!, a[j]!, b[j]!, b[i]!];
    put(q);
  }
  return { faces };
}
export function moved(s: Solid, f: (p: V3) => V3): Solid {
  const faces = s.faces.map((x) => {
    const pts = x.pts.map(f);
    let nn: V3 = [0, 0, 0];
    for (let i = 1; i + 1 < pts.length; i++) nn = add(nn, cross(sub(pts[i]!, pts[0]!), sub(pts[i + 1]!, pts[0]!)));
    return { ...x, pts, n: len(nn) > 1e-12 ? unit(nn) : x.n };
  });
  return { faces };
}

/** What is left of a solid behind the plane dot(p, n) = d; the new face is of `mat`; `cut`: its edges glow as cracks. */
export function clip(s: Solid, n: V3, d: number, mat: number, cut: boolean): Solid | undefined {
  const out: Face[] = [];
  const rim: V3[] = [];
  let any = false;
  for (const f of s.faces) {
    const k = f.pts.map((p) => dot(p, n) - d);
    if (k.every((x) => x <= EPS)) {
      out.push(f);
      continue;
    }
    any = true;
    if (k.every((x) => x >= -EPS)) continue;
    const pts: V3[] = [];
    const cuts: boolean[] = [];
    const N = f.pts.length;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      const [a, b, ka, kb] = [f.pts[i]!, f.pts[j]!, k[i]!, k[j]!];
      if (ka <= 0) {
        pts.push(a);
        cuts.push(f.cut[i]!);
      }
      if (ka <= 0 !== kb <= 0) {
        const t = ka / (ka - kb);
        const p = add(a, mul(sub(b, a), t));
        rim.push(p);
        pts.push(p);
        // Leaving the kept side: the next edge runs along the plane.
        cuts.push(ka <= 0 ? cut : f.cut[i]!);
      }
    }
    if (pts.length > 2) out.push({ ...f, pts, cut: cuts });
  }
  if (!any) return s;
  if (!out.length) return undefined;
  if (rim.length > 2) {
    const c = mul(rim.reduce((a, p) => add(a, p), [0, 0, 0] as V3), 1 / rim.length);
    const u = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
    const v = cross(n, u);
    const at = rim.map((p) => ({ p, a: Math.atan2(dot(sub(p, c), v), dot(sub(p, c), u)) })).sort((x, y) => x.a - y.a);
    const pts = at.map((x) => x.p).filter((p, i, all) => len(sub(p, all[(i + 1) % all.length]!)) > 1e-5);
    if (pts.length > 2) out.push({ n, pts, cut: pts.map(() => false), mat });
  }
  return { faces: out };
}

/** Its sharp edges taken off by `w`, so they catch the light. */
export function bevel(s: Solid, w: number, mat: number = MAT.trim): Solid {
  const planes: { n: V3; d: number }[] = [];
  const key = (p: V3) => p.map((x) => Math.round(x * 2e4)).join();
  const seen = new Map<string, Face>();
  for (const f of s.faces)
    f.pts.forEach((p, i) => {
      const q = f.pts[(i + 1) % f.pts.length]!;
      const k = [key(p), key(q)].sort().join("|");
      const g = seen.get(k);
      if (!g) return void seen.set(k, f);
      const m = add(f.n, g.n);
      if (dot(f.n, g.n) > 0.94 || len(m) < 0.2) return;
      const n = unit(m);
      planes.push({ n, d: dot(p, n) - w });
    });
  let r: Solid = s;
  for (const p of planes) r = clip(r, p.n, p.d, mat, false) ?? r;
  return r;
}

export const middle = (s: Solid): V3 => {
  const c: V3 = [0, 0, 0];
  let n = 0;
  for (const f of s.faces) for (const p of f.pts) for (let i = 0; i < 3; i++) c[i]! += p[i]!;
  for (const f of s.faces) n += f.pts.length;
  return mul(c, 1 / Math.max(1, n));
};
export const reach = (s: Solid, c: V3) => Math.max(...s.faces.flatMap((f) => f.pts.map((p) => len(sub(p, c)))));

/** A solid cut into about `n` fragments (cells round random points, finer near `fine` when given). */
export function shatter(s: Solid, n: number, seed: number, fine?: V3): Solid[] {
  if (n < 2) return [s];
  const R = rng(seed);
  const pts = s.faces.flatMap((f) => f.pts);
  const lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]!))) as V3;
  const hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i]!))) as V3;
  const seeds: V3[] = [];
  for (let k = 0; k < n * 40 && seeds.length < n; k++) {
    let p = [0, 1, 2].map((i) => lo[i]! + (hi[i]! - lo[i]!) * R()) as V3;
    if (fine && R() < 0.5) p = add(fine, mul(sub(p, fine), 0.45));
    if (s.faces.every((f) => dot(sub(p, f.pts[0]!), f.n) < -0.002)) seeds.push(p);
  }
  const out: Solid[] = [];
  seeds.forEach((a, i) => {
    let c: Solid | undefined = s;
    const near = seeds.map((b, j) => ({ b, j, d: len(sub(a, b)) })).sort((x, y) => x.d - y.d);
    for (const { b, j } of near) {
      if (j === i || !c) continue;
      const nn = unit(sub(b, a));
      c = clip(c, nn, dot(mul(add(a, b), 0.5), nn), MAT.inner, true);
    }
    if (c) out.push(c);
  });
  return out.length ? out : [s];
}

/** Numbers per corner: place 3, normal 3, distance to the nearest cut, material, piece. */
export const STRIDE = 9;

/** One piece that moves by itself. */
export interface Piece {
  /** Its own middle, about which it turns. */
  c: V3;
  r: number;
  /** Which part of the body it came from. */
  part: number;
}

/** Everything of one film, laid out for the graphics card: pieces are moved by a small table (stage.ts). */
export class Build {
  data: number[] = [];
  pieces: Piece[] = [];
  /** Adds a solid as a piece of its own; returns its number. */
  add(s: Solid, part = 0, c = middle(s)): number {
    const id = this.pieces.length;
    this.pieces.push({ c, r: reach(s, c), part });
    this.onto(id, s);
    return id;
  }
  /** Adds a solid to a piece already there. */
  onto(id: number, s: Solid, grey = 9): void {
    for (const f of s.faces) {
      const N = f.pts.length;
      const m = mul(f.pts.reduce((a, p) => add(a, p), [0, 0, 0] as V3), 1 / N);
      for (let i = 0; i < N; i++) {
        const a = f.pts[i]!;
        const b = f.pts[(i + 1) % N]!;
        const ab = sub(b, a);
        const L = len(ab);
        if (L < 1e-6) continue;
        const h = f.cut[i] ? len(cross(ab, sub(m, a))) / L : 9;
        const put = (p: V3, e: number) => this.data.push(p[0], p[1], p[2], f.n[0], f.n[1], f.n[2], e, f.mat, id);
        put(m, f.cut[i] ? h : grey);
        put(a, f.cut[i] ? 0 : grey);
        put(b, f.cut[i] ? 0 : grey);
      }
    }
  }
}
