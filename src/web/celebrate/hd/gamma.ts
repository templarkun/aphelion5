/**
 * The three Gamma kills in high detail (designer 2026-12-25: "gamma 8-9s ... even more spectacular than
 * beta"): the whole Field takes part. Each keeps the idea and the name of its first version
 * (horizonFx.ts, arrayFx.ts, shatterFx.ts). A Gamma leaves no Wreck.
 */

import { playArrayArm, playBossCoreCritical, playCataclysmShockwave, playDimensionalRift, playGammaCollapse, playGammaCut, playGammaJet, playLatticeLock, playSectorLand, playSectorPurified, playSlowMoShatter, playShieldBreak, playTargetLock, playVoidCollapse } from "../../briefing/soundHooks.js";
import { add, air, at, board, clamp, clock, CRIMSON, CYAN, DARK, domeCells, ease, easeOut, flatPanel, flownTo, fly, GOLD, heartLight, hide, inflow, lean, leave, len, lerp, lightning, mix3, mul, mulQ, plume, pulse, Q0, ring, rng, rot, seg, shakeOf, smooth, spin, sparks, stand, standing, sub, TAU, unit, VIOLET, WHITE, type Film, type V3 } from "./film.js";
import { bevel, MAT, moved, prism } from "./solid.js";

/** Where something is on its way into the hole: round and round, faster and closer. `u` 0..1. */
const swallowed = (p: V3, H: V3, u: number, turns: number, tilt = 0.32): V3 => {
  const d = sub(p, H);
  const r0 = Math.hypot(d[0], d[2]);
  const a = Math.atan2(d[2], d[0]) + turns * u ** 1.6 * TAU;
  const r = r0 * (1 - u) ** 0.75 + 0.35 * Math.sin(Math.PI * u) * (r0 < 0.6 ? 1 : 0);
  const flat = d[1] * (1 - smooth(0, 0.75, u));
  return add(H, [Math.cos(a) * r, flat + tilt * r * Math.sin(a) * smooth(0.1, 0.8, u), Math.sin(a) * r]);
};

/** Event Horizon: a hole opens over it; the Gamma and the sectors round it are torn loose and swallowed; it closes, and gives the light back. */
const HOLE: V3 = [0, 2.15, 0];
const gammaHorizon: Film = {
  id: "gammaHorizon",
  title: "Gamma collapsed",
  omega: "Gamma",
  times: { total: 9.0, strike: 4.6, label: 6.7, count: 7.2, back: [7.95, 9.0] },
  cam: [
    { t: 1.0, look: [0, 1.2, 0], az: -34, el: 20, far: 7.6 },
    { t: 2.4, look: [0, 1.6, 0], az: -10, el: 9, far: 6.8 },
    { t: 3.9, look: [0, 1.9, 0], az: 24, el: 12, far: 6.6 },
    { t: 5.0, look: [0, 2.1, 0], az: 48, el: 8, far: 5.0 },
    { t: 5.5, look: [0, 2.0, 0], az: 56, el: 6, far: 8.6 },
    { t: 6.6, look: [0, 0.9, 0], az: 78, el: 17, far: 9.4 },
    { t: 7.9, look: [0, 0.2, 0], az: 98, el: 40, far: 9.0 },
  ],
  sounds: (c) => {
    if (c(0.85)) playTargetLock();
    if (c(1.6)) playGammaCollapse();
    if (c(4.95)) playVoidCollapse();
    if (c(5.42)) playGammaJet();
    LAND.forEach((x, i) => c(x) && playSectorLand(i, LAND.length));
  },
  make(set) {
    const { b, body, tiles } = set;
    // The hole itself: a ball of nothing.
    let ball = -1;
    for (let i = 0; i < 9; i++) {
      const y = (k: number) => -Math.cos((k / 9) * Math.PI);
      const r = (k: number) => Math.sin((k / 9) * Math.PI);
      const s0 = moved(prism(26, r(i), r(i + 1), y(i), y(i + 1), MAT.void), (p) => add(p, HOLE));
      if (ball < 0) ball = b.add(s0, 90, HOLE);
      else b.onto(ball, s0);
    }
    const OPEN = 1.7;
    const JET = 5.42;
    const R0 = rng(5);
    // Top first, outside first.
    const go = body.ids.map((id) => {
      const c = b.pieces[id]!.c;
      return { at: 2.15 + 1.35 * clamp(1 - c[1] / 3.2) + 0.35 * R0(), t: 1.0 + 0.35 * R0(), n: 1.1 + 0.8 * R0(), ax: unit([R0() - 0.5, R0() - 0.5, R0() - 0.5]) as V3 };
    });
    const loose = tiles.filter((x) => x.d < 3.7).sort((a, c) => a.d - c.d);
    const V: V3 = mix3(VIOLET, [1, 0.5, 0.75], 0.25);
    return (s) => {
      const { t, look: L } = s;
      const open = easeOut(seg(t, OPEN, OPEN + 0.5));
      const full = smooth(3.0, 4.7, t);
      const shut = ease(seg(t, 4.9, 5.22));
      const rad = (0.47 * open + 0.30 * full) * (1 - shut) + 0.02 * Math.sin(t * 9) * open * (1 - shut);
      const hold = smooth(5.12, 5.24, t) * (t < JET ? 1 : 0);
      const lit = pulse(t, JET, 0.03, 0.5);
      const after = Math.max(0, t - JET);
      const pull = open * (1 - shut);
      L.veinCol = VIOLET;
      L.heatCol = mix3(VIOLET, [1, 0.45, 0.3], 0.45);
      L.rayCol = V;
      L.eye = t < JET ? HOLE : [0, 1.2, 0];
      s.st.table.set(ball, HOLE, [0, 0, 0], Q0, rad > 0.03 ? rad : 0);
      if (rad > 0.02) L.hole = { p: HOLE, r: rad, k: Math.min(1, pull * 1.2) };
      // The sectors: shaken, torn loose nearest first, round the hole and in; flung back to their places.
      const LAND0 = 5.75;
      board(s, [{ at: 0.85, speed: 6, amp: 0.10 }, { at: OPEN, speed: 6, amp: 0.2 }, ...LAND.slice(0, 7).map((x, i) => ({ at: x, speed: 7, amp: 0.10, from: [loose[i]?.x ?? 0, 0, loose[i]?.z ?? 0] as V3 })), { at: JET, speed: 7, amp: 0.3 }], (tl) => {
        const n = loose.indexOf(tl);
        const tug = pull * 0.16 / (1 + tl.d * 0.3);
        if (n < 0) return { d: [0, tug * (1 + 0.3 * Math.sin(t * 7 + tl.x)), 0], q: lean(tl, 0.10 * pull) };
        const t0 = 2.75 + n * 0.17;
        const land = LAND0 + n * 0.12;
        const back = seg(t, land - 0.42, land);
        if (t >= land) return { heat: 0.9 * Math.exp(-(t - land) * 3) };
        if (t > JET) {
          // Out of the light it comes back, turning over, and slams home.
          const e = back * back;
          const from: V3 = add([tl.x * 0.6, 7.5, tl.z * 0.6], [0, 0, 0]);
          return { d: sub(mix3(from, [tl.x, 0, tl.z], e), [tl.x, 0, tl.z]), q: spin([tl.z + 0.2, 0, -tl.x + 0.1], (1 - e) * TAU), heat: 0.7, s: back > 0 ? 1 : 0 };
        }
        const u = seg(t, t0, t0 + 1.55 + n * 0.03);
        const rise = ease(seg(t, t0 - 0.75, t0 + 0.35));
        if (u >= 1 || shut >= 1) return { s: 0 };
        const p0: V3 = [tl.x, 0.55 * rise + tug * (1 - rise), tl.z];
        const p = swallowed(p0, HOLE, ease(u) * 0.98, 0.95);
        const dist = len(sub(p, HOLE));
        return { d: sub(p, [tl.x, 0, tl.z]), q: mulQ(spin([tl.z + 0.3, 0.4, -tl.x], 3.4 * u * u + 0.35 * rise), lean(tl, 0.12 * pull * (1 - rise))), s: (tl.d < 0.1 ? lerp(1, 0.08, smooth(0.0, 0.6, u)) : lerp(1, 0.12, smooth(0.4, 0.95, u))) * (1 - shut), heat: 0.6 * smooth(1.8, 0.7, dist) * open };
      });
      // The Gamma comes apart upwards.
      L.emerge = 1 - smooth(0.85, 1.1, t);
      const up = easeOut(seg(t, 0.1, 0.95));
      const fear = smooth(1.5, 2.4, t);
      if (t < 4.95)
        body.ids.forEach((id, n) => {
          const g = go[n]!;
          const c = b.pieces[id]!.c;
          const st0 = standing(set, id, t);
          const u = seg(t, g.at, g.at + g.t);
          let p = add(st0.p, [0, -(1 - up) * 3.35, 0]);
          p = add(p, mul(sub(HOLE, p), 0.05 * fear * clamp(p[1] / 3)));
          p = add(p, [Math.sin(t * 60 + n) * 0.012 * fear, 0, Math.cos(t * 57 + n) * 0.012 * fear]);
          if (u <= 0) return s.st.table.set(id, c, sub(p, c), st0.q, 1, 0.15 * fear * smooth(g.at - 0.4, g.at, t));
          const q = swallowed(p, HOLE, u, g.n);
          const d = len(sub(q, HOLE));
          s.st.table.set(id, c, sub(q, c), mulQ(spin(g.ax, 5 * u * u), st0.q), u >= 1 ? 0 : lerp(1, 0.18, smooth(0.55, 1, u)), 0.85 * smooth(1.6, 0.45, d) + 0.2 * u, 0, 0, 1, 1 + 0.9 * Math.sin(Math.PI * u));
        });
      else hide(s, body.ids);
      L.crack = 0.9 * fear;
      L.veins = 1 + 1.8 * fear;
      L.lamps.push({ p: body.heart, r: 0.25, col: mul(VIOLET, (0.9 + 2.2 * fear) * (1 - smooth(3.4, 4.4, t))) });
      if (pull > 0.01) {
        // What it has torn to light, whirling in: two sheets, and gas.
        const n = unit([0.12, 1, -0.30]);
        const x = unit([1, -n[0] / n[1], 0]);
        const y: V3 = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]];
        const R = (1.1 + 1.6 * full) * open * (1 - 0.8 * shut);
        s.st.panels.add(HOLE, mul(x, R), mul(y, R), 7, clamp((rad * 1.25) / R, 0.05, 0.9), 7, mix3(V, [1, 0.62, 0.35], 0.55), 2.2 * pull, 0.1);
        s.st.panels.add(add(HOLE, mul(n, 0.05)), mul(x, R * 1.25), mul(y, R * 1.25), 7, clamp((rad * 1.5) / R, 0.05, 0.9), 4.6, VIOLET, 1.4 * pull, 0.6);
        L.vols.push({ c: HOLE, r: R * 1.15, stretch: [1, 0.24, 1], gone: 0.25, heat: 0.55, thick: 0.55 * pull, kind: 2, tint: V, smoke: [0.05, 0.03, 0.07] });
        L.lamps.push({ p: add(HOLE, [0, -0.3, 0.5]), r: 0.4, col: mul(mix3(V, [1, 0.6, 0.4], 0.4), 5 * pull * (0.5 + full)) }, { p: add(HOLE, [-0.6, -0.4, -0.5]), r: 0.4, col: mul(V, 4 * pull * (0.5 + full)) });
        inflow(s, HOLE, { n: 700, seed: 3, r: 4.8, col: mix3(V, WHITE, 0.35), k: pull * (0.5 + 0.5 * full), speed: 0.9, flat: 0.8 });
        // Grains round it, close.
        const Rn = rng(17);
        for (let i = 0; i < 620 * s.q; i++) {
          const [a0, r0, w, h] = [Rn() * TAU, Rn(), Rn(), Rn() - 0.5];
          const r = rad * 1.25 + (R - rad) * r0 * r0 * 0.9;
          const sp = 3.6 / Math.sqrt(0.12 + r);
          const p = (tt: number): V3 => {
            const a = a0 - tt * sp;
            return add(HOLE, add(add(mul(x, Math.cos(a) * r), mul(y, Math.sin(a) * r)), mul(n, h * 0.09 * r)));
          };
          s.st.ribbons.strip([p(t - 0.045), p(t - 0.02), p(t)], () => 0.009, () => mul(mix3([1, 0.75, 0.55], V, r0), 2.6 * pull * (0.4 + w) * (1 - r0 * 0.6)), 0);
        }
      }
      // Shut: a point, a held breath, then the light it took.
      if (shut > 0 && t < JET) {
        s.st.dots.add(HOLE, 0.6 + 1.4 * (1 - shut), V, 1.4, 0);
        s.st.dots.add(HOLE, 0.12, WHITE, 6 * shut, 1);
        ring(s, HOLE, lerp(3.4, 0.1, shut), 0.25, V, 1.5 * Math.sin(Math.PI * shut), 0.2);
      }
      L.sky = 1 - 0.75 * hold;
      L.env = 1 - 0.7 * hold;
      L.keyCol = mul(L.keyCol, (1 - 0.35 * pull) * (1 - 0.6 * hold));
      L.scorch = [0, 0, 1.6] as unknown as typeof L.scorch;
      L.scorchK = smooth(5.8, 6.0, t) * (1 - leave(t, 8.0));
      if (t > JET) {
        const jet = Math.exp(-Math.max(0, after - 0.35) * 2.8) * (1 - smooth(1.2, 1.6, after));
        const w = (1.25 + 0.1 * Math.sin(t * 50)) * jet;
        s.st.ribbons.strip([[0, -14, 0], [0, -4, 0], [0, 2, 0], [0, 9, 0], [0, 40, 0]], () => w, () => mul(mix3(V, CYAN, 0.35), 0.8 * jet), 2, 0, 1);
        s.st.dots.add(HOLE, 3.0, V, 1.8 * jet, 0);
        const w1 = clamp(after / 1.3);
        ring(s, HOLE, 0.4 + 11 * easeOut(w1), 0.12, mix3(V, WHITE, 0.35), 2.2 * (1 - w1), 0.3, [0.22, 1, -0.6]);
        const w2 = clamp((after - 0.12) / 1.5);
        ring(s, [0, 0.1, 0], 0.4 + 10 * easeOut(w2), 0.24, CYAN, w2 > 0 ? 1.6 * (1 - w2) : 0, 0.8);
        sparks(s, { n: 700, seed: 60, time: after, from: HOLE, v: (R) => { const a = R() * TAU; const flat = R() < 0.6; const v = 4 + 10 * R(); return flat ? [Math.cos(a) * v, (R() - 0.5) * 1.6, Math.sin(a) * v] : [Math.cos(a) * v * 0.12, (R() < 0.5 ? -1 : 1) * v * 1.1, Math.sin(a) * v * 0.12]; }, col: mix3(V, WHITE, 0.6), cool: VIOLET, life: 2.2, drag: 0.8, g: 1.5, k: 1.0, trail: 0.06 });
        L.vols.push({ c: HOLE, r: 0.6 + 2.0 * easeOut(clamp(after / 1.4)), stretch: [1, 0.6, 1], gone: 0.15 + clamp(after / 1.5), heat: 0.42 * Math.exp(-after * 2.2), thick: 0.7, tint: VIOLET, smoke: [0.07, 0.05, 0.10] });
        L.lamps.push({ p: HOLE, r: 0.5, col: mul(mix3(V, WHITE, 0.35), 26 * lit + 5 * jet + 1.5 * Math.exp(-after)) });
        L.flash = 0.42 * lit;
        L.flashCol = [0.82, 0.72, 1];
        L.rays = 1.3 * jet;
        L.ripple = 0.04 + after * 0.8;
        L.rippleK = 1.7 * Math.max(0, 1 - after / 1.0);
        loose.forEach((tl, n) => {
          const x = LAND0 + n * 0.12;
          ring(s, [tl.x, 0.05, tl.z], 0.6 + 1.7 * easeOut(clamp((t - x) / 0.5)), 0.25, V, t > x ? 1.1 * (1 - clamp((t - x) / 0.5)) : 0, n * 0.1);
          sparks(s, { n: 34, seed: 700 + n, time: t - x, from: [tl.x, 0.05, tl.z], v: (R) => { const a = R() * TAU; const v = 1.4 + 2.4 * R(); return [Math.cos(a) * v, 0.6 + 2 * R(), Math.sin(a) * v]; }, col: [1, 0.8, 0.7], cool: V, life: 0.9, k: 0.8 });
          const uu = seg(t, x - 0.42, x);
          if (uu > 0 && uu < 1) s.st.ribbons.strip([[tl.x * lerp(0.6, 1, Math.max(0, uu - 0.25) ** 2), 7.5 * (1 - Math.max(0, uu - 0.25) ** 2), tl.z * lerp(0.6, 1, Math.max(0, uu - 0.25) ** 2)], [tl.x * lerp(0.6, 1, uu * uu), 7.5 * (1 - uu * uu), tl.z * lerp(0.6, 1, uu * uu)]], (k) => 0.12 + 0.35 * k, (k) => mul(V, 0.9 * k), 0);
        });
      }
      plume(s, { n: 30, seed: 88, time: t - 6.0, from: [0, 0.1, 0], life: 2.0, rise: 1.1, size: 0.5, spread: 0.8, col: DARK, thick: 0.5 * (1 - leave(t, 8.0)) });
      const rumble = 0.006 * pull * (0.5 + full);
      const q = shakeOf(t, [[OPEN, 0.016, 0.3], [JET, 0.055, 0.4], ...LAND.map((x) => [x, 0.010, 0.09] as const)]);
      s.quake = { x: q.x + rumble * Math.sin(t * 77), y: q.y + rumble * Math.cos(t * 69), k: q.k };
      L.shake = clamp(q.k * 16 + 0.25 * pull);
      air(s, 220, V, 0.9, t < JET ? 0.35 : 0.1, 5);
    };
  },
};
/** Event Horizon: when the torn-out sectors slam back. */
const LAND: readonly number[] = Array.from({ length: 7 }, (_, i) => 5.75 + i * 0.12);

/** Field Array: the whole Field turns into a weapon; its beams break the Gamma's shield, hold it up, and four blades cut it to slices. */
const CUTS = [
  { n: unit([0.30, 1, 0.10]) as V3, d: 0.86, t: 4.42 },
  { n: unit([-0.34, 1, -0.05]) as V3, d: 1.42, t: 4.62 },
  { n: unit([0.20, 1, -0.26]) as V3, d: 1.92, t: 4.80 },
  { n: unit([-0.12, 1, 0.34]) as V3, d: 2.42, t: 4.96 },
];
const gammaArray: Film = {
  id: "gammaArray",
  title: "Gamma cut down",
  omega: "Gamma",
  slices: CUTS,
  times: { total: 9.0, strike: 5.75, label: 6.7, count: 7.2, back: [7.95, 9.0] },
  cam: [
    { t: 1.1, look: [0, 1.0, 0], az: 30, el: 28, far: 9.0 },
    { t: 2.5, look: [0, 1.4, 0], az: 8, el: 14, far: 7.8 },
    { t: 3.9, look: [0, 1.9, 0], az: -14, el: 7, far: 6.8 },
    { t: 4.9, look: [0, 2.5, 0], az: -30, el: 3, far: 5.6 },
    { t: 5.65, look: [0, 2.5, 0], az: -42, el: 5, far: 6.2 },
    { t: 6.7, look: [0, 1.3, 0], az: -64, el: 16, far: 9.4 },
    { t: 7.9, look: [0, 0.2, 0], az: -84, el: 42, far: 9.0 },
  ],
  sounds: (c) => {
    if (c(0.7)) playArrayArm();
    if (c(2.3)) playLatticeLock();
    if (c(3.72)) playShieldBreak();
    CUTS.forEach((x) => c(x.t) && playGammaCut());
    if (c(5.75)) playCataclysmShockwave();
  },
  make(set) {
    const { b, body, tiles } = set;
    const FIRE_AT = 2.3;
    const BREAK = 3.72;
    const B = 5.75;
    const COL: V3 = [0.16, 0.66, 1];
    // A lance rises out of every sector (the nearest sixteen on a great board).
    const guns = tiles
      .filter((x) => x.d > 0.5)
      .sort((x, y) => x.d - y.d)
      .slice(0, 16)
      .map((tl, i) => {
        const c: V3 = [tl.x, 0, tl.z];
        const go = (s0: ReturnType<typeof prism>) => moved(s0, (p) => add(p, c));
        const id = b.add(go(bevel(prism(6, 0.24, 0.15, 0.0, 0.34, MAT.metal, 0.3), 0.014)), 90, c);
        b.onto(id, go(bevel(prism(6, 0.10, 0.07, 0.34, 0.78, MAT.metal, 0.3), 0.01)));
        b.onto(id, go(prism(6, 0.175, 0.17, 0.20, 0.225, MAT.glow, 0.3)));
        b.onto(id, go(prism(6, 0.088, 0.084, 0.52, 0.55, MAT.glow, 0.3)));
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * TAU + 0.3;
          b.onto(id, moved(bevel(prism(4, 0.045, 0.018, 0.3, 1.02, MAT.metal, a), 0.006), (p) => add(c, [p[0] + Math.cos(a) * 0.16, p[1], p[2] + Math.sin(a) * 0.16])));
        }
        return { tl, id, c, ph: i * 0.37 };
      });
    const farthest = Math.max(1, ...guns.map((g) => g.tl.d));
    const armAt = (d: number) => 0.55 + (1 - d / farthest) * 0.75;
    const cells = domeCells(1.36).map((c) => {
      // Drawn up into an egg: each cell lies along its side.
      const n = unit([c.n[0], c.n[1] / 2.6, c.n[2]]);
      const y: V3 = [n[1] * c.x[2] - n[2] * c.x[1], n[2] * c.x[0] - n[0] * c.x[2], n[0] * c.x[1] - n[1] * c.x[0]];
      return { ...c, n, y, p: [c.p[0], c.p[1] * 2.6, c.p[2]] as V3 };
    });
    const R0 = rng(8);
    const cell = cells.map(() => ({ a: R0(), b: R0(), c: R0() }));
    // Which slice each piece is in; pieces of the rings go by their height.
    const layer = body.ids.map((id) => CUTS.reduce((n, k) => n + ((b.pieces[id]!.c[0] * k.n[0] + b.pieces[id]!.c[1] * k.n[1] + b.pieces[id]!.c[2] * k.n[2]) > k.d ? 1 : 0), 0));
    const slide: V3[] = [[0.10, -0.24, 0.05], [-0.34, -0.10, 0.10], [0.36, 0.05, -0.10], [-0.30, 0.22, -0.12], [0.24, 0.42, 0.12]];
    const posed = (n: number, id: number, t: number) => {
      const st0 = standing(set, id, Math.min(t, 4.3) + 0.12 * Math.max(0, t - 4.3));
      const lift = 0.95 * ease(seg(t, 3.75, 4.45));
      const k = layer[n]!;
      const cutT = k === 0 ? CUTS[0]!.t : CUTS[k - 1]!.t;
      const e = 1 - Math.exp(-Math.max(0, t - cutT - 0.05) * 1.7);
      const sl = slide[k]!;
      const tip = spin([sl[2], 0, -sl[0]], 0.26 * e * (k === 0 ? 0.4 : 1));
      const mid: V3 = [0, [0.5, 1.15, 1.67, 2.17, 2.75][k]!, 0];
      return { p: add(add(rot(tip, sub(st0.p, mid)), mid), add([0, lift, 0], mul(sl, 1.15 * e))), q: mulQ(tip, st0.q) };
    };
    const no = new Map(body.ids.map((id, n) => [id, n] as const));
    const burst = set.bake(
      body.ids,
      {
        v: (c, n, R) => {
          const a = Math.atan2(c[2], c[0]) + (R() - 0.5) * 0.5;
          const v = 1.6 + 5.6 * R() * R();
          return [Math.cos(a) * v, 0.3 + 2.4 * R() + (layer[n]! - 1.5) * 0.7, Math.sin(a) * v];
        },
        g: 4.2,
        drag: 0.45,
        seconds: 3.4,
      },
      (id) => posed(no.get(id)!, id, B),
    );
    const run = clock([[B, 1.5], [B + 0.1, 0.4], [B + 0.6, 0.5], [B + 0.95, 1.3], [8, 1.3]]);
    return (s) => {
      const { t, look: L } = s;
      const since = run(t);
      const heart: V3 = add(body.heart, [0, 0.95 * ease(seg(t, 3.75, 4.45)), 0]);
      const salvo = smooth(FIRE_AT, FIRE_AT + 0.12, t) * (1 - smooth(4.15, 4.4, t));
      const last = smooth(5.5, 5.56, t) * (1 - smooth(5.95, 6.25, t));
      const beam = Math.max(salvo, last);
      const lit = pulse(t, B, 0.03, 0.45);
      const down = ease(seg(t, 6.5, 7.3));
      L.veinCol = VIOLET;
      L.heatCol = COL;
      L.rayCol = COL;
      L.eye = heart;
      const pulseRun = (d: number) => Math.exp(-(((t - armAt(d) - 0.12) / 0.12) ** 2)) * 1.2 + Math.exp(-(((t - (FIRE_AT - 0.35) + (d - 1) * 0.07) / 0.1) ** 2)) * 1.4;
      board(s, [{ at: FIRE_AT, speed: 9, amp: 0.10 }, { at: BREAK, speed: 7, amp: 0.2 }, { at: B, speed: 6.5, amp: 0.42 }], (tl) => {
        const w = t - B - tl.d * 0.12;
        const kick = w > 0 ? easeOut(clamp(w / 0.3)) * Math.exp(-w * 1.5) : 0;
        return { heat: 0.55 * pulseRun(tl.d) + 0.22 * smooth(armAt(tl.d), armAt(tl.d) + 0.3, t) * (1 - down) + 0.8 * (w > 0 ? Math.exp(-w * 2.4) : 0), d: [0, -0.10 * kick, 0], q: lean(tl, -0.16 * kick) };
      });
      // Energy runs from sector to sector towards the middle.
      guns.forEach((g, i) => {
        const on = armAt(g.tl.d);
        const up = easeOut(seg(t, on, on + 0.4)) * (1 - down);
        const recoil = 0.05 * beam * Math.abs(Math.sin(t * 50 + i));
        s.st.table.set(g.id, g.c, [0, -1.15 * (1 - up) - recoil, 0], spin([0, 1, 0], 0.9 * (1 - up) + g.ph), up > 0.01 ? 1 : 0, 0.12 * beam, 0, 0, 0.5 + 1.4 * beam + pulseRun(g.tl.d));
        if (up < 0.6) return;
        const tip = add(g.c, [0, 0.9 - recoil, 0]);
        const charge = smooth(on + 0.3, FIRE_AT, t) * (1 - smooth(4.2, 4.4, t)) + smooth(5.1, 5.5, t) * (1 - smooth(5.9, 6.2, t));
        s.st.dots.add(tip, 0.26 + 0.1 * charge, COL, 1.2 * charge * up, 0);
        s.st.dots.add(tip, 0.09, WHITE, 2.4 * charge * up, 1);
        if (beam > 0.02) {
          const aim: V3 = salvo > 0 && t < BREAK ? (() => { const d = unit(sub([0, 1.3, 0], tip)); const inn = Math.max(0, len(sub([0, 1.3, 0], tip)) - 1.3); return add(tip, mul(d, inn)); })() : heart;
          s.st.ribbons.strip([tip, mix3(tip, aim, 0.5), aim], () => 0.16 + 0.05 * Math.sin(t * 40 + i), () => mul(COL, 0.55 * beam), 2, i * 0.3, 0.8);
          s.st.dots.add(aim, 0.42, COL, 0.8 * beam, 0);
          if (i < 9) sparks(s, { n: 26, seed: 900 + i + Math.floor(t * 7) * 20, time: (t * 7) % 1 * 0.14 + 0.02, from: aim, v: (R) => [(R() - 0.5) * 7, (R() - 0.3) * 6, (R() - 0.5) * 7], col: mix3(COL, WHITE, 0.5), life: 0.3, k: 0.9 * beam });
        }
      });
      for (let i = 0; i < Math.min(12, guns.length); i++) {
        // Links between neighbours while the array charges.
        const g = guns[i]!;
        const k = smooth(1.2, 1.7, t) * (1 - smooth(4.2, 4.5, t));
        if (k <= 0.02) break;
        for (let j = i + 1; j < guns.length; j++) {
          const h = guns[j]!;
          if (Math.hypot(g.tl.x - h.tl.x, g.tl.z - h.tl.z) > 1.9) continue;
          s.st.ribbons.strip([add(g.c, [0, 0.36, 0]), add(mix3(g.c, h.c, 0.5), [0, 0.5, 0]), add(h.c, [0, 0.36, 0])], () => 0.06, () => mul(COL, 0.8 * k), 1, (i * 7 + j) * 0.13, 0.6);
        }
      }
      // Its own shield.
      const broken = t - BREAK;
      const strain = smooth(FIRE_AT, BREAK, t);
      cells.forEach((c, i) => {
        const r = cell[i]!;
        const h = c.p[1] / 3.5;
        const born = smooth(1.35 + 0.5 * h + 0.1 * r.a, 1.55 + 0.5 * h + 0.1 * r.a, t);
        if (born <= 0) return;
        let p = add(c.p, [0, 0.02, 0]);
        let k = born * 0.55;
        let [x, y] = [c.x, c.y];
        if (broken > 0) {
          p = add(p, add(mul(c.n, (0.8 + 3 * r.b) * easeOut(clamp(broken / 1.0))), [0, -0.7 * broken * broken, 0]));
          const w = broken * (3 + 6 * r.c);
          x = add(mul(c.x, Math.cos(w)), mul(c.n, Math.sin(w)));
          y = add(mul(c.y, Math.cos(w * 0.7)), mul(c.n, -Math.sin(w * 0.7) * 0.6));
          k *= Math.max(0, 1 - broken / (0.5 + 0.6 * r.a)) * 1.5;
        }
        const hot = strain * (0.25 + 0.4 * Math.max(0, Math.sin(t * 23 + r.a * 40)) + 0.5 * smooth(0.6, 0.0, h)) * (broken > 0 ? 0.4 : 1);
        const z = 0.24;
        s.st.panels.add(p, mul(x, z), mul(y, z * lerp(2.5, 1, smooth(0.2, 1, Math.abs(c.n[1])))), 8, hot + (1 - born) * born * 4, strain * 0.9, mix3(VIOLET, [0.9, 0.5, 1], hot), k, r.a);
      });
      ring(s, [0, 0.08, 0], 1.6 + 6 * easeOut(clamp(broken / 0.9)), 0.2, VIOLET, broken > 0 ? 1.7 * (1 - clamp(broken / 0.9)) : 0, 0.3);
      const pop = pulse(t, BREAK, 0.02, 0.25);
      if (t < B) {
        const held = smooth(3.75, 4.3, t);
        const up = easeOut(seg(t, 0.1, 1.0));
        const slow = 0.3 * beam;
        body.ids.forEach((id, n) => {
          const c = b.pieces[id]!.c;
          const { p, q } = posed(n, id, t);
          const j = 0.008 * strain * (1 - held) + 0.02 * last;
          const o: V3 = [Math.sin(t * 91 + id * 3) * j, -(1 - up) * 3.35, Math.sin(t * 97 + id * 2) * j];
          // The faces of a cut glow, then cool.
          const k = layer[n]!;
          const near0 = Math.max(k > 0 ? pulse(t, CUTS[k - 1]!.t, 0.03, 0.5) : 0, k < 4 ? pulse(t, CUTS[k]!.t, 0.03, 0.5) : 0);
          s.st.table.set(id, c, add(sub(p, c), o), q, 1, 0.10 * slow + 0.22 * near0 + 0.9 * last);
        });
        L.emerge = 1 - smooth(0.85, 1.1, t);
        L.veins = 1 + 1.5 * strain;
        L.crack = 0.3 * strain + 1.1 * smooth(4.42, 5.0, t) + 0.5 * last;
        heartLight(s, 0.6 * pop + 0.8 * last, COL, heart, 0.6);
        // It hangs in rings of force.
        for (let i = 0; i < 3; i++) flatPanel(s, [0, 0.25 + i * 0.26 + 0.05 * Math.sin(t * 3 + i), 0], 1.0 + 0.25 * i, 4, 0.05, t * (i % 2 ? 1.7 : -1.7), COL, 0.8 * held * (1 - smooth(5.4, 5.7, t)), i * 0.2);
        inflow(s, [0, 0.9, 0], { n: 240, seed: 14, r: 2.4, col: COL, k: 0.8 * held, speed: 1.3, flat: 0.4 });
        // The blades: great sheets of light sweeping through, one after another.
        CUTS.forEach((c, i) => {
          const u = seg(t, c.t - 0.17, c.t + 0.17);
          if (u <= 0 || u >= 1) return;
          const a = i * 2.2 + 0.6;
          const dir = unit(sub([Math.cos(a), 0, Math.sin(a)], mul(c.n, Math.cos(a) * c.n[0] + Math.sin(a) * c.n[2])));
          const side: V3 = [c.n[1] * dir[2] - c.n[2] * dir[1], c.n[2] * dir[0] - c.n[0] * dir[2], c.n[0] * dir[1] - c.n[1] * dir[0]];
          const mid: V3 = add(mul(c.n, c.d), [0, 0.95, 0]);
          const f = lerp(-3.6, 3.6, ease(u));
          const pt = (k: number, back: number): V3 => add(mid, add(mul(side, k * 2.6), mul(dir, f - back - 0.7 * k * k)));
          for (let j = 0; j < 5; j++) s.st.ribbons.strip(Array.from({ length: 13 }, (_, m) => pt(m / 6 - 1, j * 0.14)), (m) => (0.11 + j * 0.05) * Math.sin(Math.PI * clamp(m, 0.02, 0.98)), (m) => mul(j ? COL : mix3(COL, WHITE, 0.6), ((j ? 1.0 : 4.5) / (1 + j)) * Math.sin(Math.PI * u) * Math.sin(Math.PI * m)), 0);
          s.st.panels.add(add(mid, mul(dir, f - 0.8)), mul(side, 2.4), mul(dir, 0.95), 2, 0, 0, COL, 1.3 * Math.sin(Math.PI * u), 0);
          sparks(s, { n: 150, seed: 950 + i, time: t - c.t + 0.05, from: mid, spread: 0.6, v: (R) => add(mul(dir, 2 + 6 * R()), [(R() - 0.5) * 3, (R() - 0.4) * 3, (R() - 0.5) * 3]), col: [0.8, 0.95, 1], cool: COL, life: 0.9, k: 1 });
          L.lamps.push({ p: add(mid, mul(dir, f * 0.4)), r: 0.3, col: mul(COL, 9 * Math.sin(Math.PI * u)) });
        });
        L.lamps.push({ p: body.heart, r: 0.25, col: mul(VIOLET, 0.9 + 2 * strain) }, { p: add(heart, [0, -1.7, 0]), r: 0.4, col: mul(COL, 4 * held + 5 * beam) });
      } else {
        fly(s, burst, since, { heat: (n) => 0.75 * Math.exp(-since * (0.8 + (n % 5) * 0.25)), gone: () => leave(t, 7.8) });
        L.crack = 0.8 * Math.exp(-since);
        L.vols.push(
          { c: heart, r: 0.8 + 2.2 * easeOut(clamp(since / 1.2)), gone: clamp(since / 1.8), heat: 1.1 * Math.exp(-since * 2.0), thick: 1.2, tint: [0.2, 0.55, 1], smoke: [0.06, 0.075, 0.10] },
          { c: [0, 0.12, 0], r: 0.8 + 4.0 * easeOut(clamp(since / 1.4)), stretch: [1.2, 0.2, 1.2], gone: 0.1 + clamp(since / 1.7), heat: 0.7 * Math.exp(-since * 2), thick: 0.9, tint: COL, smoke: [0.06, 0.075, 0.10] },
        );
        sparks(s, { n: 760, seed: 63, time: since, from: heart, spread: 0.7, v: (R) => { const a = R() * TAU; const y = R() * 2 - 1; const h = Math.sqrt(1 - y * y); const v = 3 + 9 * R(); return [Math.cos(a) * h * v, y * v * 0.8, Math.sin(a) * h * v]; }, col: [0.75, 0.93, 1], cool: mix3(COL, VIOLET, 0.5), life: 2.1, drag: 0.9, k: 1 });
        L.lamps.push({ p: heart, r: 0.5, col: mul(mix3(COL, WHITE, 0.3), 24 * lit + 3 * Math.exp(-since)) });
        heartLight(s, 2 * lit, COL, heart, 0.8);
        for (let i = 0; i < 2; i++) {
          const w = clamp((t - B - i * 0.18) / 1.4);
          ring(s, [0, 0.1, 0], 0.5 + 11 * easeOut(w), 0.18, i ? VIOLET : COL, w > 0 ? 2.0 * (1 - w) : 0, i * 0.4);
        }
      }
      L.scorch = [0, 0, 1.6] as unknown as typeof L.scorch;
      L.scorchK = smooth(B, B + 0.3, t) * (1 - leave(t, 8.0));
      L.flash = 0.4 * lit + 0.12 * pop;
      L.flashCol = [0.6, 0.85, 1];
      L.rays = 0.55 * beam + 1.1 * lit;
      L.ripple = 0.04 + Math.max(0, t - (t < B ? BREAK : B)) * 0.85;
      L.rippleK = t > B ? 1.6 * Math.max(0, 1 - (t - B) / 1.0) : broken > 0 ? 0.9 * Math.max(0, 1 - broken / 0.8) : 0;
      plume(s, { n: 34, seed: 89, time: t - 6.3, from: [0, 0.1, 0], life: 1.9, rise: 1.3, size: 0.5, spread: 0.9, col: DARK, thick: 0.5 * (1 - leave(t, 8.0)) });
      const q = shakeOf(t, [[BREAK, 0.03, 0.25], ...CUTS.map((c) => [c.t, 0.016, 0.1] as const), [B, 0.052, 0.36]]);
      const hum = 0.0035 * beam;
      s.quake = { x: q.x + hum * Math.sin(t * 83), y: q.y + hum * Math.cos(t * 71), k: q.k };
      L.shake = clamp(q.k * 16 + 0.15 * beam);
      air(s, 220, COL, 0.8, 0.2, 5);
    };
  },
};

/** Dimensional Shatter: space itself cracks round it; it hangs in splinters over a rift; one wave of light mends the whole Field. */
const gammaShatter: Film = {
  id: "gammaShatter",
  title: "Gamma shattered",
  omega: "Gamma",
  times: { total: 9.0, strike: 5.3, label: 6.7, count: 7.2, back: [7.95, 9.0] },
  cam: [
    { t: 1.0, look: [0, 1.2, 0], az: -30, el: 18, far: 7.4 },
    { t: 2.35, look: [0, 1.4, 0], az: -4, el: 8, far: 5.6 },
    { t: 3.2, look: [0, 1.5, 0], az: 24, el: 6, far: 5.6, roll: 0.06 },
    { t: 4.4, look: [0, 1.5, 0], az: 74, el: 12, far: 5.0, roll: -0.04 },
    { t: 5.2, look: [0, 1.4, 0], az: 96, el: 9, far: 4.6 },
    { t: 5.75, look: [0, 1.0, 0], az: 104, el: 13, far: 9.4 },
    { t: 6.7, look: [0, 0.7, 0], az: 124, el: 22, far: 10.2 },
    { t: 7.9, look: [0, 0.2, 0], az: 146, el: 44, far: 9.4 },
  ],
  sounds: (c) => {
    if (c(0.85)) playBossCoreCritical();
    if (c(2.5)) playSlowMoShatter();
    if (c(3.0)) playDimensionalRift();
    if (c(4.75)) playVoidCollapse();
    if (c(5.3)) playCataclysmShockwave();
    if (c(6.6)) playSectorPurified();
  },
  make(set) {
    const { b, body } = set;
    const S = 2.5;
    const B = 5.3;
    const burst = set.bake(
      body.ids,
      {
        v: (c, _i, R) => {
          const d = unit(sub(c, [0, 1.1, 0]));
          const v = 2.0 + 3.6 * R();
          return [d[0] * v, d[1] * v * 0.75 + 0.7 * R(), d[2] * v];
        },
        w: (_c, _i, R) => [(R() - 0.5) * 9, (R() - 0.5) * 9, (R() - 0.5) * 9],
        // Held together by what is under them, they begin to circle.
        pull: (p) => [-p[0] * 1.5 - p[2] * 1.6, (1.45 - p[1]) * 1.7, -p[2] * 1.5 + p[0] * 1.6],
        g: 0,
        drag: 0.8,
        seconds: 4,
        ghost: true,
      },
      (id) => standing(set, id, S),
    );
    const run = clock([[S, 1.6], [S + 0.16, 0.9], [S + 0.45, 0.16], [4.3, 0.24], [4.75, 0.9], [B, 1.1]]);
    // The splinters of space: sheets of cracked glass standing in the air round it.
    const R0 = rng(44);
    const panes = Array.from({ length: 34 }, () => {
      const a = R0() * TAU;
      const r = 1.5 + 1.7 * R0();
      const n = unit([Math.cos(a) + (R0() - 0.5) * 0.9, (R0() - 0.5) * 0.9, Math.sin(a) + (R0() - 0.5) * 0.9]);
      const x = unit([-n[2], 0.3 * (R0() - 0.5), n[0]]);
      const y: V3 = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]];
      return { p: at(a, r, 0.3 + 3.2 * R0()), x, y, n, z: 0.18 + 0.42 * R0() ** 2, w: (R0() - 0.5) * 0.9, k: R0() };
    });
    const front = (t: number) => 13 * easeOut(clamp((t - B) / 1.5));
    return (s) => {
      const { t, look: L } = s;
      const since = run(t);
      const crit = smooth(0.95, 2.4, t);
      const beat = [1.15, 1.55, 1.88, 2.14, 2.33].reduce((a, x, i) => a + pulse(t, x, 0.04, 0.12) * (0.4 + 0.15 * i), 0);
      const slow = smooth(S, S + 0.3, t) * (1 - smooth(4.7, 5.05, t));
      const suck = ease(seg(t, 4.55, 5.12));
      const hold = smooth(5.06, 5.16, t) * (t < B ? 1 : 0);
      const lit = pulse(t, B, 0.03, 0.5);
      const popped = pulse(t, S, 0.02, 0.25);
      const after = Math.max(0, t - B);
      const F = front(t);
      L.veinCol = mix3(VIOLET, CRIMSON, crit);
      L.heatCol = t < B ? CRIMSON : mix3(GOLD, CYAN, smooth(B, B + 0.35, t));
      L.rayCol = t < B ? CRIMSON : GOLD;
      L.eye = [0, 1.25, 0];
      const core: V3 = [0, 1.45, 0];
      board(s, [{ at: S, speed: 6, amp: 0.26 }, ...[1.15, 1.55, 1.88, 2.14, 2.33].map((x, i) => ({ at: x, speed: 7, amp: 0.04 + 0.02 * i })), { at: B, speed: 8, amp: 0.5 }], (tl) => {
        const threat = smooth(0.9 + tl.d * 0.16, 1.3 + tl.d * 0.16, t) * (t < B ? 1 : 0);
        const w = (F - tl.d) / 2.2;
        const clean = t > B && w > 0 ? Math.exp(-w * 1.6) : 0;
        const float = slow * (0.24 + 0.1 * Math.sin(t * 2 + tl.x * 3)) / (1 + tl.d * 0.25);
        // The wave turns each sector over once as it passes.
        const turn = t > B ? ease(seg(F, tl.d, tl.d + 5.0)) : 0;
        return { heat: (0.32 + 0.22 * Math.sin(t * 6 - tl.d * 2) + 0.5 * beat) * threat + 1.1 * clean, d: [0, float + 0.9 * Math.sin(Math.PI * turn), 0], q: tl.d > 0.1 && turn > 0 && turn < 1 ? spin([tl.z / tl.d, 0, -tl.x / tl.d], -TAU * turn) : lean(tl, 0.10 * slow * Math.sin(t * 1.7 + tl.z * 2)) };
      });
      L.scorch = [0, 0, 1.5] as unknown as typeof L.scorch;
      L.scorchK = smooth(B, B + 0.3, t) * (1 - leave(t, 8.0)) * 0.9;
      // Cracks in the ground, then in the air.
      flatPanel(s, [0, 0.03, 0], 3.4, 5, crit * (t < B ? 1 : 0) * 1.05, 0, CRIMSON, (0.9 + 1.2 * beat) * crit * (1 - 0.6 * slow) * (1 - 0.7 * suck) * (t < B ? 1 : 0), 0.37);
      const air0 = smooth(1.8, S, t) * (t < B ? 1 : Math.max(0, 1 - after / 0.25));
      for (let i = 0; i < 3; i++) {
        const a = i * 1.05 + 0.4;
        const x = at(a, 1, 0);
        const g = 3.6 + 0.5 * i;
        s.st.panels.add(add(core, mul(at(a + Math.PI / 2, 1, 0), 0.05)), mul(x, g), [0, g * 0.8, 0], 5, 1.1 * smooth(1.8, S + 0.15, t), 0, mix3(CRIMSON, WHITE, 0.25), 0.42 * air0 * (1 - 0.9 * suck) * (0.7 + 1.8 * popped), 0.13 + i * 0.29);
      }
      panes.forEach((p) => {
        const on = smooth(S - 0.05, S + 0.12, t);
        if (on <= 0 || t > B + 0.5) return;
        const d = 0.16 * since + 0.5 * easeOut(clamp(after / 0.5)) * 6 * (0.5 + p.k);
        const w = p.w * (t - S) + after * 6 * p.w;
        const x = add(mul(p.x, Math.cos(w)), mul(p.n, Math.sin(w)));
        const pos = add(mix3(p.p, core, 0.8 * suck * (t < B ? 1 : 0)), mul(p.n, d));
        const k = on * (0.30 + 0.35 * p.k) * Math.max(0, 1 - after / 0.5) * (1 - 0.8 * suck);
        s.st.panels.add(pos, mul(x, p.z), mul(p.y, p.z * 1.25), 8, 0.05 + 0.6 * popped + 0.9 * lit, 0.8, mix3(CRIMSON, [0.9, 0.35, 0.8], p.k), k, p.k);
      });
      if (t < S) {
        stand(s, { up: easeOut(seg(t, 0.1, 0.95)), apart: 0.10 * crit + 0.10 * beat, heat: 0.18 * crit * crit + 0.35 * beat, shiver: 0.006 + 0.022 * crit, scale: 1 + 0.03 * beat });
        L.emerge = 1 - smooth(0.85, 1.1, t);
        L.crack = 1.1 * crit + 0.4 * beat;
        L.veins = 1 + 2.4 * crit;
        L.lamps.push({ p: body.heart, r: 0.3, col: mul(L.veinCol, 1 + 4 * crit + 6 * beat) });
        heartLight(s, 0.6 * crit + 0.9 * beat, CRIMSON, body.heart, 0.36);
        for (let i = 0; i < 5; i++) if (beat > 0.12) lightning(s, body.heart, at(i * 1.256 + t, 1.2 + 0.8 * Math.sin(i * 7), 0.03), { seed: i, col: CRIMSON, k: 1.6 * beat, wide: 0.09, jag: 0.28, steps: 13 });
      } else if (t < B) {
        // Drawn into the core at the end of the breath.
        body.ids.forEach((id, n) => {
          const c = b.pieces[id]!.c;
          const p = flownTo(burst, n, since);
          const w = since * (2 + (n % 7) * 0.5);
          const q = mulQ(spin([Math.sin(n * 2.1), Math.cos(n * 1.3), Math.sin(n * 0.7 + 1)], w), standing(set, id, S).q);
          s.st.table.set(id, c, sub(mix3(p, core, suck * 0.97), c), q, lerp(1, 0.14, suck), 0.10 + 0.45 * popped + 0.8 * suck);
        });
        L.crack = 0.7;
        L.veins = 2.2;
        // Arcs leap between the splinters.
        for (let i = 0; i < 16; i++) {
          const a = flownTo(burst, (i * 13 + Math.floor(t * 9) * 5) % body.ids.length, since);
          const c = flownTo(burst, (i * 29 + 7 + Math.floor(t * 9) * 3) % body.ids.length, since);
          if (len(sub(a, c)) < 1.7) lightning(s, a, c, { seed: i, col: mix3(CRIMSON, [1, 0.5, 0.9], 0.3), k: 0.9 * slow, wide: 0.055, jag: 0.22, steps: 8 });
        }
        // The rift under it, and the core over it.
        flatPanel(s, [0, 0.10, 0], 1.9 * slow + 0.01, 7, 0.10, 3.4, mix3(CRIMSON, VIOLET, 0.35), 1.8 * slow, 0.2);
        L.vols.push({ c: [0, 0.35, 0], r: 1.9 * slow + 0.01, stretch: [1, 0.35, 1], gone: 0.2, heat: 0.6, thick: 0.7 * slow, kind: 2, tint: CRIMSON, smoke: [0.05, 0.02, 0.03] });
        s.st.dots.add(core, 0.75 + 0.1 * Math.sin(t * 13), CRIMSON, 0.9 * slow + 1.4 * suck, 0);
        s.st.dots.add(core, 0.2, WHITE, 2.0 * slow + 5 * suck, 1);
        L.lamps.push({ p: core, r: 0.3, col: mul(CRIMSON, 5.5 * slow + 9 * suck * (1 - 0.7 * hold)) }, { p: [0, 0.4, 0], r: 0.4, col: mul(mix3(CRIMSON, VIOLET, 0.4), 4 * slow) }, { p: [1.8, 2.2, 1.2], r: 0.6, col: mul([0.5, 0.6, 1], 2.6 * slow) });
        inflow(s, core, { n: 560, seed: 23, r: 4.2, col: mix3(CRIMSON, WHITE, 0.4), k: smooth(4.4, 4.7, t) * (1 - hold), speed: 2.0 });
        sparks(s, { n: 520, seed: 24, time: since, from: core, spread: 1.0, v: (R) => [(R() - 0.5) * 9, (R() - 0.35) * 7, (R() - 0.5) * 9], col: [1, 0.7, 0.62], cool: CRIMSON, life: 2.6, g: 0, drag: 1.0, k: 0.9 * (1 - suck), trail: 0.09 });
        L.sky = 1 - 0.7 * hold;
        L.env = 1 - 0.6 * hold;
        L.keyCol = mul(L.keyCol, (1 - 0.45 * slow) * (1 - 0.5 * hold));
      } else {
        hide(s, body.ids);
        // White gold, then a wall of clean light over the whole Field.
        const e = easeOut(clamp(after / 1.2));
        L.vols.push(
          { c: core, r: 0.7 + 2.6 * e, gone: 0.1 + clamp(after / 1.5), heat: 1.0 * Math.exp(-after * 2.4), thick: 1.0, tint: [1, 0.6, 0.2], smoke: [0.09, 0.08, 0.08], rise: after * 0.3 },
          { c: [0, 0.14, 0], r: 0.8 + 5.2 * e, stretch: [1.2, 0.17, 1.2], gone: 0.1 + clamp(after / 1.8), heat: 0.8 * Math.exp(-after * 2.0), thick: 0.45, tint: mix3(GOLD, CYAN, clamp(after * 1.5)), smoke: [0.07, 0.09, 0.11] },
        );
        sparks(s, { n: 900, seed: 27, time: after, from: core, spread: 0.3, v: (R) => { const a = R() * TAU; const y = R() * 2 - 1; const h = Math.sqrt(1 - y * y); const v = 4 + 12 * R(); return [Math.cos(a) * h * v, y * v * 0.8, Math.sin(a) * h * v]; }, col: [1, 0.86, 0.6], cool: [1, 0.35, 0.1], life: 2.0, drag: 1.1, g: 3, k: 1.1, trail: 0.06 });
        const fade = 1 - clamp(after / 1.6);
        ring(s, [0, 0.14, 0], F, 0.12, mix3(CYAN, WHITE, 0.35), 2.4 * fade, 0.1);
        ring(s, [0, 0.10, 0], F * 0.86, 0.22, CYAN, 1.2 * fade, 0.55);
        ring(s, [0, 0.10, 0], F * 0.6, 0.3, GOLD, 1.0 * fade * fade, 0.8);
        // The wall of the wave: light standing up out of the ground where it passes.
        const R = rng(29);
        for (let i = 0; i < 520 * s.q; i++) {
          const a = R() * TAU;
          const r = F * (1 - 0.10 * R());
          const h = (0.25 + 1.5 * R() * R()) * fade;
          const p = at(a, r, 0.04);
          s.st.ribbons.strip([p, add(p, [0, h, 0])], (k) => 0.02 * (1 - k * 0.6), (k) => mul(mix3(CYAN, WHITE, R() * 0.7), 2.6 * fade * (1 - k)), 0);
        }
        const beam = Math.exp(-after * 2.6) * (1 - smooth(1.3, 1.7, after));
        s.st.ribbons.strip([[0, -6, 0], [0, 1.4, 0], [0, 8, 0], [0, 40, 0]], () => 1.3 * beam, () => mul(GOLD, 0.8 * beam), 2, 0, 1);
        L.lamps.push({ p: core, r: 0.5, col: mul([1, 0.8, 0.5], 28 * lit + 2.5 * Math.exp(-after)) });
        heartLight(s, 2.2 * lit, GOLD, core, 1.0);
      }
      L.flash = 0.45 * lit + 0.16 * popped;
      L.flashCol = t < B ? [1, 0.5, 0.5] : [1, 0.88, 0.66];
      L.rays = 0.35 * crit * (t < S ? 1 : 0) + 0.7 * slow + 1.3 * lit;
      L.ripple = 0.03 + Math.max(0, t - (t < B ? S : B)) * 0.75;
      L.rippleK = t > B ? 1.9 * Math.max(0, 1 - after / 1.1) : t > S ? 1.1 * Math.max(0, 1 - (t - S) / 0.8) : 0;
      plume(s, { n: 34, seed: 90, time: t - 6.1, from: [0, 0.1, 0], life: 1.9, rise: 1.3, size: 0.45, spread: 0.7, col: DARK, hot: [0.4, 0.12, 0.03], thick: 0.5 * (1 - leave(t, 8.0)) });
      const q = shakeOf(t, [[S, 0.034, 0.22], [B, 0.06, 0.42]]);
      const tr = 0.007 * crit * (t < S ? 1 : 0) + 0.003 * slow;
      s.quake = { x: q.x + tr * Math.sin(t * 81), y: q.y + tr * Math.cos(t * 73), k: q.k };
      L.shake = clamp(q.k * 16 + 0.35 * crit * (t < B ? 1 : 0));
      air(s, 230, t < B ? CRIMSON : CYAN, 0.9, t < B ? 0.25 : 0.4, 5);
    };
  },
};

export const GAMMA: Film[] = [gammaHorizon, gammaArray, gammaShatter];
