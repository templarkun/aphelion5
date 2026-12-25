/**
 * What happens round the board: energy on its way between the Reserve, the Modules and the Supply, Heat and
 * the Meltdown, the Flagship struck and overhauled, the Allied Drop, Upgrade points. Most of it lies over
 * the panels, so it goes on by itself on the stage's own clock and the game never waits for it.
 * Looks only.
 */

import type { Step } from "../anim.js";
import { speedFactor } from "../motion.js";
import { type BattleEnv, FLAT, type Spot, WHITE, between, blast, clamp, gather, lightOf, mix, motes, out, quake, rnd, shadow, shove, smoke, smooth, sparks, swell, thud, turnAbout } from "./fx.js";
import { type Actor, scene } from "./scene.js";
import type { Battle, Pic, Rgb } from "./stage.js";
import { steam } from "./units.js";

export type Pt = { x: number; y: number };

export const ENERGY: Record<string, Rgb> = { Yellow: [1, 0.84, 0.2], Red: [1, 0.17, 0.2], Blue: [0.26, 0.6, 1] };
export const GOLDEN: Rgb = [1, 0.7, 0.28];
const EMBER: Rgb = [1, 0.4, 0.08];
const GOLD: Rgb = [1, 0.66, 0.24];
const WELD: Rgb = [0.35, 1, 0.62];

const glide = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const spot = (p: Pt, s: number): Spot => ({ x: p.x, y: p.y, s, f: 1 });

/** Goes on by itself for `s` seconds of real time at any speed setting. */
function real(st: Battle, s: number, draw: (t: number) => void, wait = 0): void {
  const speed = speedFactor() || 1;
  st.loose((s + wait) * speed, (t) => {
    const u = t / speed - wait;
    if (u >= 0) draw(u);
  }, 0, true);
}

// -- Energy ------------------------------------------------------------------------------------------

export interface CometOpts {
  from: Pt;
  to: Pt;
  c: Rgb;
  /** Seconds on its way, and before it leaves. */
  s: number;
  wait?: number;
  /** How far its way bows up (px). */
  lift: number;
  seed: number;
  /** Its size in px. */
  size?: number;
  /** It is drawn together out of nothing first; it goes out into nothing at the end. */
  born?: boolean;
  gone?: boolean;
}
/** Where a flight is, `q` 0..1 of its time (the same way as the first version's chip). */
export function wayOf(o: Pick<CometOpts, "from" | "to" | "lift">, q: number): Pt {
  const e = glide(clamp(q));
  return { x: o.from.x + (o.to.x - o.from.x) * e, y: o.from.y + (o.to.y - o.from.y) * e - Math.sin(Math.PI * e) * o.lift };
}
/** One energy: a hot drop of light with two strands of sparks wound behind it, that sinks into its place. */
export function comet(st: Battle, o: CometOpts): void {
  const size = o.size ?? 32;
  real(
    st,
    o.s + 0.65,
    (t) => {
      const q = t / o.s;
      if (q < 1) {
        const k = (o.born ? smooth(0, 0.3, q) : smooth(0, 0.08, q)) * (o.gone ? 1 - smooth(0.55, 1, q) : 1);
        const p = wayOf(o, q);
        if (o.born && q < 0.4) gather(st, spot(p, size), q / 0.4, { n: 12, c: o.c, from: 1.7, seed: o.seed });
        const n = 20;
        for (let j = n; j >= 1; j--) {
          const a = wayOf(o, q - j * 0.016);
          const b = wayOf(o, q - (j - 1) * 0.016);
          const l = Math.hypot(b.x - a.x, b.y - a.y);
          if (l < 0.3) continue;
          const f = 1 - j / (n + 1);
          st.bit("light", "glow", a.x, a.y, size * (0.22 + 0.3 * f), size * (0.22 + 0.3 * f), o.c, 0.6 * k * f * f);
          for (const side of [0, Math.PI]) {
            const w = Math.sin(j * 0.75 + t * 16 + side) * size * 0.3 * (1.15 - f);
            const x = a.x - ((b.y - a.y) / l) * w;
            const y = a.y + ((b.x - a.x) / l) * w;
            st.bit("light", "streak", x, y, size * 0.17, size * 0.055, mix(o.c, WHITE, 0.35 * f), 1.8 * k * f, { rot: Math.atan2(b.y - a.y, b.x - a.x) });
          }
        }
        // The drop: its own light round a white-hot middle, never quite still.
        const beat = 0.9 + 0.12 * Math.sin(t * 34 + o.seed);
        st.bit("light", "glow", p.x, p.y, size * 1.05 * beat, size * 1.05 * beat, o.c, 1.7 * k, { p: [1.6] });
        st.bit("light", "fire", p.x, p.y, size * 0.5, size * 0.5, o.c, 0.8 * k, { seed: o.seed, t: t * 3, rot: t * 5, p: [0.25, 1] });
        // It sheds a few sparks on its way.
        for (let i = 1; i < 7; i++) sparks(st, spot(wayOf(o, i / 7), size), t - (i / 7) * o.s, { n: 3, c: o.c, seed: o.seed + i * 9, v: 1.7, life: 0.35, fall: 3, k: 0.8 });
      }
      const b = t - o.s;
      if (b >= 0 && !o.gone) arrive(st, spot(o.to, size), b, o.c, o.seed);
    },
    o.wait ?? 0,
  );
}
/** It is taken in: a small ring closes, its light runs over the place. */
function arrive(st: Battle, p: Spot, t: number, c: Rgb, seed: number): void {
  const u = t / 0.5;
  if (u >= 1) return;
  st.bit("light", "glow", p.x, p.y, 1.5 * p.s, 1.5 * p.s, c, 1.1 * Math.exp(-t * 11), { p: [1.4] });
  st.bit("light", "ring", p.x, p.y, 1.9 * p.s, 1.9 * p.s, c, 0.8 * (1 - u) ** 1.5, { up: true, seed, t, p: [0.15 + 0.7 * out(u), 0.07, 0.7, 0.3] });
  sparks(st, p, t, { n: 11, c, seed, v: 4.6, life: 0.45, fall: 2.4 });
}

// -- Heat ------------------------------------------------------------------------------------------------

/** Heat paid pours out of the counter and goes cold; Heat gained comes up out of the Field into it. */
export function heatFlow(st: Battle, at: Pt, amount: number, gain: boolean, seed: number): void {
  const n = Math.min(4, Math.max(1, amount));
  if (gain) {
    for (let i = 0; i < n; i++) {
      const w = (rnd(seed + i * 3) - 0.5) * 190;
      comet(st, { from: { x: at.x + w, y: at.y + 170 + 50 * rnd(seed + i) }, to: at, c: EMBER, s: 0.55, wait: 0.08 * i, lift: 10, seed: seed + i * 7, size: 30, born: true });
    }
    real(st, 0.9, (t) => {
      st.bit("light", "glow", at.x, at.y, 74, 34, EMBER, 1.1 * swell(t / 0.9, 0.2), { p: [0.8] });
      motes(st, spot(at, 36), t, { n: 14, c: GOLD, seed, wide: 1.4, rise: 1.1, life: 0.7 });
    }, 0.5);
    return;
  }
  const p = spot(at, 34);
  real(st, 1.25, (t) => {
    st.bit("light", "glow", p.x, p.y, 84, 36, EMBER, 1.3 * Math.exp(-t * 6), { p: [1] });
    for (let i = 0; i < 12; i++) {
      // Tongues of it fall and burn out.
      const u = t - 0.025 * i;
      const life = 0.55 + 0.35 * rnd(seed + i);
      if (u <= 0 || u >= life) continue;
      const q = u / life;
      const x = p.x + (rnd(seed + i * 5) - 0.5) * 70 * (0.5 + q);
      st.bit("light", "fire", x, p.y + (18 + 92 * out(q, 2) * (0.5 + 0.6 * rnd(i + seed * 2))), 32 * (0.6 + 0.6 * q), 44 * (0.6 + 0.6 * q), EMBER, 1.1, { a: 0.4 * (1 - q), seed: seed + i, t: t * 3, p: [smooth(0.1, 1, q), 1.2 * (1 - 0.6 * q)] });
    }
    sparks(st, p, t, { n: 12 + 6 * n, c: EMBER, seed, v: 5.4, dir: Math.PI / 2, arc: 1.7, fall: 3, life: 0.75, over: 0.12 });
    smoke(st, { ...p, y: p.y + 74 }, t - 0.25, { n: 5, seed: seed + 3, far: 1, big: 1, rise: -0.3, life: 0.9, k: 0.3, lit: 0.3, c: [0.3, 0.26, 0.25] });
  });
}

/**
 * The Meltdown (H7) is announced: three slow beats of red light go out from the Flagship's heart through
 * every sector, the edges of the Field burn, and the Bots begin to crack.
 */
export function meltdown(env: BattleEnv, o: { rect: () => { left: number; top: number; width: number; height: number } | undefined; bots: string[]; seed: number; s: number; words?: () => { left: number; top: number; right: number; bottom: number } | undefined }): void {
  const { st } = env;
  st.loose(o.s, (t) => {
    const r = o.rect();
    if (!r) return;
    const all = smooth(0, 0.3, t) * (1 - smooth(o.s - 0.45, o.s, t));
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const w = o.words?.();
    for (const k of env.keys()) {
      const p = env.at(k);
      const under = w && p.x > w.left - 0.4 * p.s && p.x < w.right + 0.4 * p.s && p.y > w.top - 0.4 * p.s && p.y < w.bottom + 0.4 * p.s;
      if (under) continue;
      const d = Math.hypot(p.x - cx, p.y - cy) / Math.max(r.width, r.height);
      const b = (t - 0.35 * d) / 0.8;
      const beat = b < 0 ? 0 : Math.exp(-(b % 1) * 4.2);
      if (beat > 0.03) st.bit("light", "hex", p.x, p.y, 1.35 * p.s, 1.35 * p.s, [1, 0.16, 0.05], 1, { p: [2.3 * beat * all, 0.55 * beat * all, 9, 0.9 / 1.35] });
    }
    // The words over the board stay clear.
    o.bots.forEach((k, i) => {
      const p = env.at(k);
      if (w && p.x > w.left - p.s && p.x < w.right + p.s && p.y > w.top - p.s && p.y < w.bottom + p.s) return;
      st.bit("light", "crack", p.x, p.y, p.s, p.s, EMBER, (0.55 + 0.25 * Math.sin(t * 9 + i)) * all, { seed: o.seed + i, p: [0.15 + (0.7 * t) / o.s, 0.045, 0, 0.9] });
      if (t % 0.5 < 0.4) motes(st, p, t % 0.5, { n: 4, c: EMBER, seed: o.seed + i * 5 + Math.floor(t * 2), wide: 0.6, rise: 0.8, life: 0.5, over: 0.1, k: all });
    });
    // Fire stands along the Field's foot and climbs its sides; the middle stays clear for the words.
    const n = Math.ceil(r.width / 30);
    for (let i = 0; i <= n; i++) {
      const wall = (Math.abs(i / n - 0.5) * 2) ** 3;
      const h = 46 + 30 * rnd(o.seed + i) + 70 * wall;
      const u = (t * (0.7 + 0.4 * rnd(i)) + rnd(i * 3)) % 1;
      const lap = Math.floor(t * (0.7 + 0.4 * rnd(i)) + rnd(i * 3));
      st.bit("light", "fire", r.left + ((i + 0.6 * (rnd(i * 5 + lap) - 0.5)) / n) * r.width, r.top + r.height - h * (0.1 + 0.75 * u), 58, h, EMBER, 0.7 * all * Math.sin(Math.PI * u), { seed: o.seed + i * 1.7 + lap, t: t * 2.4, p: [0.05 + 0.7 * u, 1] });
    }
    st.bit("light", "glow", cx, r.top + r.height, r.width * 0.62, 90, EMBER, 0.55 * all);
    for (let i = 0; i < 46; i++) {
      const life = 1.1 + rnd(i) * 0.9;
      const u = (t / life + rnd(i * 7)) % 1;
      const side = rnd(i * 11);
      const x = r.left + (side < 0.5 ? side * 0.4 : 1 - (1 - side) * 0.4) * r.width + Math.sin(t * 3 + i) * 9;
      st.bit("light", "glow", x, r.top + r.height * (1 - 0.75 * u), 5, 5, i % 3 ? EMBER : GOLD, 1.3 * all * Math.sin(Math.PI * u), { p: [1] });
    }
  });
}

// -- The Flagship ------------------------------------------------------------------------------------------

/** Struck: after the shot itself, two or three smaller blasts run along her side and a short circuit between them. */
export function struck(st: Battle, r: { left: number; top: number; width: number; height: number }, seed: number, amount: number): void {
  const s = Math.max(30, Math.min(66, Math.min(r.width, r.height) * 0.32));
  const n = Math.min(4, 1 + amount);
  const ps = Array.from({ length: n }, (_, i) => spot({ x: r.left + r.width * (0.18 + 0.64 * ((i + 0.3 + 0.5 * rnd(seed + i)) / n)), y: r.top + r.height * (0.25 + 0.5 * rnd(seed + i * 3)) }, s));
  real(st, 1.8, (t) => {
    ps.forEach((p, i) => {
      blast(st, p, t - 0.07 - 0.11 * i, { c: [1, 0.36, 0.1], big: 0.75, seed: seed + i * 13, sparks: 18, smoke: 0.5 });
      smoke(st, p, t - 0.2 - 0.11 * i, { n: 5, seed: seed + i * 5, far: 0.5, big: 0.8, rise: 1.3, life: 1.4, k: 0.42, lit: 0.4, c: [0.2, 0.2, 0.23] });
      const q = ps[(i + 1) % n]!;
      const u = t - 0.15 - 0.09 * i;
      if (n > 1 && u > 0 && u < 0.4) between(st, "bolt", p, q, 24, [1, 0.45, 0.35], 1.1 * (1 - u / 0.4), [1, 0.9, 0.05, u * 26 + i], seed + i);
    });
  });
}

/** Overhaul (8.8): a line of light reads her from end to end; at each Bay sparks fly and the plates close. */
export function overhaul(st: Battle, r: { left: number; top: number; width: number; height: number }, bays: Pt[], seed: number): void {
  const S = 0.85;
  if (!bays.length) bays = [0.25, 0.5, 0.75].map((f) => ({ x: r.left + r.width / 2, y: r.top + r.height * f }));
  real(st, 1.9, (t) => {
    const q = glide(clamp(t / S));
    const y = r.top + r.height * q;
    const k = smooth(0, 0.1, t) * (1 - smooth(S, S + 0.2, t));
    const cx = r.left + r.width / 2;
    if (k > 0.01) {
      st.bit("light", "beam", cx, y, r.width / 2, 20, WELD, 1.2 * k, { seed, p: [0, 1, 0.6, 1.6] });
      st.bit("light", "glow", cx, y - 22, r.width * 0.6, 64, WELD, 0.5 * k);
      for (let i = 0; i < 26; i++) {
        const u = (t * 1.9 + rnd(seed + i)) % 1;
        st.bit("light", "glow", r.left + r.width * rnd(seed + i * 3), y - 70 * u, 5, 5, i % 4 ? WELD : WHITE, 1.4 * k * (1 - u), { p: [1] });
      }
    }
    for (const [i, b] of bays.entries()) {
      const at = S * clamp((b.y - r.top) / Math.max(1, r.height), 0.05, 0.95);
      const u = t - at;
      if (u < 0) continue;
      const p = spot(b, 34);
      for (let j = 0; j < 3; j++) {
        const o = spot({ x: b.x + (rnd(seed + i * 4 + j) - 0.5) * 62, y: b.y + (rnd(seed + i * 9 + j) - 0.5) * 22 }, 30);
        const w = u - 0.1 * j;
        if (w > 0) st.bit("light", "glow", o.x, o.y, 17, 17, [0.75, 0.95, 1], 1.7 * Math.exp(-w * 9), { p: [1.6] });
        sparks(st, o, w, { n: 13, c: GOLD, seed: seed + i * 17 + j, v: 5, dir: -Math.PI / 2, arc: 2.2, fall: 9, life: 0.6, over: 0.12 });
      }
      st.bit("light", "ring", b.x, b.y, 70, 70, WELD, 0.8 * Math.exp(-u * 4), { up: true, seed: i, t: u, p: [0.15 + 0.7 * out(u / 0.6), 0.05, 0.5, 0.4] });
      motes(st, p, u, { n: 9, c: WELD, seed: seed + i, wide: 1.2, rise: 1, life: 0.9 });
    }
  });
}

// -- The Allied Drop ---------------------------------------------------------------------------------------

export const FALL = 0.5;
/** The Ally's Mecha comes down on its Dark sector: a plate falling out of the sky with braking jets, and its weight. */
export function dropScene(env: BattleEnv, o: { sector: string; type: string; actor: Actor & { pic: () => Pic | undefined }; seed: number; onLand?: () => void }): Step {
  const { st } = env;
  const c = lightOf(o.type);
  let down = false;
  return scene(
    env,
    0.86,
    1.5,
    (t, look) => {
      const p = env.at(o.sector);
      if (t < FALL) {
        const q = t / FALL;
        const up = 4.6 * (1 - q * q);
        const pic = o.actor.pic();
        if (look) o.actor.hide(look);
        const old = env.was(o.sector);
        if (old) st.slab({ x: p.x, y: p.y, size: p.s, pattern: 0, top: old, piece: () => ({ d: [0, 0, -0.24], q: FLAT }) });
        // Its shadow closes under it, the ground lights up before it.
        shadow(st, p.x, p.y, p.s * (1.7 - 0.8 * q), 0.6 * q);
        st.bit("under", "glow", p.x, p.y, 1.5 * p.s, 1.5 * p.s, c, 0.9 * q * q);
        st.bit("light", "gear", p.x, p.y, 1.9 * p.s, 1.9 * p.s, c, 0.75 * smooth(0, 0.25, q), { p: [0.9 - 0.42 * q, 0.035, 6, t * 2] });
        const y = p.y - up * 0.72 * p.s;
        // A trail of torn air up to where it came from.
        for (let i = 0; i < 12; i++) {
          const h = i / 12;
          st.bit("light", "fire", p.x + (rnd(o.seed + i) - 0.5) * 0.9 * p.s, y - (0.5 + 2.6 * h) * p.s, 0.42 * p.s * (1 - 0.5 * h), 0.75 * p.s, c, 0.75 * (1 - h) * smooth(0, 0.2, q), { seed: o.seed + i, t: t * 6, p: [0.25 + 0.5 * h, 1] });
        }
        if (pic) st.slab({ x: p.x, y, size: p.s * (1 + 0.32 * up * 0.6), pattern: 0, top: pic, side: mix([0.16, 0.18, 0.23], c, 0.12), piece: () => ({ d: [0, 0, 0.3], q: turnAbout(1, 0.3, 0, 0.16 * Math.sin(q * 9) * (1 - q)) }), lamp: { p: [0, 0.6, -0.5], c: mix([0, 0, 0], c, 0.9) } });
        // Braking jets light the ground under it in the last moment.
        const j = smooth(0.35, 0.6, q);
        for (let i = 0; i < 6; i++) {
          const a = Math.PI / 6 + (i * Math.PI) / 3;
          const f = 0.8 + 0.3 * Math.sin(t * 70 + i * 2);
          st.bit("under", "glow", p.x + Math.cos(a) * 0.95 * p.s, y + (Math.sin(a) * 0.9 * p.f + 0.25) * p.s, 0.42 * p.s, 0.6 * p.s, mix(c, WHITE, 0.35), 1.3 * j * f, { p: [0.7] });
        }
        return;
      }
      if (!down) {
        down = true;
        o.onLand?.();
      }
      const b = t - FALL;
      if (look) {
        // It gives a little and springs back; the plates round it jump.
        const sp = Math.exp(-b * 13) * Math.cos(b * 34);
        o.actor.move(look, 0, 0.05 * sp * p.s, 1 - 0.07 * sp);
        shove(env, look, p, clamp(b / 0.36), 0.34, 4, o.sector);
        quake(env, look, t, 0.028 * Math.exp(-b * 13));
      }
      thud(st, p, b, 1.8, o.seed);
      thud(st, p, b - 0.03, 1.2, o.seed + 40);
      steam(st, p, b - 0.1, o.seed, 0.8);
      st.bit("light", "glow", p.x, p.y, 2.2 * p.s, 2.2 * p.s * p.f, mix(c, WHITE, 0.3), 0.85 * Math.exp(-b * 14));
      const u = b / 0.6;
      if (u < 1) st.bit("under", "ring", p.x, p.y, 2.7 * p.s, 2.7 * p.s, [0.6, 0.42, 0.24], 0.5 * (1 - u) ** 1.8, { seed: o.seed, t: b, p: [0.3 + 0.62 * out(u), 0.09, 0.95, 0.5] });
      st.bit("light", "hex", p.x, p.y, 1.35 * p.s, 1.35 * p.s, c, 1, { p: [1.6 * Math.exp(-b * 4), 0, 9, 0.9 / 1.35] });
      sparks(st, p, b, { n: 24, c, seed: o.seed + 7, from: 0.85, v: 4.4, life: 0.6 });
      motes(st, p, b, { n: 14, c: [0.8, 0.72, 0.6], seed: o.seed + 9, wide: 1.5, rise: 0.4, life: 1.2, size: 0.6, k: 0.6 });
    },
    { hides: o.actor.here ? [o.sector] : [] },
  );
}

// -- The Upgrade sheet -------------------------------------------------------------------------------------

export function ofHex(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  // Purer than the page's colour: it is light.
  const v: [number, number, number] = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const low = Math.min(...v) * 0.75;
  return [v[0] - low, v[1] - low, v[2] - low];
}
/** A point sinks into its slot. */
export function upSlot(st: Battle, at: Pt, colour: string, seed: number): void {
  const c = ofHex(colour);
  const p = spot(at, 30);
  real(st, 0.8, (t) => {
    arrive(st, p, t, c, seed);
    motes(st, p, t, { n: 10, c, seed, wide: 0.7, rise: 1.3, life: 0.7 });
  });
}
/** An upgrade is complete: it draws everything in, a held breath, and comes online. */
export function upOnline(st: Battle, r: { left: number; top: number; width: number; height: number }, colour: string, seed: number): void {
  const c = ofHex(colour);
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const s = clamp(Math.min(r.width, r.height) * 0.5, 44, 84);
  const p = spot({ x: cx, y: cy }, s);
  const IN = 0.34;
  real(st, 2.3, (t) => {
    if (t < IN) {
      gather(st, p, t / IN, { n: 54, c, from: 3.6, seed, swirl: 1.5 });
      st.bit("light", "glow", cx, cy, s * 1.2, s * 1.2, c, 0.8 * (t / IN), { p: [0.8] });
      return;
    }
    const b = t - IN;
    const f = Math.exp(-b * 9);
    st.bit("light", "glow", cx, cy, 3.2 * s, 3.2 * s, mix(c, WHITE, 0.2), 1.35 * f, { p: [1.1] });
    st.bit("light", "glow", cx, cy, 6.5 * s, 0.16 * s, mix(c, WHITE, 0.45), 1.5 * f, { p: [0.6] });
    st.bit("light", "rays", cx, cy, 4.2 * s, 4.2 * s, c, 0.8 * swell(b / 1.4, 0.12), { seed, t: b * 7, rot: b * 0.25, p: [9, 0.12] });
    for (const [i, d] of [0, 0.12].entries()) {
      const u = (b - d) / (0.75 + 0.25 * i);
      if (u > 0 && u < 1) st.bit("light", "ring", cx, cy, (6 - i * 2) * s, (6 - i * 2) * s, i ? c : mix(c, WHITE, 0.35), 1.1 * (1 - u) ** 1.7, { up: true, seed: seed + i, t: b, p: [0.04 + 0.92 * out(u, 2.4), 0.035, 0.8, 0.3] });
    }
    // Light runs round the card's edge and lifts off it.
    const len = 2 * (r.width + r.height);
    for (let i = 0; i < 46; i++) {
      const u = b - 0.5 * rnd(seed + i);
      const life = 0.8 + 0.6 * rnd(seed + i * 2);
      if (u <= 0 || u >= life) continue;
      let d = ((rnd(seed + i * 7) + 0.12 * u) % 1) * len;
      let x = r.left;
      let y = r.top;
      if (d < r.width) x += d;
      else if ((d -= r.width) < r.height) (x += r.width), (y += d);
      else if ((d -= r.height) < r.width) (x += r.width - d), (y += r.height);
      else y += r.height - (d - r.width);
      const q = u / life;
      st.bit("light", "glow", x + Math.sin(u * 5 + i) * 5, y - 46 * q * (0.5 + rnd(i)), 5.5 * (1 - 0.5 * q), 5.5 * (1 - 0.5 * q), i % 4 ? c : WHITE, 1.5 * Math.sin(Math.PI * q), { p: [1] });
    }
    sparks(st, p, b, { n: 60, c, seed, v: 9.5, drag: 2.8, life: 1, fall: 1.2, from: 0.2 });
  });
}
