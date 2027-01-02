/**
 * Exposure (9.3 step 2: every unit alone on its sector plate takes 1 damage), right after End the Overload is
 * pressed. Each look of the button (features.ts `endButton`) has its own (designer 2027-01-02: "Combine them into
 * one option, and pair those two ... Tweak the animation a bit to look good thematically"), in the button's light:
 *
 * - sun (was Nova): a wave of its fire rolls out, loops of plasma standing on it; what it passes burns.
 * - reactor (was Plate surge): power runs along bent conduits to the sector plates; coils turn, the core beats twice.
 * - orb (was Chain): its lightning leaps from unit to unit, forking; threads of it wander over each one held.
 * - gate (was Drain): the energy of the units is drawn out, winding up in the gate, whose marks light one by one.
 * - hazard (was Strike): warning marks close in on each unit, blinking faster, under a stream with chevrons in it.
 * - singularity (new): a seed of darkness flies to each unit and opens over it; the unit's light spirals in, it is
 *   drawn together, the hole falls into itself and bursts.
 * - forge (new): molten metal is thrown on each unit and heats its plate white; then a hammer of light comes down.
 *
 * All of them strike every unit at the same moment (`T`), then the hits themselves follow. Looks only.
 */

import type { Step } from "../anim.js";
import type { EndButton } from "../features.js";
import { END_LIGHT } from "./endBurst.js";
import { type BattleEnv, type Spot, WHITE, between, blast, clamp, mix, motes, out, rnd, smoke, smooth, sparks, swell } from "./fx.js";
import { scene } from "./scene.js";
import type { Battle, Rgb } from "./stage.js";

const GOLD: Rgb = [1, 0.62, 0.2];
/** A sector's own outline in a patch a little bigger than it. */
const H = 1.35;
type At = { x: number; y: number };

/** Seconds until it strikes them. */
export const EXPOSURE: Record<EndButton, (n: number) => number> = {
  sun: () => 0.95,
  reactor: () => 1.15,
  singularity: () => 1.45,
  orb: (n) => Math.min(1.7, 0.35 + 0.24 * n),
  hazard: () => 1.35,
  forge: () => 1.4,
  gate: () => 1.35,
};

export interface ExposureOpts {
  /** The End the Overload button on the page. */
  from: () => { x: number; y: number; r: number } | undefined;
  keys: string[];
  /** The order the lightning runs in (exposureFx.ts `chainOrder`). */
  order: (from: At, to: At[]) => number[];
  seed: number;
}

/** A point of a bow from a to b that bulges to one side by `bend` of its length. */
const bow = (a: At, b: At, bend: number) => {
  const c = { x: (a.x + b.x) / 2 - (b.y - a.y) * bend, y: (a.y + b.y) / 2 + (b.x - a.x) * bend };
  return (q: number): At => ({ x: (1 - q) ** 2 * a.x + 2 * q * (1 - q) * c.x + q * q * b.x, y: (1 - q) ** 2 * a.y + 2 * q * (1 - q) * c.y + q * q * b.y });
};

/** Darkness that lets nothing through, soft at its edge. */
const hole = (st: Battle, p: At, r: number, k: number) => {
  for (let j = 0; j < 2; j++) st.bit("over", "glow", p.x, p.y, r, r, [0, 0, 0.01], 1, { a: 0.95 * clamp(k) });
};

/** A conduit from a to b: straight, then bent by 60 degrees as the sectors lie. */
export function conduit(a: At, b: At): At[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  // Along the row first, then up or down a slanted row; where that would overshoot, straight up or down.
  const slant = Math.abs(dy) / Math.sqrt(3);
  const run = Math.abs(dx) - slant;
  return run > 4 ? [a, { x: a.x + Math.sign(dx) * run, y: a.y }, b] : [a, { x: a.x, y: b.y - Math.sign(dy) * Math.abs(dx) * 0.577 }, b];
}

interface Shot {
  st: Battle;
  t: number;
  /** When it strikes, and the seconds since (below 0: still to come). */
  T: number;
  b: number;
  a: { x: number; y: number; r: number };
  ps: Spot[];
  seed: number;
  /** The order of the lightning. */
  chain: number[];
  c: Rgb;
  /** The button's light, `k` strong. */
  heart(k: number, spin?: number): void;
  /** Its plate glows and cracks. */
  charge(p: Spot, i: number, k: number, c?: Rgb): void;
  dark(p: Spot, k: number): void;
}

function sun(x: Shot): void {
  const { st, t, T, b, a, ps, seed, c } = x;
  const far = Math.max(60, ...ps.map((p) => Math.hypot(p.x - a.x, p.y - a.y)));
  const s = ps[0]?.s ?? 40;
  const v = out(t / T, 1.4) * far;
  const gone = 1 - smooth(T * 0.85, T + 0.35, t);
  const mid = ps.reduce((m, p) => ({ x: m.x + p.x / ps.length, y: m.y + p.y / ps.length }), { x: 0, y: 0 });
  const to = Math.atan2(mid.y - a.y, mid.x - a.x);
  x.heart(Math.exp(-t * 2.5));
  st.bit("light", "rays", a.x, a.y, a.r * 5, a.r * 5, c, 1.1 * Math.exp(-t * 3), { seed, t, rot: t * 0.4, p: [11, 0.1] });
  const R = far * 1.35;
  st.bit("light", "ring", a.x, a.y, R, R, c, 1.15 * gone, { seed, t, p: [Math.max(0.03, v / R), 0.024, 1, 0.35] });
  // Its front burns.
  for (let j = 0; j < 44; j++) {
    const an = to + ((j + 0.5) / 44 - 0.5) * 3.3 + (rnd(j + 2) - 0.5) * 0.06;
    const q = (t * 2.6 + rnd(j + 77)) % 1;
    const d = v - (0.1 + 0.75 * q) * s;
    const r = (0.3 + 0.3 * q) * s * (0.8 + 0.5 * rnd(j + 5));
    if (d > a.r * 0.5) st.bit("light", "fire", a.x + Math.cos(an) * d, a.y + Math.sin(an) * d, r, r, c, 0.85 * gone * Math.sin(Math.PI * Math.min(1, q + 0.15)), { a: 0.25, seed: j, t: t * 2, rot: an, p: [0.2 + 0.6 * q, 1.15 - 0.5 * q] });
  }
  for (let j = 0; j < 90; j++) {
    const an = to + (rnd(j + seed) - 0.5) * 3.4;
    const d = v * (0.97 + 0.05 * rnd(j + 9)) - rnd(j + 31) ** 2 * 1.1 * s;
    if (d > a.r * 0.6) st.bit("light", "glow", a.x + Math.cos(an) * d, a.y + Math.sin(an) * d, 0.11 * s, 0.11 * s, j % 3 ? GOLD : WHITE, 1.1 * gone, { p: [0.9] });
  }
  // Loops of plasma stand on the wave, as on a sun's edge, each rising and falling back in its own time.
  for (let i = 0; i < 9; i++) {
    const an = to + ((i + 0.5) / 9 - 0.5) * 2.6 + (rnd(seed + i) - 0.5) * 0.2;
    const up = swell((t - 0.06 - 0.5 * rnd(i + 3)) / 0.55, 0.45);
    if (up <= 0.02 || v < a.r) continue;
    const wide = (0.75 + 0.5 * rnd(i + 21)) * s;
    for (let j = 0; j < 26; j++) {
      const q = j / 25;
      const d = v + Math.sin(Math.PI * q) * up * (0.8 + 0.6 * rnd(i + 11)) * s;
      const side = (q - 0.5) * wide;
      const beat = 0.6 + 0.4 * Math.sin(q * 11 - t * 22 + i);
      st.bit("light", "glow", a.x + Math.cos(an) * d - Math.sin(an) * side, a.y + Math.sin(an) * d + Math.cos(an) * side, 0.21 * s, 0.21 * s, j % 4 ? c : GOLD, 0.8 * up * beat * gone, { p: [0.8] });
    }
  }
  ps.forEach((p, i) => {
    const w = (v - Math.hypot(p.x - a.x, p.y - a.y)) / p.s;
    const k = smooth(-0.3, 0.7, w) * (1 - smooth(T, T + 0.45, t));
    if (k <= 0) return;
    x.charge(p, i, k, c);
    // It is alight: flames blown away from the sun.
    const an = Math.atan2(p.y - a.y, p.x - a.x);
    for (let j = 0; j < 7; j++) {
      const q = (t * 2.3 + rnd(i * 9 + j)) % 1;
      const o = (rnd(i * 5 + j * 3) - 0.5) * 1.1;
      const d = -0.35 + 1.25 * q;
      st.bit("light", "fire", p.x + (Math.cos(an) * d - Math.sin(an) * o) * p.s, p.y + (Math.sin(an) * d + Math.cos(an) * o - 0.15 * q) * p.s, (0.24 + 0.26 * q) * p.s, (0.24 + 0.26 * q) * p.s, c, 0.7 * k * Math.sin(Math.PI * q), { a: 0.3, seed: i * 3 + j, t: t * 2, p: [0.25 + 0.6 * q, 1.1 - 0.5 * q] });
    }
    blast(st, p, b, { c, big: 0.9, seed: seed + i * 7, sparks: 16, smoke: 0.35, fire: 0.85 });
  });
}

function reactor(x: Shot): void {
  const { st, t, T, b, a, ps, seed, c } = x;
  x.heart(smooth(0, 0.2, t) * (1 - smooth(T - 0.2, T + 0.2, t)) * (0.8 + 0.3 * Math.sin(t * 17)), 5);
  ps.forEach((p, i) => {
    const way = conduit(a, p);
    const len = way.slice(1).map((q, j) => Math.hypot(q.x - way[j]!.x, q.y - way[j]!.y));
    const all = len.reduce((m, l) => m + l, 0) || 1;
    const go = smooth(0.05, 0.45, t);
    const k = smooth(0.05, 0.2, t) * (1 - smooth(T - 0.1, T + 0.2, t));
    const at = (q: number): At & { an: number } => {
      let d = clamp(q) * all;
      let j = 0;
      while (j < len.length - 1 && d > len[j]!) d -= len[j++]!;
      const f = len[j] ? d / len[j]! : 0;
      const [m, n] = [way[j]!, way[j + 1]!];
      return { x: m.x + (n.x - m.x) * f, y: m.y + (n.y - m.y) * f, an: Math.atan2(n.y - m.y, n.x - m.x) };
    };
    // The conduit lights up along its length, a joint at its bend; packets of power run through it.
    let done = 0;
    for (let j = 0; j < len.length; j++) {
      const f = clamp((go * all - done) / (len[j] || 1));
      const [m, n] = [way[j]!, way[j + 1]!];
      if (f > 0.02) between(st, "beam", m, { x: m.x + (n.x - m.x) * f, y: m.y + (n.y - m.y) * f }, 0.24 * p.s, c, 0.6 * k, [0, 1, 0.5, 5], seed + i + j);
      done += len[j]!;
    }
    if (go * all > len[0]!) st.bit("light", "glow", way[1]!.x, way[1]!.y, 0.42 * p.s, 0.42 * p.s, c, 0.9 * k, { p: [1.1] });
    for (let j = 0; j < 9; j++) {
      const q = (j / 9 + t * 1.7) % 1;
      if (q > go) continue;
      const g = at(q);
      const l = 0.26 * p.s;
      st.bit("light", "glow", g.x, g.y, 0.3 * p.s, 0.3 * p.s, c, 0.8 * k);
      st.bit("light", "streak", g.x - Math.cos(g.an) * l, g.y - Math.sin(g.an) * l, l, 0.15 * p.s, mix(c, WHITE, 0.45), 1.6 * k, { rot: g.an });
    }
    // The plate surges: coils turn round it, it beats twice like the core, light climbs through the unit.
    const on = smooth(0.4, 0.7, t) * (1 - smooth(T, T + 0.4, t));
    if (on > 0) {
      const beat = Math.exp(-((((t - 0.45) % 0.35) + 0.35) % 0.35) * 9);
      for (let j = 0; j < 2; j++) st.bit("light", "gear", p.x, p.y, 1.3 * p.s, 1.3 * p.s, j ? WHITE : c, (j ? 0.35 : 1) * on, { t, seed: i, p: [0.72 - 0.13 * j, 0.055 - 0.02 * j, 6, (j ? -1 : 1) * t * (2 + 3 * on)] });
      st.bit("light", "hex", p.x, p.y, H * p.s, H * p.s, c, 1, { p: [(0.9 + 1.1 * beat) * on, (0.15 + 0.5 * beat) * on, 1 - 2 * ((t * 1.9 + i * 0.13) % 1), 0.9 / H] });
      st.bit("light", "pillar", p.x, p.y - 0.55 * p.s, 0.72 * p.s, 1.15 * p.s, c, 0.8 * on, { seed: i, p: [2.6, 0.9] });
      motes(st, p, (t - 0.4) % 0.7, { n: 12, c, seed: seed + i + Math.floor((t - 0.4) / 0.7), wide: 0.85, rise: 1.6, life: 0.7 });
    }
    blast(st, p, b, { c, big: 0.85, seed: seed + i * 7, sparks: 18, smoke: 0.15, fire: 0.35 });
    if (b > 0 && b < 0.5) st.bit("light", "hex", p.x, p.y, H * p.s * (1 + 0.5 * out(b / 0.5)), H * p.s * (1 + 0.5 * out(b / 0.5)), c, 1, { p: [1.9 * (1 - b / 0.5) ** 2, 0, 9, 0.9 / H] });
  });
}

function orb(x: Shot): void {
  const { st, t, T, b, a, ps, seed, c, chain } = x;
  const pale = mix(c, WHITE, 0.55);
  x.heart(swell(t / 0.8, 0.15) + 0.35 * (1 - smooth(T - 0.2, T + 0.1, t)));
  let prev: At = a;
  chain.forEach((i, j) => {
    const p = ps[i];
    if (!p) return;
    const u = t - (0.18 + ((T - 0.2) * j) / Math.max(1, chain.length));
    if (u > 0) {
      const k = Math.exp(-u * 3.4) * (0.75 + 0.25 * Math.sin(t * 80 + j));
      const flick = t * 26 + j * 3;
      if (k > 0.03) {
        for (let m = 0; m < 2; m++) between(st, "bolt", prev, p, (0.85 - 0.3 * m) * p.s, m ? WHITE : c, (m ? 0.6 : 1.45) * k, [clamp(u / 0.09), 0.7, m ? 0.03 : 0.065, flick], seed + j * 5 + m);
        // It forks on its way: short branches that find nothing.
        for (let m = 0; m < 3; m++) {
          const q = 0.25 + 0.22 * m;
          const f = { x: prev.x + (p.x - prev.x) * q, y: prev.y + (p.y - prev.y) * q };
          const an = Math.atan2(p.y - prev.y, p.x - prev.x) + (m % 2 ? 1 : -1) * (0.55 + 0.5 * rnd(j * 7 + m));
          const l = (0.7 + 0.8 * rnd(j * 3 + m + 5)) * p.s;
          if (u > q * 0.09) between(st, "bolt", f, { x: f.x + Math.cos(an) * l, y: f.y + Math.sin(an) * l }, 0.4 * p.s, pale, 0.7 * k, [1, 0.8, 0.04, flick + m], seed + j * 11 + m);
        }
      }
      // Held: threads wander from its middle to its edge, as inside the orb's glass.
      const held = Math.min(1, u / 0.12) * (1 - smooth(T, T + 0.25, t));
      if (held > 0.02)
        for (let m = 0; m < 4; m++) {
          const an = m * 1.571 + Math.sin(t * 2.1 + m * 2 + i) * 0.7;
          const e = { x: p.x + Math.cos(an) * 0.78 * p.s, y: p.y + Math.sin(an) * 0.78 * p.s * p.f };
          between(st, "bolt", p, e, 0.3 * p.s, pale, 0.75 * held * (0.6 + 0.4 * Math.sin(t * 47 + m * 2)), [1, 0.9, 0.06, t * 17 + m * 5], seed + i * 13 + m);
          st.bit("light", "glow", e.x, e.y, 0.2 * p.s, 0.2 * p.s, c, 0.9 * held, { p: [1] });
        }
      x.charge(p, i, (0.35 + 0.65 * Math.exp(-u * 2.2)) * (1 - smooth(T, T + 0.5, t)), c);
      sparks(st, p, u, { n: 16, c: pale, seed: seed + j * 3, v: 4, life: 0.5 });
    }
    prev = p;
  });
  ps.forEach((p, i) => blast(st, p, b, { c, big: 0.85, seed: seed + i * 7, sparks: 20, smoke: 0.15, fire: 0.4 }));
}

function gate(x: Shot): void {
  const { st, t, T, b, a, ps, seed, c } = x;
  const pale = mix(c, WHITE, 0.5);
  ps.forEach((p, i) => {
    const k = smooth(0, 0.25, t) * (1 - smooth(T - 0.1, T + 0.15, t));
    x.dark(p, 0.6 * smooth(0.1, T, t) * (1 - smooth(T, T + 0.35, t)));
    // Its light turns loose and winds out of it.
    if (k > 0.01) {
      st.bit("light", "whirl", p.x, p.y, 1.05 * p.s * smooth(0, 0.5, k), 1.05 * p.s * smooth(0, 0.5, k), c, 0.5 * k, { seed: i, rot: -t * 2.4, a: 0, p: [1.9, 0, 4, 0.7] });
      st.bit("light", "hex", p.x, p.y, H * p.s, H * p.s, c, 1, { p: [0.9 * k, 0.12 * k, 9, 0.9 / H] });
    }
    const an = Math.atan2(a.y - p.y, a.x - p.x);
    // Two strands wound round each other; near the gate they turn round its rim and go in.
    const at = (q: number, strand: number): At => {
      const g = q ** 1.4;
      const sw = strand * Math.sin(q * 9 - t * 5 + i) * Math.sin(Math.PI * Math.min(1, q * 1.1)) * 0.3 * p.s;
      const x0 = p.x + (a.x - p.x) * g - Math.sin(an) * sw;
      const y0 = p.y + (a.y - p.y) * g + Math.cos(an) * sw;
      const near = smooth(0.78, 1, q);
      const w = an + Math.PI + near * 4.2;
      const r = a.r * (1.5 - 1.25 * near);
      return { x: x0 + (a.x + Math.cos(w) * r - x0) * near, y: y0 + (a.y + Math.sin(w) * r - y0) * near };
    };
    for (let j = 0; j < 70; j++) {
      const q = (j / 70 + t * 1.05 + rnd(i * 5 + j) * 0.04) % 1;
      if (t < 0.5 && q > t * 2) continue;
      const g = at(q, j % 2 ? 1 : -1);
      const h = at(Math.min(1, q + 0.012), j % 2 ? 1 : -1);
      const fade = Math.sin(Math.PI * Math.min(1, q + 0.1)) ** 0.7;
      st.bit("light", "streak", g.x, g.y, (0.2 + 0.24 * q) * p.s, 0.085 * p.s, j % 5 ? c : pale, 1.5 * k * fade, { rot: Math.atan2(h.y - g.y, h.x - g.x) });
      if (j % 3 === 0) st.bit("light", "glow", g.x, g.y, 0.3 * p.s, 0.3 * p.s, c, 0.45 * k * fade);
    }
    // What is left of it falls in: a soft closing haze and motes, no bare circle.
    const u = b / 0.5;
    if (b > 0 && u < 1) {
      const r = 0.95 * (1 - out(u, 2));
      st.bit("light", "ring", p.x, p.y, 1.5 * p.s, 1.5 * p.s, c, 0.35 * (1 - u), { seed: i, t, p: [Math.max(0.1, r * 0.7), 0.16, 0.5, 0.6] });
      for (let j = 0; j < 26; j++) {
        const w = j * 2.4 + i;
        const d = (r + 0.25 * rnd(i * 9 + j) * (1 - u)) * p.s;
        st.bit("light", "streak", p.x + Math.cos(w) * d, p.y + Math.sin(w) * d, 0.3 * p.s, 0.06 * p.s, j % 4 ? c : pale, 1.2 * (1 - u), { rot: w });
      }
    }
    blast(st, p, b - 0.03, { c, big: 0.8, seed: seed + i * 7, sparks: 14, smoke: 0.2, fire: 0.3 });
  });
  const full = smooth(0, T, t) * (1 - smooth(T, T + 0.45, t));
  x.heart(1.3 * full, -7);
  // The marks on its rim lock one after another as it fills.
  for (let j = 0; j < 9; j++) {
    const on = t - 0.1 - ((T - 0.2) * j) / 9;
    if (on <= 0) continue;
    const w = -Math.PI / 2 + (j * 2 * Math.PI) / 9;
    const k = (0.75 + 1.5 * Math.exp(-on * 9)) * (1 - smooth(T, T + 0.5, t));
    st.bit("light", "glow", a.x + Math.cos(w) * a.r * 1.22, a.y + Math.sin(w) * a.r * 1.22, a.r * 0.3, a.r * 0.3, pale, k, { p: [1.3] });
  }
  if (b > 0 && b < 0.7) st.bit("light", "ring", a.x, a.y, a.r * 4.2, a.r * 4.2, c, 1.1 * (1 - b / 0.7) ** 1.5, { seed: 5, t, p: [0.2 + 0.72 * out(b / 0.7, 2), 0.05, 0.5, 0.5] });
}

function hazard(x: Shot): void {
  const { st, t, T, b, a, ps, seed, c } = x;
  x.heart(smooth(0, 0.25, t) * (1 - smooth(T, T + 0.3, t)) * (0.75 + 0.35 * Math.sin(t * 14)), 5);
  // All the marks blink together, faster and faster.
  const blink = 0.45 + 0.55 * (Math.sin(t * t * 21 + t * 9) > -0.1 ? 1 : 0);
  ps.forEach((p, i) => {
    const go = smooth(0.12, 0.42, t);
    const k = smooth(0.1, 0.35, t) * (1 - smooth(T, T + 0.3, t));
    const at = bow(a, p, (rnd(seed + i) - 0.5) * 0.4);
    for (let j = 0; j < 6; j++) if (j / 6 < go) between(st, "beam", at(j / 6), at(Math.min(go, (j + 1.15) / 6)), 0.3 * p.s, c, 0.34 * k, [0, 1, 1, 4], seed + i);
    for (let j = 0; j < 18; j++) {
      const q = (j / 18 + t * 1.5 + rnd(i * 7 + j) * 0.05) % 1;
      if (q > go) continue;
      const g = at(q);
      const off = (rnd(j * 3 + i) - 0.5) * 0.5 * p.s * Math.sin(Math.PI * q);
      st.bit("light", "glow", g.x + off, g.y + off * 0.6, 0.1 * p.s, 0.1 * p.s, j % 4 ? GOLD : WHITE, 1.1 * k, { p: [1] });
    }
    // Chevrons ride it towards the unit.
    for (let j = 0; j < 5; j++) {
      const q = (j / 5 + t * 0.95) % 1;
      if (q > go - 0.04) continue;
      const g = at(q);
      const h = at(Math.min(1, q + 0.03));
      const an = Math.atan2(h.y - g.y, h.x - g.x);
      const l = 0.34 * p.s;
      for (const m of [-1, 1]) {
        const w = an - m * 2.45;
        st.bit("light", "streak", g.x + (Math.cos(w) * l) / 1.6, g.y + (Math.sin(w) * l) / 1.6, l, 0.2 * p.s, mix(c, WHITE, 0.35), 2 * k * Math.sin(Math.PI * q) ** 0.5, { rot: w + Math.PI });
      }
    }
    // The warning diamond closes on the unit, four edges of light with a lamp at each corner.
    const lock = smooth(0.25, T - 0.25, t);
    const on = smooth(0.2, 0.4, t) * (1 - smooth(T, T + 0.15, t)) * blink;
    if (on > 0.01) {
      const r = (1.5 - 0.42 * lock) * p.s;
      const turn = 0.5 * (1 - lock);
      const corner = (m: number): At => ({ x: p.x + Math.cos(turn + (m * Math.PI) / 2) * r, y: p.y + Math.sin(turn + (m * Math.PI) / 2) * r * p.f });
      for (let m = 0; m < 4; m++) {
        const [d, e] = [corner(m), corner(m + 1)];
        const cut = (q: number): At => ({ x: d.x + (e.x - d.x) * q, y: d.y + (e.y - d.y) * q });
        // Open in the middle of each side, so the unit stays in sight.
        between(st, "beam", d, cut(0.3), 0.19 * p.s, c, 0.9 * on, [0, 1, 0.5, 2], seed + m);
        between(st, "beam", cut(0.7), e, 0.19 * p.s, c, 0.9 * on, [0, 1, 0.5, 2], seed + m);
        st.bit("light", "glow", d.x, d.y, 0.3 * p.s, 0.3 * p.s, mix(c, WHITE, 0.3), 1.1 * on, { p: [1.2] });
      }
    }
    x.charge(p, i, smooth(0.35, T, t) * (1 - smooth(T, T + 0.4, t)) * (0.65 + 0.35 * blink), c);
    blast(st, p, b, { c, big: 0.95, seed: seed + i * 7, sparks: 20, smoke: 0.5, fire: 0.7 });
    if (b > 0 && b < 0.35) st.bit("light", "rays", p.x, p.y, 2.6 * p.s, 2.6 * p.s, c, 1.2 * (1 - b / 0.35) ** 2, { seed: i, t, p: [9, 0.12] });
  });
}

function singularity(x: Shot): void {
  const { st, t, T, b, a, ps, seed, c } = x;
  const pale = mix(c, WHITE, 0.5);
  x.heart(0.8 * (1 - smooth(0.15, 0.6, t)), 7);
  ps.forEach((p, i) => {
    const bend = (i % 2 ? 1 : -1) * (0.22 + 0.16 * rnd(seed + i));
    const at = bow(a, p, bend);
    const fly = smooth(0, 0.42, t);
    // The seed: a dark point in a ring of light, drawing a thread of the button's disc behind it.
    if (t < 0.5) {
      const g = at(fly);
      const k = smooth(0, 0.08, t) * (1 - smooth(0.4, 0.5, t));
      for (let j = 1; j < 22; j++) {
        const q = fly - j * 0.02;
        if (q <= 0) break;
        const h = at(q);
        const w = Math.sin(j * 0.9 + t * 20) * 0.12 * p.s;
        st.bit("light", "glow", h.x + w, h.y - w, 0.14 * p.s * (1 - j / 26), 0.14 * p.s * (1 - j / 26), j % 4 ? c : GOLD, 1.1 * k * (1 - j / 22), { p: [0.9] });
      }
      hole(st, g, 0.32 * p.s, k);
      st.bit("light", "whirl", g.x, g.y, 0.55 * p.s, 0.55 * p.s, pale, 1.3 * k, { up: true, a: 0.3, seed: i, p: [2, 0.25, 9, 0.2] });
    }
    // It opens: the light goes out of the sector, a disc turns round the dark, all near it spirals in.
    const open = smooth(0.38, 0.75, t) * (1 - smooth(T - 0.16, T, t));
    const pull = smooth(0.4, T - 0.1, t);
    x.dark(p, 0.72 * smooth(0.4, 0.9, t) * (1 - smooth(T, T + 0.2, t)));
    if (open > 0.01) {
      const R = (0.95 + 0.12 * Math.sin(t * 9 + i)) * open * p.s;
      hole(st, p, 0.6 * R, 1);
      st.bit("light", "whirl", p.x, p.y, 1.16 * R, 1.16 * R, c, 1.15, { up: true, a: 0.25, seed: seed + i, p: [2.6, 0.2, 5 + 5 * pull, 0.35] });
      // The disc seen from the side, and its light bent over the top.
      for (let j = 0; j < 2; j++) st.bit("light", "glow", p.x, p.y, 1.3 * R, (0.13 + 0.05 * j) * R, j ? c : mix(GOLD, WHITE, 0.3), 1.15 - 0.4 * j, { rot: -0.24, p: [0.35] });
      for (let j = 0; j < 30; j++) {
        const w = (j / 30) * 2 * Math.PI + t * 6;
        st.bit("light", "glow", p.x + Math.cos(w) * 0.43 * R, p.y + Math.sin(w) * 0.43 * R, 0.085 * p.s, 0.085 * p.s, j % 5 ? pale : GOLD, (0.35 + 0.45 * Math.max(0, -Math.sin(w))) * open, { p: [0.5] });
      }
    }
    const k = smooth(0.38, 0.6, t) * (1 - smooth(T - 0.08, T, t));
    if (k > 0.01)
      for (let j = 0; j < 46; j++) {
        const q = (rnd(i * 11 + j) + t * (0.9 + 0.8 * pull)) % 1;
        const d = 0.22 + 1.75 * (1 - q) ** 1.5;
        const w = j * 2.4 + 3.2 * q + 1.1 / d + t * 1.5;
        st.bit("light", "streak", p.x + Math.cos(w) * d * p.s, p.y + Math.sin(w) * d * p.s * (0.75 + 0.25 * p.f), (0.1 + 0.26 * q) * p.s, 0.05 * p.s, j % 4 ? c : GOLD, 1.5 * k * Math.sin(Math.PI * Math.min(1, q * 1.1)), { rot: w + Math.PI / 2 + 0.5 });
      }
    // It falls into itself and lets everything go at once.
    const f = (t - (T - 0.12)) / 0.12;
    if (f > 0 && f < 1) st.bit("light", "glow", p.x, p.y, 0.9 * (1 - f) * p.s, 0.9 * (1 - f) * p.s, WHITE, 2 * f, { p: [1.6] });
    if (b > 0) {
      blast(st, p, b, { c, big: 1, seed: seed + i * 7, sparks: 14, smoke: 0.15, fire: 0.3 });
      st.bit("light", "glow", p.x, p.y, 3.4 * p.s * out(b / 0.1), 0.1 * p.s, pale, 1.6 * Math.exp(-b * 8), { rot: -0.24, p: [0.7] });
      const u = b / 0.8;
      if (u < 1)
        for (let j = 0; j < 44; j++) {
          const d = (0.15 + (0.6 + 1.5 * rnd(j + i)) * out(u, 2.4)) * p.s;
          const w = j * 2.4 + 2.2 * (1 - out(u, 2));
          st.bit("light", "streak", p.x + Math.cos(w) * d, p.y + Math.sin(w) * d, (0.08 + 0.26 * (1 - u)) * p.s, 0.05 * p.s, j % 3 ? c : GOLD, 1.5 * (1 - u) * (0.4 + 0.6 * rnd(j + 7)), { rot: w + 0.9 * (1 - u) });
        }
    }
  });
}

function forge(x: Shot): void {
  const { st, t, T, b, a, ps, seed, c } = x;
  const GOBS = 4;
  const AIR = 0.46;
  x.heart(smooth(0, 0.15, t) * (1 - smooth(0.5, 0.95, t)) * (0.85 + 0.25 * Math.sin(t * 20)));
  ps.forEach((p, i) => {
    const far = Math.hypot(p.x - a.x, p.y - a.y);
    let heat = 0;
    for (let j = 0; j < GOBS; j++) {
      const r = rnd(seed + i * 9 + j);
      const t0 = 0.04 + 0.13 * j + 0.05 * r;
      const q = (t - t0) / AIR;
      const aim = { x: p.x + (j ? Math.cos(j * 2.1 + i) * 0.42 * p.s : 0), y: p.y + (j ? Math.sin(j * 2.1 + i) * 0.42 * p.s * p.f : 0) };
      const high = Math.min(3.2 * p.s, 0.25 * far + 0.9 * p.s) * (0.8 + 0.4 * r);
      const at = (e: number): At => ({ x: a.x + (aim.x - a.x) * e, y: a.y + (aim.y - a.y) * e - 4 * high * e * (1 - e) });
      if (q > 0 && q < 1) {
        // A heavy drop of melt, trailing what it loses.
        const g = at(q);
        const h = at(q + 0.02);
        const rot = Math.atan2(h.y - g.y, h.x - g.x);
        const big = (0.2 + 0.1 * r) * p.s;
        for (let m = 1; m < 13; m++) {
          const e = q - m * 0.024;
          if (e <= 0) break;
          const l = at(e);
          const fall = (m * 0.024) ** 2 * 30 * p.s * 0.25;
          st.bit("light", "glow", l.x + (rnd(m + j * 5) - 0.5) * 0.16 * p.s, l.y + fall, big * (0.75 - m * 0.05), big * (0.75 - m * 0.05), mix(GOLD, c, m / 9), 1.15 * (1 - m / 13), { p: [0.5] });
        }
        st.bit("light", "fire", g.x, g.y, 1.9 * big, 1.25 * big, c, 1, { a: 0.5, seed: j + i, t: t * 3, rot, p: [0.1, 1.3] });
        st.bit("light", "glow", g.x, g.y, 1.35 * big, 0.95 * big, mix(GOLD, WHITE, 0.35), 1.7, { rot, p: [1.2] });
      }
      const u = t - t0 - AIR;
      if (u > 0) {
        heat += 1 / GOBS;
        sparks(st, { ...p, ...aim }, u, { n: 12, c: GOLD, seed: seed + i * 5 + j, v: 3.6, life: 0.5, fall: 6, dir: -Math.PI / 2, arc: 2.6 });
        // The splash lies on the plate and runs.
        const s = (0.28 + 0.4 * out(u / 0.5)) * p.s;
        const k = (1 - smooth(T + 0.1, T + 0.7, t)) * Math.min(1, u / 0.05);
        st.bit("light", "fire", aim.x, aim.y, s, s * (0.55 + 0.45 * p.f) * 0.8, c, 0.5 * k, { a: 0.3, seed: seed + j * 3 + i, t: t * 0.8, p: [0.15, 1.15] });
      }
    }
    // The plate takes the heat: dull red, orange, white just before the blow.
    const hot = smooth(0, 1, heat) * smooth(0.5, T - 0.05, t) * (1 - smooth(T + 0.1, T + 0.8, t));
    if (hot > 0) {
      const col = mix(mix([0.9, 0.12, 0.03], c, clamp(hot * 1.6)), GOLD, clamp(hot * 1.6 - 0.8));
      st.bit("light", "hex", p.x, p.y, H * p.s, H * p.s, col, 1, { p: [1.6 * hot, 0.42 * hot, 9, 0.9 / H] });
      st.bit("light", "crack", p.x, p.y, p.s, p.s, GOLD, 1.05 * hot, { seed: seed + i, p: [0.25 + 0.7 * hot, 0.055, 0, 0.9] });
      if (b < 0) motes(st, p, (t - 0.5) % 0.6, { n: 9, c: GOLD, seed: seed + i + Math.floor((t - 0.5) / 0.6), wide: 0.8, rise: 1.3, life: 0.6 });
    }
    // The hammer comes down from above: a heavy plate of light, wide at first, closing on the sector as it falls.
    const up = smooth(T - 0.45, T - 0.2, t);
    const drop = clamp((t - (T - 0.2)) / 0.2) ** 2;
    if (up > 0 && b <= 0)
      for (let m = 0; m < 2; m++) {
        const w = H * p.s * (1 + (0.42 + 0.1 * m) * (1 - drop));
        st.bit("light", "hex", p.x, p.y, w, w, m ? c : GOLD, 1, { seed: m, p: [(1.3 - 0.5 * m) * up, (m ? 0.1 : 0.16 + 0.5 * drop) * up, 9, 0.9 / H] });
      }
    if (b > 0) {
      // The blow: a flat white flash, sparks thrown low to both sides as off an anvil.
      st.bit("light", "glow", p.x, p.y, 2.6 * p.s, 0.5 * p.s, mix(GOLD, WHITE, 0.5), 2 * Math.exp(-b * 11), { p: [1.1] });
      for (const dir of [0, Math.PI]) sparks(st, p, b, { n: 20, c: GOLD, seed: seed + i * 3 + dir, v: 9, life: 0.75, fall: 7, dir: dir + (dir ? 0.28 : -0.28), arc: 0.75, size: 1.25 });
      blast(st, p, b, { c, big: 0.9, seed: seed + i * 7, sparks: 10, smoke: 0.45, fire: 0.8 });
      smoke(st, p, b - 0.1, { n: 3, seed: seed + i, far: 0.4, big: 0.5, rise: 0.9, life: 1, k: 0.3 });
    }
  });
}

const PLAY: Record<EndButton, (x: Shot) => void> = { sun, reactor, singularity, orb, hazard, forge, gate };

export function exposureScene(env: BattleEnv, how: EndButton, o: ExposureOpts): Step {
  const { st } = env;
  const T = EXPOSURE[how](o.keys.length);
  const c = END_LIGHT[how];
  let chain: number[] | undefined;
  return scene(env, T, 1.1, (t, look) => {
    const ps = o.keys.map((k) => env.at(k));
    const n = ps.length || 1;
    const mid = { x: ps.reduce((m, p) => m + p.x, 0) / n, y: ps.reduce((m, p) => m + p.y, 0) / n };
    const a = o.from() ?? { x: mid.x, y: mid.y - 3 * (ps[0]?.s ?? 40), r: 30 };
    const b = t - T;
    PLAY[how]({
      st, t, T, b, a, ps, c, seed: o.seed,
      chain: how === "orb" ? (chain ??= o.order(a, ps)) : [],
      heart: (k, spin = 3) => {
        st.bit("light", "glow", a.x, a.y, a.r * 2.1, a.r * 2.1, c, 1.1 * k, { p: [0.8] });
        st.bit("light", "whirl", a.x, a.y, a.r * 1.7 * smooth(0, 0.35, k), a.r * 1.7 * smooth(0, 0.35, k), mix(c, WHITE, 0.25), 0.8 * k, { up: true, a: 0.2, seed: o.seed, rot: t * spin, p: [1.5, 0, 6, 0.4] });
      },
      charge: (p, i, k, col = c) => {
        if (k <= 0) return;
        st.bit("light", "hex", p.x, p.y, H * p.s, H * p.s, col, 1, { p: [1.7 * k, 0.4 * k, 9, 0.9 / H] });
        st.bit("light", "crack", p.x, p.y, p.s, p.s, mix(col, WHITE, 0.3), 0.95 * k, { seed: o.seed + i, p: [k * 0.85, 0.045, 0, 0.9] });
      },
      dark: (p, k) => {
        if (k > 0) st.bit("over", "hex", p.x, p.y, H * p.s, H * p.s, [0, 0, 0.03], 1, { a: k, p: [0, 1, 9, 0.9 / H] });
      },
    });
    if (!look || b > 0) return;
    for (const [i, k] of o.keys.entries()) {
      const l = look(k);
      const s = env.at(k).s;
      l.dx += Math.sin(t * 70 + i * 3) * 0.022 * smooth(T * 0.4, T, t) * s;
      // Drawn together by the hole; pressed down by the hammer.
      if (how === "singularity") {
        const pull = smooth(0.45, T - 0.05, t);
        l.scale *= 1 - 0.3 * pull;
        l.turn = (l.turn ?? 0) + 0.22 * pull ** 2;
      } else if (how === "forge") l.scale *= 1 - 0.07 * smooth(T - 0.06, T, t);
      else if (how === "gate") l.scale *= 1 - 0.06 * smooth(0.2, T, t);
    }
  });
}
