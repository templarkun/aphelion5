/**
 * The high-detail wins, third part (designer 2026-12-25): Armillary, Aurora, Circuit Trace and Flyover.
 */

import { playCelebrationSound as snd } from "../../briefing/soundHooks.js";
import { buildHull, MAT as SHIP, STRIDE as SHIP_STRIDE } from "../../briefing/styles/intro2/hd/hull.js";
import { add, air, at, board, clamp, clock, cross, CYAN, DARK, ease, easeOut, flatPanel, GOLD, len, lerp, lightning, mix3, mul, mulQ, plume, pulse, ring, rng, rot, seg, shakeOf, smooth, spin, sparks, sub, TAU, unit, VIOLET, WHITE, type V3 } from "./film.js";
import { ball, bevel, hullOf, MAT, moved, prism, type Solid } from "./solid.js";
import type { Q4 } from "./stage.js";
import { away, finale, thud } from "./winA.js";
import { gilded, type WinFilm, type WinSet } from "./win.js";

/** A length of a machined ring from angle `a0` to `a1`: `r` its middle, `w` across, `h` thick. */
export const arc = (r: number, w: number, h: number, a0: number, a1: number, mat: number, y = 0): Solid => {
  const end = (a: number): V3[] => [at(a, r - w / 2, y - h / 2), at(a, r + w / 2, y - h / 2), at(a, r + w / 2, y + h / 2), at(a, r - w / 2, y + h / 2)];
  return hullOf(end(a0), end(a1), mat);
};
/** A great ring as one piece: a frame, ribs across it, blocks at six places, a line of light. */
function greatRing(b: WinSet["b"], r: number, part: number): number {
  let id = -1;
  const put = (s: Solid) => (id < 0 ? (id = b.add(s, part, [0, 0, 0])) : b.onto(id, s));
  const N = 60;
  for (let i = 0; i < N; i++) {
    const [a0, a1] = [(i / N) * TAU, ((i + 1) / N) * TAU];
    put(arc(r, 0.16, 0.13, a0, a1, MAT.metal));
    put(arc(r + 0.115, 0.05, 0.05, a0, a1, i % 10 === 4 ? MAT.trim : MAT.glow));
    if (i % 2) put(arc(r, 0.23, 0.19, a0 + 0.012, a0 + 0.045, MAT.metal));
    if (i % 10 === 0) {
      put(bevel(arc(r, 0.36, 0.30, a0 - 0.07, a0 + 0.07, MAT.metal), 0.02));
      put(arc(r, 0.16, 0.34, a0 - 0.035, a0 + 0.035, MAT.glow));
    }
  }
  return id;
}

/** Armillary: three great machined rings swing round the Field and a newborn sun like an ancient sky-instrument, then fall into one plane and lock as its halo. */
const armillary: WinFilm = {
  id: "armillary",
  total: 7.4,
  slam: 5.0,
  gold: 4.55,
  acts: [1.0, 4.0, 6.4],
  cam: () => [
    { t: 1.0, look: [0, 0.4, 0], az: -16, el: 24, far: 14.0 },
    { t: 2.3, look: [0, 0.7, 0], az: 22, el: 8, far: 10.6 },
    { t: 3.5, look: [0, 0.8, 0], az: 58, el: 12, far: 11.4 },
    { t: 4.55, look: [0, 0.6, 0], az: 84, el: 20, far: 13.0 },
    { t: 7.4, look: [0, -0.7, 0], az: 112, el: 25, far: 13.6 },
  ],
  sounds: (c) => {
    if (c(0.7)) snd("claim-build", -4);
    if (c(1.3)) (snd("forge-ignite", -3), snd("deep-drop", -3));
    for (const [i, x] of [1.7, 2.45, 3.2].entries()) if (c(x)) snd("escort-spiral", -2 + i);
    if (c(4.4)) (snd("orbital-lock", 2), snd("deep-boom", -1));
  },
  make(set) {
    const { b } = set;
    const rings = [0, 1, 2].map((i) => ({ id: greatRing(b, set.reach + 0.55 + i * 0.5, 90 + i), r: set.reach + 0.55 + i * 0.5, i, lock: 4.12 + i * 0.14 }));
    const star = ball(b, 0.46, MAT.star);
    const run = clock([[0, 0.2], [1.2, 1], [3.2, 1.25], [4.3, 0]]);
    const G = 4.55;
    const turnOf = (i: number, t: number): Q4 => {
      const u = run(t);
      const lay = 1 - ease(seg(t, 3.3, 4.12 + i * 0.14));
      const tilt = lay * (0.35 + 1.15 * smooth(0.6, 1.6, t));
      const a = u * (1.1 + 0.35 * i) + i * 2.09;
      return mulQ(spin([Math.cos(a), 0, Math.sin(a)], tilt * (i % 2 ? -1 : 1)), spin([0, 1, 0], u * (0.7 - 0.25 * i) * (i % 2 ? -1 : 1)));
    };
    return (s) => {
      const { t, look: L } = s;
      const lit = pulse(t, G, 0.04, 0.5);
      const SUN: V3 = [1, 0.6, 0.22];
      const born = smooth(1.15, 1.6, t);
      const sunAt: V3 = [0, 0.4 + 1.5 * easeOut(seg(t, 1.1, 2.0)) + 0.9 * smooth(G - 0.3, G + 1.2, t), 0];
      const cool = smooth(G + 0.8, G + 2, t);
      const col = mix3(CYAN, GOLD, smooth(G - 0.35, G, t));
      L.edge = CYAN;
      L.veinCol = col;
      L.rayCol = SUN;
      const poses = rings.map((r) => ({ ...r, q: turnOf(r.i, t), up: easeOut(seg(t, 0.35 + r.i * 0.14, 1.2 + r.i * 0.14)) }));
      for (const r of poses) {
        const hit = pulse(t, r.lock, 0.03, 0.3);
        s.st.table.set(r.id, [0, 0, 0], [0, -7 * (1 - r.up), 0], r.q, r.up > 0 ? 1 : 0, 0, 0, 0, 0.35 + 0.45 * born + 1.8 * hit + 1.4 * lit);
        // The light of its rim, trailing it as it turns.
        for (let j = 0; j < 5; j++) {
          const q = turnOf(r.i, t - j * 0.035);
          const way = Array.from({ length: 49 }, (_, i) => rot(q, at((i / 48) * TAU, r.r + 0.13, 0)));
          const k = r.up * born * (0.75 + 1.8 * hit + lit) * (1 - j / 5) * (j ? 0.45 * (1 - smooth(3.9, 4.4, t)) : 1);
          if (k > 0.02) s.st.ribbons.strip(way, () => 0.13 + 0.03 * j, () => mul(col, k), j ? 0 : 4, r.i * 0.3, 0.9);
        }
        const Rn = rng(60 + r.i);
        for (let i = 0; i < 170 * s.q; i++) {
          const a = Rn() * TAU + t * (0.9 + Rn());
          const p = rot(r.q, at(a, r.r + 0.1 + (Rn() - 0.5) * 0.35, (Rn() - 0.5) * 0.3));
          s.st.dots.add([p[0], p[1] - 7 * (1 - r.up), p[2]], 0.008 + 0.012 * Rn(), mix3(col, WHITE, Rn() * 0.5), 2 * r.up * born, 1);
        }
        if (t > r.lock) {
          ring(s, [0, 0.02, 0], r.r + 0.9 * easeOut(clamp((t - r.lock) / 0.7)), 0.07, col, 1.3 * (1 - clamp((t - r.lock) / 0.7)), r.i * 0.3);
          for (let i = 0; i < 6; i++) sparks(s, { n: 26, seed: 90 + r.i * 6 + i, time: t - r.lock, from: rot(r.q, at((i / 6) * TAU, r.r, 0)), v: (R) => { const a = (i / 6) * TAU + (R() - 0.5) * 2; const v = 1 + 3 * R(); return [Math.cos(a) * v, 1.5 + 3 * R(), Math.sin(a) * v]; }, col: mix3(GOLD, WHITE, 0.5), cool: GOLD, life: 1.1, k: 0.8, spread: 0.15 });
        }
      }
      // Tiles answer the rings as these pass over and under them.
      board(s, [{ at: G, speed: 9, amp: 0.16 }], (tl) => {
        const g = gilded(t, G, tl.d);
        let near = 0;
        for (const r of poses) {
          const n = rot(r.q, [0, 1, 0]);
          const flat = Math.hypot(n[0], n[2]);
          if (flat > 0.15) near = Math.max(near, Math.exp(-(((tl.x * n[0] + tl.z * n[2]) / flat / 0.7) ** 2)) * flat);
        }
        near *= born * (1 - smooth(3.6, 4.2, t));
        return { d: [0, 0.22 * near, 0], edge: Math.max(g.edge, 0.5 * born + 2.2 * near), gold: g.gold };
      });
      // The sun: fire looked through, a corona of particles, loops of light.
      if (born <= 0) s.st.table.set(star, [0, 0, 0], [0, -99, 0], [0, 0, 0, 1], 0);
      else {
        const k = born * (1 - 0.45 * cool);
        const beat = 1 + 0.05 * Math.sin(t * 9);
        s.st.table.set(star, [0, 0, 0], sunAt, spin([0.2, 1, 0], t * 0.5), born * beat * (1 + 0.25 * lit), 0, 0, 0, 1.5 + 2.5 * lit);
        L.vols.push({ c: sunAt, r: (1.0 + 0.4 * lit) * (0.3 + 0.7 * born), stretch: [1, 1, 1], gone: 0.12, heat: 0.62, thick: 0.35 * k, kind: 0, tint: SUN, smoke: [0.2, 0.08, 0.02] });
        s.st.dots.add(sunAt, 1.7 + 1.5 * lit, SUN, 0.75 * k + 1.2 * lit, 0);
        s.st.dots.add(sunAt, 0.8, [1, 0.62, 0.3], 0.7 * k, 0);
        const Rn = rng(15);
        for (let i = 0; i < 520 * s.q; i++) {
          const [a, e, sp, ph] = [Rn() * TAU, (Rn() - 0.5) * 3, 0.5 + Rn(), Rn()];
          const life = (t * 0.7 * sp + ph) % 1;
          const r = 0.48 + 0.75 * life ** 0.7;
          const a1 = a + life * 1.3;
          const p: V3 = [sunAt[0] + Math.cos(a1) * Math.cos(e) * r, sunAt[1] + Math.sin(e) * r, sunAt[2] + Math.sin(a1) * Math.cos(e) * r];
          s.st.dots.add(p, 0.012 + 0.02 * (1 - life), mix3([1, 0.85, 0.5], [1, 0.35, 0.08], life), 2.4 * k * Math.sin(Math.PI * life), 1);
        }
        for (let i = 0; i < 9; i++) {
          const ph = (t * 0.5 + i * 0.377) % 1;
          const ax = unit([Math.sin(i * 5.1), Math.cos(i * 3.3), Math.sin(i * 7.7 + 1)]);
          const sd = unit(cross(ax, [0.3, 0.9, 0.1]));
          const way = Array.from({ length: 13 }, (_, j) => { const x = (j / 12) * Math.PI; return add(sunAt, add(mul(ax, 0.40 + 0.55 * Math.sin(x) * ph), mul(sd, Math.cos(x) * 0.28))); });
          s.st.ribbons.strip(way, () => 0.045, () => mul([1, 0.5, 0.16], 1.4 * k * Math.sin(Math.PI * ph)), 4, i * 0.2, 0.5);
        }
        L.lamps.push({ p: sunAt, r: 1.0, col: mul(SUN, 15 * k + 14 * lit) });
        L.eye = sunAt;
        L.rays = 0.45 * k + 0.5 * lit;
        L.flash = 0.22 * pulse(t, 1.2, 0.05, 0.25);
        L.flashCol = [1, 0.8, 0.55];
      }
      if (t > G) {
        finale(s, set, t - G, lit, { beams: 0.65 });
        L.eye = sunAt;
      }
      s.quake = shakeOf(t, [[1.2, 0.012, 0.25], ...rings.map((r) => [r.lock, 0.014, 0.18] as const), [G, 0.012, 0.25]]);
      L.shake = clamp(s.quake.k * 14);
      air(s, 160, SUN, 0.5, 0.15, set.reach);
    };
  },
};

/** Aurora: night falls; curtains of light come down out of the sky and wind between the sectors, then draw together into a crown that bursts into gold. */
const aurora: WinFilm = {
  id: "aurora",
  total: 7.4,
  slam: 5.05,
  gold: 4.7,
  acts: [1.1, 3.6, 6.4],
  cam: () => [
    { t: 1.0, look: [0, 1.4, 0], az: 10, el: 15, far: 10.4 },
    { t: 2.4, look: [0, 1.5, 0], az: 40, el: 6, far: 8.4 },
    { t: 3.6, look: [0, 2.0, 0], az: 70, el: 5, far: 9.6 },
    { t: 4.7, look: [0, 2.3, 0], az: 92, el: 9, far: 12.2 },
    { t: 7.4, look: [0, 0.1, 0], az: 116, el: 18, far: 13.0 },
  ],
  sounds: (c) => {
    if (c(0.7)) snd("home-wave", 1);
    if (c(1.2)) snd("deep-swell", 0);
    if (c(2.5)) snd("world-wave", 0);
    if (c(3.7)) snd("jump-charge", -1);
    if (c(4.7)) (snd("world-dawn", 1), snd("deep-boom", -2));
  },
  make(set) {
    const G = 4.7;
    const N = 40;
    const R0 = set.reach;
    const point = (c: number, x: number, t: number): V3 => {
      // On the Field: three winding ways round it; as a crown: one ring above it.
      const a = c * 2.094 + x * 3.1 + 0.22 * t;
      const r = R0 * (0.62 + 0.40 * Math.sin(x * 5.2 + c * 1.7 + t * 0.55)) + 0.5 + 0.16 * Math.sin(x * 21 + t * 2.1);
      const g = ease(seg(t, 3.55, 4.6));
      const a1 = c * 2.094 + x * 2.094 + 0.9 * (t - 3.5);
      const r1 = 1.75 * Math.max(1, set.k) + 0.10 * Math.sin(x * 25 + t * 3);
      const down = 1 - easeOut(seg(t, 0.55 + c * 0.22, 1.9 + c * 0.22));
      const p = at(lerp(a, a1, g), lerp(r, r1, g), 0);
      return [p[0], 0.12 + 7 * down + 1.5 * g + 0.10 * Math.sin(x * 9 + t * 1.3 + c), p[2]];
    };
    return (s) => {
      const { t, look: L } = s;
      const lit = pulse(t, G, 0.05, 0.5);
      const g = ease(seg(t, 3.55, 4.6));
      const over = smooth(G + 0.4, G + 2.2, t);
      const GREEN: V3 = [0.12, 0.95, 0.72];
      const night = smooth(0.2, 1.1, t) * (1 - 0.6 * smooth(G, G + 0.6, t));
      L.keyCol = mul(L.keyCol, 1 - 0.72 * night);
      L.env = 1 - 0.35 * night;
      L.sky = 1 + 0.9 * night;
      L.edge = mix3(GREEN, CYAN, 0.35);
      L.rayCol = mix3(GREEN, GOLD, smooth(G - 0.1, G + 0.2, t));
      const show = smooth(0.5, 1.4, t);
      const sheets = [0, 1, 2].map((c) => Array.from({ length: N + 1 }, (_, i) => point(c, i / N, t)));
      board(s, [{ at: G, speed: 8, amp: 0.2 }], (tl) => {
        const gl = gilded(t, G, tl.d);
        let near = 9;
        for (const sh of sheets) for (let i = 0; i <= N; i += 2) near = Math.min(near, Math.hypot(sh[i]![0] - tl.x, sh[i]![2] - tl.z) + 0.5 * sh[i]![1]);
        const k = Math.exp(-near * near * 0.9) * (1 - g);
        const w = 0.09 * show * (1 - smooth(4, 4.6, t));
        return { d: [0, w * Math.sin(t * 2.4 + tl.x * 0.9 + tl.z * 0.6) + 0.10 * k, 0], q: spin([Math.cos(tl.x), 0, Math.sin(tl.z)], w * 0.6 * Math.sin(t * 2 + tl.d)), edge: Math.max(gl.edge, 0.25 * show + 2 * k), gold: gl.gold };
      });
      const H = lerp(3.4, 4.6, g) * (0.6 + 0.4 * show);
      const tone: V3 = mix3([1, 1, 1], [3, 1, 1], smooth(G - 0.15, G + 0.15, t));
      const K = show * (1 - 0.72 * over) * (1.15 + 0.9 * lit + 0.35 * g);
      sheets.forEach((sh, c) => {
        let along = c * 40;
        for (let i = 0; i < N; i++) {
          const [p, q] = [sh[i]!, sh[i + 1]!];
          const d = sub(q, p);
          const l = len(d) / 2;
          const x = (i + 0.5) / N;
          const end = lerp(Math.min(1, x * 8) * Math.min(1, (1 - x) * 8), 1, g);
          s.st.panels.add([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + H / 2, (p[2] + q[2]) / 2], mul(d, 0.5), [0, H / 2, 0], 9, along + l, l, mul(tone, 1.5), K * end * (0.75 + 0.25 * Math.sin(t * 1.7 + c * 2 + x * 6)), c * 0.31);
          along += 2 * l;
        }
        // The bright foot of the curtain, and its light on the ground.
        s.st.ribbons.strip(sh.map((p) => [p[0], p[1] + 0.12, p[2]] as V3), (x) => 0.16 * Math.min(1, (g + Math.sin(Math.PI * x)) * 2), (x) => mul(mix3(GREEN, GOLD, smooth(G - 0.1, G + 0.15, t)), 0.75 * K * lerp(Math.sin(Math.PI * x), 1, g)), 1, c * 0.33, 0.6);
        const m = sh[Math.floor(N * (0.5 + 0.35 * Math.sin(t * 0.9 + c * 2)))]!;
        L.lamps.push({ p: [m[0], m[1] + 0.8, m[2]], r: 0.9, col: mul(c === 1 ? mix3(GREEN, VIOLET, 0.6) : GREEN, 5.5 * show * (1 - g * 0.5) * (1 - over)) });
      });
      // Grains lifted along the curtains.
      const Rn = rng(31);
      for (let i = 0; i < 900 * s.q; i++) {
        const [c, x0, sp, w] = [Math.floor(Rn() * 3), Rn(), 0.4 + Rn(), Rn()];
        const life = (t * 0.3 * sp + w) % 1;
        const f = ((x0 + t * 0.05) % 1) * N;
        const j = Math.floor(f);
        const [p, q] = [sheets[c]![j]!, sheets[c]![j + 1]!];
        const e = f - j;
        const y = lerp(p[1], q[1], e) + life * H * 0.95;
        s.st.dots.add([lerp(p[0], q[0], e) + 0.16 * Math.sin(w * 40 + t * 2), y, lerp(p[2], q[2], e) + 0.16 * Math.cos(w * 50 + t * 2)], 0.010 + 0.014 * w, mix3(mix3(GREEN, [0.7, 0.3, 1], life), GOLD, smooth(G, G + 0.4, t)), 2.6 * K * Math.sin(Math.PI * life) * (0.5 + 0.5 * Math.sin(t * 5 + i)), 1);
      }
      // The crown: rays run together far above, then out.
      const top: V3 = [0, 9.5, 0];
      if (g > 0.2) for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU + 0.9 * (t - 3.5);
        const r = 1.75 * Math.max(1, set.k);
        const k = (g - 0.2) * (0.35 + 0.65 * Math.sin(i * 7.7 + t * 2.3) ** 2) * (1 - over) * (0.5 + 2 * lit);
        const p = at(a, r, 2.2);
        s.st.ribbons.strip([p, at(a, r * 0.75, 6), top], (x) => 0.34 * (1 - 0.7 * x), (x) => mul(mix3(mix3(GREEN, VIOLET, x), GOLD, smooth(G - 0.1, G + 0.15, t)), 0.32 * k * Math.sin(Math.PI * (0.15 + 0.85 * x))), 0);
      }
      const heart: V3 = [0, 2.6, 0];
      s.st.dots.add(heart, 1.6 + 1.8 * lit, mix3(GREEN, GOLD, smooth(4.3, G, t)), 0.8 * g * g * (1 - over) + 1.8 * lit, 0);
      if (t > G) {
        const u = t - G;
        sparks(s, { n: 420, seed: 77, time: u, from: heart, v: (R) => { const a = R() * TAU; const e = (R() - 0.35) * 1.8; const v = 2 + 5 * R(); return [Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + 1.5, Math.sin(a) * Math.cos(e) * v]; }, col: mix3(GOLD, WHITE, 0.4), cool: GREEN, life: 2.4, g: 2.2, drag: 1.3, k: 0.7, trail: 0.07 });
        ring(s, heart, 0.6 + 9 * easeOut(clamp(u / 1.3)), 0.14, mix3(GOLD, GREEN, 0.25), 1.4 * (1 - clamp(u / 1.3)), 0.1);
        finale(s, set, u, lit, { beams: 0.55 });
        L.eye = heart;
      } else L.eye = heart;
      L.rays = 0.35 * g * (1 - over) + 0.6 * lit;
      L.lamps.push({ p: heart, r: 1.2, col: mul(mix3(GREEN, GOLD, smooth(4.4, G, t)), 9 * g * (1 - 0.7 * over)) });
      s.quake = shakeOf(t, [[G, 0.014, 0.35]]);
      L.shake = clamp(s.quake.k * 10);
      air(s, 220, mix3(GREEN, WHITE, 0.4), 0.7, -0.08, R0);
    };
  },
};

/** Circuit Trace: a pulse runs through the gutters between the sectors; each one it closes switches on and grows its machines, until the whole board starts its core. */
const circuitTrace: WinFilm = {
  id: "circuitTrace",
  total: 7.3,
  slam: 4.95,
  gold: 4.5,
  acts: [1.0, 3.45, 6.3],
  cam: (set) => {
    const F = set.from;
    const a = (Math.atan2(away(set)[0], away(set)[2]) * 180) / Math.PI * 0.3;
    return [
      { t: 0.95, look: [(F.x / set.k) * 0.8, 0.1, (F.z / set.k) * 0.8], az: a + 12, el: 26, far: 6.4 },
      { t: 1.9, look: [(F.x / set.k) * 0.3, 0.2, (F.z / set.k) * 0.3], az: a + 40, el: 12, far: 5.4 },
      { t: 3.1, look: [0, 0.5, 0], az: a + 72, el: 9, far: 7.4 },
      { t: 4.5, look: [0, 1.7, 0], az: a + 104, el: 9, far: 10.6 },
      { t: 7.3, look: [0, -0.7, 0], az: a + 130, el: 22, far: 12.0 },
    ];
  },
  sounds: (c) => {
    if (c(1.0)) (snd("chart-charge", -1), snd("deep-drop", -5));
    if (c(1.7)) snd("claim-build", -3);
    if (c(2.6)) snd("claim-build", -2);
    if (c(3.45)) snd("deep-swell", 1);
    if (c(4.5)) (snd("sky-beam", 2), snd("deep-boom", -1));
  },
  make(set) {
    const { b } = set;
    // The corners of the sectors, joined where they touch.
    const V: { p: V3; to: number[]; at: number }[] = [];
    const corner = (x: number, z: number): number => {
      let i = V.findIndex((v) => Math.hypot(v.p[0] - x, v.p[2] - z) < 0.2);
      if (i < 0) i = V.push({ p: [x, -0.03, z], to: [], at: 99 }) - 1;
      return i;
    };
    const edges = new Map<string, [number, number]>();
    const sides = set.tiles.map((tl) => Array.from({ length: 6 }, (_, k) => {
      const [p, q] = [0, 1].map((j) => { const a = ((k + j) / 6) * TAU + Math.PI / 6; return corner(tl.x + Math.cos(a), tl.z + Math.sin(a)); }) as [number, number];
      const key = p < q ? `${p}-${q}` : `${q}-${p}`;
      if (!edges.has(key)) (edges.set(key, p < q ? [p, q] : [q, p]), V[p]!.to.push(q), V[q]!.to.push(p));
      return key;
    }));
    const F = set.from;
    const START = 1.0;
    const steps = (from: number[]) => { const seen = new Map(from.map((i) => [i, 0])); const line = [...from]; for (let i = 0; i < line.length; i++) for (const j of V[line[i]!]!.to) if (!seen.has(j)) (seen.set(j, seen.get(line[i]!)! + 1), line.push(j)); return seen; };
    const seen = steps([0, 1, 2, 3, 4, 5].map((k) => corner(F.x + Math.cos((k / 6) * TAU + Math.PI / 6), F.z + Math.sin((k / 6) * TAU + Math.PI / 6))));
    // A part that touches nothing is reached through the dark, a little later.
    const far = Math.max(1, ...seen.values());
    V.forEach((v, i) => (v.at = START + 0.25 + (2.0 * (seen.get(i) ?? far + 1 + (i % 3))) / (far + 1)));
    const span = 2.0 / (far + 1);
    const done = sides.map((ks) => Math.max(...ks.map((k) => { const [p, q] = edges.get(k)!; return Math.max(V[p]!.at, V[q]!.at); })) + 0.05);
    const way = [...edges.values()].map(([p, q], i) => ({ a: V[p]!, b: V[q]!, i }));
    const R = rng(71);
    const towns = set.tiles.map((tl, n) => {
      const c: V3 = [tl.x, 0, tl.z];
      let id = -1;
      const put = (s0: Solid) => { const s1 = moved(s0, (p) => add(p, c)); if (id < 0) id = b.add(s1, 80, c); else b.onto(id, s1); };
      const mid = tl === set.own;
      const K = mid ? 0 : 7;
      put(bevel(prism(6, 0.34, 0.30, 0, 0.05, MAT.metal, Math.PI / 6), 0.01));
      if (!mid) {
        const h = 0.5 + 0.55 * R();
        put(bevel(prism(6, 0.13, 0.10, 0.05, h, MAT.metal), 0.012));
        put(prism(6, 0.075, 0.05, h, h + 0.10, MAT.glow));
        for (const y of [0.45, 0.75]) put(prism(6, 0.135 - 0.03 * y, 0.135 - 0.03 * y, h * y, h * y + 0.022, MAT.glow));
      }
      for (let i = 0; i < K; i++) {
        const a = (i / K) * TAU + R() * 0.5 + n;
        const r = 0.36 + 0.16 * R();
        const h = 0.10 + 0.42 * R() * R();
        const w = 0.05 + 0.05 * R();
        const go = (s0: Solid) => moved(s0, (p) => [p[0] * Math.cos(a) - p[2] * Math.sin(a) + Math.cos(a) * r, p[1], p[0] * Math.sin(a) + p[2] * Math.cos(a) + Math.sin(a) * r]);
        put(go(bevel(prism(4, w * 1.4, w * 1.25, 0, h, MAT.metal, Math.PI / 4), 0.007)));
        put(go(moved(prism(4, 0.012, 0.012, 0.02, h * 0.92, MAT.glow), (p) => [p[0] - w, p[1], p[2]])));
        put(go(prism(4, w * 0.5, w * 0.35, h, h + 0.015, MAT.glow, Math.PI / 4)));
      }
      return { id, c, tl, n };
    });
    // The core: rings of plates one over the other, each turning its own way.
    const core = Array.from({ length: 7 }, (_, i) => {
      const r = 0.46 - 0.035 * i;
      const id = b.add(bevel(prism(6, r, r - 0.05, 0, 0.17, MAT.metal), 0.014), 95, [0, 0, 0]);
      b.onto(id, prism(6, r * 0.8, r * 0.8, 0.17, 0.23, MAT.glow));
      for (let j = 0; j < 6; j++) b.onto(id, moved(prism(4, 0.03, 0.022, 0.02, 0.15, MAT.trim, Math.PI / 4), (p) => { const a = (j / 6) * TAU + Math.PI / 6; return [p[0] + Math.cos(a) * (r + 0.01), p[1], p[2] + Math.sin(a) * (r + 0.01)]; }));
      return id;
    });
    const O = set.own;
    const G = 4.5;
    return (s) => {
      const { t, look: L } = s;
      const lit = pulse(t, G, 0.04, 0.5);
      const COL: V3 = [0.08, 0.85, 0.95];
      const col = mix3(COL, GOLD, smooth(G - 0.08, G + 0.15, t));
      board(s, [{ at: G, speed: 9, amp: 0.15 }], (tl) => {
        const n = set.tiles.indexOf(tl);
        const u = t - done[n]!;
        const g = gilded(t, G, tl.d);
        return { d: [0, u > 0 ? 0.10 * (1 - Math.exp(-u * 9) * Math.cos(u * 20)) * (1 - smooth(G + 0.5, G + 1.2, t)) : 0, 0], edge: Math.max(g.edge, u > 0 ? 0.55 + 2.6 * Math.exp(-u * 4) : 0), gold: g.gold };
      });
      L.edge = COL;
      L.veinCol = col;
      L.rayCol = col;
      for (const e of way) {
        const [p, q] = e.a.at <= e.b.at ? [e.a, e.b] : [e.b, e.a];
        const both = Math.abs(p.at - q.at) < 0.01;
        const u = (t - p.at) / span;
        if (u <= 0) continue;
        const x = clamp(u);
        const hot = Math.exp(-Math.max(0, t - p.at - span) * 2.2);
        const k = (0.5 + 1.5 * hot + 0.9 * lit) * (1 - 0.45 * smooth(G + 1, G + 2, t));
        const line = (a: V3, c: V3, y = 0): V3[] => [add(a, [0, y, 0]), add(mul(add(a, c), 0.5), [0, y, 0]), add(c, [0, y, 0])];
        const head = add(p.p, mul(sub(q.p, p.p), both ? x / 2 : x));
        const run = (a: V3, c: V3) => {
          s.st.ribbons.strip(line(a, c), () => 0.10, () => mul(col, k), 4, e.i * 0.13, 1.2);
          s.st.ribbons.strip(line(a, c, 0.03), () => 0.028, () => mul(mix3(col, WHITE, 0.5), k * 1.5), 0);
        };
        run(p.p, head);
        if (both) run(q.p, add(q.p, mul(sub(p.p, q.p), x / 2)));
        if (x < 1) {
          s.st.dots.add(head, 0.34, col, 1.5, 0);
          s.st.dots.add(head, 0.09, WHITE, 3.4, 1);
        }
        sparks(s, { n: 10, seed: 500 + e.i, time: t - p.at - span, from: q.p, v: (Rr) => { const a = Rr() * TAU; return [Math.cos(a) * 1.4 * Rr(), 1 + 2.6 * Rr(), Math.sin(a) * 1.4 * Rr()]; }, col: mix3(COL, WHITE, 0.6), cool: COL, life: 0.7, k: 0.7 });
        // Packets of data along what is lit.
        if (u > 1) for (let j = 0; j < 2; j++) { const y = (t * 1.5 + e.i * 0.37 + j * 0.5) % 1; const c = add(p.p, mul(sub(q.p, p.p), e.i % 2 ? y : 1 - y)); s.st.dots.add([c[0], 0.03, c[2]], 0.035, WHITE, 2 * k * Math.sin(Math.PI * y), 1); }
      }
      let last = { u: 9, c: [0, 0, 0] as V3 };
      for (const w of towns) {
        const u = t - done[w.n]!;
        const rise = clamp(u / 0.75);
        const k = u > 0 ? 1 - Math.exp(-rise * 6) * Math.cos(rise * 10) : 0;
        const away0 = smooth(G + 0.45, G + 1.35, t);
        s.st.table.set(w.id, w.c, [0, 0.1, 0], spin([0, 1, 0], (1 - easeOut(rise)) * 1.2), Math.max(0, k * (1 - away0)), 0, 0, 0, 0.35 + 2.4 * Math.exp(-Math.max(0, u) * 3) + 0.4 * smooth(3.4, G, t) + 1.4 * lit);
        if (u > 0 && u < last.u) last = { u, c: w.c };
        if (u > 0 && u < 0.7) flatPanel(s, add(w.c, [0, 0.14, 0]), 1.15, 1, easeOut(u / 0.7), 0, COL, 1.1 * (1 - u / 0.7));
        // Each sector sends its power to the core.
        const pw = smooth(3.4 + 0.1 * w.tl.d, 3.8 + 0.1 * w.tl.d, t) * (1 - smooth(G + 0.1, G + 0.7, t));
        if (pw > 0.01 && w.tl !== O) {
          const a: V3 = [w.c[0], 0.75, w.c[2]];
          const c: V3 = [O.x, 1.5, O.z];
          const m = add(mul(add(a, c), 0.5), [0, 1.1, 0]);
          s.st.ribbons.strip(Array.from({ length: 12 }, (_, i) => { const x = i / 11; return add(add(mul(a, (1 - x) ** 2), mul(m, 2 * x * (1 - x))), mul(c, x * x)); }), () => 0.10, () => mul(col, 0.8 * pw), 1, w.n * 0.17, 0.8);
        }
      }
      if (last.u < 1) L.lamps.push({ p: add(last.c, [0, 1.0, 0]), r: 0.4, col: mul(COL, 9 * Math.exp(-last.u * 3)) });
      const up = easeOut(seg(t, 3.3, 4.2)) * (1 - smooth(G + 0.9, G + 1.7, t));
      core.forEach((id, i) => {
        const y = 0.12 + i * (0.05 + 0.30 * up) * up;
        s.st.table.set(id, [0, 0, 0], [O.x, y - 0.1, O.z], spin([0, 1, 0], (i % 2 ? -1 : 1) * (t - 3.3) * (1.6 + 0.3 * i) * smooth(3.3, 4.2, t)), up > 0.01 ? up : 0, 0, 0, 0, 0.6 + 1.4 * smooth(3.6, G, t) + 2 * lit);
      });
      const c0: V3 = [O.x, 1.45, O.z];
      if (up > 0) {
        L.lamps.push({ p: c0, r: 0.9, col: mul(col, 10 * up) });
        s.st.dots.add(c0, 1.7, col, 0.6 * up, 0);
        for (let i = 0; i < 3; i++) ring(s, [O.x, 0.5 + i * 0.75, O.z], 0.75 + 0.12 * Math.sin(t * 3 + i * 2), 0.10, i === 1 ? VIOLET : col, 0.8 * up, i * 0.3);
        for (let i = 0; i < 4; i++) lightning(s, [O.x, 2.4, O.z], add([O.x, 0.3, O.z], at(i * 1.57 + Math.floor(t * 9), 0.7, 0)), { seed: i, col, k: 0.6 * up * (1 - smooth(G, G + 0.3, t)), wide: 0.04, jag: 0.2 });
      }
      if (t > G) {
        const jet = (1 - smooth(G + 0.9, G + 1.7, t)) * easeOut(clamp((t - G) / 0.12));
        s.st.ribbons.strip([[O.x, 2.2, O.z], [O.x, 8, O.z], [O.x, 40, O.z]], () => 0.85 * jet, () => mul(col, 1.3 * jet), 2, 0.2, 1);
        const Rn = rng(3);
        for (let i = 0; i < 300 * s.q; i++) { const [a, r, sp] = [Rn() * TAU, 0.3 + 0.7 * Rn(), 3 + 5 * Rn()]; const y = 2 + ((t * sp + Rn() * 12) % 12); s.st.ribbons.strip([[O.x + Math.cos(a) * r, y - 0.3, O.z + Math.sin(a) * r], [O.x + Math.cos(a) * r, y, O.z + Math.sin(a) * r]], () => 0.012, () => mul(mix3(col, WHITE, 0.4), 2.6 * jet), 0); }
        finale(s, set, t - G, lit, { beams: 0.7 });
        L.eye = c0;
        L.rays = 0.7 * jet;
      }
      s.quake = shakeOf(t, [[START, 0.006, 0.2], ...done.filter((_, i) => i % 2 === 0).map((x) => [x, 0.004, 0.1] as const), [G, 0.024, 0.3]]);
      L.shake = clamp(s.quake.k * 14);
      const a0 = pulse(t, START, 0.05, 0.3);
      s.st.dots.add([F.x, 0.1, F.z], 1.6, COL, 1.5 * a0, 0);
      if (t > START && t < START + 0.7) ring(s, [F.x, 0.06, F.z], 1.05 * easeOut(seg(t, START, START + 0.28)), 0.12, COL, 1.8 * (1 - seg(t, START, START + 0.7)), 0.5);
      L.lamps.push({ p: [F.x, 0.8, F.z], r: 0.4, col: mul(COL, 10 * a0) });
      air(s, 160, col, 0.6, 0.18, set.reach);
    };
  },
};

/** The capital ship as one solid of the stage, `k` its size (hull.ts of the intro). */
export function putShip(set: Pick<WinSet, "b">, k: number): { id: number; nozzles: { p: V3; r: number }[] } {
  const ship = buildHull();
  const id = set.b.pieces.length;
  set.b.pieces.push({ c: [0, 0, 0], r: 9.6 * k, part: 99 });
  const D = ship.data;
  const out = set.b.data;
  for (let o = 0; o < ship.count * SHIP_STRIDE; o += SHIP_STRIDE) {
    const m = Math.round(D[o + 13]!);
    const grey = ((D[o + 10]! + D[o + 11]! + D[o + 12]!) / 3) * 0.5;
    const [e, mat] = m === SHIP.light ? [2 + Math.min(0.6, 0.2 + grey) + (D[o + 12]! > D[o + 10]! ? 1 : 0), MAT.hull] : m === SHIP.throat ? [3.03 + (D[o + 11]! > 0 ? 0.6 : 0.45 * D[o + 10]! ** 1.6), MAT.hull] : m === SHIP.bell || m === SHIP.bare ? [9, MAT.metal] : [Math.min(1.2, grey * (m === SHIP.dark ? 0.7 : 1)), MAT.hull];
    out.push(D[o]! * k, D[o + 1]! * k, D[o + 2]! * k, D[o + 3]!, D[o + 4]!, D[o + 5]!, e, mat, id);
  }
  return { id, nozzles: ship.nozzles.map((n) => ({ p: mul(n.p, k), r: n.r * k })) };
}
/** A turn that points the ship (its bow along x) along `f`, its deck towards `up`, rolled by `roll`. */
export function headed(f: V3, roll: number): Q4 {
  const x = unit(f);
  const z = unit(cross(x, [0, 1, 0]));
  const y = cross(z, x);
  const m = [[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]] as const;
  const w = Math.sqrt(Math.max(0, 1 + m[0][0] + m[1][1] + m[2][2])) / 2;
  const q: Q4 = w > 0.02 ? [(m[2][1] - m[1][2]) / (4 * w), (m[0][2] - m[2][0]) / (4 * w), (m[1][0] - m[0][1]) / (4 * w), w] : [0, 1, 0, 0];
  return mulQ(spin(x, roll), q);
}
/** Through [time, value…] marks without a jerk. */
export const track = (keys: readonly (readonly number[])[]) => (t: number): number[] => {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1]![0]!) i++;
  const [a, b] = [keys[i]!, keys[i + 1]!];
  const p = keys[i - 1];
  const n = keys[i + 2];
  const h = b[0]! - a[0]!;
  const u = clamp((t - a[0]!) / h);
  return a.slice(1).map((v0, j) => {
    const v1 = b[j + 1]!;
    const s = (v1 - v0) / h;
    const m0 = p ? (v1 - p[j + 1]!) / (b[0]! - p[0]!) : s;
    const m1 = n ? (n[j + 1]! - v0) / (n[0]! - a[0]!) : s;
    const [u2, u3] = [u * u, u * u * u];
    return v0 * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + v1 * (3 * u2 - 2 * u3) + m1 * h * (u3 - u2);
  });
};

/** Flyover: the capital ship comes over the watcher's head, low across the whole Field, its lights washing over every sector; then it stands on its drives and climbs away with a crack that shakes the board. */
const flyover: WinFilm = {
  id: "flyover",
  total: 7.5,
  slam: 5.15,
  gold: 4.5,
  acts: [1.2, 3.3, 6.5],
  cam: () => [
    { t: 0.95, look: [0, 1.0, 0], az: 24, el: 7, far: 9.2 },
    { t: 1.9, look: [0, 2.0, 0], az: 29, el: 3, far: 9.6 },
    { t: 2.8, look: [0, 1.9, 0], az: 36, el: 3.5, far: 9.8 },
    { t: 3.9, look: [0, 3.0, 0], az: 40, el: 2, far: 11.0, lens: 0.9 },
    { t: 4.7, look: [0, 3.0, 0], az: 44, el: 6, far: 12.0, lens: 0.9 },
    { t: 7.5, look: [0, -0.9, 0], az: 64, el: 24, far: 11.8 },
  ],
  sounds: (c) => {
    if (c(0.9)) snd("ship-descend", 1);
    if (c(1.7)) (snd("deep-swell", 2), snd("deep-drop", -2));
    if (c(3.3)) snd("jump-charge", 1);
    if (c(4.5)) (snd("chart-jump", 2), snd("deep-boom"));
  },
  make(set) {
    const K = 0.62;
    const ship = putShip(set, K);
    const az = (27 * Math.PI) / 180;
    const f: V3 = [-Math.sin(az), 0, -Math.cos(az)];
    const G = 4.5;
    // Along its way, height, roll.
    const go = track([[0.5, -44, 9.5, 0.1], [1.25, -19, 4.6, 0.12], [1.9, -5.5, 3.0, 0.05], [2.6, 2.8, 2.7, -0.04], [3.3, 10.5, 4.2, -0.2], [3.9, 15.5, 8.2, -0.7], [4.5, 18.5, 13.5, -1.4], [5.1, 21, 34, -2.4], [6, 24, 120, -3]]);
    const place = (t: number): V3 => { const [a, y] = go(t) as [number, number]; return add(mul(f, a), [0, y, 0]); };
    const N = ship.nozzles;
    return (s) => {
      const { t, look: L } = s;
      const lit = pulse(t, G, 0.04, 0.5);
      const P = place(t);
      const nose = unit(sub(place(t + 0.03), place(t - 0.03)));
      const roll = go(t)[2]!;
      const q = headed(nose, roll);
      const here = t > 0.5 && t < 5.6;
      const WARM: V3 = [1, 0.86, 0.66];
      const ION: V3 = [0.22, 0.66, 1];
      const boost = smooth(3.1, 3.7, t) * (1 - smooth(5.0, 5.5, t));
      const along = P[0] * f[0] + P[2] * f[2];
      s.st.table.set(ship.id, [0, 0, 0], P, q, here ? 1 : 0);
      const wake = 8.8 * K;
      board(s, [{ at: G, speed: 10, amp: 0.42 }], (tl) => {
        const d = tl.x * f[0] + tl.z * f[2];
        const w = Math.abs(tl.x * f[2] - tl.z * f[0]);
        const g = gilded(t, G, tl.d);
        // Pressed down under the hull, thrown about in the wash of the drives.
        const under = Math.exp(-(((d - along) / 2.6) ** 2)) * Math.exp(-((w / 3.4) ** 2));
        const past = along - wake - d;
        const wash = past > 0 ? Math.exp(-past * 0.22) * smooth(0, 1, past) * smooth(1.5, 2, t) * (1 - smooth(3.6, 4.4, t)) : 0;
        const seen = smooth(-3, 0, along + 4 - d);
        return { d: [0, -0.16 * under + 0.10 * wash * Math.sin(t * 23 + d * 2), 0], q: spin([f[2], 0, -f[0]], 0.10 * wash * Math.sin(t * 19 + d * 1.7)), edge: Math.max(g.edge, 0.55 * seen + 2.2 * under), gold: g.gold };
      });
      L.edge = CYAN;
      L.veinCol = ION;
      L.rayCol = ION;
      L.cover = Math.max(L.cover, set.reach + 3);
      if (here) {
        // Belly lights sweeping the sectors.
        [-3.2, 0.4, 3.6].forEach((x, i) => {
          const a = add(P, rot(q, [x, -0.42, 0]));
          const down = rot(q, [0.06, -1, i === 1 ? 0 : (i - 1) * 0.12]);
          const l = (a[1] - 0.05) / Math.max(0.2, -down[1]);
          const k = smooth(1.0, 1.5, t) * (1 - smooth(3.2, 3.8, t));
          const g = add(a, mul(down, Math.min(l, 9)));
          if (k > 0) {
            for (let j = -3; j <= 3; j++) {
              const e = add(g, rot(q, [0, 0, j * 0.30]));
              s.st.ribbons.strip([a, mul(add(a, e), 0.5), e], () => 0.30, (u) => mul(WARM, 0.10 * k * (1 - 0.6 * u)), 0);
            }
            s.st.dots.add(a, 0.26, WARM, 1.6 * k, 0);
            if (l < 6 && set.floor(g[0], g[2])) flatPanel(s, [g[0], 0.03, g[2]], 1.5, 2, 0, 0.5, WARM, 0.8 * k);
            if (i < 2) L.lamps.push({ p: [g[0], 1.1, g[2]], r: 0.8, col: mul(WARM, 7 * k * smooth(7, 3, l)) });
          }
        });
        // The drives.
        const back = rot(q, [-1, 0, 0]);
        for (const [i, n] of N.entries()) {
          const p = add(P, rot(q, n.p));
          // Looked at straight from behind, the plume is a glow, not a bar.
          const face = Math.abs(back[0] * (s.eye[0] - p[0]) + back[1] * (s.eye[1] - p[1]) + back[2] * (s.eye[2] - p[2])) / Math.max(0.1, len(sub(s.eye, p)));
          const show = 1 - smooth(0.86, 0.98, face);
          const big = n.r / K;
          const l = (0.9 + 1.0 * big) * (1 + 2.6 * boost + 6 * lit) * (0.93 + 0.07 * Math.sin(t * 50 + i));
          s.st.ribbons.strip([p, add(p, mul(back, l * 0.4)), add(p, mul(back, l))], (u) => n.r * (1.7 - 0.7 * u), (u) => mul(ION, show * (0.75 + 0.8 * boost) * (1 - u) ** 1.1), 2, i * 0.2, 1);
          s.st.dots.add(p, n.r * 3.0, ION, 0.35 + 0.5 * boost + 0.3 * show, 0);
          s.st.dots.add(p, n.r * 1.1, WHITE, 0.4 + 1.4 * show, 0);
        }
        const tail = add(P, rot(q, [-9 * K, 0, 0]));
        L.lamps.push({ p: tail, r: 0.8, col: mul(ION, 9 + 16 * boost) });
        // Grains blown back over the board.
        const Rn = rng(17);
        for (let i = 0; i < 700 * s.q; i++) {
          const [w, y, sp, ph, z] = [(Rn() - 0.5) * 2, Rn(), 0.6 + Rn(), Rn(), Rn()];
          const x = (t * sp * 1.3 + ph) % 1;
          const a = add(tail, mul(f, -x * 11));
          const side = w * (1.0 + 3 * x);
          const p: V3 = [a[0] + f[2] * side, Math.max(0.05, lerp(tail[1], 0.4 + 1.6 * y, Math.min(1, x * 2.2))), a[2] - f[0] * side];
          const k = Math.sin(Math.PI * x) * smooth(1.2, 1.8, t) * (1 - smooth(3.4, 4.2, t));
          const by = smooth(2.5, 5.5, len(sub(p, s.eye)));
          if (k * by > 0.02) s.st.ribbons.strip([add(p, mul(f, -0.26 * sp)), p], () => 0.007 + 0.005 * z, () => mul(mix3(ION, WHITE, z), 2.6 * k * by), 0);
        }
        L.eye = tail;
        L.rays = 0.25 + 0.4 * boost;
      }
      // The two trails of its climb fade as she goes.
      for (const side of [-1, 1]) {
        const pts: V3[] = [];
        for (let i = 0; i <= 48; i++) {
          const x = lerp(2.4, Math.min(t, 5.4), i / 48);
          const c = place(x);
          const r = go(x)[2]!;
          pts.push(add(c, rot(headed(unit(sub(place(x + 0.03), place(x - 0.03))), r), [-8.6 * K, 0.1, side * 1.35])));
        }
        const k = smooth(2.5, 3.2, t) * (1 - smooth(4.4, 5.4, t));
        if (k > 0.01) {
          const c = mix3(ION, GOLD, smooth(G, G + 1, t));
          s.st.ribbons.strip(pts, (x) => 0.34 - 0.22 * x, (x) => mul(c, 0.20 * k * (0.1 + 0.9 * x)), 0);
          s.st.ribbons.strip(pts, (x) => 0.10 - 0.05 * x, (x) => mul(mix3(c, WHITE, 0.3), 0.55 * k * (0.1 + 0.9 * x)), 4, side * 0.2, 0.2);
        }
      }
      if (t > G) {
        const u = t - G;
        const c = place(G);
        ring(s, c, 0.6 + 13 * easeOut(clamp(u / 1.1)), 0.10, ION, 2 * (1 - clamp(u / 1.1)), 0.1, unit(sub(place(G + 0.03), place(G - 0.03))));
        ring(s, c, 0.4 + 7 * easeOut(clamp(u / 0.9)), 0.12, mix3(ION, WHITE, 0.4), 1.6 * (1 - clamp(u / 0.9)), 0.6, unit(sub(place(G + 0.03), place(G - 0.03))));
        s.st.dots.add(c, 6, ION, 1.6 * Math.exp(-u * 5), 0);
        finale(s, set, u, lit);
        thud(s, [set.from.x, 0, set.from.z], u, 1.4, GOLD, 5);
        plume(s, { n: 44, seed: 3, time: u, from: [0, 0, 0], life: 2, rise: 0.7, size: 0.55, spread: set.reach * 0.9, col: DARK, thick: 0.35 });
      }
      const near = Math.exp(-((along / 9) ** 2)) * (here ? 1 : 0) * smooth(1, 1.5, t);
      const qk = shakeOf(t, [[G, 0.045, 0.35]]);
      const rum = 0.0052 * near + 0.004 * boost * (t < G ? 1 : 0);
      s.quake = { x: qk.x + rum * Math.sin(t * 73), y: qk.y + rum * Math.cos(t * 61), k: qk.k };
      L.shake = clamp(qk.k * 12);
      air(s, 150, ION, 0.5, 0.2, set.reach);
    };
  },
};

export const WIN_C = [armillary, aurora, circuitTrace, flyover];
