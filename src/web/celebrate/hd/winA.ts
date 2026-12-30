/**
 * The high-detail wins, first part (designer 2026-12-25): Mission Complete, Perimeter Sweep, Sector Flip
 * and Chain Surge. Each keeps the idea and the name of its first version and tells it on the 3D board.
 */

import { playCelebrationSound as snd } from "../../briefing/soundHooks.js";
import { add, air, at, board, clamp, clock, CYAN, DARK, domeCells, ease, easeOut, flatPanel, GOLD, lerp, lightning, mix3, mul, plume, pulse, ring, rng, seg, shakeOf, smooth, spin, sparks, sub, TAU, unit, VIOLET, WHITE, type Shot, type Tile, type V3 } from "./film.js";
import { bevel, MAT, moved, prism } from "./solid.js";
import { gilded, type WinFilm, type WinSet } from "./win.js";

const deg = (x: number) => (x * 180) / Math.PI;
/** The side a direction is seen from, as a camera's `az`. */
const azOf = (d: V3) => deg(Math.atan2(d[0], d[2]));
/** Away from the sector the last unit left; from the middle: to the right. */
export const away = (set: WinSet): V3 => (Math.hypot(set.from.x, set.from.z) > 0.6 ? unit([-set.from.x, 0, -set.from.z]) : [1, 0, 0]);
/** Dust, sparks and a ring where something heavy meets the board. */
export function thud(s: Shot, p: V3, time: number, k: number, col: V3, seed: number): void {
  if (time <= 0 || time > 1.6) return;
  ring(s, [p[0], 0.05, p[2]], 0.5 + 1.5 * k * easeOut(clamp(time / 0.6)), 0.24, col, 0.7 * k * (1 - clamp(time / 0.6)), seed * 0.13);
  sparks(s, { n: 34, seed: 900 + seed, time, from: [p[0], 0.06, p[2]], v: (R) => { const a = R() * TAU; const v = (1.2 + 2.6 * R()) * k; return [Math.cos(a) * v, 0.5 + 2.2 * R() * k, Math.sin(a) * v]; }, col: mix3(col, WHITE, 0.5), cool: col, life: 0.9, k: 0.8 });
}

/** Mission Complete: a wall of energy stands up at the Field's edge and rolls over the whole of it; the sectors heave under it and answer with light. */
const missionComplete: WinFilm = {
  id: "missionComplete",
  total: 7.2,
  slam: 4.75,
  gold: 4.35,
  acts: [1.3, 4.35, 6.2],
  cam: (set) => {
    const u = away(set);
    const a = azOf(u);
    const s = a > 0 ? -1 : 1;
    return [
      { t: 1.05, look: mul(u, -2.4), az: a + 30 * s, el: 24, far: 9.4 },
      { t: 2.2, look: add(mul(u, -1.5), [0, 0.7, 0]), az: a + 38 * s, el: 9, far: 6.0 },
      { t: 3.3, look: add(mul(u, 1.6), [0, 0.8, 0]), az: a + 62 * s, el: 8, far: 6.4 },
      { t: 4.4, look: [0, 0.5, 0], az: a + 96 * s, el: 17, far: 10.0 },
      { t: 7.2, look: [0, -1.1, 0], az: a + 122 * s, el: 25, far: 11.4 },
    ];
  },
  sounds: (c) => {
    if (c(0.75)) snd("spire-ignition", 1);
    if (c(1.45)) snd("grid-sweep", 1);
    if (c(2.0)) snd("deep-swell", -2);
    if (c(4.35)) (snd("forge-ignite"), snd("deep-boom", -2));
  },
  make(set) {
    const u = away(set);
    const v: V3 = [-u[2], 0, u[0]];
    const R = set.reach;
    const [A, B] = [1.25, 3.95];
    const place = (w: number, f: number, y: number): V3 => add(add(mul(u, f - (0.10 * w * w) / R), mul(v, w)), [0, y, 0]);
    const N = Math.ceil((2.3 * R) / 1.15);
    const burst = Array.from({ length: 16 }, (_, i) => ({ t: A + ((B - A) * (i + 0.5)) / 16, w: (((i * 7) % 16) / 15 - 0.5) * 1.7 * R }));
    return (s) => {
      const { t, look: L } = s;
      const at0 = (tt: number) => lerp(-R - 1.0, R + 1.6, ease(seg(tt, A, B)) * 0.55 + seg(tt, A, B) * 0.45);
      const f = at0(t);
      const on = smooth(0.7, 1.2, t) * (1 - smooth(B - 0.15, B + 0.15, t));
      const flick = 0.9 + 0.1 * Math.sin(t * 47);
      const G = 4.35;
      const tau = (d: number) => { let [a, b] = [A, B]; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (at0(m) < d) a = m; else b = m; } return a; };
      const lit = pulse(t, G, 0.04, 0.5);
      board(s, [{ at: G, speed: 8, amp: 0.2, from: [set.from.x, 0, set.from.z] }], (tl) => {
        const d = tl.x * u[0] + tl.z * u[2];
        const w = tl.x * v[0] + tl.z * v[2];
        const x = d + (0.10 * w * w) / R - f;
        const hump = on * 0.62 * Math.exp(-((x / 1.05) ** 2));
        const past = t - tau(d + (0.10 * w * w) / R);
        const bob = past > 0 ? 0.12 * Math.exp(-past * 3) * Math.sin(past * 11) : 0;
        const slope = (-2 * x * hump) / (1.05 * 1.05);
        const g = gilded(t, G, Math.hypot(tl.x - set.from.x, tl.z - set.from.z));
        return { d: [0, hump + bob, 0], q: spin([v[0], 0, v[2]], slope * 0.55), edge: Math.max(g.edge, past > -0.1 ? 0.55 + 2.4 * Math.exp(-Math.abs(past) * 5) : 0), gold: g.gold };
      });
      L.eye = place(0, f, 0.8);
      L.rayCol = CYAN;
      if (on > 0.01) {
        const H = 3.1 * (0.35 + 0.65 * smooth(0.8, 1.6, t));
        for (let i = 0; i < N; i++) {
          const w0 = (i / N - 0.5) * 2.3 * R;
          const w1 = ((i + 1) / N - 0.5) * 2.3 * R;
          const [p, q] = [place(w0, f, 0), place(w1, f, 0)];
          s.st.panels.add(add(mul(add(p, q), 0.5), [0, H / 2, 0]), mul(sub(q, p), 0.51), [0, H / 2, 0], 3, on * 1.06, 0.55 + 0.35 * Math.sin(t * 9 + i), CYAN, 0.62 * on * flick, i * 0.173);
        }
        const line = (y: number, back: number, n = 72) => Array.from({ length: n }, (_, i) => { const w = (i / (n - 1) - 0.5) * 2.3 * R; return place(w, f - back, y + (y > 1 ? 0.09 * Math.sin(w * 1.9 + t * 5) + 0.05 * Math.sin(w * 4.3 - t * 7 + back * 30) : 0)); });
        s.st.ribbons.strip(line(H, 0), () => 0.24, () => mul(CYAN, 1.2 * on), 1, 0.2, 1.4);
        s.st.ribbons.strip(line(0.05, 0), () => 0.16, () => mul(mix3(CYAN, WHITE, 0.35), 1.6 * on), 0);
        s.st.ribbons.strip(line(H * 0.55, 0.12), () => 0.34, () => mul(VIOLET, 0.8 * on), 1, 0.7, 1.9);
        for (let i = 0; i < 9; i++) {
          const w = Math.sin(i * 12.9 + Math.floor(t * 11) * 3.7) * 1.05 * R;
          lightning(s, place(w, f, H * (0.6 + 0.4 * Math.sin(i))), place(w + Math.sin(i * 5.1), f + 0.8 * Math.cos(i * 3), 0.03), { seed: i, col: CYAN, k: on, wide: 0.06, jag: 0.22 });
        }
        // Grains of energy streaming up the wall and off its crest.
        const Rn = rng(12);
        for (let i = 0; i < 900 * s.q; i++) {
          const [w, sp, ph, dz] = [(Rn() - 0.5) * 2.3 * R, 0.5 + Rn(), Rn(), Rn()];
          const y = ((t * sp * 0.8 + ph) % 1) * H * 1.35;
          const back = 0.10 + dz * 0.5 * Math.max(0, y - H * 0.8) + 0.12 * dz;
          const p = place(w + 0.2 * Math.sin(y * 3 + ph * 9), f - back, y);
          s.st.ribbons.strip([add(p, [0, -0.10 * sp, 0]), p], () => 0.008, () => mul(mix3(CYAN, dz > 0.6 ? VIOLET : WHITE, dz * 0.6), 3.4 * on * Math.sin(Math.PI * clamp(y / (H * 1.35)))), 0);
        }
        for (let i = -1; i <= 1; i++) L.lamps.push({ p: place(i * R * 0.6, f, 0.9), r: 0.7, col: mul(CYAN, 7 * on * flick) });
        L.vols.push({ c: place(0, f - 1.3, 0.35), r: R * 0.95, stretch: [0.35 + 0.65 * Math.abs(v[0]), 0.12, 0.35 + 0.65 * Math.abs(v[2])], gone: 0.35, heat: 0.4, thick: 0.35 * on, kind: 1, tint: CYAN, smoke: [0.05, 0.08, 0.12] });
      }
      burst.forEach((b, i) => sparks(s, { n: 60, seed: 100 + i, time: t - b.t, from: place(b.w, at0(b.t), 0.08), v: (Rr) => add(mul(u, 1 + 4 * Rr()), add(mul(v, (Rr() - 0.5) * 4), [0, 1 + 3.6 * Rr(), 0])), col: mix3(CYAN, WHITE, 0.55), cool: CYAN, life: 1.1, k: 0.8, spread: 0.45 }));
      if (t > G) finale(s, set, t - G, lit);
      s.quake = shakeOf(t, [[A, 0.008, 0.3], [G, 0.022, 0.3]]);
      const hum = 0.0028 * on;
      s.quake = { x: s.quake.x + hum * Math.sin(t * 71), y: s.quake.y + hum * Math.cos(t * 63), k: s.quake.k };
      L.shake = clamp(s.quake.k * 14);
      L.rays = 0.45 * on;
      air(s, 200, CYAN, 0.7 * (1 - smooth(G, G + 0.6, t)), 0.2, R);
    };
  },
};

/** The sectors answer: a column of golden light out of every one of them, motes climbing, a ring over the Field. */
export function finale(s: Shot, set: WinSet, time: number, lit: number, o: { beams?: number; col?: V3 } = {}): void {
  const { look: L } = s;
  const col = o.col ?? GOLD;
  const F = set.from;
  const beams = o.beams ?? 1;
  L.eye = [F.x, 0.4, F.z];
  // The light itself warms: the Field in evening gold.
  const warm = smooth(0, 0.8, time) * 0.75;
  L.keyCol = mix3(L.keyCol, [2.3, 1.55, 0.85], warm);
  L.envTint = mix3(L.envTint, [1.2, 1.0, 0.8], warm);
  L.flash = Math.max(L.flash, 0.22 * lit);
  L.flashCol = [1, 0.86, 0.6];
  ring(s, [F.x, 0.08, F.z], 0.4 + 2.6 * set.reach * easeOut(clamp(time / 1.5)), 0.10, col, 1.7 * (1 - clamp(time / 1.5)), 0.4);
  const k0 = beams * (1 - smooth(1.6, 2.7, time) * 0.75);
  set.tiles.forEach((tl, i) => {
    const d = Math.hypot(tl.x - F.x, tl.z - F.z);
    const u = time - d / 9;
    if (u <= 0) return;
    const up = easeOut(clamp(u / 0.7));
    const k = k0 * (0.35 + 1.1 * Math.exp(-u * 2.4)) * (0.8 + 0.2 * Math.sin(s.t * 3 + i * 1.7));
    const H = 3.6 * up * (0.75 + 0.25 * Math.sin(i * 2.4));
    s.st.ribbons.strip([[tl.x, 0.02, tl.z], [tl.x, H * 0.4, tl.z], [tl.x, H, tl.z]], () => 0.42, (x) => mul(col, 0.62 * k * (1 - x) ** 1.2), 1, i * 0.21, 1.2);
    s.st.ribbons.strip([[tl.x, 0.02, tl.z], [tl.x, H * 0.45, tl.z], [tl.x, H * 1.15, tl.z]], (x) => 0.75 * (1 - 0.2 * x), (x) => mul(col, 0.085 * k * (1 - x) ** 1.4), 0);
    s.st.dots.add([tl.x, 0.10, tl.z], 0.5, col, 0.28 * k, 0);
    const R = rng(300 + i);
    for (let j = 0; j < 14 * s.q; j++) {
      const [a, r, sp, ph] = [R() * TAU, 0.72 * Math.sqrt(R()), 0.5 + R(), R()];
      const life = (u * 0.42 * sp + ph * Math.min(1, u)) % 1;
      const p: V3 = [tl.x + Math.cos(a + life * 2) * r, 0.05 + life * 3.4, tl.z + Math.sin(a + life * 2) * r];
      s.st.dots.add(p, 0.012 + 0.012 * R(), mix3(col, WHITE, R() * 0.5), 2.2 * k0 * Math.sin(Math.PI * life), 1);
    }
  });
  L.lamps.push({ p: [F.x, 1.2, F.z], r: 1.0, col: mul(col, 12 * lit + 1.6 * k0) }, { p: [0, 2.6, 0], r: 2.5, col: mul(col, 9 * lit + 3 * k0) });
}

/** A pylon of the perimeter: a gunmetal mast with a lit slot, its foot at 0. */
function pylon(b: WinSet["b"], c: V3, a: number, h: number): number {
  const go = (s: ReturnType<typeof prism>) => moved(s, (p) => add(c, [p[0] * Math.cos(a) - p[2] * Math.sin(a), p[1], p[0] * Math.sin(a) + p[2] * Math.cos(a)]));
  const id = b.add(go(bevel(prism(6, 0.30, 0.20, -1.6, 0.35, MAT.metal), 0.02)), 90, c);
  b.onto(id, go(bevel(prism(4, 0.17, 0.09, 0.35, h, MAT.metal), 0.014)));
  b.onto(id, go(moved(prism(4, 0.035, 0.022, 0.42, h * 0.93, MAT.glow), (p) => [p[0] - 0.105 + 0.02 * p[1], p[1], p[2]])));
  for (const y of [0.55, 0.78]) b.onto(id, go(bevel(prism(6, 0.21 - y * 0.03, 0.21 - y * 0.03, h * y, h * y + 0.07, MAT.metal), 0.01)));
  for (const z of [-1, 1]) b.onto(id, go(moved(bevel(prism(4, 0.10, 0.02, 0.0, h * 0.62, MAT.metal), 0.008), (p) => [p[0] + 0.10, p[1], p[2] + z * (0.24 - 0.10 * (p[1] / h))])));
  b.onto(id, go(prism(6, 0.05, 0.015, h, h + 0.22, MAT.glow)));
  return id;
}

/** Perimeter Sweep: twelve pylons rise out of the dark round the Field; a ring of light runs out to them, walls spring up between them, and a dome closes over the whole. */
const perimeterSweep: WinFilm = {
  id: "perimeterSweep",
  total: 7.3,
  slam: 4.9,
  gold: 4.5,
  acts: [2.15, 4.5, 6.3],
  cam: () => [
    { t: 1.0, look: [0, 0.6, 0], az: -24, el: 22, far: 11.5 },
    { t: 2.1, look: [0, 0.8, 0], az: 4, el: 7, far: 8.4 },
    { t: 3.3, look: [0, 1.4, 0], az: 34, el: 6, far: 9.4 },
    { t: 4.5, look: [0, 1.0, 0], az: 62, el: 14, far: 12.6 },
    { t: 7.3, look: [0, -0.5, 0], az: 92, el: 21, far: 14.2 },
  ],
  sounds: (c) => {
    if (c(0.75)) snd("claim-build", -4);
    if (c(2.15)) (snd("grid-sweep"), snd("deep-drop", -3));
    if (c(2.95)) snd("home-shell", 0);
    if (c(4.5)) (snd("orbital-lock", 1), snd("deep-boom", -2));
  },
  make(set) {
    const R = set.reach + 0.35;
    const H = 2.0;
    const N = 12;
    const PY = Array.from({ length: N }, (_, i) => {
      const a = (i / N) * TAU + TAU / 24;
      return { a, c: at(a, R, 0), id: pylon(set.b, at(a, R, 0), a, H) };
    });
    const F: V3 = [set.from.x, 0.05, set.from.z];
    const RUN = 2.15;
    const G = 4.5;
    const speed = (R + Math.hypot(F[0], F[2])) / 0.85;
    const cells = domeCells(1);
    return (s) => {
      const { t, look: L } = s;
      const lit = pulse(t, G, 0.04, 0.5);
      const w = (t - RUN) * speed;
      board(s, [{ at: RUN, speed, amp: 0.34, from: F }, { at: G, speed: 9, amp: 0.13, from: F }], (tl) => {
        const past = t - RUN - Math.hypot(tl.x - F[0], tl.z - F[2]) / speed;
        const g = gilded(t, G, Math.hypot(tl.x, tl.z));
        return { edge: Math.max(g.edge, past > 0 ? 0.6 + 2.6 * Math.exp(-past * 4) : 0), gold: g.gold };
      });
      L.rayCol = CYAN;
      L.veinCol = mix3(CYAN, GOLD, smooth(G - 0.12, G + 0.12, t));
      const col = L.veinCol;
      PY.forEach((p, i) => {
        const up = easeOut(seg(t, 0.55 + i * 0.075, 1.35 + i * 0.075));
        const hit = RUN + Math.hypot(p.c[0] - F[0], p.c[2] - F[2]) / speed;
        const on = smooth(hit, hit + 0.12, t);
        s.st.table.set(p.id, p.c, [0, -5.5 * (1 - up), 0], spin([0, 1, 0], (1 - up) * 2.4), up > 0 ? 1 : 0, 0, 0, 0, 0.12 + 0.9 * on + 2 * pulse(t, hit, 0.05, 0.3) + lit);
        const top: V3 = add(p.c, [0, H + 0.1 - 5.5 * (1 - up), 0]);
        if (on > 0) s.st.dots.add(top, 0.34, col, 0.8 * on + 1.5 * pulse(t, hit, 0.05, 0.3), 0);
        if (on > 0) s.st.dots.add(top, 0.10, WHITE, 2 * on, 1);
        sparks(s, { n: 50, seed: 400 + i, time: t - hit, from: add(p.c, [0, 0.7, 0]), v: (Rr) => { const a = p.a + (Rr() - 0.5) * 2; const v = 1 + 3.4 * Rr(); return [Math.cos(a) * v, 1 + 3 * Rr(), Math.sin(a) * v]; }, col: mix3(CYAN, WHITE, 0.5), cool: CYAN, life: 1.1, k: 0.9 });
        // The wall to the next pylon.
        const q = PY[(i + 1) % N]!;
        const wall = smooth(2.85 + (i % 3) * 0.06, 3.5 + (i % 3) * 0.06, t);
        if (wall > 0) {
          const m = mul(add(p.c, q.c), 0.5);
          s.st.panels.add([m[0], H * 0.5, m[2]], mul(sub(q.c, p.c), 0.5), [0, H * 0.5, 0], 3, wall * 1.06, 0.12 + 0.2 * lit, col, 0.42 + 0.2 * lit, i * 0.173);
          s.st.ribbons.strip([top, add(add(mul(add(top, add(q.c, [0, H + 0.1, 0])), 0.5), mul(unit(m), 0.12)), [0, 0.06, 0]), add(q.c, [0, H + 0.1, 0])], () => 0.12, () => mul(col, 1.1 * wall), 1, i * 0.3, 0.8);
        }
      });
      // The core rises where the last unit stood, and lets the ring go.
      const core = smooth(1.2, 2.1, t) * (1 - smooth(RUN + 0.1, RUN + 0.9, t));
      s.st.ribbons.strip([F, add(F, [0, 1.6, 0]), add(F, [0, 5.5, 0])], (k) => 0.30 * (1 - 0.5 * k), (k) => mul(CYAN, 0.9 * core * (1 - k)), 2, 0, 0.8);
      s.st.dots.add(add(F, [0, 0.3, 0]), 1.0, CYAN, 0.9 * core, 0);
      L.lamps.push({ p: add(F, [0, 0.8, 0]), r: 0.4, col: mul(CYAN, 6 * core + 14 * pulse(t, RUN, 0.03, 0.3)) });
      if (w > 0 && t < RUN + 1.2) {
        const k = 1 - smooth(RUN + 0.75, RUN + 1.15, t);
        ring(s, [F[0], 0.12, F[2]], w, 0.07, CYAN, 2.2 * k, 0.2);
        ring(s, [F[0], 0.5, F[2]], w * 0.97, 0.05, mix3(CYAN, VIOLET, 0.5), 1.0 * k, 0.6);
        const Rn = rng(77);
        for (let i = 0; i < 620 * s.q; i++) {
          const [a, y, b] = [Rn() * TAU + 0.6 * t, Rn(), Rn()];
          const r = w - b * b * 1.4;
          if (r < 0.1) continue;
          const p: V3 = [F[0] + Math.cos(a) * r, 0.06 + y * y * 1.1 * (1 + b), F[2] + Math.sin(a) * r];
          s.st.ribbons.strip([[F[0] + Math.cos(a - 0.03) * (r - 0.18), p[1], F[2] + Math.sin(a - 0.03) * (r - 0.18)], p], () => 0.010, () => mul(mix3(CYAN, WHITE, y), 3.4 * k * (1 - b)), 0);
        }
        L.flash = 0.14 * pulse(t, RUN, 0.03, 0.2);
        L.flashCol = [0.5, 0.85, 1];
        L.eye = F;
      }
      // The dome: cells run up from the walls and meet over the middle.
      cells.forEach((c, i) => {
        const h = c.n[1];
        const born = smooth(3.2 + h * 0.95, 3.45 + h * 0.95, t);
        if (born <= 0) return;
        const p: V3 = [c.p[0] * R, H + c.p[1] * R * 0.62, c.p[2] * R];
        const n = unit([c.n[0], c.n[1] / 0.62, c.n[2]]);
        const y = unit([n[1] * c.x[2] - n[2] * c.x[1], n[2] * c.x[0] - n[0] * c.x[2], n[0] * c.x[1] - n[1] * c.x[0]]);
        const out = 1 + (1 - born) * 0.25;
        s.st.panels.add([p[0] * out, p[1] * out, p[2] * out], mul(c.x, 0.165 * R), mul(y, 0.165 * R * lerp(0.75, 1, h)), 8, (1 - born) * born * 3 + 0.5 * pulse(t, G + (1 - h) * 0.4, 0.05, 0.25), 0, col, (0.30 + 0.9 * (1 - born)) * born, (i * 0.37) % 1);
      });
      if (t > G) {
        finale(s, set, t - G, lit, { beams: 0.5 });
        L.eye = [0, H + R * 0.5, 0];
        s.st.dots.add([0, H + R * 0.62, 0], 1.6, GOLD, 1.8 * lit, 0);
      }
      L.rays = 0.5 * core + 0.6 * lit;
      const q = shakeOf(t, [[RUN, 0.014, 0.25], [G, 0.018, 0.25]]);
      const rum = 0.002 * smooth(0.6, 1, t) * (1 - smooth(2, 2.3, t));
      s.quake = { x: q.x + rum * Math.sin(t * 80), y: q.y + rum * Math.cos(t * 73), k: q.k };
      L.shake = clamp(q.k * 14);
      air(s, 180, col, 0.6, 0.12, R);
    };
  },
};

/** Sector Flip: every sector is thrown up out of its place, turns right over in slow motion, and slams home, one ring after another. */
const FLIP_T = { from: 1.05, step: 0.2, long: 1.1 };
const flipRun = clock([[0, 1], [1.9, 1], [2.25, 0.42], [3.0, 0.42], [3.35, 1.55], [9, 1.55]]);
const flipAt = (d: number) => FLIP_T.from + d * FLIP_T.step;
/** The film second at which the flips' own clock shows `x`. */
const flipTime = (x: number) => { let [a, b] = [0, 9]; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (flipRun(m) < x) a = m; else b = m; } return a; };
const sectorFlip: WinFilm = {
  id: "sectorFlip",
  total: 7.4,
  slam: 5.05,
  gold: 4.75,
  acts: [1.05, 4.75, 6.4],
  cam: (set) => {
    const a = azOf(away(set)) > 0 ? -1 : 1;
    return [
      { t: 0.95, look: [0, 0.3, 0], az: 20 * a, el: 30, far: 9.6 },
      { t: 2.2, look: [0, 0.9, 0], az: 42 * a, el: 8, far: 6.6 },
      { t: 3.2, look: [0, 1.1, 0], az: 74 * a, el: 5, far: 5.8 },
      { t: 4.5, look: [0, 0.6, 0], az: 104 * a, el: 17, far: 9.8 },
      { t: 7.4, look: [0, -1.1, 0], az: 130 * a, el: 25, far: 11.4 },
    ];
  },
  sounds: (c, set) => {
    if (c(0.9)) snd("deep-drop", -3);
    if (c(1.0)) snd("escort-spiral", 1);
    // One landing a ring, not one a sector.
    for (let d = 0; d < 2 * set.reach; d += 1.75) if (c(flipTime(flipAt(d) + FLIP_T.long)) && set.byDistance().some((x) => Math.abs(x.d - d) < 0.88)) snd("mecha-land", -2);
    if (c(4.75)) (snd("forge-lattice", 2), snd("deep-boom", -2));
  },
  make(set) {
    const F = set.from;
    const list = set.byDistance().map(({ tl, d }, i) => ({ tl, d, land: flipTime(flipAt(d) + FLIP_T.long), i, turns: 1, ax: d > 0.1 ? unit([(tl.z - F.z) / d, 0, -(tl.x - F.x) / d]) as V3 : ([1, 0, 0] as V3) }));
    const by = new Map(list.map((x) => [x.tl.id, x]));
    const G = 4.75;
    const lands = list.map((x) => x.land).sort((a, b) => a - b);
    return (s) => {
      const { t, look: L } = s;
      const T = flipRun(t);
      const lit = pulse(t, G, 0.04, 0.5);
      board(s, [...[0, 1, 2, 3, 4, 5].map((i) => ({ at: lands[Math.floor((i / 6) * lands.length)]!, speed: 9, amp: 0.05, from: [F.x, 0, F.z] as V3 })), { at: G, speed: 9, amp: 0.1, from: [F.x, 0, F.z] as V3 }], (tl) => {
        const x = by.get(tl.id)!;
        const u = clamp((T - flipAt(x.d)) / FLIP_T.long);
        const g = gilded(t, G, x.d);
        const after = t - x.land;
        if (u <= 0) return { edge: 0.9 * smooth(flipAt(x.d) - 0.35, flipAt(x.d), T), gold: 0, d: [0, -0.08 * smooth(flipAt(x.d) - 0.25, flipAt(x.d), T), 0] };
        // Thrown up fast, hanging, then down hard.
        const h = 2.05 * (1 - (2 * u - 1) ** 2) * (1 + 0.12 * Math.sin(x.i));
        const turn = TAU * (u < 1 ? ease(clamp(u * 1.04)) : 1);
        return { d: [0, h - (after > 0 ? 0.09 * Math.exp(-after * 9) : 0), 0], q: spin(x.ax, turn), edge: Math.max(g.edge, u < 1 ? 1.6 : 0.5 + 2 * Math.exp(-after * 4)), gold: g.gold };
      });
      L.edge = CYAN;
      for (const x of list) {
        const u = (T - flipAt(x.d)) / FLIP_T.long;
        if (u > 0 && u < 1) {
          // The drive of light that throws it: a glow in the empty place, streaks under the plate.
          const k = Math.exp(-u * 3.2);
          s.st.dots.add([x.tl.x, -0.1, x.tl.z], 1.0, CYAN, 1.3 * k + 0.25, 0);
          const h = 2.05 * (1 - (2 * u - 1) ** 2);
          const R = rng(600 + x.i);
          for (let j = 0; j < 26 * s.q; j++) {
            const [a, r, sp] = [R() * TAU, 0.75 * Math.sqrt(R()), R()];
            const y = h * (0.15 + 0.8 * sp) - 0.45;
            const p: V3 = [x.tl.x + Math.cos(a) * r, y, x.tl.z + Math.sin(a) * r];
            s.st.ribbons.strip([add(p, [0, -0.35 * k - 0.03, 0]), p], () => 0.010, () => mul(CYAN, 3.2 * (k + 0.12)), 0);
          }
        }
        thud(s, [x.tl.x, 0, x.tl.z], t - x.land, 1, CYAN, x.i);
      }
      const mid = list[Math.floor(list.length * clamp((T - 1.3) / 1.8, 0, 0.99))]!.tl;
      L.lamps.push({ p: [mid.x, -0.4, mid.z], r: 0.8, col: mul(CYAN, 7 * smooth(1, 1.4, t) * (1 - smooth(4, 4.6, t))) }, { p: [0, 3.4, 0], r: 2, col: mul([0.7, 0.8, 1], 5 * smooth(1.6, 2.2, t) * (1 - smooth(3.6, 4.2, t))) });
      plume(s, { n: 40, seed: 9, time: t - 3.3, from: [0, 0.0, 0], life: 1.9, rise: 0.5, size: 0.5, spread: set.reach * 0.8, col: DARK, thick: 0.35 });
      if (t > G) finale(s, set, t - G, lit);
      s.quake = shakeOf(t, [[1.05, 0.01, 0.2], ...lands.filter((_, i) => i % 3 === 0).map((x) => [x, 0.006, 0.09] as const), [G, 0.016, 0.25]]);
      L.shake = clamp(s.quake.k * 14);
      air(s, 200, CYAN, 0.7, 0.18, set.reach);
    };
  },
};

/** Chain Surge: a bolt out of the sky strikes the sector the last unit left; a mast rises from each sector the surge reaches and throws it on, until the whole Field fires back into the sky. */
const surgeWays = (set: WinSet): { tl: Tile; from?: Tile; at: number }[] => {
  const pairs = set.pairs();
  const next = new Map<Tile, Tile[]>();
  for (const [a, b] of pairs) (next.set(a, [...(next.get(a) ?? []), b]), next.set(b, [...(next.get(b) ?? []), a]));
  const out: { tl: Tile; from?: Tile; at: number }[] = [{ tl: set.from, at: 0 }];
  const seen = new Map<Tile, number>([[set.from, 0]]);
  for (let i = 0; i < out.length || seen.size < set.tiles.length; i++) {
    if (i >= out.length) {
      // A part of the board that touches nothing lit: struck from the nearest lit sector.
      const left = set.tiles.filter((x) => !seen.has(x));
      let best: [number, Tile, Tile] | undefined;
      for (const a of left) for (const b of seen.keys()) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (!best || d < best[0]) best = [d, a, b]; }
      const [, a, b] = best!;
      seen.set(a, seen.get(b)! + 1);
      out.push({ tl: a, from: b, at: seen.get(b)! + 1 });
    }
    for (const b of next.get(out[i]!.tl) ?? []) if (!seen.has(b)) (seen.set(b, seen.get(out[i]!.tl)! + 1), out.push({ tl: b, from: out[i]!.tl, at: seen.get(b)! }));
  }
  const most = Math.max(1, ...out.map((x) => x.at));
  const R = rng(3);
  return out.map((x) => ({ ...x, at: x.at === 0 ? 1.15 : 1.45 + (1.95 * (x.at - 1 + 0.55 * R())) / most }));
};
const chainSurge: WinFilm = {
  id: "chainSurge",
  total: 7.3,
  slam: 4.95,
  gold: 4.35,
  acts: [1.15, 4.35, 6.3],
  cam: (set) => {
    const F = set.from;
    const a = azOf(away(set));
    const s = a > 0 ? -1 : 1;
    return [
      { t: 0.95, look: [F.x / set.k * 0.8, 0.8, F.z / set.k * 0.8], az: a * 0.4, el: 18, far: 7.6 },
      { t: 2.0, look: [F.x / set.k * 0.4, 0.9, F.z / set.k * 0.4], az: a * 0.4 + 26 * s, el: 7, far: 6.4 },
      { t: 3.3, look: [0, 1.0, 0], az: a * 0.4 + 56 * s, el: 8, far: 8.4 },
      { t: 4.3, look: [0, 2.0, 0], az: a * 0.4 + 80 * s, el: 5, far: 10.8 },
      { t: 7.3, look: [0, -0.9, 0], az: a * 0.4 + 108 * s, el: 22, far: 12.4 },
    ];
  },
  sounds: (c) => {
    if (c(1.15)) (snd("siege-lance", -2), snd("deep-drop"));
    if (c(1.5)) snd("constellation-link", 3);
    if (c(2.2)) snd("forge-thrum", -2);
    if (c(3.0)) snd("deep-swell");
    if (c(4.35)) (snd("sky-beam", 3), snd("deep-boom", -1));
  },
  make(set) {
    const { b } = set;
    const ways = surgeWays(set);
    const masts = ways.map((w, i) => {
      const c: V3 = [w.tl.x, 0, w.tl.z];
      const go = (s0: ReturnType<typeof prism>) => moved(s0, (p) => add(p, c));
      const id = b.add(go(bevel(prism(6, 0.20, 0.13, -0.4, 0.22, MAT.metal), 0.014)), 90, c);
      b.onto(id, go(bevel(prism(6, 0.055, 0.04, 0.22, 1.05, MAT.metal), 0.006)));
      for (let k = 0; k < 4; k++) b.onto(id, go(bevel(prism(8, 0.135 - k * 0.016, 0.135 - k * 0.016, 0.34 + k * 0.17, 0.40 + k * 0.17, k % 2 ? MAT.metal : MAT.trim), 0.008)));
      b.onto(id, go(prism(6, 0.02, 0.085, 1.05, 1.12, MAT.metal)));
      b.onto(id, go(prism(6, 0.085, 0.02, 1.13, 1.27, MAT.glow)));
      return { ...w, id, c, i };
    });
    const G = 4.35;
    const by = new Map(masts.map((m) => [m.tl.id, m]));
    const tip = (tl: Tile): V3 => [tl.x, 1.2, tl.z];
    const F = set.from;
    const TOP: V3 = [0, 5.2, 0];
    return (s) => {
      const { t, look: L } = s;
      const lit = pulse(t, G, 0.04, 0.5);
      const COL: V3 = [0.22, 0.58, 1];
      const all = smooth(3.3, 4.2, t) * (1 - smooth(G + 0.15, G + 0.9, t));
      const down = ease(seg(t, 5.6, 6.6));
      board(s, [{ at: 1.15, speed: 7, amp: 0.3, from: [F.x, 0, F.z] }, { at: G, speed: 9, amp: 0.3 }], (tl) => {
        const m = by.get(tl.id)!;
        const u = t - m.at;
        const g = gilded(t, G, tl.d);
        return { d: [0, u > 0 ? 0.24 * Math.exp(-u * 5) * Math.sin(Math.min(u * 14, 9)) : 0, 0], edge: Math.max(g.edge, u > 0 ? 0.6 + 2.8 * Math.exp(-u * 5) + 0.5 * all : 0), gold: g.gold };
      });
      L.edge = COL;
      L.veinCol = mix3(COL, GOLD, smooth(G, G + 0.4, t));
      L.rayCol = COL;
      for (const m of masts) {
        const u = t - m.at;
        const up = easeOut(clamp((u + 0.16) / 0.26)) * (1 - down);
        s.st.table.set(m.id, m.c, [0, -1.75 * (1 - up), 0], spin([0, 1, 0], (1 - up) * 3 + m.i), up > 0.01 ? 1 : 0, 0, 0, 0, 0.3 + 2.4 * Math.exp(-Math.max(0, u) * 4) + all + lit);
        if (u <= 0) continue;
        const p = tip(m.tl);
        const k = (0.45 + 2.2 * Math.exp(-u * 4) + 0.6 * all) * (1 - down);
        s.st.dots.add(p, 0.30, L.veinCol, 0.7 * k, 0);
        s.st.dots.add(p, 0.09, WHITE, 1.6 * k, 1);
        sparks(s, { n: 46, seed: 210 + m.i, time: u, from: p, v: (R) => mul(unit([R() - 0.5, R() * 0.9 - 0.2, R() - 0.5]), 1.5 + 4 * R()), col: mix3(COL, WHITE, 0.6), cool: COL, life: 0.9, k: 0.9 });
        if (!m.from) continue;
        const q = tip(m.from);
        // The leap: great and jagged at first, then a thread that stays.
        const big = Math.exp(-u * 3.2);
        for (let j = 0; j < (big > 0.12 ? 3 : 1); j++) lightning(s, q, p, { seed: m.i * 5 + j, col: j === 2 ? VIOLET : COL, k: (1.5 * big + 0.42 + 0.7 * all) * (1 - down) * (t > G + 0.2 ? 0.6 : 1), wide: 0.05 + 0.10 * big, jag: 0.12 + 0.24 * big, beat: 0.05 + 0.02 * j });
        if (big > 0.2) lightning(s, p, [m.tl.x + Math.sin(m.i * 3) * 0.7, 0.02, m.tl.z + Math.cos(m.i * 5) * 0.7], { seed: 90 + m.i, col: COL, k: big * 1.2, wide: 0.06, jag: 0.3 });
      }
      // The bolt out of the sky.
      const sky = t > 1.12 ? Math.exp(-(t - 1.15) * 3.4) * (0.75 + 0.25 * Math.sin(t * 90)) : 0;
      if (sky > 0.02) {
        for (let j = 0; j < 4; j++) lightning(s, [F.x + 1.2 * Math.sin(j * 2 + 1), 13, F.z - 1.5 + j * 0.4], tip(F), { seed: 40 + j, col: j ? COL : mix3(COL, WHITE, 0.5), k: 2.2 * sky, wide: j ? 0.10 : 0.26, jag: 0.10, steps: 26 });
        s.st.dots.add(tip(F), 1.5, COL, 1.6 * sky, 0);
        L.lamps.push({ p: [F.x, 1.6, F.z], r: 0.4, col: mul(mix3(COL, WHITE, 0.4), 26 * sky) });
        L.flash = 0.36 * sky;
        L.flashCol = [0.65, 0.82, 1];
        L.eye = tip(F);
      }
      const front = masts.filter((m) => t > m.at).sort((x, y) => y.at - x.at).slice(0, 3);
      front.forEach((m) => L.lamps.push({ p: add(tip(m.tl), [0, 0.2, 0]), r: 0.3, col: mul(COL, 7 * Math.exp(-(t - m.at) * 3)) }));
      // Every mast lifts its charge to one point, and it goes home.
      if (all > 0.02) {
        masts.forEach((m) => {
          const p = tip(m.tl);
          const k = smooth(3.3 + 0.05 * m.tl.d, 3.9 + 0.05 * m.tl.d, t) * (1 - smooth(G + 0.05, G + 0.6, t));
          if (k <= 0.01) return;
          const midp = add(mul(add(p, TOP), 0.5), [p[0] * 0.28, 0.4, p[2] * 0.28]);
          const way = Array.from({ length: 12 }, (_, i) => { const x = i / 11; return add(add(mul(p, (1 - x) ** 2), mul(midp, 2 * x * (1 - x))), mul(TOP, x * x)) as V3; });
          s.st.ribbons.strip(way, () => 0.12, (x) => mul(mix3(COL, WHITE, 0.3 * x), 0.9 * k), 1, m.i * 0.17, 0.9);
        });
        s.st.dots.add(TOP, 0.7 + 0.7 * all, COL, 1.6 * all, 0);
        s.st.dots.add(TOP, 0.26, WHITE, 3 * all, 1);
        for (let j = 0; j < 5; j++) lightning(s, TOP, add(TOP, mul(unit([Math.sin(j * 9 + Math.floor(t * 12)), Math.cos(j * 5 + Math.floor(t * 12)), Math.sin(j * 3 + 1)]), 1.4)), { seed: 70 + j, col: COL, k: all, wide: 0.07, jag: 0.3 });
        L.lamps.push({ p: TOP, r: 1, col: mul(COL, 26 * all) });
      }
      if (t > G) {
        const jet = Math.exp(-Math.max(0, t - G - 0.3) * 2.2) * (1 - smooth(G + 1.2, G + 1.7, t));
        s.st.ribbons.strip([TOP, add(TOP, [0, 6, 0]), add(TOP, [0, 40, 0])], () => 1.0 * jet, () => mul(mix3(COL, GOLD, 0.35), 0.9 * jet), 2, 0, 1);
        s.st.ribbons.strip([[0, 0, 0], TOP], () => 0.7 * jet, () => mul(GOLD, 0.6 * jet), 2, 0.3, 1);
        ring(s, TOP, 0.4 + 10 * easeOut(clamp((t - G) / 1.2)), 0.12, COL, 1.8 * (1 - clamp((t - G) / 1.2)), 0.2);
        finale(s, set, t - G, lit, { beams: 0.8 });
        L.eye = TOP;
        L.rays = 0.8 * jet;
      }
      s.quake = shakeOf(t, [[1.15, 0.03, 0.22], [G, 0.03, 0.3]]);
      L.shake = clamp(s.quake.k * 16);
      L.keyCol = mul(L.keyCol, 0.75);
      flatPanel(s, [F.x, 0.04, F.z], 1.25, 1, 0.6 + 0.4 * easeOut(seg(t, 0.4, 1.0)), (1 - easeOut(seg(t, 0.4, 1.0))) * 2, COL, 1.2 * smooth(0.35, 0.6, t) * (1 - smooth(1.1, 1.3, t)));
      air(s, 180, COL, 0.7, 0.2, set.reach);
    };
  },
};

export const WIN_A = [missionComplete, perimeterSweep, sectorFlip, chainSurge];
