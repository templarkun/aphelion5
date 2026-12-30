/**
 * The mission intro in 3D (designer 2026-12-25: "Upgrade mission intro and logo gate"; "show short
 * animation with flagship every mission"): stars rush by, the Company's Flagship drops out of a jump, the
 * plan of the mission's Field lights up under her and she lays it, plate by plate; then she jumps away and
 * the camera swoops down until the board lies exactly where the game shows it. The kills' stage draws it
 * (celebrate/hd/stage.ts). Three arrivals, each from the left or the right. Every picture is worked out
 * from the time alone. Looks only; no game data.
 */

import { air, board, CYAN, easeOut, flatPanel, mul, mulQ, pulse, Q0, ring, rng, rot, shakeOf, smooth, spin, sub, TAU, unit, add, clamp, lerp, mix3, WHITE, type CamKey, type Shot, type Tile, type V3 } from "../../celebrate/hd/film.js";
import type { WinSet } from "../../celebrate/hd/win.js";
import { headed, track } from "../../celebrate/hd/winC.js";
import type { FlagshipModel } from "./ships.js";

/**
 * Seconds at Normal speed: she drops out of the jump; the first and the last plate land; she jumps away (the
 * score's biggest moment); the camera is home; over. The same length as the first version, and `away` is
 * where its ring opened, so the approved sound fits.
 */
export const DEPLOY = { jump: 0.8, first: 1.5, last: 3.85, away: 4.4, home: 5.02, total: 5.2 } as const;
/** Before 0 the doors of the logo gate are still parting. */
export const LEAD = 0.7;
const D = DEPLOY;
/** How long a plate is on its way. */
const FALL = 0.62;

export interface Arrival {
  id: string;
  /** Where her bow points, degrees round (0: towards the player). */
  bow: number;
  /** After the jump: time, how far along her way, height, roll, how far to the side. */
  way: readonly (readonly number[])[];
  cam: readonly CamKey[];
}
export const ARRIVALS: readonly Arrival[] = [
  {
    // Out of the depth, bow first, over the board towards the player.
    id: "headOn",
    bow: 24,
    way: [[0.8, -17, 4.2, 0.05, 0], [1.5, -11, 3.7, 0.06, 0], [2.6, -5.6, 3.3, 0.02, 0], [3.8, -2.2, 3.4, -0.04, 0], [4.4, -0.6, 3.7, -0.05, 0], [5, 1, 4, 0, 0]],
    cam: [
      { t: -0.7, look: [0, 2.9, 0], az: 2, el: 5, far: 15 },
      { t: 0.8, look: [0, 2.4, 0], az: 7, el: 8, far: 13.5 },
      { t: 2.4, look: [0, 1.0, 0], az: 0, el: 17, far: 12.6 },
      { t: 3.8, look: [0, 0.5, 0], az: -8, el: 29, far: 13.2 },
      { t: 4.4, look: [0, 0.3, 0], az: -9, el: 38, far: 13.6 },
    ],
  },
  {
    // Along the far side of the board, her whole flank to the player.
    id: "broadside",
    bow: 78,
    way: [[0.8, -8.5, 3.0, -0.1, -2.6], [1.5, -5.4, 2.9, -0.12, -2.4], [2.6, -2.4, 2.8, -0.1, -2.0], [3.8, 0.4, 3.0, -0.06, -1.7], [4.4, 1.8, 3.2, -0.04, -1.6], [5, 3, 3.4, 0, -1.6]],
    cam: [
      { t: -0.7, look: [0, 2.6, 0], az: 26, el: 4, far: 13.5 },
      { t: 0.8, look: [0, 2.2, 0], az: 20, el: 7, far: 12.6 },
      { t: 2.4, look: [0, 1.0, 0], az: 6, el: 15, far: 12.6 },
      { t: 3.8, look: [0, 0.5, 0], az: -7, el: 27, far: 13.0 },
      { t: 4.4, look: [0, 0.3, 0], az: -9, el: 37, far: 13.4 },
    ],
  },
  {
    // Over the player's shoulder and away over the board, her drives towards us.
    id: "overhead",
    bow: 158,
    way: [[0.8, -6.2, 4.6, 0.16, 1.2], [1.5, -3.6, 4.0, 0.14, 0.8], [2.6, 0.2, 3.5, 0.06, 0.2], [3.8, 3.4, 3.5, -0.04, 0], [4.4, 5.0, 3.8, -0.06, 0], [5, 6.4, 4.2, 0, 0]],
    cam: [
      { t: -0.7, look: [0, 2.8, 0], az: -4, el: 3, far: 14.5 },
      { t: 0.8, look: [0, 2.3, 0], az: 2, el: 6, far: 14.2 },
      { t: 2.4, look: [0, 1.1, 0], az: 10, el: 14, far: 13.4 },
      { t: 3.8, look: [0, 0.6, 0], az: 14, el: 26, far: 13.4 },
      { t: 4.4, look: [0, 0.3, 0], az: 12, el: 36, far: 13.6 },
    ],
  },
];
/** The same arrival from the other side. */
export const mirrored = (a: Arrival): Arrival => ({ ...a, bow: -a.bow, way: a.way.map(([t, l, y, r, s]) => [t!, l!, y!, -r!, -s!]), cam: a.cam.map((c) => ({ ...c, az: -c.az })) });

/** When each plate lands: from the middle of the board outwards, one after the other. */
export function landings(tiles: readonly Tile[]): Map<string, number> {
  const mid = [0, 0].map((_, i) => tiles.reduce((s, t) => s + (i ? t.z : t.x), 0) / Math.max(1, tiles.length));
  const R = rng(515);
  const order = tiles.map((tl) => ({ tl, d: Math.hypot(tl.x - mid[0]!, tl.z - mid[1]!) + 0.7 * R() })).sort((a, b) => a.d - b.d);
  const n = Math.max(1, order.length - 1);
  return new Map(order.map(({ tl }, i) => [tl.key, lerp(D.first, D.last, (i / n) ** 0.86)]));
}

export function deployFilm(set: WinSet, ship: FlagshipModel, a: Arrival): (s: Shot) => void {
  const k = set.k;
  const K = 0.6 * Math.max(0.75, k);
  const hull = ship.put(set, K);
  const lands = landings(set.tiles);
  const b = (a.bow * Math.PI) / 180;
  const f: V3 = [Math.sin(b), 0, Math.cos(b)];
  const side: V3 = [f[2], 0, -f[0]];
  const go = track(a.way);
  const on = (t: number): V3 => {
    const [l, y, , w] = go(t) as [number, number, number, number];
    return add(add(mul(f, l * k), mul(side, w * k)), [0, y * Math.max(0.85, k), 0]);
  };
  /** Out of the jump and into the next one: light for a moment, then a ship. */
  const place = (t: number): V3 => {
    const come = (1 - clamp((t - D.jump + 0.1) / 0.16)) ** 3;
    const off = clamp((t - D.away) / 0.2) ** 2.4;
    return add(on(Math.max(D.jump, t)), mul(f, -70 * come + 90 * off));
  };
  const ION: V3 = [0.2, 0.62, 1];
  const hatch = mul(ship.hatch, K);

  return (s) => {
    const { t, look: L, st } = s;
    const here = t > D.jump - 0.1 && t < D.away + 0.2;
    const P = place(t);
    const roll = go(clamp(t, D.jump, 5))[2]!;
    const q = headed(f, roll);
    const slow = Math.exp(-Math.max(0, t - D.jump) / 0.28);
    const charge = smooth(D.away - 0.75, D.away, t);
    const hit = pulse(t, D.away, 0.03, 0.3);
    const inn = pulse(t, D.jump, 0.03, 0.26);
    st.table.set(hull.id, [0, 0, 0], P, q, here ? 1 : 0, 0, 0, 0, 1);

    // The plates: folded in her hold, thrown down, turning, home with a blow; before that only their plan.
    const from = add(on(Math.max(D.jump, t)), rot(q, hatch));
    const planK = smooth(D.jump + 0.1, D.jump + 0.7, t);
    board(s, [{ at: D.away, speed: 13, amp: 0.26 }], (tl) => {
      const at0 = lands.get(tl.key)!;
      const u = t - at0;
      const far = Math.hypot(tl.x, tl.z);
      const last = smooth(D.last + 0.05, D.last + 0.2, t) * Math.exp(-(((t - D.last - 0.1) * 15 - far) ** 2) / 3);
      if (u >= 0) return { d: [0, -0.10 * Math.exp(-u * 9) * Math.cos(u * 34), 0], edge: 0.42 + 3.2 * Math.exp(-u * 5) + 1.8 * last + 1.6 * hit };
      const w = 1 + u / FALL;
      if (w <= 0) return { s: 0.001, d: [0, -99, 0] };
      // From the hatch, first down, then out to its place.
      const start = sub(add(on(at0 - FALL), rot(q, hatch)), [tl.x, 0, tl.z]);
      const e = w ** 1.5;
      const out = w * w * (3 - 2 * w);
      const tip = (1 - w) ** 1.2;
      const own = (tl.id * 0.618) % 1;
      return { d: [start[0] * (1 - out), start[1] * (1 - e), start[2] * (1 - out)], s: 0.22 + 0.78 * smooth(0, 0.7, w), q: mulQ(spin([Math.cos(own * TAU), 0.3, Math.sin(own * TAU)], tip * (4 + 3 * own)), Q0), edge: 1.6 };
    });
    for (const tl of set.tiles) {
      const at0 = lands.get(tl.key)!;
      const u = t - at0;
      const far = Math.hypot(tl.x, tl.z);
      const seen = clamp((t - D.jump - 0.12) * 14 - far);
      if (u < 0.1 && planK > 0 && t < D.away) flatPanel(s, [tl.x, 0.01, tl.z], 0.86, 1, 0, 0, CYAN, seen * (0.30 + 0.5 * Math.exp(-((t - D.jump - 0.12) * 14 - far) * 0.35)) * (1 - smooth(-0.1, 0.1, u)), 0);
      // The thread of light that guides it, the dust and sparks of its landing.
      if (u > -FALL && u < 0.12 && here) {
        const c: V3 = [tl.x, 0.05, tl.z];
        const kk = smooth(-FALL, -FALL + 0.15, u) * (1 - smooth(0, 0.12, u));
        const way = [from, add(mul(add(from, c), 0.5), [0, 0.25, 0]), c];
        st.ribbons.strip(way, (x) => 0.10 + 0.30 * x, (x) => mul(ION, 0.20 * kk * (1 - 0.3 * x)), 0);
        st.ribbons.strip(way, () => 0.065, () => mul(ION, 0.75 * kk), 1, far * 0.13, 1);
        // Motes of light run down it.
        for (let i = 0; i < 16 * s.q; i++) {
          const x = (t * 1.6 + i * 0.137 + tl.id * 0.31) % 1;
          const w = 0.03 + 0.12 * x;
          const at = i * 2.4 + t * 9;
          st.dots.add([lerp(from[0], c[0], x) + w * Math.cos(at), lerp(from[1], c[1], x) + 0.5 * x * (1 - x), lerp(from[2], c[2], x) + w * Math.sin(at)], 0.022, mix3(ION, WHITE, 0.5), 2.4 * kk * Math.sin(Math.PI * x), 1);
        }
        st.dots.add(c, 0.5, ION, 0.45 * kk, 0);
      }
      if (u > 0 && u < 0.5) {
        ring(s, [tl.x, 0.04, tl.z], 0.55 + 1.5 * easeOut(u / 0.5), 0.13, ION, 1.1 * (1 - u / 0.5) ** 2, tl.id * 0.1);
        const R = rng(tl.id + 9);
        for (let i = 0; i < 9 * s.q; i++) {
          const an = R() * TAU;
          const v = 0.8 + 2.2 * R();
          const up = 0.8 + 1.8 * R();
          const p = (x: number): V3 => [tl.x + Math.cos(an) * (0.8 + v * x), Math.max(0.03, up * x - 4.2 * x * x), tl.z + Math.sin(an) * (0.8 + v * x)];
          st.ribbons.strip([p(Math.max(0, u - 0.04)), p(u)], () => 0.011, (h) => mul(mix3(WHITE, ION, u * 2), 7 * (1 - u * 2) ** 2 * h), 0);
        }
      }
    }

    // The ship's own light: drives, a lamp under her on the plates, the charge before the jump.
    if (here) {
      const back = rot(q, [-1, 0, 0]);
      const burn = 1.8 * slow + 3.2 * charge + 5 * hit;
      hull.nozzles.forEach((n, i) => {
        const p = add(P, rot(q, n.p));
        const toEye = unit(sub(s.eye, p));
        const show = 1 - smooth(0.86, 0.98, Math.abs(back[0] * toEye[0] + back[1] * toEye[1] + back[2] * toEye[2]));
        const l = (1.0 + n.r / K) * (0.9 + burn) * (0.94 + 0.06 * Math.sin(t * 50 + i));
        st.ribbons.strip([p, add(p, mul(back, l * 0.4)), add(p, mul(back, l))], (u) => n.r * (1.7 - 0.7 * u), (u) => mul(ION, show * (0.55 + 0.25 * burn) * (1 - u) ** 1.1), 2, i * 0.2, 1);
        st.dots.add(p, n.r * 3, ION, 0.3 + 0.12 * burn, 0);
        st.dots.add(p, n.r * 1.1, WHITE, 0.3 + 0.7 * show, 0);
      });
      const belly = add(P, rot(q, hatch));
      const work = smooth(D.first - 0.6, D.first - 0.2, t) * (1 - smooth(D.last - 0.1, D.last + 0.2, t));
      st.dots.add(belly, 0.55, ION, 1.5 * work, 0);
      st.dots.add(belly, 0.2, WHITE, 2.2 * work, 0);
      if (work > 0) L.lamps.push({ p: add(belly, [0, -0.5, 0]), r: 0.7, col: mul(ION, 9 * work) });
      L.lamps.push({ p: add(P, rot(q, mul(ship.stern, K))), r: 0.8, col: mul(ION, 7 + 6 * burn) });
      // Her lights sweep the plates as she passes over them.
      for (const x of [-3.4, 3.8]) {
        const lp = add(P, rot(q, [x * K, -0.7 * K, 0]));
        const g: V3 = [lp[0], 0.05, lp[2]];
        const w = 0.09 * smooth(1.2, 1.8, t) * (1 - charge);
        for (let j = -2; j <= 2; j++) st.ribbons.strip([lp, add(g, mul(side, j * 0.34))], (u) => 0.10 + 0.36 * u, (u) => mul([1, 0.86, 0.66], 1.2 * w * (1 - u) ** 1.3), 0);
        if (set.floor(g[0], g[2])) flatPanel(s, g, 1.5, 2, 0, 0.5, [1, 0.86, 0.66], 6 * w);
      }
      if (charge > 0) {
        // Light gathers along her hull.
        const R = rng(61);
        for (let i = 0; i < 260 * s.q; i++) {
          const x = (t * (1.4 + R()) + R()) % 1;
          const an = R() * TAU;
          const r = (0.6 + 3.4 * R()) * (1 - x);
          const l0 = (R() - 0.5) * 17 * K;
          const p = (e: number): V3 => add(P, rot(q, [l0 + 1.5 * e, Math.sin(an) * r * (1 + e), Math.cos(an) * r * (1 + e)]));
          st.ribbons.strip([p(0.14), p(0)], () => 0.012, (h) => mul(ION, 3.4 * charge * Math.sin(Math.PI * x) * h), 0);
        }
      }
    }
    // The tears she leaves in space: where she came out, where she goes in.
    for (const [t0, k0, dir] of [[D.jump, inn, -1], [D.away, hit, 1]] as const) {
      const u = t - t0;
      if (u < -0.1 || u > 0.8) continue;
      const c = add(on(t0), mul(f, dir * 5.6 * K));
      const line = (1 - smooth(0, 0.42, u)) * smooth(-0.1, -0.02, u);
      const end = add(c, mul(f, dir * 80));
      const pts = Array.from({ length: 25 }, (_, i): V3 => add(c, mul(sub(end, c), (i / 24) ** 2)));
      st.ribbons.strip(pts, () => 0.16 + 0.10 * line, (x) => mul(mix3(ION, WHITE, 0.35), 3.0 * line * (1 - x * 0.6)), 0);
      st.ribbons.strip(pts, () => 0.7, (x) => mul(ION, 0.8 * line * (1 - x)), 0);
      if (u > 0) {
        ring(s, c, 0.6 + 9 * easeOut(clamp(u / 0.8)), 0.10, ION, 1.9 * (1 - u / 0.8) ** 1.5, 0.2 + t0, f);
        ring(s, c, 0.4 + 4.5 * easeOut(clamp(u / 0.6)), 0.14, mix3(ION, WHITE, 0.4), 1.4 * clamp(1 - u / 0.6), 0.6, f);
      }
      st.dots.add(c, 4.5, ION, 1.1 * k0, 0);
      st.dots.add(c, 1.0, WHITE, 2.4 * k0, 1);
    }

    // The way here: stars drawn out into lines, slowing as she arrives; then dust hanging in space.
    const rush = 1 - smooth(0.35, D.jump + 0.12, t);
    const view = unit(sub([0, 2.2, 0], s.eye));
    const R = rng(88);
    const x0 = unit([view[2], 0, -view[0]]);
    for (let i = 0; i < 520 * s.q; i++) {
      const an = R() * TAU;
      const r = 1.2 + 11 * Math.sqrt(R());
      const z = ((R() * 46 - (t < D.jump ? t * 58 : D.jump * 58 + (t - D.jump) * 0.8)) % 46 + 46) % 46;
      const p = (dz: number): V3 => add(add(add(s.eye, mul(view, z + dz)), mul(x0, Math.cos(an) * r)), [0, Math.sin(an) * r, 0]);
      const kk = rush * smooth(46, 30, z) * smooth(0.5, 4, z);
      if (kk > 0.01) st.ribbons.strip([p(4.2 * rush), p(0)], () => 0.014, (h) => mul(mix3(ION, WHITE, i % 3 ? 0.35 : 0.9), 2.3 * kk * (0.1 + 0.9 * h)), 0);
    }
    air(s, 130, ION, 0.45 * (1 - rush), 0.15, set.reach);

    L.edge = ION;
    L.veinCol = ION;
    L.rayCol = ION;
    L.cover = Math.max(L.cover, set.reach + 3);
    L.eye = here && t < D.away ? add(P, mul(f, t < D.jump + 0.4 ? -5.6 * K : 5.6 * K)) : on(D.away);
    L.rays = 0.8 * inn + 0.35 * charge + 0.9 * hit;
    L.flash = 0.42 * inn + 0.40 * hit;
    L.flashCol = mix3(ION, WHITE, 0.5);
    const blow = t > D.away ? t - D.away : t - D.jump;
    L.ripple = blow > 0 ? 1.7 * blow : 0;
    L.rippleK = blow > 0 ? Math.exp(-blow * 4.5) : 0;
    const qk = shakeOf(t, [[D.jump, 0.020, 0.16], [D.last, 0.008, 0.1], [D.away, 0.026, 0.16]]);
    const rum = 0.0022 * charge * (t < D.away ? 1 : 0);
    s.quake = { x: qk.x + rum * Math.sin(t * 73), y: qk.y + rum * Math.cos(t * 61), k: qk.k };
    L.shake = clamp(qk.k * 12);
    L.vig = 0.7;
  };
}
