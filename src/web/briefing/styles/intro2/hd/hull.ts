/**
 * Style "intro2", the high-detail film: the capital ship as triangles for the graphics card. It is
 * the same ship as in ship.ts (the outros still draw that one), with what a depth buffer and real
 * light make possible: round hollow drive bells, thousands of small fittings on the hull, every
 * window its own pane, painted marks, and a small solid model of itself (`voxels`) from which the
 * shader works out how much open space each spot sees. Looks only; no game data.
 *
 * x forward, y up, z to starboard, as in ship.ts.
 */

import { cross, dot, lerp, rng, sub, unit, type V3 } from "../math3.js";
import type { Face, Model, Part } from "../mesh.js";
import { buildShip } from "../ship.js";

/** What a surface is made of (the shader's `mat`). */
export const MAT = { hull: 0, light: 1, bell: 2, throat: 3, dark: 4, mark: 5, bare: 6 } as const;
/** Numbers per point: place 3, normal 3, place on its side 2, size of the side 2, colour 3, material, seed. */
export const STRIDE = 15;

export interface Lamp {
  p: V3;
  col: V3;
  size: number;
  period: number;
  phase: number;
}
export interface Hull {
  data: Float32Array;
  count: number;
  lamps: Lamp[];
  nozzles: { p: V3; r: number }[];
  /** The turning radar: its points come last. */
  spinFrom: number;
  spin: { x: number; z: number; speed: number };
}

export class Mesh {
  out: number[] = [];
  seed = 0;
  v(p: V3, n: V3, u: number, v: number, su: number, sv: number, c: V3, mat: number): void {
    this.out.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, su, sv, c[0], c[1], c[2], mat, this.seed);
  }
  /** A four-cornered side a b c d (a-b along), cut fine enough that its detail does not bend. */
  quad(q: V3[], n: V3, c: V3, mat: number, cut = 0.6): void {
    const [a, b, cc, d] = q as [V3, V3, V3, V3];
    const L = (x: V3, y: V3) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
    const su = (L(a, b) + L(d, cc)) / 2;
    const sv = (L(a, d) + L(b, cc)) / 2;
    // A side that narrows is cut finer, or its plating would break at the cuts.
    const skew = Math.abs(L(a, b) - L(d, cc)) + Math.abs(L(a, d) - L(b, cc)) + Math.abs(L(a, cc) - L(b, d));
    if (cut < 5 && skew > 0.05) cut = 0.13;
    const nu = Math.max(1, Math.min(24, Math.ceil(su / cut)));
    const nv = Math.max(1, Math.min(16, Math.ceil(sv / cut)));
    const at = (s: number, t: number): V3 => [0, 1, 2].map((k) => lerp(lerp(a[k]!, b[k]!, s), lerp(d[k]!, cc[k]!, s), t)) as V3;
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const s0 = i / nu;
        const s1 = (i + 1) / nu;
        const t0 = j / nv;
        const t1 = (j + 1) / nv;
        for (const [s, t] of [[s0, t0], [s1, t0], [s1, t1], [s0, t0], [s1, t1], [s0, t1]] as const) this.v(at(s, t), n, s * su, t * sv, su, sv, c, mat);
      }
  }
  /** A box standing on a side: middle o on the side, half sizes along T and B, height along N. */
  stand(o: V3, T: V3, B: V3, N: V3, ht: number, hb: number, h: number, c: V3, mat: number, slope = 0): void {
    const P = (a: number, b: number, k: number): V3 => {
      const f = k > 0 ? 1 - slope : 1;
      return [0, 1, 2].map((i) => o[i]! + T[i]! * a * ht * f + B[i]! * b * hb * f + N[i]! * k * h) as V3;
    };
    const neg = (v: V3): V3 => [-v[0], -v[1], -v[2]];
    this.quad([P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], N, c, mat, 9);
    this.quad([P(-1, -1, 0), P(1, -1, 0), P(1, -1, 1), P(-1, -1, 1)], neg(B), c, mat, 9);
    this.quad([P(-1, 1, 0), P(1, 1, 0), P(1, 1, 1), P(-1, 1, 1)], B, c, mat, 9);
    this.quad([P(-1, -1, 0), P(-1, 1, 0), P(-1, 1, 1), P(-1, -1, 1)], neg(T), c, mat, 9);
    this.quad([P(1, -1, 0), P(1, 1, 0), P(1, 1, 1), P(1, -1, 1)], T, c, mat, 9);
  }
  rod(a: V3, b: V3, w: number, c: V3): void {
    const d = unit(sub(b, a));
    const s = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const u = cross(s, d);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const mid: V3 = [(a[0] + b[0]) / 2 - (u[0] * w) / 2, (a[1] + b[1]) / 2 - (u[1] * w) / 2, (a[2] + b[2]) / 2 - (u[2] * w) / 2];
    this.stand(mid, d, s, u, l / 2, w / 2, w, c, MAT.bare);
  }
  /** Something turned on a lathe round a line along x: rings of [x, radius, material, colour]. */
  lathe(y: number, z: number, prof: { x: number; r: number; mat: number; c: V3 }[], n: number, inside = false): void {
    let run = 0;
    for (let i = 0; i + 1 < prof.length; i++) {
      const a = prof[i]!;
      const b = prof[i + 1]!;
      const dx = b.x - a.x;
      const dr = b.r - a.r;
      const l = Math.hypot(dx, dr) || 1;
      // Outwards, or towards the middle for the inside of a bell; a flat ring looks astern.
      let nx = dr / l;
      let nr = -dx / l;
      const flat = Math.abs(nr) < 1e-6;
      if (flat ? nx > 0 : inside ? nr > 0 : nr < 0) {
        nx = -nx;
        nr = -nr;
      }
      for (let j = 0; j < n; j++) {
        const A0 = (j / n) * Math.PI * 2;
        const A1 = ((j + 1) / n) * Math.PI * 2;
        const pt = (q: { x: number; r: number }, an: number, u: number) => this.v([q.x, y + Math.cos(an) * q.r, z + Math.sin(an) * q.r], [nx, Math.cos(an) * nr, Math.sin(an) * nr], u, (an / (Math.PI * 2)) * 24, 0, 0, a.c, a.mat);
        pt(a, A0, run);
        pt(b, A0, run + l);
        pt(b, A1, run + l);
        pt(a, A0, run);
        pt(b, A1, run + l);
        pt(a, A1, run);
      }
      run += l;
    }
  }
}

const srgb = (s: string): V3 => s.split(" ").map((x) => Math.pow(Number(x) / 255, 2.2)) as V3;
const at = (m: Model, i: number): V3 => [m.verts[i * 3]!, m.verts[i * 3 + 1]!, m.verts[i * 3 + 2]!];
const off = (p: V3, n: V3, k: number): V3 => [p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k];
/** The painted greys of ship.ts, a little deeper: here the light does the brightening. */
const tone = (c: V3): V3 => {
  const orange = c[0] > c[2] * 2.5;
  return orange ? [0.62, 0.2, 0.03] : [Math.pow(c[0], 1.7) * 0.8, Math.pow(c[1], 1.7) * 0.8, Math.pow(c[2], 1.7) * 0.82];
};

let cached: Hull | undefined;

export function buildHull(): Hull {
  if (cached) return cached;
  const src = buildShip();
  const M = new Mesh();
  const R = rng(90125);
  const lamps: Lamp[] = [];
  let spin = { x: 0, z: 0, speed: 0 };
  let spinPart: Part | undefined;
  const add = (part: Part) => {
    for (const f of part.faces) side(f);
    for (const w of part.wires) M.rod(at(src, w.a), at(src, w.b), Math.max(0.018, w.w), tone(w.col));
  };
  const side = (f: Face) => {
    const n = f.n;
    M.seed = R();
    const c = tone(f.col);
    if (f.emis) {
      const p = f.vi.map((i) => at(src, i));
      for (let i = 1; i + 1 < p.length; i++) for (const q of [p[0]!, p[i]!, p[i + 1]!]) M.v(q, n, 0, 0, 0, 0, f.emis.map((x) => x * 2) as V3, MAT.light);
    } else if (f.quad) M.quad(f.quad.map((i) => at(src, i)), n, c, MAT.hull);
    else {
      const p = f.vi.map((i) => at(src, i));
      const T = unit(sub(p[1]!, p[0]!));
      const B = cross(n, T);
      for (let i = 1; i + 1 < p.length; i++)
        for (const q of [p[0]!, p[i]!, p[i + 1]!]) {
          const d = sub(q, p[0]!);
          M.v(q, n, dot(d, T) + 7, dot(d, B) + 7, 0, 0, c, MAT.hull);
        }
    }
    // Painted bands, dark recesses, lit openings: thin sheets just over the side.
    let lift = 0.004;
    for (const p of f.plates) {
      const light = !!p.emis;
      if (!light && !p.col && p.tint > 0.55) continue;
      if (p.vi.length !== 4 && !light && !p.col) {
        // Rings in the dish's bowl.
        const q = p.vi.map((i) => off(at(src, i), n, lift));
        for (let i = 1; i + 1 < q.length; i++) for (const w of [q[0]!, q[i]!, q[i + 1]!]) M.v(w, n, 0, 0, 0, 0, [c[0] * p.tint * 0.5, c[1] * p.tint * 0.5, c[2] * p.tint * 0.5], MAT.dark);
      } else if (p.vi.length === 4) {
        const bright = p.emis ? (Math.max(...p.emis) > 0.25 ? 1.7 : 0.4) : 1;
        const col: V3 = p.emis ? [Math.pow(p.emis[0], 1.8) * bright, Math.pow(p.emis[1], 1.8) * bright, Math.pow(p.emis[2], 1.8) * bright] : p.col ? tone(p.col) : [0.02, 0.022, 0.028];
        M.quad(p.vi.map((i) => off(at(src, i), n, lift)), n, col, light ? MAT.light : p.col && p.col[0] > 0.3 ? MAT.hull : MAT.dark);
      }
      lift += 0.0016;
    }
    // Every window a pane of its own; a few are dark, a few brighter.
    for (const r of f.rows) {
      const a = at(src, r.a);
      const b = at(src, r.b);
      const T = unit(sub(b, a));
      const B = cross(n, T);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const col = srgb(r.col);
      const pitch = l / r.n;
      for (let i = 0; i < r.n; i++) {
        const k = R();
        const lit = k < 0.16 ? 0.05 : k < 0.3 ? 0.7 : 1.4 + R() * 1.8;
        const m = (i + 0.5) * pitch;
        const o = off([a[0] + T[0] * m, a[1] + T[1] * m, a[2] + T[2] * m], n, lift + 0.002);
        const ht = Math.min(pitch * 0.32, 0.05);
        const hb = r.w * 0.55;
        const P = (x: number, y: number): V3 => [o[0] + T[0] * x * ht + B[0] * y * hb, o[1] + T[1] * x * ht + B[1] * y * hb, o[2] + T[2] * x * ht + B[2] * y * hb];
        M.quad([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], n, [col[0] * lit, col[1] * lit, col[2] * lit], MAT.light, 9);
      }
    }
    for (const l of f.lamps) lamps.push({ p: off(at(src, l.v), n, 0.03), col: srgb(l.col), size: l.size, period: l.period, phase: l.phase });
    if (f.quad && !f.emis) fittings(f, c, lift);
  };
  /** Small boxes, slabs, pipes and hatches over a side, clear of its windows and paint. */
  const fittings = (f: Face, c: V3, lift: number) => {
    const q = f.quad!.map((i) => at(src, i)) as [V3, V3, V3, V3];
    const n = f.n;
    const T = unit(sub(q[1], q[0]));
    const B = cross(n, T);
    const L = (x: V3, y: V3) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
    const su = (L(q[0], q[1]) + L(q[3], q[2])) / 2;
    const sv = (L(q[0], q[3]) + L(q[1], q[2])) / 2;
    const area = su * sv;
    if (area < 0.03 || Math.min(su, sv) < 0.12) return;
    const uv = (p: V3): [number, number] => [dot(sub(p, q[0]), T), dot(sub(p, q[0]), B)];
    // Places to keep clear: [middle, half size] along T and B.
    const keep: [number, number, number, number][] = [];
    const box = (ps: V3[], pad: number) => {
      const s = ps.map(uv);
      const x0 = Math.min(...s.map((p) => p[0]));
      const x1 = Math.max(...s.map((p) => p[0]));
      const y0 = Math.min(...s.map((p) => p[1]));
      const y1 = Math.max(...s.map((p) => p[1]));
      keep.push([(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + pad, (y1 - y0) / 2 + pad]);
    };
    for (const p of f.plates) if (p.emis || p.col || p.tint < 0.55) box(p.vi.map((i) => at(src, i)), 0.01);
    for (const r of f.rows) box([at(src, r.a), at(src, r.b)], 0.035);
    const want = Math.min(130, Math.round(area * 44));
    for (let i = 0; i < want; i++) {
      const s = R();
      const t = R();
      const kind = R();
      let ht = 0.012 + R() * 0.03;
      let hb = 0.01 + R() * 0.02;
      let h = 0.008 + R() * 0.026;
      if (kind < 0.2) {
        // An armour slab.
        ht = 0.06 + R() * 0.12;
        hb = 0.03 + R() * 0.06;
        h = 0.006 + R() * 0.008;
      } else if (kind < 0.38) {
        // A run of pipe along the side.
        ht = 0.12 + R() * 0.24;
        hb = 0.005 + R() * 0.004;
        h = 0.011;
      }
      if (s * su < ht + 0.02 || (1 - s) * su < ht + 0.02 || t * sv < hb + 0.02 || (1 - t) * sv < hb + 0.02) continue;
      const o = [0, 1, 2].map((k) => lerp(lerp(q[0][k]!, q[1][k]!, s), lerp(q[3][k]!, q[2][k]!, s), t)) as V3;
      // Clear of the painted marks (see marks).
      const z = Math.abs(o[2]);
      if ((z > 2.2 && o[0] < -7.05 && o[0] > -8.05 && o[1] > 0.4 && o[1] < 0.9) || (z > 1.2 && z < 1.3 && o[0] < -3.2 && o[0] > -5.8 && Math.abs(o[1] + 0.05) < 0.22)) continue;
      const [x, y] = uv(o);
      if (keep.some(([kx, ky, kw, kh]) => Math.abs(x - kx) < kw + ht && Math.abs(y - ky) < kh + hb)) continue;
      keep.push([x, y, ht * 0.7, hb * 0.7]);
      M.seed = R();
      const g = 0.75 + R() * 0.6;
      M.stand(o, T, B, n, ht, hb, h + lift, [c[0] * g, c[1] * g, c[2] * g], MAT.bare, kind < 0.2 ? 0.12 : 0.05);
    }
  };

  for (const part of src.parts) {
    if (part.spin) {
      spin = part.spin;
      spinPart = part;
      continue;
    }
    // The drive bells are made anew, round and hollow.
    const mouth = part.faces.find((f) => f.mouth !== undefined);
    if (mouth) bell(M, part, mouth.c, Math.max(...mouth.vi.map((i) => Math.hypot(at(src, i)[1] - mouth.c[1], at(src, i)[2] - mouth.c[2]))));
    else add(part);
  }
  stern(M, src, R);
  marks(M);
  const spinFrom = M.out.length / STRIDE;
  if (spinPart) add(spinPart);
  cached = { data: new Float32Array(M.out), count: M.out.length / STRIDE, lamps, nozzles: src.nozzles, spinFrom, spin };
  return cached;
}

/** A drive bell: cooling hoops outside, a thick lip, and inside it the glowing throat. */
function bell(M: Mesh, part: Part, c: V3, r: number): void {
  const x1 = c[0];
  const x0 = part.max[0];
  const len = x0 - x1;
  const metal: V3 = [0.1, 0.1, 0.115];
  const dark: V3 = [0.035, 0.035, 0.042];
  const prof: { x: number; r: number; mat: number; c: V3 }[] = [];
  const shape = (k: number) => r * (0.62 + 0.38 * Math.pow(k, 0.6));
  const hoops = r > 0.4 ? 7 : 5;
  for (let i = 0; i <= hoops; i++) {
    const k = i / hoops;
    const x = x0 - len * k;
    const w = len / hoops;
    prof.push({ x: x, r: shape(k), mat: MAT.bell, c: metal });
    if (i < hoops) {
      prof.push({ x: x - w * 0.62, r: shape(k + 0.62 / hoops), mat: MAT.bell, c: metal });
      prof.push({ x: x - w * 0.64, r: shape(k + 0.62 / hoops) + r * 0.045, mat: MAT.bell, c: dark });
      prof.push({ x: x - w * 0.9, r: shape(k + 0.9 / hoops) + r * 0.045, mat: MAT.bell, c: dark });
    }
  }
  prof.push({ x: x1 - r * 0.03, r: r * 1.03, mat: MAT.bell, c: metal });
  prof.push({ x: x1 - r * 0.05, r: r * 0.95, mat: MAT.bell, c: metal });
  M.seed = 0.5;
  M.lathe(c[1], c[2], prof, r > 0.4 ? 56 : 36);
  // Inside, going in: colour carries how deep (0 at the lip, 1 at the throat).
  const deep: { x: number; r: number; mat: number; c: V3 }[] = [];
  const D = len * 0.85;
  for (let i = 0; i <= 8; i++) {
    const k = i / 8;
    deep.push({ x: x1 - r * 0.05 + (D + r * 0.05) * k, r: r * (0.95 - 0.5 * Math.pow(k, 1.5)), mat: MAT.throat, c: [k, 0, 0] });
  }
  for (let i = 1; i <= 4; i++) deep.push({ x: x1 + D, r: Math.max(0, r * 0.45 * (1 - i / 4)), mat: MAT.throat, c: [1, i / 4, 0] });
  M.lathe(c[1], c[2], deep, r > 0.4 ? 56 : 36, true);
}

/** Pipes, boxes and ribs on the flat stern between the drives. */
function stern(M: Mesh, src: Model, R: () => number): void {
  const taken: [number, number, number, number][] = [];
  for (let i = 0; i < 420; i++) {
    const long = R() < 0.3;
    const flat = R() < 0.5;
    const a = long ? 0.1 + R() * 0.16 : 0.012 + R() * 0.04;
    const b = long ? 0.009 : 0.01 + R() * 0.03;
    const hy = flat ? b : a;
    const hz = flat ? a : b;
    const y = -0.86 + R() * 1.6;
    const z = (R() * 2 - 1) * 1.34;
    // Inside the eight-sided outline, clear of the drives and of each other.
    const edge = y > 0.5 ? 1.42 - ((y - 0.5) / 0.28) * 0.47 : y < -0.55 ? 1.42 - ((-0.55 - y) / 0.37) * 0.57 : 1.42;
    if (Math.abs(z) + hz > edge - 0.05 || y + hy > 0.74 || y - hy < -0.88) continue;
    if (src.nozzles.some((q) => Math.abs(q.p[2]) < 1.6 && Math.hypot(Math.max(0, Math.abs(y - q.p[1]) - hy), Math.max(0, Math.abs(z - q.p[2]) - hz)) < q.r * 0.8)) continue;
    if (taken.some(([ty, tz, wy, wz]) => Math.abs(y - ty) < wy + hy && Math.abs(z - tz) < wz + hz)) continue;
    taken.push([y, z, hy * 0.8 + 0.006, hz * 0.8 + 0.006]);
    M.seed = R();
    const g = 0.07 + R() * 0.12;
    M.stand([-8.5, y, z], [0, 1, 0], [0, 0, 1], [-1, 0, 0], hy, hz, long ? 0.022 : 0.012 + R() * 0.05, [g, g, g * 1.08], MAT.bare, 0.08);
  }
}

/** Painted marks: u, v point into the picture of marks (marksPicture), by row. */
function marks(M: Mesh): void {
  const mark = (q: [V3, V3, V3, V3], n: V3, row: number) => {
    const uv = [[0, 1], [1, 1], [1, 0], [0, 0]] as const;
    for (const i of [0, 1, 2, 0, 2, 3]) M.v(q[i]!, n, uv[i]![0], (row + uv[i]![1]) / 4, 1, 1, [0.72, 0.7, 0.66], MAT.mark);
  };
  for (const s of [1, -1]) {
    // On the pod's fin and along the waist. Read from outside on either side.
    const flank = (x0: number, x1: number, y0: number, y1: number, z: number, row: number) => {
      const a = s > 0 ? x0 : x1;
      const b = s > 0 ? x1 : x0;
      mark([[a, y0, z * s], [b, y0, z * s], [b, y1, z * s], [a, y1, z * s]], [0, 0, s], row);
    };
    flank(-7.95, -7.15, 0.45, 0.85, 2.306, 1);
    flank(-5.7, -3.3, -0.2, 0.1, 1.262, 0);
  }
  // On the deck forward, read from astern.
  mark([[3.62, 0.0, -0.36], [3.62, 0.0, 0.36], [4.2, 0.0, 0.36], [4.2, 0.0, -0.36]].map(([x, , z]) => [x!, 0.602, z!]) as [V3, V3, V3, V3], [0, 1, 0], 1);
}

/** The picture the marks are cut from: four rows. White on nothing. */
export function marksPicture(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "900 104px 'Arial Narrow', Arial, sans-serif";
  g.fillText("A P H E L I O N   5", 512, 66, 980);
  // The number, drawn wide: its place on the hull is only twice as long as high.
  g.save();
  g.translate(512, 198);
  g.scale(4, 1);
  g.font = "900 128px Arial, sans-serif";
  g.fillText("05", 0, 0, 240);
  g.restore();
  return c;
}

/** The space the solid model covers, and how fine it is. */
export const VOX = { min: [-9.8, -1.9, -4.0] as V3, size: [20.0, 6.4, 8.0] as V3, n: [200, 64, 80] as V3 };

/** Which little cubes of space the ship fills (255) or not (0). */
export function voxels(): Uint8Array {
  const src = buildShip();
  const [nx, ny, nz] = VOX.n;
  const out = new Uint8Array(nx * ny * nz);
  const cell = VOX.size.map((s, k) => s / VOX.n[k]!) as V3;
  for (const part of src.parts) {
    if (part.spin || !part.faces.length || part.faces.some((f) => f.mouth !== undefined)) continue;
    const lo = part.min.map((v, k) => Math.max(0, Math.floor((v - VOX.min[k]!) / cell[k]!))) as V3;
    const hi = part.max.map((v, k) => Math.min(VOX.n[k]! - 1, Math.floor((v - VOX.min[k]!) / cell[k]!))) as V3;
    const planes = part.faces.map((f) => [f.n[0], f.n[1], f.n[2], dot(f.n, f.c)] as const);
    for (let z = lo[2]; z <= hi[2]; z++)
      for (let y = lo[1]; y <= hi[1]; y++)
        for (let x = lo[0]; x <= hi[0]; x++) {
          const px = VOX.min[0] + (x + 0.5) * cell[0];
          const py = VOX.min[1] + (y + 0.5) * cell[1];
          const pz = VOX.min[2] + (z + 0.5) * cell[2];
          if (planes.every((p) => p[0] * px + p[1] * py + p[2] * pz <= p[3] + 0.02)) out[(z * ny + y) * nx + x] = 255;
        }
  }
  return out;
}

/** A small escort craft: a dart with swept wings, about 0.5 long, nose along x. */
export function buildEscort(): { data: Float32Array; count: number } {
  const M = new Mesh();
  const hull: V3 = [0.2, 0.21, 0.24];
  const paint: V3 = [0.62, 0.2, 0.03];
  const tri = (a: V3, b: V3, c: V3, col: V3) => {
    let n = unit(cross(sub(b, a), sub(c, a)));
    const m: V3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    if (n[1] * m[1] + n[2] * m[2] * 0.2 < 0) n = [-n[0], -n[1], -n[2]];
    for (const p of [a, b, c]) M.v(p, n, p[0] + 3, p[2] + 3, 0, 0, col, MAT.bare);
  };
  for (const s of [1, -1]) {
    for (const h of [0.055, -0.035]) {
      tri([0.34, 0, 0], [-0.2, h, 0], [-0.2, 0, 0.08 * s], hull);
      tri([0.05, 0, 0.045 * s], [-0.24, 0.004 * Math.sign(h), 0.06 * s], [-0.26, 0, 0.3 * s], hull);
      tri([-0.14, 0.003 * Math.sign(h), 0.2 * s], [-0.25, 0.006 * Math.sign(h), 0.2 * s], [-0.26, 0.004 * Math.sign(h), 0.302 * s], paint);
    }
    tri([-0.1, 0.03, 0.06 * s], [-0.26, 0.13, 0.1 * s], [-0.24, 0.02, 0.07 * s], hull);
  }
  M.quad([[-0.2, -0.035, 0], [-0.2, 0, 0.08], [-0.2, 0.055, 0], [-0.2, 0, -0.08]], [-1, 0, 0], [2.2, 5, 8], MAT.light, 9);
  return { data: new Float32Array(M.out), count: M.out.length / STRIDE };
}
