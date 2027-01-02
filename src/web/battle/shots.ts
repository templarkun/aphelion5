/**
 * Everything that is fired (designer 2026-12-25: "all available attacks"): the weapons of Bays, Orders and
 * Modules, the units' own effects, Heat Wave, Mortar shells, bombs from orbit, a Mecha's Attack, what
 * comes at your Flagship. A shot starts at the thing on the screen that made it and travels to its target;
 * the game waits until it lands, the hit itself (acts.ts `hitScene`) comes the same moment, and the smoke
 * and embers go on by themselves. Which source has which look is weapons.ts' to say. Looks only.
 */

import type { Step } from "../anim.js";
import type { Look } from "../weapons.js";
import { type BattleEnv, FLAT, type Spot, WHITE, between, blast, clamp, gather, lightOf, mix, motes, out, rgb, rnd, shadow, shove, shrapnel, smoke, smooth, sparks, swell, turnAbout, twice } from "./fx.js";
import { type Actor, scene } from "./scene.js";
import { PATTERNS, type Battle, type Pic, type Rgb } from "./stage.js";
import { steam } from "./units.js";

export type FiredLook = Exclude<Look, "fuse">;
interface Pt {
  x: number;
  y: number;
}

/** Seconds from the start until it lands. */
export const FLIGHT: Record<FiredLook, number> = { laser: 0.2, beam: 0.26, bolt: 0.24, field: 0.32, tractor: 0.32, scan: 0.44, rail: 0.24, missile: 0.44, lob: 0.46, bomb: 0.26, heat: 0.26, plasma: 0.32, lash: 0.26, sting: 0.24, disc: 0.34, void: 0.22, shell: 0.24 };

export interface ShotOpts {
  from: (to: Spot) => Pt | undefined;
  to: () => Spot | undefined;
  seed: number;
  /** Its colour (weapons.ts), as #rrggbb. */
  colour: string;
  onStart?: () => void;
  /** Once, as it lands (the Flagship shakes). */
  onHit?: () => void;
  /** A field or Shields take it: it splashes, no fire. */
  held?: boolean;
  /** One of many at once: fewer sparks. */
  many?: boolean;
}

/** One flight: where it starts and lands, which way, how far (px). */
interface Way {
  a: Pt;
  b: Spot;
  s: number;
  l: number;
  ang: number;
  /** Along it and across it. */
  ux: number;
  uy: number;
  seed: number;
  c: Rgb;
  held: boolean;
  /** Fewer sparks when many land at once. */
  n: number;
  /** A place on the straight way, `side` px off it. */
  at: (q: number, side?: number) => Pt;
}
/** `t`: seconds since it began; `T`: when it lands. */
type Shot = (st: Battle, w: Way, t: number, T: number) => void;

export function shotScene(env: BattleEnv, look: FiredLook, o: ShotOpts): Step {
  const T = FLIGHT[look];
  let way: Way | undefined;
  let hit = false;
  const land = () => {
    if (!hit) o.onHit?.();
    hit = true;
  };
  const step = scene(
    env,
    T,
    1.15,
    (t, looks) => {
      if (looks || !way) {
        const b = o.to();
        if (!b) return;
        const a = o.from(b) ?? { x: b.x, y: b.y - 1 };
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const l = Math.hypot(dx, dy) || 1;
        way = { a, b, s: b.s, l, ang: Math.atan2(dy, dx), ux: dx / l, uy: dy / l, seed: o.seed, c: pure(o.colour), held: o.held === true, n: o.many ? 0.55 : 1, at: (q, side = 0) => ({ x: a.x + dx * q - (dy / l) * side, y: a.y + dy * q + (dx / l) * side }) };
      }
      SHOTS[look](env.st, way, t, T);
    },
    { ...(o.onStart ? { start: o.onStart } : {}) },
  );
  const end = step.end;
  return { ...step, end: () => (land(), end()) };
}
/** A colour as light: its weakest part gone, so it glows instead of turning white. */
function pure(h: string): Rgb {
  const c = rgb(parseInt(h.replace("#", ""), 16));
  const lo = Math.min(...c) * 0.75;
  const hi = Math.max(...c) - lo || 1;
  return [(c[0] - lo) / hi, (c[1] - lo) / hi, (c[2] - lo) / hi];
}

/** Light gathers where it is fired from. */
function muzzle(st: Battle, w: Way, t: number, c: Rgb, k = 1): void {
  const f = smooth(0, 0.05, t) * Math.exp(-Math.max(0, t - 0.07) * 9) * k;
  st.bit("light", "glow", w.a.x, w.a.y, 0.85 * w.s, 0.85 * w.s, c, 1.25 * f, { p: [1.1] });
  sparks(st, { x: w.a.x, y: w.a.y, s: w.s, f: 1 }, t - 0.04, { n: Math.round(10 * w.n * k), c, seed: w.seed, dir: w.ang, arc: 1.3, v: 4.2, life: 0.32, from: 0 });
}
/** It lands with fire (or splashes on a field). */
function strike(st: Battle, w: Way, b: number, c: Rgb, big: number, fire: number, smoky = fire): void {
  if (b < 0) return;
  const p = w.held ? { ...w.b, x: w.b.x - w.ux * 0.95 * w.s, y: w.b.y - w.uy * 0.95 * w.s } : w.b;
  blast(st, p, b, { c, big: w.held ? big * 0.6 : big, seed: w.seed, fire: w.held ? 0 : fire, sparks: 18 * w.n, smoke: w.held ? 0 : smoky * (w.n < 1 ? 0.6 : 1) });
  // Thrown on, the way it came.
  if (!w.held) sparks(st, p, b, { n: Math.round(16 * w.n), c, seed: w.seed + 4, dir: w.ang, arc: 1.1, v: 6, life: 0.5 });
}
const bez = (a: Pt, c: Pt, b: Pt, t: number): Pt => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
const FIRE: Rgb = [1, 0.5, 0.13];
const STEEL: Rgb = [0.62, 0.66, 0.72];

const SHOTS: Record<FiredLook, Shot> = {
  /** Company 1's Bay 1: a cutting beam, held on its target while the metal burns. */
  laser: (st, w, t, T) => {
    muzzle(st, w, t, w.c);
    const reach = smooth(0.06, T, t);
    const k = smooth(0.05, 0.1, t) * (1 - smooth(T + 0.16, T + 0.34, t));
    if (reach > 0 && k > 0) {
      between(st, "beam", w.a, w.b, 0.36 * w.s, w.c, 1.25 * k, [0, reach, 0.16, 2.6], w.seed);
      between(st, "beam", w.a, w.b, 0.13 * w.s, mix(w.c, WHITE, 0.5), 1.1 * k, [0, reach, 0.1, 4.5], w.seed + 3);
    }
    const b = t - T;
    if (b > 0) {
      st.bit("light", "glow", w.b.x, w.b.y, 1.15 * w.s, 1.15 * w.s, w.c, 1.5 * k * (0.85 + 0.15 * Math.sin(t * 90)), { p: [1.5] });
      // Metal sprays back out of the cut.
      for (let i = 0; i < 3; i++) sparks(st, w.b, b - 0.07 * i, { n: Math.round(11 * w.n), c: [1, 0.6, 0.25], seed: w.seed + i * 13, dir: w.ang + Math.PI, arc: 1.7, v: 5, life: 0.5, fall: 4 });
      strike(st, w, b, w.c, 0.8, 0.6, 0.7);
    }
  },
  /** Red Module: a heavy beam, two strands of lightning wound round it. */
  beam: (st, w, t, T) => {
    muzzle(st, w, t, w.c, 1.3);
    if (t < 0.12) gather(st, { ...w.b, x: w.a.x, y: w.a.y }, t / 0.12, { n: 16, c: w.c, from: 1.5, seed: w.seed });
    const reach = smooth(0.08, T, t);
    const k = smooth(0.07, 0.13, t) * (1 - smooth(T + 0.16, T + 0.42, t));
    if (reach > 0 && k > 0) {
      const wide = 0.72 * w.s * (1 + 0.1 * Math.sin(t * 70));
      between(st, "beam", w.a, w.b, wide, w.c, 1.35 * k, [0, reach, 0.95, 3.4], w.seed);
      between(st, "beam", w.a, w.b, wide * 0.5, mix(w.c, [1, 0.7, 0.3], 0.6), 0.95 * k, [0, reach, 0.6, 5], w.seed + 5);
      for (let i = 0; i < 2; i++) between(st, "bolt", w.a, w.b, 0.85 * w.s, mix(w.c, WHITE, 0.2), 0.75 * k, [reach, 0.55, 0.04, t * 24 + i * 7], w.seed + i * 3);
    }
    strike(st, w, t - T, mix(w.c, FIRE, 0.4), 1.15, 1);
  },
  /** Yellow Module: a ball of lightning leaps across, its arcs bite all round the unit. */
  bolt: (st, w, t, T) => {
    muzzle(st, w, t, w.c);
    const c = mix(w.c, WHITE, 0.1);
    const q = clamp((t - 0.04) / (T - 0.04));
    if (t < T) {
      const h = w.at(q ** 1.25, Math.sin(q * 9 + w.seed) * 0.35 * w.s * Math.sin(Math.PI * q));
      st.bit("light", "glow", h.x, h.y, 0.75 * w.s, 0.75 * w.s, c, 1.5, { p: [1.6] });
      between(st, "bolt", w.a, h, 0.55 * w.s, c, 1.15, [1, 0.6, 0.06, t * 28], w.seed);
      for (let i = 0; i < 4; i++) {
        const a = rnd(w.seed + i + Math.floor(t * 28) * 3) * 6.28;
        between(st, "bolt", h, { x: h.x + Math.cos(a) * 0.6 * w.s, y: h.y + Math.sin(a) * 0.6 * w.s }, 0.25 * w.s, c, 0.9, [1, 0.9, 0.08, t * 28 + i], i);
      }
    }
    const b = t - T;
    if (b > 0) {
      const k = Math.exp(-b * 5);
      if (b < 0.22) between(st, "bolt", w.a, w.b, 0.6 * w.s, c, 1.3 * (1 - b / 0.22), [1, 0.7, 0.05, t * 28], w.seed + 2);
      // Arcs jump from corner to corner of the tile.
      for (let i = 0; i < 6; i++) {
        if (rnd(w.seed + i * 3 + Math.floor(t * 26) * 7) > 0.35 + 0.6 * k) continue;
        const a = (i * Math.PI) / 3 + Math.PI / 6;
        const p = (x: number, r: number) => ({ x: w.b.x + Math.cos(x) * r * w.s, y: w.b.y + Math.sin(x) * r * w.s * w.b.f });
        if (b < 0.6) between(st, "bolt", p(a, 0.98), p(a + 1.05 * (i % 2 ? 1 : 2), 0.98), 0.4 * w.s, c, 1.1 * k + 0.2, [1, 0.8, 0.06, t * 28 + i], w.seed + i);
      }
      strike(st, w, b, w.c, 0.95, 0.35, 0.4);
    }
  },
  /** Blue Module: a fold of space travels out, closes over the unit and crushes it. */
  field: (st, w, t, T) => {
    muzzle(st, w, t, w.c);
    const q = smooth(0.03, T, t);
    if (t < T) {
      const h = w.at(q);
      const r = (0.4 + 0.75 * q) * w.s;
      const k = smooth(0, 0.08, t);
      st.bit("light", "whirl", h.x, h.y, r * 1.25, r * 1.25, w.c, 1.15 * k, { up: true, a: 0.4, seed: w.seed, rot: t * 4, p: [1.2, 0, 5, 0.4] });
      st.bit("light", "dome", h.x, h.y, r, r, w.c, 0.95 * k, { a: 0.4, seed: w.seed, p: [1, q, w.ang, 3] });
      for (let i = 1; i < 7; i++) {
        const g = w.at(clamp(q - i * 0.07));
        st.bit("light", "ring", g.x, g.y, r * (1.1 - i * 0.08), r * (1.1 - i * 0.08), w.c, 0.45 * k * (1 - i / 7) * (q > i * 0.07 ? 1 : 0), { up: true, seed: w.seed + i, t, p: [0.75, 0.05, 0.3, 0.2] });
      }
    }
    const b = t - T;
    if (b > 0) {
      // It closes, then lets go.
      const u = clamp(b / 0.2);
      const o2 = clamp((b - 0.16) / 0.5);
      if (o2 < 1) st.bit("light", "dome", w.b.x, w.b.y, (1.45 - 0.55 * u + 0.6 * out(o2, 3)) * w.s, (1.45 - 0.55 * u + 0.6 * out(o2, 3)) * w.s, w.c, 1.3 * (1 - o2) ** 1.5, { a: 0.4, seed: w.seed, p: [1, b < 0.6 ? b / 0.6 : 0, w.ang + Math.PI, 3.2] });
      st.bit("light", "whirl", w.b.x, w.b.y, 1.5 * w.s, 1.5 * w.s, w.c, 1.1 * swell(b / 0.8, 0.2), { a: 0.4, seed: w.seed, rot: -t * 2, p: [1.6, 0, 6, 0.5] });
      st.bit("light", "glow", w.b.x, w.b.y, 1.2 * w.s, 1.2 * w.s, w.c, 1.3 * Math.exp(-Math.abs(b - 0.14) * 16), { p: [1.4] });
      const r = (b - 0.12) / 0.55;
      if (r > 0 && r < 1) st.bit("light", "ring", w.b.x, w.b.y, 2.4 * w.s, 2.4 * w.s, w.c, 1.15 * (1 - r) ** 1.5, { seed: w.seed, t, p: [0.25 + 0.7 * out(r, 3), 0.04, 0.5, 0.4] });
      motes(st, w.b, b, { n: Math.round(18 * w.n), c: w.c, seed: w.seed, wide: 1.2, rise: 0.9, life: 0.8 });
    }
  },
  /** A tractor beam takes hold of what will be moved. */
  tractor: (st, w, t, T) => {
    muzzle(st, w, t, w.c, 0.7);
    const reach = smooth(0.02, T * 0.6, t);
    const k = smooth(0, 0.06, t) * (1 - smooth(T + 0.02, T + 0.2, t)); // it lets go as the unit leaves: nothing over its picture
    if (k <= 0) return;
    between(st, "beam", w.a, w.b, 0.62 * w.s, w.c, 0.62 * k, [0, reach, 0.7, -2.2], w.seed);
    between(st, "beam", w.a, w.b, 0.2 * w.s, w.c, 0.7 * k, [0, reach, 0.3, -4], w.seed + 2);
    // Rings of force run back along it.
    for (let i = 0; i < 6; i++) {
      const q = 1 - ((t * 2.4 + i / 6) % 1);
      if (q > reach) continue;
      const p = w.at(q);
      st.bit("light", "ring", p.x, p.y, 0.2 * w.s, 0.62 * w.s, w.c, 0.8 * k * Math.sin(Math.PI * q), { up: true, rot: w.ang, seed: i, t, p: [0.72, 0.09, 0.3, 0.3] });
    }
    const g = smooth(T * 0.5, T, t);
    if (g > 0) {
      st.bit("light", "gear", w.b.x, w.b.y, 1.9 * w.s, 1.9 * w.s, w.c, 1.15 * k * g, { p: [0.86 - 0.3 * out(g, 2), 0.035, 6, 1.6 * (1 - g)] });
      st.bit("light", "dome", w.b.x, w.b.y, 1.3 * w.s, 1.3 * w.s, w.c, 0.55 * k * g, { seed: w.seed, p: [g, 0, 0, 3.2] });
    }
  },
  /** A fan of light reads the tiles of a sector. */
  scan: (st, w, t, T) => {
    muzzle(st, w, t, w.c, 0.6);
    const k = smooth(0, 0.08, t) * (1 - smooth(T, T + 0.35, t));
    const y = clamp((t - 0.1) / (T - 0.06));
    // Two strands sweep from edge to edge of the tile, the light between them thin as gauze.
    const e = 0.9 * w.s;
    const line = w.b.y + (-1 + 2 * y) * 0.85 * w.s * w.b.f;
    for (const side of [-1, -0.5, 0, 0.5, 1]) between(st, "beam", w.a, { x: w.b.x + side * e * (1 - 0.45 * Math.abs(-1 + 2 * y)), y: line }, (side % 1 ? 0.12 : 0.2) * w.s, w.c, (Math.abs(side) === 1 ? 0.75 : 0.35) * k, [0, smooth(0, 0.12, t), 0.35, 2.6], w.seed + side);
    st.bit("light", "hex", w.b.x, w.b.y, 1.35 * w.s, 1.35 * w.s, w.c, 1, { p: [1 * k, 0.16 * k, y < 1 ? -1.05 + 2.1 * y : 9, 0.9 / 1.35] });
    st.bit("light", "gear", w.b.x, w.b.y, 1.8 * w.s, 1.8 * w.s, w.c, 0.9 * k, { p: [0.72, 0.02, 12, t * 2.4] });
    motes(st, w.b, t - 0.1, { n: 16, c: w.c, seed: w.seed, wide: 0.9, rise: 0.8, life: 0.6 });
  },
  /** A Bay's rail gun: coils light, the slug is there at once; the air it tore still burns. */
  rail: (st, w, t, T) => {
    const F = T * 0.62;
    const ch = clamp(t / F);
    for (let i = 0; i < 3; i++) {
      const p = w.at(0, 0);
      const d = (0.25 + 0.32 * i) * w.s;
      st.bit("light", "ring", p.x + w.ux * d, p.y + w.uy * d, 0.16 * w.s, (0.6 - 0.08 * i) * w.s, w.c, 1.2 * smooth(i * 0.25, 0.4 + i * 0.25, ch) * (1 - smooth(F, F + 0.2, t)), { up: true, rot: w.ang, seed: i, t, p: [0.7, 0.12, 0.2, 0.5] });
    }
    st.bit("light", "glow", w.a.x, w.a.y, 0.8 * w.s, 0.8 * w.s, w.c, 1.2 * ch * ch * Math.exp(-Math.max(0, t - F) * 12), { p: [1.4] });
    const q = clamp((t - F) / (T - F));
    if (q > 0) {
      const old = Math.max(0, t - T);
      const k = Math.exp(-old * 6.5);
      const wide = (0.2 + 0.9 * old) * w.s;
      between(st, "beam", w.a, w.b, wide, w.c, 1.1 * k, [0, q, 0.3 + 1.4 * old, 0.6], w.seed);
      if (old < 0.12) between(st, "beam", w.a, w.b, 0.09 * w.s, WHITE, 1.6 * (1 - old / 0.12), [Math.max(0, q - 0.7), q, 0, 1], w.seed);
      // A helix of sparks where the slug spun, opening out as it cools.
      const n = Math.round(Math.min(46, w.l / (0.22 * w.s)) * w.n);
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) / n;
        if (x > q) break;
        const p = w.at(x, Math.sin(x * (w.l / w.s) * 3.4 + w.seed) * (0.16 + 0.8 * old) * w.s);
        st.bit("light", "glow", p.x, p.y, 0.1 * w.s, 0.1 * w.s, mix(w.c, WHITE, 0.3), 1.3 * k, { p: [1] });
      }
      // It broke the air in rings.
      for (const x of [0.3, 0.55, 0.8]) {
        const u = (t - F - x * (T - F)) / 0.42;
        if (u <= 0 || u >= 1) continue;
        const p = w.at(x);
        const r = (0.25 + 0.75 * out(u, 3)) * w.s;
        st.bit("light", "ring", p.x, p.y, r * 0.3, r, w.c, 0.95 * (1 - u) ** 1.5, { up: true, rot: w.ang, seed: x * 9, t, p: [0.8, 0.08, 0.4, 0.1] });
      }
    }
    strike(st, w, t - T, mix(w.c, WHITE, 0.15), 0.95, 0.4, 0.55);
  },
  /** An Order: three small missiles, each on its own way, one after another. */
  missile: (st, w, t, T) => {
    const n = 3;
    const e: Pt = w.held ? w.at(1 - (0.95 * w.s) / w.l) : w.b;
    for (let i = 0; i < n; i++) {
      const t0 = 0.035 * i;
      const T1 = T - 0.05 * (n - 1 - i);
      const side = (i - 1) * (0.9 + 0.5 * rnd(w.seed + i)) * Math.min(1.6 * w.s, w.l * 0.4) + (rnd(w.seed + i * 7) - 0.5) * w.s;
      const c = w.at(0.42, side);
      const to = { x: e.x + (rnd(w.seed + i * 3) - 0.5) * 0.7 * w.s * (i === n - 1 ? 0 : 1), y: e.y + (rnd(w.seed + i * 5) - 0.5) * 0.6 * w.s * (i === n - 1 ? 0 : 1) };
      const go = (x: number) => clamp((x - t0) / (T1 - t0)) ** 1.45;
      // Its trail hangs in the air and spreads.
      for (let j = 0; j < 13; j++) {
        const born = t0 + ((T1 - t0) * (j + 0.6)) / 13;
        const age = t - born;
        const u = age / (0.55 + 0.35 * rnd(j + i));
        if (age <= 0 || u >= 1) continue;
        const p = bez(w.a, c, to, go(born));
        const r = (0.07 + 0.2 * out(u, 2)) * w.s;
        st.bit("over", "smoke", p.x, p.y - 0.08 * u * w.s, r, r, [0.7, 0.71, 0.75], 0.5 * (1 - u), { seed: j * 1.7 + i * 9, t: age, rot: j, p: [0.75 * u, 0.7 * Math.max(0, 1 - 6 * u), 1.4] });
      }
      if (t > t0 && t < T1) {
        const q = go(t);
        const p = bez(w.a, c, to, q);
        const p2 = bez(w.a, c, to, Math.min(1, q + 0.02));
        const a = Math.atan2(p2.y - p.y, p2.x - p.x);
        const f = 0.8 + 0.3 * Math.sin(t * 120 + i);
        st.bit("light", "streak", p.x - Math.cos(a) * 0.32 * w.s, p.y - Math.sin(a) * 0.32 * w.s, 0.36 * w.s * f, 0.1 * w.s, FIRE, 1.5, { rot: a });
        st.bit("light", "glow", p.x - Math.cos(a) * 0.17 * w.s, p.y - Math.sin(a) * 0.17 * w.s, 0.42 * w.s, 0.42 * w.s, w.c, 1.1 * f, { p: [1.3] });
        st.bit("over", "body", p.x, p.y, 0.19 * w.s, 0.055 * w.s, STEEL, 1, { rot: a, p: [0.9, 0.9] });
      }
      const b = t - T1;
      if (b > 0) blast(st, { ...w.b, ...to }, b, { c: FIRE, big: (i === n - 1 ? 0.95 : 0.6) * (w.held ? 0.7 : 1), seed: w.seed + i * 11, fire: w.held ? 0.3 : 1, sparks: 12, smoke: w.held ? 0 : 0.6 });
    }
    muzzle(st, w, t, w.c, 0.8);
  },
  /** A Mortar token's shell: up high, its shadow under it, and straight down. */
  lob: (st, w, t, T) => {
    muzzle(st, w, t, FIRE, 1.2);
    const q = clamp(t / T);
    const high = Math.max(1.7 * w.s, w.l * 0.55);
    const p = (x: number) => {
      const g = w.at(x);
      return { x: g.x, y: g.y - Math.sin(Math.PI * x) * high };
    };
    if (t < T) {
      const g = w.at(q);
      shadow(st, g.x, g.y, 0.28 * w.s, 0.5);
      for (let i = 1; i < 13; i++) {
        const x = q - i * 0.028;
        if (x <= 0) break;
        const s = p(x);
        st.bit("light", "fire", s.x, s.y, (0.17 - 0.008 * i) * w.s, (0.17 - 0.008 * i) * w.s, FIRE, 1.05 * (1 - i / 13), { a: 0.2, seed: w.seed + i, t: t * 4, p: [0.1 + 0.06 * i, 1.15 - 0.07 * i] });
      }
      const h = p(q);
      const n = p(Math.min(1, q + 0.02));
      const a = Math.atan2(n.y - h.y, n.x - h.x);
      st.bit("light", "glow", h.x, h.y, 0.6 * w.s, 0.6 * w.s, w.c, 1.1, { p: [0.9] });
      st.bit("over", "body", h.x, h.y, 0.21 * w.s, 0.11 * w.s, STEEL, 1, { rot: a, p: [0.6, 1.1] });
    }
    strike(st, w, t - T, FIRE, 1.2, 1);
  },
  /** One of many from high above: a line of fire down to the unit. */
  bomb: (st, w, t, T) => {
    const q = clamp(t / T) ** 1.7;
    if (t < T) {
      const h = w.at(q);
      between(st, "beam", w.at(Math.max(0, q - 0.5)), h, 0.24 * w.s, w.c, 0.95, [0, 1, 0.4, 3], w.seed);
      st.bit("light", "streak", h.x - w.ux * 0.55 * w.s, h.y - w.uy * 0.55 * w.s, 0.75 * w.s, 0.15 * w.s, mix(w.c, WHITE, 0.4), 1.6, { rot: w.ang });
      st.bit("over", "body", h.x, h.y, 0.26 * w.s, 0.075 * w.s, STEEL, 1, { rot: w.ang, p: [1, 1.2] });
      // Its mark on the ground closes in.
      st.bit("light", "gear", w.b.x, w.b.y, 1.5 * w.s, 1.5 * w.s, w.c, 1.05 * smooth(0, 0.08, t), { p: [0.85 - 0.45 * q, 0.03, 4, 0.8 * q] });
    }
    const b = t - T;
    if (b > 0 && b < 0.2) between(st, "beam", w.at(0.35), w.b, 0.3 * w.s, w.c, 0.9 * (1 - b / 0.2), [0, 1, 0.9, 1.5], w.seed);
    strike(st, w, b, mix(w.c, FIRE, 0.45), 1.05, 1, 0.8);
  },
  /** Heat Wave: your own heat, let out in one breath. */
  heat: (st, w, t, T) => {
    muzzle(st, w, t, FIRE, 1.2);
    const reach = smooth(0.02, T, t);
    const k = smooth(0, 0.08, t) * (1 - smooth(T + 0.12, T + 0.45, t));
    if (k > 0 && reach > 0) {
      between(st, "beam", w.a, w.b, 0.85 * w.s, [1, 0.3, 0.07], 0.95 * k, [0, reach, 1.6, 2.4], w.seed);
      between(st, "beam", w.a, w.b, 0.36 * w.s, [1, 0.62, 0.2], 1 * k, [0, reach, 1, 4], w.seed + 4);
      const n = Math.round(Math.min(18, w.l / (0.55 * w.s)));
      for (let i = 0; i < n; i++) {
        const q = (i / n + t * 1.9) % 1;
        if (q > reach) continue;
        const p = w.at(q, Math.sin(q * 11 - t * 21 + i) * 0.24 * w.s);
        st.bit("light", "fire", p.x, p.y, 0.32 * w.s, 0.32 * w.s, FIRE, 0.75 * k * Math.sin(Math.PI * Math.min(1, q + 0.15)), { a: 0.1, seed: i * 3.1, t: t * 4, rot: i, p: [0.25, 1] });
      }
    }
    const b = t - T;
    if (b > 0) {
      // The unit stands in the glow and boils.
      for (let i = 0; i < 7; i++) {
        const u = (b - 0.04 * i) / 0.6;
        if (u <= 0 || u >= 1) continue;
        const a = i * 2.4 + w.seed;
        st.bit("light", "fire", w.b.x + Math.cos(a) * 0.5 * w.s, w.b.y + (Math.sin(a) * 0.4 - 0.9 * u) * w.s, (0.25 + 0.3 * u) * w.s, (0.35 + 0.35 * u) * w.s, FIRE, 0.95 * (1 - u), { a: 0.25, seed: i * 1.9, t: b * 4, p: [0.15 + 0.7 * u, 1.1 - 0.6 * u] });
      }
      motes(st, w.b, b, { n: 26, c: FIRE, seed: w.seed, wide: 0.8, rise: 1.7, life: 0.95 });
      smoke(st, w.b, b - 0.1, { n: 5, seed: w.seed, far: 0.4, big: 0.5, rise: 0.9, k: 0.4, lit: 0.7 });
      strike(st, w, b, FIRE, 0.75, 0.6, 0);
    }
  },
  /** A Sentinel: three knots of plasma, wound round each other. */
  plasma: (st, w, t, T) => {
    muzzle(st, w, t, w.c);
    for (let i = 0; i < 3; i++) {
      const q = clamp((t - 0.03 * i) / (T - 0.06));
      if (q <= 0 || q >= 1) continue;
      const p = (x: number) => w.at(x, Math.sin(x * 9 + i * 2.09) * 0.32 * w.s * Math.sin(Math.PI * x) ** 0.6);
      for (let j = 0; j < 8; j++) {
        const x = q - j * 0.03;
        if (x < 0) break;
        const h = p(x);
        const r = (0.36 - 0.035 * j) * w.s;
        st.bit("light", j ? "glow" : "fire", h.x, h.y, r, r, w.c, (j ? 0.85 : 1.3) * (1 - j / 8), { seed: i * 3 + j, t: t * 6, p: j ? [0.3] : [0.05, 1.3] });
      }
      const h = p(q);
      st.bit("light", "glow", h.x, h.y, 0.26 * w.s, 0.26 * w.s, mix(w.c, WHITE, 0.5), 1.5, { p: [1.6] });
    }
    const b = t - T;
    if (b > 0) {
      strike(st, w, b, w.c, 0.9, 0.7, 0.3);
      // It splashes, and the drops burn where they fall.
      for (let i = 0; i < 9; i++) {
        const u = b / (0.4 + 0.3 * rnd(w.seed + i));
        if (u >= 1) continue;
        const a = i * 0.7 + w.seed;
        const d = (0.25 + 0.95 * out(u, 3) * (0.5 + 0.6 * rnd(i + w.seed * 2))) * w.s;
        st.bit("light", "glow", w.b.x + Math.cos(a) * d, w.b.y + Math.sin(a) * d * w.b.f, 0.2 * w.s * (1 - 0.6 * u), 0.2 * w.s * (1 - 0.6 * u), w.c, 1.2 * (1 - u), { p: [1] });
      }
    }
  },
  /** A Flare: a whip of the sun's fire cracks across the board. */
  lash: (st, w, t, T) => {
    const c: Rgb = mix(w.c, FIRE, 0.6);
    muzzle(st, w, t, c, 1.1);
    const side = rnd(w.seed) > 0.5 ? 1 : -1;
    const reach = smooth(0, T, t);
    const k = smooth(0, 0.04, t) * (1 - smooth(T + 0.05, T + 0.42, t));
    if (k > 0) {
      const n = Math.max(12, Math.round(Math.min(34, w.l / (0.17 * w.s))));
      const bow = (0.34 * (1 - reach) + 0.12) * Math.min(w.l, 6 * w.s) * side;
      const sag = Math.max(0, t - T);
      for (let i = 0; i <= n; i++) {
        const x = (i / n) * reach;
        const p = w.at(x, Math.sin(Math.PI * x) * bow + Math.sin(x * 16 - t * 34) * 0.12 * w.s + (rnd(i) - 0.5) * sag * 2.4 * w.s);
        const r = (0.16 + 0.12 * Math.sin(Math.PI * x)) * w.s * (1 + sag * 1.6);
        st.bit("light", "fire", p.x, p.y + sag * sag * 3 * w.s, r, r, c, 1.1 * k, { a: 0.15, seed: i * 1.3, t: t * 5, rot: i, p: [0.1 + sag * 1.6, 1.2] });
        if (i % 2) st.bit("light", "glow", p.x, p.y, r * 1.9, r * 1.9, c, 0.3 * k);
      }
    }
    const b = t - T;
    if (b > 0) {
      strike(st, w, b, c, 1, 1, 0.4);
      motes(st, w.b, b, { n: 14, c, seed: w.seed, wide: 0.9, rise: 1.2, life: 0.8 });
    }
  },
  /** A Sleeper: needles of cold; frost runs out over the tile. */
  sting: (st, w, t, T) => {
    const c = mix(w.c, [0.55, 0.85, 1], 0.45);
    muzzle(st, w, t, c, 0.7);
    for (let i = 0; i < 3; i++) {
      const q = clamp((t - 0.028 * i) / (T - 0.056)) ** 1.5;
      if (q <= 0 || q >= 1) continue;
      const p = w.at(q, (i - 1) * 0.42 * w.s * (1 - q));
      st.bit("light", "streak", p.x - w.ux * 0.4 * w.s, p.y - w.uy * 0.4 * w.s, 0.6 * w.s, 0.1 * w.s, c, 1.5, { rot: w.ang });
      st.bit("over", "body", p.x, p.y, 0.24 * w.s, 0.035 * w.s, [0.75, 0.9, 1], 1, { rot: w.ang, p: [1, 0] });
      for (let j = 1; j < 5; j++) {
        const g = w.at(Math.max(0, q - j * 0.05), (i - 1) * 0.42 * w.s * (1 - q));
        st.bit("over", "smoke", g.x, g.y, 0.14 * w.s, 0.14 * w.s, [0.7, 0.85, 1], 0.28 * (1 - j / 5), { seed: j + i * 5, t, p: [0.3, 0, 1.3] });
      }
    }
    const b = t - T;
    if (b > 0) {
      st.bit("light", "glow", w.b.x, w.b.y, 1.2 * w.s, 1.2 * w.s, c, 1.3 * Math.exp(-b * 11), { p: [1.3] });
      st.bit("light", "crack", w.b.x, w.b.y, w.s, w.s, c, 1.25 * Math.exp(-b * 2.8), { seed: w.seed + 2, p: [out(b / 0.25), 0.045, 0, 0.9] });
      const u = b / 0.6;
      if (u < 1) st.bit("light", "ring", w.b.x, w.b.y, 1.7 * w.s, 1.7 * w.s, c, 1 * (1 - u) ** 1.5, { seed: w.seed, t, p: [0.2 + 0.72 * out(u, 3), 0.05, 0.8, 0.5] });
      shrapnel(st, w.b, b, { n: Math.round(10 * w.n), c: [0.65, 0.85, 1], seed: w.seed, v: 2.6, hot: 0, size: 0.8 });
      sparks(st, w.b, b, { n: Math.round(18 * w.n), c, seed: w.seed, v: 4, life: 0.6 });
      smoke(st, w.b, b, { n: 7, c: [0.6, 0.76, 0.95], seed: w.seed, far: 0.95, big: 0.5, rise: 0.05, life: 1.1, k: 0.4 });
    }
  },
  /** A Gyro: one of its rings, thrown like a blade. */
  disc: (st, w, t, T) => {
    const q = clamp(t / T);
    const side = rnd(w.seed) > 0.5 ? 1 : -1;
    const p = (x: number) => w.at(x, Math.sin(Math.PI * x) * 0.2 * Math.min(w.l, 6 * w.s) * side);
    muzzle(st, w, t, w.c, 0.8);
    if (t < T) {
      for (let j = 7; j >= 0; j--) {
        const x = q - j * 0.035;
        if (x < 0) continue;
        const h = p(x);
        st.bit("light", "gear", h.x, h.y, 0.62 * w.s, 0.62 * w.s * 0.72, w.c, (j ? 0.4 : 1.6) * (1 - j / 8), { up: true, rot: w.ang, p: [0.62, 0.11, 5, t * 14 - j] });
      }
      const h = p(q);
      st.bit("light", "glow", h.x, h.y, 0.5 * w.s, 0.5 * w.s, w.c, 0.95, { p: [1.3] });
      sparks(st, { ...w.b, ...h }, (t * 5) % 0.22, { n: 6, c: w.c, seed: Math.floor(t * 23) + w.seed, v: 3, life: 0.25, from: 0.3 });
    }
    const b = t - T;
    if (b > 0) {
      strike(st, w, b, w.c, 0.8, 0.2, 0.3);
      // It bites, still spinning, and flies to pieces.
      const u = b / 0.35;
      if (u < 1) st.bit("light", "gear", w.b.x, w.b.y, (0.9 + 0.9 * out(u, 2)) * w.s, (0.9 + 0.9 * out(u, 2)) * w.s, w.c, 1.4 * (1 - u), { p: [0.66, 0.08, 5, t * 10] });
      for (let i = 0; i < 5; i++) sparks(st, w.b, b - 0.02 * i, { n: Math.round(8 * w.n), c: w.c, seed: w.seed + i * 7, dir: w.ang + 1.5 * side + i * 1.256, arc: 0.35, v: 7, life: 0.5 });
    }
  },
  /** An Omega unit: space tears between them, and closes on its victim. */
  void: (st, w, t, T) => {
    const c = w.c;
    muzzle(st, w, t, c, 1.3);
    const k = smooth(0, 0.04, t) * (1 - smooth(T + 0.12, T + 0.36, t));
    const reach = smooth(0, T * 0.7, t);
    if (k > 0) {
      for (let i = 0; i < 3; i++) between(st, "bolt", w.a, w.b, (1 - 0.15 * i) * w.s, mix(c, WHITE, 0.12), (i ? 0.75 : 1.35) * k, [reach, 0.85, i ? 0.03 : 0.055, t * 26 + i * 11], w.seed + i * 3);
      between(st, "beam", w.a, w.b, 0.55 * w.s, c, 0.4 * k, [0, reach, 1.5, 1.5], w.seed);
    }
    // First everything near is dragged in, then it lets go.
    if (t < T) gather(st, w.b, t / T, { n: Math.round(26 * w.n), c, from: 2, seed: w.seed, swirl: 2.4 });
    st.bit("light", "whirl", w.b.x, w.b.y, 1.75 * w.s, 1.75 * w.s, c, 1.15 * swell(t / 0.95, 0.3), { a: 0.6, seed: w.seed, rot: t * 2, p: [2, 0.12 * swell(t / 0.6, 0.4), 6, 0.4] });
    const b = t - T;
    if (b > 0) {
      strike(st, w, b, c, 1.1, 0.7, 0.4);
      motes(st, w.b, b, { n: 16, c, seed: w.seed, wide: 1.1, rise: 1, life: 1 });
    }
  },
  /** A Mecha's or a Bot's gun: a burst of three. */
  shell: (st, w, t, T) => {
    const gap = 0.05;
    const go = T - 2 * gap;
    for (let i = 0; i < 3; i++) {
      const t1 = t - gap * i;
      if (t1 <= 0) continue;
      const side = (i % 2 ? 1 : -1) * 0.14 * w.s * (i ? 1 : 0);
      const m = w.at(0, side);
      const f = Math.exp(-t1 * 22);
      if (f > 0.02) {
        st.bit("light", "glow", m.x, m.y, 0.6 * w.s, 0.6 * w.s, w.c, 1.4 * f, { p: [1.6] });
        st.bit("light", "streak", m.x + w.ux * 0.3 * w.s, m.y + w.uy * 0.3 * w.s, 0.45 * w.s, 0.2 * w.s, FIRE, 1.4 * f, { rot: w.ang + Math.PI });
      }
      const q = t1 / go;
      if (q < 1) {
        const p = w.at(q, side);
        st.bit("light", "streak", p.x - w.ux * 0.35 * w.s, p.y - w.uy * 0.35 * w.s, 0.55 * w.s, 0.085 * w.s, mix(w.c, WHITE, 0.35), 1.7, { rot: w.ang });
        st.bit("over", "body", p.x, p.y, 0.13 * w.s, 0.045 * w.s, STEEL, 1, { rot: w.ang, p: [0.8, 1.2] });
      } else {
        const b = t1 - go;
        const at = { ...w.b, x: w.b.x + (rnd(w.seed + i) - 0.5) * 0.6 * w.s, y: w.b.y + (rnd(w.seed + i * 5) - 0.5) * 0.5 * w.s };
        blast(st, w.held ? { ...at, x: at.x - w.ux * 0.9 * w.s, y: at.y - w.uy * 0.9 * w.s } : at, b, { c: FIRE, big: 0.62, seed: w.seed + i * 9, fire: w.held ? 0.2 : 1, sparks: 14, smoke: w.held ? 0 : 0.5 });
      }
    }
  },
};

// -- A Mecha Attacks (4.2) --------------------------------------------------------------------

/** Seconds: it draws back, it rams. */
export const RAM = { back: 0.12, rush: 0.2, home: 0.26 };
export interface AttackOpts {
  from: string;
  to: string;
  actor: Actor & { pic: () => Pic | undefined };
  /** Dropped on its target by hand: it is there already. */
  dropped: boolean;
  /** It becomes a Wreck and stays: it comes back to its own sector. */
  stays: boolean;
  seed: number;
}
/** The Mecha throws itself at the unit, drives burning, and breaks to pieces on it. */
export function attackScene(env: BattleEnv, o: AttackOpts): Step {
  const { st } = env;
  const c = lightOf("Mecha");
  const T = o.dropped ? 0.05 : RAM.back + RAM.rush;
  const s = T + (o.stays ? RAM.home : 0.03);
  const pattern = 1 + (Math.abs(o.seed) % PATTERNS);
  let pic: Pic | undefined;
  return scene(env, s, 1.4, (t, look) => {
    const A = env.at(o.from);
    const B = env.at(o.to);
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const l = Math.hypot(dx, dy) || 1;
    const [ux, uy] = [dx / l, dy / l];
    const ang = Math.atan2(dy, dx);
    // Where it strikes: against the unit's near side.
    const hit = { x: B.x - ux * 0.85 * B.s, y: B.y - uy * 0.85 * B.s };
    pic ??= o.actor.pic();
    const b = t - T;
    if (look && o.stays) o.actor.hide(look);
    if (b < 0) {
      if (!pic) return;
      const u = clamp((t - RAM.back) / RAM.rush);
      const pull = o.dropped ? 0 : -0.28 * Math.sin((Math.PI / 2) * clamp(t / RAM.back)) * (1 - u) * A.s;
      const g = o.dropped ? 1 : u ** 2.2;
      const x = A.x + (hit.x - A.x) * g + ux * pull;
      const y = A.y + (hit.y - A.y) * g + uy * pull;
      const up = 0.4 * smooth(0, RAM.back, t) + (o.dropped ? 0.3 : 0);
      shadow(st, x + up * 0.3 * A.s, y + up * 0.42 * A.s, 0.9 * A.s, 0.5);
      // Its drives burn behind it.
      const k = o.dropped ? 0 : smooth(0.02, RAM.back, t);
      for (let i = 0; i < 12; i++) {
        const d = 0.95 + i * 0.13 * (0.6 + 1.5 * u);
        const r = (0.34 - 0.018 * i) * A.s;
        for (const side of [-0.38, 0.38]) st.bit("light", "fire", x - (ux * d + uy * side) * A.s, y - (uy * d - ux * side) * A.s, r, r, FIRE, 1.1 * k * (1 - i / 12), { a: 0.1, seed: i * 1.7 + side, t: t * 6, rot: ang, p: [0.05 + 0.06 * i, 1.25 - 0.07 * i] });
      }
      st.slab({ x, y, size: A.s, pattern: 0, top: pic, piece: () => ({ d: [0, 0, up], q: turnAbout(-uy, ux, 0, (o.dropped ? 0.2 : -0.3 * clamp(t / RAM.back) * (1 - u) + 0.6 * u)) }), lamp: { p: [-ux * 1.2, -uy * 1.2, up - 0.2], c: mix([0, 0, 0], c, 0.9 * k) } });
      sparks(st, { ...A, x: x - ux * 0.8 * A.s, y: y - uy * 0.8 * A.s }, (t * 4) % 0.25, { n: 8, c: FIRE, seed: Math.floor(t * 17) + o.seed, dir: ang + Math.PI, arc: 0.7, v: 6, life: 0.28 });
      if (t < 0.6) steam(st, A, t, o.seed, 0.5);
      return;
    }
    const at = { ...B, ...hit };
    blast(st, at, b, { c: FIRE, big: 1.5, seed: o.seed, sparks: 40 });
    blast(st, { ...at, x: at.x + uy * 0.4 * B.s, y: at.y - ux * 0.4 * B.s }, b - 0.07, { c: [1, 0.62, 0.2], big: 0.8, seed: o.seed + 5 });
    sparks(st, at, b, { n: 34, c: [1, 0.66, 0.24], seed: o.seed + 9, dir: ang, arc: 1.6, v: 8, life: 0.6 });
    shrapnel(st, at, b, { n: 12, c: [0.74, 0.42, 0.16], seed: o.seed, v: 3.8, life: 1 });
    if (look) shove(env, look, at, b / 0.35, 0.16, 3.2, o.stays ? o.from : undefined);
    if (!pic) return;
    if (o.stays) {
      // Thrown back onto its own sector.
      if (!look) return;
      const q = clamp(b / RAM.home);
      const g = out(q, 2);
      st.slab({ x: hit.x + (A.x - hit.x) * g, y: hit.y + (A.y - hit.y) * g, size: A.s, pattern: 0, top: pic, piece: () => ({ d: [0, 0, 0.5 * Math.sin(Math.PI * q)], q: turnAbout(-uy, ux, 0, 0.5 * (1 - q) * Math.cos(q * 5)), heat: 0.8 * (1 - q) }) });
      return;
    }
    // Its pieces fly on past the unit, turning, and burn out.
    if (b < 1.35)
      st.slab({
        x: hit.x,
        y: hit.y,
        size: A.s,
        pattern,
        top: pic,
        glow: [1, 0.45, 0.12],
        piece: (i, m) => {
          const r1 = rnd(o.seed + i * 3.7);
          const r2 = rnd(o.seed + i * 5.3 + 11);
          const v = 1 - Math.exp(-2.6 * b);
          const go = 0.25 + 0.9 * r1;
          const wide = m[0] * -uy + m[1] * ux;
          const air = Math.min(b, 0.75 + 0.2 * r2);
          return {
            d: [(ux * go - uy * wide * 1.5) * v + m[0] * 0.15 * v, (uy * go + ux * wide * 1.5) * v + m[1] * 0.15 * v, Math.max(-0.15, 0.35 + (2.4 + 1.6 * r2) * b - 4.8 * b * b)],
            q: b > 0 ? twice(turnAbout(-uy, ux, 0, (4 + 5 * r2) * air), turnAbout(0, 0, 1, (r1 - 0.5) * 5 * air)) : FLAT,
            heat: 1.2 * Math.exp(-b * 2.2),
            fade: 1 - smooth(0.7 + 0.3 * r1, 1.05 + 0.3 * r1, b),
          };
        },
      });
  }, o.stays ? {} : { hides: [o.from] });
}
