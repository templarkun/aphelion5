/**
 * The Salvage milestones in high detail, second part (designer 2026-12-25): the third sector Cleared.
 * Each keeps the idea and the name of its first version (salvageFx.ts, clearedFx.ts, pyramidFx.ts). The
 * new sector is at 0, the other two are `pair(set)`.
 */

import { playCelebrationSound as snd } from "../../briefing/soundHooks.js";
import { add, at, clamp, CYAN, DARK, ease, easeOut, FIRE, flatPanel, GOLD, len, lerp, mix3, mul, mulQ, plume, pulse, ring, rng, seg, smooth, spin, sparks, sub, TAU, WHITE, type Film, type FilmSet, type Shot, type Tile, type V3 } from "./film.js";
import { answer, bow, feel, locked, machine, pair, put, span, stays, straight, stream } from "./salvageKit.js";
import { bevel, hullOf, MAT, moved, prism, type Solid } from "./solid.js";
import type { Q4 } from "./stage.js";

const shift = (x: Solid, d: V3): Solid => moved(x, (p) => add(p, d));
const P = (tl: Tile | undefined, y = 0): V3 => [tl?.x ?? 0, y, tl?.z ?? 0];
/** The camera stands back far enough for the three sectors. */
const back = (set: FilmSet, least: number): number => Math.max(least, 3.1 * span(set).r + 2.2);
const mid = (set: FilmSet, k: number, y: number): V3 => { const c = span(set).c; return [c[0] * k, y, c[2] * k]; };

/** Sector Lock: six heavy jaws rise round the empty sector and shut over its rim, a lock turns home in its middle; light leaps to the other two Cleared sectors, theirs shut too, and the three lock as one. */
const sectorLock: Film = {
  id: "salvageCleared",
  title: "Sectors secured",
  times: { total: 5.7, strike: 0.5, label: 2.75, count: 3.2, back: [4.75, 5.7] },
  cam: (set) => [
    { t: 0.9, look: [0, 0.2, 0], az: -28, el: 27, far: 4.6 },
    { t: 1.75, look: mid(set, 0.15, 0.3), az: -2, el: 17, far: 4.5 },
    { t: 3.1, look: mid(set, 1, 0.3), az: 26, el: 27, far: back(set, 7) },
    { t: 4.65, look: mid(set, 1, 0), az: 46, el: 38, far: back(set, 7.6) * 1.08 },
  ],
  sounds: (c) => {
    if (c(0.45)) snd("claim-build", -3);
    if (c(1.62)) (snd("orbital-lock", -1), snd("deep-drop", -4));
    if (c(1.85)) snd("constellation-link", 2);
    if (c(2.6)) snd("deep-swell", -3);
    if (c(3.2)) (snd("orbital-lock", 2), snd("deep-boom", -2));
  },
  make(set) {
    const { b } = set;
    const three = [{ tl: undefined as Tile | undefined, t: 0.55, shut: 1.6 }, ...pair(set).map((tl, i) => ({ tl, t: 1.95 + i * 0.15, shut: 2.75 + i * 0.15 }))].map((x) => {
      const c = P(x.tl);
      const jaws = Array.from({ length: 6 }, (_, j) => {
        const a = (j / 6) * TAU;
        const hinge = add(c, at(a, 0.93, 0.02));
        // As shut: a wedge that lies over the rim, a claw at its nose, a lit seam, a piston behind.
        const parts: Solid[] = [
          bevel(hullOf([[0.05, -0.1, -0.3], [0.05, -0.1, 0.3], [0.05, 0.2, 0.24], [0.05, 0.2, -0.24]], [[-0.36, 0.02, -0.17], [-0.36, 0.02, 0.17], [-0.36, 0.1, 0.13], [-0.36, 0.1, -0.13]], MAT.metal), 0.014),
          bevel(hullOf([[-0.36, 0.015, -0.12], [-0.36, 0.015, 0.12], [-0.36, 0.12, 0.10], [-0.36, 0.12, -0.10]], [[-0.47, 0.012, -0.05], [-0.47, 0.012, 0.05], [-0.47, 0.05, 0.05], [-0.47, 0.05, -0.05]], MAT.trim), 0.006),
          shift(prism(4, 0.022, 0.022, 0.0, 0.012, MAT.glow, Math.PI / 4), [-0.05, 0.205, 0]),
          moved(prism(4, 0.02, 0.02, -0.2, 0.2, MAT.glow, Math.PI / 4), (p) => [-0.02 + p[0], 0.21 + p[2] * 0.6, p[1]]),
          moved(bevel(prism(6, 0.05, 0.05, -0.32, 0.32, MAT.metal), 0.006), (p) => [0.08 + p[0], 0.02 + p[2], p[1]]),
          shift(bevel(prism(6, 0.08, 0.06, -0.6, 0.02, MAT.metal), 0.008), [0.1, 0, 0]),
        ];
        return { id: machine(b, hinge, a, parts), a, j };
      });
      const lock: Solid[] = [bevel(prism(6, 0.30, 0.27, 0.01, 0.10, MAT.metal), 0.014), bevel(prism(6, 0.19, 0.16, 0.10, 0.17, MAT.metal, Math.PI / 6), 0.012), prism(6, 0.075, 0.06, 0.17, 0.195, MAT.glow)];
      for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU; lock.push(moved(prism(4, 0.03, 0.03, 0.10, 0.112, MAT.glow, Math.PI / 4), (p) => add(p, at(a, 0.225, 0)))); if (j % 2) lock.push(moved(bevel(prism(4, 0.05, 0.04, 0.02, 0.085, MAT.metal, Math.PI / 4), 0.006), (p) => { const q: V3 = [p[0] * 2.4 + 0.34, p[1], p[2]]; return [Math.cos(a) * q[0] - Math.sin(a) * q[2], q[1], Math.sin(a) * q[0] + Math.cos(a) * q[2]]; })); }
      return { ...x, c, jaws, plug: machine(b, c, 0, lock) };
    });
    const G = 3.2;
    return (s) => {
      const { t, look: L, T } = s;
      const go = stays(t, T);
      const lit = pulse(t, G, 0.03, 0.45);
      const open = ease(seg(t, T.back[0] - 0.3, T.back[1] - 0.4));
      L.edge = CYAN;
      L.veinCol = mix3(CYAN, GOLD, smooth(G - 0.02, G + 0.12, t));
      const at0 = (tl: Tile) => three.find((x) => (x.tl ? x.tl.id === tl.id : tl.d < 0.1));
      answer(s, G, { from: { x: span(set).c[0], z: span(set).c[2] }, amp: 0.2, waves: three.map((x) => ({ at: x.shut, speed: 6, amp: x.tl ? 0.07 : 0.13, from: x.c })), before: (tl) => { const x = at0(tl); if (!x) return undefined; return { d: [0, -0.05 * smooth(x.t, x.shut, t) * (1 - open), 0], edge: 0.9 * smooth(x.t - 0.2, x.t + 0.3, t) + 2.2 * pulse(t, x.shut, 0.03, 0.3) }; } });
      // A ring of light measures the empty sector first.
      const sc = seg(t, 0.25, 0.95);
      if (sc > 0 && sc < 1) {
        flatPanel(s, [0, 0.05 + 1.1 * Math.sin(Math.PI * sc), 0], 1.12, 6, 1, 0, CYAN, 0.75 * Math.sin(Math.PI * sc));
        L.lamps.push({ p: [0, 0.9, 0], r: 0.4, col: mul(CYAN, 2.4 * Math.sin(Math.PI * sc)) });
      }
      for (const x of three) {
        const seen = t > x.t - 0.05;
        const locking = pulse(t, x.shut, 0.03, 0.3);
        for (const j of x.jaws) {
          const d = 0.045 * j.j;
          const up = easeOut(seg(t, x.t + d, x.t + 0.45 + d));
          const shut = ease(seg(t, x.shut - 0.42 + d * 0.6, x.shut - 0.22 + d * 0.9)) * (1 - open);
          const bounce = 0.05 * Math.exp(-Math.max(0, t - x.shut + 0.1) * 9) * Math.sin(Math.max(0, t - x.shut + 0.1) * 40);
          // It swings about its hinge, across the way it looks: standing up and out, then down over the rim.
          const q: Q4 = spin([-Math.sin(j.a), 0, Math.cos(j.a)], -(1 - shut) * 1.75 + bounce);
          put(s, j.id, [0, -1.3 * (1 - up) - 1.3 * open ** 3, 0], q, 0.3 + 0.7 * shut + 2.4 * locking + 2.4 * lit, seen && up > 0 && open < 0.995 ? 1 : 0);
          if (t > x.shut - 0.12 && t < x.shut + 1) sparks(s, { n: 12, seed: 400 + j.j + Math.round(x.t * 40), time: t - x.shut + 0.1 - d * 0.5, from: add(x.c, at(j.a, 0.5, 0.08)), v: (R) => add(at(j.a + (R() - 0.5) * 2.4, 0.8 + 1.6 * R(), 0), [0, 0.8 + 2 * R(), 0]), col: mix3(GOLD, WHITE, 0.5), cool: FIRE, life: 0.8, k: 0.8 });
        }
        // The lock comes up out of the sector and turns home; once more, all three together, at the end.
        const rise = easeOut(seg(t, x.shut - 0.35, x.shut + 0.05)) * (1 - open);
        const turn = ease(seg(t, x.shut, x.shut + 0.35)) * (TAU / 6) + easeOut(seg(t, G - 0.16, G)) * (TAU / 3);
        const press = 0.09 * smooth(G - 0.4, G - 0.1, t) * (1 - smooth(G - 0.04, G, t));
        put(s, x.plug, [0, -0.32 * (1 - rise) + press, 0], spin([0, 1, 0], turn), 0.5 + 1.4 * smooth(x.shut, x.shut + 0.2, t) + 2.6 * lit + 2 * locking, rise > 0.01 ? 1 : 0);
        if (locking > 0.03) {
          ring(s, add(x.c, [0, 0.06, 0]), 0.5 + 1.3 * (1 - locking), 0.2, CYAN, 1.3 * locking, x.t);
          plume(s, { n: 12, seed: Math.round(x.t * 10), time: t - x.shut, from: x.c, life: 1.1, rise: 0.35, size: 0.25, spread: 1.1, col: DARK, thick: 0.4 });
        }
        const on = smooth(x.shut, x.shut + 0.2, t) * go;
        s.st.dots.add(add(x.c, [0, 0.25, 0]), 0.6, L.veinCol, (0.35 + 1.1 * lit + 0.8 * locking) * on, 0);
        if (x.tl || t < G) L.lamps.push({ p: add(x.c, [0, 0.8, 0]), r: 0.3, col: mul(L.veinCol, (0.8 + 4 * locking) * on) });
      }
      // Light leaps from the new sector to the other two, then closes the third side.
      const goldNow = smooth(G - 0.02, G + 0.15, t);
      const cc = mix3(CYAN, GOLD, goldNow);
      const legs: [V3, V3, number, number][] = [];
      three.slice(1).forEach((x, i) => legs.push([add(three[0]!.c, [0, 0.24, 0]), add(x.c, [0, 0.24, 0]), 1.7 + i * 0.15, 2.15 + i * 0.15]));
      if (three[1] && three[2]) legs.push([add(three[1].c, [0, 0.24, 0]), add(three[2].c, [0, 0.24, 0]), 2.85, G - 0.05]);
      legs.forEach(([a, c, t0, t1], i) => stream(s, bow(a, c, 0.25 + 0.16 * len(sub(c, a))), { to: ease(seg(t, t0, t1)), k: (0.85 + 1.2 * lit) * go, col: cc, seed: i + 3, wide: 0.05, packets: 30 }));
      if (t > G) locked(s, G, { p: [span(set).c[0], 0.15, span(set).c[2]], r: 7.5 });
      feel(s, [...three.map((x) => [x.shut, x.tl ? 0.009 : 0.016, 0.14] as const), [G, 0.024, 0.28]]);
    };
  },
};

/** A claim beacon standing at 0: a hexagonal tower in tiers, fins that hold a core of light, a mast. `k`: its size. */
function tower(k: number): Solid[] {
  const L: Solid[] = [
    bevel(prism(6, 0.10, 0.34, -0.05, 0.16, MAT.metal), 0.014),
    bevel(prism(6, 0.31, 0.27, 0.16, 0.52, MAT.metal), 0.016),
    prism(6, 0.235, 0.235, 0.52, 0.58, MAT.glow),
    bevel(prism(6, 0.26, 0.20, 0.58, 0.96, MAT.metal), 0.014),
    prism(6, 0.16, 0.16, 0.96, 1.01, MAT.glow),
    bevel(prism(6, 0.19, 0.13, 1.01, 1.13, MAT.metal), 0.01),
  ];
  for (let j = 0; j < 6; j++) {
    const a = (j / 6) * TAU;
    L.push(moved(prism(4, 0.022, 0.022, 0.22, 0.46, MAT.glow, Math.PI / 4), (p) => add([Math.cos(a) * 0.255, 0, Math.sin(a) * 0.255], p)));
    if (j % 2 === 0) {
      const go = (x: Solid) => moved(x, (p) => [Math.cos(a) * p[0] - Math.sin(a) * p[2], p[1], Math.sin(a) * p[0] + Math.cos(a) * p[2]]);
      L.push(go(bevel(hullOf([[0.1, 1.1, -0.03], [0.17, 1.1, -0.03], [0.17, 1.1, 0.03], [0.1, 1.1, 0.03]], [[0.2, 1.5, -0.02], [0.26, 1.5, -0.02], [0.26, 1.5, 0.02], [0.2, 1.5, 0.02]], MAT.metal), 0.006)), go(bevel(hullOf([[0.2, 1.5, -0.02], [0.26, 1.5, -0.02], [0.26, 1.5, 0.02], [0.2, 1.5, 0.02]], [[0.09, 1.86, -0.012], [0.12, 1.86, -0.012], [0.12, 1.86, 0.012], [0.09, 1.86, 0.012]], MAT.metal), 0.004)));
    }
  }
  return L.map((x) => moved(x, (p) => mul(p, k)));
}
/** A jointed leg, built spread, its hinge at 0, going out along x. */
const leg = (k: number): Solid[] =>
  [
    bevel(hullOf([[0, 0.02, -0.05], [0, 0.02, 0.05], [0, 0.10, 0.05], [0, 0.10, -0.05]], [[0.36, 0.17, -0.04], [0.36, 0.17, 0.04], [0.36, 0.24, 0.04], [0.36, 0.24, -0.04]], MAT.metal), 0.008),
    bevel(hullOf([[0.33, 0.15, -0.045], [0.33, 0.15, 0.045], [0.40, 0.25, 0.045], [0.40, 0.25, -0.045]], [[0.50, -0.22, -0.02], [0.50, -0.22, 0.02], [0.55, -0.22, 0.02], [0.55, -0.22, -0.02]], MAT.metal), 0.006),
    moved(prism(4, 0.02, 0.02, 0, 0.03, MAT.glow, Math.PI / 4), (p) => add(p, [0.37, 0.24, 0])),
  ].map((x) => moved(x, (p) => mul(p, k)));

/** Claim Markers: a claim beacon falls from orbit in its own fire and strikes the sector; its light stands up as a hologram, reaches the other two Cleared sectors, beacons rise there, and the three lock. */
const claim: Film = {
  id: "salvageClaim",
  title: "Claim confirmed",
  times: { total: 5.9, strike: 0.5, label: 2.85, count: 3.35, back: [4.95, 5.9] },
  cam: (set) => [
    { t: 0.85, look: [0, 1.7, 0], az: -30, el: 9, far: 6.2 },
    { t: 1.7, look: [0, 0.9, 0], az: -14, el: 14, far: 4.7 },
    { t: 3.2, look: mid(set, 1, 0.6), az: 18, el: 20, far: back(set, 7.2) },
    { t: 4.85, look: mid(set, 1, 0.2), az: 40, el: 34, far: back(set, 7.8) * 1.08 },
  ],
  sounds: (c) => {
    if (c(0.45)) snd("ship-descend", 0);
    if (c(1.25)) (snd("mecha-land", 1), snd("deep-boom", -1));
    if (c(1.75)) snd("claim-build", -2);
    if (c(2.0)) snd("home-stream", 0);
    if (c(3.35)) (snd("claim-beacon", 2), snd("deep-drop", -3));
  },
  make(set) {
    const { b } = set;
    const HIT = 1.25;
    const G = 3.35;
    const three = [{ tl: undefined as Tile | undefined, k: 1, t: 0 }, ...pair(set).map((tl, i) => ({ tl, k: 0.72, t: 2.4 + i * 0.16 }))].map((x) => {
      const c = P(x.tl);
      return { ...x, c, id: machine(b, c, 0.2, tower(x.k)), legs: [0, 1, 2].map((j) => { const a = 0.2 + ((j + 0.5) / 3) * TAU; const hinge = add(c, at(a, 0.28 * x.k, 0.2 * x.k)); return { id: machine(b, hinge, a, leg(x.k)), a, hinge }; }) };
    });
    return (s) => {
      const { t, look: L, T } = s;
      const go = stays(t, T);
      const boom = pulse(t, HIT, 0.02, 0.3);
      const lit = pulse(t, G, 0.03, 0.45);
      const off = ease(seg(t, T.back[0] - 0.2, T.back[1] - 0.4));
      const cc = mix3(CYAN, GOLD, smooth(G - 0.02, G + 0.12, t));
      L.edge = CYAN;
      L.veinCol = cc;
      L.scorch = [0, 0, 0.7] as V3 & { length: 3 };
      L.scorchK = 0.8 * smooth(HIT, HIT + 0.05, t) * go;
      L.scorchHeat = 1.6 * Math.exp(-Math.max(0, t - HIT) * 1.3) * (t > HIT ? 1 : 0);
      answer(s, G, { from: { x: span(set).c[0], z: span(set).c[2] }, waves: [{ at: HIT, speed: 6.5, amp: 0.36 }], before: (tl) => { const x = three.find((y) => (y.tl ? y.tl.id === tl.id : tl.d < 0.1)); if (!x) return undefined; const t0 = x.tl ? x.t : HIT; return { edge: t > t0 ? 0.9 + 2 * Math.exp(-(t - t0) * 4) : x.tl ? 0 : 0.8 * smooth(0.3, 0.6, t) }; } });
      // Where it will strike.
      const mark = smooth(0.2, 0.4, t) * (1 - smooth(HIT - 0.05, HIT, t));
      flatPanel(s, [0, 0.04, 0], 1.6 - 0.7 * easeOut(seg(t, 0.2, 1.0)), 1, easeOut(seg(t, 0.2, 0.9)), 1.2 * (1 - easeOut(seg(t, 0.2, 1.1))), CYAN, 1.2 * mark);
      three.forEach((x, i) => {
        const main = !x.tl;
        const fall = main ? seg(t, 0.35, HIT) : 1;
        const y = main ? 16 * (1 - fall ** 1.25) : -2.0 * x.k * (1 - easeOut(seg(t, x.t, x.t + 0.5)));
        const sink = main && t > HIT ? -0.06 * Math.exp(-(t - HIT) * 6) * Math.cos((t - HIT) * 30) : 0;
        const d: V3 = [0, y + sink - 2.6 * x.k * off * off, 0];
        const on = main ? smooth(HIT + 0.1, HIT + 0.4, t) : smooth(x.t + 0.35, x.t + 0.6, t);
        const show = main ? (t > 0.35 ? 1 : 0) : t > x.t ? 1 : 0;
        put(s, x.id, d, spin([0, 1, 0], main ? 2.4 * (1 - fall) : 0), (main ? 0.6 : 0.3) + 1.2 * on + 2.4 * lit, show);
        const spread = main ? easeOut(seg(t, HIT + 0.02, HIT + 0.3)) : easeOut(seg(t, x.t + 0.25, x.t + 0.55));
        for (const l of x.legs) put(s, l.id, d, spin([-Math.sin(l.a), 0, Math.cos(l.a)], 1.45 * (1 - spread)), 0.5 + 1.5 * on + 2 * lit, show);
        // Its core, held by the fins.
        const core = add(x.c, [0, 1.46 * x.k + d[1], 0]);
        const k = on * go * (1 - off);
        if (show && y < 6) {
          s.st.dots.add(core, 0.42 * x.k, cc, (0.35 + 0.8 * k + 1.4 * lit) * (1 - off), 0);
          s.st.dots.add(core, 0.15 * x.k, WHITE, 0.6 + 1.4 * k, 0);
          for (const j of [0, 1, 2]) s.st.ribbons.strip(Array.from({ length: 14 }, (_, n) => { const a = t * 5 + n * 0.16 + j * 2.094; const r = 0.17 * x.k; return add(core, [Math.cos(a) * r, Math.sin(a + j) * r * 0.8, Math.sin(a) * r]); }), () => 0.022, (u) => mul(cc, 1.7 * u * k), 0);
        }
        // The hologram: a cone of light with the claim's own sign turning in it.
        if (k > 0.02) {
          const top = 1.15 * x.k;
          const h = easeOut(seg(t, main ? HIT + 0.45 : x.t + 0.5, main ? HIT + 0.95 : x.t + 0.85));
          const hc = add(core, [0, top * h, 0]);
          for (let n = 0; n < 14; n++) { const a = (n / 14) * TAU + t * 0.4; const e = add(hc, at(a, 0.55 * x.k * h, 0)); s.st.ribbons.strip([core, e], () => 0.05 * x.k, (u) => mul(cc, 0.42 * k * h * (0.25 + 0.75 * u)), 0); }
          for (let n = 0; n < 3; n++) {
            const v = (t * 0.7 + n / 3) % 1;
            ring(s, add(core, [0, top * h * v, 0]), 0.55 * x.k * h * v, 0.12, cc, 0.7 * k * Math.sin(Math.PI * v), n * 0.3);
          }
          const hex = (r: number, tw: number, yy: number) => Array.from({ length: 7 }, (_, n) => add(hc, at((n / 6) * TAU + tw, r * h, yy)));
          s.st.ribbons.strip(hex(0.5 * x.k, t * 0.9, 0), () => 0.035, () => mul(cc, (1.2 + 1.8 * lit) * k), 4, 0.2, 1);
          s.st.ribbons.strip(hex(0.36 * x.k, -t * 1.3, 0.1 * x.k), () => 0.024, () => mul(mix3(cc, WHITE, 0.4), (1.1 + 1.8 * lit) * k), 0);
          for (let n = 0; n < 3; n++) { const a = -t * 1.3 + n * 2.094; s.st.ribbons.strip([add(hc, [0, 0.1 * x.k, 0]), add(hc, at(a, 0.36 * x.k * h, 0.1 * x.k))], () => 0.022, () => mul(cc, 1.1 * k), 0); }
          const R = rng(500 + i);
          for (let n = 0; n < 60 * s.q; n++) { const [a, sp, ph, rr] = [R() * TAU, 0.5 + R(), R(), R()]; const v = (t * 0.6 * sp + ph) % 1; s.st.dots.add(add(core, at(a + t, 0.55 * x.k * h * v * Math.sqrt(rr), top * h * v)), 0.016, mix3(cc, WHITE, 0.4), 1.7 * k * Math.sin(Math.PI * v), 1); }
        }
        if (main && fall > 0 && fall < 1) {
          // Its fire: a hot bow under it, a long torn tail above.
          const p = add(x.c, [0, y, 0]);
          s.st.ribbons.strip([add(p, [0, -0.15, 0]), add(p, [0, 2.4, 0]), add(p, [0, 7.5, 0])], () => 0.55, (u) => mul(FIRE, 1.3 * (1 - u) ** 1.5), 0);
          s.st.ribbons.strip([add(p, [0, -0.1, 0]), add(p, [0, 1.6, 0]), add(p, [0, 4, 0])], () => 0.28, (u) => mul([1, 0.8, 0.5], 1.6 * (1 - u)), 2, 0.3, 1);
          s.st.dots.add(add(p, [0, -0.1, 0]), 1.0, FIRE, 1.2, 0);
          s.st.dots.add(add(p, [0, -0.12, 0]), 0.42, WHITE, 1.4, 0);
          const R = rng(44);
          for (let n = 0; n < 220 * s.q; n++) { const [a, r, v0, sz] = [R() * TAU, R(), R(), R()]; const h = v0 * v0 * 7; s.st.ribbons.strip([add(p, at(a + h, 0.12 + 0.35 * r * Math.sqrt(h), h)), add(p, at(a + h, 0.12 + 0.35 * r * Math.sqrt(h), h + 0.25 + 0.4 * sz))], () => 0.012, () => mul(mix3([1, 0.75, 0.4], FIRE, v0), 3.2 * (1 - v0)), 0); }
          L.lamps.push({ p: add(p, [0, -0.4, 0]), r: 0.6, col: mul(FIRE, 12) });
        }
      });
      if (t > HIT) {
        const u = t - HIT;
        ring(s, [0, 0.06, 0], 0.4 + 4.2 * easeOut(clamp(u / 0.8)), 0.16, mix3(FIRE, WHITE, 0.2), 1.8 * (1 - clamp(u / 0.8)), 0.4);
        sparks(s, { n: 230, seed: 88, time: u, from: [0, 0.1, 0], v: (R) => { const a = R() * TAU; const v = 1.4 + 4.6 * R(); return [Math.cos(a) * v, 1.2 + 5 * R(), Math.sin(a) * v]; }, col: [1, 0.8, 0.5], cool: FIRE, life: 1.4, k: 0.95, spread: 0.3 });
        plume(s, { n: 46, seed: 6, time: u, from: [0, 0, 0], life: 2, rise: 0.7, size: 0.5, spread: 1.9, col: DARK, thick: 0.55, hot: [0.25, 0.09, 0.03] });
        L.lamps.push({ p: [0, 1.0, 0], r: 0.6, col: add(mul(FIRE, 15 * boom), mul(cc, 1.6 * go)) });
        L.flash = 0.22 * boom;
        L.flashCol = [1, 0.75, 0.5];
        L.eye = [0, 0.5, 0];
        L.ripple = 0.05 + 0.9 * u;
        L.rippleK = 0.6 * Math.exp(-u * 4);
      }
      const K0 = add(three[0]!.c, [0, 1.46, 0]);
      three.slice(1).forEach((x, i) => stream(s, bow(K0, add(x.c, [0, 1.46 * 0.72 - 1.2 * (1 - smooth(x.t, x.t + 0.5, t)), 0]), 0.7), { to: ease(seg(t, 1.95 + i * 0.16, 2.5 + i * 0.16)), k: (0.9 + 1.2 * lit) * go * (1 - smooth(0, 0.3, off)), col: cc, seed: i + 60, wide: 0.055, packets: 34 }));
      if (three[1] && three[2]) stream(s, bow(add(three[1].c, [0, 1.05, 0]), add(three[2].c, [0, 1.05, 0]), 0.6), { to: ease(seg(t, 2.95, G)), k: (0.9 + 1.2 * lit) * go * (1 - smooth(0, 0.3, off)), col: cc, seed: 77, wide: 0.05, packets: 34 });
      if (t > G) locked(s, G, { p: [span(set).c[0], 0.15, span(set).c[2]], r: 7.5, k: 0.85 });
      feel(s, [[HIT, 0.034, 0.26], [G, 0.016, 0.25]]);
    };
  },
};

/** Terrain Survey: a survey probe opens over the sector and sweeps the Field twice with a sheet of light; the land of the three Cleared sectors stands up as a glowing chart, and brackets close on them. */
const survey: Film = {
  id: "salvageSurvey",
  title: "Survey complete",
  times: { total: 5.9, strike: 0.5, label: 3.0, count: 3.5, back: [4.95, 5.9] },
  cam: (set) => [
    { t: 0.95, look: [0, 0.9, 0], az: 24, el: 17, far: 4.7 },
    { t: 2.0, look: mid(set, 0.5, 0.6), az: 2, el: 20, far: back(set, 6.6) },
    { t: 3.4, look: mid(set, 1, 0.3), az: -24, el: 27, far: back(set, 6.9) },
    { t: 4.85, look: mid(set, 1, 0.1), az: -42, el: 37, far: back(set, 7.6) * 1.05 },
  ],
  sounds: (c) => {
    if (c(0.4)) snd("escort-spiral", -2);
    if (c(1.0)) (snd("star-ignite", 2), snd("deep-drop", -5));
    if (c(1.15)) snd("grid-sweep", -2);
    if (c(2.2)) snd("grid-sweep", -1);
    if (c(2.9)) snd("deep-swell", -3);
    if (c(3.5)) (snd("orbital-lock", 1), snd("deep-boom", -3));
  },
  make(set) {
    const { b } = set;
    const body: Solid[] = [bevel(prism(6, 0.10, 0.22, -0.16, 0, MAT.metal), 0.012), bevel(prism(6, 0.24, 0.24, 0, 0.09, MAT.metal), 0.014), prism(6, 0.19, 0.19, 0.09, 0.12, MAT.glow), bevel(prism(6, 0.20, 0.09, 0.12, 0.26, MAT.metal), 0.012), prism(8, 0.018, 0.008, 0.26, 0.55, MAT.metal), prism(6, 0.07, 0.03, -0.24, -0.16, MAT.glow)];
    const probe = machine(b, [0, 0, 0], 0, body);
    // Three arms that open, a lens at the end of each.
    const arms = [0, 1, 2].map((j) => {
      const a = (j / 3) * TAU;
      return { a, id: machine(b, at(a, 0.2, 0.045), a, [bevel(hullOf([[0, -0.03, -0.035], [0, -0.03, 0.035], [0, 0.03, 0.035], [0, 0.03, -0.035]], [[0.42, -0.015, -0.02], [0.42, -0.015, 0.02], [0.42, 0.02, 0.02], [0.42, 0.02, -0.02]], MAT.metal), 0.005), shift(bevel(prism(6, 0.075, 0.075, -0.07, 0.05, MAT.metal), 0.008), [0.46, 0, 0]), shift(prism(6, 0.05, 0.035, -0.10, -0.07, MAT.glow), [0.46, 0, 0]), bevel(hullOf([[0.12, 0.01, -0.02], [0.36, 0.01, -0.02], [0.36, 0.016, -0.02], [0.12, 0.016, -0.02]], [[0.12, 0.03, -0.34], [0.36, 0.03, -0.30], [0.36, 0.036, -0.30], [0.12, 0.036, -0.34]], MAT.trim), 0.003)]) };
    });
    const reach = Math.max(3, ...set.tiles.map((x) => x.d + 1));
    const S0 = 1.1;
    const S1 = 3.3;
    const angle = (t: number) => ease(seg(t, S0, S1)) * TAU * 2 - 1.2;
    /** When the sheet of light passes this way, first and second time. */
    const pass = (x: number, z: number): [number, number] => {
      const a = (((Math.atan2(z, x) + 1.2) % TAU) + TAU) % TAU;
      const find = (want: number) => { let [lo, hi] = [S0, S1]; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (ease(seg(m, S0, S1)) * TAU * 2 < want) lo = m; else hi = m; } return lo; };
      return [find(a), find(a + TAU)];
    };
    const passes = new Map(set.tiles.map((tl) => [tl.id, tl.d < 0.1 ? ([S0, 2.2] as [number, number]) : pass(tl.x, tl.z)]));
    const three = [set.own, ...pair(set)];
    // The land under each Cleared sector: a few hills; where its height lines run (worked out once).
    const lands = three.map((tl, n) => {
      const R = rng(900 + n * 17);
      const hills = Array.from({ length: 4 }, () => { const a = R() * TAU; const r = 0.5 * Math.sqrt(R()); return { x: Math.cos(a) * r, z: Math.sin(a) * r, h: 0.35 + 0.55 * R(), w: 0.16 + 0.16 * R() }; });
      const inside = (x: number, z: number) => { const [ax, az] = [Math.abs(x), Math.abs(z)]; return 0.80 - Math.max(ax, ax * 0.5 + az * 0.866); };
      const H = (x: number, z: number) => smooth(0, 0.2, inside(x, z)) * hills.reduce((s0, h) => s0 + h.h * Math.exp(-((x - h.x) ** 2 + (z - h.z) ** 2) / (h.w * h.w)), 0.05);
      const M = 34;
      const g = (i: number) => (i / M - 0.5) * 1.9;
      const lines: { y: number; segs: [V3, V3][] }[] = [];
      for (let lv = 0; lv < 8; lv++) {
        const y = 0.05 + lv * 0.115;
        const segs: [V3, V3][] = [];
        for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
          const c = ([[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const).map(([a, d]) => ({ x: g(a), z: g(d), h: H(g(a), g(d)) - y }));
          const hit: V3[] = [];
          for (let e = 0; e < 4; e++) { const [p, q] = [c[e]!, c[(e + 1) % 4]!]; if (p.h > 0 !== q.h > 0) { const u = p.h / (p.h - q.h); hit.push([lerp(p.x, q.x, u), y, lerp(p.z, q.z, u)]); } }
          if (hit.length >= 2) segs.push([hit[0]!, hit[1]!]);
        }
        lines.push({ y, segs });
      }
      return { tl, lines, H, t: n === 0 ? 1.35 : passes.get(tl.id)![1] };
    });
    // Brackets that come up at the six corners of each of the three.
    const clamps = three.map((tl) => Array.from({ length: 6 }, (_, j) => { const a = ((j + 0.5) / 6) * TAU; const c = add(P(tl), at(a, 1.03, 0)); return { a, id: machine(b, c, a, [bevel(prism(4, 0.09, 0.06, -0.35, 0.20, MAT.metal, Math.PI / 4), 0.01), moved(prism(4, 0.024, 0.02, 0.20, 0.235, MAT.glow, Math.PI / 4), (p) => p), bevel(hullOf([[-0.02, 0.10, -0.045], [-0.02, 0.10, 0.045], [-0.02, 0.17, 0.045], [-0.02, 0.17, -0.045]], [[-0.24, 0.05, -0.02], [-0.24, 0.05, 0.02], [-0.24, 0.08, 0.02], [-0.24, 0.08, -0.02]], MAT.trim), 0.004)]) }; }));
    const G = 3.5;
    return (s) => {
      const { t, look: L, T } = s;
      const go = stays(t, T);
      const lit = pulse(t, G, 0.03, 0.45);
      const off = ease(seg(t, T.back[0] - 0.25, T.back[1] - 0.4));
      const cc = mix3(CYAN, GOLD, smooth(G - 0.02, G + 0.12, t));
      L.edge = CYAN;
      L.veinCol = cc;
      answer(s, G, { from: { x: span(set).c[0], z: span(set).c[2] }, amp: 0.12, before: (tl) => { const [a, c] = passes.get(tl.id)!; const near = Math.exp(-(((t - a) / 0.10) ** 2)) + Math.exp(-(((t - c) / 0.10) ** 2)); const tail = (t > a ? Math.exp(-(t - a) * 3) : 0) + (t > c ? Math.exp(-(t - c) * 3) : 0); return { d: [0, 0.07 * near, 0], edge: 0.3 * smooth(1, 1.3, t) + 1.3 * tail }; } });
      const up = easeOut(seg(t, 0.3, 1.0));
      const c: V3 = [0, lerp(-0.6, 1.75, up) + 0.04 * Math.sin(t * 2.5) + 9 * off * off * off, 0];
      const open = easeOut(seg(t, 0.75, 1.15));
      const a0 = angle(t);
      const turn = spin([0, 1, 0], -a0);
      put(s, probe, c, turn, 0.6 + 1.2 * open + 2 * lit, up > 0 ? 1 : 0);
      for (const r of arms) {
        const lift = spin([-Math.sin(r.a), 0, Math.cos(r.a)], 1.45 * (1 - open));
        const h = b.pieces[r.id]!.c;
        const p = rotY(h, -a0);
        put(s, r.id, add(c, sub(p, h)), mulQ(turn, lift), 0.8 + 1.5 * open + 2 * lit, up > 0 ? 1 : 0);
        s.st.dots.add(add(c, rotY(at(r.a, 0.66, -0.05), -a0)), 0.2, cc, 0.7 * open * go, 0);
      }
      s.st.dots.add(add(c, [0, -0.2, 0]), 0.4, cc, (0.5 * up + 0.8 * open) * (1 - off), 0);
      // The ping.
      for (let i = 0; i < 3; i++) { const u = t - 1.0 - i * 0.16; if (u > 0 && u < 0.9) ring(s, [0, 0.07, 0], 0.3 + reach * 1.1 * easeOut(u / 0.9), 0.07, CYAN, 1.0 * (1 - u / 0.9), i * 0.3); }
      // The sheet of light, turning, with the glow it leaves behind it.
      const on = smooth(S0 - 0.05, S0 + 0.15, t) * (1 - smooth(S1 - 0.1, S1 + 0.12, t));
      if (on > 0.01) {
        for (let i = 0; i < 9; i++) {
          const a = angle(t - i * 0.022);
          const k = on * (i ? 0.16 * (1 - i / 9) : 1);
          for (let j = 0; j < (i ? 7 : 26); j++) {
            const e = at(a, (reach * (j + 0.5)) / (i ? 7 : 26), 0.03);
            s.st.ribbons.strip([add(c, [0, -0.2, 0]), e], () => (i ? 0.34 : 0.05), (u) => mul(CYAN, (i ? 0.30 : 0.34) * k * (0.3 + 0.7 * u)), 0);
          }
        }
        const a = angle(t);
        s.st.ribbons.strip([at(a, 0.1, 0.05), at(a, reach * 0.5, 0.05), at(a, reach, 0.05)], () => 0.10, () => mul(mix3(CYAN, WHITE, 0.3), 1.5 * on), 4, 0.3, 1);
        const R = rng(17);
        for (let i = 0; i < 260 * s.q; i++) { const [r, lag, h, sz] = [reach * Math.sqrt(R()), R() * R() * 0.5, R(), R()]; s.st.dots.add(at(a - lag, r, 0.05 + 0.35 * h * lag), 0.012 + 0.014 * sz, mix3(CYAN, WHITE, 0.4), 2.2 * on * (1 - lag * 2), 1); }
        const m = at(a, reach * 0.45, 0.7);
        L.lamps.push({ p: m, r: 0.7, col: mul(CYAN, 4.5 * on) });
      }
      // The chart of the land: height lines stand up one above another.
      lands.forEach((l, n) => {
        const u = t - l.t;
        if (u <= 0) return;
        const flat = 1 - smooth(0, 0.7, off);
        const rise = easeOut(clamp(u / 0.8)) * flat;
        const k = go * flat * (0.75 + 1.4 * Math.exp(-u * 3) + 1.5 * lit);
        const [x0, z0] = [l.tl.x, l.tl.z];
        l.lines.forEach((ln, lv) => {
          const grow = smooth(lv * 0.06, lv * 0.06 + 0.25, u);
          if (grow <= 0 || !ln.segs.length) return;
          const y = 0.04 + ln.y * 1.05 * rise;
          const col = mix3(mix3([0.05, 0.35, 0.9], CYAN, lv / 5), t > G ? GOLD : WHITE, t > G ? smooth(G, G + 0.15, t) * 0.85 : 0.08 * lv);
          for (const [p, q] of ln.segs) s.st.ribbons.strip([[x0 + p[0], y, z0 + p[2]], [x0 + q[0], y, z0 + q[2]]], () => 0.017, () => mul(col, 1.25 * k * grow), 0);
        });
        s.st.dots.add([x0, 0.15, z0], 1.2, cc, 0.16 * k, 0);
        const R = rng(700 + n);
        for (let i = 0; i < 70 * s.q; i++) { const [x, z, ph, sp] = [(R() - 0.5) * 1.5, (R() - 0.5) * 1.4, R(), 0.5 + R()]; const f = (t * 0.45 * sp + ph) % 1; const h = l.H(x, z); if (h > 0.08) s.st.dots.add([x0 + x, 0.05 + h * rise + 0.5 * f, z0 + z], 0.011, mix3(cc, WHITE, 0.4), 1.6 * k * Math.sin(Math.PI * f), 1); }
        if (n || t > 2.6) L.lamps.push({ p: [x0, 1.0, z0], r: 0.4, col: mul(cc, 0.9 * k) });
      });
      clamps.forEach((six, n) => six.forEach((m, j) => {
        const u = easeOut(seg(t, G - 0.5 + n * 0.08 + j * 0.02, G - 0.12 + n * 0.05)) * (1 - off);
        const snap = 0.12 * smooth(G - 0.05, G, t) * Math.exp(-Math.max(0, t - G) * 5);
        put(s, m.id, add([0, -0.65 * (1 - u), 0], at(m.a, -snap, 0)), undefined, 0.7 + 3 * lit, u > 0 ? 1 : 0);
        if (u > 0.3) s.st.dots.add(add(add(P(three[n]), at(m.a, 1.03, 0.24)), [0, -0.65 * (1 - u), 0]), 0.16, cc, (0.7 * u + 1.2 * lit) * go, 0);
      }));
      if (t > G) {
        locked(s, G, { p: [span(set).c[0], 0.15, span(set).c[2]], r: 7.5, k: 0.75 });
        for (const l of lands) flatPanel(s, add(P(l.tl), [0, 0.03, 0]), 1.12, 1, 1, 0, GOLD, 0.9 * go);
      }
      feel(s, [[1.0, 0.006, 0.15], [G, 0.018, 0.25]]);
    };
  },
};
const rotY = (p: V3, a: number): V3 => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];

/** Hardlight Pyramid: a pylon stands up out of each Cleared sector, beams join their tips and climb to a peak, its sides fill with hard light; it turns to gold, sends one shaft up into the dark, and folds down into the ground. */
const pyramid: Film = {
  id: "salvagePyramid",
  title: "Territory sealed",
  times: { total: 6.1, strike: 0.5, label: 3.1, count: 3.6, back: [5.15, 6.1] },
  cam: (set) => [
    { t: 0.9, look: mid(set, 0.3, 0.6), az: -34, el: 17, far: 5.4 },
    { t: 2.1, look: mid(set, 0.9, 1.0), az: -8, el: 11, far: back(set, 7) * 0.98 },
    { t: 3.6, look: mid(set, 1, 1.35), az: 22, el: 15, far: back(set, 7.6) * 1.08 },
    { t: 5.05, look: mid(set, 1, 0.1), az: 44, el: 33, far: back(set, 8) * 1.1 },
  ],
  sounds: (c) => {
    for (const [i, x] of [0.4, 0.7, 1.0].entries()) if (c(x)) snd("claim-build", -4 + i);
    if (c(1.55)) snd("constellation-link", 2);
    if (c(2.3)) snd("home-stream", 0);
    if (c(2.7)) snd("deep-swell", 0);
    if (c(3.6)) (snd("home-shell", 2), snd("deep-boom", -1));
  },
  make(set) {
    const { b } = set;
    const H = 1.35;
    const mast: Solid[] = [bevel(prism(6, 0.36, 0.30, -0.3, 0.10, MAT.metal), 0.018), prism(6, 0.25, 0.25, 0.10, 0.14, MAT.glow), bevel(prism(3, 0.24, 0.11, 0.14, H, MAT.metal), 0.014)];
    for (const y of [0.45, 0.8]) mast.push(bevel(prism(3, 0.27 - 0.11 * y, 0.27 - 0.11 * y, y, y + 0.07, MAT.metal), 0.01), prism(3, 0.245 - 0.11 * y, 0.245 - 0.11 * y, y + 0.07, y + 0.095, MAT.glow));
    for (let j = 0; j < 3; j++) { const a = (j / 3) * TAU; const go = (x: Solid) => moved(x, (p) => [Math.cos(a) * p[0] - Math.sin(a) * p[2], p[1], Math.sin(a) * p[0] + Math.cos(a) * p[2]]); mast.push(go(bevel(hullOf([[0.1, H - 0.05, -0.025], [0.14, H - 0.05, -0.025], [0.14, H - 0.05, 0.025], [0.1, H - 0.05, 0.025]], [[0.17, H + 0.24, -0.012], [0.19, H + 0.24, -0.012], [0.19, H + 0.24, 0.012], [0.17, H + 0.24, 0.012]], MAT.metal), 0.005)), go(bevel(hullOf([[0.22, -0.1, -0.05], [0.22, -0.1, 0.05], [0.18, 0.4, 0.03], [0.18, 0.4, -0.03]], [[0.46, -0.1, -0.03], [0.46, -0.1, 0.03], [0.42, 0.06, 0.02], [0.42, 0.06, -0.02]], MAT.metal), 0.006))); }
    const three = [undefined as Tile | undefined, ...pair(set)].map((tl, i) => ({ tl, c: P(tl), id: machine(b, P(tl), i * 0.7 + 0.3, mast), t: 0.35 + i * 0.3 }));
    const M = span(set);
    const peak: V3 = [M.c[0], H + 0.75 + 0.75 * M.r, M.c[2]];
    const G = 3.6;
    return (s) => {
      const { t, look: L, T } = s;
      const go = stays(t, T);
      const lit = pulse(t, G, 0.03, 0.5);
      const fold = ease(seg(t, 4.35, 5.05));
      const off = ease(seg(t, T.back[0] - 0.4, T.back[1] - 0.45));
      const cc = mix3(CYAN, GOLD, smooth(G - 0.02, G + 0.15, t));
      L.edge = CYAN;
      L.veinCol = cc;
      L.rayCol = cc;
      const charge = smooth(1.4, 3.3, t);
      answer(s, G, { from: { x: M.c[0], z: M.c[2] }, amp: 0.2, waves: three.map((x) => ({ at: x.t + 0.32, speed: 6, amp: 0.09, from: x.c })), before: (tl) => { const x = three.find((y) => (y.tl ? y.tl.id === tl.id : tl.d < 0.1)); return x ? { edge: 1.2 * smooth(x.t, x.t + 0.4, t) + 0.8 * charge } : { edge: 0.4 * charge }; } });
      const tips = three.map((x) => {
        const up = easeOut(seg(t, x.t, x.t + 0.55)) * (1 - off);
        const d: V3 = [0, -2.1 * (1 - up), 0];
        put(s, x.id, d, undefined, 0.4 + 1.3 * charge + 2.6 * lit, up > 0.001 ? 1 : 0);
        const tip = add(x.c, [0, H + 0.12 + d[1], 0]);
        s.st.dots.add(tip, 0.42, cc, (0.6 * up * smooth(x.t + 0.4, x.t + 0.6, t) + 0.6 * charge + 1.5 * lit) * go * (1 - fold), 0);
        s.st.dots.add(tip, 0.14, WHITE, 1.4 * smooth(x.t + 0.4, x.t + 0.6, t) * go * (1 - fold), 0);
        const u = t - x.t - 0.32;
        if (u > 0) {
          ring(s, add(x.c, [0, 0.06, 0]), 0.35 + 1.2 * easeOut(clamp(u / 0.5)), 0.2, CYAN, 1.1 * (1 - clamp(u / 0.5)), x.t);
          plume(s, { n: 12, seed: Math.round(x.t * 20), time: u, from: x.c, life: 1.2, rise: 0.35, size: 0.26, spread: 1, col: DARK, thick: 0.4 });
        }
        // Folded: what was hard light lies as a line of gold on the ground.
        return { x, tip: [tip[0], lerp(tip[1], 0.07, fold), tip[2]] as V3 };
      });
      const top: V3 = [peak[0], lerp(peak[1], 0.07, fold), peak[2]];
      const edgeK = (0.85 + 1.5 * lit) * go;
      const n = tips.length;
      const climb = ease(seg(t, 2.15, 2.85));
      for (let i = 0; i < n; i++) {
        const [a, c] = [tips[i]!.tip, tips[(i + 1) % n]!.tip];
        const w = ease(seg(t, 1.5 + i * 0.14, 1.95 + i * 0.14));
        if (n > 2 || i === 0) stream(s, straight(a, c), { to: w, k: edgeK, col: cc, seed: i + 1, wide: 0.05, steps: 14, packets: 24 });
        stream(s, straight(a, top), { to: climb, k: edgeK * (1 - 0.6 * fold), col: cc, seed: i + 11, wide: 0.05, steps: 14, packets: 24 });
        // The side fills from its foot: rows of cells of light, a bright rim where it is still growing.
        const fill = easeOut(seg(t, 2.6 + i * 0.1, 3.4 + i * 0.05));
        if (fill > 0) {
          const N = 22;
          const k = go * (1 - 0.75 * fold) * (0.5 + 1.3 * lit + 0.12 * Math.sin(t * 6 + i));
          for (let j = 0; j < N * fill; j++) {
            const v = (j + 0.5) / N;
            const [p, q] = [add(a, mul(sub(top, a), v)), add(c, mul(sub(top, c), v))];
            const rim = Math.exp(-(((v - fill) * 9) ** 2)) * (1 - smooth(3.3, 3.6, t));
            const wave = 0.55 + 0.45 * Math.sin(v * 21 - t * 7 + i * 2);
            s.st.ribbons.strip([p, mul(add(p, q), 0.5), q], () => (len(sub(top, a)) / N) * 0.62, () => mul(cc, (0.12 + 0.13 * wave) * k + 0.5 * rim * go), 0);
            if (j % 3 === 0) s.st.ribbons.strip([p, q], () => 0.014, () => mul(mix3(cc, WHITE, 0.3), (0.5 + 0.5 * wave) * k + 1.5 * rim), 0);
            // The cells' upright joints.
            const cells = Math.max(1, Math.round((1 - v) * 9));
            if (j % 3 === 0 && j + 3 < N * fill) for (let m = 0; m < cells; m++) {
              const f = (m + (j % 2 ? 0.5 : 1)) / (cells + 0.5);
              const lo = add(p, mul(sub(q, p), f));
              s.st.ribbons.strip([lo, add(lo, mul(sub(top, lo), 3 / (N * (1 - v))))], () => 0.011, () => mul(cc, 0.6 * k), 0);
            }
          }
        }
        const R = rng(140 + i);
        for (let j = 0; j < 90 * s.q; j++) {
          const [f, ph, sp] = [R(), R(), 0.5 + R()];
          const v = (t * 0.35 * sp + ph) % 1;
          if (v > fill) continue;
          const [p, q] = [add(a, mul(sub(top, a), v)), add(c, mul(sub(top, c), v))];
          s.st.dots.add(add(p, mul(sub(q, p), f)), 0.016, mix3(cc, WHITE, 0.5), 1.9 * go * Math.sin(Math.PI * v), 1);
        }
      }
      if (climb > 0) {
        s.st.dots.add(top, 0.8 + lit, cc, (0.7 * climb + 1.4 * lit) * go * (1 - fold), 0);
        s.st.dots.add(top, 0.24, WHITE, 1.7 * climb * go * (1 - fold), 0);
        L.lamps.push({ p: [M.c[0], top[1] * 0.55, M.c[2]], r: 0.9, col: mul(cc, (2.5 * climb + 11 * lit) * go) });
      }
      if (t > G) {
        const u = t - G;
        const k = (1.3 * Math.exp(-u * 2.2) + 0.1) * go * (1 - fold);
        const h = 14 * easeOut(clamp(u / 0.3));
        s.st.ribbons.strip([top, add(top, [0, h / 2, 0]), add(top, [0, h, 0])], () => 0.26, () => mul(GOLD, 1.3 * k), 2, 0.3, 1);
        s.st.ribbons.strip([top, add(top, [0, h / 2, 0]), add(top, [0, h, 0])], () => 0.8, () => mul(GOLD, 0.15 * k), 0);
        locked(s, G, { p: [M.c[0], 0.15, M.c[2]], r: 8 });
        // It comes down: a wave of gold over the ground where it lands.
        const v = t - 5.0;
        if (v > 0) ring(s, [M.c[0], 0.06, M.c[2]], 0.5 + 4 * easeOut(clamp(v / 0.7)), 0.14, GOLD, 1.1 * (1 - clamp(v / 0.7)) * go, 0.6);
        L.eye = top;
        L.rays = 0.7 * k;
      }
      feel(s, [...three.map((x) => [x.t + 0.32, 0.009, 0.14] as const), [G, 0.024, 0.3]]);
    };
  },
};

export const SALVAGE_B = [sectorLock, claim, survey, pyramid];
