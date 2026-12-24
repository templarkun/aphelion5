/**
 * What the Company builds on the ground it has claimed (Orbital Claim, claim.ts): one work to a hexagon,
 * spires of leaning blades round a core of light, fans of slabs and low reactors, all in one lot of triangles. The numbers of a corner
 * are laid out as hull.ts's Mesh does (15), but mean: place 3, normal 3, [along the wall, height above the
 * ground], [how far the work is from the tether, its height], [middle x, middle z, a number of its own],
 * [1 for a strip of light, spare]. The shader lets each rise out of the ground. Pure numbers.
 */

import { hash01 } from "../loss/timeline.js";
import type { V3 } from "../../briefing/styles/intro2/math3.js";
import { groundPoint } from "./globe.js";

/** One work: where (ground places, ship units), how far from the tether, how high. */
export interface Work {
  a: number;
  b: number;
  d: number;
  h: number;
  own: number;
}

/** The works' places: `clear` says where nothing may stand up to a height (the camera flies through there). */
export function placeWorks(hex: number, reach: number, clear: (a: number, b: number, h: number) => boolean): Work[] {
  const out: Work[] = [];
  for (let q = -20; q <= 20; q++)
    for (let r = -20; r <= 20; r++) {
      const [a, b] = [hex * Math.sqrt(3) * (q + r / 2), hex * 1.5 * r];
      const d = Math.hypot(a, b);
      if (d < 5 || d > reach) continue;
      const own = hash01(q * 131 + r * 17 + 900);
      if (own < 0.2 + (0.35 * d) / reach) continue;
      const h = 1.4 + (2.6 + 10.5 * Math.pow(hash01(q * 37 + r * 211 + 50), 2)) * Math.exp(-d / 46);
      if (clear(a, b, h)) continue;
      out.push({ a, b, d, h, own });
    }
  return out;
}

export function buildWorks(works: readonly Work[]): Float32Array {
  const out: number[] = [];
  for (const w of works) {
    const foot = groundPoint(w.a, w.b);
    const v = (p: V3, n: V3, u: number, lit: number) => out.push(foot[0] + p[0], foot[1] + p[1], foot[2] + p[2], ...n, u, p[1], w.d, w.h, foot[0], foot[2], w.own, lit, 0);
    const quad = (a: V3, b: V3, c: V3, d: V3, n: V3, u0: number, u1: number, lit: number) => {
      for (const [p, u] of [[a, u0], [b, u1], [c, u1], [a, u0], [c, u1], [d, u0]] as const) v(p, n, u, lit);
    };
    /** A many-sided wall from y0 to y1, its radius going from r0 to r1; `cap`: closed on top. */
    const wall = (x: number, z: number, r0: number, r1: number, y0: number, y1: number, n: number, turn: number, lit = 0, cap = false): void => {
      const at = (i: number, r: number, y: number): V3 => {
        const an = turn + (i / n) * Math.PI * 2;
        return [x + Math.cos(an) * r, y, z + Math.sin(an) * r];
      };
      for (let i = 0; i < n; i++) {
        const [a, b, c, d] = [at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1)];
        const m = turn + ((i + 0.5) / n) * Math.PI * 2;
        const lean = (r0 - r1) / Math.max(0.01, y1 - y0);
        const nx = Math.cos(m);
        const nz = Math.sin(m);
        const l = Math.hypot(nx, nz, lean);
        const side = Math.hypot(b[0] - a[0], b[2] - a[2]);
        quad(a, b, c, d, [nx / l, lean / l, nz / l], i * side, (i + 1) * side, lit);
        if (cap) for (const p of [d, c, [x, y1, z] as V3]) v(p, [0, 1, 0], -50, 0);
      }
    };
    /** A straight slab: middle x z, the way its thickness runs, half its thickness and width; its top falls away by `cut`. */
    const slab = (x: number, z: number, an: number, thick: number, half: number, y0: number, y1: number, cut: number, lit = 0, inward = 0): void => {
      const [tx, tz, wx, wz] = [Math.cos(an) * thick, Math.sin(an) * thick, -Math.sin(an) * half, Math.cos(an) * half];
      const [ix, iz] = [Math.cos(an) * inward, Math.sin(an) * inward];
      const low = (s: number, k: number): V3 => [x + tx * s + wx * k, y0, z + tz * s + wz * k];
      const high = (s: number, k: number): V3 => [x + tx * s * 0.6 + wx * k * 0.62 - ix, y1 * (k > 0 ? 1 : 1 - cut), z + tz * s * 0.6 + wz * k * 0.62 - iz];
      const flat = (p: V3[], u: number, out1: V3) => {
        const e = [0, 1, 2].map((k) => p[1]![k]! - p[0]![k]!) as V3;
        const g = [0, 1, 2].map((k) => p[3]![k]! - p[0]![k]!) as V3;
        let m: V3 = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
        const l = Math.hypot(...m) * (m[0] * out1[0] + m[1] * out1[1] + m[2] * out1[2] < 0 ? -1 : 1) || 1;
        m = [m[0] / l, m[1] / l, m[2] / l];
        quad(p[0]!, p[1]!, p[2]!, p[3]!, m, 0, u, lit);
      };
      flat([low(1, -1), low(1, 1), high(1, 1), high(1, -1)], half * 2, [Math.cos(an), 0, Math.sin(an)]);
      flat([low(-1, -1), low(-1, 1), high(-1, 1), high(-1, -1)], half * 2, [-Math.cos(an), 0, -Math.sin(an)]);
      flat([low(-1, 1), low(1, 1), high(1, 1), high(-1, 1)], thick * 2, [-Math.sin(an), 0, Math.cos(an)]);
      flat([low(-1, -1), low(1, -1), high(1, -1), high(-1, -1)], thick * 2, [Math.sin(an), 0, -Math.cos(an)]);
      flat([high(-1, -1), high(1, -1), high(1, 1), high(-1, 1)], -50, [0, 1, 0]);
    };
    /** A blade standing off the middle at angle `an`, its broad side to it, leaning in to `lean` of its distance. */
    const blade = (an: number, far: number, thick: number, half: number, y0: number, y1: number, lean: number): void =>
      slab(Math.cos(an) * far, Math.sin(an) * far, an, thick, half, y0, y1, 0.16 + 0.1 * w.own, 0, far * (1 - lean));
    const turn = Math.floor(w.own * 97) % 2 ? Math.PI / 6 : 0;
    const kind = (w.own * 1000) % 1;
    const H = w.h;
    wall(0, 0, 2.9, 2.7, -0.3, 0.32, 6, turn, 0, true);
    wall(0, 0, 2.74, 2.74, 0.12, 0.2, 6, turn, 1);
    if (kind < 0.5 || H > 7) {
      // A spire: blades standing round a core of light, each leaning in and cut off at its own height; a ring floats round it.
      const n = kind < 0.25 ? 3 : 4;
      const r = 0.95 + 0.35 * w.own;
      wall(0, 0, 0.30, 0.10, 0.3, H * 1.02, 6, turn, 1);
      for (let i = 0; i < n; i++) {
        const an = turn + (i / n) * Math.PI * 2;
        blade(an, r * 1.75, 0.30, 0.62, 0.3, H * (i ? 0.62 + 0.3 * hash01(i * 5 + w.a) : 1), 0.34);
      }
      wall(0, 0, 0.03, 0.01, H, H * 1.3, 4, 0);
      const y = H * (0.5 + 0.2 * kind);
      wall(0, 0, r * 1.55, r * 1.5, y, y + 0.12, 18, 0, 0);
      wall(0, 0, r * 1.38, r * 1.55, y - 0.02, y, 18, 0, 1);
    } else if (kind < 0.8) {
      // A fan of blades side by side, rising like a stair, light between them.
      const [c, z] = [Math.cos(turn + w.own * 9), Math.sin(turn + w.own * 9)];
      for (let i = 0; i < 6; i++) {
        const off = (i - 2.5) * 0.62;
        const top = H * (0.35 + 0.65 * Math.sin(((i + 1) / 7) * Math.PI) ** 1.5) * (0.85 + 0.3 * hash01(i + w.b));
        slab(c * off, z * off, Math.atan2(z, c), 0.16, 1.45 - 0.13 * Math.abs(i - 2.5), 0.3, top, 0.35);
        if (i < 5) slab(c * (off + 0.31), z * (off + 0.31), Math.atan2(z, c), 0.03, 0.9, 0.3, top * 0.6, 0, 1);
      }
    } else {
      // A reactor: a low lens on a lit collar, three arms arching over it.
      const r = 1.85;
      wall(0, 0, r, r, 0.3, 0.46, 24, 0, 1);
      wall(0, 0, r * 1.06, r * 0.72, 0.46, 0.9, 24, 0);
      wall(0, 0, r * 0.72, 0.5, 0.9, 1.12, 24, 0, 0, true);
      wall(0, 0, 0.34, 0.2, 1.12, 1.9, 12, 0, 1);
      for (let i = 0; i < 3; i++) blade(turn + (i / 3) * Math.PI * 2, 2.3, 0.1, 0.24, 0.3, 2.3 + 0.12 * H, 0.75);
    }
  }
  return new Float32Array(out);
}
