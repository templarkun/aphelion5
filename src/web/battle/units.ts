/**
 * What a unit does by itself (designer 2026-12-25: "unit triggers"): it is revealed, its Alert is
 * resolved, a Sleeper wakes, a Gyro is drained, a Fuse token goes off, an effect fizzles. Each unit type
 * has its own: Sentinels lock and shield, Flares erupt, Sleepers breathe out cold, Gyros spin up, Omega
 * units tear at the Field, the Mecha powers up. Looks only.
 */

import type { FuseKind } from "../../engine/rules.js";
import type { Step } from "../anim.js";
import { type BattleEnv, FLAT, type Spot, WHITE, between, blast, clamp, gather, lightOf, mix, motes, out, quake, rnd, shadow, shove, shrapnel, smoke, smooth, sparks, swell, thud, turnAbout, twice } from "./fx.js";
import { type Actor, type LookOf, scene, tag } from "./scene.js";
import type { Battle, Pic, Rgb } from "./stage.js";

const TAU = Math.PI * 2;

// -- Reveal -------------------------------------------------------------------

const BIG = new Set(["Flare", "Omega"]);
/** Seconds: a big unit strains at its tile first; the tile turns over in the air; it comes down. */
export const REVEAL = { charge: 0.5, turn: 0.42, settle: 0.14, tail: 1.5 };

export interface RevealOpts {
  type: string;
  sector: string;
  /** The tile that comes up, and the Dark tile as it lay there. */
  front: () => Pic | undefined;
  back: () => Pic | undefined;
  /** More tiles lie beneath it. */
  more: boolean;
  /** That tile, where it is known to lie face up (a unit just buried); a Dark one when not given. */
  below?: () => Pic | undefined;
  /** Its own tile is on the board (else `front` is a stand-in and stays until the end of the step). */
  actor: Actor;
  seed: number;
}
export function revealScene(env: BattleEnv, o: RevealOpts): Step {
  const { st } = env;
  const c = lightOf(o.type);
  const pre = BIG.has(o.type) ? REVEAL.charge : 0;
  const land = pre + REVEAL.turn;
  let front: Pic | undefined;
  let back: Pic | undefined;
  return scene(
    env,
    land + REVEAL.settle,
    REVEAL.tail,
    (t, look) => {
      const p = env.at(o.sector);
      const strain = pre ? smooth(0, pre, t) : 0;
      if (look) {
        front ??= o.front();
        back ??= o.back() ?? front;
        o.actor.hide(look);
        if (front && back) {
          const u = clamp((t - pre) / REVEAL.turn);
          // Thrown up, turning over slowly at the top, down hard.
          const turn = u < 1 ? smooth(0.02, 0.86, u) : 1;
          const up = Math.sin(Math.PI * Math.min(1, u ** 0.86)) * (pre ? 1.15 : 0.85) + (u === 0 ? 0.06 * strain : 0);
          const after = t - land;
          const wob = after > 0 ? Math.exp(-after * 26) * Math.sin(after * 60) * 0.05 : 0;
          const a = Math.PI * (1 - turn);
          const jit = pre && u === 0 ? strain * strain * 0.035 : 0;
          const q = twice(turnAbout(1, 0, 0, Math.sin(Math.PI * u) * -0.42 + wob), turnAbout(0, 1, 0, a));
          if (o.more) st.slab({ x: p.x, y: p.y, size: p.s, pattern: 0, top: o.below?.() ?? back, piece: () => ({ d: [0, 0, -0.24], q: FLAT }), fade: 1, lamp: { p: [0, 0, 0.5 + up], c: mix(c, WHITE, 0.2).map((v) => v * 0.1 * Math.sin(Math.PI * u)) as unknown as Rgb } });
          shadow(st, p.x + up * 0.16 * p.s, p.y + up * 0.22 * p.s, p.s * (0.8 + 0.2 * up), 0.5 * clamp(up * 2.4));
          st.slab({
            x: p.x + Math.sin(t * 91) * jit * p.s,
            y: p.y + Math.cos(t * 77) * jit * p.s,
            size: p.s,
            pattern: 0,
            top: front,
            back,
            piece: () => ({ d: [0, 0, up - 0.1 * (1 - Math.cos(a))], q }),
            flash: 0.25 * Math.exp(-Math.max(0, after) * 22) * (after > 0 ? 1 : 0),
            glow: c,
            lamp: { p: [-0.5, -0.6, up + 0.9], c: [c[0] * 0.5 * turn, c[1] * 0.5 * turn, c[2] * 0.5 * turn] },
          });
          if (pre && t < pre + 0.12) {
            // Its light breaks through the Dark tile.
            const k = strain * (1 - smooth(pre, pre + 0.12, t));
            st.bit("light", "crack", p.x, p.y, p.s, p.s, c, 1.5 * k, { seed: o.seed, p: [0.25 + 0.85 * strain, 0.075, 0, 0.9] });
            st.bit("light", "glow", p.x, p.y, 1.6 * p.s, 1.6 * p.s, c, 0.55 * k, { p: [0.5] });
            gather(st, p, t / pre, { n: 46, c, from: 2.6, seed: o.seed, swirl: o.type === "Omega" ? 2.2 : 0.5 });
          }
          // Light spills out from under it as it turns.
          st.bit("under", "glow", p.x, p.y, 1.5 * p.s, 1.5 * p.s, c, 0.5 * Math.sin(Math.PI * u));
        }
        if (pre) quake(env, look, t, t < pre ? 0.012 * strain * strain : 0.05 * Math.exp(-Math.max(0, t - land) * 9) * (t > land ? 1 : 0));
        if (t > land) shove(env, look, p, (t - land) / 0.5, pre ? 0.2 : 0.07, pre ? 5 : 2.4, o.sector);
      }
      const b = t - land;
      if (b <= 0) return;
      thud(st, p, b, pre ? 1.5 : 1, o.seed);
      BURST[o.type]?.(env, p, b, c, o.seed);
    },
  );
}

type Burst = (env: BattleEnv, p: Spot, t: number, c: Rgb, seed: number) => void;

/** Light runs over the sector: along its edge, a band crossing its face. */
function lit(st: Battle, p: Spot, c: Rgb, edge: number, face: number, band = 9, wide = 1): void {
  if (edge + face < 0.004) return;
  st.bit("light", "hex", p.x, p.y, 1.35 * p.s, 1.35 * p.s, c, 1, { p: [edge, face, band, (0.9 / 1.35) * wide] });
}

const BURST: Record<string, Burst> = {
  /** A Bot: its lamps come on, a thin line reads the tile, a few sparks. */
  Bot: ({ st }, p, t, c, seed) => {
    lit(st, p, c, 0.9 * swell(t / 0.6, 0.15), 0.05 * swell(t / 0.4, 0.2), t < 0.42 ? -1.05 + (t / 0.42) * 2.1 : 9);
    sparks(st, p, t, { n: 9, c, seed, from: 0.85, v: 1.6, life: 0.4, size: 0.8 });
  },
  /** A Sentinel: rings of light lock round it, a shield of cells closes and rings once. */
  Sentinel: ({ st }, p, t, c, seed) => {
    const up = smooth(0.04, 0.5, t);
    const off = 1 - smooth(0.75, 1.35, t);
    st.bit("light", "dome", p.x, p.y, 1.36 * p.s, 1.36 * p.s, c, 0.85 * off, { a: 0.6, seed, p: [up, t > 0.5 ? clamp((t - 0.5) / 0.6) : 0, -1.1, 3.2] });
    for (let i = 0; i < 2; i++) {
      const u = clamp((t - 0.08 * i) / 0.4);
      const k = swell(t / (0.75 + 0.15 * i), 0.2);
      st.bit("light", "gear", p.x, p.y, 2.2 * p.s, 2.2 * p.s, c, 1.1 * k, { p: [0.86 - 0.36 * out(u, 4) - 0.07 * i, 0.018, i ? 3 : 6, (i ? -1 : 1) * (1 - out(u, 3)) * 1.4 + 0.25 * i] });
    }
    lit(st, p, c, 1.3 * Math.exp(-Math.max(0, t - 0.4) * 5) * smooth(0.3, 0.42, t), 0);
    sparks(st, p, t - 0.4, { n: 14, c, seed: seed + 3, from: 0.9, v: 2.4, life: 0.5 });
  },
  /** A Flare: the sun breaks out of it. */
  Flare: ({ st }, p, t, c, seed) => {
    blast(st, p, t, { c: [1, 0.55, 0.12], big: 1.35, seed, sparks: 34, smoke: 0.35 });
    st.bit("light", "rays", p.x, p.y, 3.1 * p.s, 3.1 * p.s, [1, 0.62, 0.18], 1.15 * Math.exp(-t * 3.4), { seed, t, rot: t * 0.25, p: [9, 0.1] });
    // Loops of fire thrown out, bending back like prominences.
    for (let i = 0; i < 5; i++) {
      const r1 = rnd(seed + i * 3.1);
      const a0 = ((i + r1) / 5) * TAU;
      const life = 0.8 + 0.4 * rnd(seed + i);
      const q = t / life;
      if (q >= 1) continue;
      for (let j = 0; j < 11; j++) {
        const v = j / 10;
        const arch = Math.sin(Math.PI * v) * (0.75 + 0.55 * r1) * out(q * 1.5, 3);
        const a = a0 + (v - 0.5) * 0.95;
        const d = 0.75 + arch;
        const head = clamp(q * 3.2 - v);
        const r = 0.17 * (0.6 + 0.6 * Math.sin(Math.PI * v)) * (1 - 0.4 * q);
        st.bit("light", "fire", p.x + Math.cos(a) * d * p.s, p.y + Math.sin(a) * d * p.s, r * p.s, r * p.s, [1, 0.5, 0.1], head * (1 - q) * 1.05, { a: 0.1, seed: seed + i * 5 + j, t: t * 4, rot: a, p: [0.15 + 0.5 * q, 1.15 - 0.6 * q] });
      }
    }
    motes(st, p, t - 0.1, { n: 20, c: [1, 0.6, 0.2], seed: seed + 8, wide: 1.2, rise: 1.3, life: 1.2 });
    lit(st, p, c, 1.2 * Math.exp(-t * 2.6), 0.35 * Math.exp(-t * 5));
  },
  /** A Sleeper: cold breath rolls off it, two slow heartbeats of blue. */
  Sleeper: ({ st }, p, t, c, seed) => {
    smoke(st, p, t, { n: 10, c: [0.42, 0.6, 0.86], seed, far: 1.25, big: 0.62, rise: 0.05, life: 1.55, k: 0.36 });
    for (let i = 0; i < 2; i++) {
      const u = (t - 0.05 - i * 0.34) / 0.85;
      if (u > 0 && u < 1) st.bit("light", "ring", p.x, p.y, 1.9 * p.s, 1.9 * p.s, c, 0.75 * (1 - u) ** 1.3, { seed: seed + i, t, p: [0.42 + 0.55 * out(u, 2), 0.05, 0.35, 0.5] });
    }
    lit(st, p, c, 0.9 * (swell((t - 0.02) / 0.5, 0.2) + swell((t - 0.36) / 0.7, 0.2)), 0.12 * swell(t / 1.1, 0.2));
    motes(st, p, t, { n: 18, c: [0.55, 0.78, 1], seed: seed + 4, wide: 0.95, rise: 0.55, life: 1.4, over: 0.5, size: 0.75 });
  },
  /** A Gyro: its rings spin up round it and throw off green sparks. */
  Gyro: ({ st }, p, t, c, seed) => {
    const k = swell(t / 1.25, 0.18);
    const w = 3.2 * out(t / 1.25, 2);
    st.bit("light", "gear", p.x, p.y, 1.75 * p.s, 1.75 * p.s, c, 1.15 * k, { p: [0.62, 0.035, 5, w] });
    st.bit("light", "gear", p.x, p.y, 1.75 * p.s, 1.75 * p.s, mix(c, WHITE, 0.25), 0.9 * k, { p: [0.76, 0.02, 9, -w * 1.3] });
    st.bit("light", "whirl", p.x, p.y, 1.15 * p.s, 1.15 * p.s, c, 0.4 * k, { seed, p: [0.55, 0, -5, 0.4] });
    for (let i = 0; i < 3; i++) sparks(st, { ...p, x: p.x + Math.cos(w * 1.26 + i * 2.094) * 1.08 * p.s, y: p.y + Math.sin(w * 1.26 + i * 2.094) * 1.08 * p.s * p.f }, t - 0.06 - 0.07 * i, { n: 7, c, seed: seed + i * 9, dir: w * 1.26 + i * 2.094 + 1.5, arc: 0.8, v: 3, life: 0.5 });
    lit(st, p, c, 0.8 * k, 0);
  },
  /** An Omega unit: space folds round it; lightning lashes the sectors beside it. */
  Omega: (env, p, t, c, seed) => {
    const { st } = env;
    const w = t / 1.3;
    if (w < 1) {
      const u = out(w, 3);
      st.bit("light", "ring", p.x, p.y, 5.2 * p.s, 5.2 * p.s, c, 1.25 * (1 - w) ** 1.5, { seed, t, p: [0.12 + 0.85 * u, 0.03, 0.8, 0.45] });
      st.bit("light", "whirl", p.x, p.y, 2.5 * p.s, 2.5 * p.s, c, 1.05 * swell(w, 0.12), { seed, rot: t, p: [1.6 - w, 0, 3.4, 0.5] });
    }
    blast(st, p, t, { c, big: 1.25, seed, fire: 0.75, sparks: 30, smoke: 0.5 });
    // Lightning to whatever stands near.
    const near = env
      .keys()
      .map((k) => ({ k, s: env.at(k) }))
      .map((x) => ({ ...x, d: Math.hypot(x.s.x - p.x, x.s.y - p.y) / p.s }))
      .filter((x) => x.d > 1 && x.d < 3.6);
    for (let i = 0; i < 7 && near.length; i++) {
      const born = 0.02 + 0.1 * i;
      const q = (t - born) / 0.26;
      if (q <= 0 || q >= 1) continue;
      const to = near[Math.floor(rnd(seed + i * 7.7) * near.length)]!.s;
      between(st, "bolt", p, to, 0.75 * p.s, mix(c, WHITE, 0.15), 1.25 * (1 - q * q), [clamp(q * 6), 0.75, 0.045, t * 24], seed + i);
      st.bit("light", "glow", to.x, to.y, 0.6 * p.s, 0.6 * p.s, c, 0.9 * (1 - q), { p: [0.8] });
    }
    lit(st, p, c, 1.5 * Math.exp(-t * 2.4), 0.4 * Math.exp(-t * 5));
    motes(st, p, t, { n: 26, c, seed: seed + 5, wide: 1.5, rise: 1, life: 1.5 });
  },
  /** A Mecha: steam out of every joint, its frame lights up. */
  Mecha: ({ st }, p, t, c, seed) => {
    steam(st, p, t, seed);
    lit(st, p, c, 1.1 * swell(t / 0.9, 0.15), 0.1 * swell(t / 0.5, 0.2), t > 0.08 && t < 0.5 ? 1.05 - ((t - 0.08) / 0.42) * 2.1 : 9);
    sparks(st, p, t, { n: 18, c, seed, from: 0.85, v: 2.6, life: 0.55, fall: 2.5 });
  },
};

/** Jets of steam from the six corners. */
export function steam(st: Battle, p: Spot, t: number, seed: number, k = 1): void {
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 6 + (i * Math.PI) / 3;
    for (let j = 0; j < 4; j++) {
      const u = (t - 0.05 * j) / 0.6;
      if (u <= 0 || u >= 1) continue;
      const d = 0.86 + 0.62 * out(u, 3) * (0.6 + 0.4 * rnd(seed + i + j * 3));
      const r = 0.1 + 0.26 * out(u, 2);
      st.bit("over", "smoke", p.x + Math.cos(a) * d * p.s, p.y + (Math.sin(a) * d * p.f - 0.1 * u) * p.s, r * p.s, r * p.s, [0.78, 0.8, 0.84], 0.36 * k * smooth(0, 0.1, u) * (1 - u), { seed: seed + i * 4 + j, t, rot: a, p: [0.75 * u, 0.25 * (1 - u * 3 > 0 ? 1 - u * 3 : 0), 1.3] });
    }
  }
}

// -- An Alert is resolved -------------------------------------------------------

export interface AlertOpts {
  type: string;
  sector: string;
  how: "wake" | "alert" | "drain";
  wreck: boolean;
  actor: Actor;
  /** Drained and gone from the board: its tile comes apart into light. */
  leaves: boolean;
  pic: () => Pic | undefined;
  seed: number;
}
/** Seconds the game waits: the unit gathers itself, then acts. */
export const ALERT = { wreck: 0.4, Bot: 0.4, Sentinel: 0.46, Flare: 0.5, Sleeper: 0.56, Gyro: 0.75, Omega: 0.6, Mecha: 0.4 } as Record<string, number>;

export function alertScene(env: BattleEnv, o: AlertOpts): Step {
  if (o.how === "drain") return drainScene(env, o);
  const { st } = env;
  const c = lightOf(o.type);
  const s = o.wreck ? ALERT.wreck! : (ALERT[o.type] ?? 0.45);
  return scene(env, s, 1, (t, look) => {
    const p = env.at(o.sector);
    if (look) {
      // It draws breath, then kicks.
      const u = t / s;
      const kick = o.wreck ? Math.sin(t * 80) * 0.025 * (1 - u) : 0;
      o.actor.move(look, kick * p.s, 0, 1 - 0.05 * swell(u, 0.35) + 0.1 * swell((u - 0.45) / 0.55, 0.3));
    }
    if (o.wreck) return sputter(st, p, t, o.seed, 1);
    (o.how === "wake" ? ACT.wake! : (ACT[o.type] ?? ACT.Bot!))(env, p, t, c, o.seed);
  });
}

const ACT: Record<string, Burst> = {
  Bot: ({ st }, p, t, c, seed) => {
    lit(st, p, c, 1.2 * swell(t / 0.8, 0.3), 0.12 * swell(t / 0.5, 0.4), t < 0.36 ? 1.05 - (t / 0.36) * 2.1 : 9);
    sparks(st, p, t - 0.3, { n: 12, c, seed, from: 0.8, v: 2.4, life: 0.45 });
  },
  /** Its sights close, its light flares and strikes out. */
  Sentinel: ({ st }, p, t, c, seed) => {
    const u = clamp(t / 0.32);
    const k = 1 - smooth(0.34, 0.62, t);
    st.bit("light", "gear", p.x, p.y, 2.3 * p.s, 2.3 * p.s, c, 1.25 * smooth(0, 0.08, t) * k, { p: [0.92 - 0.47 * out(u, 3), 0.02, 3, 0.9 * (1 - out(u, 3))] });
    st.bit("light", "gear", p.x, p.y, 2.3 * p.s, 2.3 * p.s, mix(c, WHITE, 0.3), smooth(0.05, 0.13, t) * k, { p: [0.8 - 0.4 * out(u, 3), 0.014, 12, -1.5 * (1 - out(u, 3))] });
    const b = t - 0.33;
    st.bit("light", "glow", p.x, p.y, 1.5 * p.s, 1.5 * p.s, c, b < 0 ? 0.5 * u * u : 1.5 * Math.exp(-b * 9), { p: [1] });
    if (b > 0) {
      const w = b / 0.6;
      if (w < 1) st.bit("light", "ring", p.x, p.y, 2.5 * p.s, 2.5 * p.s, c, 1.2 * (1 - w) ** 1.4, { seed, t, p: [0.3 + 0.65 * out(w, 3), 0.035, 0.5, 0.4] });
      sparks(st, p, b, { n: 18, c, seed, from: 0.5, v: 3.6, life: 0.5 });
    }
    lit(st, p, c, b < 0 ? 0.9 * u : 1.4 * Math.exp(-b * 4), 0.2 * (b < 0 ? u : Math.exp(-b * 6)));
  },
  /** Heat wells up in it and breaks out in tongues of fire. */
  Flare: ({ st }, p, t, _c, seed) => {
    const u = clamp(t / 0.34);
    if (t < 0.34) gather(st, p, u, { n: 26, c: [1, 0.6, 0.15], from: 1.7, seed, swirl: 0.6 });
    const b = t - 0.32;
    st.bit("light", "rays", p.x, p.y, 2.6 * p.s, 2.6 * p.s, [1, 0.6, 0.16], b < 0 ? 0.5 * u * u : 1.3 * Math.exp(-b * 4.5), { seed, t, rot: t * 0.6, p: [8, 0.12] });
    if (b > 0) {
      blast(st, p, b, { c: [1, 0.52, 0.1], big: 0.95, seed, sparks: 22, smoke: 0.2 });
      motes(st, p, b, { n: 16, c: [1, 0.6, 0.2], seed: seed + 2, wide: 1, rise: 1.3, life: 0.95 });
    }
    lit(st, p, [1, 0.6, 0.15], b < 0 ? u : 1.3 * Math.exp(-b * 4), 0.3 * (b < 0 ? u : Math.exp(-b * 6)));
  },
  /** A column of cold light stands up out of it, its breath runs over the ground. */
  Sleeper: ({ st }, p, t, c, seed) => {
    const k = smooth(0.05, 0.3, t) * (1 - smooth(0.6, 1.15, t));
    st.bit("light", "pillar", p.x, p.y - 1.05 * p.s, 0.62 * p.s, 1.45 * p.s, c, 1.05 * k, { seed, p: [0.9, 1] });
    st.bit("light", "whirl", p.x, p.y, 1.5 * p.s, 1.5 * p.s, c, 0.95 * swell(t / 1.1, 0.35), { seed, rot: -t, p: [1.1, 0, -2.6, 0.6] });
    for (let i = 0; i < 2; i++) {
      const u = (t - 0.1 - 0.24 * i) / 0.7;
      if (u > 0 && u < 1) st.bit("light", "ring", p.x, p.y, 1.8 * p.s, 1.8 * p.s, c, 0.85 * (1 - u) ** 1.3, { seed: seed + i, t, p: [0.35 + 0.6 * out(u, 2), 0.045, 0.45, 0.5] });
    }
    smoke(st, p, t - 0.1, { n: 8, c: [0.42, 0.6, 0.86], seed, far: 1.15, big: 0.5, rise: 0.05, life: 1.2, k: 0.3 });
    motes(st, p, t, { n: 22, c: [0.6, 0.82, 1], seed, wide: 0.8, rise: 1.7, life: 1, over: 0.4, size: 0.8 });
    lit(st, p, c, 1.1 * swell(t / 1.05, 0.35), 0.15 * swell(t / 0.9, 0.35));
  },
  /** No Dark sector is left: a heartbeat, and it opens its eyes. */
  wake: ({ st }, p, t, c, seed) => {
    const beat = (at: number) => Math.exp(-Math.max(0, t - at) * 8) * (t > at ? 1 : 0);
    const b = beat(0.06) + 1.3 * beat(0.32);
    st.bit("light", "glow", p.x, p.y, 1.35 * p.s, 1.35 * p.s, c, 0.9 * b, { p: [0.7] });
    lit(st, p, c, 1.5 * b, 0.3 * b, t > 0.3 && t < 0.62 ? 0 : 9);
    // An eye of light opens across it.
    const e = smooth(0.32, 0.46, t) * (1 - smooth(0.6, 0.95, t));
    st.bit("light", "glow", p.x, p.y, 0.95 * p.s, 0.95 * p.s * (0.03 + 0.24 * e), mix(c, WHITE, 0.25), 1.35 * e, { p: [0.9] });
    for (const at of [0.06, 0.32]) {
      const u = (t - at) / 0.7;
      if (u > 0 && u < 1) st.bit("light", "ring", p.x, p.y, 2.1 * p.s, 2.1 * p.s, c, (at > 0.1 ? 1.1 : 0.6) * (1 - u) ** 1.4, { seed: seed + at, t, p: [0.36 + 0.6 * out(u, 3), 0.04, 0.4, 0.5] });
    }
    smoke(st, p, t - 0.3, { n: 9, c: [0.42, 0.6, 0.86], seed, far: 1.3, big: 0.55, rise: 0.02, life: 1.3, k: 0.34 });
  },
  /** Space turns round it; lightning crawls over the ground. */
  Omega: (env, p, t, c, seed) => {
    const { st } = env;
    const u = clamp(t / 0.42);
    if (t < 0.42) gather(st, p, u, { n: 40, c, from: 2.7, seed, swirl: 2.6 });
    st.bit("light", "whirl", p.x, p.y, 2.2 * p.s, 2.2 * p.s, c, 1.05 * swell(t / 1.2, 0.35), { a: 0.4, seed, rot: t, p: [1.7, 0, 4, 0.5] });
    const b = t - 0.42;
    if (b > 0) {
      const w = b / 0.8;
      if (w < 1) st.bit("light", "ring", p.x, p.y, 3.4 * p.s, 3.4 * p.s, c, 1.3 * (1 - w) ** 1.5, { seed, t, p: [0.2 + 0.76 * out(w, 3), 0.03, 0.7, 0.5] });
      st.bit("light", "glow", p.x, p.y, 1.8 * p.s, 1.8 * p.s, mix(c, WHITE, 0.3), 1.5 * Math.exp(-b * 9), { p: [1.2] });
      sparks(st, p, b, { n: 26, c, seed, v: 4.6, life: 0.6 });
    }
    for (let i = 0; i < 6; i++) {
      const q = (t - 0.14 - 0.09 * i) / 0.24;
      if (q <= 0 || q >= 1) continue;
      const a = rnd(seed + i * 3.3) * TAU;
      const d = 1.2 + 0.7 * rnd(seed + i);
      between(st, "bolt", p, { x: p.x + Math.cos(a) * d * p.s, y: p.y + Math.sin(a) * d * p.s * p.f }, 0.55 * p.s, mix(c, WHITE, 0.15), 1.1 * (1 - q * q), [clamp(q * 5), 0.8, 0.05, t * 24], seed + i);
    }
    lit(st, p, c, b < 0 ? 1.1 * u : 1.5 * Math.exp(-b * 3.4), 0.3 * (b < 0 ? u : Math.exp(-b * 6)));
  },
  Mecha: ({ st }, p, t, c, seed) => {
    steam(st, p, t, seed, 0.8);
    lit(st, p, c, 1.2 * swell(t / 0.8, 0.3), 0.15 * swell(t / 0.5, 0.35), t < 0.36 ? 1.05 - (t / 0.36) * 2.1 : 9);
    sparks(st, p, t - 0.25, { n: 14, c, seed, from: 0.8, v: 2.8, life: 0.5 });
  },
};

/** A Wreck's last fire: it catches twice, coughs smoke. */
function sputter(st: Battle, p: Spot, t: number, seed: number, k: number): void {
  const fire = (Math.exp(-Math.max(0, t - 0.04) * 16) + 0.8 * Math.exp(-Math.max(0, t - 0.2) * 12) * (t > 0.2 ? 1 : 0)) * (t > 0.04 ? 1 : 0);
  st.bit("light", "glow", p.x, p.y, 0.95 * p.s, 0.95 * p.s, [1, 0.45, 0.12], 0.9 * fire * k, { p: [0.8] });
  st.bit("light", "crack", p.x, p.y, p.s, p.s, [1, 0.4, 0.1], 1.2 * k * smooth(0, 0.1, t) * (1 - smooth(0.4, 1.1, t)), { seed, p: [0.9, 0.05, 0, 0.9] });
  for (const at of [0.04, 0.2]) sparks(st, p, t - at, { n: 11, c: [1, 0.55, 0.16], seed: seed + at * 50, dir: -Math.PI / 2, arc: 2.4, v: 2.7, fall: 6, life: 0.55 });
  smoke(st, p, t - 0.08, { n: 7, c: [0.2, 0.2, 0.22], seed, far: 0.45, big: 0.55, rise: 0.9, life: 1.25, k: 0.6 * k, lit: 0.6 });
}

// -- A Gyro is drained ------------------------------------------------------------

export const DRAIN = { spin: 0.55, end: 0.8 };
function drainScene(env: BattleEnv, o: AlertOpts): Step {
  const { st } = env;
  const c = lightOf("Gyro");
  let pic: Pic | undefined;
  return scene(env, DRAIN.end, 0.9, (t, look) => {
    const p = env.at(o.sector);
    const u = clamp(t / DRAIN.spin);
    const spin = u * u * 9;
    if (look) {
      const lift = 0.35 * smooth(0, 0.4, t);
      if (o.leaves) {
        pic ??= o.pic();
        if (pic) {
          o.actor.hide(look);
          const gone = clamp((t - DRAIN.spin) / (DRAIN.end - DRAIN.spin));
          shadow(st, p.x + lift * 0.15 * p.s, p.y + lift * 0.2 * p.s, p.s * 0.95, 0.45 * lift * 2 * (1 - gone));
          st.slab({ x: p.x, y: p.y, size: p.s, pattern: 0, top: pic, piece: () => ({ d: [0, 0, lift + gone * 0.5], q: turnAbout(0, 0, 1, spin), s: 1 - 0.25 * gone }), burn: gone, glow: c, seed: rnd(o.seed), flash: 0.25 * u * u, lamp: { p: [0, 0, 1], c: [c[0] * u, c[1] * u, c[2] * u] } });
        }
      } else o.actor.move(look, 0, 0, 1 + 0.08 * swell(t / DRAIN.end, 0.6));
    }
    const k = smooth(0, 0.12, t) * (1 - smooth(DRAIN.spin, DRAIN.end + 0.25, t));
    st.bit("light", "gear", p.x, p.y, 1.8 * p.s, 1.8 * p.s, c, 1.15 * k, { p: [0.66 - 0.1 * u, 0.034, 5, spin * 0.6] });
    st.bit("light", "gear", p.x, p.y, 1.8 * p.s, 1.8 * p.s, mix(c, WHITE, 0.3), 0.85 * k, { p: [0.8 - 0.16 * u, 0.018, 9, -spin * 0.85] });
    if (t < DRAIN.spin) gather(st, p, u, { n: 34, c, from: 2, seed: o.seed, swirl: 2.8 });
    st.bit("light", "glow", p.x, p.y, (0.8 + 0.7 * u) * p.s, (0.8 + 0.7 * u) * p.s, c, 0.75 * u * u * k, { p: [0.9] });
    // Let go: its energy stands up in a shaft and is off.
    const b = t - DRAIN.spin;
    if (b > 0) {
      const f = Math.exp(-b * 4.5);
      st.bit("light", "pillar", p.x, p.y - 1.5 * p.s, (0.62 - 0.4 * clamp(b / 0.7)) * p.s, 1.9 * p.s, c, 1.7 * f, { seed: o.seed, p: [2.6, 1] });
      st.bit("light", "glow", p.x, p.y, 1.5 * p.s, 1.5 * p.s, mix(c, WHITE, 0.3), 1.6 * Math.exp(-b * 11), { p: [1.2] });
      const w = b / 0.55;
      if (w < 1) st.bit("light", "ring", p.x, p.y, 2.1 * p.s, 2.1 * p.s, c, 1.1 * (1 - w) ** 1.4, { seed: o.seed, t, p: [0.25 + 0.7 * out(w, 3), 0.045, 0.6, 0.5] });
      motes(st, p, b, { n: 30, c, seed: o.seed + 1, wide: 0.7, rise: 2.7, life: 0.9, over: 0.25 });
      sparks(st, p, b, { n: 14, c, seed: o.seed, v: 3.6, life: 0.5 });
    }
  });
}

// -- Fuse tokens go off -------------------------------------------------------------

const FUSE: Record<FuseKind, Rgb> = { tick: [1, 0.72, 0.12], mortar: [1, 0.4, 0.12], feedback: [1, 0.16, 0.2] } as Record<FuseKind, Rgb>;
/** Seconds: the spark runs round and in, then it blows. */
export const FUSE_AT = 0.34;
export function fuseScene(env: BattleEnv, o: { sector: string; kind: FuseKind; actor: Actor; seed: number }): Step {
  const { st } = env;
  const c = FUSE[o.kind] ?? FUSE.tick;
  return scene(env, FUSE_AT + 0.1, 1.1, (t, look) => {
    const p = env.at(o.sector);
    const u = clamp(t / FUSE_AT);
    if (t < FUSE_AT) {
      // The spark runs in along a spiral, faster and faster, dragging sparks behind it.
      const at = (q: number) => {
        const a = -Math.PI / 2 + q * q * 9;
        const d = 0.82 * (1 - q ** 1.6);
        return { x: p.x + Math.cos(a) * d * p.s, y: p.y + Math.sin(a) * d * p.s * p.f };
      };
      for (let i = 0; i < 16; i++) {
        const q = u - i * 0.018;
        if (q <= 0) break;
        const s = at(q);
        const r = (0.12 - i * 0.0055) * p.s;
        st.bit("light", "glow", s.x, s.y, r * 1.6, r * 1.6, mix(c, WHITE, i < 2 ? 0.7 : 0), 1.3 * (1 - i / 16), { p: [i < 2 ? 1 : 0.2] });
      }
      const h = at(u);
      sparks(st, { ...p, ...h }, (t * 7) % 0.3, { n: 7, c, seed: o.seed + Math.floor(t * 23), v: 2, life: 0.3, from: 0.02, size: 0.7 });
      st.bit("light", "crack", p.x, p.y, p.s, p.s, c, 1.1 * u * u, { seed: o.seed, p: [u, 0.05, 0, 0.9] });
      if (look) o.actor.move(look, Math.sin(t * 95) * 0.03 * u * p.s, Math.cos(t * 83) * 0.02 * u * p.s, 1 - 0.05 * u);
      return;
    }
    const b = t - FUSE_AT;
    if (look) {
      o.actor.move(look, 0, 0, 1 + 0.12 * Math.exp(-b * 14));
      shove(env, look, p, b / 0.4, 0.16, 2.6, o.sector);
    }
    blast(st, p, b, { c, big: o.kind === "tick" ? 1.05 : 0.9, seed: o.seed, sparks: 24 });
    shrapnel(st, p, b, { n: 9, c: [0.5, 0.46, 0.42], seed: o.seed, v: 2.4 });
  });
}

// -- Nothing comes of it --------------------------------------------------------------

export function fizzleScene(env: BattleEnv, o: { sector: string; type: string; seed: number; actor: Actor }): Step {
  const { st } = env;
  let words: ReturnType<typeof tag> | undefined;
  return scene(
    env,
    0.75,
    0.7,
    (t, look) => {
      const p = env.at(o.sector);
      if (look) o.actor.move(look, Math.sin(t * 70) * 0.02 * Math.exp(-t * 5) * p.s, 0, 1 - 0.03 * swell(t / 0.75, 0.2));
      sputter(st, p, t, o.seed, 0.62);
      words?.put(p.x, p.y - (0.62 + 0.16 * out(t / 0.75)) * p.s, 1, t < 0.14 ? t / 0.14 : 1 - smooth(0.55, 0.74, t));
    },
    { start: () => void (words = tag("no effect", "dim", Math.max(12, env.at(o.sector).s * 0.3))), end: () => words?.drop() },
  );
}
export type { LookOf };
