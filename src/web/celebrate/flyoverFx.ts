/**
 * Flyover, a mission win (designer 2026-12-05: "create one more mission win celebration (which will be
 * played after each mission at random) ... be ambitious"; times in timeline.ts FLYOVER): the Flagship
 * itself sweeps low over the Field it has just won.
 *
 * 1. (0-0.75 s) The Field dims; the Mission bar's cells light one by one; an engine glow grows beyond the
 *    board's lower left and the tiles start to tremble.
 * 2. (0.75-2.75 s) The Flagship (the intro's capital ship, a lit solid seen from above, lit by a low sun)
 *    sweeps in low over the board, through the sector the deciding unit left. Its soft shadow runs over
 *    the tiles (they darken under it); its engine wash lifts the tiles it passes and kicks dust off their
 *    edges; a long ion trail hangs behind it. It drops a salute: one flare per sector, thrown off its
 *    flanks in volleys, arcing down onto every sector, which presses down, lights its corners and keeps a
 *    small flare burning on it.
 * 3. (2.75-4.4 s) It banks and pulls up, climbing towards the camera (it grows), contrails off its wings;
 *    a vapour cone of mist round it; the boom: a band of dust and an uneven crest of light run out over
 *    the board and every tile jolts as they pass; it crosses the Mission bar, which flares and turns gold,
 *    and is gone off the top of the page; the banner.
 * 4. (4.4-5.8 s) The trail and the dust settle; the flares on the sectors burn down; everything fades.
 *
 * The ship is drawn by intro2's renderer for a camera straight above the Field; the ship's way is laid
 * once from the board (`flyPlanOf`), and every moment is worked out from the time alone (the ion trail and
 * the contrails are the ship's own past places, never stepped frame by frame). A slow machine draws fewer
 * particles (`q`), never slower. The same look for every Company. Screen only: no rule.
 */

import { easeInOut, easeOut } from "../anim.js";
import { createRenderer, type Lights } from "../briefing/styles/intro2/mesh.js";
import { buildShip } from "../briefing/styles/intro2/ship.js";
import type { V3 } from "../briefing/styles/intro2/math3.js";
import { FLYOVER as F_, span } from "./timeline.js";
import { type Geo, hexPts, puff, rgba, seq } from "./winKit.js";

const TEAL = "90 235 215";
const ICE = "200 244 255";
const WHITE = "255 255 255";
const GOLD = "255 206 120";
const EMBER = "255 160 90";
const DUST = "196 204 214";
const VAPOUR = "232 240 248";

/** The camera's height over the Field (world units) and the ship's cruise and top heights. */
const H = 100;
const CRUISE = 10;
const CLIMB = 66;
/** The ship's length in world units (intro2's ship: bow 9.5, stern -9.1). */
const SHIP_LEN = 18.6;
/** Where the low sun is (it lights the ship and throws its shadow down and to the right). */
const SUN: V3 = (() => {
  const v: V3 = [-0.45, 0.8, -0.4];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

type P2 = [number, number];

/** The whole flight, laid once from the board (page pixels). */
export interface FlyPlan {
  /** The ship's way: a curve from beyond the board's far side, through the sector the unit left, to the Mission bar. */
  s: P2;
  c: P2;
  e: P2;
  /** Arc length along the way at 64 even steps of the curve (to move at an even speed). */
  lens: number[];
  /** The camera: the Field's middle on the page, its focal length. */
  cx: number;
  cy: number;
  F: number;
  /** The ship's length on the page at its cruise height. */
  L: number;
  /** Each sector: its middle (page), when the ship passes nearest and how near, when its flare is thrown and from which flank (+1 starboard). */
  sectors: { key: string; x: number; y: number; passAt: number; near: number; launch: number; side: number; seed: number }[];
  /** When each volley of the salute is thrown (sound hooks). */
  volleys: number[];
  /** Where the boom happens (page). */
  boomAt: P2;
  /** The page's size when it was laid. */
  pw: number;
  ph: number;
}

const bez = (p: FlyPlan, u: number): P2 => {
  const v = 1 - u;
  return [v * v * p.s[0] + 2 * v * u * p.c[0] + u * u * p.e[0], v * v * p.s[1] + 2 * v * u * p.c[1] + u * u * p.e[1]];
};
const bezD = (p: FlyPlan, u: number): P2 => [2 * (1 - u) * (p.c[0] - p.s[0]) + 2 * u * (p.e[0] - p.c[0]), 2 * (1 - u) * (p.c[1] - p.s[1]) + 2 * u * (p.e[1] - p.c[1])];

/** How far along its way the ship is at time t (0 at its start, 1 at the Mission bar; on past it, faster as it climbs away). */
export function flyProgress(t: number): number {
  const k = 1 / (F_.bar - F_.enter);
  const d = (t - F_.enter) * k;
  if (t <= F_.bar) return d;
  const x = t - F_.bar;
  return 1 + x * k * (1 + 6 * x);
}

/** The ship's height over the Field at time t (world units): low through the pass, climbing towards the camera as it pulls up. */
export function flyAltitude(t: number): number {
  const u = span(t, F_.pullUp);
  return CRUISE + (CLIMB - CRUISE) * u * u;
}

/** Where on its way the ship is at distance share d: page place and heading (radians, 0 = to the right). Past either end it goes on straight. */
export function wayAt(p: FlyPlan, d: number): [number, number, number] {
  const total = p.lens[p.lens.length - 1]!;
  if (d <= 0 || d >= 1) {
    const u = d <= 0 ? 0 : 1;
    const [x, y] = bez(p, u);
    const [tx, ty] = bezD(p, u);
    const tl = Math.hypot(tx, ty) || 1;
    const over = (d <= 0 ? d : d - 1) * total;
    return [x + (tx / tl) * over, y + (ty / tl) * over, Math.atan2(ty, tx)];
  }
  const want = d * total;
  let i = 1;
  while (i < p.lens.length - 1 && p.lens[i]! < want) i++;
  const a = p.lens[i - 1]!;
  const b = p.lens[i]!;
  const u = (i - 1 + (b > a ? (want - a) / (b - a) : 0)) / (p.lens.length - 1);
  const [x, y] = bez(p, u);
  const [tx, ty] = bezD(p, u);
  return [x, y, Math.atan2(ty, tx)];
}

/** The ship at time t: page place, heading, height, and its pitch and bank (radians). */
export function shipAt(p: FlyPlan, t: number): { x: number; y: number; head: number; a: number; pitch: number; roll: number } {
  const [x, y, head] = wayAt(p, flyProgress(t));
  const [, , h0] = wayAt(p, flyProgress(t - 0.06));
  const [, , h1] = wayAt(p, flyProgress(t + 0.06));
  let turn = h1 - h0;
  if (turn > Math.PI) turn -= 2 * Math.PI;
  if (turn < -Math.PI) turn += 2 * Math.PI;
  const pull = easeInOut(span(t, [F_.pullUp[0], F_.pullUp[0] + 0.6]));
  return { x, y, head, a: flyAltitude(t), pitch: 0.5 * pull, roll: Math.max(-0.6, Math.min(0.6, (turn / 0.12) * 0.5)) + 0.35 * pull * Math.sin(Math.max(0, t - F_.pullUp[0]) * 2.2) };
}

/** The ship's turn as the renderer builds it (R = Ry Rz Rx, rows). */
function rows(yaw: number, pitch: number, roll: number): [V3, V3, V3] {
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return [
    [cy * cp, -cy * sp * cr + sy * sr, cy * sp * sr + sy * cr],
    [sp, cp * cr, -cp * sr],
    [-sy * cp, sy * sp * cr + cy * sr, -sy * sp * sr + cy * cr],
  ];
}

/** Where a point of the ship (its own frame) is on the page at time t: x, y, and the page pixels per world unit there. */
export function shipPoint(p: FlyPlan, q: V3, t: number): [number, number, number] {
  const s = shipAt(p, t);
  const [rx, ry, rz] = rows(-s.head, s.pitch, s.roll);
  const wx = (s.x - p.cx) * ((H - s.a) / p.F) + rx[0] * q[0] + rx[1] * q[1] + rx[2] * q[2];
  const wy = s.a + ry[0] * q[0] + ry[1] * q[1] + ry[2] * q[2];
  const wz = (s.y - p.cy) * ((H - s.a) / p.F) + rz[0] * q[0] + rz[1] * q[1] + rz[2] * q[2];
  const z = Math.max(1, H - wy);
  return [p.cx + (p.F * wx) / z, p.cy + (p.F * wz) / z, p.F / z];
}

/** Where the ship's shadow falls on the Field at time t (page): under it, pushed down and right by the sun, the higher the farther. */
export function shadowAt(p: FlyPlan, t: number): P2 {
  const s = shipAt(p, t);
  const k = s.a / SUN[1];
  const gx = (s.x - p.cx) * ((H - s.a) / p.F) - SUN[0] * k;
  const gz = (s.y - p.cy) * ((H - s.a) / p.F) - SUN[2] * k;
  return [p.cx + (p.F * gx) / H, p.cy + (p.F * gz) / H];
}

/**
 * Lay the flight over this board: the way from beyond the board (on the side away from the Mission bar,
 * turned a little so it comes in on a curve) through the sector the unit left to the Mission bar; the
 * ship's size from the Field's; when it passes each sector; one flare per sector, thrown so it lands as the
 * ship goes by, from the flank on that sector's side.
 */
export function flyPlanOf(geo: Geo, pw: number, ph: number): FlyPlan {
  const { fx, fy, fw, fh } = geo;
  const o: P2 = [fx + geo.ox, fy + geo.oy];
  let e: P2 = [fx + fw * 0.86, fy - Math.min(60, fh * 0.08)];
  if (geo.cells.length) {
    const xs = geo.cells.map((c) => c.left + c.width / 2);
    const ys = geo.cells.map((c) => c.top + c.height / 2);
    e = [xs.reduce((a, b) => a + b, 0) / xs.length, ys.reduce((a, b) => a + b, 0) / ys.length];
  }
  // The way in: from the far side of that sector, turned 25 degrees (a curve), far enough to start off the page.
  let ix = o[0] - e[0];
  let iy = o[1] - e[1];
  const il = Math.hypot(ix, iy);
  if (il < Math.min(fw, fh) * 0.25) [ix, iy] = [-0.8, 0.6];
  const ang = Math.atan2(iy, ix) + (25 * Math.PI) / 180;
  const D = Math.max(fw, fh) * 0.75 + Math.hypot(pw, ph) * 0.35;
  const s: P2 = [o[0] + Math.cos(ang) * D, o[1] + Math.sin(ang) * D];
  const c: P2 = [2 * o[0] - (s[0] + e[0]) / 2, 2 * o[1] - (s[1] + e[1]) / 2];
  const plan: FlyPlan = { s, c, e, lens: [0], cx: fx + fw / 2, cy: fy + fh / 2, F: 1, L: 1, sectors: [], volleys: [], boomAt: [0, 0], pw, ph };
  let prev = bez(plan, 0);
  for (let i = 1; i <= 64; i++) {
    const p = bez(plan, i / 64);
    plan.lens.push(plan.lens[i - 1]! + Math.hypot(p[0] - prev[0], p[1] - prev[1]));
    prev = p;
  }
  plan.L = Math.max(120, Math.min(fw * 0.52, fh * 0.75));
  plan.F = (plan.L * (H - CRUISE)) / SHIP_LEN;
  // When the ship passes each sector (nearest), sampled along the pass.
  const r = seq(4721);
  const list = geo.sectors.map(([key, sx, sy]) => {
    const x = fx + sx;
    const y = fy + sy;
    let passAt = F_.pass;
    let near = Infinity;
    for (let t = F_.enter; t <= F_.bar; t += 0.01) {
      const sh = shipAt(plan, t);
      const d = Math.hypot(sh.x - x, sh.y - y);
      if (d < near) [near, passAt] = [d, t];
    }
    const sh = shipAt(plan, passAt);
    const side = Math.cos(sh.head) * (y - sh.y) - Math.sin(sh.head) * (x - sh.x) >= 0 ? 1 : -1;
    return { key, x, y, passAt, near, launch: 0, side, seed: r() };
  });
  // The salute: each flare thrown so it lands as the ship passes (never before the salute starts or after it ends).
  for (const sct of list) sct.launch = Math.max(F_.salute[0], Math.min(F_.salute[1], sct.passAt - F_.flareFly * 0.6 + (sct.seed - 0.5) * 0.12));
  plan.sectors = list;
  const vol = new Set(list.map((x) => Math.round((x.launch - F_.salute[0]) / 0.2)));
  plan.volleys = [...vol].sort((a, b) => a - b).map((k) => F_.salute[0] + k * 0.2);
  const sb = shipAt(plan, F_.boom);
  plan.boomAt = [sb.x, sb.y];
  return plan;
}

/** When the boom's ring reaches page point (x, y). */
const boomSpeed = (p: FlyPlan) => Math.hypot(p.pw, p.ph) * 0.9;
export const boomReaches = (p: FlyPlan, x: number, y: number) => F_.boom + Math.hypot(x - p.boomAt[0], y - p.boomAt[1]) / boomSpeed(p);

/** How deep in the ship's shadow page point (x, y) is at time t (0..1): a soft shape the ship's size, along its heading. */
export function shadeAt(p: FlyPlan, x: number, y: number, t: number): number {
  if (t < F_.enter || t > F_.pullUp[1]) return 0;
  const s = shipAt(p, t);
  const [gx, gy] = shadowAt(p, t);
  const k = (H - s.a) / H;
  const L = p.L * ((H - CRUISE) / (H - s.a)) * k;
  const dx = x - gx;
  const dy = y - gy;
  const u = dx * Math.cos(s.head) + dy * Math.sin(s.head);
  const v = -dx * Math.sin(s.head) + dy * Math.cos(s.head);
  const fade = 1 - span(s.a, [CRUISE + 4, CLIMB - 10]);
  return Math.exp(-((u / (L * 0.46)) ** 2) - (v / (L * 0.2)) ** 2) * fade;
}

/** A tile's look (dx, dy, scale, alpha): the tremble as the ship nears, darker in its shadow, lifted by the wash, pressed by its flare, jolted by the boom. */
export function flyoverLook(p: FlyPlan, key: string, t: number, tile: number): { dx: number; dy: number; scale: number; alpha: number } | undefined {
  const sct = p.sectors.find((x) => x.key === key);
  if (!sct) return undefined;
  let dx = 0;
  let dy = 0;
  let scale = 1;
  // The tremble: a little all over as it comes in, more the nearer it is.
  const sh = shipAt(p, t);
  const prox = t > F_.approach[0] && t < F_.pullUp[1] ? Math.exp(-((Math.hypot(sh.x - sct.x, sh.y - sct.y) / (p.L * 0.9)) ** 2)) : 0;
  const rumble = tile * (0.006 * span(t, F_.approach) * (1 - span(t, F_.pullUp)) + 0.016 * prox);
  dx += rumble * Math.sin(t * 61 + sct.seed * 40);
  dy += rumble * Math.sin(t * 47 + sct.seed * 17);
  // The wash: lifted as the engines pass, settling back with a bounce.
  const str = Math.exp(-((sct.near / (p.L * 0.33)) ** 2));
  const wa = t - sct.passAt - 0.08;
  if (wa > 0 && wa < 1.2) {
    const b = Math.exp(-wa / 0.28) * Math.sin(Math.min(Math.PI, wa * 9)) + 0.25 * Math.exp(-wa / 0.4) * Math.sin(wa * 21);
    dy -= tile * 0.08 * str * b;
    scale += 0.06 * str * b;
    dx += Math.cos(sh.head) * tile * 0.03 * str * Math.exp(-wa / 0.3);
  }
  // Its flare lands: pressed down, springing back.
  const la = t - sct.launch - F_.flareFly;
  if (la > 0 && la < 0.7) {
    const b = Math.exp(-la / 0.14) * Math.cos(la * 24);
    dy += tile * 0.035 * b;
    scale -= 0.035 * b;
  }
  // The boom: a jolt outwards as its ring passes.
  const ba = t - boomReaches(p, sct.x, sct.y);
  if (ba > 0 && ba < 0.6) {
    const ux = sct.x - p.boomAt[0];
    const uy = sct.y - p.boomAt[1];
    const ul = Math.hypot(ux, uy) || 1;
    const A = tile * 0.06 * Math.exp(-ba / 0.13) * Math.sin(ba * 38);
    dx += (ux / ul) * A;
    dy += (uy / ul) * A;
    scale += 0.025 * Math.exp(-ba / 0.12);
  }
  const shade = shadeAt(p, sct.x, sct.y, t);
  if (Math.abs(dx) + Math.abs(dy) < 0.01 && Math.abs(scale - 1) < 0.001 && shade < 0.01) return undefined;
  return { dx, dy, scale, alpha: 1 - 0.6 * shade };
}

/* ---------------------------------------------------------------------------------------------- */

let model: ReturnType<typeof buildShip> | undefined;
let render: ReturnType<typeof createRenderer> | undefined;
let shipCv: HTMLCanvasElement | undefined;
let shadowCv: HTMLCanvasElement | undefined;
/** The ship's picture and its shadow's, drawn on canvases of their own (so the ship can fade out as it climbs away). */
function canvases(w: number, h: number, r: number): [HTMLCanvasElement, HTMLCanvasElement] {
  shipCv ??= document.createElement("canvas");
  shadowCv ??= document.createElement("canvas");
  const W = Math.max(1, Math.round(w * r));
  const Hh = Math.max(1, Math.round(h * r));
  if (shipCv.width !== W || shipCv.height !== Hh) {
    shipCv.width = W;
    shipCv.height = Hh;
  }
  const sw = Math.max(1, Math.round(w / 4));
  const sh = Math.max(1, Math.round(h / 4));
  if (shadowCv.width !== sw || shadowCv.height !== sh) {
    shadowCv.width = sw;
    shadowCv.height = sh;
  }
  return [shipCv, shadowCv];
}

// Fixed scatter for the particles (the same every time).
const R = seq(8807);
/** The boom's front: a thin uneven crest of light, and a broad band of dust lifted behind it. */
const BOOM = Array.from({ length: 160 }, (_, i) => ({ a: (i / 160) * Math.PI * 2 + R() * 0.05, sp: R(), size: R(), dust: i % 5 < 3, rank: R() }));
const SPRAY = Array.from({ length: 12 }, () => ({ a: R() * Math.PI * 2, sp: 0.5 + R() * 0.6, rank: R() }));
/** A flare's landing: sparks thrown out at random, each its own speed and life. */
const SPLASH = Array.from({ length: 16 }, () => ({ a: R() * Math.PI * 2, sp: 0.35 + R() * 0.75, life: 0.25 + R() * 0.35, size: 0.6 + R() * 0.8, rank: R() }));
/** A flare burning: sparks spat out again and again (each on its own cycle). */
const SPIT = Array.from({ length: 6 }, () => ({ a: R() * Math.PI * 2, sp: 0.4 + R() * 0.6, cyc: 0.38 + R() * 0.4, off: R(), rank: R() }));
/** The vapour cone: points on a cone round the ship's after half (ship frame: along, round, how far out). */
const MIST = Array.from({ length: 70 }, () => ({ x: -1 - R() * 7.5, a: R() * Math.PI * 2, out: 0.85 + R() * 0.3, size: 0.6 + R() * 0.8, rank: R() }));
const GRIT = Array.from({ length: 12 }, (_, i) => ({ at: i / 12, out: 0.6 + R() * 0.7, back: R(), rank: R() }));

/** When cell i of n lights (s). */
export function flyCellAt(i: number, n: number): number {
  const step = n > 1 ? Math.min(F_.cellStep, F_.cellsIn / (n - 1)) : 0;
  return F_.cellsAt + i * step;
}

/**
 * One frame of Flyover, drawn on MissionWin's page-wide canvas (CSS pixels; `dpr` for the ship's own
 * canvas). `all` is how much of it shows (1 until the cross-fade); `still`: the reduced-motion picture (the
 * ship over the board, every flare landed, the bar gold).
 */
export function paintFlyover(g: CanvasRenderingContext2D, geo: Geo, t: number, still: boolean, all: number, q: number, plan: FlyPlan, dpr: number): void {
  const { fx, fy, fw, fh, tile } = geo;
  const W = plan.pw;
  const Hh = plan.ph;
  const tt = still ? 2.05 : t;
  const n = geo.cells.length;
  const gold = still || t >= F_.bar;
  const barAge = still ? 9 : t - F_.bar;
  const barK = barAge >= 0 ? Math.exp(-barAge / 0.3) : 0;

  // The Mission bar's cells light for the approach; gold as the ship goes through.
  g.save();
  g.globalCompositeOperation = "lighter";
  geo.cells.forEach((c, i) => {
    const age = still ? 9 : t - flyCellAt(i, n);
    if (age < 0) return;
    const x = c.left + c.width / 2;
    const y = c.top + c.height / 2;
    const s = Math.max(c.width, c.height);
    const k = Math.exp(-age / 0.25);
    const grd = g.createRadialGradient(x, y, 0, x, y, s * (1.3 + 1.2 * (k + barK)));
    grd.addColorStop(0, rgba(WHITE, (0.3 + 0.55 * (k + barK)) * all));
    grd.addColorStop(0.35, rgba(gold ? GOLD : TEAL, 0.4 * all));
    grd.addColorStop(1, rgba(TEAL, 0));
    g.fillStyle = grd;
    g.fillRect(x - s * 3, y - s * 3, s * 6, s * 6);
    if (!still && barAge >= 0 && barAge < 0.6)
      for (const sp of SPRAY) {
        if (sp.rank > q) continue;
        const r = s * (0.5 + 2.2 * sp.sp * easeOut(barAge / 0.6));
        puff(g, sp.rank < 0.5 ? GOLD : WHITE, x + Math.cos(sp.a + i) * r, y + Math.sin(sp.a + i) * r, s * 0.09, (1 - barAge / 0.6) * all);
      }
  });
  g.restore();

  // The approach: an engine glow beyond the board's edge, growing.
  if (!still && t < F_.pass + 0.3) {
    const sh = shipAt(plan, t);
    const x = Math.max(-tile, Math.min(W + tile, sh.x));
    const y = Math.max(-tile, Math.min(Hh + tile, sh.y));
    const k = easeOut(span(t, F_.approach)) * (1 - span(t, [F_.pass, F_.pass + 0.3]));
    g.save();
    g.globalCompositeOperation = "lighter";
    puff(g, TEAL, x, y, tile * (2 + 2.5 * k), 0.3 * k * all);
    puff(g, ICE, x, y, tile * (0.6 + 0.8 * k), 0.4 * k * all);
    g.restore();
  }

  // The flares on the sectors: each lands, flashes, lights the tile's corners, keeps burning, burns down.
  const burnOut = 1 - span(tt, [F_.settle, F_.out[1]]);
  g.save();
  g.globalCompositeOperation = "lighter";
  for (const sct of plan.sectors) {
    const la = still ? 1.2 : t - sct.launch - F_.flareFly;
    if (la < 0) continue;
    const tf = still ? 0 : t;
    const flick = 0.7 + 0.18 * Math.sin(tf * (13 + sct.seed * 7) + sct.seed * 30) + 0.12 * Math.sin(tf * 31 + sct.seed * 11);
    const flash = Math.exp(-la / 0.12);
    // The flare sits a little off the sector's middle (where it fell), so the unit's numbers still show.
    const fx0 = sct.x + Math.cos(sct.seed * 40) * tile * 0.16;
    const fy0 = sct.y + tile * 0.2;
    puff(g, EMBER, fx0, fy0, tile * (0.3 + 0.6 * flash), (0.16 * flick * burnOut + 0.45 * flash) * all);
    puff(g, GOLD, fx0, fy0, tile * (0.1 + 0.28 * flash), (0.45 * flick * burnOut + 0.7 * flash) * all);
    puff(g, WHITE, fx0, fy0, tile * (0.03 + 0.08 * flash), (0.85 * flick * burnOut + flash) * all);
    const corner = Math.min(1, la / 0.15) * (0.2 + 0.8 * Math.exp(-la / 0.45)) * burnOut;
    for (const [px, py] of hexPts(sct.x, sct.y, tile * 0.46)) {
      puff(g, flash > 0.3 ? WHITE : TEAL, px, py, tile * 0.07, corner * 0.45 * all);
      puff(g, WHITE, px, py, tile * 0.022, corner * all);
    }
    if (!still && la < 0.6)
      for (const sp of SPLASH) {
        if (sp.rank > q || la > sp.life) continue;
        const u = la / sp.life;
        const r = tile * 0.55 * sp.sp * easeOut(u);
        const x = fx0 + Math.cos(sp.a + sct.seed * 6) * r;
        const y = fy0 + Math.sin(sp.a + sct.seed * 6) * r * 0.8 - tile * 0.12 * u * u * sp.sp;
        puff(g, sp.rank < 0.4 ? WHITE : sp.rank < 0.7 ? GOLD : EMBER, x, y, tile * 0.022 * sp.size * (1 - 0.5 * u), (1 - u) * all);
      }
    // Burning: sparks spat out, falling back, cooling from gold to ember.
    if (!still && burnOut > 0.02)
      for (const sp of SPIT) {
        if (sp.rank > q) continue;
        const c = (la / sp.cyc + sp.off) % 1;
        const a = sp.a + Math.floor(la / sp.cyc + sp.off) * 2.4 + sct.seed * 9;
        const r = tile * 0.22 * sp.sp * c;
        const x = fx0 + Math.cos(a) * r;
        const y = fy0 + Math.sin(a) * r * 0.7 - tile * 0.1 * sp.sp * (c - c * c * 1.6);
        puff(g, c < 0.4 ? GOLD : EMBER, x, y, tile * 0.016, (1 - c) * 0.9 * burnOut * Math.min(1, la / 0.3) * all);
      }
  }
  g.restore();

  // The wash's dust off the tiles it lifts.
  if (!still) {
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const sct of plan.sectors) {
      const str = Math.exp(-((sct.near / (plan.L * 0.33)) ** 2));
      const age = t - sct.passAt - 0.05;
      if (str < 0.12 || age < 0 || age > 1.1) continue;
      const sh = shipAt(plan, sct.passAt);
      const nx = -Math.sin(sh.head) * -Math.sign(Math.cos(sh.head) * (sct.y - sh.y) - Math.sin(sh.head) * (sct.x - sh.x) || 1);
      const ny = Math.cos(sh.head) * -Math.sign(Math.cos(sh.head) * (sct.y - sh.y) - Math.sin(sh.head) * (sct.x - sh.x) || 1);
      for (const gr of GRIT) {
        if (gr.rank > q) continue;
        const ea = gr.at * Math.PI * 2;
        const bx = sct.x + Math.cos(ea) * tile * 0.45;
        const by = sct.y + Math.sin(ea) * tile * 0.42;
        const u = easeOut(age / 1.1);
        const x = bx + (-nx * gr.out + Math.cos(ea) * 0.4 - Math.cos(sh.head) * gr.back) * tile * 0.9 * u;
        const y = by + (-ny * gr.out + Math.sin(ea) * 0.4 - Math.sin(sh.head) * gr.back) * tile * 0.9 * u;
        puff(g, DUST, x, y, tile * (0.03 + 0.05 * u), 0.32 * str * (1 - age / 1.1) * all);
      }
    }
    g.restore();
  }

  // The ship's shadow and its engines' light on the board, the ion trail, the ship, the contrails.
  const s = shipAt(plan, tt);
  const onPage = s.x > -plan.L * 2 && s.x < W + plan.L * 2 && s.y > -plan.L * 2 && s.y < Hh + plan.L * 2;
  const shipFade = still ? 1 : 1 - span(t, [F_.bar + 0.12, F_.pullUp[1] + 0.1]);
  if (onPage && tt >= F_.enter - 0.2 && shipFade > 0.01) {
    const r = Math.min(1.5, Math.max(1, dpr));
    const [sc, shc] = canvases(W, Hh, r);
    model ??= buildShip();
    render ??= createRenderer(model);
    const sg = sc.getContext("2d")!;
    sg.setTransform(1, 0, 0, 1, 0, 0);
    sg.clearRect(0, 0, sc.width, sc.height);
    const power = 1.3 + 1.6 * span(tt, F_.pullUp);
    const L: Lights = {
      key: SUN,
      keyCol: [1.0, 0.94, 0.84],
      kick: [0.62, 0.36, 0.7],
      kickCol: [0.26, 0.56, 0.56],
      amb: [0.12, 0.13, 0.17],
      engCol: [90 / 255, 235 / 255, 215 / 255],
      power,
      fog: [0, 0, 0],
      fogNear: 1e6,
      fogFar: 2e6,
      fogMax: 0,
    };
    const cam = { pos: [0, H, 0] as V3, r: [1, 0, 0] as V3, d: [0, 0, 1] as V3, f: [0, -1, 0] as V3, focal: plan.F * r, cx: plan.cx * r, cy: plan.cy * r };
    const k = (H - s.a) / plan.F;
    render(sg, cam, { pos: [(s.x - plan.cx) * k, s.a, (s.y - plan.cy) * k], yaw: -s.head, pitch: s.pitch, roll: s.roll }, L, still ? 2 : t);
    // The shadow: the ship's own outline, small and soft, pushed by the sun, deeper while it flies low.
    const shade = 1 - span(s.a, [CRUISE + 4, CLIMB - 10]);
    if (shade > 0.01) {
      const hg = shc.getContext("2d")!;
      hg.globalCompositeOperation = "source-over";
      hg.clearRect(0, 0, shc.width, shc.height);
      hg.drawImage(sc, 0, 0, shc.width, shc.height);
      hg.globalCompositeOperation = "source-in";
      hg.fillStyle = "rgb(2,4,8)";
      hg.fillRect(0, 0, shc.width, shc.height);
      hg.globalCompositeOperation = "source-over";
      const [gx, gy] = shadowAt(plan, tt);
      const kk = (H - s.a) / H;
      g.save();
      g.globalAlpha = 0.55 * shade * shipFade * all;
      g.translate(gx, gy);
      g.scale(kk, kk);
      g.translate(-s.x, -s.y);
      g.drawImage(shc, 0, 0, W, Hh);
      // A second, wider pass: the shadow's soft edge.
      g.globalAlpha = 0.2 * shade * shipFade * all;
      g.translate(s.x, s.y);
      g.scale(1.06, 1.12);
      g.translate(-s.x, -s.y);
      g.drawImage(shc, 0, 0, W, Hh);
      g.restore();
    }
    g.save();
    g.globalCompositeOperation = "lighter";
    // The engines' light on the tiles under them.
    const [ex, ey] = shipPoint(plan, [-9.5, 0, 0], tt);
    const [gx, gy] = shadowAt(plan, tt);
    puff(g, TEAL, (ex + gx) / 2, (ey + gy) / 2, plan.L * 0.42, 0.16 * shade * shipFade * all);
    // The ion trail: the engines' past places, spreading and fading.
    if (!still) {
      const K = Math.max(16, Math.round(58 * q));
      const dt = 1.16 / K;
      for (const nz of model.nozzles) {
        if (nz.r < 0.3) continue;
        for (let j = 1; j <= K; j++) {
          const age = j * dt;
          const tk = t - age;
          if (tk < F_.enter - 0.3) break;
          const [x, y, ppu] = shipPoint(plan, [nz.p[0] - 0.6, nz.p[1], nz.p[2]], tk);
          const spread = ppu * (0.3 + 2.4 * age);
          const jx = Math.sin(j * 2.3 + nz.p[2] * 5 + t * 3) * spread * 0.5;
          const jy = Math.cos(j * 1.7 + nz.p[2] * 3 - t * 2) * spread * 0.5;
          const high = span(flyAltitude(tk), [CRUISE, CLIMB]);
          const a = Math.exp(-age / 0.45) * shipFade * (1 - 0.75 * high);
          const size = Math.min(tile * 0.7, ppu * nz.r * (1.2 + 4 * age));
          puff(g, age < 0.08 ? WHITE : age < 0.3 ? ICE : TEAL, x + jx, y + jy, size, (age < 0.08 ? 0.6 : 0.2) * a * all);
        }
      }
    }
    g.restore();
    // The ship itself (fading out as it climbs away past the bar).
    g.save();
    g.globalAlpha = shipFade * all;
    g.drawImage(sc, 0, 0, W, Hh);
    g.restore();
    // The drives burning at the stern.
    if (!still) {
      g.save();
      g.globalCompositeOperation = "lighter";
      const burn = 0.8 + 0.2 * Math.sin(t * 37) + 0.5 * span(t, F_.pullUp);
      for (const nz of model.nozzles) {
        const [x, y, ppu] = shipPoint(plan, [nz.p[0] - 0.15, nz.p[1], nz.p[2]], t);
        puff(g, TEAL, x, y, ppu * nz.r * 3.2, 0.4 * burn * shipFade * all);
        puff(g, WHITE, x, y, ppu * nz.r * 1.1, 0.8 * burn * shipFade * all);
      }
      g.restore();
    }
    // Contrails off the wing tips as it pulls up.
    if (!still && t > F_.pullUp[0]) {
      g.save();
      g.globalCompositeOperation = "lighter";
      const K = Math.max(8, Math.round(30 * q));
      for (const side of [-1, 1]) {
        for (let j = 0; j < K; j++) {
          const age = j * 0.024;
          const tk = t - age;
          if (tk < F_.pullUp[0] + 0.1) break;
          const [x, y, ppu] = shipPoint(plan, [-4.2, 0.3, side * 3.45], tk);
          const on = span(tk, [F_.pullUp[0] + 0.1, F_.pullUp[0] + 0.4]);
          puff(g, VAPOUR, x, y, ppu * (0.25 + 1.6 * age), 0.35 * on * Math.exp(-age / 0.4) * all);
        }
      }
      g.restore();
    }
  }

  // The flares in flight: thrown off the flanks, arcing down onto their sectors.
  if (!still) {
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const sct of plan.sectors) {
      const u = (t - sct.launch) / F_.flareFly;
      if (u < 0 || u >= 1) continue;
      const [lx, ly, ppu] = shipPoint(plan, [-2 + sct.seed * 7, 0.9, sct.side * 2.6], sct.launch);
      const sh = shipAt(plan, sct.launch);
      const nx = -Math.sin(sh.head) * sct.side;
      const ny = Math.cos(sh.head) * sct.side;
      const d = Math.hypot(sct.x - lx, sct.y - ly);
      const cx = lx + nx * d * 0.55 + Math.cos(sh.head) * d * 0.2;
      const cy = ly + ny * d * 0.55 + Math.sin(sh.head) * d * 0.2;
      const at = (v: number): P2 => {
        const e = easeOut(Math.max(0, v));
        const w = 1 - e;
        return [w * w * lx + 2 * w * e * cx + e * e * sct.x, w * w * ly + 2 * w * e * cy + e * e * sct.y];
      };
      const size = ppu * (1 - 0.4 * u) + tile * 0.02;
      for (let j = 6; j >= 1; j--) {
        if (j / 6 > q + 0.2) continue;
        const [x, y] = at(u - j * 0.035);
        puff(g, j < 3 ? GOLD : EMBER, x, y, size * (0.5 - j * 0.05), 0.5 * (1 - j / 7) * all);
      }
      const [x, y] = at(u);
      puff(g, EMBER, x, y, size * 1.5, 0.3 * all);
      puff(g, GOLD, x, y, size * 0.7, 0.9 * all);
      puff(g, WHITE, x, y, size * 0.3, all);
    }
    g.restore();
  }

  // The boom: a vapour cone round the ship, a ring of light and dust out over the board.
  if (!still) {
    const ba = t - F_.boom;
    if (ba >= 0 && ba < 1.4) {
      g.save();
      g.globalCompositeOperation = "lighter";
      if (ba < 0.3) puff(g, ICE, plan.boomAt[0], plan.boomAt[1], tile * (0.8 + 2.5 * ba), 0.3 * (1 - ba / 0.3) * all);
      g.restore();
      // The vapour cone: a sheath of mist round the ship's after half, flaring and shredding behind it.
      if (ba < 0.6) {
        const u = ba / 0.6;
        const grow = easeOut(Math.min(1, ba / 0.12));
        g.save();
        for (const m of MIST) {
          if (m.rank > q) continue;
          const back = m.x - 3 * u * m.out;
          const rad = (0.9 + (-m.x / 8.5) * 3.4) * m.out * grow;
          const [x, y, ppu] = shipPoint(plan, [back, 0.6 + Math.sin(m.a) * rad * 0.6, Math.cos(m.a) * rad], t);
          puff(g, VAPOUR, x, y, ppu * (0.8 + 0.6 * m.size + 1.5 * u), 0.22 * (1 - u) * (0.6 + 0.4 * (-m.x / 8.5)) * all);
        }
        g.restore();
      }
      g.save();
      g.globalCompositeOperation = "lighter";
      const R0 = ba * boomSpeed(plan);
      const fade = 1 - ba / 1.4;
      // The crest is uneven (never a drawn circle) and only shows once it has spread a little.
      const crest = span(ba, [0.08, 0.22]) * Math.exp(-ba / 0.5);
      for (const b of BOOM) {
        if (b.rank > q) continue;
        const wob = 1 + 0.045 * Math.sin(b.a * 5 + 1.3) + 0.03 * Math.sin(b.a * 11 + 4.1);
        const r = R0 * (b.dust ? 0.6 + 0.38 * b.sp : wob + (b.sp - 0.5) * 0.05);
        const x = plan.boomAt[0] + Math.cos(b.a) * r;
        const y = plan.boomAt[1] + Math.sin(b.a) * r;
        if (x < -60 || y < -60 || x > W + 60 || y > Hh + 60) continue;
        if (b.dust) puff(g, DUST, x, y, tile * (0.1 + 0.16 * b.size) * (0.5 + ba), 0.12 * fade * Math.min(1, ba / 0.2) * all);
        else puff(g, b.size < 0.35 ? WHITE : ICE, x, y, tile * 0.022 * (0.7 + b.size), 0.75 * crest * all);
      }
      g.restore();
    }
  }
  // Keep the page's drawing state clean for the next piece.
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  void fx;
  void fy;
  void fw;
  void fh;
}
