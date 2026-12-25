/**
 * The three Beta kills in high detail (designer 2026-12-25: "beta 6-7s ... even better" than Alpha):
 * a bigger body, the sectors round it in the fight, a blow that crosses the whole Field. Each keeps the
 * idea and the name of its first version (breachFx.ts, barrageFx.ts, cryoFx.ts). A Beta leaves no Wreck.
 */

import { playBarrageShell, playBetaDetonation, playBetaSurge, playCryoFreeze, playIceCrack, playIceShatter, playOrbitalLance, playShieldBreak, playTargetLock, playVoidCollapse } from "../../briefing/soundHooks.js";
import { add, air, at, board, clamp, clock, DARK, ease, easeOut, FIRE, flatPanel, fly, heartLight, ICE, inflow, domeCells, lean, leave, len, lerp, lightning, MAGENTA, mix3, mul, plume, pulse, ring, rng, seg, shakeOf, smooth, spin, sparks, stand, standing, sub, TAU, unit, upTo, VIOLET, WHITE, type Film, type Shot, type Tile, type V3 } from "./film.js";
import { bevel, MAT, moved, prism } from "./solid.js";

/** The sectors that touch the Beta's own. */
const near = (tiles: readonly Tile[]) => tiles.filter((t) => t.d > 0.5 && t.d < 2.2);
/** A great blast of fire: three bodies of it, sparks, two rings, the light. */
function blast(s: Shot, since: number, o: { y: number; size: number; tint: V3; seed: number; k?: number }): void {
  const L = s.look;
  const { y, size: z, tint } = o;
  const e = easeOut(clamp(since / 1.2));
  const hot = Math.exp(-since * 1.5) * (o.k ?? 1);
  L.vols.push(
    { c: [0, y + since * 0.5, 0], r: z * (0.5 + 1.0 * e), stretch: [1, 0.95, 1], gone: clamp(since / 2.1), heat: 1.15 * hot, thick: 1.4, tint, smoke: [0.085, 0.07, 0.075], rise: since * 0.32 },
    { c: [0, 0.12, 0], r: z * (0.6 + 2.1 * e), stretch: [1.25, 0.3, 1.25], gone: clamp(since / 1.7), heat: 0.85 * Math.exp(-since * 2.2), thick: 1.1, tint, smoke: [0.08, 0.068, 0.075] },
  );
}

/** Beta Breach: its core runs wild; three surges throw its shields open, it falls into itself, holds its breath, and goes up. */
const betaBreach: Film = {
  id: "betaBreach",
  title: "Beta down",
  omega: "Beta",
  times: { total: 6.8, strike: 3.42, label: 4.75, count: 5.2, back: [5.85, 6.8] },
  cam: [
    { t: 0.9, look: [0, 0.8, 0], az: -30, el: 24, far: 6.0 },
    { t: 2.3, look: [0, 0.95, 0], az: 6, el: 12, far: 4.3 },
    { t: 3.3, look: [0, 0.85, 0], az: 26, el: 9, far: 3.4 },
    { t: 3.75, look: [0, 1.0, 0], az: 34, el: 10, far: 6.2 },
    { t: 4.7, look: [0, 0.9, 0], az: 54, el: 17, far: 7.4 },
    { t: 5.8, look: [0, 0.3, 0], az: 70, el: 36, far: 7.6 },
  ],
  sounds: (c) => {
    if (c(0.8)) playTargetLock();
    [1.2, 1.75, 2.25].forEach((x, i) => c(x) && playBetaSurge(i));
    if (c(2.75)) playVoidCollapse();
    if (c(3.38)) playBetaDetonation();
  },
  make(set) {
    const { b, body, tiles } = set;
    const SURGE = [1.2, 1.75, 2.25];
    const B = 3.42;
    const six = near(tiles);
    const burst = set.bake(body.ids, {
      v: (c, _i, R) => {
        const d = unit(sub(c, [0, 0.55, 0]));
        const v = 3.2 + 5.5 * R() * R();
        return [d[0] * v, d[1] * v * 0.8 + 1.6 + 1.8 * R(), d[2] * v];
      },
      g: 4.6,
      drag: 0.42,
      seconds: 4,
      bounce: 0.3,
    }, (id) => standing(set, id, B));
    const run = clock([[B, 1.6], [B + 0.1, 0.32], [B + 0.75, 0.30], [B + 1.1, 1.3], [5.8, 1.3]]);
    const COL = mix3(MAGENTA, VIOLET, 0.35);
    return (s) => {
      const { t, look: L } = s;
      const since = run(t);
      const throb = SURGE.reduce((a, x, i) => a + pulse(t, x, 0.07, 0.2) * (0.6 + 0.25 * i), 0);
      const wild = smooth(0.9, 2.5, t);
      const fall = ease(seg(t, 2.62, 3.12));
      const hold = smooth(3.0, 3.14, t) * (t < B ? 1 : 0);
      const lit = pulse(t, B, 0.03, 0.42);
      const glow = Math.exp(-(t - B) * 0.8);
      L.veinCol = mix3(VIOLET, MAGENTA, wild);
      L.rayCol = t < B ? COL : FIRE;
      L.eye = body.heart;
      L.scorch = [0, 0, 1.7] as unknown as typeof L.scorch;
      L.scorchK = smooth(B, B + 0.25, t) * (1 - leave(t, 5.95));
      const home = 1 - ease(seg(t, 5.05, 5.8));
      board(s, [...SURGE.map((x, i) => ({ at: x, speed: 7, amp: 0.10 + 0.05 * i })), { at: B, speed: 6.5, amp: 0.5 }], (tl) => {
        if (tl.d < 0.1) return { heat: t < B ? 0.5 * throb + 0.35 * wild : 1.15 * glow, d: [0, t > B ? -0.10 * home * smooth(B, B + 0.1, t) : 0.05 * fall, 0] };
        // Drawn in, then thrown outwards and tipped; they swing back before the end.
        const u = t - B - tl.d * 0.06;
        const kick = u > 0 ? easeOut(clamp(u / 0.35)) * home : 0;
        const k = 1 / (1 + tl.d * tl.d * 0.12);
        const inn = fall * (t < B ? 1 : 0);
        return {
          d: [(tl.x / tl.d) * (0.45 * kick - 0.10 * inn) * k, (0.10 * inn + 0.22 * kick * Math.exp(-Math.max(0, u) * 0.7)) * k, (tl.z / tl.d) * (0.45 * kick - 0.10 * inn) * k],
          q: lean(tl, (-0.34 * kick * Math.exp(-Math.max(0, u) * 0.8) + 0.14 * inn) * k),
          heat: tl.d < 2.2 && u > 0 ? 0.55 * Math.exp(-u * 1.8) : 0,
        };
      });
      SURGE.forEach((x, i) => {
        ring(s, [0, 0.06, 0], 0.6 + 4.6 * easeOut(clamp((t - x) / 0.8)), 0.2, COL, t > x ? (0.9 + 0.35 * i) * (1 - clamp((t - x) / 0.8)) : 0, i * 0.3);
        const k = pulse(t, x, 0.03, 0.17);
        if (k > 0.06)
          six.forEach((tl, j) => {
            if ((j + i) % 3 === 0 && i < 1) return;
            const foot: V3 = [tl.x * 0.94 + 0.15 * Math.sin(t * 13 + j), 0.02, tl.z * 0.94 + 0.15 * Math.cos(t * 11 + j)];
            for (let n = 0; n < 2; n++) lightning(s, add(body.heart, [0, 0.4, 0]), foot, { seed: j * 5 + n + i * 40, col: COL, k: 1.5 * k, wide: 0.10, jag: 0.3, steps: 14 });
            s.st.dots.add(foot, 0.5, COL, 1.8 * k, 0);
            sparks(s, { n: 26, seed: 300 + j + i * 10, time: t - x - 0.02, from: foot, v: (R) => [(R() - 0.5) * 3, 1 + 3 * R(), (R() - 0.5) * 3], col: mix3(COL, WHITE, 0.5), cool: COL, life: 0.8, k: 0.8 });
          });
      });
      if (t < B) {
        const open = 0.30 * throb + 0.10 * wild;
        const sz = (1 + 0.05 * throb) * lerp(1, 0.16, fall);
        stand(s, { up: easeOut(seg(t, 0.1, 0.85)), apart: open * (1 - fall), heat: 0.22 * wild * wild + 0.32 * throb + 0.6 * fall, shiver: 0.018 * wild, scale: sz, turn: 4.5 * fall * fall });
        L.heatCol = COL;
        L.emerge = 1 - smooth(0.75, 1.0, t);
        L.crack = wild * 0.8 + 0.5 * throb;
        L.veins = 0.9 + 2.4 * wild + 2 * throb;
        L.lamps.push({ p: body.heart, r: 0.2, col: mul(COL, 0.8 + 3 * wild + 6 * throb + 5 * fall * (1 - 0.7 * hold)) });
        heartLight(s, 0.4 * wild + 1.0 * throb + 1.2 * fall * (1 - 0.6 * hold), COL, body.heart, 0.34);
        inflow(s, body.heart, { n: 420, seed: 9, r: 3.2, col: mix3(COL, WHITE, 0.35), k: smooth(2.5, 2.8, t) * (1 - hold), speed: 2.2 });
        ring(s, [0, 0.07, 0], lerp(4.5, 0.4, fall), 0.25, COL, 1.1 * Math.sin(Math.PI * clamp(fall)), 0.7);
        // The held breath: everything goes dark but one point.
        L.env = 1 - 0.75 * hold;
        L.keyCol = mul(L.keyCol, 1 - 0.7 * hold);
        L.sky = 1 - 0.7 * hold;
        L.ripple = 0.04;
        L.rippleK = -0.8 * fall * (1 - hold);
        if (hold > 0) {
          s.st.dots.add(body.heart, 0.12 + 0.05 * Math.sin(t * 60), WHITE, 5 * hold, 1);
          s.st.dots.add(body.heart, 0.9, COL, 0.5 * hold, 0);
        }
      } else {
        L.heatCol = FIRE;
        fly(s, burst, since, { heat: (n) => 0.72 * Math.exp(-since * (0.8 + (n % 5) * 0.25)), gone: () => leave(t, 5.75) });
        L.crack = 0.8 * Math.exp(-since);
        blast(s, since, { y: 0.8, size: 1.05, tint: [1, 0.36, 0.12], seed: 1 });
        sparks(s, { n: 620, seed: 90, time: since, from: body.heart, spread: 0.4, v: (R) => { const a = R() * TAU; const y = -0.2 + 1.2 * R(); const h = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y))); const v = 3.5 + 9 * R(); return [Math.cos(a) * h * v, y * v * 0.8, Math.sin(a) * h * v]; }, col: [1, 0.72, 0.42], cool: [1, 0.16, 0.10], life: 2.0, drag: 1.1, k: 0.95, trail: 0.05 });
        const w1 = clamp((t - B) / 1.1);
        ring(s, [0, 0.12, 0], 0.5 + 9.5 * easeOut(w1), 0.16, [1, 0.62, 0.42], 2.0 * (1 - w1), 0.2);
        const w2 = clamp((t - B - 0.16) / 1.4);
        ring(s, [0, 0.08, 0], 0.4 + 8 * easeOut(w2), 0.24, COL, w2 > 0 ? 1.5 * (1 - w2) : 0, 0.7);
        const w3 = clamp((t - B) / 0.8);
        ring(s, body.heart, 0.4 + 4.4 * easeOut(w3), 0.12, [1, 0.7, 0.55], 0.4 * (1 - w3), 0.5, unit(sub(s.eye, body.heart)));
        L.lamps.push({ p: [0, 0.8, 0], r: 0.3, col: mul([1, 0.5, 0.25], 18 * lit + 3.4 * glow) }, { p: [0, 2.4, 0], r: 0.8, col: mul(FIRE, 14 * lit) });
        L.flash = 0.3 * lit;
        L.flashCol = [1, 0.74, 0.58];
        L.rays = 1.2 * lit;
        L.ripple = 0.05 + (t - B) * 0.95;
        L.rippleK = 1.5 * Math.max(0, 1 - (t - B) / 0.9);
        plume(s, { n: 46, seed: 92, time: t - 4.0, from: [0, 0.1, 0], life: 2.2, rise: 1.9, size: 0.6, spread: 0.8, col: DARK, hot: [0.3, 0.07, 0.02], thick: 0.6 * (1 - leave(t, 5.9)) });
      }
      s.quake = shakeOf(t, [...SURGE.map((x, i) => [x, 0.010 + 0.005 * i, 0.18] as const), [B, 0.055, 0.32]]);
      L.shake = clamp(s.quake.k * 18);
      air(s, 200, t < B ? COL : FIRE, 0.8 + (t > B ? 0.8 : 0), t > B ? 0.5 : 0.12, 5);
    };
  },
};

/** Barrage: it closes its shield; eight shells walk in and break it; a lance of light from orbit burns it down to the ground. */
const betaBarrage: Film = {
  id: "betaBarrage",
  title: "Beta destroyed",
  omega: "Beta",
  times: { total: 7.0, strike: 4.02, label: 5.0, count: 5.45, back: [6.05, 7.0] },
  cam: [
    { t: 0.9, look: [0, 0.9, 0], az: 34, el: 21, far: 6.6 },
    { t: 2.0, look: [0, 0.95, 0], az: 10, el: 13, far: 5.6 },
    { t: 3.1, look: [0, 0.95, 0], az: -14, el: 8, far: 5.0 },
    { t: 3.75, look: [0, 1.7, 0], az: -22, el: 4, far: 7.4 },
    { t: 4.8, look: [0, 1.4, 0], az: -38, el: 11, far: 8.2 },
    { t: 6.0, look: [0, 0.3, 0], az: -54, el: 36, far: 7.8 },
  ],
  sounds: (c) => {
    if (c(0.8)) playTargetLock();
    SHELLS.forEach((x, i) => c(x.t) && playBarrageShell(i, SHELLS.length));
    if (c(SHELLS[7]!.t)) playShieldBreak();
    if (c(3.72)) playOrbitalLance();
  },
  make(set) {
    const { b, body, tiles } = set;
    const cells = domeCells(1.5);
    const R0 = rng(31);
    const cell = cells.map(() => ({ a: R0(), b: R0(), c: R0() }));
    const hits = SHELLS.map((sh) => {
      const n = unit([Math.cos(sh.a) * Math.cos(sh.e), Math.sin(sh.e), Math.sin(sh.a) * Math.cos(sh.e)]);
      const p = sh.miss ? at(sh.a, sh.miss, 0.02) : add(mul(n, 1.5), [0, 0.02, 0]);
      return { ...sh, p, from: add(p, mul(unit([Math.cos(sh.a) * 0.55, 1, Math.sin(sh.a) * 0.55 - 0.2]), 9)) };
    });
    const BREAK = SHELLS[7]!.t;
    const B = 4.02;
    const burn = set.bake(body.ids, {
      v: (c, _i, R) => {
        const a = Math.atan2(c[2], c[0]);
        const v = 1.2 + 4.2 * R() * R();
        return [Math.cos(a) * v, 0.8 + 3.4 * R(), Math.sin(a) * v];
      },
      g: 4.8,
      drag: 0.4,
      seconds: 3.5,
    }, (id) => standing(set, id, B));
    const run = clock([[B, 0.9], [B + 0.3, 0.45], [B + 0.8, 0.6], [B + 1.1, 1.3], [6, 1.3]]);
    const EMBER: V3 = [1, 0.52, 0.18];
    return (s) => {
      const { t, look: L } = s;
      const since = run(t);
      const lance = smooth(3.72, 3.80, t) * (1 - smooth(4.55, 4.95, t));
      const home = 1 - ease(seg(t, 5.2, 6.0));
      const glow = t < B ? 0 : Math.exp(-(t - B) * 0.75);
      L.veinCol = VIOLET;
      L.heatCol = FIRE;
      L.scorch = [0, 0, 1.9] as unknown as typeof L.scorch;
      L.scorchK = smooth(3.8, 4.3, t) * (1 - leave(t, 6.15));
      board(s, [...hits.map((h) => ({ at: h.t, speed: 7, amp: 0.11, from: [h.p[0], 0, h.p[2]] as V3 })), { at: 3.76, speed: 6.5, amp: 0.42 }], (tl) => {
        const u = t - 3.8 - tl.d * 0.08;
        const kick = u > 0 ? easeOut(clamp(u / 0.5)) * home : 0;
        if (tl.d < 0.1) return { heat: 1.2 * lance + 1.1 * glow, d: [0, -0.14 * kick, 0] };
        const k = 1 / (1 + tl.d * tl.d * 0.13);
        return { d: [(tl.x / tl.d) * 0.3 * kick * k, 0.12 * kick * k, (tl.z / tl.d) * 0.3 * kick * k], q: lean(tl, -0.26 * kick * k), heat: tl.d < 2.2 && u > 0 ? 0.5 * Math.exp(-u * 1.2) : 0 };
      });
      // The shield: closes cell by cell from the ground up, flares where it is hit, cracks, breaks.
      const broken = t - BREAK;
      cells.forEach((c, i) => {
        const r = cell[i]!;
        const born = smooth(0.62 + 0.55 * c.n[1] + 0.1 * r.a, 0.80 + 0.55 * c.n[1] + 0.1 * r.a, t);
        if (born <= 0) return;
        let hit = 0;
        let strain = 0;
        for (const h of hits) {
          if (t < h.t || h.miss) continue;
          const d = len(sub(c.p, h.p));
          hit += Math.exp(-d * d * 1.6) * Math.exp(-(t - h.t) * 5) + 0.7 * Math.exp(-(((d - (t - h.t) * 6) / 0.28) ** 2)) * Math.exp(-(t - h.t) * 4);
          strain += Math.exp(-d * d * 1.1);
        }
        let p = add(c.p, [0, 0.02, 0]);
        let k = born * 0.62;
        let [x, y] = [c.x, c.y];
        if (broken > 0) {
          const v = 0.5 + 2.4 * r.b;
          p = add(p, add(mul(c.n, v * easeOut(clamp(broken / 0.9)) * 1.3), [0, -0.9 * broken * broken, 0]));
          const w = broken * (3 + 6 * r.c);
          x = add(mul(c.x, Math.cos(w)), mul(c.n, Math.sin(w)));
          y = add(mul(c.y, Math.cos(w * 0.7)), mul(c.n, -Math.sin(w * 0.7) * 0.6));
          k *= Math.max(0, 1 - broken / (0.45 + 0.6 * r.a)) * 1.6;
        }
        if (k <= 0.004) return;
        const z = 0.262 * (0.6 + 0.4 * born);
        s.st.panels.add(p, mul(x, z), mul(y, z), 8, 1.2 * hit + (1 - born) * born * 4, clamp(strain * 0.55 * smooth(1.8, BREAK, t)), mix3(VIOLET, [1, 0.55, 0.4], clamp(hit * 0.8)), k * 1.25, r.a);
      });
      // The shells.
      hits.forEach((h, i) => {
        const u = (t - h.t + 0.55) / 0.55;
        if (u > 0 && u < 1) {
          const q = (x: number) => add(h.p, mul(sub(h.from, h.p), 1 - x));
          s.st.ribbons.strip([q(u - 0.4), q(u - 0.2), q(u - 0.06), q(u)], (k) => 0.02 + 0.07 * k, (k) => mul(EMBER, 3 * k * k), 0);
          s.st.dots.add(q(u), 0.42, EMBER, 1.6, 0);
          s.st.dots.add(q(u), 0.13, WHITE, 3, 1);
        }
        const a = t - h.t;
        // The smoke it leaves along its way.
        if (u > 0.2 && a < 1.3) {
          const R = rng(400 + i);
          for (let j = 0; j < 9; j++) {
            const x = 1 - (j / 9) * 0.55;
            const age = a + 0.55 * (1 - x);
            if (age < 0) continue;
            const p = add(h.p, mul(sub(h.from, h.p), 1 - x));
            s.st.smoke.add(add(p, [(R() - 0.5) * 0.1, age * 0.1, (R() - 0.5) * 0.1]), 0.09 + 0.22 * age, mix3([0.5, 0.18, 0.05], DARK, clamp(age * 4)), 1, i * 20 + j + 1 + 0.28 * Math.max(0, 1 - age / 1.5));
          }
        }
        if (a < 0 || a > 2) return;
        const k = pulse(t, h.t, 0.02, 0.13);
        const up = h.miss ? ([0, 1, 0] as V3) : unit(h.p);
        s.st.dots.add(h.p, 1.0, EMBER, 1.9 * k, 0);
        s.st.dots.add(h.p, 0.45, WHITE, 2.4 * k, 1);
        if (k > 0.05 && L.lamps.length < 3) L.lamps.push({ p: add(h.p, mul(up, 0.25)), r: 0.2, col: mul(EMBER, 10 * k) });
        sparks(s, { n: 95, seed: 420 + i, time: a, from: h.p, v: (R) => add(mul(up, 1.5 + 3.5 * R()), [(R() - 0.5) * 6, (R() - 0.3) * 4, (R() - 0.5) * 6]), col: [1, 0.76, 0.42], cool: [1, 0.2, 0.06], life: 1.1, k: 0.9 });
        ring(s, h.miss ? add(h.p, [0, 0.03, 0]) : mul(h.p, 1.01), 0.2 + 0.85 * easeOut(clamp(a / 0.45)), 0.3, EMBER, 0.9 * (1 - clamp(a / 0.45)), i * 0.17, up);
        plume(s, { n: 9, seed: 440 + i, time: a, from: h.p, life: 1.3, rise: 0.6, size: 0.34, spread: 0.35, col: DARK, hot: [1.3, 0.4, 0.08], thick: 0.6 });
        if (a < 0.6 && t < 3.7) L.vols[i % 2] = { c: add(h.p, mul(up, 0.1 + 0.3 * a)), r: 0.35 + 0.75 * easeOut(clamp(a / 0.5)), gone: clamp(a / 0.62), heat: 1.1 * Math.exp(-a * 4), thick: 1.5, tint: [1, 0.38, 0.09], smoke: [0.085, 0.07, 0.07] };
      });
      L.vols = L.vols.filter(Boolean);
      const cover = Math.exp(-Math.max(0, broken) * 6) * (broken > 0 ? 1 : 0);
      ring(s, [0, 0.08, 0], 1.3 + 4 * easeOut(clamp(broken / 0.8)), 0.22, VIOLET, broken > 0 ? 1.4 * (1 - clamp(broken / 0.8)) : 0, 0.3);
      if (t < B) {
        const roast = smooth(3.74, B, t);
        stand(s, { up: easeOut(seg(t, 0.1, 0.85)), heat: 0.85 * roast, shiver: 0.012 * smooth(1.5, 2.2, t) + 0.03 * roast, apart: 0.12 * roast });
        L.emerge = 1 - smooth(0.75, 1.0, t);
        L.veins = 1 + 1.4 * smooth(2.8, 3.6, t) + 2 * cover;
        L.crack = 0.55 * smooth(1.6, 3.1, t) + 0.5 * roast;
        L.lamps.push({ p: body.heart, r: 0.2, col: mul(VIOLET, 1.0 + 3 * cover) });
      } else {
        fly(s, burn, since, { heat: (n) => 0.88 * Math.exp(-since * (0.7 + (n % 5) * 0.2)), gone: (n) => Math.max(leave(t, 5.85), clamp(since * 0.5 - (n % 5) * 0.12)) });
        L.crack = 0.6 * Math.exp(-since);
      }
      // The lance: a thin line of light finds it first; then the sky opens.
      const aim = smooth(3.22, 3.42, t) * (1 - smooth(3.70, 3.76, t));
      s.st.ribbons.strip([[0, body.height, 0], [0, 5, 0], [0, 12, 0], [0, 30, 0]], () => 0.05, () => mul(EMBER, (1.2 + Math.sin(t * 70) * 0.5) * aim), 4, 0, 0.6);
      flatPanel(s, [0, 0.05, 0], lerp(2.6, 1.5, ease(seg(t, 3.2, 3.6))), 1, smooth(3.25, 3.6, t), t * 0.7, EMBER, 1.0 * aim, 0.4);
      if (lance > 0) {
        const w = (1.15 + 0.08 * Math.sin(t * 55)) * (0.35 + 0.65 * lance);
        s.st.ribbons.strip([[0, -0.1, 0], [0, 3, 0], [0, 10, 0], [0, 40, 0]], () => w, () => mul([1, 0.42, 0.13], 0.9 * lance), 2, 0, 1);
        s.st.dots.add([0, 0.15, 0], 2.4, FIRE, 1.7 * lance, 0);
        L.lamps.push({ p: [0, 0.5, 0], r: 0.35, col: mul(FIRE, 15 * lance) }, { p: [0, 3, 0], r: 1, col: mul(FIRE, 9 * lance) });
        // Matter torn off the ground, streaming outwards under the beam.
        const R = rng(77);
        for (let i = 0; i < 520 * s.q; i++) {
          const [a, sp, ph, y] = [R() * TAU, 1.4 + R(), R(), R()];
          const u = (t * sp + ph) % 1;
          if (t - 3.74 < u / sp) continue;
          const p = (x: number): V3 => at(a + 0.25 * x, 0.3 + 4.6 * x, 0.04 + 0.5 * y * Math.sin(Math.PI * Math.min(1, x * 1.2)));
          s.st.ribbons.strip([p(Math.max(0, u - 0.05)), p(u)], () => 0.013, () => mul(mix3([1, 0.8, 0.5], FIRE, u), 4.4 * lance * (1 - u)), 0);
        }
      }
      if (t > 3.76) {
        const a = t - 3.76;
        blast(s, a * 0.72, { y: 0.55, size: 1.0, tint: [1, 0.40, 0.09], seed: 3, k: 1.1 });
        const w1 = clamp(a / 1.3);
        ring(s, [0, 0.1, 0], 0.5 + 9 * easeOut(w1), 0.2, [1, 0.6, 0.3], 1.8 * (1 - w1), 0.2);
        const w2 = clamp((t - 4.5) / 1.1);
        ring(s, [0, 0.08, 0], 0.5 + 7 * easeOut(w2), 0.2, FIRE, w2 > 0 ? 1.1 * (1 - w2) : 0, 0.6);
        L.lamps.push({ p: [0, 0.4, 0], r: 0.4, col: mul(FIRE, 3.2 * glow) });
        sparks(s, { n: 420, seed: 97, time: since, from: [0, 0.6, 0], spread: 0.7, v: (R2) => { const an = R2() * TAU; const o = 1 + 5 * R2(); return [Math.cos(an) * o, 2 + 6 * R2(), Math.sin(an) * o]; }, col: [1, 0.72, 0.36], cool: [1, 0.15, 0.04], life: 2.2, drag: 0.7, k: 0.9 });
      }
      const lit = pulse(t, 3.76, 0.04, 0.35);
      const pop = pulse(t, BREAK, 0.02, 0.22);
      L.flash = 0.26 * lit + 0.1 * pop;
      L.flashCol = [1, 0.72, 0.48];
      L.rays = 1.1 * lance;
      L.rayCol = FIRE;
      L.eye = [0, lerp(0.8, 1.6, lance), 0];
      L.ripple = 0.05 + Math.max(0, t - (t < 3.76 ? BREAK : 3.76)) * 0.9;
      L.rippleK = t > 3.76 ? 1.3 * Math.max(0, 1 - (t - 3.76) / 0.9) : broken > 0 ? 0.8 * Math.max(0, 1 - broken / 0.7) : 0;
      plume(s, { n: 46, seed: 98, time: t - 4.4, from: [0, 0.1, 0], life: 2.1, rise: 2.0, size: 0.6, spread: 0.8, col: DARK, hot: [0.4, 0.1, 0.02], thick: 0.6 * (1 - leave(t, 6.1)) });
      s.quake = shakeOf(t, [...hits.map((h, i) => [h.t, 0.012 + 0.0012 * i, 0.13] as const), [3.76, 0.045, 0.5]]);
      L.shake = clamp(s.quake.k * 18);
      air(s, 210, FIRE, 0.5 + 0.8 * smooth(1.4, 2.4, t), 0.15 + 0.45 * smooth(3.7, 4, t), 5);
    };
  },
};
/** Barrage's shells: when they land, from where (round, up), or how far off they miss (the first two find the range). */
const SHELLS: readonly { t: number; a: number; e: number; miss?: number }[] = [
  { t: 1.42, a: 0.5, e: 0, miss: 2.5 },
  { t: 1.68, a: 2.6, e: 0, miss: 2.1 },
  { t: 1.92, a: 1.3, e: 0.5 },
  { t: 2.14, a: 4.0, e: 0.7 },
  { t: 2.34, a: 2.3, e: 0.4 },
  { t: 2.52, a: 0.3, e: 0.8 },
  { t: 2.68, a: 1.9, e: 0.95 },
  { t: 2.92, a: 1.4, e: 0.75 },
];

/** Cryo Shatter: six emitters close round it; it freezes mid-struggle with the board under it, cracks twice, and bursts into ice. */
const betaCryo: Film = {
  id: "betaCryo",
  title: "Beta shattered",
  omega: "Beta",
  times: { total: 6.8, strike: 3.42, label: 4.75, count: 5.2, back: [5.85, 6.8] },
  cam: [
    { t: 0.9, look: [0, 0.85, 0], az: -36, el: 22, far: 6.4 },
    { t: 2.1, look: [0, 0.95, 0], az: -8, el: 13, far: 5.0 },
    { t: 3.35, look: [0, 1.0, 0], az: 12, el: 8, far: 3.6 },
    { t: 3.9, look: [0, 1.0, 0], az: 30, el: 9, far: 4.6 },
    { t: 4.8, look: [0, 0.8, 0], az: 66, el: 15, far: 6.6 },
    { t: 5.8, look: [0, 0.3, 0], az: 86, el: 36, far: 7.6 },
  ],
  sounds: (c) => {
    if (c(0.8)) playTargetLock();
    if (c(1.1)) playCryoFreeze();
    if (c(2.72)) playIceCrack(0);
    if (c(3.05)) playIceCrack(1);
    if (c(3.4)) playIceShatter();
  },
  make(set) {
    const { b, body } = set;
    const B = 3.42;
    const E = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * TAU + Math.PI / 6;
      const c = at(a, 1.75, 0.9);
      const id = b.add(moved(bevel(prism(6, 0.05, 0.13, -0.2, 0.02, MAT.metal), 0.012), (p) => add(p, c)), 90, c);
      b.onto(id, moved(bevel(prism(6, 0.13, 0.06, 0.03, 0.26, MAT.metal), 0.012), (p) => add(p, c)));
      b.onto(id, moved(prism(6, 0.09, 0.09, 0.015, 0.035, MAT.glow), (p) => add(p, c)));
      for (let k = 0; k < 3; k++) {
        const q = (k / 3) * TAU;
        b.onto(id, moved(bevel(prism(4, 0.02, 0.045, -0.34, 0.18, MAT.metal), 0.006), (p) => add(c, [p[0] + Math.cos(q) * (0.17 - p[1] * 0.12), p[1], p[2] + Math.sin(q) * (0.17 - p[1] * 0.12)])));
      }
      return { id, a, c };
    });
    const burst = set.bake(body.ids, {
      v: (c, _i, R) => {
        const d = unit(sub(c, [0, 0.6, 0]));
        const v = 1.6 + 4.4 * R() * R();
        return [d[0] * v, d[1] * v * 0.7 + 1.3 + 1.4 * R(), d[2] * v];
      },
      w: (_c, _i, R) => [(R() - 0.5) * 11, (R() - 0.5) * 11, (R() - 0.5) * 11],
      g: 4.4,
      drag: 0.4,
      seconds: 4,
      bounce: 0.42,
    }, (id) => standing(set, id, B));
    const run = clock([[B, 1.2], [B + 0.09, 0.2], [B + 0.95, 0.2], [B + 1.35, 1.3], [5.8, 1.3]]);
    // Ice glitter: small shards that hang, turn and flash.
    const R1 = rng(66);
    const glint = Array.from({ length: 900 }, () => {
      const a = R1() * TAU;
      const y = R1();
      const v = 0.8 + 5.2 * R1() * R1();
      return { v: [Math.cos(a) * v, (y - 0.25) * v * 0.8 + 0.8, Math.sin(a) * v] as V3, ph: R1() * 9, z: 0.006 + 0.02 * R1() ** 3, w: 6 + 14 * R1(), p: [(R1() - 0.5) * 0.8, 0.2 + 1.5 * R1(), (R1() - 0.5) * 0.8] as V3 };
    });
    return (s) => {
      const { t, look: L } = s;
      const since = run(t);
      const spray = smooth(1.05, 1.35, t) * (1 - smooth(2.45, 2.75, t));
      const froze = smooth(1.2, 2.7, t);
      const c1 = pulse(t, 2.72, 0.02, 0.16);
      const c2 = pulse(t, 3.05, 0.02, 0.16);
      const lit = pulse(t, B, 0.03, 0.34);
      const thaw = 1 - smooth(5.3, 6.0, t);
      const home = 1 - ease(seg(t, 5.05, 5.8));
      L.veinCol = mix3(VIOLET, ICE, 0.75 * froze);
      L.heatCol = ICE;
      L.rayCol = ICE;
      L.eye = body.heart;
      L.cold = 0.18 * froze * thaw;
      L.frost = (0.35 + 2.4 * ease(seg(t, 1.15, 2.7)) + 2.2 * easeOut(clamp((t - B) / 0.9))) * smooth(1.1, 1.3, t) * thaw + (t > 1.1 ? -0.6 * (1 - thaw) : 0);
      board(s, [{ at: 2.72, speed: 7, amp: 0.06 }, { at: 3.05, speed: 7, amp: 0.09 }, { at: B, speed: 5.5, amp: 0.42 }], (tl) => {
        if (tl.d < 0.1) return { d: [0, t > B ? -0.06 * home : 0, 0] };
        const u = t - B - tl.d * 0.09;
        const kick = u > 0 ? easeOut(clamp(u / 0.4)) * home : 0;
        const k = 1 / (1 + tl.d * tl.d * 0.13);
        return { d: [(tl.x / tl.d) * 0.3 * kick * k, 0.15 * kick * k, (tl.z / tl.d) * 0.3 * kick * k], q: lean(tl, -0.28 * kick * k * Math.exp(-Math.max(0, u) * 0.6)) };
      });
      const go = ease(seg(t, 2.7, 3.35));
      E.forEach((e, i) => {
        const inn = easeOut(seg(t, 0.35 + i * 0.05, 0.95 + i * 0.05));
        const r = 1.75 + (1 - inn) * 5 + go * 6;
        const y = 1.25 + 0.08 * Math.sin(t * 2.4 + i) + (1 - inn) * 3 + go * 3;
        const p = at(e.a, r, y);
        // Its mouth (downwards in its own frame) towards the Beta.
        const to = unit(sub([0, 0.75, 0], p));
        s.st.table.set(e.id, e.c, sub(p, e.c), upTo(mul(to, -1)), inn > 0 && go < 1 ? 1 : 0, 0, 0, 0, 0.5 + 1.5 * spray);
        const mouth = add(p, mul(to, 0.3));
        s.st.dots.add(mouth, 0.2, ICE, (0.5 + 1.4 * spray) * inn * (1 - go), 0);
        if (spray <= 0.02) return;
        const end: V3 = [0.42 * Math.cos(e.a), 0.6 + 0.35 * Math.sin(t * 3 + i * 1.3), 0.42 * Math.sin(e.a)];
        s.st.ribbons.strip([mouth, mix3(mouth, end, 0.5), end], (k) => 0.10 + 0.16 * k, (k) => mul(ICE, 1.0 * spray * (1 - 0.6 * k)), 1, i * 0.21, 0.7);
        s.st.ribbons.strip([mouth, mix3(mouth, end, 0.5), end], (k) => 0.16 + 0.3 * k, (k) => mul(ICE, 0.16 * spray * (1 - 0.5 * k)), 0);
        // Vapour and needles of ice blown along it.
        const R = rng(500 + i);
        for (let j = 0; j < 60 * s.q; j++) {
          const u = (t * (2.2 + R()) + R()) % 1;
          const w = 0.05 + 0.32 * u;
          const o: V3 = [(R() - 0.5) * w, (R() - 0.5) * w, (R() - 0.5) * w];
          const q = add(add(mouth, mul(sub(end, mouth), u)), o);
          s.st.ribbons.strip([add(q, mul(to, -0.09)), q], () => 0.007, () => mul(mix3(ICE, WHITE, 0.5), 2.6 * spray * (1 - u * 0.6)), 0);
        }
        for (let j = 0; j < 5; j++) {
          const u = (t * 0.9 + j / 5 + i * 0.13) % 1;
          s.st.smoke.add(add(mix3(mouth, end, 0.4 + 0.6 * u), [0, -0.25 * u, 0]), 0.12 + 0.3 * u, [0.30, 0.42, 0.52], 1, i * 7 + j + 1 + 0.16 * spray * Math.sin(Math.PI * u));
        }
        if (i < 3) L.lamps.push({ p: at(e.a * 2 + 0.5, 0.75, 0.8), r: 0.15, col: mul(ICE, 1.5 * spray) });
      });
      const mist = smooth(1.2, 2.2, t) * (1 - smooth(5.0, 5.9, t));
      L.vols.push({ c: [0, 0.12, 0], r: t < B ? 1.6 + 1.0 * froze : 2.6 + 3.2 * easeOut(clamp((t - B) / 1.6)), stretch: [1, 0.2, 1], gone: t < B ? 0.35 : 0.3 + 0.7 * clamp((t - B) / 2.2), heat: 0.06, thick: 0.8 * mist, kind: 1, tint: ICE, smoke: [0.36, 0.48, 0.60], rise: t * 0.03 });
      if (t < B) {
        // It fights: slower and slower, then not at all.
        const w = (1 - smooth(1.4, 2.5, t)) * smooth(0.95, 1.2, t);
        const ph = 9 * (t - 0.9) * (1 - 0.32 * (t - 0.9));
        stand(s, { up: easeOut(seg(t, 0.1, 0.85)), frost: froze, apart: (0.12 + 0.12 * Math.sin(ph)) * w * 0.8 + 0.016 * smooth(2.7, 2.74, t) + 0.03 * smooth(3.04, 3.07, t), shift: [0.05 * w * Math.sin(ph * 0.8), 0.03 * w * Math.abs(Math.sin(ph)), 0.05 * w * Math.cos(ph * 0.7)], turn: 0.12 * w * Math.sin(ph * 0.5), shiver: 0.006 * w });
        L.emerge = 1 - smooth(0.75, 1.0, t);
        L.crack = 0.45 * smooth(2.71, 2.75, t) + 0.75 * smooth(3.04, 3.08, t) + 0.6 * c1 + 0.8 * c2;
        L.veins = (1 + 2 * w) * (1 - 0.8 * froze);
        L.lamps.push({ p: body.heart, r: 0.2, col: mul(L.veinCol, 1.2 + 1.5 * w + 4 * (c1 + c2)) });
        heartLight(s, 0.7 * (c1 + c2), ICE, body.heart, 0.3);
      } else {
        fly(s, burst, since, { frost: 0.92, gone: () => leave(t, 5.75) });
        L.crack = 0.8 * Math.exp(-since * 1.6);
        L.lamps.push({ p: [0, 0.9, 0], r: 0.3, col: mul(ICE, 12 * lit + 2.2 * Math.exp(-(t - B) * 1.2)) }, { p: [1.4, 1.6, 0.6], r: 0.4, col: mul(ICE, 2.6 * Math.exp(-(t - B) * 0.7)) }, { p: [-1.4, 0.6, -0.6], r: 0.4, col: mul(VIOLET, 3.2 * Math.exp(-(t - B) * 0.7)) });
        heartLight(s, 1.7 * lit, ICE, body.heart, 0.5);
        L.vols.push({ c: [0, 0.9, 0], r: 0.5 + 1.7 * easeOut(clamp(since / 0.9)), gone: 0.15 + clamp(since / 1.5), heat: 0.4 * Math.exp(-since * 4), thick: 0.75, tint: ICE, smoke: [0.36, 0.48, 0.60] });
        const drag = 0.9;
        const e1 = (1 - Math.exp(-drag * since)) / drag;
        const n = Math.round(glint.length * s.q);
        for (let i = 0; i < n; i++) {
          const g = glint[i]!;
          const y = g.p[1] + g.v[1] * e1 - (2.4 / drag) * (since - e1);
          if (y < 0.01) continue;
          const f = Math.max(0, Math.sin(t * g.w + g.ph)) ** 6;
          s.st.dots.add([g.p[0] + g.v[0] * e1, y, g.p[2] + g.v[2] * e1], g.z, mix3(ICE, WHITE, 0.6), (0.5 + 5 * f) * (1 - leave(t, 5.6)), 1);
        }
        const w1 = clamp((t - B) / 1.5);
        ring(s, [0, 0.12, 0], 0.5 + 9.5 * easeOut(w1), 0.28, ICE, 1.7 * (1 - w1), 0.2);
        const w3 = clamp((t - B) / 0.7);
        ring(s, body.heart, 0.4 + 3.6 * easeOut(w3), 0.12, ICE, 0.4 * (1 - w3), 0.5, unit(sub(s.eye, body.heart)));
        L.flash = 0.26 * lit;
        L.flashCol = [0.4, 0.75, 1];
        L.rays = 1.0 * lit;
        L.ripple = 0.05 + (t - B) * 0.9;
        L.rippleK = 1.4 * Math.max(0, 1 - (t - B) / 0.9);
      }
      // Snow in the air, once it is cold.
      const Rn = rng(12);
      for (let i = 0; i < 260 * s.q; i++) {
        const [x, z, y0, sp] = [(Rn() - 0.5) * 9, (Rn() - 0.5) * 9, Rn() * 3, 0.15 + 0.3 * Rn()];
        const y = (((y0 - t * sp) % 3) + 3) % 3;
        s.st.dots.add([x + 0.2 * Math.sin(t * sp * 3 + i), y, z], 0.008 + 0.012 * Rn(), [0.7, 0.88, 1], 1.1 * froze * thaw * Math.min(1, y * 3) * (0.5 + 0.5 * Math.sin(t * 5 * sp + i)), 1);
      }
      s.quake = shakeOf(t, [[2.72, 0.010, 0.1], [3.05, 0.015, 0.1], [B, 0.045, 0.3]]);
      L.shake = clamp(s.quake.k * 18);
    };
  },
};

export const BETA: Film[] = [betaBreach, betaBarrage, betaCryo];
