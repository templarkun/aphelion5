/**
 * The six Alpha kills in high detail (designer 2026-12-25: "alpha 4.5-5s ... cool"). Each keeps the idea
 * and the name of its first version (killFx.ts ... tetherFx.ts) and tells it on the 3D board.
 */

import { playBurnoutBlow, playBurnoutHeat, playBurnoutSurge, playEraseScan, playEraseUnravel, playOmegaBreak, playPurgeBeam, playRailCharge, playRailFire, playRailImpact, playTargetLock, playTetherHook, playTetherRip, playTetherStrain } from "../../briefing/soundHooks.js";
import { add, air, at, board, clamp, clock, CYAN, DARK, dot, ease, easeOut, FIRE, flatPanel, fly, heartLight, hide, leave, lerp, lightning, MAGENTA, mix3, mul, plume, pulse, Q0, RED, ring, rng, seg, shakeOf, smooth, spin, sparks, stand, standing, sub, TAU, unit, upTo, VIOLET, WHITE, type Film, type V3 } from "./film.js";
import { bevel, MAT, moved, prism } from "./solid.js";

/** Alpha Down: locked, cracked open by its own light, drawn into a point, and burst in slow motion. */
const alphaDown: Film = {
  id: "alphaDown",
  title: "Alpha down",
  omega: "Alpha",
  times: { total: 4.9, strike: 1.78, label: 2.7, count: 3.15, back: [3.95, 4.9] },
  cam: [
    { t: 0.75, look: [0, 0.6, 0], az: -24, el: 27, far: 4.3 },
    { t: 1.72, look: [0, 0.72, 0], az: 4, el: 15, far: 2.9 },
    { t: 2.5, look: [0, 0.75, 0], az: 34, el: 19, far: 4.4 },
    { t: 3.9, look: [0, 0.35, 0], az: 50, el: 34, far: 5.6 },
  ],
  sounds: (c) => {
    if (c(0.72)) playTargetLock();
    if (c(1.78)) playOmegaBreak();
  },
  make(set) {
    const { body } = set;
    const burst = set.bake(body.ids, { v: (c, i, R) => mul(unit(add(sub(c, body.heart), [0, 0.25, 0])), 3.1 + 3.6 * R()), g: 4.6, drag: 0.85, seconds: 3.4 });
    const run = clock([
      [1.78, 1.5],
      [1.92, 0.9],
      [2.05, 0.1],
      [2.55, 0.12],
      [2.8, 1.25],
      [3.4, 1.2],
    ]);
    return (s) => {
      const { t, look: L } = s;
      const B = 1.78;
      const crack = smooth(0.85, 1.5, t);
      const pull = smooth(1.5, 1.76, t);
      const since = run(t);
      const lit = pulse(t, B, 0.02, 0.35);
      board(s, [{ at: B, speed: 6.5, amp: 0.34 }]);
      L.scorch = [0, 0, 0.85] as V3 & { length: 3 };
      L.scorchK = smooth(B, B + 0.1, t) * (1 - leave(t, 4.1));
      L.eye = body.heart;
      if (t < B) {
        L.emerge = 1 - smooth(0.62, 0.85, t);
        L.crack = crack * (0.8 + 0.3 * Math.sin(t * 40)) + pull * 0.8;
        L.veins = 0.7 + 2.4 * crack;
        stand(s, { up: easeOut(seg(t, 0.08, 0.72)), apart: crack * 0.10 * (1 - pull) - pull * 0.16, heat: pull * 0.5, shiver: crack * 0.006 });
        heartLight(s, crack * 0.8 + pull * 3, VIOLET, body.heart, 0.16 + 0.2 * crack);
        L.lamps.push({ p: body.heart, r: 0.12, col: mul(VIOLET, 0.4 + 2.2 * crack + 5 * pull) });
        L.rays = 0.6 * crack + pull;
        // The lock: two hexagons of light turn against each other and close.
        const lock = easeOut(seg(t, 0.2, 0.74));
        const go = 1 - smooth(1.3, 1.7, t);
        flatPanel(s, [0, 0.03, 0], 1.7 - 0.45 * lock, 1, lock, 1.05 * (1 - lock), RED, 1.5 * seg(t, 0.15, 0.3) * go);
        flatPanel(s, [0, 0.75, 0], 1.5 - 0.5 * lock, 1, lock, -2.1 * (1 - lock), RED, 0.9 * seg(t, 0.25, 0.4) * go);
        // Light torn towards the middle.
        const R = rng(8);
        for (let i = 0; i < 170 * s.q; i++) {
          const u = (t * (0.7 + R()) + R()) % 1;
          const d = unit([R() - 0.5, R() - 0.35, R() - 0.5]);
          const r = 1.9 * (1 - u) ** 1.6 + 0.1;
          const p = add(body.heart, mul(d, r));
          s.st.ribbons.strip([p, add(body.heart, mul(d, r + 0.10 + 0.2 * pull))], () => 0.006, () => mul(VIOLET, 5 * crack * u * (1 + 2 * pull)), 0);
        }
        for (let i = 0; i < 4; i++) if (crack > 0.3) lightning(s, body.heart, at(i * 1.7 + Math.floor(t * 9), 0.9, 0.02), { seed: i, col: VIOLET, k: crack * 0.9, wide: 0.05 });
      } else {
        fly(s, burst, since, { heat: (n) => 0.85 * Math.exp(-since * (1.3 + (n % 5) * 0.5)), gone: () => leave(t, 3.95) });
        L.crack = 0.7 * Math.exp(-since * 2);
        L.veins = 1.5 * Math.exp(-since);
        L.lamps.push({ p: [0, 0.7, 0], r: 0.25, col: mul(mix3(VIOLET, WHITE, 0.35), 11 * lit + 1.4 * Math.exp(-since * 1.2)) });
        L.vols.push({ c: [0, 0.72 + since * 0.28, 0], r: 0.45 + 1.35 * easeOut(clamp(since / 1.2)), gone: clamp(since / 2.1), heat: 1.05 * Math.exp(-since * 2.6), thick: 1.5, tint: [0.62, 0.22, 1], smoke: [0.10, 0.085, 0.13], rise: since * 0.12 });
        heartLight(s, 2.6 * lit, VIOLET, body.heart, 0.5);
        sparks(s, { n: 420, seed: 31, time: since, from: body.heart, spread: 0.3, v: (R) => mul(unit([R() - 0.5, R() * 0.8 - 0.15, R() - 0.5]), 2 + 7 * R()), col: mix3(VIOLET, WHITE, 0.5), cool: MAGENTA, life: 1.5, drag: 1.5, trail: 0.05, k: 0.8 });
        const rr = 0.3 + 5.5 * easeOut(clamp(since / 1.5));
        ring(s, [0, 0.06, 0], rr, 0.22, VIOLET, 1.8 * (1 - clamp(since / 1.3)), 0.3);
        L.rays = 1.6 * lit;
        L.flash = 0.28 * lit;
        L.flashCol = [0.8, 0.6, 1];
        L.ripple = 0.05 + since * 0.85;
        L.rippleK = 1.1 * Math.max(0, 1 - since / 0.9);
        plume(s, { n: 26, seed: 4, time: t - 2.6, from: [0, 0.05, 0], life: 1.8, rise: 1.1, size: 0.34, spread: 0.45, col: DARK, thick: 0.5 * (1 - leave(t, 4)) });
      }
      const q = shakeOf(t, [[0.74, 0.004], [B, 0.035, 0.2]]);
      s.quake = q;
      L.shake = clamp(q.k * 25);
      air(s, 130, VIOLET, 0.9);
    };
  },
};

/** Alpha Purge: six pylons rise round it, their walls close, and a pillar of light takes it apart upwards. */
const alphaPurge: Film = {
  id: "alphaPurge",
  title: "Alpha purged",
  omega: "Alpha",
  times: { total: 4.9, strike: 2.0, label: 2.95, count: 3.35, back: [4.0, 4.9] },
  cam: [
    { t: 0.75, look: [0, 0.65, 0], az: 26, el: 24, far: 4.8 },
    { t: 1.6, look: [0, 0.8, 0], az: 6, el: 13, far: 3.7 },
    { t: 2.3, look: [0, 1.35, 0], az: -20, el: 7, far: 5.0 },
    { t: 3.9, look: [0, 0.4, 0], az: -46, el: 36, far: 5.4 },
  ],
  sounds: (c) => {
    if (c(0.85)) playTargetLock();
    if (c(1.95)) playPurgeBeam();
  },
  make(set) {
    const { body, b } = set;
    const PY = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * TAU + Math.PI / 6;
      const go = (s0: ReturnType<typeof prism>) => moved(s0, (p) => add(p, at(a, 1, 0)));
      const id = b.add(go(bevel(prism(4, 0.1, 0.055, -0.5, 1.5, MAT.metal, a), 0.012)), 90, at(a, 1, 0));
      b.onto(id, go(moved(prism(4, 0.022, 0.014, 0.05, 1.42, MAT.glow, a), (p) => add(p, at(a, -0.062, 0)))));
      b.onto(id, go(bevel(prism(4, 0.14, 0.12, -0.05, 0.1, MAT.metal, a), 0.012)));
      b.onto(id, go(bevel(prism(4, 0.03, 0.075, 1.5, 1.62, MAT.metal, a), 0.008)));
      return { id, a };
    });
    const rise = set.bake(body.ids, {
      v: (c, _i, R) => [c[0] * 0.6, 1.2 + 1.6 * R() + c[1] * 1.2, c[2] * 0.6],
      w: (_c, _i, R) => [(R() - 0.5) * 14, (R() - 0.5) * 14, (R() - 0.5) * 14],
      pull: (p) => [-p[2] * 7 - p[0] * 9, 9, p[0] * 7 - p[2] * 9],
      g: 0,
      drag: 0.5,
      seconds: 3,
      ghost: true,
    });
    const run = clock([[2.0, 0.35], [2.25, 0.5], [2.7, 1.5]]);
    return (s) => {
      const { t, look: L } = s;
      const B = 2.0;
      const up = easeOut(seg(t, 0.35, 0.85));
      const close = smooth(1.15, 1.85, t);
      const beam = smooth(1.93, 2.06, t) * (1 - smooth(2.95, 3.35, t));
      const off = smooth(3.05, 3.5, t);
      const since = run(t);
      const lit = pulse(t, B, 0.04, 0.5);
      board(s, [{ at: 0.85, speed: 7, amp: 0.07 }, { at: B, speed: 6.5, amp: 0.26 }]);
      const r = 1 - 0.36 * close + 0.2 * smooth(B, B + 0.25, t);
      for (const p of PY) s.st.table.set(p.id, at(p.a, 1, 0), add(at(p.a, r - 1, 0), [0, -2.2 * (1 - up) - (off < 1 ? 2.3 * off : 60), 0]), Q0, 1, 0, 0, 0, 0.35 + 1.1 * close + beam);
      const wall = smooth(0.8, 1.2, t) * (1 - smooth(2.9, 3.2, t));
      L.emerge = 1 - smooth(0.62, 0.85, t);
      for (let i = 0; i < 6; i++) {
        const p = at(PY[i]!.a, r, 0);
        const q = at(PY[(i + 1) % 6]!.a, r, 0);
        const m = mul(add(p, q), 0.5);
        s.st.panels.add([m[0], 0.76, m[2]], mul(sub(q, p), 0.47), [0, 0.76, 0], 3, wall * 1.06, close * 0.8 + beam, CYAN, (0.42 + 0.5 * close + 0.9 * lit) * (wall > 0 ? 1 : 0), i * 0.173);
        const top = (k: V3): V3 => [k[0], 1.6 - 2.3 * off, k[2]];
        if (wall > 0) s.st.dots.add(top(p), 0.16, CYAN, (0.6 + close * 1.6 + beam) * wall, 0);
        if (close > 0.1 && t < B + 0.2) lightning(s, top(p), add(body.heart, [0, 0.3 * Math.sin(i), 0]), { seed: i, col: CYAN, k: 0.9 * close, wide: 0.055 });
      }
      L.scorchK = smooth(B, B + 0.2, t) * 0.9 * (1 - leave(t, 4.1));
      L.eye = [0, 0.4, 0];
      L.rayCol = CYAN;
      if (t < B) {
        stand(s, { up: easeOut(seg(t, 0.08, 0.7)), heat: 0.55 * close * close, shiver: 0.014 * close, scale: 1 - 0.2 * close * close, apart: 0.03 * close });
        L.crack = close * 0.7;
        L.veins = 0.7 + 2 * close;
        L.lamps.push({ p: body.heart, r: 0.15, col: mul(VIOLET, 0.4 + 3 * close) });
      } else {
        fly(s, rise, since, { heat: () => 0.45 + 0.35 * Math.min(1, since * 2), gone: (n) => clamp(since * (0.55 + (n % 7) * 0.12) - 0.08) });
        L.heatCol = mix3(VIOLET, CYAN, clamp(since * 1.6));
      }
      if (beam > 0) {
        const w = (0.62 + 0.06 * Math.sin(t * 60)) * beam;
        s.st.ribbons.strip([[0, -0.1, 0], [0, 3, 0], [0, 9, 0], [0, 26, 0]], () => w * 1.5, () => mul([0.25, 0.7, 1], 0.75 * beam), 2, 0, 1);
        s.st.dots.add([0, 0.12, 0], 1.3, CYAN, 1.6 * beam, 0);
        L.lamps.push({ p: [0, 0.35, 0], r: 0.3, col: mul(CYAN, 7 * beam) }, { p: [0, 1.7, 0], r: 0.5, col: mul(CYAN, 5 * beam) });
        // Motes torn up the light in a turning column.
        const R = rng(21);
        for (let i = 0; i < 420 * s.q; i++) {
          const [a0, r0, sp, ph] = [R() * TAU, 0.15 + 0.6 * R() * R(), 2.6 + 4 * R(), R()];
          const u = (((t - B) * sp * 0.28 + ph) % 1);
          if (t - B < 0.1 && u > (t - B) * 8) continue;
          const y = u * 6.5;
          const a = a0 + y * 1.1;
          const p = at(a, r0 * (1 + 0.1 * y), y);
          s.st.ribbons.strip([at(a - 0.05, r0 * (1 + 0.1 * y), y - 0.16 - 0.04 * sp), p], () => 0.007, () => mul(mix3(CYAN, WHITE, R() * 0.6), 5 * beam * (1 - u)), 0);
        }
      }
      L.rays = 1.1 * beam;
      L.flash = 0.34 * lit;
      L.flashCol = [0.45, 0.8, 1];
      ring(s, [0, 0.05, 0], 0.5 + 6 * easeOut(clamp((t - B) / 1.1)), 0.16, CYAN, t > B ? 1.7 * (1 - clamp((t - B) / 1.1)) : 0, 0.7);
      L.ripple = 0.05 + (t - B) * 0.8;
      L.rippleK = t > B ? 0.7 * Math.max(0, 1 - (t - B) / 0.8) : 0;
      plume(s, { n: 24, seed: 14, time: t - 3.0, from: [0, 0.05, 0], life: 1.5, rise: 1.0, size: 0.32, spread: 0.5, col: DARK, thick: 0.42 * (1 - leave(t, 4.1)) });
      s.quake = shakeOf(t, [[0.85, 0.006], [B, 0.022, 0.45]]);
      L.shake = clamp(s.quake.k * 22);
      air(s, 130, CYAN, 0.8, 0.12 + 0.3 * beam);
    };
  },
};

/** Rail Strike: a row of coils hangs in the dark behind it; the slug crosses them, and the camera goes with it through the Alpha. */
const RAIL_Y = 0.78;
const alphaRail: Film = {
  id: "alphaRail",
  title: "Alpha terminated",
  omega: "Alpha",
  times: { total: 4.9, strike: 1.86, label: 2.85, count: 3.25, back: [4.0, 4.9] },
  cam: [
    { t: 0.7, look: [-0.9, 0.75, 0], az: -58, el: 17, far: 5.2 },
    { t: 1.42, look: [-1.5, 0.78, 0], az: -38, el: 6, far: 3.8 },
    { t: 1.95, look: [0.25, 0.8, 0], az: -6, el: 7, far: 3.1 },
    { t: 2.5, look: [0.95, 0.75, 0], az: 26, el: 14, far: 4.4 },
    { t: 3.95, look: [0.3, 0.3, 0], az: 34, el: 36, far: 5.8 },
  ],
  sounds: (c) => {
    if (c(0.7)) playTargetLock();
    if (c(0.9)) playRailCharge();
    if (c(1.36)) playRailFire();
    if (c(1.86)) playRailImpact();
  },
  make(set) {
    const { b, body } = set;
    const COILS = Array.from({ length: 7 }, (_, i) => {
      const x = -1.75 - i * 0.92;
      const c: V3 = [x, RAIL_Y, 0];
      let id = -1;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        const s0 = bevel(moved(prism(4, k % 3 ? 0.085 : 0.13, k % 3 ? 0.07 : 0.1, k % 3 ? -0.03 : -0.07, k % 3 ? 0.035 : 0.12, k % 3 ? MAT.omega : MAT.metal, Math.PI / 4), (p) => {
          // Standing across the way of the slug, round it.
          const q: V3 = [p[1], p[0] + 0.52, p[2] * 1.55];
          return add(c, [q[0], q[1] * Math.cos(a) - q[2] * Math.sin(a), q[1] * Math.sin(a) + q[2] * Math.cos(a)]);
        }), 0.012, MAT.metal);
        if (id < 0) id = b.add(s0, 90, c);
        else b.onto(id, s0);
      }
      return { id, x, c };
    });
    const slug = b.add(moved(bevel(prism(6, 0.05, 0.004, -0.05, 0.42, MAT.metal), 0.006), (p) => [p[1], p[0], p[2]]), 91, [0, 0, 0]);
    const burst = set.bake(body.ids, {
      v: (c, _i, R) => {
        const off = Math.hypot(c[1] - RAIL_Y, c[2]);
        const k = Math.exp(-off * off * 5);
        const side = unit([0, c[1] - RAIL_Y + 0.08, c[2]]);
        return [k * (3.5 + 6.5 * R()) + 0.5 * R(), side[1] * (0.8 + 2.6 * k * R()) + 0.7 * R(), side[2] * (0.7 + 2.6 * k * R())];
      },
      g: 5.2,
      drag: 0.55,
      seconds: 3.4,
    });
    const near = body.ids.map((id) => 0.12 + 0.55 * Math.exp(-((Math.hypot(b.pieces[id]!.c[1] - RAIL_Y, b.pieces[id]!.c[2]) / 0.32) ** 2)));
    const run = clock([[1.86, 0.7], [1.98, 0.09], [2.42, 0.13], [2.7, 1.3], [3.5, 1.25]]);
    const slugAt = (t: number) => (t < 1.36 ? -9 : t < 1.52 ? lerp(-9, -3.2, seg(t, 1.36, 1.52)) : t < 1.86 ? lerp(-3.2, -0.62, seg(t, 1.52, 1.86)) : -0.62 + run(t) * 15);
    return (s) => {
      const { t, look: L } = s;
      const B = 1.86;
      const since = run(t);
      const x = slugAt(t);
      const lit = pulse(t, B, 0.02, 0.3);
      const go = smooth(3.1, 3.8, t);
      board(s, [{ at: B, speed: 7, amp: 0.22 }]);
      const col: V3 = [0.35, 0.66, 1];
      COILS.forEach((c, i) => {
        const inn = easeOut(seg(t, 0.2 + (6 - i) * 0.05, 0.75 + (6 - i) * 0.05));
        const charge = smooth(0.8 + (6 - i) * 0.07, 0.95 + (6 - i) * 0.07, t) * (1 - smooth(1.9, 2.5, t));
        const hit = x > c.x ? Math.exp(-(x - c.x) * 0.9) * (t > 1.36 ? 1 : 0) : 0;
        const far = (1 - inn) * (3 + i * 0.5) + go * 3.5;
        s.st.table.set(c.id, c.c, [-far * 0.3, far * (i % 2 ? 1 : -0.8), far * (i % 3 ? -0.7 : 0.7)], spin([1, 0, 0], t * (i % 2 ? 1.4 : -1.4) * (1 + 3 * charge) + far), Math.min(1, inn * 1.2) * (1 - go), 0.12 * charge + 0.55 * hit);
        if (inn > 0.6 && go < 0.5) s.st.panels.add(add(c.c, [0, 0, 0]), [0, 0.62, 0], [0, 0, 0.62], 4, 0.07 + 0.05 * hit, t * (i % 2 ? 1.6 : -1.6), col, (0.12 + 0.9 * charge + 3 * hit) * inn, i * 0.13);
      });
      // The sight line, then the slug on its burning way.
      const sight = smooth(0.25, 0.7, t) * (1 - smooth(1.3, 1.4, t));
      s.st.ribbons.strip([[-12, RAIL_Y, 0], [-4, RAIL_Y, 0], [-0.3, RAIL_Y, 0]], () => 0.05, () => mul(RED, 1.7 * sight), 4, 0.3, 0.6);
      s.st.dots.add([-0.36, RAIL_Y, 0], 0.16, RED, 2.6 * sight, 1);
      const flying = t > 1.36 && x < 9;
      s.st.table.set(slug, [0, 0, 0], flying ? [x, RAIL_Y, 0] : [0, -99, 0], spin([1, 0, 0], t * 30), flying ? 1 : 0, 0.9);
      if (t > 1.36) {
        const age = Math.exp(-Math.max(0, t - 1.9) * 3.2);
        const head: V3 = [x + 0.3, RAIL_Y, 0];
        const tail = Math.max(-12, x - 7);
        s.st.ribbons.strip(Array.from({ length: 14 }, (_, i) => [lerp(tail, x, i / 13), RAIL_Y + 0.02 * Math.sin(i * 2.1 + t * 8) * (1 - i / 13), 0.02 * Math.cos(i * 1.7) * (1 - i / 13)] as V3), (k) => 0.05 + 0.10 * k, (k) => mul(mix3([1, 0.45, 0.15], col, k), 2.6 * age * k * k), 0);
        if (flying) {
          s.st.dots.add(head, 0.4, col, 1.5, 0);
          s.st.dots.add(head, 0.2, WHITE, 2.2, 1);
          L.lamps.push({ p: head, r: 0.06, col: mul(col, 3) });
          // The cone of shocked air round its nose.
          for (let i = 0; i < 3; i++) ring(s, [x + 0.34 - i * 0.2, RAIL_Y, 0], 0.07 + i * 0.13, 0.3, col, 0.65 - i * 0.18, i, [1, 0, 0]);
        }
      }
      L.eye = [0, RAIL_Y, 0];
      L.rayCol = [0.8, 0.75, 1];
      if (t < B) {
        stand(s, { up: easeOut(seg(t, 0.08, 0.7)) });
        L.emerge = 1 - smooth(0.62, 0.85, t);
        L.lamps.push({ p: body.heart, r: 0.15, col: mul(VIOLET, 0.6) });
      } else {
        fly(s, burst, since, { heat: (n) => near[n]! * Math.exp(-since * (1.8 + (n % 4) * 0.6)), gone: () => leave(t, 4.0) });
        L.heatCol = [1, 0.42, 0.3];
        L.crack = 0.6 * Math.exp(-since * 3);
        const cone = (sd: number, n: number, k: number, back = false) =>
          sparks(s, { n, seed: sd, time: since, from: [back ? -0.3 : 0.25, RAIL_Y, 0], spread: 0.16, v: (R) => { const a = R() * TAU; const o = (back ? 0.9 : 0.42) * Math.sqrt(R()); const v = (back ? -2.5 : 5) - (back ? 3 : -11) * R(); return [v, Math.abs(v) * o * Math.sin(a), Math.abs(v) * o * Math.cos(a)]; }, col: [1, 0.72, 0.42], cool: [1, 0.2, 0.12], life: 1.5, drag: 1.7, trail: 0.05, k });
        cone(41, 420, 0.95);
        cone(43, 130, 0.8, true);
        L.vols.push({ c: [0.45 + 1.1 * easeOut(clamp(since)), RAIL_Y + 0.1 * since, 0], r: 0.35 + 0.75 * easeOut(clamp(since / 0.9)), stretch: [1.7, 0.8, 0.8], gone: clamp(since / 1.5), heat: 1.0 * Math.exp(-since * 3), thick: 1.4, tint: [1, 0.36, 0.32], smoke: [0.09, 0.08, 0.10] });
        L.lamps.push({ p: [0.35, RAIL_Y, 0], r: 0.2, col: mul([1, 0.6, 0.5], 9 * lit + 1.6 * Math.exp(-since * 2)) });
        heartLight(s, 1.4 * lit, [1, 0.6, 0.7], [0.1, RAIL_Y, 0], 0.4);
        ring(s, [0.1 + since * 0.9, RAIL_Y, 0], 0.2 + 1.25 * easeOut(clamp(since / 0.8)), 0.2, col, 1.2 * (1 - clamp(since / 0.8)), 0.4, [1, 0, 0]);
        ring(s, [0, 0.05, 0], 0.3 + 5 * easeOut(clamp(since / 1.2)), 0.2, col, 1.1 * (1 - clamp(since / 1.2)), 0.2);
        L.flash = 0.2 * lit;
        L.flashCol = [0.7, 0.75, 1];
        L.rays = 0.9 * lit;
        L.ripple = 0.03 + since * 0.8;
        L.rippleK = 1.0 * Math.max(0, 1 - since / 0.7);
      }
      L.scorchK = smooth(B, B + 0.3, t) * 0.7 * (1 - leave(t, 4.1));
      s.quake = shakeOf(t, [[1.38, 0.006], [B, 0.034, 0.18]]);
      L.shake = clamp(s.quake.k * 25);
      plume(s, { n: 22, seed: 24, time: t - 2.7, from: [0.1, 0.1, 0], life: 1.6, rise: 0.9, size: 0.3, spread: 0.45, col: DARK, thick: 0.45 * (1 - leave(t, 4.1)) });
      air(s, 130, col, 0.7);
    };
  },
};

/** Alpha Erased: a sheet of light comes down through it; what it has passed is only points of light, and the wind takes them. */
const alphaErase: Film = {
  id: "alphaErase",
  title: "Alpha erased",
  omega: "Alpha",
  times: { total: 5.0, strike: 1.95, label: 3.05, count: 3.45, back: [4.05, 5.0] },
  cam: [
    { t: 0.75, look: [0, 0.75, 0], az: 30, el: 22, far: 4.4 },
    { t: 1.9, look: [0, 0.75, 0], az: -14, el: 12, far: 3.5 },
    { t: 3.0, look: [0, 1.0, 0], az: -58, el: 15, far: 4.7 },
    { t: 4.0, look: [0, 0.4, 0], az: -72, el: 34, far: 5.6 },
  ],
  sounds: (c) => {
    if (c(0.72)) playTargetLock();
    if (c(0.9)) playEraseScan();
    if (c(2.15)) playEraseUnravel();
  },
  make(set) {
    const { body, b } = set;
    // The points: laid out on a fine lattice inside its pieces.
    const R0 = rng(55);
    const G = 0.05;
    const seen = new Set<string>();
    const pts: { p: V3; k: number; a: number }[] = [];
    for (let n = 0; n < 24000 && pts.length < 2300; n++) {
      const pc = b.pieces[body.ids[Math.floor(R0() * body.ids.length)]!]!;
      const d = unit([R0() - 0.5, R0() - 0.5, R0() - 0.5]);
      const q = add(pc.c, mul(d, pc.r * 0.62 * Math.cbrt(R0())));
      const p = q.map((x) => Math.round(x / G) * G) as V3;
      const key = p.map((x) => Math.round(x / G)).join();
      if (p[1] < 0.02 || seen.has(key)) continue;
      seen.add(key);
      pts.push({ p, k: R0(), a: Math.atan2(p[2], p[0]) });
    }
    return (s) => {
      const { t, look: L } = s;
      board(s, [{ at: 2.95, speed: 6, amp: 0.13 }]);
      const down = 1.62 - 1.66 * ease(seg(t, 0.92, 1.9));
      const on = smooth(0.75, 0.95, t) * (1 - smooth(1.9, 2.05, t));
      const tint: V3 = [0.16, 0.85, 1];
      L.scan = { n: [0, 1, 0], d: down, on: Math.max(on, 0.001), col: tint };
      L.emerge = 1 - smooth(0.62, 0.85, t);
      if (t < 1.95) stand(s, { up: easeOut(seg(t, 0.08, 0.7)), shiver: 0.004 * on });
      else hide(s, body.ids);
      const y = Math.max(0.02, down);
      const w = 0.95;
      flatPanel(s, [0, y, 0], w, 6, 0, 0, tint, 1.0 * on, 0.2);
      // Three beams hold the sheet up.
      for (let i = 0; i < 3; i++) {
        const p = at((i / 3) * TAU + Math.PI / 2, w * 0.95, 0);
        s.st.ribbons.strip([[p[0], 0, p[2]], [p[0], y, p[2]], [p[0], 6, p[2]]], () => 0.035, () => mul(tint, 1.1 * on), 4, i * 0.3, 0.8);
        s.st.dots.add([p[0], y, p[2]], 0.13, tint, 2 * on, 1);
      }
      L.lamps.push({ p: [0, y + 0.1, 0], r: 0.35, col: mul(tint, 2.6 * on) }, { p: body.heart, r: 0.2, col: mul(VIOLET, 0.7 * (1 - seg(t, 1, 1.9))) });
      // The lattice, then the wind: a whirl that tightens and is gone upwards.
      const tr = smooth(1.85, 2.15, t);
      const n = Math.round(pts.length * s.q);
      let heart = 0;
      for (let i = 0; i < n; i++) {
        const { p, k, a } = pts[i]!;
        if (p[1] < down) continue;
        const born = clamp((p[1] - down) * 12);
        // From the top down it lets go.
        const u = clamp((t - 2.1 - (1.55 - p[1]) * 0.34 - k * 0.14) / 0.95);
        const j = 0.006 * tr;
        let q: V3 = [p[0] + Math.sin(t * 40 + i) * j, p[1] + Math.cos(t * 37 + i * 2) * j, p[2] + Math.sin(t * 43 + i * 3) * j];
        const fresh = Math.exp(-Math.max(0, p[1] - down) * 5) * on;
        let kk = born * (0.55 + 0.5 * Math.sin(t * 9 + k * 20) ** 2 + 2.4 * fresh);
        let c = mix3(mix3(VIOLET, tint, 0.25 + 0.5 * k), WHITE, 0.55 * fresh);
        if (u > 0) {
          const r = Math.hypot(p[0], p[2]);
          const e = u * u;
          const ang = a + 5.2 * e + u * 0.8;
          const wide = r + 0.75 * Math.sin(Math.PI * Math.min(1, u * 1.05)) * (0.5 + k) - r * 0.85 * e;
          const to: V3 = [Math.cos(ang) * wide, p[1] + 2.9 * e * (0.6 + k * 0.7) + 0.1 * u, Math.sin(ang) * wide];
          const pr = Math.max(0, u - 0.035);
          const e1 = pr * pr;
          const an1 = a + 5.2 * e1 + pr * 0.8;
          const w1 = r + 0.75 * Math.sin(Math.PI * Math.min(1, pr * 1.05)) * (0.5 + k) - r * 0.85 * e1;
          kk *= (1 - u) ** 0.7 * 1.5;
          c = mix3(c, tint, u);
          s.st.ribbons.strip([[Math.cos(an1) * w1, p[1] + 2.9 * e1 * (0.6 + k * 0.7) + 0.1 * pr, Math.sin(an1) * w1], to], () => 0.0085, () => mul(c, kk * 2.2), 0);
          q = to;
          heart += 1;
        }
        s.st.dots.add(q, 0.021 + 0.012 * fresh, c, kk * 1.25, 1);
      }
      const flow = clamp((heart / Math.max(1, n)) * 2.2) * (1 - smooth(3.0, 3.6, t));
      L.lamps.push({ p: [0, 1.2 + (t - 2) * 1.0, 0], r: 0.5, col: mul(tint, 2.4 * flow + 0.9 * tr * (1 - smooth(2.3, 2.9, t))) });
      const gone = pulse(t, 2.95, 0.05, 0.3);
      ring(s, [0, 0.05, 0], 0.3 + 5.5 * easeOut(clamp((t - 2.95) / 1.0)), 0.16, tint, t > 2.95 ? 1.3 * (1 - clamp((t - 2.95) / 1.0)) : 0, 0.5);
      heartLight(s, 1.3 * gone, tint, [0, 3.0, 0], 0.45);
      L.flash = 0.16 * gone;
      L.flashCol = [0.4, 0.85, 1];
      L.eye = [0, 1.2, 0];
      L.rayCol = tint;
      L.rays = 0.4 * on + 0.5 * flow;
      L.scorchK = 0.55 * smooth(1.7, 2, t) * (1 - leave(t, 4.1));
      s.quake = shakeOf(t, [[2.95, 0.01]]);
      air(s, 160, tint, 0.9, 0.1 + 0.35 * flow);
    };
  },
};

/** Burnout: nothing touches it; it is overloaded from within, glows through, and blows its top like a volcano. */
const alphaBurnout: Film = {
  id: "alphaBurnout",
  title: "Alpha burnout",
  omega: "Alpha",
  times: { total: 4.9, strike: 1.96, label: 2.95, count: 3.35, back: [4.0, 4.9] },
  cam: [
    { t: 0.75, look: [0, 0.6, 0], az: 20, el: 25, far: 4.2 },
    { t: 1.85, look: [0, 0.75, 0], az: 2, el: 9, far: 2.9 },
    { t: 2.45, look: [0, 1.45, 0], az: -10, el: 5, far: 5.0 },
    { t: 3.95, look: [0, 0.45, 0], az: -32, el: 32, far: 5.6 },
  ],
  sounds: (c) => {
    if (c(0.6)) playBurnoutHeat();
    [0.98, 1.34, 1.66].forEach((x, i) => c(x) && playBurnoutSurge(i));
    if (c(1.96)) playBurnoutBlow();
  },
  make(set) {
    const { body, b } = set;
    const SURGE = [0.98, 1.34, 1.66];
    const burst = set.bake(body.ids, {
      v: (c, _i, R) => {
        const part = b.pieces[body.ids[_i]!]!.part;
        const a = Math.atan2(c[2], c[0]);
        if (part === 0) return [Math.cos(a) * (0.5 + 1.5 * R()), 3.5 + 6.5 * R() * (0.4 + c[1] * 0.6), Math.sin(a) * (0.5 + 1.5 * R())];
        return [Math.cos(a) * (0.7 + 1.3 * R()), 0.4 + 2.2 * R() * c[1], Math.sin(a) * (0.7 + 1.3 * R())];
      },
      g: 5.6,
      drag: 0.35,
      seconds: 3.4,
      bounce: 0.25,
    });
    const run = clock([[1.96, 1.2], [2.08, 0.35], [2.5, 0.5], [2.8, 1.35], [3.6, 1.3]]);
    return (s) => {
      const { t, look: L } = s;
      const B = 1.96;
      const since = run(t);
      const heat = smooth(0.5, 1.9, t);
      const throb = SURGE.reduce((a, x, i) => a + pulse(t, x, 0.05, 0.13) * (0.45 + 0.28 * i), 0);
      const lit = pulse(t, B, 0.03, 0.4);
      const cool = t < B ? 0 : Math.exp(-(t - B) * 0.9);
      L.heatCol = FIRE;
      L.veinCol = mix3(VIOLET, FIRE, smooth(0.4, 0.95, t));
      L.rayCol = FIRE;
      L.eye = body.heart;
      L.scorch = [0, 0, 1.0] as V3 & { length: 3 };
      L.scorchK = Math.max(0.7 * smooth(0.9, 1.9, t), t > B ? 1 : 0) * (1 - leave(t, 4.1));
      board(s, [...SURGE.map((x, i) => ({ at: x, speed: 7, amp: 0.05 + 0.035 * i })), { at: B, speed: 6.5, amp: 0.3 }], (tl) => (tl.d < 0.1 ? { heat: t < B ? heat * 0.9 + throb * 0.4 : 1.15 * cool } : undefined));
      SURGE.forEach((x, i) => ring(s, [0, 0.05, 0], 0.4 + 3 * easeOut(clamp((t - x) / 0.6)), 0.22, FIRE, t > x ? (0.8 + 0.3 * i) * (1 - clamp((t - x) / 0.6)) : 0, i * 0.3));
      if (t < B) {
        const swell = throb * 0.05 + smooth(1.75, B, t) * 0.06;
        stand(s, { up: easeOut(seg(t, 0.08, 0.7)), heat: 0.62 * heat ** 1.6 + 0.35 * throb, apart: 0.05 * heat + swell, scale: 1 + swell, shiver: 0.012 * heat });
        L.emerge = 1 - smooth(0.62, 0.85, t);
        L.veins = 0.8 + 2.6 * heat + 2 * throb;
        L.crack = 0.5 * heat + 0.5 * throb;
        L.lamps.push({ p: body.heart, r: 0.14, col: mul(mix3(VIOLET, FIRE, smooth(0.4, 1, t)), 0.6 + 2.6 * heat + 4 * throb) });
        heartLight(s, 0.5 * heat + 0.9 * throb, FIRE, body.heart, 0.22);
        for (let i = 0; i < 5; i++) if (throb > 0.15) lightning(s, add(at(i * 1.26, 0.45, 0.5 + 0.1 * i), [0, 0, 0]), at(i * 1.26 + 0.3 * Math.sin(t * 9 + i), 1.15, 0.02), { seed: i, col: [1, 0.5, 0.2], k: Math.min(1, throb), wide: 0.05 });
        plume(s, { n: 24, seed: 34, time: t - 0.9, from: [0, 0.5, 0], life: 1.3, rise: 1.6, size: 0.26, spread: 0.35, col: [0.03, 0.022, 0.02], hot: [0.5, 0.12, 0.03], thick: 0.35 * heat });
      } else {
        fly(s, burst, since, { heat: (n) => 0.74 * Math.exp(-since * (0.75 + (n % 5) * 0.22)), gone: () => leave(t, 4.0) });
        L.crack = 0.9 * Math.exp(-since);
        L.veins = 1.6 * Math.exp(-since);
        const jet = Math.exp(-Math.max(0, t - 2.3) * 2.6) * (1 - smooth(2.45, 2.85, t));
        L.vols.push(
          { c: [0, 1.5 + since * 0.35, 0], r: 0.62 + 0.5 * easeOut(clamp(since)), stretch: [0.7, 2.0, 0.7], gone: clamp(since / 1.7), heat: 1.2 * Math.exp(-since * 1.7), thick: 1.6, tint: [1, 0.40, 0.09], smoke: [0.085, 0.07, 0.07], rise: since * 0.45 },
          { c: [0, 0.25, 0], r: 0.6 + 1.0 * easeOut(clamp(since)), stretch: [1.25, 0.5, 1.25], gone: clamp(since / 1.2) * 0.95, heat: 1.0 * Math.exp(-since * 2.4), thick: 1.2, tint: [1, 0.34, 0.07], smoke: [0.08, 0.065, 0.065] },
        );
        // The fountain: molten drops thrown up, falling, bouncing on the tiles.
        for (let w = 0; w < 3; w++)
          sparks(s, { n: 230, seed: 50 + w, time: since - w * 0.13, from: [0, 0.6, 0], spread: 0.22, v: (R) => { const a = R() * TAU; const o = 0.35 + 2.1 * R(); return [Math.cos(a) * o, 3.6 + 5.2 * R(), Math.sin(a) * o]; }, col: [1, 0.62, 0.24], cool: [1, 0.13, 0.03], life: 2.3, g: 6, drag: 0.35, size: 0.015, trail: 0.05, k: 0.95 });
        s.st.ribbons.strip([[0, 0.1, 0], [0, 1.6, 0], [0, 4.6, 0]], (k) => (0.42 - 0.12 * k) * jet, (k) => mul(FIRE, 0.9 * jet * (1 - k)), 2, 0, 0.7);
        L.lamps.push({ p: [0, 0.6, 0], r: 0.25, col: mul(FIRE, 14 * lit + 3.2 * cool) }, { p: [0, 2.0, 0], r: 0.6, col: mul(FIRE, 10 * lit + 2 * jet) });
        L.rays = 1.2 * lit;
        L.flash = 0.26 * lit;
        L.flashCol = [1, 0.62, 0.32];
        L.ripple = 0.04 + since * 0.7;
        L.rippleK = 1.0 * Math.max(0, 1 - since / 0.9);
        ring(s, [0, 0.06, 0], 0.4 + 5 * easeOut(clamp(since / 1.1)), 0.2, FIRE, 1.5 * (1 - clamp(since / 1.1)), 0.1);
        plume(s, { n: 34, seed: 35, time: t - 2.45, from: [0, 0.3, 0], life: 2.0, rise: 2.0, size: 0.42, spread: 0.5, col: [0.03, 0.026, 0.026], hot: [0.35, 0.08, 0.02], thick: 0.6 * (1 - leave(t, 4.1)) });
      }
      s.quake = shakeOf(t, [...SURGE.map((x, i) => [x, 0.007 + 0.004 * i] as const), [B, 0.034, 0.3]]);
      L.shake = clamp(s.quake.k * 22);
      air(s, 170, FIRE, 0.4 + heat, 0.2 + 0.5 * heat);
    };
  },
};

/** Tether Rip: three harpoons out of the dark bite into its claws; the lines go taut, and it is torn in three. */
const alphaTether: Film = {
  id: "alphaTether",
  title: "Alpha torn",
  omega: "Alpha",
  times: { total: 5.0, strike: 2.0, label: 2.95, count: 3.35, back: [4.05, 5.0] },
  cam: [
    { t: 0.7, look: [0, 0.65, 0], az: -20, el: 24, far: 5.0 },
    { t: 1.35, look: [0, 0.75, 0], az: -4, el: 13, far: 4.3 },
    { t: 1.95, look: [0, 0.78, 0], az: 14, el: 9, far: 3.2 },
    { t: 2.6, look: [0, 0.7, 0], az: 32, el: 17, far: 5.2 },
    { t: 4.0, look: [0, 0.35, 0], az: 44, el: 36, far: 5.8 },
  ],
  sounds: (c) => {
    [0.95, 1.1, 1.25].forEach((x, i) => c(x) && playTetherHook(i));
    if (c(1.4)) playTetherStrain();
    if (c(2.0)) playTetherRip();
  },
  make(set) {
    const { body, b } = set;
    const HIT = [0.95, 1.1, 1.25];
    const A = [0, 1, 2].map((i) => (i / 3) * TAU + Math.PI / 6);
    const dirs = A.map((a) => unit([Math.cos(a), 0.3, Math.sin(a)]) as V3);
    const bite = A.map((a) => at(a, 0.6, 0.58));
    const hooks = dirs.map((_d, i) => {
      const id = b.add(bevel(prism(6, 0.03, 0.055, 0.05, 0.42, MAT.metal), 0.006), 90, [0, 0, 0]);
      b.onto(id, bevel(prism(6, 0.075, 0.055, 0.42, 0.52, MAT.metal), 0.008));
      b.onto(id, prism(6, 0.005, 0.045, -0.1, 0.05, MAT.trim));
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + i;
        b.onto(id, moved(prism(4, 0.004, 0.024, -0.06, 0.24, MAT.metal), (p) => [p[0] + Math.cos(a) * (0.05 + (p[1] + 0.06) * 0.42), p[1], p[2] + Math.sin(a) * (0.05 + (p[1] + 0.06) * 0.42)]));
      }
      b.onto(id, prism(6, 0.05, 0.05, 0.3, 0.335, MAT.glow));
      return id;
    });
    const group = (c: V3) => dirs.reduce((best, d, i) => (dot(c, [d[0], 0, d[2]]) > dot(c, [dirs[best]![0], 0, dirs[best]![2]]) ? i : best), 0);
    const mine = body.ids.map((id) => group(b.pieces[id]!.c));
    const torn = set.bake(body.ids, {
      v: (c, i, R) => add(mul(dirs[mine[i]!]!, 1.6 + 1.3 * R()), [(R() - 0.5) * 0.7 + c[0], 0.9 * R() + 0.3, (R() - 0.5) * 0.7 + c[2]]),
      w: (_c, _i, R) => [(R() - 0.5) * 7, (R() - 0.5) * 7, (R() - 0.5) * 7],
      // The lines go on pulling.
      pull: (_p, _v, t, i) => (i % 4 === 3 ? [0, -4.5, 0] : mul(dirs[mine[i]!]!, 8 * Math.min(1, t * 2))),
      g: 0.6,
      drag: 0.35,
      seconds: 3,
    });
    const run = clock([[2.0, 1.0], [2.1, 0.16], [2.5, 0.2], [2.8, 1.3], [3.6, 1.3]]);
    const cable: V3 = [1.0, 0.55, 0.2];
    return (s) => {
      const { t, look: L } = s;
      const B = 2.0;
      const since = run(t);
      const strain = smooth(1.35, 1.95, t);
      const lit = pulse(t, B, 0.03, 0.3);
      board(s, [{ at: B, speed: 6.5, amp: 0.24 }]);
      const tug: V3 = t > 1.25 && t < B ? [Math.sin(t * 23) * 0.022 * strain, Math.abs(Math.sin(t * 17)) * 0.06 * strain, Math.cos(t * 19) * 0.022 * strain] : [0, 0, 0];
      const jolt = HIT.reduce((a, x, i) => add(a, mul(dirs[i]!, -0.09 * pulse(t, x, 0.02, 0.09))), [0, 0, 0] as V3);
      const off = smooth(3.0, 3.7, t);
      hooks.forEach((id, i) => {
        const d = dirs[i]!;
        const fly1 = seg(t, HIT[i]! - 0.42, HIT[i]!);
        let p = add(bite[i]!, mul(d, (1 - fly1) * 11));
        if (t >= HIT[i]!) p = add(add(bite[i]!, tug), add(jolt, mul(d, 0.10 * strain)));
        if (t >= B) p = add(add(bite[i]!, mul(d, 0.1)), mul(d, 1.9 * since + 3.4 * since * since * 0.8));
        const shown = t > HIT[i]! - 0.42 && off < 1;
        s.st.table.set(id, [0, 0, 0], shown ? p : [0, -99, 0], upTo(d), 1.25, t < HIT[i]! ? 0.25 : 0.1 * strain, off, 0, 0.8 + strain);
        if (!shown) return;
        const foot = add(p, mul(d, 0.6));
        const far = add(p, mul(d, 34));
        const slack = t < HIT[i]! ? 0.25 : 0.55 * (1 - smooth(HIT[i]!, 1.5, t)) + (t > B ? 0 : 0.0);
        const N = 22;
        s.st.ribbons.strip(
          Array.from({ length: N }, (_, k) => {
            const u = k / (N - 1);
            const e = u * u * u;
            const hum = 0.02 * strain * Math.sin(k * 2.2 + t * 90) * (t < B ? 1 : 0);
            return add(add(foot, mul(sub(far, foot), e)), [hum, -slack * Math.sin(Math.PI * Math.sqrt(u)) * 1.6 + slack * 0.35 * Math.sin(u * 14 - t * 22) + hum, hum]);
          }),
          () => 0.055,
          () => mul(cable, (0.75 + 1.7 * strain * (t < B ? 1 : 0.6)) * (1 - off)),
          1,
          i * 0.31,
          0.5,
        );
        s.st.dots.add(foot, 0.14, cable, (0.8 + strain) * (1 - off), 1);
        sparks(s, { n: 60, seed: 60 + i, time: t - HIT[i]!, from: bite[i]!, v: (R) => add(mul(d, 1 + 3 * R()), [(R() - 0.5) * 4, R() * 3, (R() - 0.5) * 4]), col: [1, 0.75, 0.4], cool: [1, 0.25, 0.05], life: 0.8, k: 0.9 });
        const h = pulse(t, HIT[i]!, 0.015, 0.09);
        s.st.dots.add(bite[i]!, 0.55, cable, 2 * h, 0);
        if (h > 0.02) L.lamps.push({ p: add(bite[i]!, mul(d, 0.2)), r: 0.12, col: mul(cable, 5 * h) });
      });
      L.eye = body.heart;
      if (t < B) {
        stand(s, { up: easeOut(seg(t, 0.08, 0.7)), shift: add(tug, jolt), apart: 0.13 * strain, heat: 0.28 * strain * strain, shiver: 0.012 * strain });
        L.emerge = 1 - smooth(0.62, 0.85, t);
        L.crack = strain * 0.95;
        L.veins = 0.8 + 2 * strain;
        L.rays = 0.5 * strain;
        L.lamps.push({ p: body.heart, r: 0.14, col: mul(VIOLET, 0.5 + 3.2 * strain) });
        heartLight(s, 0.8 * strain, VIOLET, body.heart, 0.2);
      } else {
        fly(s, torn, since, { heat: (n) => 0.62 * Math.exp(-since * (1.2 + (n % 5) * 0.3)), gone: () => leave(t, 3.95) });
        L.crack = 0.9 * Math.exp(-since * 1.6);
        // The last of its light stretches between the three parts and snaps.
        const arc = Math.max(0, 1 - since / 0.62);
        for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) if (arc > 0) lightning(s, [0, body.heart[1], 0], add(bite[i]!, mul(dirs[i]!, 1.9 * since)), { seed: i * 3 + k, col: VIOLET, k: 1.3 * arc, wide: 0.075, jag: 0.24, steps: 12 });
        sparks(s, { n: 330, seed: 71, time: since, from: body.heart, spread: 0.45, v: (R, i) => add(mul(dirs[i % 3]!, 1.5 + 6 * R()), [(R() - 0.5) * 3, (R() - 0.3) * 3, (R() - 0.5) * 3]), col: mix3(VIOLET, WHITE, 0.55), cool: MAGENTA, life: 1.4, drag: 1.1, k: 0.85 });
        L.vols.push({ c: [0, 0.65, 0], r: 0.35 + 0.95 * easeOut(clamp(since / 1.1)), gone: clamp(since / 1.5), heat: 0.95 * Math.exp(-since * 2.8), thick: 1.2, tint: [0.62, 0.24, 1], smoke: [0.09, 0.075, 0.115] });
        L.lamps.push({ p: [0, 0.7, 0], r: 0.22, col: mul(mix3(VIOLET, WHITE, 0.3), 8 * lit + 1.4 * Math.exp(-since)) });
        heartLight(s, 1.8 * lit, VIOLET, body.heart, 0.45);
        ring(s, [0, 0.05, 0], 0.3 + 4.6 * easeOut(clamp(since / 1.1)), 0.18, VIOLET, 1.3 * (1 - clamp(since / 1.1)), 0.6);
        L.flash = 0.3 * lit;
        L.flashCol = [0.8, 0.6, 1];
        L.rays = 1.1 * lit;
        L.ripple = 0.04 + since * 0.8;
        L.rippleK = 0.9 * Math.max(0, 1 - since / 0.8);
        plume(s, { n: 22, seed: 74, time: t - 2.6, from: [0, 0.05, 0], life: 1.6, rise: 0.9, size: 0.3, spread: 0.45, col: DARK, thick: 0.45 * (1 - leave(t, 4.1)) });
      }
      L.scorchK = smooth(B, B + 0.2, t) * 0.8 * (1 - leave(t, 4.1));
      s.quake = shakeOf(t, [...HIT.map((x) => [x, 0.011, 0.1] as const), [B, 0.03, 0.22]]);
      L.shake = clamp(s.quake.k * 22);
      air(s, 130, mix3(VIOLET, cable, 0.4), 0.8);
    };
  },
};

export const ALPHA: Film[] = [alphaDown, alphaPurge, alphaRail, alphaErase, alphaBurnout, alphaTether];
