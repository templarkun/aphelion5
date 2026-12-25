/**
 * The high-detail wins, second part (designer 2026-12-25): Beacon Spiral, Resonance, Murmuration and
 * Singularity.
 */

import { playCelebrationSound as snd } from "../../briefing/soundHooks.js";
import { add, air, at, board, clamp, CYAN, DARK, ease, easeOut, flatPanel, GOLD, inflow, lean, len, lerp, lightning, mix3, mul, mulQ, plume, pulse, Q0, ring, rng, seg, shakeOf, smooth, spin, sparks, sub, TAU, unit, upTo, VIOLET, WHITE, type Shot, type Tile, type V3 } from "./film.js";
import { ball, bevel, MAT, moved, prism } from "./solid.js";
import type { Q4 } from "./stage.js";
import { away, finale, thud } from "./winA.js";
import { gilded, type WinFilm } from "./win.js";

/** A great beam from above to `p`: core, sheath, falling grains, its light on the ground. */
function beam(s: Shot, p: V3, top: V3, k: number, col: V3, wide: number, seed: number, grains = 60): void {
  if (k <= 0.01) return;
  const m = mul(add(p, top), 0.5);
  s.st.ribbons.strip([p, m, top], () => wide * (0.6 + 0.4 * k), () => mul(col, k), 2, seed * 0.17, 1);
  s.st.ribbons.strip([p, m, top], () => wide * 2.2, (x) => mul(col, 0.16 * k * (1 - 0.6 * x)), 0);
  s.st.dots.add(add(p, [0, 0.06, 0]), wide * 2.6, col, 0.9 * k, 0);
  s.st.dots.add(add(p, [0, 0.06, 0]), wide * 0.9, WHITE, 1.6 * k, 0);
  const R = rng(seed + 40);
  const d = sub(p, top);
  const L = len(d);
  const u = unit(d);
  for (let i = 0; i < grains * s.q; i++) {
    const [a, r, sp, ph] = [R() * TAU, wide * (0.3 + 1.1 * R()), 0.6 + R(), R()];
    const x = L - Math.min(9, L) + (((s.t * sp * 5 + ph * 9) % 9) / 9) * Math.min(9, L);
    const c = add(add(top, mul(u, x)), [Math.cos(a + x * 1.4) * r, 0, Math.sin(a + x * 1.4) * r]);
    s.st.ribbons.strip([add(c, mul(u, -0.3)), c], () => 0.009, () => mul(mix3(col, WHITE, 0.5), 2.6 * k), 0);
  }
}

/** Beacon Spiral: beams from orbit nail the sectors one after another, in a spiral from the edge to the middle; then all of them swing together into one pillar of golden light. */
const beaconSpiral: WinFilm = {
  id: "beaconSpiral",
  total: 7.3,
  slam: 4.95,
  gold: 4.5,
  acts: [1.0, 3.55, 6.3],
  cam: () => [
    { t: 0.95, look: [0, 0.6, 0], az: 18, el: 26, far: 10.5 },
    { t: 2.0, look: [0, 1.2, 0], az: 44, el: 9, far: 8.6 },
    { t: 3.3, look: [0, 1.6, 0], az: 82, el: 6, far: 8.2 },
    { t: 4.5, look: [0, 2.2, 0], az: 112, el: 8, far: 11.6 },
    { t: 7.3, look: [0, -0.6, 0], az: 140, el: 21, far: 12.6 },
  ],
  sounds: (c, set) => {
    const n = Math.min(6, set.tiles.length);
    for (let i = 0; i < n; i++) if (c(1.05 + (2.2 * i) / n)) snd("sky-beam", -4 + i * 0.5);
    if (c(1.05)) snd("deep-drop", -4);
    if (c(3.5)) snd("deep-swell");
    if (c(4.5)) (snd("forge-ignite"), snd("deep-boom", -1));
  },
  make(set) {
    const list = [...set.tiles].sort((a, b) => Math.round(b.d / 1.6) - Math.round(a.d / 1.6) || Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));
    const N = list.length;
    const hit = new Map(list.map((tl, i) => [tl.id, 1.05 + (2.2 * i) / Math.max(1, N - 1)]));
    const G = 4.5;
    // A small receiver opens on each sector the moment it is struck.
    const cups = list.map((tl) => {
      const c: V3 = [tl.x, 0, tl.z];
      const petals = Array.from({ length: 3 }, (_, j) => {
        const a = (j / 3) * TAU + Math.PI / 6;
        const hinge = add(c, at(a, 0.24, 0.05));
        const go = (s0: ReturnType<typeof prism>) => moved(s0, (p) => { const r = 0.24 + p[1]; return add(c, [Math.cos(a) * r - Math.sin(a) * p[2] * (1 - p[1] * 1.1), 0.05 + p[0], Math.sin(a) * r + Math.cos(a) * p[2] * (1 - p[1] * 1.1)]); });
        const id = set.b.add(go(bevel(prism(4, 0.16, 0.15, 0, 0.42, MAT.metal, Math.PI / 4), 0.01)), 90, hinge);
        return { id, hinge, a };
      });
      const id = set.b.add(moved(bevel(prism(6, 0.26, 0.2, -0.3, 0.09, MAT.metal), 0.012), (p) => add(p, c)), 90, c);
      set.b.onto(id, moved(prism(6, 0.12, 0.10, 0.09, 0.12, MAT.glow), (p) => add(p, c)));
      return { tl, c, id, petals };
    });
    return (s) => {
      const { t, look: L } = s;
      const lit = pulse(t, G, 0.04, 0.5);
      const COL: V3 = [0.16, 0.66, 1];
      const join = ease(seg(t, 3.55, 4.45));
      const fall = smooth(5.5, 6.4, t);
      board(s, [{ at: G, speed: 9, amp: 0.3 }], (tl) => {
        const u = t - hit.get(tl.id)!;
        const g = gilded(t, G, tl.d);
        return { d: [0, u > 0 ? -0.34 * Math.exp(-u * 4.5) * Math.cos(u * 12) : 0, 0], q: u > 0 ? lean(tl, 0.10 * Math.exp(-u * 4) * Math.sin(u * 15)) : Q0, edge: Math.max(g.edge, u > 0 ? 0.6 + 2.8 * Math.exp(-u * 4) : 0), gold: g.gold };
      });
      const col = mix3(COL, GOLD, smooth(G - 0.15, G + 0.1, t));
      L.edge = COL;
      L.veinCol = col;
      L.rayCol = col;
      const lamps: [number, V3][] = [];
      cups.forEach((c, i) => {
        const T0 = hit.get(c.tl.id)!;
        const u = t - T0;
        const open = easeOut(clamp((u + 0.05) / 0.4)) * (1 - fall);
        const show = u > -0.05 && open > 0.01 ? 1 : 0;
        const y = -0.34 * (u > 0 ? Math.exp(-u * 4.5) * Math.cos(u * 12) : 0) - 0.3 * (1 - open);
        s.st.table.set(c.id, c.c, [0, y, 0], Q0, show, 0, 0, 0, 0.4 + 2 * Math.exp(-Math.max(0, u) * 3) + lit);
        for (const p of c.petals) s.st.table.set(p.id, p.hinge, [0, y, 0], spin([Math.sin(p.a), 0, -Math.cos(p.a)], lerp(1.75, -0.75, open) * -1 - 1.0), show);
        if (u <= 0) return;
        // Struck: great for a moment, then a steady shaft that leans in and joins the rest.
        const big = Math.exp(-u * 3.4);
        const k = (0.34 + 1.6 * big) * (1 - smooth(G, G + 0.5, t));
        const drop = 1 - clamp(u / 0.06);
        const foot: V3 = [lerp(c.c[0], 0, join), 0.14 * (1 - join) + 0.02, lerp(c.c[2], 0, join)];
        const topAt: V3 = [lerp(c.c[0] * 1.05, 0, join), 14, lerp(c.c[2] * 1.05, 0, join)];
        beam(s, add(foot, [0, 10 * drop, 0]), topAt, k, COL, 0.09 + 0.12 * big, i, 34);
        ring(s, [c.c[0], 0.04, c.c[2]], 0.3 + 1.3 * easeOut(clamp(u / 0.5)), 0.2, COL, 1.5 * (1 - clamp(u / 0.5)), i * 0.2);
        sparks(s, { n: 56, seed: 700 + i, time: u, from: add(c.c, [0, 0.14, 0]), v: (R) => { const a = R() * TAU; const v = 1 + 3.4 * R(); return [Math.cos(a) * v, 1.5 + 4.5 * R(), Math.sin(a) * v]; }, col: mix3(COL, WHITE, 0.6), cool: COL, life: 1.2, k: 0.9, spread: 0.12 });
        if (big > 0.05) lamps.push([big, [c.c[0], 0.9, c.c[2]]]);
        if (join > 0 && join < 1) s.st.dots.add(foot, 0.5, COL, 0.9, 0);
      });
      lamps.sort((a, b) => b[0] - a[0]).slice(0, 2).forEach(([k, p]) => L.lamps.push({ p, r: 0.35, col: mul(COL, 12 * k) }));
      if (join > 0) {
        const k = join ** 3 * (1 - smooth(G + 0.7, G + 1.7, t));
        const w = 0.35 + 0.9 * smooth(G - 0.05, G + 0.15, t);
        beam(s, [0, 0.02, 0], [0, 16, 0], 1.5 * k, col, w * 0.55, 99, 160);
        for (let j = 0; j < 3; j++) {
          const way = Array.from({ length: 40 }, (_, i) => at(j * 2.094 + i * 0.42 - t * 5, (0.55 + 0.35 * Math.sin(i * 0.3)) * (0.4 + w), i * 0.22) as V3);
          s.st.ribbons.strip(way, (x) => 0.13 * (1 - x), (x) => mul(j ? col : mix3(col, VIOLET, 0.4), 0.9 * k * (1 - x)), 1, j * 0.3, 0.9);
        }
        L.lamps.push({ p: [0, 1.4, 0], r: 0.8, col: mul(col, 14 * k) });
        L.vols.push({ c: [0, 0.35, 0], r: 2.4 + 2.4 * smooth(G, G + 1, t), stretch: [1, 0.26, 1], gone: 0.3 + 0.5 * smooth(G + 0.6, G + 2, t), heat: 0.5, thick: 0.45 * k, kind: 2, tint: col, smoke: [0.06, 0.07, 0.1] });
        L.rays = 0.6 * k;
        L.eye = [0, 1.2, 0];
      }
      if (t > G) {
        finale(s, set, t - G, lit, { beams: 0.7 });
        L.eye = [0, 1.2, 0];
      }
      s.quake = shakeOf(t, [...list.map((tl) => [hit.get(tl.id)!, 0.007, 0.12] as const), [G, 0.028, 0.3]]);
      L.shake = clamp(s.quake.k * 14);
      L.keyCol = mul(L.keyCol, 0.8);
      air(s, 200, col, 0.7, 0.25, set.reach);
    };
  },
};

/** Resonance: a drop of liquid metal falls into the Field and the sectors ride its waves like a sea; an answering drop, and the whole Field finds one note and locks. */
const resonance: WinFilm = {
  id: "resonance",
  total: 7.2,
  slam: 4.8,
  gold: 4.4,
  acts: [1.2, 3.2, 6.2],
  cam: (set) => {
    const F = set.from;
    const a = (Math.atan2(away(set)[0], away(set)[2]) * 180) / Math.PI * 0.35;
    return [
      { t: 0.95, look: [(F.x / set.k) * 0.7, 0.8, (F.z / set.k) * 0.7], az: a - 10, el: 15, far: 6.6 },
      { t: 1.9, look: [(F.x / set.k) * 0.3, 0.3, (F.z / set.k) * 0.3], az: a - 34, el: 10, far: 7.6 },
      { t: 3.2, look: [0, 0.2, 0], az: a - 70, el: 15, far: 9.0 },
      { t: 4.4, look: [0, 0.2, 0], az: a - 98, el: 26, far: 10.6 },
      { t: 7.2, look: [0, -1.1, 0], az: a - 126, el: 26, far: 11.4 },
    ];
  },
  sounds: (c) => {
    if (c(1.2)) (snd("river-sea", -3), snd("deep-drop"));
    if (c(2.35)) (snd("deep-drop", -3), snd("home-stream", 0));
    for (const [i, x] of [3.2, 3.5, 3.8, 4.1].entries()) if (c(x)) snd("forge-thrum", -6 + i * 1.5);
    if (c(4.4)) (snd("home-shell", 1), snd("deep-boom", -2));
  },
  make(set) {
    const F = set.from;
    const far = set.byDistance()[set.tiles.length - 1]!.tl;
    const DROPS = [{ at: 1.2, c: [F.x, 0, F.z] as V3, k: 1 }, { at: 2.35, c: [far.x, 0, far.z] as V3, k: 0.7 }];
    const G = 4.4;
    const v = 3.4;
    // Round drops: the prism's points drawn onto a ball.
    const balls = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
      const id = ball(set.b, 0.42, MAT.liquid);
      return { id, i };
    });
    const height = (x: number, z: number, t: number): { y: number; g: [number, number]; front: number } => {
      let [y, gx, gz, front] = [0, 0, 0, 0];
      for (const d of DROPS) {
        const u = t - d.at;
        if (u <= 0) continue;
        const [dx, dz] = [x - d.c[0], z - d.c[2]];
        const r = Math.hypot(dx, dz);
        const w = u * v - r;
        const amp = (0.95 * d.k * Math.exp(-Math.max(0, w) * 0.55) * smooth(0, 0.4, w)) / (1 + r * 0.10);
        const ph = w * 2.5;
        const calm = 1 - smooth(3.0, 3.4, t);
        y += -amp * Math.sin(ph) * calm;
        if (r > 0.05) { const sl = amp * Math.cos(ph) * 2.5 * calm; gx += (sl * dx) / r; gz += (sl * dz) / r; }
        front = Math.max(front, Math.exp(-((w - 0.4) ** 2) * 3));
      }
      return { y, g: [gx, gz], front };
    };
    /** The one note: standing waves, higher each beat, then still. */
    const beat = (d: number, t: number) => { const k = smooth(3.05, 3.5, t) * (1 - smooth(G - 0.02, G + 0.03, t)); return 0.42 * k * (0.5 + 0.5 * smooth(3.2, 4.2, t)) * Math.cos((d / set.reach) * Math.PI * 2) * Math.sin(((t - 3.05) / 0.3) * Math.PI); };
    return (s) => {
      const { t, look: L } = s;
      const lit = pulse(t, G, 0.04, 0.5);
      const COL: V3 = [0.10, 0.72, 0.95];
      board(s, [{ at: G, speed: 10, amp: 0.1 }], (tl) => {
        const h = height(tl.x, tl.z, t);
        const g = gilded(t, G, tl.d);
        const b = beat(tl.d, t);
        const n = unit([-h.g[0] * 0.42, 1, -h.g[1] * 0.42]);
        const e = 0.4 * smooth(DROPS[0]!.at, DROPS[0]!.at + 2, t) + 2.2 * h.front + Math.abs(b) * 4.5;
        return { d: [0, h.y + b, 0], q: upTo(n), edge: Math.max(g.edge, e > 0.02 ? Math.min(3.4, e) : 0), gold: g.gold };
      });
      L.edge = COL;
      L.rayCol = COL;
      DROPS.forEach((d, j) => {
        // It gathers, hangs, falls; on its way back up the splash throws small ones.
        const u = t - d.at;
        const b = balls[j]!;
        const y0 = 3.6;
        const fall0 = 0.42;
        const grow = easeOut(seg(t, d.at - (j ? 0.95 : 0.8), d.at - fall0));
        const f = clamp((u + fall0) / fall0);
        const y = y0 - (y0 + 0.4) * f * f;
        const wob = Math.sin(t * 21) * 0.06 * (1 - f);
        s.st.table.set(b.id, [0, 0, 0], [d.c[0], y, d.c[2]], Q0, u < 0.02 ? Math.max(0.001, grow) * d.k * (1.25 + wob) : 0);
        if (u < 0 && grow > 0) {
          s.st.dots.add([d.c[0], y, d.c[2]], 0.95 * grow, COL, 0.5, 0);
          inflow(s, [d.c[0], y0, d.c[2]], { n: 90, seed: 20 + j, r: 1.6, col: COL, k: (1 - f) * grow * 0.8 });
          s.st.ribbons.strip([[d.c[0], y + 0.4, d.c[2]], [d.c[0], y + 0.4 + 1.6 * f, d.c[2]]], (x) => 0.2 * (1 - x), (x) => mul(COL, 1.2 * f * (1 - x)), 0);
        }
        if (u > 0) {
          sparks(s, { n: 170, seed: 31 + j, time: u, from: d.c, v: (R, i) => { const a = R() * TAU; const w = 0.5 + 1.8 * R(); return [Math.cos(a) * w, (i % 3 ? 3.4 : 5.4) * (0.6 + 0.5 * R()) * d.k, Math.sin(a) * w]; }, col: mix3(COL, WHITE, 0.6), cool: COL, life: 1.6, g: 7, k: 0.7, size: 0.016, spread: 0.3 });
          // The crown: beads of metal thrown up and falling back.
          for (let i = 0; i < 4; i++) {
            const a = i * 1.57 + j + 0.4;
            const id = balls[2 + j * 4 + i]!.id;
            const h = 3.6 * u - 4.4 * u * u;
            s.st.table.set(id, [0, 0, 0], [d.c[0] + Math.cos(a) * 0.95 * u, h, d.c[2] + Math.sin(a) * 0.95 * u], Q0, h > -0.4 && u < 1 ? (0.26 + 0.07 * i) * d.k : 0);
          }
          for (let i = 0; i < 2; i++) { const r = Math.max(0, u * v - i * 1.25); ring(s, [d.c[0], 0.3, d.c[2]], r, 0.16, i ? VIOLET : COL, 0.9 * d.k * Math.exp(-u * 1.3) * (1 - smooth(set.reach, set.reach + 2.5, r)), i * 0.2); }
          L.lamps.push({ p: add(d.c, [0, 0.7, 0]), r: 0.6, col: mul(COL, 14 * d.k * Math.exp(-u * 2.6)) });
          if (u < 0.6) { L.eye = d.c; L.flash = 0.10 * Math.exp(-u * 9); L.flashCol = [0.5, 0.9, 1]; }
        } else for (let i = 0; i < 4; i++) s.st.table.set(balls[2 + j * 4 + i]!.id, [0, 0, 0], [0, -99, 0], Q0, 0);
      });
      // The crests drawn in light: grains that ride the surface.
      const Rn = rng(8);
      const on = smooth(1.2, 1.7, t) * (1 - smooth(G + 0.2, G + 1.0, t));
      if (on > 0.01) for (let i = 0; i < 1500 * s.q; i++) {
        const a = Rn() * TAU;
        const r = set.reach * Math.sqrt(Rn());
        const [x, z, sz] = [Math.cos(a) * r, Math.sin(a) * r, Rn()];
        const h = height(x, z, t);
        const b = beat(r, t);
        const k = Math.max(h.front, Math.abs(h.y) * 0.9, Math.abs(b) * 1.8);
        if (k > 0.04) s.st.dots.add([x, h.y + b + 0.16 + 0.2 * sz * k, z], 0.012 + 0.012 * sz, mix3(COL, h.y > 0 ? WHITE : VIOLET, 0.5), 3 * on * Math.min(1.2, k), 1);
      }
      [3.2, 3.5, 3.8, 4.1].forEach((x, i) => ring(s, [0, 0.3, 0], (0.2 + 1.1 * easeOut(seg(t, x, x + 0.8))) * set.reach, 0.16, i % 2 ? VIOLET : COL, 0.6 * (1 - seg(t, x, x + 0.8)) * (t > x ? 1 : 0), i * 0.2));
      L.shake = 0;
      if (t > G) finale(s, set, t - G, lit);
      s.quake = shakeOf(t, [[1.2, 0.016, 0.25], [2.35, 0.010, 0.25], [G, 0.02, 0.28]]);
      L.shake = clamp(s.quake.k * 14);
      plume(s, { n: 26, seed: 6, time: t - 1.25, from: [F.x, 0, F.z], life: 1.6, rise: 0.8, size: 0.4, spread: 0.6, col: [0.04, 0.07, 0.09], thick: 0.4 });
      air(s, 180, COL, 0.6, 0.15, set.reach);
    };
  },
};

/** Murmuration: a flock of small craft pours out of the dark, winds through the whole Field in one living body, and draws itself up into a great emblem over it. */
const DRONES = 420;
const murmuration: WinFilm = {
  id: "murmuration",
  total: 7.6,
  slam: 5.1,
  gold: 4.7,
  acts: [1.0, 3.9, 6.6],
  cam: (set) => [
    { t: 1.0, look: [0, 1.0, 0], az: -20, el: 14, far: 9.6 },
    { t: 2.1, look: [0.6, 0.9, 0], az: 12, el: 5, far: 6.2 },
    { t: 3.3, look: [0, 1.2, 0], az: 48, el: 6, far: 7.0 },
    { t: 4.7, look: [0, 1.9, 0], az: 74, el: 8, far: 11.4 },
    { t: 7.6, look: [0, 0.6 / Math.max(1, set.k), 0], az: 90, el: 12, far: 12.8 },
  ],
  sounds: (c) => {
    if (c(0.7)) snd("escort-spiral", 1);
    if (c(1.7)) snd("escort-spiral", 3);
    if (c(1.2)) snd("deep-swell", -3);
    if (c(3.5)) snd("jump-charge", 0);
    if (c(4.7)) (snd("orbital-lock", 1), snd("deep-boom", -2));
  },
  make(set) {
    const R = rng(44);
    const N = Math.min(DRONES, 1000 - set.b.pieces.length);
    const dart = () => {
      const a = bevel(moved(prism(4, 0.105, 0.006, -0.09, 0.17, MAT.metal, Math.PI / 4), (p) => [p[0] * 0.95, p[1], p[2] * 0.3]), 0.004);
      return a;
    };
    const drones = Array.from({ length: N }, (_, i) => {
      const id = set.b.add(dart(), 85, [0, 0, 0]);
      set.b.onto(id, moved(prism(4, 0.03, 0.02, -0.105, -0.09, MAT.glow, Math.PI / 4), (p) => p));
      set.b.onto(id, moved(prism(4, 0.012, 0.004, 0.0, 0.11, MAT.glow, Math.PI / 4), (p) => [p[0], p[1], p[2] + 0.03]));
      return { id, lag: R() ** 1.3 * 0.9, a: R() * TAU, r: 0.10 + 0.9 * Math.sqrt(R()), w: 0.6 + R(), i };
    });
    // The way of the flock: in from the dark, round and over every part of the Field, up.
    const way = (x: number): V3 => {
      const k = set.reach;
      const a = -2.4 + x * 2.05;
      const r = k * (0.62 + 0.42 * Math.cos(x * 2.3)) + 9 * Math.max(0, 0.9 - x) ** 1.6;
      return [Math.cos(a) * r, 0.75 + 0.5 * Math.sin(x * 2.9) + 2.2 * Math.max(0, 0.8 - x), Math.sin(a) * r];
    };
    const face: V3 = [Math.sin((82 * Math.PI) / 180), 0, Math.cos((82 * Math.PI) / 180)];
    const side: V3 = unit([face[2], 0, -face[0]]);
    const mid: V3 = [0, 2.75 * Math.max(1, set.k * 0.9), 0];
    // The emblem: three hexagons, one in the other, and the bars between them.
    const emblem = (i: number): V3 => {
      const S = 1.95 * Math.max(1, set.k * 0.9);
      const hex = (u: number, r: number): [number, number] => { const e = (u * 6) % 6; const j = Math.floor(e); const [a, b] = [(j / 6) * TAU + Math.PI / 6, ((j + 1) / 6) * TAU + Math.PI / 6]; return [lerp(Math.cos(a), Math.cos(b), e - j) * r, lerp(Math.sin(a), Math.sin(b), e - j) * r]; };
      const u = i / N;
      const jit = ((i * 7) % 3) * 0.045;
      let p: [number, number];
      if (u < 0.5) p = hex((u / 0.5) * 3, S - Math.floor((u / 0.5) * 3) * 0.11);
      else if (u < 0.74) p = hex(((u - 0.5) / 0.24) * 2, S * 0.56 - Math.floor(((u - 0.5) / 0.24) * 2) * 0.10);
      else if (u < 0.86) p = hex((u - 0.74) / 0.12, S * 0.24);
      else { const e = ((u - 0.86) / 0.14) * 6; const j = Math.floor(e) % 6; const a = (j / 6) * TAU + Math.PI / 6; const r = lerp(S * 0.60, S * 0.88, e - Math.floor(e)); p = [Math.cos(a) * r, Math.sin(a) * r]; }
      return add(add(mid, add(mul(side, p[0]), [0, p[1], 0])), mul(face, jit));
    };
    const G = 4.7;
    const FORM = 3.55;
    const placeOf = (d: (typeof drones)[number], t: number): V3 => {
      const x = (t - 0.35) * 1.18 - d.lag;
      const c = way(x);
      const swell = d.r * (0.55 + 0.25 * Math.sin(t * 1.9 + d.lag * 3)) * (1.05 + 0.4 * Math.sin(x * 4));
      const a = d.a + t * 1.5 * d.w * 0.6;
      let p: V3 = [c[0] + Math.cos(a) * swell, Math.max(0.16, c[1] + Math.sin(a * 1.3 + d.a) * swell * 0.62), c[2] + Math.sin(a) * swell];
      const f = ease(clamp((t - FORM - d.lag * 0.45) / 0.8));
      if (f > 0) {
        const e = emblem(d.i);
        const sw = 1 - f;
        p = add(mul(p, sw), mul(e, f));
        p = add(p, mul(side, 1.3 * Math.sin(f * Math.PI) * Math.cos(d.a)));
        p[1] += 0.9 * Math.sin(f * Math.PI) * Math.sin(d.a);
      }
      return p;
    };
    const when = new Map(set.tiles.map((tl) => { let [best, bt] = [9, 1.2]; for (let t = 1; t < 3.7; t += 0.03) { const c = way((t - 0.35) * 1.18 - 0.35); const d = Math.hypot(c[0] - tl.x, c[2] - tl.z); if (d < best - 0.05) (best = d), (bt = t); } return [tl.id, bt] as const; }));
    return (s) => {
      const { t, look: L } = s;
      const lit = pulse(t, G, 0.04, 0.5);
      const COL: V3 = [0.12, 0.72, 1];
      const col = mix3(COL, GOLD, smooth(G - 0.05, G + 0.2, t));
      board(s, [{ at: G, speed: 9, amp: 0.12 }], (tl) => {
        const u = t - when.get(tl.id)!;
        const g = gilded(t, G, tl.d);
        // Their wash presses each sector down, and it rises after them.
        const y = -0.16 * Math.exp(-((u / 0.18) ** 2)) + (u > 0 ? 0.13 * Math.exp(-u * 3) * Math.sin(u * 12) : 0);
        return { d: [0, y, 0], q: lean(tl, -0.10 * Math.exp(-((u / 0.2) ** 2))), edge: Math.max(g.edge, u > -0.1 ? 0.5 + 2.4 * Math.exp(-Math.max(0, u) * 3.5) : 0), gold: g.gold };
      });
      L.edge = COL;
      L.veinCol = col;
      L.rayCol = col;
      const all = smooth(0.35, 0.6, t);
      let sum: V3 = [0, 0, 0];
      let n = 0;
      drones.forEach((d) => {
        const p = placeOf(d, t);
        const b = placeOf(d, t - 0.03);
        const v = sub(p, b);
        const sp = len(v) / 0.03;
        const calm = smooth(FORM + 0.7, G, t);
        // Once in place each turns its nose to the watcher's right, along the emblem.
        const nose: V3 = calm > 0 ? unit(add(mul(unit(add(v, [1e-4, 0, 0])), 1 - calm), mul([0, 1, 0], calm))) : unit(add(v, [1e-4, 0, 0]));
        const roll = spin(nose, d.a + t * 2 * (1 - calm));
        s.st.table.set(d.id, [0, 0, 0], p, mulQ(roll, upTo(nose)), all, 0, 0, 0, 0.7 + 0.5 * Math.sin(t * 6 + d.a) + 2.2 * lit);
        if (all <= 0) return;
        const tail = Math.min(0.32, sp * 0.055);
        s.st.ribbons.strip([add(p, mul(nose, -0.1 - tail)), add(p, mul(nose, -0.1))], (x) => 0.022 * (0.3 + x), (x) => mul(col, (0.5 + 1.6 * x) * (0.35 + 0.65 * (1 - calm))), 0);
        if (d.i % 3 === 0) s.st.dots.add(add(p, mul(nose, -0.11)), 0.055, col, 0.9, 0);
        if (d.i % 5 === 0) { sum = add(sum, p); n++; }
      });
      const c = mul(sum, 1 / Math.max(1, n));
      L.lamps.push({ p: c, r: 0.9, col: mul(col, 4.5 * all) });
      if (t > FORM + 0.6) {
        const k = smooth(FORM + 0.6, G, t);
        s.st.panels.add(sub(mid, mul(face, 0.12)), mul(side, 2.5 * Math.max(1, set.k * 0.9)), [0, 2.5 * Math.max(1, set.k * 0.9), 0], 1, 1, t * 0.25, col, 0.5 * k + lit, 0.3);
        s.st.panels.add(sub(mid, mul(face, 0.15)), mul(side, 3.2), [0, 3.2, 0], 2, 0, 0.3, col, 0.35 * k + 1.3 * lit, 0);
        L.eye = mid;
        L.rays = 0.35 * k + 0.6 * lit;
      }
      if (t > G) {
        finale(s, set, t - G, lit, { beams: 0.6 });
        ring(s, mid, 0.5 + 9 * easeOut(clamp((t - G) / 1.1)), 0.10, GOLD, 1.5 * (1 - clamp((t - G) / 1.1)), 0.7, face);
        L.eye = mid;
      }
      s.quake = shakeOf(t, [[G, 0.016, 0.28]]);
      L.shake = clamp(s.quake.k * 14);
      air(s, 160, col, 0.6, 0.12, set.reach);
    };
  },
};

/** Singularity: the Field turns into a whirlpool. Every sector is drawn round and down through the drain, all is dark, and then it is thrown back up and lays itself out again, sector by sector. */
const singularity: WinFilm = {
  id: "singularity",
  total: 7.6,
  slam: 5.2,
  gold: 4.85,
  acts: [0.9, 3.25, 6.5],
  cam: () => [
    { t: 1.0, look: [0, -0.1, 0], az: 24, el: 40, far: 11.0 },
    { t: 2.4, look: [0, -0.9, 0], az: 78, el: 33, far: 8.8 },
    { t: 3.2, look: [0, -0.5, 0], az: 112, el: 22, far: 8.6 },
    { t: 4.0, look: [0, 1.4, 0], az: 132, el: 10, far: 10.6 },
    { t: 5.0, look: [0, 0.4, 0], az: 150, el: 19, far: 11.6 },
    { t: 7.6, look: [0, -1.1, 0], az: 172, el: 27, far: 11.8 },
  ],
  sounds: (c) => {
    if (c(0.7)) snd("jump-charge", 1);
    if (c(1.0)) snd("deep-swell", 0);
    if (c(2.0)) snd("deep-drop", -2);
    if (c(3.3)) (snd("deep-boom"), snd("forge-ignite", -2));
    if (c(4.85)) (snd("forge-lattice", 1), snd("deep-drop", -4));
  },
  make(set) {
    const G = 4.85;
    const OUT = 3.3;
    const order = [...set.tiles].sort((a, b) => a.d - b.d);
    const idx = new Map(order.map((tl, i) => [tl.id, i / Math.max(1, order.length - 1)]));
    const R0 = set.reach;
    /** The surface of the whirlpool: deep in the middle. */
    const bowl = (r: number, k: number) => (-3.4 * k * 0.55) / (0.55 + r * r * 0.55);
    const swirlOf = (tl: Tile, t: number): { p: V3; q: Q4; s: number } | undefined => {
      const go = 1.15 + idx.get(tl.id)! * 1.0;
      const u = clamp((t - go) / 1.05);
      if (u >= 1) return undefined;
      const e = u * u;
      const r = tl.d * (1 - e) + 0.02;
      const a = Math.atan2(tl.z, tl.x) + (1.1 * smooth(0.8, 2.6, t) + 5.2 * e * u);
      const k = smooth(0.8, 1.7, t);
      const y = bowl(r, k) - 2.6 * u ** 5;
      const slope = clamp(1.1 * k * (1 - r / (R0 * 1.1)) + 1.1 * e, 0, 1.5);
      const p = at(a, r, y);
      return { p: [p[0], p[1], p[2]], q: mulQ(spin([Math.sin(a), 0, -Math.cos(a)], slope), spin([0, 1, 0], -(a - Math.atan2(tl.z, tl.x)))), s: 1 - 0.45 * u ** 4 };
    };
    const homeOf = (tl: Tile, t: number): { p: V3; q: Q4; s: number; land: number } => {
      const go = OUT + 0.08 + idx.get(tl.id)! * 0.62;
      const land = go + 0.8;
      const u = clamp((t - go) / 0.8);
      if (u <= 0) return { p: [0, -30, 0], q: Q0, s: 0, land };
      const r = tl.d * easeOut(u) ** 1.15;
      const a = Math.atan2(tl.z, tl.x) + 1.9 * (1 - u) ** 2;
      const y = -2.4 * (1 - u) ** 3 + 2.7 * Math.sin(Math.PI * u ** 0.8) * (1 - 0.35 * tl.d / R0);
      return { p: at(a, r, y), q: spin([Math.sin(a), 0, -Math.cos(a)], -TAU * (1 - easeOut(u))), s: 0.55 + 0.45 * u, land };
    };
    return (s) => {
      const { t, look: L } = s;
      const lit = pulse(t, G, 0.04, 0.5);
      const COL: V3 = [0.30, 0.34, 1];
      const HOT: V3 = [1, 0.56, 0.2];
      const k = smooth(0.7, 1.6, t) * (1 - smooth(OUT, OUT + 0.25, t));
      const near = smooth(2.2, 3.25, t);
      board(s, [], (tl) => {
        const g = gilded(t, G, tl.d);
        const w = t < OUT ? swirlOf(tl, t) : undefined;
        if (t < OUT) return w ? { d: sub(w.p, [tl.x, 0, tl.z]), q: w.q, s: w.s, edge: 0.3 * k + 2.6 * (1 - len(w.p) / R0) * k, gold: 0 } : { d: [0, -90, 0], s: 0 };
        const h = homeOf(tl, t);
        const u = t - h.land;
        return { d: sub(h.p, [tl.x, u > 0 ? 0.1 * Math.exp(-u * 8) : 0, tl.z]), q: h.q, s: h.s, edge: Math.max(g.edge, u < 0 ? 2.2 : 0.55 + 2 * Math.exp(-u * 4)), gold: g.gold };
      });
      L.edge = mix3(COL, CYAN, smooth(OUT, OUT + 0.4, t));
      L.rayCol = t < OUT ? COL : HOT;
      const eye: V3 = [0, bowl(0, k) - 0.2, 0];
      if (k > 0.01) {
        // Water of light: threads along the surface, wound tighter towards the drain.
        const Rn = rng(5);
        for (let i = 0; i < 64; i++) {
          const [a0, sp, r0, w] = [Rn() * TAU, 0.6 + 0.7 * Rn(), Rn(), Rn()];
          const life = (t * 0.55 * sp + r0) % 1;
          const pts = Array.from({ length: 14 }, (_, j) => {
            const x = clamp(life - j * 0.022);
            const r = (R0 + 1.2) * (1 - x) ** 1.25 + 0.05;
            const a = a0 + 7.5 * x * x + t * 0.7;
            return at(a, r, bowl(r, k) - 0.52 * smooth(0.3, 1.4, r) - 0.05);
          });
          s.st.ribbons.strip(pts, (x) => (0.05 + 0.10 * w) * (1 - x) * Math.min(1, 0.1 + x * 5), (x) => mul(mix3(COL, w > 0.7 ? HOT : [0.1, 0.7, 1], clamp(life * 1.2)), 1.5 * k * (1 - x) * Math.sin(Math.PI * life)), i % 3 ? 0 : 1, w, 1.1);
        }
        for (let i = 0; i < 1300 * s.q; i++) {
          const [a0, sp, ph, w] = [Rn() * TAU, 0.5 + Rn(), Rn(), Rn()];
          const x = (t * 0.6 * sp + ph) % 1;
          const r = (R0 + 1.6) * (1 - x) ** 1.2 + 0.04;
          const a = a0 + 8 * x * x + t * 0.7;
          const da = 0.05 + 0.25 / (0.4 + r);
          const y = bowl(r, k) - 0.35 * smooth(0.3, 1.4, r) + 0.5 * w * w;
          s.st.ribbons.strip([at(a - da * 0.6, r + 0.06, y + 0.02), at(a, r, y)], () => 0.009 + 0.008 * w, () => mul(mix3(COL, x > 0.7 ? HOT : [0.3, 0.8, 1], w), 2.6 * k * Math.sin(Math.PI * x)), 0);
        }
        for (const [y, r, m] of [[0.25, 1.5, 1], [0.0, 1.0, 1.2], [-0.35, 0.65, 1.5]] as const) flatPanel(s, add(eye, [0, y + 0.5, 0]), r * (0.8 + 0.4 * near), 7, 0.18, 7, mix3(COL, HOT, 0.4 + 0.3 * m * near), 0.8 * k * m, r);
        s.st.dots.add(eye, 1.3, mix3(COL, HOT, near), 0.9 * k, 0);
        L.lamps.push({ p: add(eye, [0, 0.9, 0]), r: 0.6, col: mul(mix3(COL, HOT, 0.35 + 0.5 * near), 12 * k) });
        L.vols.push({ c: add(eye, [0, 0.4, 0]), r: 2.9, stretch: [1, 0.5, 1], gone: 0.25, heat: 0.55, thick: 0.45 * k, kind: 2, tint: COL, smoke: [0.05, 0.05, 0.10] });
        L.eye = eye;
        L.rays = 0.35 * k;
      }
      // One breath of dark, then everything comes back.
      const hush = smooth(2.95, 3.2, t) * (1 - smooth(OUT, OUT + 0.05, t));
      L.open = 1 - 0.55 * hush;
      const u = t - OUT;
      if (u > 0) {
        const j = Math.exp(-u * 1.7) * (1 - smooth(1.3, 1.8, u));
        s.st.ribbons.strip([[0, -3, 0], [0, 3, 0], [0, 16, 0]], () => 1.5 * j, () => mul(HOT, 1.1 * j), 2, 0.4, 1);
        s.st.dots.add([0, -0.3, 0], 3.4, HOT, 1.6 * Math.exp(-u * 3), 0);
        for (let i = 0; i < 3; i++) ring(s, [0, -0.1 + i * 0.3, 0], Math.max(0, u * (9 - i * 2)), 0.08, i ? COL : HOT, 1.6 * Math.exp(-u * 2), i * 0.3);
        sparks(s, { n: 520, seed: 5, time: u, from: [0, -0.6, 0], v: (R) => { const a = R() * TAU; const v = 0.6 + 5 * R() ** 1.5; return [Math.cos(a) * v, 5 + 7 * R(), Math.sin(a) * v]; }, col: [1, 0.8, 0.5], cool: HOT, life: 2.2, g: 7, k: 0.9, size: 0.018, spread: 0.5 });
        L.vols.push({ c: [0, 0.1 + u * 0.7, 0], r: 1.4 + 2.6 * easeOut(clamp(u / 1.2)), stretch: [1, 0.8, 1], gone: 0.1 + 0.9 * smooth(0.1, 1.5, u), heat: 1.1 * Math.exp(-u * 2.2), thick: 0.9 * (1 - smooth(0.8, 1.5, u)), kind: 0, tint: HOT, smoke: [0.05, 0.045, 0.06] });
        L.lamps.push({ p: [0, 1, 0], r: 1.1, col: mul(HOT, 30 * j) });
        L.flash = 0.5 * Math.exp(-u * 6);
        L.flashCol = [1, 0.8, 0.55];
        L.eye = [0, 0.2, 0];
        L.rays = 0.8 * j;
        order.forEach((tl, i) => { const h = homeOf(tl, t); thud(s, [tl.x, 0, tl.z], t - h.land, 0.8, CYAN, i); });
      }
      if (t > G) finale(s, set, t - G, lit);
      const rum = 0.0045 * k * (0.4 + near);
      const q = shakeOf(t, [[OUT, 0.05, 0.3], [G, 0.014, 0.25]]);
      s.quake = { x: q.x + rum * Math.sin(t * 71), y: q.y + rum * Math.cos(t * 67), k: q.k };
      L.shake = clamp(q.k * 14);
      plume(s, { n: 30, seed: 12, time: u - 0.2, from: [0, 0, 0], life: 2, rise: 1.4, size: 0.6, spread: 2, col: DARK, thick: 0.4 });
      if (near > 0 && u < 0) for (let i = 0; i < 6; i++) lightning(s, add(eye, [0, 0.3, 0]), at(i * 1.05 + Math.floor(t * 14), 1.8, bowl(1.8, k)), { seed: i, col: COL, k: near * 0.8, wide: 0.05, jag: 0.25 });
      air(s, 160, COL, 0.5, -0.3, set.reach);
    };
  },
};

export const WIN_B = [beaconSpiral, resonance, murmuration, singularity];
