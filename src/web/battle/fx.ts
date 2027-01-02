/**
 * The pieces every gameplay effect is put together from: sparks, embers, dust, smoke, flying metal,
 * a blast, a wave that pushes the sectors about. Each is worked out from the seconds since it began
 * alone (nothing is remembered between pictures), so it can be skipped, slowed down or left to linger.
 * Lengths in tile sizes (`S` px), speeds in tile sizes a second. Looks only; no game data.
 */

import type { NodeLook } from "../anim.js";
import { ROUND } from "../auras.js";
import { features } from "../features.js";
import type { Battle, Pic, Quat, Rgb } from "./stage.js";

export interface Spot {
  x: number;
  y: number;
  /** The tile's size in px (centre to corner of its sector). */
  s: number;
  /** Height over width of what lies on the board there (1 flat; the tilted board, tilt.ts). */
  f: number;
}

/** What an effect may ask of the Field. */
export interface BattleEnv {
  st: Battle;
  /** A sector on the page now. */
  at(key: string): Spot;
  keys(): string[];
  /** The top of the tile there as the board shows it now, and as it was before this answer. */
  face(key: string): Pic | undefined;
  was(key: string): Pic | undefined;
}

export const rgb = (h: number, k = 1): Rgb => [(((h >> 16) & 255) / 255) * k, (((h >> 8) & 255) / 255) * k, ((h & 255) / 255) * k];
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const WHITE: Rgb = [1, 1, 1];

/** The light of each unit type (its tile's colour, purer). */
export const LIGHT: Record<string, Rgb> = {
  Bot: [0.62, 0.78, 1],
  Sentinel: [1, 0.16, 0.2],
  Flare: [1, 0.6, 0.1],
  Sleeper: [0.22, 0.52, 1],
  Gyro: [0.16, 0.95, 0.42],
  Omega: [0.58, 0.26, 1],
  Mecha: [1, 0.46, 0.1],
};
export const lightOf = (type: string): Rgb => LIGHT[type] ?? LIGHT.Bot!;

export const clamp = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x));
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const out = (t: number, n = 3): number => 1 - (1 - clamp(t)) ** n;
/** Up quickly, down slowly: 0 at 0 and 1, 1 at `peak`. */
export const swell = (t: number, peak = 0.25): number => (t <= 0 || t >= 1 ? 0 : t < peak ? smooth(0, peak, t) : 1 - smooth(peak, 1, t));
export const rnd = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const turnAbout = (x: number, y: number, z: number, a: number): Quat => {
  const l = Math.hypot(x, y, z) || 1;
  const s = Math.sin(a / 2) / l;
  return [x * s, y * s, z * s, Math.cos(a / 2)];
};
export const FLAT: Quat = [0, 0, 0, 1];
export const twice = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];

export interface SparkOpts {
  n: number;
  c: Rgb;
  seed?: number;
  /** Speed in tiles a second, slowed by the air (`drag`), pulled down the screen by `fall`. */
  v?: number;
  drag?: number;
  fall?: number;
  life?: number;
  /** Which way (radians) and how wide; all round when not given. */
  dir?: number;
  arc?: number;
  /** They start this far out. */
  from?: number;
  size?: number;
  /** Born over this many seconds. */
  over?: number;
  k?: number;
}
export function sparks(st: Battle, p: Spot, t: number, o: SparkOpts): void {
  const seed = o.seed ?? 1;
  const drag = o.drag ?? 3.4;
  for (let i = 0; i < o.n; i++) {
    const r1 = rnd(seed + i * 1.7);
    const r2 = rnd(seed + i * 3.1 + 40);
    const r3 = rnd(seed + i * 5.3 + 90);
    const u = t - (o.over ?? 0) * r3;
    const life = (o.life ?? 0.6) * (0.45 + 0.75 * r2);
    if (u <= 0 || u >= life) continue;
    const a = o.dir === undefined ? r1 * Math.PI * 2 : o.dir + (r1 - 0.5) * (o.arc ?? 1);
    const v = (o.v ?? 4) * (0.3 + 0.9 * r3 * r3 + 0.15 * r2);
    const gone = (1 - Math.exp(-drag * u)) / drag;
    const slow = Math.exp(-drag * u);
    const vx = Math.cos(a) * v * slow;
    const vy = Math.sin(a) * v * slow + (o.fall ?? 1.4) * u;
    const x = Math.cos(a) * ((o.from ?? 0.1) + v * gone);
    const y = Math.sin(a) * ((o.from ?? 0.1) + v * gone) + ((o.fall ?? 1.4) * u * u) / 2;
    const q = u / life;
    const w = (o.size ?? 1) * (0.024 + 0.02 * r2) * (1 - 0.55 * q);
    const l = Math.max(w * 1.3, Math.min(0.42, Math.hypot(vx, vy) * 0.05));
    const c = mix(mix(WHITE, o.c, clamp(q * 3)), [o.c[0] * 0.7, o.c[1] * 0.35, o.c[2] * 0.35], q * q);
    st.bit("light", "streak", p.x + x * p.s, p.y + y * p.s, l * p.s, w * p.s, c, (o.k ?? 1) * 1.7 * (1 - q * q), { rot: Math.atan2(vy, vx) });
  }
}

export interface MoteOpts {
  n: number;
  c: Rgb;
  seed?: number;
  /** How wide the ground is that they leave, how far they rise. */
  wide?: number;
  rise?: number;
  life?: number;
  over?: number;
  size?: number;
  k?: number;
}
/** Points of light drifting up and swaying. */
export function motes(st: Battle, p: Spot, t: number, o: MoteOpts): void {
  const seed = o.seed ?? 7;
  for (let i = 0; i < o.n; i++) {
    const r1 = rnd(seed + i * 2.3);
    const r2 = rnd(seed + i * 4.9 + 11);
    const r3 = rnd(seed + i * 7.7 + 23);
    const life = (o.life ?? 1) * (0.55 + 0.6 * r3);
    const u = t - (o.over ?? 0.3) * r2;
    if (u <= 0 || u >= life) continue;
    const q = u / life;
    const a = r1 * Math.PI * 2;
    const d = (o.wide ?? 0.8) * Math.sqrt(r2);
    const x = Math.cos(a) * d + Math.sin(u * (3 + 3 * r3) + i) * 0.07;
    const y = Math.sin(a) * d * p.f - (o.rise ?? 0.9) * out(q, 2) * (0.5 + 0.7 * r1);
    const w = (o.size ?? 1) * (0.035 + 0.045 * r3) * (1 - 0.5 * q);
    st.bit("light", "glow", p.x + x * p.s, p.y + y * p.s, w * p.s * 1.6, w * p.s * 1.6, mix(o.c, WHITE, 0.25 * (1 - q)), (o.k ?? 1) * 1.5 * Math.sin(Math.PI * Math.min(1, q * 1.15)), { p: [0.9] });
  }
}

/** Motes drawn in to the middle, faster as they come near; `u` 0..1 of the whole gathering. */
export function gather(st: Battle, p: Spot, u: number, o: { n: number; c: Rgb; from?: number; seed?: number; swirl?: number; k?: number }): void {
  for (let i = 0; i < o.n; i++) {
    const r1 = rnd((o.seed ?? 3) + i * 2.9);
    const r2 = rnd((o.seed ?? 3) + i * 5.1 + 17);
    const q = u * 1.5 - r2 * 0.5;
    if (q <= 0 || q >= 1) continue;
    const d = (o.from ?? 2.2) * (0.6 + 0.5 * r1) * (1 - q * q) + 0.08;
    const a = r1 * Math.PI * 2 * 3 + (o.swirl ?? 1.2) * q * q;
    const l = 0.05 + 0.2 * q * q;
    st.bit("light", "streak", p.x + Math.cos(a) * d * p.s, p.y + Math.sin(a) * d * p.s, l * p.s, (0.022 + 0.016 * r2) * p.s, mix(o.c, WHITE, q * 0.5), (o.k ?? 1) * 1.4 * smooth(0, 0.25, q), { rot: a + Math.PI + (o.swirl ?? 1.2) * 0.35 });
  }
}

export interface SmokeOpts {
  n: number;
  c?: Rgb;
  seed?: number;
  /** How far they spread, how big they grow, how far they rise. */
  far?: number;
  big?: number;
  rise?: number;
  life?: number;
  k?: number;
  /** Lit from within at first. */
  lit?: number;
}
export function smoke(st: Battle, p: Spot, t: number, o: SmokeOpts): void {
  const seed = o.seed ?? 5;
  for (let i = 0; i < o.n; i++) {
    const r1 = rnd(seed + i * 3.7);
    const r2 = rnd(seed + i * 6.1 + 31);
    const life = (o.life ?? 1.1) * (0.65 + 0.5 * r2);
    const u = t - 0.05 * r1;
    if (u <= 0 || u >= life) continue;
    const q = u / life;
    const a = ((i + r1) / o.n) * Math.PI * 2;
    const d = (o.far ?? 0.7) * out(q, 3) * (0.45 + 0.7 * r2);
    const r = (o.big ?? 0.6) * (0.4 + 0.75 * out(q, 2)) * (0.7 + 0.5 * r1);
    st.bit("over", "smoke", p.x + Math.cos(a) * d * p.s, p.y + (Math.sin(a) * d * 0.9 * p.f - (o.rise ?? 0.35) * q) * p.s, r * p.s, r * p.s, o.c ?? [0.36, 0.36, 0.4], (o.k ?? 0.6) * smooth(0, 0.1, q) * (1 - smooth(0.35, 1, q)), {
      seed: seed + i * 1.3,
      t: u,
      rot: r1 * 6.28 + u * (r2 - 0.5) * 0.9,
      p: [q * 0.85, (o.lit ?? 0) * Math.max(0, 1 - q * 3.2), 1],
    });
  }
}

/** Dust pressed out from under a plate as it comes down. `k`: how hard. */
export function thud(st: Battle, p: Spot, t: number, k = 1, seed = 2): void {
  const life = 0.75;
  if (t < life)
    for (let i = 0; i < 14; i++) {
      const r1 = rnd(seed + i * 2.1);
      const r2 = rnd(seed + i * 4.7 + 9);
      const q = clamp(t / (life * (0.6 + 0.4 * r2)));
      if (q >= 1) continue;
      const a = ((i + 0.7 * r1) / 14) * Math.PI * 2;
      const d = 0.8 + (0.16 + 0.32 * r2) * k * out(q, 4);
      const r = (0.13 + 0.16 * r1) * (0.55 + 0.8 * out(q, 2)) * (0.75 + 0.25 * k);
      st.bit("over", "smoke", p.x + Math.cos(a) * d * p.s, p.y + (Math.sin(a) * d * p.f - q * 0.05) * p.s, r * p.s, r * p.s, [0.6, 0.57, 0.53], 0.42 * k * smooth(0, 0.08, q) * (1 - smooth(0.2, 1, q)), { seed: seed + i, t, rot: r1 * 6, p: [q * 0.9, 0, 1.4] });
    }
}

/**
 * A unit sets down softly (designer 2026-12-27, of the puffs of smoke before it: "very dirty ... I want something
 * pleasant that comes from all sides, and not as far"): pale fine dust pressed out evenly along the whole edge of its
 * sector, a short way only, and the finest grains catching the light in the unit's own colour.
 */
export const DOWN = { life: 0.62, far: 0.17, grains: 60 };
export function touchdown(st: Battle, p: Spot, t: number, c: Rgb, k = 1, seed = 2): void {
  if (t <= 0 || t >= DOWN.life * 1.25) return;
  const q = clamp(t / DOWN.life);
  const reach = DOWN.far * (0.75 + 0.25 * k);
  const H = 1.4;
  st.bit("over", "skirt", p.x, p.y, H * p.s, H * p.s, mix([1, 0.94, 0.84], c, 0.42), 0.8 * k * smooth(0, 0.05, q) * (1 - q) ** 1.9, { seed, t, p: [0.05 + reach * 1.25 * out(q, 3), q, ROUND[features().corners], 0.9 / H] });
  for (let i = 0; i < DOWN.grains; i++) {
    const r1 = rnd(seed + i * 2.3);
    const r2 = rnd(seed + i * 5.7 + 13);
    const r3 = rnd(seed + i * 9.1 + 37);
    const u = t / (DOWN.life * (0.6 + 0.6 * r2));
    if (u >= 1) continue;
    // Evenly round the six edges.
    const a = ((i % 6) * Math.PI) / 3;
    const along = ((Math.floor(i / 6) + r1) / (DOWN.grains / 6) - 0.5) * 0.86;
    const h = 0.785 + reach * (0.35 + 1.0 * r3) * out(u, 3);
    const side = along + (r2 - 0.5) * 0.07 * u;
    const x = Math.cos(a) * h - Math.sin(a) * side;
    const y = Math.sin(a) * h + Math.cos(a) * side;
    const w = (0.02 + 0.022 * r3) * (1 - 0.45 * u);
    st.bit("light", "glow", p.x + x * p.s, p.y + (y * p.f - 0.02 * u) * p.s, w * p.s * 1.5, w * p.s * 1.5, mix(c, WHITE, 0.55 + 0.35 * r1), 0.8 * k * (1 - u) ** 1.3 * smooth(0, 0.08, u), { p: [0.7] });
  }
}

/**
 * A tile has come up (designer 2027-01-02, of the dust and steam before it: "a very nasty dirty dust effect in all
 * corners. Change it to something nice"): its own outline runs out from it twice as thin light in the unit's colour,
 * and fine sparkles leave its edges evenly, rise a little and twinkle out. Light only, nothing dark.
 */
export const UNVEIL = { life: 1.05, grains: 54 };
export function unveil(st: Battle, p: Spot, t: number, c: Rgb, k = 1, seed = 2): void {
  if (t <= 0 || t >= UNVEIL.life * 1.2) return;
  for (let i = 0; i < 2; i++) {
    const u = (t - 0.11 * i) / 0.7;
    if (u <= 0 || u >= 1) continue;
    const r = 1.35 * (1 + (0.3 + 0.12 * k) * out(u, 3)) * p.s;
    st.bit("light", "hex", p.x, p.y, r, r, mix(c, WHITE, 0.3), 1, { p: [(i ? 0.5 : 0.85) * k * (1 - u) ** 2, 0, 9, 0.9 / 1.35] });
  }
  for (let i = 0; i < UNVEIL.grains; i++) {
    const r1 = rnd(seed + i * 2.3);
    const r2 = rnd(seed + i * 5.7 + 13);
    const r3 = rnd(seed + i * 9.1 + 37);
    const u = (t - 0.08 * r1) / (UNVEIL.life * (0.55 + 0.55 * r2));
    if (u <= 0 || u >= 1) continue;
    const a = ((i % 6) * Math.PI) / 3;
    const along = ((Math.floor(i / 6) + r1) / (UNVEIL.grains / 6) - 0.5) * 0.9;
    const h = 0.8 + (0.12 + 0.34 * r3) * k * out(u, 3);
    const x = Math.cos(a) * h - Math.sin(a) * along;
    const y = (Math.sin(a) * h + Math.cos(a) * along) * p.f - 0.3 * u * u * (0.4 + r2);
    const w = (0.035 + 0.04 * r3) * (1 - 0.4 * u);
    const twinkle = 0.7 + 0.3 * Math.sin(t * (14 + 10 * r2) + i * 1.9);
    st.bit("light", "glow", p.x + x * p.s, p.y + y * p.s, w * p.s * 1.5, w * p.s * 1.5, mix(c, WHITE, 0.35 + 0.5 * r1), 1.35 * k * twinkle * smooth(0, 0.1, u) * (1 - u) ** 1.2, { p: [0.9] });
  }
}

/** Torn metal thrown out, tumbling, hot at first, falling back. */
export function shrapnel(st: Battle, p: Spot, t: number, o: { n: number; c: Rgb; seed?: number; v?: number; life?: number; size?: number; hot?: number }): void {
  const seed = o.seed ?? 4;
  for (let i = 0; i < o.n; i++) {
    const r1 = rnd(seed + i * 2.7);
    const r2 = rnd(seed + i * 5.9 + 13);
    const r3 = rnd(seed + i * 8.3 + 29);
    const life = (o.life ?? 0.85) * (0.6 + 0.5 * r2);
    if (t <= 0 || t >= life) continue;
    const q = t / life;
    const a = r1 * Math.PI * 2;
    const v = (o.v ?? 2.6) * (0.35 + 0.9 * r3);
    const d = 0.2 + (v * (1 - Math.exp(-2.4 * t))) / 2.4;
    const h = Math.sin(Math.PI * Math.min(1, q * 1.1)) * 0.5 * (0.4 + r2);
    const spin = t * (6 + 12 * r2) * (r1 > 0.5 ? 1 : -1);
    const r = (o.size ?? 1) * (0.05 + 0.075 * r3) * (1 + 0.5 * h);
    const tilt = Math.abs(Math.cos(spin * 0.8 + i));
    const hot = (o.hot ?? 1) * Math.max(0, 1 - q * 1.9);
    if (hot > 0.05) st.bit("light", "glow", p.x + Math.cos(a) * d * p.s, p.y + (Math.sin(a) * d * p.f - h) * p.s, r * 2.6 * p.s, r * 2.6 * p.s, [1, 0.4, 0.1], 0.35 * hot);
    st.bit("over", "chip", p.x + Math.cos(a) * d * p.s, p.y + (Math.sin(a) * d * p.f - h) * p.s, r * p.s, r * p.s * (0.35 + 0.65 * tilt), o.c, 1 - smooth(0.75, 1, q), { rot: spin, seed: r2, p: [0.25 + 0.75 * tilt, hot] });
  }
}

export interface BlastOpts {
  c: Rgb;
  /** Size in tiles. */
  big?: number;
  seed?: number;
  /** 0: a clean burst of energy, 1: fire and smoke. */
  fire?: number;
  sparks?: number;
  smoke?: number;
  k?: number;
}
/** A blast: a flash, fire that eats itself up, a torn wave, sparks, smoke. About 0.9 s in all. */
export function blast(st: Battle, p: Spot, t: number, o: BlastOpts): void {
  if (t < 0) return;
  const B = o.big ?? 1;
  const k = o.k ?? 1;
  const seed = o.seed ?? 1;
  const fire = o.fire ?? 1;
  const f = Math.exp(-t * 15);
  if (f > 0.01) {
    st.bit("light", "glow", p.x, p.y, 1.5 * B * p.s, 1.5 * B * p.s, mix(o.c, WHITE, 0.35), 1.7 * f * k, { p: [1.3] });
    // A flare of light across the lens, only for a moment.
    st.bit("light", "glow", p.x, p.y, 2.7 * B * p.s, 0.09 * B * p.s, mix(o.c, WHITE, 0.4), 1.5 * f * f * k, { p: [0.6] });
  }
  const life = 0.5;
  if (fire > 0 && t < life)
    for (let i = 0; i < 6; i++) {
      const r1 = rnd(seed + i * 3.3);
      const r2 = rnd(seed + i * 6.7 + 5);
      const q = clamp((t - 0.02 * i * r1) / (life * (0.65 + 0.4 * r2)));
      if (q <= 0 || q >= 1) continue;
      const a = (i / 6) * 6.283 + r1 * 1.5;
      const d = (i === 0 ? 0 : 0.42) * B * out(q, 3) * (0.5 + 0.7 * r2);
      const r = (i === 0 ? 0.62 : 0.42) * B * (0.45 + 0.7 * out(q, 3));
      st.bit("light", "fire", p.x + Math.cos(a) * d * p.s, p.y + (Math.sin(a) * d - 0.12 * q) * p.s, r * p.s, r * p.s, o.c, k * fire, { a: 0.55 * (1 - q), seed: seed + i * 2.1, t: t * 3, rot: r1 * 6, p: [smooth(0.05, 1, q), 1.25 * (1 - 0.72 * q)] });
    }
  const w = t / 0.42;
  if (w < 1) st.bit("light", "ring", p.x, p.y, 1.75 * B * p.s, 1.75 * B * p.s, mix(o.c, WHITE, 0.25), 1.15 * (1 - w) ** 1.6 * k, { seed, t, p: [out(w, 3), 0.035 + 0.06 * (1 - w), 0.85, 0.7 * (1 - w)] });
  sparks(st, p, t, { n: Math.round((o.sparks ?? 16) * B), c: o.c, seed: seed + 3, v: 5.2 * B, life: 0.62, k });
  if (o.smoke ?? fire) smoke(st, p, t - 0.05, { n: Math.round(6 * Math.min(1.6, B)), seed: seed + 9, far: 0.55 * B, big: 0.6 * B, life: 1.15, k: 0.62 * (o.smoke ?? fire) * k, lit: 0.8 * fire, c: [0.27, 0.27, 0.3] });
}

/** A wave going out from a place pushes every sector it passes (while a step plays). `u` 0..1. */
export function shove(env: BattleEnv, look: (k: string) => NodeLook, from: Spot, u: number, amp: number, reach = 4, skip?: string): void {
  if (u <= 0 || u >= 1) return;
  const front = out(u, 2) * reach;
  for (const k of env.keys()) {
    if (k === skip) continue;
    const c = env.at(k);
    const dx = (c.x - from.x) / from.s;
    const dy = (c.y - from.y) / from.s;
    const d = Math.hypot(dx, dy);
    if (d < 0.2 || d > reach + 1) continue;
    const x = (front - d) / 0.9;
    if (x < 0) continue;
    const f = Math.sin(x * 4.2) * Math.exp(-x * 1.9) * (1 - d / (reach + 1)) * (1 - u) * amp * from.s;
    const l = look(k);
    l.dx += (dx / d) * f;
    l.dy += (dy / d) * f;
  }
}
/** The whole Field trembles. */
export function quake(env: BattleEnv, look: (k: string) => NodeLook, t: number, amp: number): void {
  if (amp < 0.0005) return;
  let i = 0;
  for (const k of env.keys()) {
    const l = look(k);
    const s = env.at(k).s;
    l.dx += Math.sin(t * 71 + i * 0.7) * amp * s;
    l.dy += Math.cos(t * 63 + i * 1.1) * amp * s * 0.75;
    i++;
  }
}
/** A dark soft shadow on the board under something lifted. */
export function shadow(st: Battle, x: number, y: number, r: number, k: number): void {
  st.bit("under", "glow", x, y, r * 1.5, r * 1.4, [0, 0, 0], 1, { a: k });
}

/** A beam or lightning between two places. `wide`: its half height in px. */
export function between(st: Battle, kind: "beam" | "bolt", a: { x: number; y: number }, b: { x: number; y: number }, wide: number, c: Rgb, k: number, p: readonly number[], seed = 0): void {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  if (l < 2) return;
  st.bit("light", kind, (a.x + b.x) / 2, (a.y + b.y) / 2, l / 2, wide, c, k, { rot: Math.atan2(b.y - a.y, b.x - a.x), seed, p });
}
