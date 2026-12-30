/**
 * The great turns of a game: an Overload begins and ends, Exposure (9.3 step 2). Each goes over the whole
 * board. What fills the space round the board meanwhile is phaseSky.ts' work; these run in step with it.
 * Looks only.
 */

import type { Exposure } from "../features.js";
import type { Step } from "../anim.js";
import { type BattleEnv, type Spot, WHITE, between, blast, clamp, gather, mix, motes, out, quake, rnd, smooth, sparks, swell } from "./fx.js";
import { scene } from "./scene.js";
import type { Rgb } from "./stage.js";

const HOT: Rgb = [1, 0.26, 0.07];
const GOLD: Rgb = [1, 0.62, 0.2];
const CALM: Rgb = [0.35, 0.78, 1];

/** The board's middle on the page, and how far the outermost sector is from it (px). */
function board(env: BattleEnv): { c: Spot; r: number; all: { k: string; p: Spot; d: number }[] } {
  const ps = env.keys().map((k) => ({ k, p: env.at(k) }));
  const n = Math.max(1, ps.length);
  const c: Spot = { x: ps.reduce((a, q) => a + q.p.x, 0) / n, y: ps.reduce((a, q) => a + q.p.y, 0) / n, s: ps.reduce((a, q) => a + q.p.s, 0) / n || 40, f: ps[0]?.p.f ?? 1 };
  const all = ps.map((q) => ({ ...q, d: Math.hypot(q.p.x - c.x, (q.p.y - c.y) / c.f) }));
  return { c, r: Math.max(c.s, ...all.map((q) => q.d)), all };
}

/** Seconds: the Overload's front goes in over the board from its edge; the end blows it off from the middle. */
export const OVERLOAD = { hush: 0.22, cross: 0.55, start: 0.95, end: 0.85, tail: 1.4 };

export function overloadScene(env: BattleEnv, how: "start" | "end", o: { seed: number; start?: () => void; end?: () => void } = { seed: 1 }): Step {
  const { st } = env;
  const s = how === "start" ? OVERLOAD.start : OVERLOAD.end;
  return scene(
    env,
    s,
    OVERLOAD.tail,
    (t, look) => {
      const { c, r, all } = board(env);
      const far = r + c.s;
      if (how === "start") {
        const t1 = t - OVERLOAD.hush;
        // For a moment everything holds its breath: the light goes out of the board.
        const dim = smooth(0, OVERLOAD.hush, t) * (1 - smooth(0, 0.3, t1));
        for (const q of all) if (dim > 0.01) st.bit("over", "hex", q.p.x, q.p.y, 1.35 * q.p.s, 1.35 * q.p.s, [0, 0, 0.02], 1, { a: 0.55 * dim, p: [0, 1, 9, 0.9 / 1.35] });
        // Then the front crosses it, sector after sector, from the edge to the middle.
        for (const [i, q] of all.entries()) {
          const at = OVERLOAD.cross * (1 - q.d / far);
          const u = t1 - at;
          if (u <= 0) continue;
          const k = Math.exp(-u * 4.2);
          st.bit("light", "hex", q.p.x, q.p.y, 1.35 * q.p.s, 1.35 * q.p.s, mix(HOT, GOLD, Math.exp(-u * 14)), 1, { p: [2.1 * k, 0.55 * Math.exp(-u * 7), 9, 0.9 / 1.35] });
          st.bit("light", "crack", q.p.x, q.p.y, q.p.s, q.p.s, HOT, 0.85 * Math.exp(-u * 3.2), { seed: o.seed + i, p: [out(u / 0.3) * 0.8, 0.04, 0, 0.9] });
          if (i % 2 === 0) sparks(st, q.p, u, { n: 7, c: HOT, seed: o.seed + i * 5, v: 3, life: 0.6, from: 0.7, fall: -2.4 });
          if (look) {
            // Each tile is thrown up by it.
            const l = look(q.k);
            const hop = Math.sin(Math.PI * clamp(u / 0.34)) * (1 - clamp(u / 0.34) * 0.3);
            l.dy -= 0.13 * hop * q.p.s;
            l.scale *= 1 + 0.05 * hop;
          }
        }
        // It meets in the middle and beats once.
        const b = t1 - OVERLOAD.cross;
        if (t1 > 0 && b < 0) gather(st, c, t1 / OVERLOAD.cross, { n: 46, c: HOT, from: far / c.s, seed: o.seed, swirl: 0.8 });
        if (b > 0) {
          const g = Math.exp(-b * 6);
          st.bit("light", "glow", c.x, c.y, 2.4 * c.s, 2.4 * c.s * c.f, GOLD, 1.25 * g, { p: [0.8] });
          const u = b / 0.95;
          if (u < 1) st.bit("light", "ring", c.x, c.y, far * 1.5, far * 1.5, HOT, 1.1 * (1 - u) ** 1.6, { seed: o.seed, t, p: [0.05 + 0.92 * out(u, 2.4), 0.05, 0.85, 0.35] });
          motes(st, { ...c, s: far * 0.8 }, b, { n: 40, c: HOT, seed: o.seed + 3, wide: 1.1, rise: 0.5, life: 1.3 });
        }
        if (look) quake(env, look, t, 0.03 * smooth(0, 0.3, t1) * (1 - smooth(0.5, 0.73, t1)));
      } else {
        // Let go from the middle: a clean front runs out over the board and takes the fire with it.
        const v = out(t / 0.8, 1.7) * far * 1.25;
        st.bit("light", "glow", c.x, c.y, 2.2 * c.s, 2.2 * c.s * c.f, CALM, 1.2 * Math.exp(-t * 7), { p: [0.9] });
        const u = t / 1.05;
        if (u < 1) st.bit("light", "ring", c.x, c.y, far * 1.6, far * 1.6, CALM, 1.15 * (1 - u) ** 1.3, { seed: o.seed, t, p: [Math.min(0.97, 0.04 + v / (far * 1.6)), 0.035, 0.5, 0.45] });
        for (const [i, q] of all.entries()) {
          const w = v - q.d;
          const since = w / (far * 1.6);
          const k = w > 0 ? Math.exp(-since * 7) : 0;
          const red = (w > 0 ? 0 : 0.6) * swell(t / 1, 0.12);
          if (red > 0.01) st.bit("light", "hex", q.p.x, q.p.y, 1.35 * q.p.s, 1.35 * q.p.s, HOT, 1, { p: [1.2 * red, 0.1 * red, 9, 0.9 / 1.35] });
          if (k > 0.01 && t < s + 0.6) {
            st.bit("light", "hex", q.p.x, q.p.y, 1.35 * q.p.s, 1.35 * q.p.s, mix(CALM, WHITE, 0.2), 1, { p: [1.7 * k * (1 - smooth(s, s + 0.6, t)), 0.35 * k * (1 - smooth(s, s + 0.6, t)), 9, 0.9 / 1.35] });
            if (look) look(q.k).scale *= 1 + 0.035 * k * Math.sin(Math.min(1, since * 6) * Math.PI);
          }
          // Embers it blew off drift away and die.
          if (i % 2 === 0 && w > 0) motes(st, q.p, t - 0.12 - 0.45 * (q.d / far), { n: 6, c: i % 4 ? GOLD : CALM, seed: o.seed + i * 3, wide: 0.8, rise: 1.1, life: 1.1 });
        }
        if (look) quake(env, look, t, 0.022 * Math.exp(-t * 8));
      }
    },
    { ...(o.start ? { start: o.start } : {}), ...(o.end ? { end: o.end } : {}) },
  );
}

// -- Exposure (9.3 step 2): every unit alone on its sector plate takes 1 damage --------------------

/** Seconds until it strikes them, by the look chosen (features.ts `exposure`). */
export const EXPOSURE: Record<Exposure, (n: number) => number> = { strike: () => 1.35, drain: () => 1.35, chain: (n) => Math.min(1.7, 0.35 + 0.24 * n), nova: () => 0.95, surge: () => 1.05 };

export interface ExposureOpts {
  /** The End the Overload button on the page. */
  from: () => { x: number; y: number; r: number } | undefined;
  keys: string[];
  /** The order the chain runs in (exposureFx.ts `chainOrder`). */
  order: (from: { x: number; y: number }, to: { x: number; y: number }[]) => number[];
  seed: number;
}
export function exposureScene(env: BattleEnv, how: Exposure, o: ExposureOpts): Step {
  const { st } = env;
  const T = EXPOSURE[how](o.keys.length);
  let chain: number[] | undefined;
  return scene(env, T, 1.1, (t, look) => {
    const ps = o.keys.map((k) => env.at(k));
    const n = ps.length || 1;
    const mid = { x: ps.reduce((a, p) => a + p.x, 0) / n, y: ps.reduce((a, p) => a + p.y, 0) / n };
    const a = o.from() ?? { x: mid.x, y: mid.y - 3 * (ps[0]?.s ?? 40), r: 30 };
    const b = t - T;
    const heart = (k: number) => {
      st.bit("light", "glow", a.x, a.y, a.r * 2.1, a.r * 2.1, HOT, 1.1 * k, { p: [0.8] });
      st.bit("light", "whirl", a.x, a.y, a.r * 1.7, a.r * 1.7, GOLD, 0.8 * k, { up: true, a: 0.2, seed: o.seed, rot: t * 3, p: [1.5, 0, 6, 0.4] });
    };
    const charge = (p: Spot, i: number, k: number) => {
      if (k <= 0) return;
      st.bit("light", "hex", p.x, p.y, 1.35 * p.s, 1.35 * p.s, HOT, 1, { p: [1.7 * k, 0.4 * k, 9, 0.9 / 1.35] });
      st.bit("light", "crack", p.x, p.y, p.s, p.s, GOLD, 0.95 * k, { seed: o.seed + i, p: [k * 0.85, 0.045, 0, 0.9] });
    };
    const burst = (p: Spot, i: number, u: number) => {
      if (u <= 0) return;
      blast(st, p, u, { c: HOT, big: 0.85, seed: o.seed + i * 7, sparks: 16, smoke: 0.4, fire: 0.7 });
    };
    if (how === "strike") {
      heart(smooth(0, 0.25, t) * (1 - smooth(T, T + 0.3, t)));
      ps.forEach((p, i) => {
        const go = smooth(0.12, 0.42, t);
        const k = smooth(0.1, 0.35, t) * (1 - smooth(T, T + 0.3, t));
        const bend = (rnd(o.seed + i) - 0.5) * 0.5;
        // A steady stream: a churned beam and a crowd of particles running along a bow.
        const c = { x: (a.x + p.x) / 2 - (p.y - a.y) * bend, y: (a.y + p.y) / 2 + (p.x - a.x) * bend };
        const at = (q: number) => ({ x: (1 - q) ** 2 * a.x + 2 * q * (1 - q) * c.x + q * q * p.x, y: (1 - q) ** 2 * a.y + 2 * q * (1 - q) * c.y + q * q * p.y });
        for (let j = 0; j < 6; j++) if (j / 6 < go) between(st, "beam", at(j / 6), at(Math.min(go, (j + 1.15) / 6)), 0.2 * p.s, HOT, 0.75 * k, [0, 1, 0.8, 4], o.seed + i);
        for (let j = 0; j < 26; j++) {
          const q = (j / 26 + t * 1.5 + rnd(i * 7 + j) * 0.05) % 1;
          if (q > go) continue;
          const g = at(q);
          const off = (rnd(j * 3 + i) - 0.5) * 0.55 * p.s * Math.sin(Math.PI * q);
          st.bit("light", "glow", g.x + off, g.y + off * 0.6, 0.1 * p.s, 0.1 * p.s, j % 4 ? GOLD : WHITE, 1.2 * k, { p: [1] });
        }
        charge(p, i, smooth(0.35, T, t) * (1 - smooth(T, T + 0.4, t)));
        burst(p, i, b);
      });
    } else if (how === "drain") {
      ps.forEach((p, i) => {
        const k = smooth(0, 0.25, t) * (1 - smooth(T - 0.1, T + 0.15, t));
        // Its light is drawn out of it, curling, into the button; it goes dark.
        const dark = smooth(0.1, T, t) * (1 - smooth(T, T + 0.35, t));
        if (dark > 0) st.bit("over", "hex", p.x, p.y, 1.35 * p.s, 1.35 * p.s, [0, 0, 0.03], 1, { a: 0.6 * dark, p: [0, 1, 9, 0.9 / 1.35] });
        for (let j = 0; j < 44; j++) {
          const q = (j / 44 + t * 1.15 + rnd(i * 5 + j) * 0.1) % 1;
          if (t < 0.5 && q > t * 2) continue;
          const g = q ** 1.6;
          const sw = Math.sin(q * 7 + j * 2.4 + i) * (1 - q) * 0.7 * p.s;
          const an = Math.atan2(a.y - p.y, a.x - p.x);
          st.bit("light", "streak", p.x + (a.x - p.x) * g - Math.sin(an) * sw, p.y + (a.y - p.y) * g + Math.cos(an) * sw, (0.12 + 0.35 * q) * p.s, 0.06 * p.s, j % 5 ? HOT : [0.7, 0.45, 1], 1.35 * k * Math.sin(Math.PI * Math.min(1, q + 0.12)), { rot: an });
        }
        const u = b / 0.5;
        // What is left of it falls in on the unit: a soft closing haze and motes, no bare circle.
        if (b > 0 && u < 1) {
          const r = 0.95 * (1 - out(u, 2));
          st.bit("light", "ring", p.x, p.y, 1.5 * p.s, 1.5 * p.s, HOT, 0.3 * (1 - u), { seed: i, t, p: [Math.max(0.1, r * 0.7), 0.16, 0.5, 0.6] });
          for (let j = 0; j < 26; j++) {
            const an = j * 2.4 + i;
            const d = (r + 0.25 * rnd(i * 9 + j) * (1 - u)) * p.s;
            st.bit("light", "streak", p.x + Math.cos(an) * d, p.y + Math.sin(an) * d, 0.3 * p.s, 0.06 * p.s, j % 4 ? HOT : [0.7, 0.45, 1], 1.2 * (1 - u), { rot: an });
          }
        }
        burst(p, i, b - 0.03);
      });
      heart(smooth(0, T, t) * 1.4 * (1 - smooth(T, T + 0.45, t)));
    } else if (how === "chain") {
      chain ??= o.order(a, ps);
      heart(swell(t / 0.8, 0.15));
      let prev: { x: number; y: number } = a;
      chain.forEach((i, j) => {
        const p = ps[i];
        if (!p) return;
        const at = 0.18 + ((T - 0.2) * j) / Math.max(1, chain!.length);
        const u = t - at;
        if (u > 0) {
          const k = Math.exp(-u * 3.4) * (0.75 + 0.25 * Math.sin(t * 80 + j));
          if (k > 0.03) for (let m = 0; m < 2; m++) between(st, "bolt", prev, p, (0.85 - 0.3 * m) * p.s, m ? WHITE : [1, 0.5, 0.3], (m ? 0.6 : 1.3) * k, [clamp(u / 0.09), 0.7, m ? 0.03 : 0.06, t * 26 + j * 3], o.seed + j * 5 + m);
          charge(p, i, Math.exp(-u * 1.6) * 0.9 * (1 - smooth(T, T + 0.5, t)));
          sparks(st, p, u, { n: 16, c: GOLD, seed: o.seed + j * 3, v: 4, life: 0.5 });
        }
        prev = p;
      });
      ps.forEach((p, i) => burst(p, i, b));
    } else if (how === "nova") {
      const far = Math.max(60, ...ps.map((p) => Math.hypot(p.x - a.x, p.y - a.y)));
      const v = out(t / T, 1.4) * far;
      heart(Math.exp(-t * 2.5));
      const R = far * 1.35;
      st.bit("light", "ring", a.x, a.y, R, R, HOT, 1.25 * (1 - smooth(T * 0.8, T + 0.35, t)), { seed: o.seed, t, p: [Math.max(0.03, v / R), 0.035, 0.7, 0.3] });
      for (let j = 0; j < 90; j++) {
        const an = j * 0.0698 + rnd(j) * 0.05;
        const d = v * (0.97 + 0.05 * rnd(j + 9)) - rnd(j + 31) * 26;
        if (d > 0) st.bit("light", "glow", a.x + Math.cos(an) * d, a.y + Math.sin(an) * d, 4.5, 4.5, j % 3 ? GOLD : WHITE, 1.1 * (1 - smooth(T, T + 0.3, t)), { p: [0.9] });
      }
      ps.forEach((p, i) => {
        const w = v - Math.hypot(p.x - a.x, p.y - a.y);
        if (w > 0 && b < 0.4) charge(p, i, Math.min(1, w / (0.8 * p.s)) * (1 - smooth(T, T + 0.4, t)));
        burst(p, i, b);
      });
    } else {
      // The plate itself is alight: energy runs to it along the ground and rises through the unit.
      heart(smooth(0, 0.2, t) * (1 - smooth(T - 0.2, T + 0.2, t)));
      ps.forEach((p, i) => {
        const go = smooth(0.08, 0.5, t);
        const k = smooth(0.05, 0.2, t) * (1 - smooth(T - 0.1, T + 0.2, t));
        between(st, "bolt", a, p, 0.4 * p.s, GOLD, 0.7 * k, [go, 0.35, 0.05, t * 9 + i], o.seed + i);
        const c = smooth(0.4, T, t) * (1 - smooth(T, T + 0.45, t));
        if (c > 0) {
          for (let j = 0; j < 3; j++) st.bit("light", "ring", p.x, p.y, 1.25 * p.s, 1.25 * p.s, HOT, 0.75 * c, { seed: i + j, t, p: [0.75 + 0.06 * Math.sin(t * 14 + j * 2), 0.06, 0.6, 0.15] });
          st.bit("light", "pillar", p.x, p.y - 0.55 * p.s, 0.75 * p.s, 1.15 * p.s, HOT, 0.95 * c, { seed: i, p: [2.4, 0.9] });
          motes(st, p, (t - 0.4) % 0.7, { n: 14, c: GOLD, seed: o.seed + i + Math.floor((t - 0.4) / 0.7), wide: 0.9, rise: 1.6, life: 0.7 });
        }
        charge(p, i, c * 0.8);
        burst(p, i, b);
      });
    }
    if (look && b <= 0) for (const k of o.keys) look(k).dx += Math.sin(t * 70 + k.length * 3) * 0.022 * smooth(T * 0.4, T, t) * env.at(k).s;
  });
}
