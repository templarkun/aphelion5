/**
 * End the Overload, pressed (designer 2026-12-26: the splash of each button kept and upgraded). Short: the
 * button draws itself together (endButtonGl.ts `go`), lets go in its own way, and a front of its light runs
 * out over the board and hands over to Exposure (exposure.ts) or the Overload's end (phase.ts). It lingers by itself on the
 * stage, over the panels too: the game goes on at END.hand, while the front is still running.
 * The first versions (endBurstFx.ts) play where this stage cannot be drawn. Looks only.
 */

import type { EndButton } from "../features.js";
import { speedFactor } from "../motion.js";
import { type Spot, WHITE, between, blast, gather, mix, motes, out, rnd, shrapnel, smoke, smooth, sparks } from "./fx.js";
import type { Battle, Rgb } from "./stage.js";

/** Seconds: drawn together until `go`, the Overload ends at `hand`, all gone at `gone`. */
export const END = { go: 0.3, hand: 0.44, gone: 1.35 };

export const END_LIGHT: Record<EndButton, Rgb> = {
  sun: [1, 0.5, 0.12],
  reactor: [0.16, 0.8, 1],
  singularity: [0.66, 0.36, 1],
  orb: [0.72, 0.3, 1],
  hazard: [1, 0.55, 0.06],
  forge: [1, 0.36, 0.07],
  gate: [0.22, 0.62, 1],
};
const GOLD: Rgb = [1, 0.7, 0.28];

/** A jet of light and particles from the button's rim along `a`: ragged, thinning out, no hard end. */
function jet(st: Battle, p: Spot, t: number, a: number, o: { c: Rgb; reach: number; life: number; n: number; wide: number; seed: number; bend?: number }): void {
  const u = t / o.life;
  if (u <= 0 || u >= 1) return;
  const far = o.reach * out(u, 3) * p.s;
  for (let j = 0; j < o.n; j++) {
    const q = rnd(o.seed + j * 1.9);
    const d = 0.7 * p.s + q * far;
    const side = (rnd(o.seed + j * 4.3) - 0.5) * 2 * o.wide * (0.25 + 0.9 * q + 0.6 * u) * p.s;
    const b = a + (o.bend ?? 0) * q * (0.4 + u);
    const k = (1 - u) ** 1.3 * (1 - 0.75 * q) * (0.5 + 0.5 * rnd(o.seed + j * 7.1));
    const x = p.x + Math.cos(b) * d - Math.sin(b) * side;
    const y = p.y + Math.sin(b) * d + Math.cos(b) * side;
    if (j % 4 === 0) st.bit("light", "glow", x, y, (0.5 + 0.5 * q) * p.s, (0.5 + 0.5 * q) * p.s, o.c, 0.55 * k);
    st.bit("light", "streak", x, y, (0.18 + 0.4 * (1 - u)) * p.s, 0.06 * p.s, mix(o.c, WHITE, 0.6 * (1 - q) * (1 - u)), 1.7 * k, { rot: b });
  }
}

/** What the button lets go of; `t` seconds since it did, `p.s` its radius, `to` the way to the board. */
function letGo(st: Battle, look: EndButton, p: Spot, t: number, to: number): void {
  const c = END_LIGHT[look];
  const R = p.s;
  const f = Math.exp(-t * 7);
  if (look === "sun") {
    // Its shell is thrown off: fire, long rays, arcs of plasma that tear and fall back.
    blast(st, p, t, { c, big: 1.9, seed: 3, sparks: 20, smoke: 0.15 });
    st.bit("light", "rays", p.x, p.y, 5.5 * R, 5.5 * R, c, 1.3 * Math.exp(-t * 4), { seed: 5, t, rot: t * 0.5, p: [11, 0.1] });
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 22; j++) {
        const q = j / 21;
        const u = t / 0.8;
        if (u >= 1) continue;
        const a = i * 1.257 + (q - 0.5) * (0.5 + 0.5 * out(u));
        const d = 0.9 + Math.sin(Math.PI * q) * (1.1 + 0.8 * rnd(i)) * out(u, 2);
        st.bit("light", "glow", p.x + Math.cos(a) * d * R, p.y + Math.sin(a) * d * R, 0.17 * R, 0.17 * R, j % 3 ? c : GOLD, 1.1 * (1 - u) * (0.5 + 0.5 * rnd(i * 31 + j)), { p: [0.9] });
      }
  } else if (look === "reactor") {
    // The shutters fly open: six jets, the frame's light leaves in hexagons, the coils discharge.
    st.bit("light", "glow", p.x, p.y, 2.6 * R, 2.6 * R, c, 1.6 * f, { p: [1.2] });
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      jet(st, p, t, a, { c, reach: 4.4, life: 0.75, n: 34, wide: 0.3, seed: 21 + i * 40 });
      const k = 1 - t / 0.4;
      const l = (1.6 + 2.4 * out(t / 0.15) * (0.6 + 0.6 * rnd(i))) * R;
      if (k > 0) between(st, "bolt", p, { x: p.x + Math.cos(a + 0.45) * l, y: p.y + Math.sin(a + 0.45) * l }, 0.7 * R, mix(c, WHITE, 0.3), 1.2 * k * (0.7 + 0.3 * Math.sin(t * 90 + i)), [1, 0.75, 0.05, t * 26 + i], 5 + i);
    }
    // Its hexagon leaves as a wall of motes.
    const u = t / 0.8;
    if (u < 1)
      for (let j = 0; j < 132; j++) {
        const side = j % 6;
        const q = rnd(j * 3.7) - 0.5;
        const b = (side * Math.PI) / 3;
        const d = (0.9 + 3.6 * out(u, 2)) * R * (1 - 0.16 * rnd(j) * u);
        const e = q * 1.155 * d;
        st.bit("light", "glow", p.x + Math.cos(b) * d - Math.sin(b) * e, p.y + Math.sin(b) * d + Math.cos(b) * e, 0.13 * R, 0.13 * R, j % 4 ? c : WHITE, 1.35 * (1 - u) ** 1.4 * (0.4 + 0.6 * rnd(j + 5)), { p: [0.9] });
      }
  } else if (look === "singularity") {
    // It evaporates: a thin flash along its disc, then what fell in comes out in a spiral.
    st.bit("light", "glow", p.x, p.y, 1.8 * R, 1.8 * R, mix(c, WHITE, 0.4), 1.9 * f, { p: [1.6] });
    st.bit("light", "glow", p.x, p.y, 7.5 * R * out(t / 0.12), 0.12 * R, mix(c, WHITE, 0.5), 1.8 * f, { p: [0.7], rot: -0.24 });
    const u = t / 0.95;
    if (u < 1)
      for (let j = 0; j < 110; j++) {
        const a0 = j * 2.4;
        const d = (0.15 + (1.6 + 4.4 * rnd(j)) * out(u, 2.4)) * R;
        const a = a0 + 2.6 * (1 - out(u, 2)) + 1.6 / (0.5 + d / R);
        st.bit("light", "streak", p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, (0.10 + 0.32 * (1 - u)) * R, 0.055 * R, j % 3 ? c : GOLD, 1.5 * (1 - u) * (0.4 + 0.6 * rnd(j + 7)), { rot: a + 1.05 });
      }
    for (let i = 0; i < 2; i++) {
      const w = (t - 0.1 * i) / 0.7;
      if (w > 0 && w < 1) st.bit("light", "ring", p.x, p.y, 5.5 * R, 5.5 * R, i ? GOLD : c, 0.85 * (1 - w) ** 1.4, { seed: 9 + i, t, p: [0.06 + 0.9 * out(w, 2.4), 0.03, 0.4, 0.3] });
    }
  } else if (look === "orb") {
    // The glass bursts and the lightning it held leaps out.
    st.bit("light", "glow", p.x, p.y, 2.7 * R, 2.7 * R, c, 1.6 * f, { p: [1.2] });
    const k = Math.max(0, Math.exp(-t * 4.6) - 0.1);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698 + (rnd(i) - 0.5) * 0.5;
      const l = (2.2 + 3 * rnd(i + 5)) * R * out(t / 0.1);
      const e = { x: p.x + Math.cos(a) * l, y: p.y + Math.sin(a) * l };
      if (k > 0.05) for (let m = 0; m < 2; m++) between(st, "bolt", p, e, (0.95 - 0.35 * m) * R, m ? WHITE : c, (m ? 0.7 : 1.5) * k * (0.7 + 0.3 * Math.sin(t * 85 + i * 2)), [1, 0.75, m ? 0.03 : 0.07, t * 28 + i * 3], 31 + i * 5 + m);
      sparks(st, { ...p, ...e }, t - 0.08, { n: 6, c, seed: 60 + i, v: 2.6, life: 0.4 });
    }
    shrapnel(st, { ...p, s: 1.15 * R }, t + 0.01, { n: 22, c: [0.42, 0.3, 0.7], seed: 8, v: 3.4, life: 0.9, hot: 0.2 });
    motes(st, p, t, { n: 24, c, seed: 12, wide: 2, rise: 1.2, life: 0.95 });
  } else if (look === "hazard") {
    // Two beacons whip round, the plates blow off, the warning runs out in stripes of light.
    st.bit("light", "glow", p.x, p.y, 2.6 * R, 2.6 * R, c, 1.6 * f, { p: [1.2] });
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4 + 2.8 * out(t / 0.8, 2);
      jet(st, p, t, a, { c: i % 2 ? c : GOLD, reach: 5, life: 0.8, n: 46, wide: 0.24, seed: 17 + i * 60, bend: -0.9 });
    }
    shrapnel(st, { ...p, s: 1.25 * R }, t + 0.01, { n: 18, c: [0.2, 0.17, 0.13], seed: 4, v: 3.6, life: 0.95 });
    sparks(st, p, t, { n: 34, c, seed: 6, v: 8, life: 0.6 });
    smoke(st, p, t - 0.03, { n: 6, seed: 3, far: 1.3, big: 1, life: 1, k: 0.4 });
  } else if (look === "forge") {
    // The crust breaks: molten rock thrown high, falling back, fire and smoke under it.
    blast(st, p, t, { c, big: 1.7, seed: 13, sparks: 26, smoke: 0.55, fire: 1.1 });
    shrapnel(st, { ...p, s: 1.25 * R }, t + 0.01, { n: 24, c: [0.12, 0.08, 0.07], seed: 2, v: 4.2, life: 0.95, hot: 0.8, size: 0.9 });
    for (let j = 0; j < 46; j++) {
      const a = -Math.PI / 2 + (rnd(j) - 0.5) * 2.4;
      const v = 4 + 7 * rnd(j + 50);
      const u = t / (0.65 + 0.35 * rnd(j + 9));
      if (u >= 1) continue;
      const vy = Math.sin(a) * v + 13 * t;
      const x = p.x + Math.cos(a) * v * t * R;
      const y = p.y + (Math.sin(a) * v * t + 6.5 * t * t) * R;
      st.bit("light", "streak", x, y, 0.24 * R, 0.085 * R, mix(mix(WHITE, GOLD, Math.min(1, u * 4)), c, u), 1.7 * (1 - u * u), { rot: Math.atan2(vy, Math.cos(a) * v) });
    }
  } else {
    // The gate lets go: a plume of light heaves out of it towards the board, falls back, and it closes.
    st.bit("light", "glow", p.x, p.y, 2.4 * R, 2.4 * R, mix(c, WHITE, 0.2), 1.6 * f, { p: [1.2] });
    const u = t / 0.85;
    if (u < 1) {
      const reach = 5.5 * R * out(u, 3);
      for (let j = 0; j < 120; j++) {
        const q = rnd(j);
        const wide = (0.85 - 0.45 * q + 0.9 * u * q) * (rnd(j + 40) - 0.5) * 2;
        const x = q * reach;
        const y = (wide + 0.16 * Math.sin(q * 9 - t * 16 + j)) * R;
        st.bit("light", j % 3 ? "streak" : "glow", p.x + Math.cos(to) * x - Math.sin(to) * y, p.y + Math.sin(to) * x + Math.cos(to) * y, (j % 3 ? 0.42 : 0.2) * R, (j % 3 ? 0.075 : 0.2) * R, mix(c, WHITE, 0.45 * (1 - q)), 1.05 * (1 - u) ** 1.2 * (0.5 + 0.5 * rnd(j + 3)), { rot: to, p: [0.9] });
      }
      st.bit("light", "whirl", p.x, p.y, 1.7 * R, 1.7 * R, c, 1.2 * (1 - u), { a: 0.1, seed: 4, rot: -t * 6, p: [2.4, 0.2, 7, 0.4] });
    }
    motes(st, p, t, { n: 26, c, seed: 15, wide: 2.2, rise: 1, life: 1 });
  }
}

/** Plays it over the page; `board`: the Field's middle and reach on the page. Real seconds until the Overload ends. */
export function endSplash(st: Battle, look: EndButton, at: { x: number; y: number; r: number }, board: { x: number; y: number; r: number }): number {
  const speed = speedFactor();
  if (!speed) return 0;
  const c = END_LIGHT[look];
  const p: Spot = { x: at.x, y: at.y, s: Math.max(24, at.r), f: 1 };
  const to = Math.atan2(board.y - p.y, board.x - p.x);
  const far = Math.hypot(board.x - p.x, board.y - p.y) + board.r;
  st.loose(
    END.gone,
    (t) => {
      const u = t / END.go;
      if (u < 1) {
        gather(st, p, u, { n: 44, c, from: 4.2, seed: 2, swirl: 1.6 });
        st.bit("light", "glow", p.x, p.y, 1.5 * p.s, 1.5 * p.s, mix(c, WHITE, 0.4 * u), 1.1 * u * u, { p: [1.2] });
      }
      const b = t - END.go;
      if (b <= 0) return;
      letGo(st, look, p, b, to);
      // The front that carries it on: over the board, thinner and calmer as it goes.
      const w = b / (END.gone - END.go);
      const v = (0.12 + 0.88 * out(w, 1.8)) * far;
      const k = 0.85 * (1 - w) ** 1.5;
      st.bit("light", "ring", p.x, p.y, far * 1.08, far * 1.08, c, k, { seed: 7, t, p: [v / (far * 1.08), 0.028, 0.65, 0.3] });
      for (let j = 0; j < 70; j++) {
        const a = to + (rnd(j) - 0.5) * 2.6;
        const d = v * (0.98 + 0.04 * rnd(j + 9)) - rnd(j + 31) ** 2 * 60;
        if (d > 0) st.bit("light", "streak", p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 9 * (1.4 - w), 2, j % 3 ? c : WHITE, 1.2 * k, { rot: a });
      }
    },
    0,
    true,
  );
  return END.hand / speed;
}
