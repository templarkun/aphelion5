/**
 * The energy a tap sets free on the menu and Mission Preparation pages (redrawn 2027-01-02,
 * designer: "you missed all the particle special effects that trigger on click/tap"). Pieces:
 *   particles  soft points of light carried by a slow swirling flow, never squares or slivers;
 *   fronts     a wave that runs out as a ring (or hexagon) of overlapping light, a little uneven;
 *   runners    a tapped plate floods with light from the finger and two comets race round its edge;
 *   arcs       short-lived lightning.
 * FxLayer draws them on one canvas above the page (it never takes a tap). Every light is a picture
 * painted once per colour and then stamped, so a tap costs little. With reduced motion nothing is made.
 */

import { isStill } from "../motion.js";
import { briefStyle } from "./styles/index.js";

/** along: drawn out along its flight; across: a piece of a wave front; mote: a soft point; gas: swells as it cools. */
export type Shape = "along" | "across" | "mote" | "gas" | "ember";
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Below 0: still waiting for its moment. */
  age: number;
  life: number;
  size: number;
  rgb: string;
  shape: Shape;
  /** Speed kept per second (1 = no drag). */
  drag: number;
  /** Pull downwards (negative: rises), px/s². */
  grav: number;
  /** How strongly the swirling flow carries it, px/s². */
  swirl: number;
  /** Flies this curve instead: from, over, to. */
  way?: [number, number, number, number, number, number];
  /** A piece of a front: where the front started and how many pieces share it. */
  of?: { x: number; y: number; n: number };
}

export const particles: Particle[] = [];
const MAX = 1200;
const TAU = Math.PI * 2;
const WHITE = "255 255 255";

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export interface BurstOptions {
  count?: number;
  /** "r g b", as the accent colour is written. */
  rgb?: string;
  speed?: number;
  life?: number;
  size?: number;
  shape?: Shape;
  /** Direction (radians, 0 = right) and how wide the fan is; default all round. */
  angle?: number;
  spread?: number;
  grav?: number;
  drag?: number;
  swirl?: number;
  /** Seconds to wait first. */
  delay?: number;
  /** Start somewhere inside this box round the point instead of at the point. */
  box?: [number, number];
}

export function burst(x: number, y: number, o: BurstOptions = {}): void {
  if (isStill()) return;
  const n = o.count ?? 14;
  for (let i = 0; i < n && particles.length < MAX; i++) {
    const a = (o.angle ?? 0) + rnd(-0.5, 0.5) * (o.spread ?? TAU);
    const v = (o.speed ?? 160) * rnd(0.3, 1);
    particles.push({
      x: x + (o.box ? rnd(-0.5, 0.5) * o.box[0] : 0),
      y: y + (o.box ? rnd(-0.5, 0.5) * o.box[1] : 0),
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      age: -(o.delay ?? 0),
      life: (o.life ?? 0.7) * rnd(0.55, 1.25),
      size: (o.size ?? 2.2) * rnd(0.55, 1.35),
      rgb: o.rgb ?? briefStyle().acc,
      shape: o.shape ?? "mote",
      drag: o.drag ?? 0.06,
      grav: o.grav ?? 0,
      swirl: o.swirl ?? 260,
    });
  }
}

/** Distance from a hexagon's middle to its edge (pointy top) in direction a, 1 at the corners. */
const hexEdge = (a: number): number => {
  const k = (((a + Math.PI / 6) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3);
  return Math.cos(Math.PI / 6) / Math.cos(k - Math.PI / 6);
};

/** A wave of light running out from a point to about `reach` px, in `life` seconds. */
export function front(x: number, y: number, rgb: string, reach: number, o: { life?: number; size?: number; delay?: number; hex?: boolean } = {}): void {
  if (isStill()) return;
  const n = Math.round(clamp(reach * 0.22, 18, 56));
  const life = o.life ?? 0.55;
  const drag = 0.03;
  // With this drag a piece covers v * k px in its life.
  const k = (Math.pow(drag, life) - 1) / Math.log(drag);
  const ph = rnd(0, TAU);
  const size = o.size ?? 3;
  const send = (a: number, far: number, sz: number, shape: Shape, lf: number, swirl: number): void => {
    if (particles.length >= MAX) return;
    const wob = 1 + 0.02 * Math.sin(3 * a + ph) + 0.012 * Math.sin(7 * a - ph * 2);
    const v = (reach / k) * wob * far * (o.hex ? hexEdge(a) : 1);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: -(o.delay ?? 0), life: life * lf, size: sz, rgb: Math.random() < 0.2 ? WHITE : rgb, shape, drag, grav: 0, swirl, ...(shape === "across" ? { rgb, of: { x, y, n } } : {}) });
  };
  // The wave itself is a soft band; what the eye sees is the crowd of sparks riding in it, thickest at its crest.
  for (let i = 0; i < n; i++) send((i / n) * TAU, 1, size, "across", 1, 0);
  const grains = Math.round(clamp(reach * 0.75, 44, 260));
  for (let i = 0; i < grains; i++) send(rnd(0, TAU), 1 - 0.42 * Math.random() ** 2.4, clamp(size * 0.42, 0.9, 1.9) * rnd(0.5, 1.3), "mote", rnd(0.7, 1.35), 90);
}

/** Streams that gather: points of light flying curved ways from round (x, y) to (tx, ty). */
function gather(x: number, y: number, tx: number, ty: number, rgb: string, count: number, from: number, life: number, o: { size?: number; delay?: number; turn?: number } = {}): void {
  if (isStill()) return;
  for (let i = 0; i < count && particles.length < MAX; i++) {
    const a = rnd(0, TAU);
    const r = from * rnd(0.55, 1);
    const sx = x + Math.cos(a) * r;
    const sy = y + Math.sin(a) * r;
    const b = (o.turn ?? 0.7) * rnd(0.6, 1.1);
    const mx = (sx + tx) / 2 - (ty - sy) * b;
    const my = (sy + ty) / 2 + (tx - sx) * b;
    particles.push({ x: sx, y: sy, vx: 0, vy: 0, age: -(o.delay ?? 0) - rnd(0, life * 0.35), life: life * rnd(0.75, 1), size: (o.size ?? 2.2) * rnd(0.6, 1.3), rgb: Math.random() < 0.25 ? WHITE : rgb, shape: "along", drag: 1, grav: 0, swirl: 0, way: [sx, sy, mx, my, tx, ty] });
  }
}

/* ---------- The edge of a plate ---------- */

export interface Edge {
  pts: [number, number][];
  /** Length up to each corner; the last one is the whole way round. */
  at: number[];
}
/** The outline of a box whose upper left and lower right corners are cut off by `cut` px. */
export function edgeOf(r: { left: number; top: number; right: number; bottom: number }, cut = 0): Edge {
  const c = Math.min(cut, (r.right - r.left) / 2, (r.bottom - r.top) / 2);
  const pts: [number, number][] = c > 0
    ? [[r.left + c, r.top], [r.right, r.top], [r.right, r.bottom - c], [r.right - c, r.bottom], [r.left, r.bottom], [r.left, r.top + c]]
    : [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]];
  const at = [0];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    at.push(at[i]! + Math.hypot(q[0] - p[0], q[1] - p[1]));
  });
  return { pts, at };
}
const round = (e: Edge) => e.at[e.at.length - 1]!;
/** The place s px along the edge (any number: it goes round), and the direction out of the box. */
export function edgeAt(e: Edge, s: number): [number, number, number] {
  const len = round(e) || 1;
  const v = ((s % len) + len) % len;
  let i = 0;
  while (i < e.pts.length - 1 && e.at[i + 1]! <= v) i++;
  const p = e.pts[i]!;
  const q = e.pts[(i + 1) % e.pts.length]!;
  const k = (v - e.at[i]!) / (e.at[i + 1]! - e.at[i]! || 1);
  return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.PI / 2];
}
/** How far along the edge the point nearest (x, y) lies. */
export function edgeNear(e: Edge, x: number, y: number): number {
  let best = 0;
  let d = Infinity;
  const len = round(e);
  for (let i = 0; i < 96; i++) {
    const s = (i / 96) * len;
    const [ex, ey] = edgeAt(e, s);
    const dd = (ex - x) ** 2 + (ey - y) ** 2;
    if (dd < d) [d, best] = [dd, s];
  }
  return best;
}

/* ---------- Runners: a plate takes the charge ---------- */

interface Runner {
  el: Element;
  edge: Edge;
  rgb: string;
  /** Where the finger was, from the box's upper left corner. */
  px: number;
  py: number;
  s0: number;
  age: number;
  run: number;
  life: number;
  /** All the way round (a choice), or only a little way (any button). */
  full: boolean;
  met: boolean;
  owed: number;
  box: { left: number; top: number; right: number; bottom: number };
}
const runners: Runner[] = [];

interface Arc {
  a: [number, number];
  b: [number, number];
  rgb: string;
  age: number;
  life: number;
  size: number;
  seed: number;
}
const arcs: Arc[] = [];
function arc(a: [number, number], b: [number, number], rgb: string, size: number, delay = 0, life = 0.28): void {
  if (!isStill() && arcs.length < 24) arcs.push({ a, b, rgb, size, life, age: -delay, seed: rnd(0, 1000) });
}

const cutOf = (el: Element): number => (el.matches(".bf-btn") ? 11 : 0);

function dropRuns(el: Element): void {
  for (let i = runners.length - 1; i >= 0; i--) if (runners[i]!.el === el) runners.splice(i, 1);
}

function charge(el: Element, rgb: string, full: boolean): void {
  if (isStill() || runners.length >= 8) return;
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return;
  // A choice made right after a press replaces that press's small run.
  if (full) dropRuns(el);
  const edge = edgeOf(r, cutOf(el));
  const at = pressed(el);
  const run = full ? clamp(0.3 + round(edge) / 5200, 0.34, 0.62) : 0.3;
  runners.push({ el, edge, rgb, px: at[0] - r.left, py: at[1] - r.top, s0: edgeNear(edge, at[0], at[1]), age: 0, run, life: run + (full ? 0.38 : 0.16), full, met: false, owed: 0, box: r });
}

/* ---------- What the pages ask for ---------- */

/** The last press: effects that follow it start under the finger. */
const last = { x: 0, y: 0, at: -1e9 };
function pressed(el?: Element | null): [number, number] {
  const r = el?.getBoundingClientRect();
  if (performance.now() - last.at < 900 && (!r || (last.x >= r.left - 6 && last.x <= r.right + 6 && last.y >= r.top - 6 && last.y <= r.bottom + 6))) return [last.x, last.y];
  return r ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2];
}

/** A press on any button: a point of contact under the finger, and the plate takes a little of it. */
export function press(x: number, y: number, el: Element): void {
  Object.assign(last, { x, y, at: performance.now() });
  if (isStill()) return;
  // The colour of the screen it is on (a Threat Level has its own).
  const own = getComputedStyle(el).getPropertyValue("--acc").trim();
  const rgb = /^\d+ \d+ \d+$/.test(own) ? own : briefStyle().acc;
  const r = el.getBoundingClientRect();
  const reach = clamp(Math.min(r.width, r.height) * 0.9, 30, 58);
  burst(x, y, { count: 1, speed: 0, rgb, size: reach * 0.34, life: 0.2, swirl: 0 });
  front(x, y, rgb, reach, { life: 0.42, size: 2.2 });
  burst(x, y, { count: 12, rgb, speed: 210, life: 0.55, size: 1.9, shape: "along", drag: 0.012, swirl: 700 });
  burst(x, y, { count: 5, rgb: WHITE, speed: 90, life: 0.7, size: 1.4, swirl: 420 });
  charge(el, rgb, false);
}

/** A card is chosen: light floods it from the finger, two comets race round its edge and lock where they meet. */
export function choose(el: Element | null | undefined, rgb = briefStyle().acc): void {
  if (el) charge(el, rgb, true);
}

/** A unit is opened: a hexagon of light runs out of its tile. */
export function openTile(el: Element | null | undefined, rgb = briefStyle().acc): void {
  if (!el || isStill()) return;
  // Its card opens over the button, so the press's run round the button would hang in the air.
  dropRuns(el);
  const tile = el.querySelector("svg") ?? el;
  const r = tile.getBoundingClientRect();
  const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
  const R = clamp(Math.max(r.width, r.height) * 0.5, 18, 90);
  front(x, y, rgb, R * 1.9, { hex: true, life: 0.5, size: 2.6 });
  front(x, y, WHITE, R * 1.3, { hex: true, life: 0.34, size: 1.8, delay: 0.05 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    burst(x + Math.cos(a) * R, y + Math.sin(a) * R, { count: 4, rgb, angle: a, spread: 0.5, speed: 190, shape: "along", life: 0.5, size: 2, drag: 0.02, swirl: 500 });
  }
}

/** A mission opened on the planet: light falls on the spot and spreads over the ground. */
export function beaconHit(x: number, y: number, rgb = briefStyle().acc): void {
  burst(x, y, { count: 1, speed: 0, rgb, size: 26, life: 0.36, swirl: 0 });
  gather(x, y, x, y, rgb, 44, 84, 0.34, { turn: 0.9, size: 2.8 });
  front(x, y, rgb, 86, { life: 0.6, delay: 0.26, size: 4 });
  front(x, y, WHITE, 46, { life: 0.42, delay: 0.24, size: 3 });
  burst(x, y, { count: 28, rgb, speed: 210, life: 0.8, size: 2.5, delay: 0.26, swirl: 620 });
}

/** A chip goes into its socket: energy spirals in, the socket takes it, the charge runs round its edge. */
export function plugIn(el: Element, rgb: string): void {
  const r = el.getBoundingClientRect();
  const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
  gather(x, y, x, y, rgb, 54, Math.max(r.width, r.height) * 0.75, 0.36, { turn: 0.85, size: 2.4 });
  burst(x, y, { count: 1, speed: 0, rgb, size: 46, life: 0.34, delay: 0.3, swirl: 0 });
  front(x, y, rgb, Math.max(r.width, r.height) * 0.85, { delay: 0.32, life: 0.6 });
  burst(x, y, { count: 30, rgb, speed: 330, life: 0.8, size: 2.2, delay: 0.32, shape: "along", drag: 0.02, swirl: 760 });
  charge(el, rgb, true);
}
/** The chip comes out again: what was in it drains away downwards. */
export function plugOut(el: Element, rgb: string): void {
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.bottom - r.height * 0.3, { count: 26, rgb, speed: 60, angle: Math.PI / 2, spread: 2, life: 0.9, size: 2, grav: 130, swirl: 320, box: [r.width * 0.7, r.height * 0.4] });
}

/** A step confirmed, just before the doors close: a wave leaves the button, its energy streams to the middle where the lock forms. */
export function confirmWave(rgb: string): void {
  const [x, y] = pressed();
  const [w, h] = [innerWidth, innerHeight];
  front(x, y, rgb, Math.hypot(w, h) * 0.9, { life: 0.75, size: 6 });
  front(x, y, WHITE, Math.hypot(w, h) * 0.5, { life: 0.55, size: 3.4, delay: 0.05 });
  gather(x, y, w / 2, h / 2, rgb, 90, 70, 0.42, { size: 3, turn: 0.28 });
  gather(w / 2, h / 2, w / 2, h / 2, rgb, 70, Math.min(w, h) * 0.5, 0.45, { size: 2.6, turn: 0.75 });
  burst(x, y, { count: 26, rgb, speed: 420, life: 0.7, size: 2.6, shape: "along", drag: 0.02, swirl: 800 });
}

/** Launch: the drives light under the button and a column of plasma climbs away. */
export function launchBlast(el: Element): void {
  const r = el.getBoundingClientRect();
  const [x, y] = [r.left + r.width / 2, r.top];
  const acc = briefStyle().acc;
  const w = r.width * 0.5;
  charge(el, WHITE, true);
  front(x, y, acc, 320, { life: 0.7, size: 4 });
  front(x, y, "253 230 138", 180, { life: 0.5, size: 3, delay: 0.08 });
  for (let i = 0; i < 5; i++) {
    const d = i * 0.07;
    burst(x, y, { count: 24, rgb: acc, angle: -Math.PI / 2, spread: 0.26, speed: 1700, life: 0.8, size: 3.4, shape: "along", drag: 0.16, swirl: 260, delay: d, box: [w, 6] });
    burst(x, y, { count: 7, rgb: i % 2 ? "253 230 138" : WHITE, angle: -Math.PI / 2, spread: 0.2, speed: 760, life: 0.6, size: 5, shape: "gas", drag: 0.05, swirl: 120, delay: d, box: [w * 0.5, 4] });
    burst(x, y - 46 - i * 54, { count: 1, rgb: acc, speed: 0, size: 24 - i * 2.6, life: 0.3, swirl: 0, delay: 0.1 + d });
  }
  burst(x, r.bottom, { count: 40, rgb: "253 186 116", angle: Math.PI / 2, spread: 2.9, speed: 380, life: 0.9, size: 2.2, shape: "ember", drag: 0.03, swirl: 640, box: [r.width, 4] });
}

/** A Threat column added: the column takes the charge; from Level 2 embers, from Level 3 lightning, at Level 4 a storm over the page. */
export function menace(el: Element, level: number, rgb: string): void {
  if (isStill()) return;
  const r = el.getBoundingClientRect();
  const [x, y] = pressed(el);
  const [w, h] = [innerWidth, innerHeight];
  choose(el, rgb);
  front(x, y, rgb, 110 + level * 110, { life: 0.5 + level * 0.06, size: 2.6 + level * 0.9 });
  burst(x, y, { count: 12 + level * 14, rgb, speed: 220 + level * 130, life: 0.6 + level * 0.1, size: 2 + level * 0.35, shape: "along", drag: 0.02, swirl: 700 + level * 200 });
  if (level >= 2) burst(r.left + r.width / 2, r.bottom, { count: level * 14, rgb, speed: 110, angle: -Math.PI / 2, spread: 1.4, life: 1.3, size: 2.4, shape: "ember", grav: -130, drag: 0.4, swirl: 420, box: [r.width, 8] });
  if (level >= 3) {
    front(x, y, WHITE, 420, { life: 0.5, size: 3, delay: 0.08 });
    const e = edgeOf(r);
    for (let i = 0; i < (level === 4 ? 9 : 5); i++) {
      const [ex, ey, a] = edgeAt(e, rnd(0, round(e)));
      const d = rnd(70, level === 4 ? 260 : 150);
      const b = a + rnd(-0.5, 0.5);
      arc([ex, ey], [ex + Math.cos(b) * d, ey + Math.sin(b) * d], rgb, level === 4 ? 2.4 : 1.7, i * 0.05);
    }
    burst(w / 2, h, { count: level === 4 ? 110 : 44, rgb, speed: 240, angle: -Math.PI / 2, spread: 1, life: 1.9, size: 2.8, shape: "ember", grav: -170, drag: 0.5, swirl: 520, box: [w, 12] });
  }
  if (level >= 4) {
    front(x, y, rgb, Math.hypot(w, h) * 0.8, { life: 0.9, size: 7, delay: 0.16 });
    burst(x, y, { count: 60, rgb: "255 236 226", speed: 900, life: 0.6, size: 2.8, shape: "along", drag: 0.03, swirl: 900, delay: 0.12 });
  }
}
/** A Threat column taken back: its embers go out and sink. */
export function menaceGone(el: Element): void {
  const r = el.getBoundingClientRect();
  burst(r.left + r.width / 2, r.bottom - 24, { count: 24, rgb: "176 200 222", speed: 50, angle: Math.PI / 2, spread: 2.4, life: 0.9, size: 1.9, grav: 110, swirl: 300, box: [r.width * 0.9, 30] });
}

/* ---------- Emitters: a steady trickle round an element (the selected card), until removed ---------- */

export type EmitterLook = "grid" | "thruster" | "menace";
interface Emitter {
  el: Element;
  look: EmitterLook;
  rgb: string;
  rate: number;
  owed: number;
}
const emitters = new Map<string, Emitter>();
export function setEmitter(key: string, el: Element | null | undefined, look: EmitterLook = "grid", rgb = briefStyle().acc, rate = 14): void {
  if (!el) emitters.delete(key);
  else emitters.set(key, { el, look, rgb, rate, owed: emitters.get(key)?.owed ?? 0 });
}

/** Called once per frame by FxLayer. */
export function stepEmitters(dt: number): void {
  if (isStill()) return;
  for (const [key, e] of emitters) {
    if (!e.el.isConnected) {
      emitters.delete(key);
      continue;
    }
    const r = e.el.getBoundingClientRect();
    if (r.width === 0 || r.bottom < 0 || r.top > innerHeight) continue;
    e.owed += e.rate * dt;
    while (e.owed >= 1) {
      e.owed -= 1;
      // What a tap sets free comes first.
      if (particles.length > MAX * 0.6) continue;
      const edge = edgeOf(r);
      const [x, y, a] = edgeAt(edge, rnd(0, round(edge)));
      if (e.look === "thruster") burst(rnd(r.left + r.width * 0.2, r.right - r.width * 0.2), r.bottom - 2, { count: 1, rgb: e.rgb, speed: 46, angle: Math.PI / 2, spread: 0.7, life: 1.1, size: 2.6, shape: "gas", drag: 0.5, swirl: 60 });
      else if (e.look === "menace") burst(x, y, { count: 1, rgb: e.rgb, speed: 40, angle: -Math.PI / 2, spread: 1, life: 1.3, size: 2.2, shape: "ember", grav: -60, drag: 0.6, swirl: 160 });
      else burst(x, y, { count: 1, rgb: e.rgb, speed: 30, angle: a, spread: 0.9, life: 1.1, size: 1.6, drag: 0.4, swirl: 120 });
    }
  }
}

/* ---------- Each frame ---------- */

let clock = 0;

/** Move everything on by dt seconds and drop what is over. */
export function stepParticles(dt: number): void {
  clock += dt;
  let w = 0;
  for (const p of particles) {
    p.age += dt;
    if (p.age >= p.life) continue;
    particles[w++] = p;
    if (p.age < 0) continue;
    if (p.way) {
      const [ax, ay, mx, my, bx, by] = p.way;
      const u = (p.age / p.life) ** 1.7;
      const nx = (1 - u) ** 2 * ax + 2 * u * (1 - u) * mx + u * u * bx;
      const ny = (1 - u) ** 2 * ay + 2 * u * (1 - u) * my + u * u * by;
      if (dt > 0) [p.vx, p.vy] = [(nx - p.x) / dt, (ny - p.y) / dt];
      [p.x, p.y] = [nx, ny];
      continue;
    }
    if (p.swirl) {
      // A slow field of eddies, so sparks curl like smoke instead of flying straight.
      const f = 2.4 * (Math.sin(p.x * 0.021 + clock * 1.9) + Math.sin(p.y * 0.024 - clock * 1.6) + Math.sin((p.x + p.y) * 0.013 + clock));
      p.vx += Math.cos(f) * p.swirl * dt;
      p.vy += Math.sin(f) * p.swirl * dt;
    }
    const k = Math.pow(p.drag, dt);
    p.vx *= k;
    p.vy = p.vy * k + p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  particles.length = w;
  for (let i = arcs.length - 1; i >= 0; i--) if ((arcs[i]!.age += dt) >= arcs[i]!.life) arcs.splice(i, 1);
  for (let i = runners.length - 1; i >= 0; i--) {
    const q = runners[i]!;
    q.age += dt;
    if (q.age >= q.life) {
      runners.splice(i, 1);
      continue;
    }
    if (q.el.isConnected) {
      const r = q.el.getBoundingClientRect();
      if (r.width >= 4 && r.height >= 4) [q.box, q.edge] = [r, edgeOf(r, cutOf(q.el))];
    }
    if (q.age < 0) continue;
    const d = reachOf(q);
    if (q.age < q.run) {
      // The comets shed motes as they go.
      q.owed += dt * (q.full ? 110 : 40);
      while (q.owed >= 1) {
        q.owed -= 1;
        const [x, y, a] = edgeAt(q.edge, q.s0 + (Math.random() < 0.5 ? d : -d));
        burst(x, y, { count: 1, rgb: q.rgb, angle: a, spread: 2.4, speed: 80, life: 0.55, size: 1.7, swirl: 420 });
      }
    } else if (q.full && !q.met) {
      q.met = true;
      const [x, y, a] = edgeAt(q.edge, q.s0 + round(q.edge) / 2);
      burst(x, y, { count: 1, rgb: q.rgb, speed: 0, size: 15, life: 0.28, swirl: 0 });
      burst(x, y, { count: 14, rgb: q.rgb, angle: a, spread: 2.6, speed: 260, life: 0.6, size: 2, shape: "along", drag: 0.02, swirl: 600 });
    }
  }
}
/** How far each of a runner's two comets has come. */
function reachOf(q: Runner): number {
  const u = clamp(q.age / q.run);
  const half = round(q.edge) / 2;
  return q.full ? half * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2) : Math.min(half, 90) * easeOut(u);
}

/** Anything to draw? */
export const fxAlive = (): boolean => particles.length + runners.length + arcs.length > 0;
/** Everything gone at once (a film covered the page). */
export function clearFx(): void {
  particles.length = runners.length = arcs.length = 0;
}

/** A soft light painted once per colour: hot = white in the middle. Nothing outside a browser. */
const lights = new Map<string, HTMLCanvasElement>();
function lightOf(rgb: string, hot: boolean): HTMLCanvasElement | undefined {
  const key = `${rgb}|${hot}`;
  const have = lights.get(key);
  if (have) return have;
  if (typeof document === "undefined") return undefined;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (!g) return undefined;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (hot) {
    grd.addColorStop(0, "rgb(255 255 255 / 1)");
    grd.addColorStop(0.16, "rgb(255 255 255 / 0.85)");
    grd.addColorStop(0.3, `rgb(${rgb} / 0.6)`);
    grd.addColorStop(0.55, `rgb(${rgb} / 0.16)`);
  } else {
    grd.addColorStop(0, `rgb(${rgb} / 0.75)`);
    grd.addColorStop(0.35, `rgb(${rgb} / 0.34)`);
    grd.addColorStop(0.65, `rgb(${rgb} / 0.09)`);
  }
  grd.addColorStop(1, `rgb(${rgb} / 0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  if (lights.size > 60) lights.clear();
  lights.set(key, c);
  return c;
}

/** Stamp a light: long x wide px, turned by a. */
function stamp(g: CanvasRenderingContext2D, pic: HTMLCanvasElement | undefined, x: number, y: number, long: number, wide: number, a: number, alpha: number): void {
  if (!pic || alpha <= 0.004) return;
  g.globalAlpha = Math.min(1, alpha);
  if (a === 0 || long === wide) {
    g.drawImage(pic, x - long / 2, y - wide / 2, long, wide);
    return;
  }
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.drawImage(pic, -long / 2, -wide / 2, long, wide);
  g.restore();
}

export function drawParticles(g: CanvasRenderingContext2D): void {
  g.globalCompositeOperation = "lighter";
  for (const q of runners) if (q.age >= 0) drawRunner(g, q);
  for (const p of particles) {
    if (p.age < 0) continue;
    const t = clamp(p.age / p.life);
    const fade = t < 0.08 ? t / 0.08 : (1 - (t - 0.08) / 0.92) ** 1.4;
    const v = Math.hypot(p.vx, p.vy);
    if (p.shape === "across" && p.of) {
      // Neighbouring pieces overlap, so the front reads as one wave; it thins as it widens.
      const d = Math.hypot(p.x - p.of.x, p.y - p.of.y);
      const long = Math.max(p.size * 5, ((d * TAU) / p.of.n) * 2.6);
      const a = Math.atan2(p.y - p.of.y, p.x - p.of.x) + Math.PI / 2;
      stamp(g, lightOf(p.rgb, false), p.x, p.y, long, p.size * (7 + t * 6), a, fade * 0.27);
    } else if (p.shape === "along") {
      const wide = p.size * 3.4 * (1 - t * 0.4);
      stamp(g, lightOf(p.rgb, true), p.x, p.y, wide + Math.min(46, v * 0.045), wide, Math.atan2(p.vy, p.vx), fade);
    } else if (p.shape === "gas") {
      const s = p.size * (3 + t * 9);
      stamp(g, lightOf(p.rgb, t < 0.3), p.x, p.y, s, s, 0, fade * (t < 0.3 ? 0.9 : 0.6));
    } else if (p.shape === "ember") {
      const s = p.size * 3.6 * (1 - t * 0.5);
      stamp(g, lightOf(p.rgb, true), p.x, p.y, s + Math.min(14, v * 0.03), s, Math.atan2(p.vy, p.vx), fade * (0.7 + 0.3 * Math.sin(p.age * 31 + p.size * 40)));
    } else {
      const s = p.size * 4.4;
      stamp(g, lightOf(p.rgb, true), p.x, p.y, s, s, 0, fade);
    }
  }
  for (const a of arcs) if (a.age >= 0) drawArc(g, a);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
}

function drawRunner(g: CanvasRenderingContext2D, q: Runner): void {
  const { pts } = q.edge;
  const after = clamp((q.age - q.run) / (q.life - q.run));
  const d = reachOf(q);
  const wash = lightOf(q.rgb, false);
  // The flood: light spreading through the plate from the finger.
  const u = clamp(q.age / (q.life * 0.85));
  const big = Math.hypot(q.box.right - q.box.left, q.box.bottom - q.box.top);
  const size = (q.full ? Math.min(big, 900) * 2.4 : 200) * (0.15 + 0.85 * easeOut(u));
  g.save();
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.closePath();
  g.clip();
  stamp(g, wash, q.box.left + q.px, q.box.top + q.py, size, size, 0, (1 - u) ** 1.3 * (q.full ? 0.55 : 0.42));
  g.restore();
  // The edge behind the comets stays lit for a moment, brightest at their heads.
  const pale = 1 - after;
  const hot = lightOf(q.rgb, true);
  const gap = q.full ? 9 : 7;
  const n = Math.min(60, Math.ceil(d / gap));
  const step = d / (n || 1);
  for (const way of [1, -1]) {
    for (let i = 0; i <= n; i++) {
      const back = i * step;
      const [x, y, a] = edgeAt(q.edge, q.s0 + way * (d - back));
      const tail = Math.exp(-back / (q.full ? 90 : 34));
      const lit = (q.full ? 0.2 : 0.06) + 0.8 * tail * (1 - after);
      stamp(g, wash, x, y, step * 2 + 12, 9 + 9 * tail, a + Math.PI / 2, lit * pale * 0.7);
      stamp(g, hot, x, y, step * 3.2 + 6, 2.4 + 3 * tail, a + Math.PI / 2, lit * pale * 0.7);
    }
    if (q.age < q.run) {
      const [x, y] = edgeAt(q.edge, q.s0 + way * d);
      const s = q.full ? 26 : 15 * (1 - q.age / q.run);
      stamp(g, hot, x, y, s, s, 0, 0.95);
    }
  }
}

/** Lightning: a crooked way that jumps to another one a few times while it lasts, a soft glow round a thin hot core. */
function drawArc(g: CanvasRenderingContext2D, q: Arc): void {
  const t = q.age / q.life;
  const jump = Math.floor(q.age / 0.05);
  const [dx, dy] = [q.b[0] - q.a[0], q.b[1] - q.a[1]];
  const len = Math.hypot(dx, dy) || 1;
  const n = Math.max(6, Math.round(len / 9));
  const glow = lightOf(q.rgb, false);
  const hot = lightOf(q.rgb, true);
  const grown = Math.min(1, t * 5);
  let [px, py] = q.a;
  for (let i = 1; i <= n * grown; i++) {
    const u = i / n;
    const r = Math.sin((i * 12.9898 + jump * 78.233 + q.seed) * 43.7);
    const off = (r * 0.7 + Math.sin(u * 7 + q.seed + jump)) * len * 0.07 * Math.sin(Math.PI * Math.min(1, u * 1.15));
    const x = q.a[0] + dx * u - (dy / len) * off;
    const y = q.a[1] + dy * u + (dx / len) * off;
    const l = Math.hypot(x - px, y - py);
    const a = Math.atan2(y - py, x - px);
    const k = (1 - t) * (1 - u * 0.6);
    stamp(g, glow, (x + px) / 2, (y + py) / 2, l + 16, q.size * 10, a, k * 0.5);
    stamp(g, hot, (x + px) / 2, (y + py) / 2, l * 1.7 + 3, q.size * 2.6, a, k);
    [px, py] = [x, y];
  }
}
