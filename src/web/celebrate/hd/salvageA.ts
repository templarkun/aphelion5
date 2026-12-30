/**
 * The Salvage milestones in high detail, first part (designer 2026-12-25): the fifth Power Node taken.
 * Each keeps the idea and the name of its first version (salvageFx.ts, nodesFx.ts, relayFx.ts).
 */

import { playCelebrationSound as snd } from "../../briefing/soundHooks.js";
import { add, at, clamp, cross, CYAN, DARK, ease, easeOut, GOLD, inflow, lerp, lightning, mix3, mul, mulQ, plume, pulse, ring, rng, rot, seg, smooth, spin, sparks, sub, TAU, unit, upTo, WHITE, type Film, type Shot, type V3 } from "./film.js";
import { answer, ENERGY3, feel, locked, machine, put, stays, straight, stream } from "./salvageKit.js";
import { ball, bevel, hullOf, MAT, moved, prism, type Solid } from "./solid.js";
import { arc } from "./winC.js";

const shift = (x: Solid, d: V3): Solid => moved(x, (p) => add(p, d));

/** The node's own energy: three lights of its colours winding round each other. */
function trefoil(s: Shot, c: V3, r: number, k: number, size = 0.2): void {
  if (k <= 0.01) return;
  ENERGY3.forEach((col, j) => {
    const place = (t: number): V3 => {
      const a = t * 4.2 + (j / 3) * TAU;
      return add(c, [Math.cos(a) * r, 0.22 * r * Math.sin(a * 2 + j), Math.sin(a) * r]);
    };
    const way = Array.from({ length: 16 }, (_, i) => place(s.t - 0.026 * (15 - i)));
    s.st.ribbons.strip(way, () => size * 0.28, (x) => mul(col, 1.9 * k * x * x), 0);
    s.st.dots.add(place(s.t), size * 1.5, col, 0.9 * k, 0);
    s.st.dots.add(place(s.t), size * 0.45, mix3(col, WHITE, 0.6), 1.7 * k, 0);
  });
  const R = rng(31);
  for (let i = 0; i < 110 * s.q; i++) {
    const [ph, sp, w, h] = [R(), 0.6 + R(), R(), R()];
    const life = (s.t * 0.8 * sp + ph) % 1;
    const a = ph * TAU + s.t * 4.2 * sp;
    s.st.dots.add(add(c, [Math.cos(a) * r * (0.5 + w), (h - 0.3) * r * 0.9 + life * 0.3, Math.sin(a) * r * (0.5 + w)]), 0.012 + 0.012 * w, ENERGY3[i % 3]!, 1.9 * k * Math.sin(Math.PI * life), 1);
  }
}

/** Grid Online: a generator stands up round the node, the energy of the four nodes already taken pours in out of the dark, and it fires: power runs out along every gutter and the whole Field switches on. */
const gridOnline: Film = {
  id: "salvageNodes",
  title: "Grid online",
  times: { total: 5.7, strike: 2.95, label: 2.6, count: 3.1, back: [4.7, 5.7] },
  cam: [
    { t: 0.95, look: [0, 0.6, 0], az: -26, el: 24, far: 5.2 },
    { t: 2.2, look: [0, 0.9, 0], az: 12, el: 13, far: 4.9 },
    { t: 3.1, look: [0, 1.0, 0], az: 34, el: 16, far: 7.2 },
    { t: 4.6, look: [0, 0.2, 0], az: 56, el: 33, far: 10.4 },
  ],
  sounds: (c) => {
    if (c(0.5)) snd("claim-build", -3);
    if (c(1.45)) snd("home-stream", 1);
    if (c(1.7)) snd("deep-swell", -2);
    if (c(2.95)) (snd("sky-beam", 2), snd("deep-boom", -2));
    if (c(3.25)) snd("grid-sweep", -2);
  },
  make(set) {
    const { b } = set;
    const LEGS = [0, 1, 2].map((i) => {
      const a = (i / 3) * TAU + Math.PI / 6;
      const c = at(a, 1.0, 0);
      // A coil mast: a foot in the gutter, a leaning spine, four plates, a lit emitter that looks inwards.
      const lean = (y: number) => -0.24 * (y / 1.7) ** 2;
      const L: Solid[] = [bevel(prism(6, 0.24, 0.18, -0.5, 0.18, MAT.metal), 0.014), moved(bevel(prism(4, 0.11, 0.055, 0.15, 1.7, MAT.metal), 0.01), (p) => [p[0] + lean(p[1]), p[1], p[2]])];
      for (let j = 0; j < 4; j++) {
        const y = 0.45 + j * 0.28;
        L.push(shift(bevel(prism(8, 0.20 - 0.025 * j, 0.20 - 0.025 * j, y, y + 0.075, MAT.metal), 0.012), [lean(y), 0, 0]));
        L.push(shift(prism(8, 0.155 - 0.02 * j, 0.155 - 0.02 * j, y + 0.075, y + 0.135, MAT.glow), [lean(y), 0, 0]));
      }
      L.push(shift(bevel(prism(6, 0.085, 0.05, 1.66, 1.82, MAT.metal), 0.008), [lean(1.7), 0, 0]), shift(prism(6, 0.045, 0.02, 1.82, 1.92, MAT.glow), [lean(1.7), 0, 0]));
      return { id: machine(b, c, a, L), c, a, tip: at(a, 0.7, 1.95), t: 0.4 + i * 0.16 };
    });
    // A collar in the gutter all round the sector.
    const collar: Solid[] = [];
    for (let i = 0; i < 48; i++) {
      const [a0, a1] = [(i / 48) * TAU, ((i + 1) / 48) * TAU];
      collar.push(arc(1.02, 0.12, 0.1, a0, a1, MAT.metal, 0.06), arc(0.955, 0.03, 0.03, a0, a1, i % 8 === 0 ? MAT.trim : MAT.glow, 0.115));
    }
    const ringId = machine(b, [0, 0, 0], 0, collar);
    // Where the four streams come from: high and far, all round.
    const far = [0.5, 1.9, 3.7, 5.2].map((a, i) => at(a, 6.5, 4.4 + (i % 2) * 1.3));
    // The gutters: from each sector to its neighbours further out.
    const links = set.tiles.flatMap((p) => set.tiles.filter((q) => q.d > p.d + 0.2 && Math.hypot(p.x - q.x, p.z - q.z) < 1.85).map((q) => [p, q] as const));
    const G = 2.95;
    return (s) => {
      const { t, look: L, T } = s;
      const lit = pulse(t, G, 0.03, 0.45);
      const go = stays(t, T);
      const down = smooth(T.back[0] - 0.25, T.back[1] - 0.45, t);
      const fill = smooth(1.35, 2.8, t);
      const core: V3 = [0, 0.95 + 0.1 * Math.sin(t * 3), 0];
      L.edge = CYAN;
      L.veinCol = mix3(CYAN, GOLD, smooth(G, G + 0.15, t));
      L.rayCol = CYAN;
      answer(s, G, { speed: 5.5, amp: 0.2, before: (tl) => (tl.d < 0.1 ? { d: [0, -0.02 * fill, 0], edge: smooth(0.4, 1, t) * (0.6 + 1.6 * fill) } : undefined) });
      for (const m of LEGS) {
        const up = easeOut(seg(t, m.t, m.t + 0.5)) * (1 - down);
        put(s, m.id, [0, -2.6 * (1 - up), 0], undefined, 0.35 + 1.4 * fill + 3 * lit);
        if (t < G + 0.3 && fill > 0.1) lightning(s, add(m.tip, [0, -2.6 * (1 - up), 0]), core, { seed: Math.round(m.a * 10), col: CYAN, k: 0.8 * fill * go, wide: 0.05, jag: 0.12 });
        if (up > 0.5) s.st.dots.add(add(m.tip, [0, -2.6 * (1 - up), 0]), 0.28, L.veinCol, (0.4 + 0.9 * fill + 1.5 * lit) * go, 0);
      }
      const col0 = easeOut(seg(t, 0.25, 0.8)) * (1 - down);
      put(s, ringId, [0, -0.6 * (1 - col0), 0], spin([0, 1, 0], t * 0.5), 0.5 + 1.5 * fill + 2 * lit, col0 > 0 ? 1 : 0);
      // The node gives up its energy: it lifts out of the tile and winds tighter as the streams pour in.
      const alive = smooth(0.5, 0.9, t) * (1 - smooth(G - 0.05, G + 0.1, t));
      trefoil(s, [0, lerp(0.1, core[1], ease(seg(t, 0.6, 1.4))), 0], lerp(0.62, 0.26, fill), alive * (0.7 + 0.8 * fill), 0.2);
      far.forEach((p, i) => {
        const t0 = 1.3 + i * 0.14;
        const to = easeOut(seg(t, t0, t0 + 0.4));
        const from = smooth(G - 0.05, G + 0.3, t);
        const col = i < 3 ? ENERGY3[i]! : CYAN;
        const way = (u: number): V3 => { const v = 1 - (1 - u) ** 1.6; const q = lerp(1, 0, v); const a = 0.9 * q * (i % 2 ? -1 : 1); return [core[0] + (p[0] * Math.cos(a) - p[2] * Math.sin(a)) * q, core[1] + (p[1] - core[1]) * q * q, core[2] + (p[0] * Math.sin(a) + p[2] * Math.cos(a)) * q]; };
        stream(s, way, { from, to, k: 0.95 * go, col: mix3(col, WHITE, 0.08), seed: i + 1, wide: 0.055, steps: 30, speed: 1.3 });
      });
      if (alive > 0.05) {
        s.st.dots.add(core, 0.5 + 0.5 * fill, CYAN, 0.7 * alive * fill, 0);
        s.st.dots.add(core, 0.2, WHITE, 1.6 * alive * fill * fill, 0);
        L.lamps.push({ p: core, r: 0.35, col: mul(mix3(CYAN, WHITE, 0.25), 0.8 + 6 * fill * alive) });
        inflow(s, core, { n: 150, seed: 7, r: 2.4, col: CYAN, k: alive * fill });
      }
      if (t > G) {
        const u = t - G;
        // The column: three colours wound round a white heart, up and away.
        const k = (1.25 * Math.exp(-u * 1.1) + 0.12) * go;
        const H = 15 * easeOut(clamp(u / 0.35));
        const m: V3 = [0, H / 2, 0];
        s.st.ribbons.strip([[0, 0.05, 0], m, [0, H, 0]], () => 0.36, () => mul(mix3(CYAN, GOLD, 0.4), 1.2 * k), 2, 0.3, 1);
        s.st.ribbons.strip([[0, 0.05, 0], m, [0, H, 0]], () => 1.0, () => mul(GOLD, 0.16 * k), 0);
        ENERGY3.forEach((col, j) => {
          const way = Array.from({ length: 46 }, (_, i) => at(j * 2.094 + i * 0.36 - t * 7, 0.42 + 0.05 * Math.sin(i), i * 0.19) as V3);
          s.st.ribbons.strip(way, () => 0.09, (x) => mul(col, 1.7 * k * (1 - x)), 1, j * 0.3, 0.9);
        });
        locked(s, G, { p: [0, 0.5, 0], r: 8 });
        // Power runs along the gutters, sector to sector.
        for (const [p, q] of links) {
          const v = u - p.d / 5.5;
          if (v <= 0) continue;
          const to = clamp(v / 0.3);
          const kk = (0.35 + 1.2 * Math.exp(-v * 2.2)) * go;
          const [a, c]: [V3, V3] = [[p.x, 0.05, p.z], [q.x, 0.05, q.z]];
          const w = straight(a, c);
          s.st.ribbons.strip([a, w(to / 2), w(to)], () => 0.06, () => mul(GOLD, 0.85 * kk), 4, (p.id * 7 + q.id) * 0.13, 1.2);
          for (let i = 0; i < 2; i++) {
            const h = (v * 1.6 + i * 0.5) % 1;
            if (h < to) (s.st.dots.add(w(h), 0.07, WHITE, 1.2 * kk, 0), s.st.dots.add(w(h), 0.22, GOLD, 0.7 * kk, 0));
          }
        }
        plume(s, { n: 30, seed: 5, time: u, from: [0, 0, 0], life: 1.7, rise: 0.5, size: 0.4, spread: 2.2, col: DARK, thick: 0.4 });
        L.rays = 0.8 * k;
        L.eye = [0, 1.2, 0];
      }
      feel(s, [[0.9, 0.006, 0.12], [G, 0.028, 0.3]]);
    };
  },
};

/** Fusion Ignition: three confinement rings spin up round the node's plasma, pinch it, and it lights as a small sun; the four stars already won gather round it, the fifth flies out of the sun and closes the figure. */
const fusion: Film = {
  id: "salvageFusion",
  title: "Fusion ignition",
  times: { total: 5.9, strike: 2.1, label: 3.35, count: 3.95, back: [4.95, 5.9] },
  cam: [
    { t: 0.95, look: [0, 0.9, 0], az: 20, el: 20, far: 5.4 },
    { t: 2.3, look: [0, 1.35, 0], az: -14, el: 8, far: 4.9 },
    { t: 3.4, look: [0, 1.35, 0], az: -44, el: 18, far: 7.6 },
    { t: 4.85, look: [0, 0.8, 0], az: -64, el: 34, far: 8.6 },
  ],
  sounds: (c) => {
    for (const [i, x] of [0.4, 0.75, 1.1].entries()) if (c(x)) snd("escort-spiral", -3 + i);
    if (c(1.4)) snd("deep-swell", -1);
    if (c(2.45)) (snd("forge-ignite", 1), snd("deep-boom", -3));
    if (c(3.95)) (snd("home-shell", 0), snd("deep-drop", -4));
  },
  make(set) {
    const { b } = set;
    const rings = [0, 1, 2].map((i) => {
      const r = 0.86 + i * 0.2;
      const parts: Solid[] = [];
      const N = 48;
      for (let j = 0; j < N; j++) {
        const [a0, a1] = [(j / N) * TAU, ((j + 1) / N) * TAU];
        parts.push(arc(r, 0.075, 0.075, a0, a1, MAT.metal), arc(r - 0.05, 0.028, 0.03, a0, a1, j % 8 === 3 ? MAT.trim : MAT.glow));
        if (j % 8 === 0) parts.push(bevel(arc(r, 0.15, 0.14, a0 - 0.08, a0 + 0.08, MAT.metal), 0.012));
      }
      return { id: machine(b, [0, 0, 0], 0, parts), r, i };
    });
    const sun = ball(b, 0.36, MAT.star, 95, [0, 0, 0], 26);
    const stars = [0, 1, 2, 3, 4].map(() => ball(b, 0.1, MAT.star, 96, [0, 0, 0], 12));
    const IG = 2.45;
    const G = 3.95;
    const C: V3 = [0, 1.42, 0];
    const SUN: V3 = [1, 0.58, 0.2];
    const corner = (i: number, t: number): V3 => add(C, at((i / 5) * TAU + 0.3 + 0.35 * t, 1.95, 0));
    return (s) => {
      const { t, look: L, T } = s;
      const go = stays(t, T);
      const lit = pulse(t, IG, 0.03, 0.4);
      const lock = pulse(t, G, 0.03, 0.4);
      const born = smooth(IG - 0.03, IG + 0.12, t);
      const pinch = smooth(1.3, IG, t) * (1 - born);
      L.edge = CYAN;
      L.veinCol = mix3(CYAN, GOLD, smooth(IG, IG + 0.3, t));
      L.rayCol = SUN;
      answer(s, G, { before: (tl) => ({ edge: tl.d < 0.1 ? 1.3 * smooth(0.3, 0.8, t) : 0.5 * born }), waves: [{ at: IG, speed: 6, amp: 0.13 }] });
      // The rings: a gyroscope that spins up, then lies down flat as the figure closes.
      for (const r of rings) {
        const up = easeOut(seg(t, 0.3 + r.i * 0.3, 1.0 + r.i * 0.3));
        const flat = ease(seg(t, 3.1, G));
        const spinUp = 0.8 * t + 1.1 * Math.max(0, t - 1) ** 1.7 * (1 - 0.4 * flat);
        const q = mulQ(spin(at(r.i * 2.1 + t * 0.5, 1, 0), (1 - flat) * (0.5 + 1.0 * smooth(0.8, 1.6, t)) * (r.i % 2 ? -1 : 1)), spin([0, 1, 0], spinUp * (r.i % 2 ? -1 : 1)));
        const gone = smooth(T.back[0] - 0.3, T.back[1] - 0.5, t);
        const c: V3 = [0, C[1] - 2.6 * (1 - up) - 2.8 * gone * gone, 0];
        put(s, r.id, c, q, 0.4 + 1.2 * pinch + 1.0 * born + 2 * lit + 2 * lock, up > 0 ? 1 : 0);
        const col = ENERGY3[r.i]!;
        const way = Array.from({ length: 41 }, (_, i) => add(c, rot(q, at((i / 40) * TAU, r.r, 0))));
        s.st.ribbons.strip(way, () => 0.11, () => mul(col, (0.55 * up + 0.9 * pinch + 1.4 * lit) * go), 4, r.i * 0.3, 1);
        // Filaments from the ring to the plasma.
        if (pinch > 0.02) for (let j = 0; j < 4; j++) lightning(s, add(c, rot(q, at((j / 4) * TAU, r.r - 0.06, 0))), C, { seed: r.i * 4 + j, col, k: 1.1 * pinch, wide: 0.045, jag: 0.14, steps: 7 });
      }
      const before = smooth(0.4, 0.8, t) * (1 - born);
      trefoil(s, [0, lerp(0.1, C[1], ease(seg(t, 0.5, 1.4))), 0], lerp(0.5, 0.1, smooth(1.0, IG, t)), before * (0.8 + pinch), 0.2);
      if (before > 0.02) {
        for (const [i, col] of ENERGY3.entries()) stream(s, (u) => { const a = i * 2.094 + u * 4 + t * 3; const r = 0.45 * (1 - u) ** 0.7; return [Math.cos(a) * r, 0.05 + u * (C[1] - 0.1), Math.sin(a) * r]; }, { to: seg(t, 0.6, 1.4), from: seg(t, 1.6, 2.3), k: 0.7, col, seed: i + 5, wide: 0.03, packets: 14 });
        L.lamps.push({ p: C, r: 0.3, col: mul(mix3(CYAN, WHITE, 0.4), 1 + 7 * pinch) });
        inflow(s, C, { n: 160, seed: 3, r: 1.9, col: CYAN, k: pinch });
      }
      if (born > 0) {
        const k = born * go;
        const size = born * (1 + 0.45 * lit + 0.04 * Math.sin(t * 9)) * (1 - smooth(T.back[0], T.back[1] - 0.3, t));
        put(s, sun, C, spin([0.2, 1, 0], t * 0.6), 1.5 + 2.5 * lit + lock, size);
        L.vols.push({ c: C, r: 0.85 * (0.3 + 0.7 * born) + 0.5 * lit, stretch: [1, 1, 1], gone: 0.12, heat: 0.62, thick: 0.35 * k, kind: 0, tint: SUN, smoke: [0.2, 0.08, 0.02] });
        s.st.dots.add(C, 1.5 + 1.6 * lit, SUN, 0.7 * k + 1.1 * lit, 0);
        const R = rng(15);
        for (let i = 0; i < 420 * s.q; i++) {
          const [a, e, sp, ph] = [R() * TAU, (R() - 0.5) * 3, 0.5 + R(), R()];
          const life = (t * 0.7 * sp + ph) % 1;
          const r = 0.38 + 0.6 * life ** 0.7;
          const a1 = a + life * 1.3;
          s.st.dots.add([C[0] + Math.cos(a1) * Math.cos(e) * r, C[1] + Math.sin(e) * r, C[2] + Math.sin(a1) * Math.cos(e) * r], 0.010 + 0.016 * (1 - life), mix3([1, 0.85, 0.5], [1, 0.35, 0.08], life), 2.3 * k * Math.sin(Math.PI * life), 1);
        }
        for (let i = 0; i < 7; i++) {
          const ph = (t * 0.5 + i * 0.377) % 1;
          const ax = unit([Math.sin(i * 5.1), Math.cos(i * 3.3), Math.sin(i * 7.7 + 1)]);
          const sd = unit(cross(ax, [0.3, 0.9, 0.1]));
          s.st.ribbons.strip(Array.from({ length: 13 }, (_, j) => { const x = (j / 12) * Math.PI; return add(C, add(mul(ax, 0.31 + 0.42 * Math.sin(x) * ph), mul(sd, Math.cos(x) * 0.22))); }), () => 0.036, () => mul([1, 0.5, 0.16], 1.4 * k * Math.sin(Math.PI * ph)), 4, i * 0.2, 0.5);
        }
        L.lamps.push({ p: C, r: 0.8, col: mul(SUN, 9 * k + 13 * lit) });
        L.eye = C;
        L.rays = 0.4 * k + 0.6 * lit;
        L.flash = 0.24 * lit;
        L.flashCol = [1, 0.8, 0.55];
        ring(s, C, 0.4 + 4.5 * easeOut(clamp((t - IG) / 0.9)), 0.12, SUN, 1.6 * (1 - clamp((t - IG) / 0.9)), 0.2);
        sparks(s, { n: 130, seed: 61, time: t - IG, from: C, v: (Rr) => { const a = Rr() * TAU; const e = (Rr() - 0.4) * 2.2; const v = 1.6 + 3.6 * Rr(); return [Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v]; }, col: [1, 0.8, 0.5], cool: SUN, life: 1.5, g: 2.4, k: 0.8 });
      }
      // The stars: four come in from far on long curves, the fifth is thrown out of the sun.
      stars.forEach((id, i) => {
        const last = i === 4;
        const [t0, t1] = last ? [3.3, G] : [2.5 + i * 0.13, 3.3 + i * 0.13];
        const u = seg(t, t0, t1);
        const place = (x: number, tt: number): V3 => {
          const to = corner(i, tt);
          if (last) { const e = easeOut(x); return add(add(C, mul(sub(to, C), e)), [0, 0.55 * Math.sin(Math.PI * e), 0]); }
          const e = 1 - easeOut(x);
          const a = (i / 5) * TAU + 0.3 + 0.35 * tt + 1.5 * e;
          return add(C, at(a, 1.95 + 6.5 * e, 2.2 * e));
        };
        const p = place(u, t);
        const gone = 1 - smooth(T.back[0] - 0.1, T.back[1] - 0.35, t);
        put(s, id, p, spin([0, 1, 0], t * 2 + i), 1.6 + 2 * lock, u > 0 ? gone : 0);
        if (u <= 0) return;
        const k = gone;
        s.st.dots.add(p, 0.42, last ? GOLD : SUN, (0.75 + 1.2 * lock) * k, 0);
        s.st.dots.add(p, 0.15, WHITE, 1.1 * k, 0);
        const way = Array.from({ length: 18 }, (_, j) => place(clamp(u - 0.32 * (1 - j / 17)), t - 0.012 * (17 - j)));
        s.st.ribbons.strip(way, () => 0.08, (x) => mul(last ? GOLD : SUN, 1.5 * k * x * x * (1 - 0.8 * smooth(t1, t1 + 0.4, t))), 0);
        // The sides of the figure, drawn as both their stars stand.
        const j = (i + 1) % 5;
        const w = easeOut(seg(t, last || j === 4 ? G - 0.06 : 3.5 + i * 0.1, last || j === 4 ? G + 0.12 : 3.8 + i * 0.1));
        if (w > 0) stream(s, straight(corner(i, t), corner(j, t)), { to: w, k: (0.55 + 1.1 * lock) * k, col: mix3(SUN, GOLD, 0.5), seed: i + 20, wide: 0.032, steps: 12, packets: 10 });
        stream(s, straight(C, corner(i, t)), { to: smooth(G, G + 0.2, t), k: 0.4 * k * smooth(G, G + 0.1, t), col: SUN, seed: i + 30, wide: 0.024, steps: 8, packets: 8 });
      });
      if (t > G) {
        locked(s, G, { p: [0, 0.4, 0], r: 7, k: 0.8 });
        L.eye = C;
      }
      feel(s, [[IG, 0.024, 0.28], [G, 0.014, 0.22]], SUN);
    };
  },
};

/** Charge Cascade: five great cells rise out of the gutters round the sector; four take their charge, the node's own crystal flies into the fifth, and all of them let go into the Field at once. */
const cascade: Film = {
  id: "salvageCascade",
  title: "Charge cascade",
  times: { total: 5.9, strike: 1.85, label: 3.1, count: 3.85, back: [4.95, 5.9] },
  cam: [
    { t: 0.95, look: [0, 0.8, 0], az: -30, el: 22, far: 6.2 },
    { t: 2.2, look: [0, 1.0, 0], az: 4, el: 10, far: 5.8 },
    { t: 3.4, look: [0, 1.0, 0], az: 30, el: 13, far: 6.4 },
    { t: 4.85, look: [0, 0.3, 0], az: 54, el: 32, far: 10.0 },
  ],
  sounds: (c) => {
    if (c(0.4)) snd("claim-build", -3);
    for (let i = 0; i < 4; i++) if (c(1.15 + i * 0.22)) snd("forge-thrum", -6 + i);
    if (c(2.95)) snd("orbital-lock", -1);
    if (c(3.0)) snd("deep-swell", 0);
    if (c(3.85)) (snd("siege-lance", -4), snd("deep-boom", -1));
  },
  make(set) {
    const { b } = set;
    const Y0 = 0.35;
    const H = 1.0;
    const cells = [0, 1, 2, 3, 4].map((i) => {
      const a = Math.PI / 2 + ((i - 4) / 5) * TAU + Math.PI; // the fifth in the middle, away from the camera
      const c = at(a, 1.62, 0);
      const parts: Solid[] = [
        bevel(prism(6, 0.30, 0.26, Y0 - 0.34, Y0 - 0.06, MAT.metal), 0.018),
        prism(6, 0.21, 0.21, Y0 - 0.06, Y0, MAT.glow),
        bevel(prism(6, 0.27, 0.31, Y0 + H + 0.05, Y0 + H + 0.24, MAT.metal), 0.018),
        prism(6, 0.21, 0.21, Y0 + H, Y0 + H + 0.05, MAT.glow),
        bevel(prism(6, 0.17, 0.05, Y0 + H + 0.24, Y0 + H + 0.42, MAT.metal), 0.01),
        prism(6, 0.10, 0.02, Y0 - 0.62, Y0 - 0.34, MAT.metal),
      ];
      for (let j = 0; j < 6; j++) {
        const [x, z] = [Math.cos((j / 6) * TAU) * 0.255, Math.sin((j / 6) * TAU) * 0.255];
        parts.push(shift(prism(4, 0.026, 0.026, Y0 - 0.1, Y0 + H + 0.1, MAT.metal), [x, 0, z]));
        if (j % 2) parts.push(shift(prism(4, 0.045, 0.045, Y0 + H * 0.46, Y0 + H * 0.54, MAT.trim), [x, 0, z]));
      }
      return { id: machine(b, c, -a, parts), c, a, on: i < 4 ? 1.15 + i * 0.22 : 2.95 };
    });
    const crystal = machine(b, [0, 0, 0], 0, [bevel(prism(6, 0.02, 0.23, -0.42, 0, MAT.liquid), 0.012, MAT.trim), bevel(prism(6, 0.23, 0.02, 0, 0.42, MAT.liquid), 0.012, MAT.trim)]);
    const cols: V3[] = [ENERGY3[0]!, ENERGY3[1]!, ENERGY3[2]!, CYAN, GOLD];
    const G = 3.85;
    return (s) => {
      const { t, look: L, T } = s;
      const go = stays(t, T);
      const down = smooth(T.back[0] - 0.45, T.back[1] - 0.6, t);
      const strain = smooth(3.05, G, t) * (t < G ? 1 : 0);
      L.edge = CYAN;
      L.veinCol = mix3(CYAN, GOLD, smooth(2.95, 3.1, t));
      L.rayCol = GOLD;
      answer(s, G, { amp: 0.32, speed: 7.5, before: (tl) => (tl.d < 0.1 ? { edge: 0.8 * smooth(0.8, 1.5, t) + 2 * strain } : { edge: 0.8 * strain }) });
      const bob = (i: number) => 0.05 * Math.sin(t * 2.2 + i * 1.7);
      const top = (i: number): V3 => add(cells[i]!.c, [0, Y0 + H + 0.42 + bob(i), 0]);
      cells.forEach((c, i) => {
        const up = easeOut(seg(t, 0.3 + i * 0.09, 0.95 + i * 0.09)) * (1 - down);
        const on = smooth(c.on, c.on + 0.18, t) * (1 - 0.85 * smooth(G, G + 0.35, t));
        const hit = pulse(t, c.on, 0.03, 0.25);
        const d: V3 = [0, -2.6 * (1 - up) + bob(i), 0];
        put(s, c.id, d, spin([Math.sin(c.a), 0, -Math.cos(c.a)], 0.16 * strain + 0.03 * Math.sin(t * 60 + i) * strain), 0.25 + 1.5 * on + 2.5 * hit + strain);
        if (up < 0.05) return;
        // What is inside: plasma that climbs as it fills, turning.
        const [y0, h] = [Y0 + d[1], H * on];
        const col = mix3(cols[i]!, WHITE, 0.25 * hit + 0.25 * strain);
        if (on > 0.02) {
          const P = (y: number): V3 => [c.c[0], y0 + y, c.c[2]];
          s.st.ribbons.strip([P(0), P(h / 2), P(h)], () => 0.15, () => mul(col, (0.95 + 1.6 * hit + 1.0 * strain) * go), 2, i * 0.3, 1);
          s.st.ribbons.strip([P(-0.1), P(h / 2), P(h + 0.1)], () => 0.42, () => mul(col, 0.22 * go), 0);
          for (const j of [0, 1]) s.st.ribbons.strip(Array.from({ length: 17 }, (_, n) => add(P((n / 16) * h), at(n * 0.7 + t * 7 + j * Math.PI, 0.16, 0))), () => 0.035, () => mul(col, 1.3 * on * go), 0);
          s.st.dots.add(P(h * 0.5), 0.75, col, (0.35 + 0.9 * hit + 0.5 * strain) * go, 0);
          const R = rng(80 + i);
          for (let j = 0; j < 40 * s.q; j++) {
            const [ph, sp, r] = [R(), 0.6 + R(), 0.2 * Math.sqrt(R())];
            const y = ((t * sp + ph) % 1) * h;
            s.st.dots.add(add(P(y), at(ph * TAU + t * 3, r, 0)), 0.018, mix3(col, WHITE, 0.4), 1.8 * go * on, 1);
          }
        }
        if (hit > 0.05) {
          ring(s, [c.c[0], y0 + H / 2, c.c[2]], 0.3 + 0.9 * (1 - hit), 0.25, col, 1.1 * hit, i * 0.2);
          sparks(s, { n: 40, seed: 200 + i, time: t - c.on, from: top(i), v: (R) => { const a = R() * TAU; const v = 0.6 + 2 * R(); return [Math.cos(a) * v, 0.6 + 2.6 * R(), Math.sin(a) * v]; }, col: mix3(col, WHITE, 0.5), cool: col, life: 1, k: 0.8 });
        }
        // Current from cell to cell once all five are full.
        if (strain > 0.02) lightning(s, top(i), top((i + 1) % 5), { seed: i, col: mix3(col, WHITE, 0.3), k: 1.2 * strain, wide: 0.06, jag: 0.12 });
        if (t < 2.95 && i < 4 && on > 0.4) lightning(s, top(i), [0, 0.1, 0], { seed: i + 9, col, k: 0.55 * (1 - smooth(c.on + 0.2, c.on + 0.6, t)), wide: 0.05 });
      });
      // The node: its energy draws together into a crystal, which flies into the fifth cell.
      const form = smooth(1.3, 1.95, t);
      const fly = ease(seg(t, 2.25, 2.95));
      const home = add(cells[4]!.c, [0, Y0 + H * 0.5, 0]);
      const mid: V3 = [0, 1.15, 0];
      const pos = (f: number): V3 => add([lerp(mid[0], home[0], f), lerp(mid[1], home[1], f), lerp(mid[2], home[2], f)], [0, 1.0 * Math.sin(Math.PI * f), 0]);
      trefoil(s, [0, lerp(0.12, mid[1], ease(seg(t, 0.8, 1.6))), 0], lerp(0.6, 0.12, form), smooth(0.4, 0.9, t) * (1 - smooth(1.9, 2.15, t)), 0.2);
      const cr = form * (1 - smooth(2.9, 3.0, t));
      put(s, crystal, pos(fly), mulQ(spin([0, 1, 0], t * 3.2), spin([1, 0, 0], 0.25 + 2 * fly)), 2.5, cr);
      if (cr > 0.02) {
        const p = pos(fly);
        s.st.dots.add(p, 0.75, CYAN, 0.45 * cr, 0);
        ENERGY3.forEach((col, j) => s.st.dots.add(add(p, at(t * 5 + j * 2.094, 0.12, 0.1 * Math.sin(t * 4 + j))), 0.26, col, 0.8 * cr, 0));
        L.lamps.push({ p: add(p, [0, 0.2, 0]), r: 0.3, col: mul(mix3(CYAN, WHITE, 0.4), 4 * cr) });
        if (fly > 0) ENERGY3.forEach((col, j) => s.st.ribbons.strip(Array.from({ length: 16 }, (_, n) => { const f = clamp(fly - 0.4 * (1 - n / 15)); return add(pos(f), at(f * 22 + j * 2.094, 0.09, 0)); }), () => 0.055, (x) => mul(col, 1.5 * x * x * cr), 0));
        inflow(s, mid, { n: 120, seed: 5, r: 1.5, col: CYAN, k: form * (1 - fly) * 0.8 });
      }
      if (strain > 0) L.lamps.push({ p: [0, 1.6, 0], r: 0.6, col: mul(mix3(CYAN, GOLD, 0.6), 7 * strain) });
      if (t > G) {
        // They let go: five bolts into the sector, then one shaft of light out of it.
        const u = t - G;
        const k = Math.exp(-u * 5) * (u < 0.6 ? 1 : 0);
        for (let i = 0; i < 5; i++) for (const j of [0, 1]) lightning(s, top(i), [0, 0.03, 0], { seed: i * 2 + j, col: mix3(cols[i]!, WHITE, 0.45), k: 2.0 * k, wide: 0.12 - 0.05 * j, jag: 0.12 + 0.1 * j, beat: 0.045 });
        const up = 9 * easeOut(clamp(u / 0.4));
        const kk = (1.1 * Math.exp(-u * 1.7) + 0.06) * go;
        s.st.ribbons.strip([[0, 0.03, 0], [0, up / 2, 0], [0, up, 0]], () => 0.34, (x) => mul(GOLD, 1.15 * kk * (1 - x)), 2, 0.2, 1);
        s.st.ribbons.strip([[0, 0.03, 0], [0, up / 2, 0], [0, up, 0]], () => 1.1, (x) => mul(GOLD, 0.13 * kk * (1 - x)), 0);
        locked(s, G, { p: [0, 0.3, 0], r: 8 });
        plume(s, { n: 34, seed: 9, time: u, from: [0, 0, 0], life: 1.8, rise: 0.6, size: 0.42, spread: 1.6, col: DARK, thick: 0.45 });
        L.eye = [0, 0.8, 0];
        L.rays = 0.8 * kk;
      }
      const hum = 0.003 * strain;
      feel(s, [...cells.map((c) => [c.on, 0.006, 0.12] as const), [G, 0.034, 0.32]]);
      s.quake = { x: s.quake.x + hum * Math.sin(t * 71), y: s.quake.y + hum * Math.cos(t * 63), k: s.quake.k };
    };
  },
};

/** Mirror Relay: the node folds up into a crystal and climbs to the top of a figure whose other four points are relay mirrors; a lance from orbit strikes it, and the light runs from mirror to mirror and closes a star over the Field. */
const relay: Film = {
  id: "salvageRelay",
  title: "Relay complete",
  times: { total: 6.0, strike: 0.9, label: 3.0, count: 3.65, back: [5.05, 6.0] },
  cam: [
    { t: 0.9, look: [0, 1.1, 0], az: -34, el: 17, far: 6.0 },
    { t: 2.1, look: [0, 2.3, 0], az: -16, el: 6, far: 7.6 },
    { t: 3.7, look: [0, 2.15, 0], az: 10, el: 7, far: 8.4 },
    { t: 4.95, look: [0, 1.2, 0], az: 26, el: 21, far: 9.4 },
  ],
  sounds: (c) => {
    if (c(0.5)) snd("chart-charge", -2);
    for (let i = 0; i < 4; i++) if (c(1.0 + i * 0.14)) snd("constellation-link", -3 + i);
    if (c(2.15)) (snd("sky-beam", 2), snd("deep-drop", -2));
    if (c(2.6)) snd("deep-swell", -2);
    if (c(3.65)) (snd("home-shell", 1), snd("deep-boom", -3));
  },
  make(set) {
    const { b } = set;
    const C: V3 = [0, 2.3, 0];
    const RR = 1.85;
    // The star's points, the crystal at the top; the light visits every second one.
    const P = [0, 1, 2, 3, 4].map((i): V3 => { const a = Math.PI / 2 + (i / 5) * TAU; return add(C, [Math.cos(a) * RR, Math.sin(a) * RR, 0]); });
    const order = [0, 2, 4, 1, 3, 0];
    const mirrors = [1, 2, 3, 4].map((i, n) => {
      // It looks at the middle of the figure: its plate faces up (y) as built, turned in place later.
      const parts: Solid[] = [bevel(prism(6, 0.36, 0.36, -0.05, 0, MAT.liquid), 0.02, MAT.trim), bevel(prism(6, 0.27, 0.15, -0.2, -0.05, MAT.metal), 0.014), prism(6, 0.09, 0.05, -0.34, -0.2, MAT.metal), prism(6, 0.07, 0.03, -0.42, -0.34, MAT.glow)];
      for (let j = 0; j < 6; j++) {
        const a = ((j + 0.5) / 6) * TAU;
        parts.push(moved(bevel(prism(4, 0.07, 0.05, -0.09, 0.05, MAT.metal), 0.008), (p) => add([Math.cos(a) * 0.37, 0, Math.sin(a) * 0.37], p)));
        if (j % 2) parts.push(moved(bevel(hullOf([[0, -0.05, -0.09], [0, -0.05, 0.09], [0, -0.09, 0.09], [0, -0.09, -0.09]], [[0.42, 0.02, -0.05], [0.42, 0.02, 0.05], [0.42, 0, 0.05], [0.42, 0, -0.05]], MAT.metal), 0.006), (p) => { const x = p[0] + 0.36; return [Math.cos(a) * x - Math.sin(a) * p[2], p[1], Math.sin(a) * x + Math.cos(a) * p[2]]; }));
      }
      return { id: machine(b, [0, 0, 0], 0, parts), i, t0: 0.85 + n * 0.14 };
    });
    const crystal = machine(b, [0, 0, 0], 0, [bevel(prism(6, 0.03, 0.30, -0.55, 0, MAT.liquid), 0.014, MAT.trim), bevel(prism(6, 0.30, 0.03, 0, 0.55, MAT.liquid), 0.014, MAT.trim)]);
    const HIT = 2.15;
    const G = 3.65;
    const hop = (n: number) => HIT + 0.2 + (n * (G - HIT - 0.2)) / 5;
    return (s) => {
      const { t, look: L, T } = s;
      const go = stays(t, T);
      const lit = pulse(t, HIT, 0.03, 0.35);
      const lock = pulse(t, G, 0.03, 0.5);
      const off = ease(seg(t, T.back[0] - 0.25, T.back[1] - 0.35));
      L.edge = CYAN;
      L.veinCol = mix3(CYAN, GOLD, smooth(G, G + 0.15, t));
      L.rayCol = mix3(CYAN, GOLD, smooth(G, G + 0.15, t));
      answer(s, G, { before: (tl) => (tl.d < 0.1 ? { edge: 1.2 * smooth(0.3, 0.7, t) } : { edge: 0.45 * smooth(HIT, HIT + 0.3, t) }) });
      // The crystal: it forms in the node's own light, climbs.
      const form = easeOut(seg(t, 0.55, 1.05));
      const y = (tt: number): number => lerp(0.75, P[0]![1], ease(seg(tt, 0.95, 1.95)));
      const c: V3 = [0, y(t) - (P[0]![1] - 0.4) * off, 0];
      put(s, crystal, c, mulQ(spin([0, 1, 0], t * 2.4), spin([0, 0, 1], 0.12)), 2, form * (1 - smooth(0.6, 1, off)));
      trefoil(s, [0, lerp(0.12, 0.75, ease(seg(t, 0.35, 0.9))), 0], lerp(0.6, 0.16, form), smooth(0.15, 0.45, t) * (1 - smooth(1.0, 1.35, t)), 0.2);
      const ck = form * go;
      const heart = smooth(HIT, HIT + 0.1, t);
      s.st.dots.add(c, 0.9 + 0.7 * lit, mix3(CYAN, GOLD, smooth(G, G + 0.2, t)), ck * (0.4 + 0.5 * heart + lit + lock), 0);
      ENERGY3.forEach((col, j) => s.st.dots.add(add(c, at(t * 5 + j * 2.094, 0.13, 0.16 * Math.sin(t * 4 + j * 2))), 0.3, col, ck * (0.7 + 0.4 * heart), 0));
      const trailK = ck * smooth(0.95, 1.2, t) * (1 - smooth(1.9, 2.3, t));
      if (trailK > 0.01) ENERGY3.forEach((col, j) => s.st.ribbons.strip(Array.from({ length: 20 }, (_, n) => { const tt = t - 0.022 * (19 - n); return add([0, y(tt) - 0.3, 0], at(tt * 6 + j * 2.094, 0.14, 0)); }), () => 0.06, (x) => mul(col, 1.4 * trailK * x), 0));
      L.lamps.push({ p: add(c, [0, 0, 0.6]), r: 0.4, col: mul(mix3(CYAN, WHITE, 0.3), ck * (2 + 9 * lit + 3 * heart)) });
      // The mirrors swing in out of the dark and turn their faces inwards.
      for (const m of mirrors) {
        const u = easeOut(seg(t, m.t0, m.t0 + 0.75));
        const to = P[m.i]!;
        const wayIn = unit(sub(to, C));
        const p = add(to, add(mul(wayIn, 7 * (1 - u) + 7 * off * off), [0, 0, -4 * (1 - u) * (m.i % 2 ? 1 : -1)]));
        const face = upTo(unit(add(mul(wayIn, -1), [0, 0, 0.5])));
        const n = order.indexOf(m.i);
        const h = pulse(t, hop(n), 0.02, 0.25);
        put(s, m.id, add(p, mul(wayIn, 0.10 * h)), mulQ(face, spin([0, 1, 0], 4 * (1 - u) + 0.35 * t)), 0.5 + u + 3 * h + 2 * lock, u > 0 ? 1 : 0);
        s.st.dots.add(p, 0.5, L.veinCol, (0.25 * u + 1.3 * h + 0.9 * lock) * go * (1 - off), 0);
        if (u > 0 && u < 1) s.st.ribbons.strip([add(p, mul(wayIn, 0.5 + 2.5 * (1 - u))), add(p, mul(wayIn, 0.4))], () => 0.07, (x) => mul(CYAN, 1.6 * x * (1 - u)), 0);
        if (h > 0.05) sparks(s, { n: 34, seed: 300 + m.i, time: t - hop(n), from: p, v: (R) => add(mul(wayIn, -0.6 - 1.6 * R()), [(R() - 0.5) * 3, (R() - 0.5) * 3, (R() - 0.5) * 3]), col: mix3(CYAN, WHITE, 0.6), cool: CYAN, life: 0.8, g: 1.5, k: 0.8 });
      }
      // The lance from orbit.
      const beamK = (smooth(HIT - 0.02, HIT + 0.03, t) * (0.7 + 1.2 * lit) - 0) * (1 - smooth(G + 0.1, G + 0.7, t));
      if (beamK > 0.01) {
        const top: V3 = [0, 17, 0];
        const m = mul(add(c, top), 0.5);
        s.st.ribbons.strip([c, m, top], () => 0.24, () => mul(CYAN, beamK), 2, 0.4, 1);
        s.st.ribbons.strip([c, m, top], () => 0.7, () => mul(CYAN, 0.14 * beamK), 0);
      }
      // The light runs the star: three strands round a white heart.
      const goldNow = smooth(G - 0.05, G + 0.15, t);
      for (let n = 0; n < 5; n++) {
        const w = seg(t, hop(n), hop(n + 1));
        if (w <= 0) continue;
        const k = (0.75 + 1.3 * lock + 0.7 * Math.exp(-(t - hop(n)) * 3)) * go * (1 - smooth(0, 0.35, off));
        stream(s, straight(order[n] ? P[order[n]!]! : c, order[n + 1] ? P[order[n + 1]!]! : c), { to: w, k, col: mix3(mix3(ENERGY3[n % 3]!, CYAN, 0.45), GOLD, goldNow), seed: n + 40, wide: 0.05, steps: 22, packets: 26, speed: 1.6 });
      }
      if (t > G) {
        const u = t - G;
        // The star's own light: its points flare outwards; motes fall over the Field.
        P.forEach((p, i) => { const d = unit(sub(p, C)); const l = 2.6 * easeOut(clamp(u / 0.35)); s.st.ribbons.strip([p, add(p, mul(d, l / 2)), add(p, mul(d, l))], () => 0.16, (x) => mul(GOLD, 1.6 * lock * (1 - x)), 0, i * 0.2); });
        s.st.dots.add(C, 1.9, GOLD, 0.5 * lock + 0.10 * go, 0);
        const R = rng(71);
        for (let i = 0; i < 260 * s.q; i++) {
          const [a, r, ph, sp] = [R() * TAU, RR * Math.sqrt(R()), R(), 0.5 + R()];
          const f = u * 0.55 * sp - ph * 0.5;
          if (f <= 0 || f >= 1) continue;
          s.st.dots.add([Math.cos(a) * r * (1 + f), C[1] + Math.sin(a) * r - f * f * 2.6, (R() - 0.5) * 2 * f], 0.022, mix3(GOLD, WHITE, R() * 0.5), 2 * go * Math.sin(Math.PI * f), 1);
        }
        locked(s, G, { p: [0, 0.2, 0], r: 7, k: 0.75 });
        L.eye = C;
        L.rays = 0.6 * Math.exp(-u) * go;
        L.flash = 0.2 * lock;
      } else {
        L.eye = c;
        L.rays = 0.35 * heart;
        L.flash = 0.16 * lit;
        L.flashCol = [0.7, 0.9, 1];
      }
      feel(s, [[HIT, 0.018, 0.25], [G, 0.016, 0.25]]);
    };
  },
};

export const SALVAGE_A = [gridOnline, fusion, cascade, relay];
