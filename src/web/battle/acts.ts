/**
 * What happens to a unit on the board (designer 2026-12-25: "unit interaction"): it moves, walks,
 * teleports, trades places, turns; it is Boosted, shielded, repaired; Barriers and Fuse tokens come and
 * go; a tile is uncovered; a unit is hit, destroyed, left as a Wreck. A tile that moves or breaks is
 * the game's own tile as a solid plate (stage.ts `slab`). Looks only.
 */

import type { TokenChange } from "../../engine/events.js";
import type { Step } from "../anim.js";
import { type BattleEnv, FLAT, type Spot, WHITE, between, blast, clamp, gather, lightOf, mix, motes, out, rnd, shadow, shove, shrapnel, smoke, smooth, sparks, swell, thud, touchdown, turnAbout, twice } from "./fx.js";
import { type Actor, type Tag, scene, tag } from "./scene.js";
import { PATTERNS, type Battle, type Pic, type Quat, type Rgb } from "./stage.js";
import { steam } from "./units.js";

const TAU = Math.PI * 2;
/** Slow, quick, slow. */
const glide = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const blend = (a: Spot, b: Spot, q: number): Spot => ({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, s: a.s + (b.s - a.s) * q, f: a.f + (b.f - a.f) * q });

export type Moving = Actor & { pic: () => Pic | undefined };

/** Metal shows at the sides of a unit's plate, a little of its own colour in it. */
const sideOf = (type: string): Rgb => mix([0.16, 0.18, 0.23], lightOf(type), 0.12);

/** What lay on a sector before a unit came to rest on it, while the unit is still in the air. */
function ground(env: BattleEnv, k: string): void {
  const pic = env.was(k);
  const p = env.at(k);
  if (pic) env.st.slab({ x: p.x, y: p.y, size: p.s, pattern: 0, top: pic, piece: () => ({ d: [0, 0, -0.24], q: FLAT }) });
}

/** Light and pressed-down air under something that hovers. */
function hover(st: Battle, p: Spot, up: number, c: Rgb, k: number, seed: number, t: number): void {
  st.bit("under", "glow", p.x, p.y + 0.12 * p.s, 1.35 * p.s, 1.35 * p.s, c, 0.75 * k);
  shadow(st, p.x + up * 0.3 * p.s, p.y + up * 0.42 * p.s, p.s * (0.82 + 0.15 * up), 0.55 * clamp(up * 3));
  // Six small jets hold it up.
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    const f = 0.75 + 0.35 * Math.sin(t * 60 + i * 2.1 + seed);
    st.bit("under", "glow", p.x + Math.cos(a) * 0.86 * p.s, p.y + (Math.sin(a) * 0.86 * p.f + 0.1) * p.s, 0.3 * p.s, 0.3 * p.s, mix(c, WHITE, 0.4), 1.1 * k * f);
  }
}

// -- Moves ---------------------------------------------------------------------------

export interface MoveOpts {
  /** The sectors in order, from where it stood to where it stops. */
  path: string[];
  type: string;
  actor: Moving;
  seed: number;
  /** Seconds in the air for each sector's width. */
  leg?: number;
  onLand?: () => void;
}
/** Seconds a step of one sector takes. */
export const LEG = 0.34;

/** A unit lifts off its sector, leans into its way, and comes down on the next one. */
export function moveScene(env: BattleEnv, o: MoveOpts): Step {
  const { st } = env;
  const c = lightOf(o.type);
  const legs = o.path.length - 1;
  const last = o.path[legs]!;
  const wide = (i: number) => {
    const a = env.at(o.path[i]!);
    const b = env.at(o.path[i + 1]!);
    return Math.max(1, Math.round(Math.hypot(b.x - a.x, (b.y - a.y) / a.f) / (1.732 * a.s)));
  };
  const times = Array.from({ length: legs }, (_, i) => (o.leg ?? LEG) * (0.55 + 0.45 * wide(i)) * (legs > 1 ? 0.9 : 1));
  const s = times.reduce((a, b) => a + b, 0);
  let landed = false;
  const land = () => {
    if (!landed) o.onLand?.();
    landed = true;
  };
  const step = scene(
    env,
    s,
    0.85,
    (t, look) => {
      const to = env.at(last);
      const from = env.at(o.path[0]!);
      // It leaves dust where it stood.
      touchdown(st, from, t, c, 0.55, o.seed);
      if (look) {
        let i = 0;
        let u = t;
        while (i < legs - 1 && u > times[i]!) u -= times[i++]!;
        const q = clamp(u / times[i]!);
        const a = env.at(o.path[i]!);
        const b = env.at(o.path[i + 1]!);
        const p = blend(a, b, glide(q));
        // In the air all the way; over the sectors of a walk it only dips.
        const up = legs === 1 ? Math.sin(Math.PI * q) ** 0.7 * 0.34 : 0.34 * (i === 0 && q < 0.5 ? smooth(0, 0.5, q) : i === legs - 1 && q > 0.5 ? smooth(0, 0.5, 1 - q) : 0.72 + 0.28 * Math.cos(TAU * q));
        const lean = Math.sin(TAU * q) * 0.24;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const l = Math.hypot(dx, dy) || 1;
        const pic = o.actor.pic();
        o.actor.hide(look);
        ground(env, last);
        hover(st, p, up, c, clamp(up * 3.4), o.seed, t);
        // A wake of light on the ground behind it.
        const v = Math.sin(Math.PI * q);
        for (let j = 1; j <= 9; j++) {
          const w = blend(a, b, glide(clamp(q - j * 0.035)));
          st.bit("under", "glow", w.x, w.y, 0.75 * p.s, 0.75 * p.s, c, 0.36 * v * (1 - j / 10));
        }
        sparks(st, { ...p, x: p.x - (dx / l) * 0.6 * p.s, y: p.y - (dy / l) * 0.6 * p.s }, (t * 3.1) % 0.32, { n: 5, c, seed: o.seed + Math.floor(t * 9.7) * 11, dir: Math.atan2(-dy, -dx), arc: 1, v: 2.4 * v, life: 0.3, size: 0.8, k: v });
        // A tilt towards where it goes, back as it brakes.
        if (pic) st.slab({ x: p.x, y: p.y, size: p.s, pattern: 0, top: pic, side: sideOf(o.type), piece: () => ({ d: [0, 0, up], q: turnAbout(dy / l, -dx / l, 0, -lean) }), lamp: { p: [0, 0.4, up - 0.5], c: mix([0, 0, 0], c, 0.4) } });
        return;
      }
      land();
      const b = t - s;
      touchdown(st, to, b, c, o.type === "Mecha" ? 1 : 0.75, o.seed + 5);
    },
    { hides: o.actor.here ? [last] : [] },
  );
  const end = step.end;
  return { ...step, end: () => (end(), land()) };
}
/** Set down: its edge lights up and dies away. */
function settle(st: Battle, p: Spot, t: number, c: Rgb): void {
  const k = Math.exp(-t * 7);
  if (k > 0.02) st.bit("light", "hex", p.x, p.y, 1.35 * p.s, 1.35 * p.s, c, 1, { p: [0.8 * k, 0, 9, 0.9 / 1.35] });
}
/** Dropped by hand: it was already there, it only comes down. */
export function landScene(env: BattleEnv, o: { sector: string; type: string; actor: Moving; seed: number; onLand?: () => void }): Step {
  const { st } = env;
  return scene(
    env,
    0.16,
    0.8,
    (t, look) => {
      const p = env.at(o.sector);
      if (look) o.actor.move(look, 0, 0, 1 + 0.07 * Math.exp(-t * 16));
      touchdown(st, p, t, lightOf(o.type), o.type === "Mecha" ? 1 : 0.75, o.seed);
    },
    { start: () => o.onLand?.() },
  );
}

/** Taken apart into light here, put together again there. */
export const TELEPORT = { out: 0.26, over: 0.16, in: 0.24 };
export function teleportScene(env: BattleEnv, o: { from: string; to: string; type: string; actor: Moving; seed: number }): Step {
  const { st } = env;
  const c = mix(lightOf(o.type), [0.45, 0.75, 1], 0.45);
  const T1 = TELEPORT.out;
  const T2 = T1 + TELEPORT.over;
  const s = T2 + TELEPORT.in;
  const arrive = (p: Spot, t: number, k: number) => {
    if (t < 0) return;
    const f = Math.exp(-t * 6.5) * k;
    st.bit("light", "pillar", p.x, p.y - 1.1 * p.s, 0.75 * p.s, 1.5 * p.s, c, 1.25 * f, { seed: o.seed, p: [2.2, 1] });
    const w = t / 0.5;
    if (w < 1) st.bit("light", "ring", p.x, p.y, 1.7 * p.s, 1.7 * p.s, c, 0.95 * k * (1 - w) ** 1.5, { seed: o.seed, t, p: [0.4 + 0.52 * out(w, 3), 0.045, 0.5, 0.4] });
  };
  return scene(
    env,
    s,
    0.8,
    (t, look) => {
      const a = env.at(o.from);
      const b = env.at(o.to);
      if (look) {
        const pic = o.actor.pic();
        o.actor.hide(look);
        ground(env, o.to);
        if (pic && t < T1) {
          const u = t / T1;
          st.slab({ x: a.x, y: a.y, size: a.s, pattern: 0, top: pic, side: sideOf(o.type), burn: u * u, glow: c, seed: rnd(o.seed), flash: 0.35 * u, piece: () => ({ d: [0, 0, 0.3 * u], q: FLAT }) });
          st.bit("light", "gear", a.x, a.y, 1.7 * a.s, 1.7 * a.s, c, 1.1 * swell(u, 0.5), { p: [0.75 - 0.3 * u, 0.03, 6, 2 * u] });
        } else if (pic && t > T2) {
          const u = clamp((t - T2) / TELEPORT.in);
          st.slab({ x: b.x, y: b.y, size: b.s, pattern: 0, top: pic, side: sideOf(o.type), burn: (1 - u) ** 1.6, glow: c, seed: rnd(o.seed), flash: 0.4 * (1 - u), piece: () => ({ d: [0, 0, 0.3 * (1 - u) ** 2], q: FLAT }) });
          st.bit("light", "gear", b.x, b.y, 1.7 * b.s, 1.7 * b.s, c, 1.1 * swell(u, 0.4), { p: [0.45 + 0.3 * u, 0.03, 6, -2 * u] });
        }
      }
      // It crosses as a swarm of light, each grain on its own way.
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      for (let i = 0; i < 64; i++) {
        const r1 = rnd(o.seed + i * 1.9);
        const r2 = rnd(o.seed + i * 4.3 + 7);
        const r3 = rnd(o.seed + i * 6.1 + 19);
        const q = (t - 0.06 - 0.18 * r1) / (0.3 + 0.1 * r2);
        if (q <= 0 || q >= 1) continue;
        const g = glide(q);
        const arch = Math.sin(Math.PI * q) * (r3 - 0.5) * Math.min(l * 0.5, 2.2 * a.s);
        const spread = 1 - Math.sin(Math.PI * q) * 0.75;
        const ox = (r2 - 0.5) * 1.5 * a.s * spread;
        const oy = (r1 * 7 - Math.floor(r1 * 7) - 0.5) * 1.5 * a.s * spread * a.f;
        const v = 0.05 + 0.3 * Math.sin(Math.PI * q);
        const side = Math.cos(Math.PI * q) * (r3 - 0.5) * 1.2;
        st.bit("light", "streak", a.x + dx * g + ox - (dy / l) * arch, a.y + dy * g + oy + (dx / l) * arch, v * a.s, (0.025 + 0.02 * r2) * a.s, mix(c, WHITE, 0.3 * r3), 1.35 * smooth(0, 0.15, q) * (1 - smooth(0.85, 1, q)), { rot: Math.atan2(dy, dx) + side });
      }
      arrive(a, t - T1 * 0.6, 0.6);
      arrive(b, t - T2, 1);
      motes(st, b, t - s + 0.1, { n: 14, c, seed: o.seed, wide: 0.8, rise: 0.9, life: 0.7 });
    },
    { hides: o.actor.here ? [o.to] : [] },
  );
}

/** Two units trade places: one passes high, one low, a ribbon of light between them. */
export function swapScene(env: BattleEnv, o: { from: string; to: string; typeA: string; typeB: string; seed: number }): Step {
  const { st } = env;
  const S = 0.52;
  return scene(
    env,
    S,
    0.8,
    (t, look) => {
      const A = env.at(o.from);
      const B = env.at(o.to);
      const parts = [
        { a: A, b: B, k: o.to, type: o.typeA, side: 1, high: 0.62 },
        { a: B, b: A, k: o.from, type: o.typeB, side: 1, high: 0.26 },
      ];
      if (look) {
        const q = clamp(t / S);
        const g = glide(q);
        const v = Math.sin(Math.PI * q);
        const at = parts.map((x) => {
          const p = blend(x.a, x.b, g);
          const dx = x.b.x - x.a.x;
          const dy = x.b.y - x.a.y;
          const l = Math.hypot(dx, dy) || 1;
          const bow = v * 0.55 * p.s * x.side;
          return { ...x, p: { ...p, x: p.x + (dy / l) * bow, y: p.y - (dx / l) * bow }, ux: dx / l, uy: dy / l };
        });
        for (const x of at) {
          look(x.k).hide = true;
          hover(st, x.p, x.high * v, lightOf(x.type), v, o.seed, t);
        }
        // Ribbons of light trail them, closing a ring.
        for (const x of at)
          for (let j = 0; j < 14; j++) {
            const qq = clamp(q - j * 0.022);
            const gg = glide(qq);
            const p = blend(x.a, x.b, gg);
            const bow = Math.sin(Math.PI * qq) * 0.55 * p.s;
            st.bit("light", "glow", p.x + x.uy * bow, p.y - x.ux * bow, (0.34 - 0.015 * j) * p.s, (0.34 - 0.015 * j) * p.s, lightOf(x.type), 0.34 * v * (1 - j / 14));
          }
        for (const x of [at[1]!, at[0]!]) {
          const pic = env.face(x.k);
          if (pic) st.slab({ x: x.p.x, y: x.p.y, size: x.p.s, pattern: 0, top: pic, side: sideOf(x.type), piece: () => ({ d: [0, 0, x.high * v], q: turnAbout(x.uy, -x.ux, 0, -Math.sin(TAU * q) * 0.26) }), lamp: { p: [0, 0.4, x.high * v - 0.4], c: mix([0, 0, 0], lightOf(x.type), 0.35) } });
        }
        return;
      }
      for (const x of parts) {
        touchdown(st, x.b, t - S, lightOf(x.type), x.type === "Mecha" ? 1 : 0.75, o.seed + x.high * 9);
      }
    },
    { hides: [o.from, o.to] },
  );
}

/** A turn (E10): its ring of bearings swings the arrows round and locks. */
export function turnScene(env: BattleEnv, o: { sector: string; by: number; type: string; here: boolean; seed: number }): Step {
  const { st } = env;
  const S = 0.14 * Math.max(1, Math.abs(o.by)) + 0.08;
  const c = lightOf(o.type);
  return scene(env, S, 0.55, (t, look) => {
    const p = env.at(o.sector);
    const q = clamp(t / S);
    const left = (1 - out(q)) * ((-o.by * Math.PI) / 3);
    if (look && o.here) {
      const l = look(o.sector);
      l.rot = left;
      l.scale *= 1 + 0.05 * Math.sin(Math.PI * q);
    }
    const k = smooth(0, 0.06, t) * (1 - smooth(S, S + 0.4, t));
    st.bit("light", "gear", p.x, p.y, 1.6 * p.s, 1.6 * p.s, c, 1.1 * k, { p: [0.66, 0.03, 6, (left * 3) / Math.PI] });
    st.bit("light", "gear", p.x, p.y, 1.6 * p.s, 1.6 * p.s, mix(c, WHITE, 0.3), 0.7 * k, { p: [0.76, 0.014, 18, (-left * 9) / Math.PI] });
    const b = t - S * 0.85;
    if (b > 0) {
      settle(st, p, b, c);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        sparks(st, { ...p, x: p.x + Math.cos(a) * 0.95 * p.s, y: p.y + Math.sin(a) * 0.95 * p.s * p.f }, b, { n: 4, c, seed: o.seed + i * 7, dir: a, arc: 1.3, v: 1.8, life: 0.35, from: 0, size: 0.8 });
      }
    }
  });
}

// -- Tokens -----------------------------------------------------------------------------

const TOKEN: Record<TokenChange, Rgb> = {
  shield: [0.25, 0.75, 1],
  bioShield: [0.2, 1, 0.5],
  repair: [0.4, 1, 0.55],
  barrier: [0.4, 0.85, 1],
  barrierGone: [0.4, 0.85, 1],
  tick: [1, 0.78, 0.15],
  mortar: [1, 0.46, 0.14],
  feedback: [1, 0.18, 0.2],
  fuseGone: [1, 0.55, 0.2],
  alertGone: [1, 0.28, 0.2],
};
const GOLD: Rgb = [1, 0.72, 0.18];
/** Seconds the game waits for each. */
const TOKEN_S: Partial<Record<TokenChange, number>> = { shield: 0.4, bioShield: 0.4, repair: 0.4, barrier: 0.36 };

export function tokenScene(env: BattleEnv, o: { sector: string; change: TokenChange; n: number; boost: boolean; actor: Actor; seed: number }): Step {
  const { st } = env;
  const c = o.boost ? GOLD : TOKEN[o.change];
  const gain = o.change === "shield" || o.change === "bioShield" || o.change === "repair";
  const s = o.boost ? 0.42 : (TOKEN_S[o.change] ?? 0.28);
  let words: Tag | undefined;
  const draw = (p: Spot, t: number): void => {
    if (o.boost) boost(st, p, t, o.seed);
    if (o.change === "shield" || o.change === "bioShield") shield(st, p, t, c, o.seed, o.change === "bioShield");
    else if (o.change === "repair") {
      if (!o.boost) repair(st, p, t, c, o.seed);
    } else if (o.change === "barrier") barrier(st, p, t, c, o.seed);
    else if (o.change === "barrierGone") {
      // It lets go from the ground up and drifts away as light.
      const u = clamp(t / 0.55);
      st.bit("light", "dome", p.x, p.y - 0.25 * u * p.s, (1.36 + 0.15 * u) * p.s, (1.36 + 0.15 * u) * p.s, c, 0.9 * (1 - u), { a: 0.5, seed: o.seed, p: [1 - 0.7 * u, 0, 0, 3.2] });
      motes(st, p, t, { n: 24, c, seed: o.seed, wide: 1.05, rise: 1.5, life: 0.85, over: 0.3 });
    } else if (o.change === "fuseGone" || o.change === "alertGone") {
      // Its light gutters and goes out in a curl of smoke.
      const f = Math.exp(-t * 7) * (0.6 + 0.4 * Math.sin(t * 95));
      const y = p.y + (o.change === "alertGone" ? 0.55 : -0.3) * p.s * p.f;
      st.bit("light", "glow", p.x, y, 0.6 * p.s, 0.6 * p.s, c, 1.3 * f, { p: [0.9] });
      const w = t / 0.35;
      if (w < 1) st.bit("light", "ring", p.x, y, 0.9 * p.s, 0.9 * p.s, c, 0.9 * (1 - w), { seed: o.seed, t, p: [0.75 * (1 - out(w, 2)) + 0.1, 0.06, 0.4, 0] });
      sparks(st, { ...p, y }, t - 0.06, { n: 9, c, seed: o.seed, v: 1.6, fall: 3.5, life: 0.4, from: 0.05 });
      smoke(st, { ...p, y }, t - 0.08, { n: 4, c: [0.42, 0.43, 0.48], seed: o.seed, far: 0.16, big: 0.32, rise: 0.75, life: 0.8, k: 0.5 });
    } else fuseOn(st, p, t, c, o.seed);
  };
  return scene(
    env,
    s,
    0.9,
    (t, look) => {
      const p = env.at(o.sector);
      if (look) o.actor.move(look, 0, 0, 1 + (gain || o.boost ? 0.07 : 0.03) * swell(t / s, 0.45));
      draw(p, t);
      words?.put(p.x, p.y - (0.2 + 0.62 * out(t / (s + 0.15), 3)) * p.s, 0.7 + 0.3 * out(t / 0.14), smooth(0, 0.06, t) * (1 - smooth(s * 0.72, s, t)));
    },
    {
      start: () => void (gain && (words = tag(`+${o.n}`, o.boost ? "gold" : o.change === "shield" ? "held" : "green", Math.max(15, env.at(o.sector).s * 0.44)))),
      end: () => words?.drop(),
    },
  );
}

/** A Boost: gold light is driven up through it. */
function boost(st: Battle, p: Spot, t: number, seed: number): void {
  const k = smooth(0, 0.08, t) * (1 - smooth(0.4, 0.95, t));
  st.bit("light", "pillar", p.x, p.y - 0.9 * p.s, 0.82 * p.s, 1.45 * p.s, GOLD, 1.05 * k, { seed, p: [3.1, 1] });
  for (let i = 0; i < 3; i++) {
    // Rings of light climb it one after another.
    const u = (t - 0.09 * i) / 0.5;
    if (u <= 0 || u >= 1) continue;
    st.bit("light", "gear", p.x, p.y + (0.35 - 1.5 * out(u, 2)) * p.s, (1.35 - 0.35 * u) * p.s, (1.35 - 0.35 * u) * 0.42 * p.s, GOLD, 1.25 * (1 - u) * smooth(0, 0.12, u), { up: true, p: [0.72, 0.055, 3, 1.4 * u + i / 3] });
  }
  st.bit("light", "hex", p.x, p.y, 1.35 * p.s, 1.35 * p.s, GOLD, 1, { p: [1.1 * k, 0.14 * k, t < 0.4 ? 1.05 - (t / 0.4) * 2.1 : 9, 0.9 / 1.35] });
  motes(st, p, t, { n: 26, c: GOLD, seed, wide: 0.8, rise: 2, life: 0.8, over: 0.3 });
}
/** Shield tokens: cells of energy close over it and sink into its plating. */
function shield(st: Battle, p: Spot, t: number, c: Rgb, seed: number, living: boolean): void {
  const on = smooth(0, 0.3, t);
  const off = 1 - smooth(0.42, 0.85, t);
  const r = 1.42 - 0.24 * smooth(0.25, 0.8, t);
  st.bit("light", "dome", p.x, p.y, r * p.s, r * p.s, c, 1.05 * off, { a: 0.5, seed, p: [on, t > 0.28 ? clamp((t - 0.28) / 0.55) : 0, -1.57, living ? 2.4 : 3.6] });
  if (t < 0.32) gather(st, p, t / 0.32, { n: 24, c, from: 1.9, seed, swirl: living ? 2.6 : 0.8 });
  if (living) st.bit("light", "whirl", p.x, p.y, 1.1 * p.s, 1.1 * p.s, c, 0.55 * swell(t / 0.8, 0.3), { seed, p: [0.9, 0, 3, 0.5] });
  settle(st, p, Math.max(0, t - 0.36), t > 0.36 ? c : [0, 0, 0]);
}
/** Damage removed: a line of light welds it shut from the ground up. */
function repair(st: Battle, p: Spot, t: number, c: Rgb, seed: number): void {
  const u = clamp(t / 0.42);
  const y = 1.05 - 2.1 * u;
  const k = 1 - smooth(0.4, 0.8, t);
  st.bit("light", "hex", p.x, p.y, 1.35 * p.s, 1.35 * p.s, c, 1, { p: [0.75 * k * smooth(0, 0.1, t), 0.14 * k * smooth(0, 0.1, t), u < 1 ? y : 9, 0.9 / 1.35] });
  if (u < 1)
    for (let i = 0; i < 4; i++) {
      const x = (rnd(seed + i + Math.floor(t * 22) * 3) - 0.5) * 1.4 * (1 - 0.45 * Math.abs(y));
      const at = { ...p, x: p.x + x * p.s, y: p.y + y * 0.9 * p.s * p.f };
      st.bit("light", "glow", at.x, at.y, 0.22 * p.s, 0.22 * p.s, mix(c, WHITE, 0.5), 1.2, { p: [1.2] });
      sparks(st, at, (t * 6 + i * 0.13) % 0.26, { n: 4, c, seed: seed + i * 9 + Math.floor(t * 22), v: 1.7, life: 0.26, from: 0, size: 0.7, fall: 4 });
    }
  motes(st, p, t, { n: 22, c, seed, wide: 0.8, rise: 1.2, life: 0.8, over: 0.35 });
}
/** A Barrier closes over it and rings once. */
function barrier(st: Battle, p: Spot, t: number, c: Rgb, seed: number): void {
  const fall = smooth(0, 0.26, t);
  const k = 1 - smooth(0.6, 1.1, t);
  const r = 1.36 * (1.55 - 0.55 * fall);
  st.bit("light", "dome", p.x, p.y - 0.55 * (1 - fall) * p.s, r * p.s, r * p.s, c, 1.1 * k * smooth(0, 0.08, t), { a: 0.5, seed, p: [0.25 + 0.75 * fall, t > 0.26 ? clamp((t - 0.26) / 0.65) : 0, 1.57, 3.2] });
  const w = (t - 0.24) / 0.5;
  if (w > 0 && w < 1) st.bit("light", "ring", p.x, p.y, 1.9 * p.s, 1.9 * p.s, c, 0.95 * (1 - w) ** 1.5, { seed, t, p: [0.55 + 0.38 * out(w, 3), 0.04, 0.4, 0.2] });
  if (t > 0.24) sparks(st, p, t - 0.24, { n: 16, c, seed, from: 1.1, v: 2, life: 0.45 });
}
/** A Fuse token drops on, bounces once and arms itself. */
function fuseOn(st: Battle, p: Spot, t: number, c: Rgb, seed: number): void {
  const at = 0.15;
  const y = t < at ? -2.3 * (1 - (t / at) ** 2) : -0.3 * Math.abs(Math.sin((t - at) * 15)) * Math.exp(-(t - at) * 13);
  const k = 1 - smooth(0.42, 0.8, t);
  const py = p.y + (y - 0.32 * p.f) * p.s;
  if (t < at) st.bit("light", "streak", p.x, py - 0.35 * p.s, 0.45 * p.s, 0.12 * p.s, c, 1.2, { rot: Math.PI / 2 });
  st.bit("light", "glow", p.x, py, 0.46 * p.s, 0.46 * p.s, c, 1.25 * k * (t < at ? 1 : 0.75 + 0.5 * Math.sin(t * 40)), { p: [1.1] });
  const b = t - at;
  if (b > 0) {
    const w = b / 0.42;
    if (w < 1) st.bit("light", "ring", p.x, p.y - 0.3 * p.s * p.f, 1.1 * p.s, 1.1 * p.s, c, 1.1 * (1 - w) ** 1.5, { seed, t, p: [0.2 + 0.7 * out(w, 3), 0.05, 0.4, 0.3] });
    st.bit("light", "gear", p.x, p.y - 0.3 * p.s * p.f, 0.95 * p.s, 0.95 * p.s, c, 1.1 * k * smooth(0, 0.05, b), { p: [0.62 - 0.22 * out(b / 0.3), 0.045, 4, 1.2 * out(b / 0.3)] });
    sparks(st, { ...p, y: p.y - 0.3 * p.s * p.f }, b, { n: 10, c, seed, v: 2.2, fall: 3, life: 0.4 });
  }
}

// -- Uncovered --------------------------------------------------------------------------

/** The tile above is thrown off and burns away; the unit below was there all the time. */
export function uncoverScene(env: BattleEnv, o: { sector: string; type: string; seed: number; bare?: boolean }): Step {
  const { st } = env;
  const S = 0.3;
  return scene(env, S, 0.45, (t) => {
    const p = env.at(o.sector);
    // `bare`: what lay on it is gone already, and is not what lay there before this answer.
    const pic = o.bare ? undefined : env.was(o.sector);
    const u = clamp(t / (S + 0.35));
    if (pic && u < 1) {
      const g = out(u, 2);
      shadow(st, p.x + g * 0.8 * p.s, p.y - g * 0.2 * p.s, p.s * 0.9, 0.4 * (1 - u));
      st.slab({ x: p.x, y: p.y, size: p.s, pattern: 0, top: pic, back: pic, burn: smooth(0.35, 1, u), glow: [0.4, 0.65, 1], seed: rnd(o.seed), piece: () => ({ d: [0.95 * g, -0.75 * g, 1.1 * Math.sin((Math.PI * u) / 1.4)], q: turnAbout(0.6, 0.8, 0, 2.1 * u) }) });
    }
    thud(st, p, t, 0.6, o.seed);
    if (t > 0.26) settle(st, p, t - 0.26, lightOf(o.type));
  });
}

// -- Buried -------------------------------------------------------------------------------

/**
 * Seconds of each part of a Bury (designer 2027-01-02: "happens too quick, and it's unclear what happening at all"):
 * the one effect the game waits longer for, because three things happen that must each be seen.
 */
export const BURY = { off: 0.3, aside: 0.72, up: 0.62, down: 1.02, under: 1.5, shut: 1.72, s: 1.95, tail: 0.8 };
export interface BuryOpts {
  sector: string;
  type: string;
  /** The unit as it lay there, and without its tokens. */
  pic: () => Pic | undefined;
  bare: () => Pic | undefined;
  /** The tile that comes up from beneath it, and one that lies deeper still. */
  next: () => Pic | undefined;
  nextType: string | undefined;
  deep: () => Pic | undefined;
  tokens: boolean;
  alert: boolean;
  /** Which way it is drawn out: 1 right, -1 left. */
  side: 1 | -1;
  /** The small mark of the tile beneath shows at the tile's lower left corner (Feature "next"). */
  mark: boolean;
  seed: number;
}
/** Its tokens fly off; it is drawn out to the side; the tile beneath rises; it slides in under that one, which comes down on it. */
export function buryScene(env: BattleEnv, o: BuryOpts): Step {
  const { st } = env;
  const c = lightOf(o.type);
  const B = BURY;
  const over = o.nextType ? lightOf(o.nextType) : ([0.5, 0.68, 0.95] as const);
  let words: Tag | undefined;
  return scene(
    env,
    B.s,
    B.tail,
    (t, look) => {
      const p = env.at(o.sector);
      if (look) {
        look(o.sector).hide = true;
        // Up and out, down beside the stack, then in under it.
        const goes = glide(clamp((t - B.off) / (B.aside - B.off)));
        const back = glide(clamp((t - B.down) / (B.under - B.down)));
        const x = o.side * 1.5 * (goes - back);
        const sinks = smooth(B.aside, B.down, t);
        const z = 0.5 * out(t / B.off) * (1 - sinks) - 0.2 * sinks;
        const rises = smooth(B.up, B.down, t) * (1 - smooth(B.under, B.shut, t) ** 2);
        const zNext = -0.2 + 0.2 * smooth(B.up, B.down, t) + 0.42 * rises;
        /** A tile that is higher also stands a little higher on the page, so what goes under it can be seen. */
        const lift = (h: number) => -0.3 * Math.max(0, h) * p.s;
        const deep = o.deep();
        if (deep) st.slab({ x: p.x, y: p.y, size: p.s, pattern: 0, top: deep, piece: () => ({ d: [0, 0, -0.42], q: FLAT }) });
        const next = o.next();
        if (next) st.slab({ x: p.x, y: p.y + lift(zNext), size: p.s, pattern: 0, top: next, side: o.nextType ? sideOf(o.nextType) : [0.2, 0.27, 0.36], piece: () => ({ d: [0, 0, zNext], q: FLAT }), lamp: { p: [0, 0.6, zNext - 0.4], c: mix([0, 0, 0], c, 0.5 * rises) } });
        const pic = (t > B.off * 0.6 ? o.bare() : undefined) ?? o.pic();
        const lean = Math.sin(Math.PI * goes) * 0.2 - Math.sin(Math.PI * back) * 0.1;
        shadow(st, p.x + (x + 0.15) * p.s, p.y + 0.2 * p.s, p.s * 0.95, 0.5 * clamp(Math.abs(x)));
        if (pic) st.slab({ x: p.x + x * p.s, y: p.y + lift(z), size: p.s, pattern: 0, top: pic, side: sideOf(o.type), glow: c, flash: o.tokens ? 0.55 * swell(t / B.off, 0.6) : 0, piece: () => ({ d: [0, 0, z], q: turnAbout(0, 1, 0, o.side * lean) }) });
        // A rim of its own light goes with it, so the eye follows it all the way under.
        const k = smooth(0, B.off, t) * (1 - smooth(B.under - 0.12, B.under, t));
        st.bit("under", "hex", p.x + x * p.s, p.y + lift(z), 1.5 * p.s, 1.5 * p.s, c, 1, { p: [1.5 * k, 0, 9, 0.9 / 1.5] });
        st.bit("under", "glow", p.x + x * p.s, p.y + lift(z), 1.5 * p.s, 1.5 * p.s, c, 0.5 * k);
        // Light in the gap it goes into.
        if (rises > 0.02) st.bit("under", "glow", p.x, p.y + 0.35 * p.s, 1.4 * p.s, 1.1 * p.s, c, 0.9 * rises);
        words?.put(p.x + x * p.s, p.y + lift(z) + 0.74 * p.s * p.f, 0.8 + 0.2 * out((t - B.off) / 0.2), smooth(B.off, B.off + 0.15, t) * (1 - smooth(B.under - 0.22, B.under - 0.05, t)));
      }
      if (o.tokens) {
        sparks(st, p, t - 0.06, { n: 26, c: WHITE, seed: o.seed, v: 3, fall: -0.6, life: 0.6, from: 0.2 });
        motes(st, p, t - 0.06, { n: 22, c, seed: o.seed + 3, wide: 0.6, rise: 1.7, life: 0.8, over: 0.12 });
      }
      if (o.alert) {
        // Its Alert gutters and goes out: that effect is cancelled, or spent.
        const y = p.y + 0.55 * p.s * p.f;
        st.bit("light", "glow", p.x, y, 0.6 * p.s, 0.6 * p.s, TOKEN.alertGone, 1.3 * Math.exp(-t * 7) * (0.6 + 0.4 * Math.sin(t * 95)), { p: [0.9] });
        smoke(st, { ...p, y }, t - 0.08, { n: 4, c: [0.42, 0.43, 0.48], seed: o.seed, far: 0.16, big: 0.32, rise: 0.75, life: 0.8, k: 0.5 });
      }
      const b = t - B.shut;
      if (b > 0) {
        settle(st, p, b * 0.6, over);
        // It shuts in light, not dust (designer 2027-01-02, of the Reveals): the outline runs out, fine sparkles from the six edges.
        const w = b / 0.55;
        if (w < 1) {
          const r = 1.35 * (1 + 0.28 * out(w, 3));
          st.bit("light", "hex", p.x, p.y, r * p.s, r * p.s, c, 1, { p: [0.7 * (1 - w) ** 1.5, 0, 9, 0.9 / 1.35] });
        }
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          sparks(st, { ...p, x: p.x + Math.cos(a) * 0.8 * p.s, y: p.y + Math.sin(a) * 0.8 * p.s * p.f }, b, { n: 5, c, seed: o.seed + i * 7, dir: a, arc: 1.6, v: 1.1, fall: 0, life: 0.5, from: 0, size: 0.6 });
        }
        // What lies under it still glows through the seam, then goes dark.
        const k = Math.exp(-b * 3.4) * (1 - smooth(0.7, 1, b));
        if (look) st.bit("under", "glow", p.x, p.y, 1.6 * p.s, 1.6 * p.s, c, 1.1 * k);
        st.bit("light", "hex", p.x, p.y, 1.45 * p.s, 1.45 * p.s, c, 1, { p: [0.9 * k, 0, 9, 0.9 / 1.45] });
        if (o.mark) {
          // The mark that says which tile lies next lights up.
          const m = { ...p, x: p.x - 0.6 * p.s, y: p.y + 0.3 * p.s * p.f };
          const w = b / 0.6;
          st.bit("light", "glow", m.x, m.y, 0.42 * p.s, 0.42 * p.s, c, 0.9 * k, { p: [0.9] });
          if (w < 1) st.bit("light", "ring", m.x, m.y, 0.6 * p.s, 0.6 * p.s, c, 1.1 * (1 - w) ** 1.4, { seed: o.seed, t: b, p: [0.9 - 0.45 * out(w, 2), 0.06, 0.3, 0] });
        }
      }
    },
    {
      hides: [o.sector],
      start: () => void (words = tag("Buried", "buried", Math.max(15, env.at(o.sector).s * 0.36))),
      end: () => words?.drop(),
    },
  );
}

// -- Hits -------------------------------------------------------------------------------

export interface HitOpts {
  sector: string;
  type: string;
  amount: number;
  damage: number;
  shields: number;
  stopped: boolean;
  actor: Actor;
  /** Several land at once: shorter. */
  quick: boolean;
  /** Where the shot came from, on the page. */
  from: { x: number; y: number } | undefined;
  /** Its shot already burst here (shots.ts). */
  shot: boolean;
  seed: number;
}
const METAL: Record<string, Rgb> = { Bot: [0.72, 0.72, 0.7], Sentinel: [0.62, 0.2, 0.19], Flare: [0.72, 0.52, 0.14], Sleeper: [0.25, 0.4, 0.7], Gyro: [0.24, 0.52, 0.32], Omega: [0.42, 0.26, 0.72], Mecha: [0.74, 0.42, 0.16] };
export function hitScene(env: BattleEnv, o: HitOpts): Step {
  const { st } = env;
  const s = o.stopped ? 0.42 : o.quick ? 0.3 : 0.36;
  const held = !o.stopped && o.damage === 0 && o.shields > 0;
  const cold: Rgb = o.stopped ? TOKEN.barrier : [0.3, 0.72, 1];
  let words: Tag | undefined;
  return scene(
    env,
    s,
    1,
    (t, look) => {
      const p = env.at(o.sector);
      const a = o.from ? Math.atan2(p.y - o.from.y, p.x - o.from.x) : rnd(o.seed) * TAU;
      const hard = Math.min(1.7, 0.75 + 0.22 * o.amount);
      if (look) {
        // Knocked back, it shudders and comes to rest.
        const back = (o.stopped || held ? 0.05 : 0.17 * hard) * Math.sin(Math.min(1, t / 0.05) * 1.57) * Math.exp(-t * 11);
        const shake = Math.sin(t * 88) * 0.045 * hard * Math.exp(-t * 9);
        o.actor.move(look, (Math.cos(a) * back - Math.sin(a) * shake) * p.s, (Math.sin(a) * back + Math.cos(a) * shake) * p.s, 1 - 0.05 * Math.exp(-t * 14));
        if (!o.stopped && !held && !o.quick) shove(env, look, p, t / 0.36, 0.05 * hard, 1.9, o.sector);
      }
      // Where it was struck: the side the shot came from.
      const at: Spot = { ...p, x: p.x - Math.cos(a) * 0.3 * p.s, y: p.y - Math.sin(a) * 0.3 * p.s };
      if (o.stopped || held || o.shields > 0) {
        const breaks = o.stopped ? 0.2 : 0.16;
        const u = clamp((t - breaks) / 0.5);
        const r = (o.stopped ? 1.38 : 1.2) * (1 + 0.14 * out(u, 2));
        st.bit("light", "dome", p.x, p.y, r * p.s, r * p.s, cold, 1.35 * (1 - u) ** 1.4, { a: 0.55, seed: o.seed, p: [1 - 0.45 * u, clamp(t / 0.5) || 0.001, a + Math.PI, o.stopped ? 3.2 : 4.4] });
        st.bit("light", "glow", at.x - Math.cos(a) * 0.5 * p.s, at.y - Math.sin(a) * 0.5 * p.s, 0.9 * p.s, 0.9 * p.s, cold, 1.5 * Math.exp(-t * 13), { p: [1.2] });
        // The field breaks up into splinters of light.
        sparks(st, p, t - breaks, { n: o.stopped ? 34 : 18, c: cold, seed: o.seed, from: 1.05, v: 3.4, life: 0.6, size: 1.25, drag: 2.6 });
        if (o.stopped) motes(st, p, t - breaks, { n: 20, c: cold, seed: o.seed + 3, wide: 1.2, rise: 0.8, life: 0.8 });
      }
      if (o.damage > 0) {
        const k = Math.min(1.5, 0.7 + 0.2 * o.damage);
        if (!o.shot) blast(st, at, t, { c: [1, 0.5, 0.14], big: 0.62 * k, seed: o.seed, sparks: 18, smoke: 0.5 });
        // Its plating splits: the wound glows and cools.
        st.bit("light", "crack", p.x, p.y, p.s, p.s, [1, 0.42, 0.1], 1.3 * Math.exp(-t * 3.6), { seed: o.seed, p: [Math.min(1, 0.45 + 0.17 * o.damage) * out(t / 0.12), 0.05, 0, 0.9] });
        shrapnel(st, at, t, { n: 5 + Math.min(12, 3 * o.damage), c: METAL[o.type] ?? METAL.Bot!, seed: o.seed, v: 2.6 * k, life: 0.8 });
        sparks(st, at, t, { n: 14 + 4 * Math.min(6, o.damage), c: [1, 0.66, 0.24], seed: o.seed + 7, dir: a + Math.PI, arc: 2, v: 5 * k, life: 0.5 });
      }
      if (words) {
        const big = 1 + 0.55 * Math.exp(-t * 16);
        words.put(p.x, p.y - (0.12 + 0.6 * out(t / (s + 0.2), 3)) * p.s, big, 1 - smooth(s * 0.75, s, t));
      }
    },
    {
      start: () => void (words = tag(o.stopped ? "Barrier" : `−${o.amount}`, o.stopped || held ? "held" : "hurt", Math.max(16, env.at(o.sector).s * (o.stopped ? 0.36 : 0.5)))),
      end: () => words?.drop(),
    },
  );
}

// -- Destroyed ----------------------------------------------------------------------------

/** Seconds: it cracks, it bursts; the game goes on while its pieces are still falling. */
export const DESTROY = { crack: 0.12, wait: 0.42, tail: 1.5 };
export interface DestroyOpts {
  sector: string;
  type: string;
  pic: () => Pic | undefined;
  seed: number;
  start?: () => void;
  end?: () => void;
}
export function destroyScene(env: BattleEnv, o: DestroyOpts): Step {
  const { st } = env;
  const c = lightOf(o.type);
  const big = o.type === "Omega" ? 1.6 : o.type === "Mecha" || o.type === "Flare" ? 1.25 : 1;
  const cold = o.type === "Sleeper";
  const pattern = 1 + (Math.abs(o.seed) % PATTERNS);
  const pic0: { p?: Pic | undefined } = {};
  return scene(
    env,
    DESTROY.wait,
    DESTROY.tail,
    (t, look) => {
      const p = env.at(o.sector);
      const pic = (pic0.p ??= o.pic());
      const b = t - DESTROY.crack;
      const hotC: Rgb = cold ? [0.5, 0.8, 1] : [1, 0.45, 0.12];
      if (b < 0) {
        // Light breaks through its plating.
        const u = t / DESTROY.crack;
        if (pic) st.slab({ x: p.x + Math.sin(t * 160) * 0.03 * p.s, y: p.y, size: p.s, pattern, top: pic, side: sideOf(o.type), glow: hotC, flash: 0.2 * u, piece: (i, m) => ({ d: [m[0] * 0.05 * u, m[1] * 0.05 * u, 0.06 * u * rnd(o.seed + i)], q: FLAT, heat: 0.9 * u }) });
        st.bit("light", "crack", p.x, p.y, p.s, p.s, mix(hotC, c, 0.4), 1.7 * u, { seed: o.seed, p: [out(u, 2), 0.06, 0, 0.9] });
        return;
      }
      if (pic && b < 1.45) st.slab({ x: p.x, y: p.y, size: p.s, pattern, top: pic, side: sideOf(o.type), glow: hotC, piece: (i, m) => shard(i, m, b, o.seed, big, cold) });
      if (look) shove(env, look, p, b / 0.3, 0.13 * big, 2.2 + big, o.sector);
      FALL[o.type]?.(env, p, b, c, o.seed);
      if (!cold) blast(st, p, b, { c: mix([1, 0.52, 0.14], c, o.type === "Bot" ? 0 : 0.35), big, seed: o.seed, sparks: 24, smoke: 0.9 });
      shrapnel(st, p, b, { n: 12, c: METAL[o.type] ?? METAL.Bot!, seed: o.seed + 2, v: 3.6 * big, life: 1.1, hot: cold ? 0 : 1 });
    },
    { ...(o.start ? { start: o.start } : {}), ...(o.end ? { end: o.end } : {}) },
  );
}
/** One piece of the tile thrown out: it turns in the air, falls back and burns away on the ground. */
function shard(i: number, m: readonly [number, number], t: number, seed: number, big: number, cold: boolean): { d: [number, number, number]; q: Quat; heat: number; fade: number; s: number } {
  const r1 = rnd(seed + i * 3.7);
  const r2 = rnd(seed + i * 5.3 + 11);
  const l = Math.hypot(m[0], m[1]) || 0.2;
  const v = (1.15 + 1.3 * r1) * big * (cold ? 0.75 : 1);
  const way = (v * (1 - Math.exp(-2.3 * t))) / 2.3;
  const rise = 2.3 + 1.7 * r2;
  const z = Math.max(-0.18, rise * t - 4.6 * t * t);
  const air = Math.min(t, rise / 4.6 + 0.02);
  const a = (3 + 5 * r2) * air * (r1 > 0.5 ? 1 : -1);
  return {
    d: [(m[0] / l) * way + (r2 - 0.5) * 0.3 * t, (m[1] / l) * way + (r1 - 0.5) * 0.3 * t, z],
    q: twice(turnAbout(-m[1] / l, m[0] / l, 0, a), turnAbout(0, 0, 1, (r1 - 0.5) * 3 * air)),
    heat: (cold ? 0.5 : 1.1) * Math.exp(-t * 2.4),
    fade: 1 - smooth(0.75 + 0.35 * r1, 1.1 + 0.35 * r1, t),
    s: 1 - 0.25 * smooth(0.6, 1.4, t),
  };
}
type Fall = (env: BattleEnv, p: Spot, t: number, c: Rgb, seed: number) => void;
/** What each type adds as it goes. */
const FALL: Record<string, Fall> = {
  /** Its shield bursts with it. */
  Sentinel: ({ st }, p, t, c, seed) => {
    const u = t / 0.45;
    if (u < 1) st.bit("light", "dome", p.x, p.y, (1.3 + 0.7 * out(u, 2)) * p.s, (1.3 + 0.7 * out(u, 2)) * p.s, c, 1.1 * (1 - u) ** 1.6, { seed, p: [1 - 0.5 * u, u, 0, 3.4] });
  },
  /** The sun in it goes out all at once. */
  Flare: ({ st }, p, t, _c, seed) => {
    st.bit("light", "rays", p.x, p.y, 2.9 * p.s, 2.9 * p.s, [1, 0.62, 0.18], 1.4 * Math.exp(-t * 4.2), { seed, t, rot: t * 0.4, p: [9, 0.1] });
    motes(st, p, t, { n: 26, c: [1, 0.6, 0.2], seed, wide: 1.3, rise: 1.4, life: 1.3 });
  },
  /** Frozen through: it shatters like ice, cold rolls out of it. */
  Sleeper: ({ st }, p, t, c, seed) => {
    st.bit("light", "glow", p.x, p.y, 1.5 * p.s, 1.5 * p.s, c, 1.4 * Math.exp(-t * 10), { p: [1.1] });
    const w = t / 0.6;
    if (w < 1) st.bit("light", "ring", p.x, p.y, 2.2 * p.s, 2.2 * p.s, [0.5, 0.8, 1], 1.05 * (1 - w) ** 1.5, { seed, t, p: [0.2 + 0.74 * out(w, 3), 0.045, 0.7, 0.6] });
    sparks(st, p, t, { n: 34, c: [0.6, 0.85, 1], seed, v: 4.2, life: 0.8, fall: 2.4, size: 1.1 });
    smoke(st, p, t, { n: 10, c: [0.5, 0.68, 0.9], seed, far: 1.35, big: 0.7, rise: 0.05, life: 1.6, k: 0.42 });
  },
  /** Its rings break and spin off. */
  Gyro: ({ st }, p, t, c, seed) => {
    for (let i = 0; i < 3; i++) {
      const u = t / (0.55 + 0.12 * i);
      if (u >= 1) continue;
      const a = seed + i * 2.1;
      const d = (0.25 + 0.9 * out(u, 2)) * i * 0.45;
      const r = 1.6 + 0.9 * out(u, 2);
      st.bit("light", "gear", p.x + Math.cos(a) * d * p.s, p.y + Math.sin(a) * d * p.s * p.f, r * p.s, r * p.s * (1 - 0.55 * u * (i / 2)), c, 1.3 * (1 - u) ** 1.2, { rot: a + u * 2, p: [0.6 + 0.09 * i, 0.035, 5 - i, (i % 2 ? -1 : 1) * 3 * out(u, 2)] });
    }
  },
  /** Space closes over the hole it leaves. */
  Omega: ({ st, keys, at }, p, t, c, seed) => {
    st.bit("light", "whirl", p.x, p.y, 2.6 * p.s, 2.6 * p.s, c, 1.1 * swell(t / 1.3, 0.12), { a: 0.4, seed, rot: t, p: [2 - t, 0, 4, 0.5] });
    const w = t / 0.9;
    if (w < 1) st.bit("light", "ring", p.x, p.y, 4.4 * p.s, 4.4 * p.s, c, 1.2 * (1 - w) ** 1.5, { seed, t, p: [0.12 + 0.84 * out(w, 3), 0.03, 0.7, 0.4] });
    const near = keys().map(at).filter((x) => {
      const d = Math.hypot(x.x - p.x, x.y - p.y) / p.s;
      return d > 1 && d < 2.4;
    });
    near.forEach((x, i) => {
      const q = (t - 0.04 * i) / 0.24;
      if (q > 0 && q < 1) between(st, "bolt", p, x, 0.6 * p.s, mix(c, WHITE, 0.15), 1.1 * (1 - q), [clamp(q * 6), 0.75, 0.05, t * 24], seed + i);
    });
  },
  Mecha: ({ st }, p, t, _c, seed) => {
    steam(st, p, t, seed, 1);
    blast(st, { ...p, x: p.x + 0.35 * p.s, y: p.y - 0.2 * p.s }, t - 0.14, { c: [1, 0.5, 0.12], big: 0.7, seed: seed + 4 });
  },
};

/** It stays as a Wreck: fire inside it, then smoke, its name stamped on it. */
export function wreckScene(env: BattleEnv, o: { sector: string; actor: Actor; seed: number }): Step {
  const { st } = env;
  let words: Tag | undefined;
  return scene(
    env,
    0.55,
    1.5,
    (t, look) => {
      const p = env.at(o.sector);
      if (look) {
        o.actor.move(look, Math.sin(t * 90) * 0.05 * Math.exp(-t * 9) * p.s, 0.03 * smooth(0, 0.1, t) * Math.exp(-t * 4) * p.s, 1 - 0.07 * Math.exp(-t * 10));
        shove(env, look, p, t / 0.4, 0.12, 3, o.sector);
      }
      st.bit("over", "glow", p.x, p.y, 1.1 * p.s, 1.1 * p.s, [0, 0, 0], 1, { a: 0.55 * swell(t / 1.6, 0.12) });
      blast(st, p, t, { c: [1, 0.45, 0.14], big: 1.05, seed: o.seed, sparks: 26 });
      st.bit("light", "crack", p.x, p.y, p.s, p.s, [1, 0.4, 0.1], 1.4 * Math.exp(-t * 1.9), { seed: o.seed, p: [out(t / 0.18), 0.055, 0, 0.9] });
      shrapnel(st, p, t, { n: 14, c: [0.3, 0.28, 0.32], seed: o.seed, v: 3.2 });
      // A column of smoke leans off in the wind.
      for (let i = 0; i < 9; i++) {
        const u = (t - 0.15 - 0.1 * i) / 1.05;
        if (u <= 0 || u >= 1) continue;
        const r = 0.22 + 0.55 * out(u, 2);
        st.bit("over", "smoke", p.x + (0.55 * u * u + (rnd(o.seed + i) - 0.5) * 0.4) * p.s, p.y - (0.15 + 1.7 * u) * p.s, r * p.s, r * p.s, [0.36, 0.34, 0.35], 0.62 * smooth(0, 0.12, u) * (1 - u), { seed: o.seed + i, t, rot: i, p: [0.55 * u, 1.1 * Math.max(0, 1 - 3 * u), 1.2] });
      }
      const w = clamp((t - 0.08) / 0.12);
      words?.put(p.x, p.y, 1.9 - 0.9 * out(w, 3), w * (1 - smooth(0.45, 0.55, t)));
    },
    { start: () => void (words = tag("WRECK", "wreck", Math.max(13, env.at(o.sector).s * 0.34))), end: () => words?.drop() },
  );
}
