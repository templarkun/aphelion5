/**
 * What every high-detail kill shares: the board built from the Field, the Omega standing on its tile,
 * the camera that leaves the Field's own view, flies through the film and comes back to exactly that
 * view; fragments that fall with weight (worked out once, so slow motion costs nothing), sparks, shock
 * waves through the tiles. Every picture is worked out from the time alone.
 */

import { add, clamp, cross, dot, ease, easeOut, len, lerp, mix3, mul, rng, seg, smooth, sub, TAU, unit, type V3 } from "../../briefing/styles/intro2/math3.js";
import { NO_BODY, omegaBody, tileBlock, type Body, type OmegaKind, type Slice } from "./omega.js";
import { Build } from "./solid.js";
import { cameraAt, type KillStage, type Look, type Q4 } from "./stage.js";

export { add, clamp, cross, dot, ease, easeOut, len, lerp, mix3, mul, rng, seg, smooth, sub, TAU, unit, type V3 };

/** The Omega's own light, and other lights the films use. */
export const VIOLET: V3 = [0.46, 0.13, 1.0];
export const MAGENTA: V3 = [1.0, 0.16, 0.62];
export const WHITE: V3 = [1, 0.95, 0.9];
export const CYAN: V3 = [0.12, 0.62, 1.0];
export const FIRE: V3 = [1.0, 0.36, 0.08];
export const ICE: V3 = [0.36, 0.8, 1.0];
export const CRIMSON: V3 = [1.0, 0.07, 0.16];
export const GOLD: V3 = [1.0, 0.68, 0.26];
export const RED: V3 = [1.0, 0.1, 0.08];

/** Cold smoke. */
export const DARK: V3 = [0.028, 0.026, 0.038];
/** Fragments that stay lying about are gone before the camera is home. */
export const leave = (t: number, back: number): number => smooth(back - 0.15, back + 0.4, t);

/** A moment of the camera: where it looks, round, up (degrees), how far away, tilted. */
export interface CamKey {
  t: number;
  look: V3;
  az: number;
  el: number;
  far: number;
  roll?: number;
  /** Shorter (under 1) or longer (over 1) lens. */
  lens?: number;
}

export interface FilmTimes {
  total: number;
  /** The unit breaks (its tile is then as it is after the kill). */
  strike: number;
  label: number;
  /** "5 / 6" becomes "6 / 6". */
  count: number;
  /** The camera goes home. */
  back: readonly [number, number];
}

export interface Film {
  id: string;
  title: string;
  /** The Omega unit on the tile; none: a Salvage milestone (the board alone). */
  omega?: OmegaKind;
  times: FilmTimes;
  /** Its moments; a Salvage milestone may work them out from where the other Cleared sectors lie. */
  cam: CamKey[] | ((set: FilmSet) => CamKey[]);
  /** Flat cuts right through the body. */
  slices?: readonly Slice[];
  /** Sound moments: called with `crossed(at)`. */
  sounds: (crossed: (at: number) => boolean) => void;
  /** Builds what the film needs (`set.b` takes more solids) and says how a picture is drawn. */
  make: (set: FilmSet) => (s: Shot) => void;
}

export const Q0: Q4 = [0, 0, 0, 1];
export const spin = (axis: V3, a: number): Q4 => {
  const s = Math.sin(a / 2);
  const u = unit(axis);
  return [u[0] * s, u[1] * s, u[2] * s, Math.cos(a / 2)];
};
export const mulQ = (a: Q4, b: Q4): Q4 => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const rot = (q: Q4, v: V3): V3 => {
  const u: V3 = [q[0], q[1], q[2]];
  const c = add(cross(u, v), mul(v, q[3]));
  return add(v, mul(cross(u, c), 2));
};
/** A turn that takes the upward direction to `d`. */
export const upTo = (d: V3): Q4 => {
  const u = unit(d);
  const ax = cross([0, 1, 0], u);
  const l = len(ax);
  return l < 1e-5 ? (u[1] > 0 ? Q0 : [1, 0, 0, 0]) : spin(ax, Math.atan2(l, u[1]));
};
export const at = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
/** Rises over `a`, falls over `b` seconds after `t0`: a blow of light. */
export const pulse = (t: number, t0: number, a: number, b: number): number => (t < t0 ? 0 : t < t0 + a ? (t - t0) / a : Math.exp(-(t - t0 - a) / b));

/** The film's clock run slow and fast: [time, speed] marks, straight in between; returns the time run through. */
export function clock(marks: readonly (readonly [number, number])[]): (t: number) => number {
  return (t) => {
    let sum = 0;
    for (let i = 0; i < marks.length; i++) {
      const [a, va] = marks[i]!;
      const [b, vb] = marks[i + 1] ?? [1e9, va];
      if (t <= a) break;
      const x = Math.min(t, b) - a;
      const v = va + ((vb - va) * x) / (b - a);
      sum += ((va + v) / 2) * x;
    }
    return sum;
  };
}

export interface Tile {
  id: number;
  key: string;
  x: number;
  z: number;
  /** How far from the unit's own tile. */
  d: number;
}

/** A path worked out once: where each piece is and how it is turned, 60 times a second. */
export interface Bake {
  ids: number[];
  frames: number;
  data: Float32Array;
}

const RATE = 60;

export interface Throw {
  /** Speed and turning at the start, from the piece's middle (in the body as it stands) and its number. */
  v: (c: V3, i: number, R: () => number) => V3;
  w?: (c: V3, i: number, R: () => number) => V3;
  g?: number;
  /** Air: how fast it slows (a second). */
  drag?: number;
  seconds?: number;
  /** Extra push at a time after the start. */
  pull?: (p: V3, v: V3, t: number, i: number) => V3;
  /** Falls through the board. */
  ghost?: boolean;
  bounce?: number;
}

export class FilmSet {
  b = new Build();
  tiles: Tile[] = [];
  /** Salvage, the third Cleared sector: the other Cleared sectors. */
  others: Tile[] = [];
  body!: Body;
  R = rng(20261225);
  private hexes: { x: number; z: number }[] = [];
  constructor(omega: OmegaKind | undefined, centres: readonly { key: string; x: number; z: number }[], cuts = 1, slices: readonly Slice[] = []) {
    centres.forEach((c, i) => {
      this.tiles.push({ id: tileBlock(this.b, c.x, c.z, i), key: c.key, x: c.x, z: c.z, d: Math.hypot(c.x, c.z) });
      this.hexes.push(c);
    });
    this.body = omega ? omegaBody(this.b, omega, cuts, slices) : NO_BODY();
  }
  get own(): Tile {
    return this.tiles.reduce((a, b) => (b.d < a.d ? b : a));
  }
  /** The board is under this place (tiles with narrow gaps between them). */
  floor(x: number, z: number): boolean {
    return this.hexes.some((h) => {
      const dx = Math.abs(x - h.x);
      const dz = Math.abs(z - h.z);
      return dx < 0.78 && dx * 0.5 + dz * 0.866 < 0.78;
    });
  }
  /** Throws pieces: gravity, air, landing on tiles and bouncing, falling between them into the dark. */
  bake(ids: number[], T: Throw, stand: (id: number) => { p: V3; q: Q4 } = (id) => ({ p: this.b.pieces[id]!.c, q: Q0 })): Bake {
    const frames = Math.round((T.seconds ?? 3) * RATE);
    const data = new Float32Array(ids.length * frames * 7);
    const R = rng(777);
    const dt = 1 / RATE;
    ids.forEach((id, n) => {
      const s = stand(id);
      let p = s.p;
      let q = s.q;
      let v = T.v(p, n, R);
      let w = T.w ? T.w(p, n, R) : ([(R() - 0.5) * 9, (R() - 0.5) * 9, (R() - 0.5) * 9] as V3);
      const r = Math.min(0.12, this.b.pieces[id]!.r * 0.45);
      for (let f = 0; f < frames; f++) {
        const o = (n * frames + f) * 7;
        data.set([p[0], p[1], p[2], q[0], q[1], q[2], q[3]], o);
        v = [v[0], v[1] - (T.g ?? 5) * dt, v[2]];
        if (T.pull) v = add(v, mul(T.pull(p, v, f * dt, n), dt));
        v = mul(v, Math.exp(-(T.drag ?? 0.4) * dt));
        const to = add(p, mul(v, dt));
        if (!T.ghost && to[1] < r && p[1] >= r - 0.02 && this.floor(to[0], to[2])) {
          to[1] = r;
          const hit = Math.abs(v[1]);
          v = [v[0] * 0.62, hit > 0.35 ? hit * (T.bounce ?? 0.34) : 0, v[2] * 0.62];
          w = mul(w, hit > 0.35 ? 0.6 : 0.8);
        }
        p = to;
        const wl = len(w);
        if (wl > 1e-3) q = mulQ(spin(w, wl * dt), q);
      }
    });
    return { ids, frames, data };
  }
}

/** One picture of a film. */
export interface Shot {
  t: number;
  st: KillStage;
  set: FilmSet;
  look: Look;
  /** Where the camera is. */
  eye: V3;
  /** The share of particles to draw. */
  q: number;
  T: FilmTimes;
  quake: { x: number; y: number; k: number };
}

/** The body whole on its tile, risen by `up` (0..1), drifting a little; `apart`: its pieces moved from its middle. */
export function stand(s: Shot, o: { up?: number; apart?: number; heat?: number; gone?: number; frost?: number; turn?: number; shift?: V3; scale?: number; only?: (part: number) => boolean; shiver?: number } = {}): void {
  const { set, t } = s;
  const { b, body } = set;
  const up = o.up ?? 1;
  for (const id of body.ids) {
    const c = b.pieces[id]!.c;
    if (o.only && !o.only(b.pieces[id]!.part)) continue;
    const { p, q } = standing(set, id, t, o.turn ?? 0);
    let d = sub(p, c);
    if (o.apart) d = add(d, mul(sub(c, body.heart), o.apart));
    if (o.shiver) d = add(d, [Math.sin(t * 91 + id * 3.1) * o.shiver, Math.sin(t * 83 + id * 1.7) * o.shiver * 0.6, Math.sin(t * 97 + id * 2.3) * o.shiver]);
    if (o.scale !== undefined && o.scale !== 1) d = add(d, mul(sub(p, body.heart), o.scale - 1));
    d = add(d, o.shift ?? [0, 0, 0]);
    d[1] -= (1 - up) * (body.height + 0.15);
    s.st.table.set(id, c, d, q, o.scale ?? 1, o.heat ?? 0, o.gone ?? 0, o.frost ?? 0);
  }
}
/** Where a piece of the body is while it stands: its rings turn. */
export function standing(set: FilmSet, id: number, t: number, turn = 0): { p: V3; q: Q4 } {
  const { b, body } = set;
  const pc = b.pieces[id]!;
  const ring = body.parts[pc.part]?.ring;
  let q: Q4 = turn ? spin([0, 1, 0], turn) : Q0;
  let p = pc.c;
  if (ring) {
    const tilt = spin([Math.cos(t * 0.7), 0, Math.sin(t * 0.7)], ring.tilt);
    const qr = mulQ(tilt, spin([0, 1, 0], t * ring.speed));
    const y: V3 = [0, ring.y, 0];
    p = add(rot(qr, sub(p, y)), y);
    q = mulQ(q, qr);
  }
  if (turn) p = rot(spin([0, 1, 0], turn), p);
  return { p, q };
}

/** Thrown pieces at `time` seconds after they broke. */
export function fly(s: Shot, k: Bake, time: number, o: { heat?: (n: number) => number; gone?: (n: number) => number; frost?: number; scale?: (n: number) => number } = {}): void {
  const f = clamp(time * RATE, 0, k.frames - 1.001);
  const i = Math.floor(f);
  const u = f - i;
  const D = k.data;
  k.ids.forEach((id, n) => {
    const a = (n * k.frames + i) * 7;
    const c = s.set.b.pieces[id]!.c;
    const p = [0, 1, 2].map((j) => lerp(D[a + j]!, D[a + 7 + j]!, u) - c[j]!) as V3;
    let q = [3, 4, 5, 6].map((j) => lerp(D[a + j]!, D[a + 7 + j]!, u));
    const l = Math.hypot(...q) || 1;
    q = q.map((x) => x / l);
    s.st.table.set(id, c, p, q as unknown as Q4, o.scale?.(n) ?? 1, o.heat?.(n) ?? 0, o.gone?.(n) ?? 0, o.frost ?? 0);
  });
}
/** Where thrown piece `n` is. */
export function flownTo(k: Bake, n: number, time: number): V3 {
  const f = Math.floor(clamp(time * RATE, 0, k.frames - 1));
  const a = (n * k.frames + f) * 7;
  return [k.data[a]!, k.data[a + 1]!, k.data[a + 2]!];
}
export function hide(s: Shot, ids: readonly number[]): void {
  for (const id of ids) s.st.table.set(id, s.set.b.pieces[id]!.c, [0, -99, 0], Q0, 0);
}

export interface Wave {
  at: number;
  /** World lengths a second. */
  speed: number;
  amp: number;
  from?: V3;
}
/** The board's tiles: jolted by waves that run outwards; `more` moves a tile further. */
export function board(s: Shot, waves: readonly Wave[], more?: (tile: Tile) => { d?: V3; q?: Q4; heat?: number; s?: number; frost?: number; edge?: number; gold?: number } | undefined): void {
  for (const tl of s.set.tiles) {
    let y = 0;
    let tip = 0;
    let dir: V3 = tl.d > 0.1 ? [tl.x / tl.d, 0, tl.z / tl.d] : [0, 0, 0];
    for (const w of waves) {
      const dx = tl.x - (w.from?.[0] ?? 0);
      const dz = tl.z - (w.from?.[2] ?? 0);
      const d = Math.hypot(dx, dz);
      const u = s.t - w.at - d / w.speed;
      if (u <= 0) continue;
      const k = (w.amp / (1 + d * 0.28)) * Math.exp(-u * 3.6);
      y += k * Math.sin(u * 13) * (d < 0.1 ? -1 : 1);
      tip += k * 0.9 * Math.sin(u * 11 + 0.5);
      if (d > 0.1) dir = [dx / d, 0, dz / d];
    }
    const m = more?.(tl);
    const r = s.look.real;
    const q0 = tip ? spin([dir[2], 0, -dir[0]], tip * r) : Q0;
    const d: V3 = add([0, y * r, 0], mul(m?.d ?? [0, 0, 0], 1));
    s.st.table.set(tl.id, [tl.x, 0, tl.z], d, m?.q ? mulQ(m.q, q0) : q0, m?.s ?? 1, m?.heat ?? 0, m?.edge ? 8 + Math.min(3.9, m.edge) + 4 * Math.round(clamp(m.gold ?? 0) * 15) : 0, m?.frost ?? 0, tl.id, lerp(0.02, 1, smooth(0, 0.6, r)));
  }
}

/** Sparks with weight: thrown at the start, falling, bouncing once, drawn as streaks along their way. */
export function sparks(s: Shot, o: { n: number; seed: number; time: number; from: V3; v: (R: () => number, i: number) => V3; col: V3; cool?: V3; life?: number; g?: number; drag?: number; size?: number; k?: number; trail?: number; spread?: number }): void {
  if (o.time <= 0) return;
  const R = rng(o.seed);
  const N = Math.round(o.n * s.q);
  const drag = o.drag ?? 0.9;
  const g = o.g ?? 5;
  for (let i = 0; i < N; i++) {
    const v = o.v(R, i);
    const from = o.spread ? add(o.from, [(R() - 0.5) * o.spread, (R() - 0.5) * o.spread, (R() - 0.5) * o.spread]) : o.from;
    const life = (o.life ?? 1.4) * (0.35 + 0.9 * R());
    const sz = (o.size ?? 0.012) * (0.5 + R());
    const u = o.time / life;
    if (u >= 1) continue;
    const place = (t: number): V3 => {
      const e = (1 - Math.exp(-drag * t)) / drag;
      let y = from[1] + v[1] * e - (g / drag) * (t - e);
      const x = from[0] + v[0] * e;
      const z = from[2] + v[2] * e;
      if (y < 0.015 && s.set.floor(x, z)) y = 0.015 + Math.abs(y) * 0.3 * Math.exp(-Math.abs(y) * 2);
      return [x, y, z];
    };
    const a = place(o.time);
    const b = place(Math.max(0, o.time - (o.trail ?? 0.045)));
    const k = (o.k ?? 1) * (1 - u) * (1 - u) * 6;
    const col = o.cool ? mix3(o.col, o.cool, Math.min(1, u * 1.4)) : o.col;
    s.st.ribbons.strip([b, a], () => sz, (h) => mul(col, k * (0.15 + 0.85 * h)), 0);
    if (i % 3 === 0) s.st.dots.add(a, sz * 3.4, col, k * 0.5, 1);
  }
}

/** Fine dust and embers hanging in the air, always a little on the move. */
export function air(s: Shot, n: number, col: V3, k: number, rise = 0.12, box = 4, seed = 5): void {
  const R = rng(seed);
  const N = Math.round(n * s.q);
  for (let i = 0; i < N; i++) {
    const [x, z, y0, sp, sz] = [(R() - 0.5) * 2 * box, (R() - 0.5) * 2 * box, R(), 0.5 + R(), 0.004 + 0.009 * R() * R()];
    const h = (((y0 * 3 + s.t * rise * sp) % 3) + 3) % 3;
    s.st.dots.add([x + 0.15 * Math.sin(s.t * 0.7 * sp + i), h, z + 0.15 * Math.cos(s.t * 0.6 * sp + i * 2)], sz, col, k * Math.min(1, h * 3) * Math.min(1, (3 - h) * 2) * (0.6 + 0.4 * Math.sin(s.t * 3 * sp + i)), 1);
  }
}

/** A jagged way between two places, new every `beat` seconds. */
export function lightning(s: Shot, a: V3, b: V3, o: { seed: number; col: V3; k?: number; wide?: number; jag?: number; beat?: number; steps?: number }): void {
  const R = rng(Math.floor(s.t / (o.beat ?? 0.05)) * 131 + o.seed * 7919 + 1);
  const N = o.steps ?? 9;
  const L = len(sub(b, a));
  const pts: V3[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const j = (o.jag ?? 0.16) * L * Math.sin(Math.PI * u);
    pts.push(add(add(a, mul(sub(b, a), u)), [(R() - 0.5) * j, (R() - 0.5) * j, (R() - 0.5) * j]));
  }
  const k = (o.k ?? 1) * (0.55 + 0.6 * R());
  s.st.ribbons.strip(pts, () => (o.wide ?? 0.05) * (0.8 + 0.4 * k), () => mul(o.col, k), 3);
}

/** A ring lying flat (or facing `n`), its shine running outwards: `r` its radius, `wide` how broad (0..1 of it). */
export function ring(s: Shot, c: V3, r: number, wide: number, col: V3, k: number, seed = 0, n: V3 = [0, 1, 0]): void {
  if (k <= 0.003 || r <= 0) return;
  const x = unit(cross(n, Math.abs(n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
  const y = cross(n, x);
  const R = r * 1.3;
  s.st.panels.add(c, mul(x, R), mul(y, R), 0, 1 / 1.3, wide / 1.3, col, k, seed);
}
export function flatPanel(s: Shot, c: V3, r: number, kind: number, p1: number, p2: number, col: V3, k: number, seed = 0): void {
  s.st.panels.add(c, [r, 0, 0], [0, 0, -r], kind, p1, p2, col, k, seed);
}
/** The light in the Omega's middle, seen through its cracks. */
export function heartLight(s: Shot, k: number, col: V3 = VIOLET, p: V3 = s.set.body.heart, size = 0.3): void {
  s.st.dots.add(p, size * 1.8, col, k * 0.5, 0);
  s.st.dots.add(p, size * 0.8, mix3(col, WHITE, 0.6), k * 1.2, 0);
  s.st.dots.add(p, size * 0.6, WHITE, k * 1.2, 1);
}
/** Smoke puffs standing up from a place: `time` since it began. */
export function plume(s: Shot, o: { n: number; seed: number; time: number; from: V3; life?: number; rise?: number; size?: number; spread?: number; col?: V3; thick?: number; hot?: V3 }): void {
  if (o.time <= 0) return;
  const R = rng(o.seed);
  const N = Math.round(o.n * (0.5 + 0.5 * s.q));
  const life = o.life ?? 2;
  const list: { p: V3; r: number; c: V3; a: number; i: number; d: number }[] = [];
  for (let i = 0; i < N; i++) {
    const born = (i / N) * life * 0.9 * R();
    const a = R() * TAU;
    const w = (o.spread ?? 0.4) * (0.3 + R());
    const sp = 0.6 + 0.7 * R();
    const u = (o.time - born) / life;
    if (u <= 0 || u >= 1) continue;
    const p = add(o.from, [Math.cos(a) * w * (0.2 + u), (o.rise ?? 1) * sp * u * (1.6 - 0.6 * u), Math.sin(a) * w * (0.2 + u)]);
    list.push({ p, r: (o.size ?? 0.35) * (0.4 + 1.1 * u) * (0.7 + 0.5 * R()), c: mix3(o.hot ?? o.col ?? [0.03, 0.03, 0.04], o.col ?? [0.03, 0.03, 0.04], clamp(u * 5)), a: (o.thick ?? 0.5) * Math.min(1, u * 6) * (1 - u), i, d: len(sub(p, s.eye)) });
  }
  list.sort((x, y) => y.d - x.d);
  for (const x of list) s.st.smoke.add(x.p, x.r, x.c, 1, x.i + 1 + Math.min(0.98, x.a));
}

/** The light a film starts from. */
export function firstLook(): Look {
  return {
    real: 1,
    key: unit([-0.45, 0.72, -0.42]),
    keyCol: [1.55, 1.62, 1.95],
    env: 1,
    envTint: [1, 1, 1],
    veinCol: VIOLET,
    veins: 1,
    crack: 0,
    rim: 0.25,
    heatCol: VIOLET,
    emerge: 0,
    scorch: [0, 0, 0.8],
    scorchK: 0,
    scorchHeat: 0,
    frost: 0,
    edge: CYAN,
    edgeB: GOLD,
    cover: 5.2,
    lamps: [],
    vols: [],
    open: 1,
    vig: 0.85,
    cold: 0,
    eye: [0, 0.6, 0],
    flash: 0,
    flashCol: WHITE,
    ripple: 0,
    rippleK: 0,
    shake: 0,
    rays: 0,
    rayCol: VIOLET,
    sky: 1,
  };
}

/** Through the moments of the camera without a jerk (a curve through all of them, at rest at both ends). */
/** `T.back` undefined: it stays where the last moment leaves it. */
export function cameraPath(keys: CamKey[], home: { far: number; focal: number; cx: number; cy: number }, T: { back?: readonly [number, number] }, w: number, h: number) {
  type Row = number[];
  const wide = w / h;
  // On a tall screen (a phone) the picture is narrow: stand further back.
  const room = Math.max(1, 1.28 / Math.max(0.62, Math.min(1.28, wide)) ** 0.75);
  const row = (k: CamKey): Row => [k.look[0], k.look[1], k.look[2], k.az, k.el, Math.log(k.far * room), k.roll ?? 0, w * 0.5, h * 0.5, Math.log(k.lens ?? 1)];
  const top: Row = [0, 0, 0, 0, 90, Math.log(home.far), 0, home.cx, home.cy, 0];
  const last = keys[keys.length - 1]!;
  const full = Math.round(last.az / 360) * 360;
  const pts = [{ t: 0, v: top }, ...keys.map((k) => ({ t: k.t, v: row(k) })), ...(T.back ? [{ t: T.back[1], v: top.map((x, i) => (i === 3 ? full : x)) }] : [])];
  const slope = (i: number, j: number): number => {
    if (i === 0 || i === pts.length - 1) return 0;
    const [a, b, c] = [pts[i - 1]!, pts[i]!, pts[i + 1]!];
    const s0 = (b.v[j]! - a.v[j]!) / (b.t - a.t);
    const s1 = (c.v[j]! - b.v[j]!) / (c.t - b.t);
    return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1);
  };
  return (t: number, shake: { x: number; y: number }) => {
    let i = 0;
    while (i < pts.length - 2 && t > pts[i + 1]!.t) i++;
    const [a, b] = [pts[i]!, pts[i + 1]!];
    const H = b.t - a.t;
    const u = clamp((t - a.t) / H);
    const v = a.v.map((x, j) => {
      const [m0, m1] = [slope(i, j) * H, slope(i + 1, j) * H];
      const [u2, u3] = [u * u, u * u * u];
      return (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b.v[j]! + (u3 - u2) * m1;
    });
    return cameraAt([v[0]!, v[1]!, v[2]!], v[3]!, Math.min(90, v[4]!), Math.exp(v[5]!), v[6]! + shake.x * 6, home.focal * Math.exp(v[9]!), v[7]! + shake.x * h * 0.5, v[8]! + shake.y * h * 0.5);
  };
}
/** A shake that dies away: `k` how hard (a share of the screen's height). */
export const shakeOf = (t: number, hits: readonly (readonly [number, number, number?])[]): { x: number; y: number; k: number } => {
  let x = 0;
  let y = 0;
  let all = 0;
  for (const [at0, k, d = 0.22] of hits) {
    const u = t - at0;
    if (u < 0) continue;
    const e = k * Math.exp(-u / d);
    all += e;
    x += e * Math.sin(u * 71 + at0 * 9) * 0.7 + e * Math.sin(u * 43) * 0.5;
    y += e * Math.cos(u * 67 + at0 * 5) * 0.8;
  }
  return { x, y, k: all };
};

/** Streaks of light falling into a place from all round (`into`): `u` 0..1 through the pull, over and over. */
export function inflow(s: Shot, into: V3, o: { n: number; seed: number; r: number; col: V3; k: number; speed?: number; flat?: number }): void {
  if (o.k <= 0.01) return;
  const R = rng(o.seed);
  for (let i = 0; i < o.n * s.q; i++) {
    const d = unit([R() - 0.5, (R() - 0.35) * (o.flat ?? 1), R() - 0.5]);
    const far = o.r * (0.5 + 0.7 * R());
    const u = (s.t * (o.speed ?? 1.6) * (0.7 + 0.6 * R()) + R()) % 1;
    const at0 = (x: number): V3 => {
      const e = far * (1 - x * x);
      const p = add(into, mul(d, e));
      const w = 1.4 * x * x;
      return [into[0] + (p[0] - into[0]) * Math.cos(w) - (p[2] - into[2]) * Math.sin(w), Math.max(0.03, p[1]), into[2] + (p[0] - into[0]) * Math.sin(w) + (p[2] - into[2]) * Math.cos(w)];
    };
    s.st.ribbons.strip([at0(Math.max(0, u - 0.07)), at0(u)], () => 0.011, (h) => mul(o.col, o.k * Math.sin(Math.PI * u) * (0.2 + 0.8 * h) * 2.4), 0);
  }
}

/** A tile leaning away from the middle by `a`. */
export const lean = (tl: Tile, a: number) => spin([tl.z / (tl.d || 1), 0, -tl.x / (tl.d || 1)], a);


/** The cells of a shield: places on a dome, evenly spread. */
export function domeCells(r: number): { p: V3; n: V3; x: V3; y: V3 }[] {
  const g = (1 + Math.sqrt(5)) / 2;
  const V: V3[] = [];
  for (const a of [-1, 1]) for (const c of [-g, g]) V.push([0, a, c], [a, c, 0], [c, 0, a]);
  const P = V.map(unit);
  const out: V3[] = [];
  const F = 4;
  for (let i = 0; i < 12; i++)
    for (let j = i + 1; j < 12; j++)
      for (let k = j + 1; k < 12; k++) {
        const [a, c, d] = [P[i]!, P[j]!, P[k]!];
        if (len(sub(a, c)) > 1.2 || len(sub(a, d)) > 1.2 || len(sub(c, d)) > 1.2) continue;
        for (let u = 0; u <= F; u++)
          for (let v = 0; v <= F - u; v++) {
            const q = unit(add(add(mul(a, u), mul(c, v)), mul(d, F - u - v)));
            if (q[1] > -0.02 && !out.some((x) => len(sub(x, q)) < 0.1)) out.push(q);
          }
      }
  return out.map((n) => {
    const x = unit(Math.abs(n[1]) > 0.95 ? [1, 0, 0] : [-n[2], 0, n[0]]);
    const y = unit([n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]]);
    return { p: mul(n, r), n, x, y };
  });
}
