/**
 * The great turns of a game: an Overload begins and ends (Exposure: exposure.ts). Each goes over the whole
 * board. What fills the space round the board meanwhile is phaseSky.ts' work; these run in step with it.
 * Looks only.
 */

import type { Step } from "../anim.js";
import { type BattleEnv, type Spot, WHITE, clamp, gather, mix, motes, out, quake, smooth, sparks, swell } from "./fx.js";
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
