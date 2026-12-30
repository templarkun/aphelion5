/**
 * Withdrawal, a loss outro (designer 2026-11-24; reworked 2026-12-01: "I want ship from Intro Capital
 * Ship ... Make real, impactful, real dramatic attacks. Add weight to them, they should add screen
 * shake on each impact, and deal real visible damage to the ship.").
 *
 * From high orbit over the lost planet. Crimson veins of the enemy spread over the night side and the
 * Company's lights on the ground go out. The Flagship is the intro's capital ship (intro2's ship.ts and
 * its renderer: lit blocks, plating, windows, lamps), lit from above by a far sun and from below by the
 * burning world. It is hit again and again (timeline.ts `WITHDRAW_HITS`):
 *  - siege lances: a battery on the ground gathers its charge (light and motes pulled in, a targeting
 *    glint on the hull), then a thick beam in layers (crimson halo, orange body, white-hot core, two
 *    strands of particles winding round it, particles racing up it);
 *  - seeker swarms: bolts with white-hot heads and long trails of particles arc up from the planet and
 *    dive onto the hull one after another.
 * Every hit lands with weight: a white flash, the picture shakes (`shakeAt`), the ship lurches, a
 * fireball in lobes turning to smoke, a ring of particles round the hull at that spot (in 3D), sparks
 * and torn hull plates flung off and tumbling. Every hit leaves its breach for the rest of the film:
 * a scorch, a torn hole with a molten rim and glowing cracks, fire and a smoke trail, so the damage
 * adds up. The last lance breaches the hull amidships and a chain of explosions runs along it while
 * the jump drive charges; the burning ship jumps away, its wreckage drifts over the burning world.
 *
 * Generic: the same ship and film for every Company (the Company lends its engine glow and the jump's
 * colours); the planet is no Campaign's. Everything is worked out from the film time alone.
 */

import { createRenderer, type Lights, type Pose } from "../../../briefing/styles/intro2/mesh.js";
import { buildShip } from "../../../briefing/styles/intro2/ship.js";
import { add, cameraAxes, cross, dot, mul, sub, unit, type V3 } from "../../../briefing/styles/intro2/math3.js";
import type { CompanyTheme } from "../../types.js";
import { BREACH, BREACH_CHAIN, craftEnd, craftLaunch, hash01, shakeAt, veinReach, WITHDRAW, WITHDRAW_HITS } from "../timeline.js";
import { clamp01, EMBER, frameOf, glow, grain, HOSTILE, lerp, rgba, rgbOf, smooth, sprite, vignette, type LossScene } from "../kit.js";

const T = WITHDRAW;
const DEG = Math.PI / 180;
type C3 = [number, number, number];

const WHITE: C3 = [255, 255, 255];
const HOT: C3 = [255, 226, 170];
const FIRE: C3 = [255, 112, 36];
const DEEP: C3 = [190, 34, 18];
const VAPOUR: C3 = [170, 205, 255];

/** Where each hit lands on the ship (the ship's own frame: x to the bow, y up, z to starboard, which faces the camera), the side's outward normal, the breach's radius. */
export interface Spot {
  p: V3;
  n: V3;
  r: number;
}
export const SPOTS: Spot[] = [
  { p: [4.45, -0.05, 1.05], n: [0, 0, 1], r: 0.62 }, // lance: the bow's flank
  { p: [2.05, 0.67, 0.42], n: [0, 1, 0], r: 0.36 }, // swarm 1: the fore deck
  { p: [3.25, 0.6, -0.12], n: [0, 1, 0], r: 0.34 },
  { p: [0.55, 0.95, 0.18], n: [0, 1, 0], r: 0.36 },
  { p: [1.05, -0.1, 1.74], n: [0, 0, 1], r: 0.8 }, // lance: the hangar sponson blows out
  { p: [-3.0, 0.8, 0.64], n: [0, 0, 1], r: 0.32 }, // swarm 2: the citadel
  { p: [-4.05, 1.56, 0.42], n: [0, 0, 1], r: 0.3 },
  { p: [-3.95, 2.56, 0.62], n: [0, 0, 1], r: 0.26 },
  { p: [-5.3, 0.84, 0.64], n: [0, 0, 1], r: 0.32 },
  { p: [-7.25, 0.93, 0.45], n: [0, 1, 0], r: 0.8 }, // lance: the engine block
  { p: [-2.4, 0.0, 1.23], n: [0, 0, 1], r: 1.25 }, // the breach, amidships
];
/** Where the breach's chain of explosions bursts out (BREACH_CHAIN, in order). */
const CHAIN: Spot[] = [
  { p: [-1.3, 0.25, 1.2], n: [0, 0, 1], r: 0.3 },
  { p: [-3.7, -0.05, 1.23], n: [0, 0, 1], r: 0.34 },
  { p: [-0.3, 0.67, 0.6], n: [0, 1, 0], r: 0.28 },
  { p: [-4.9, 0.62, 0.95], n: [0, 0.6, 0.8], r: 0.32 },
  { p: [-5.2, 0.1, 1.2], n: [0, 0, 1], r: 0.4 },
];
/** Where on the planet's face (unit disc) each lance's battery stands. */
const BATTERY: Record<number, [number, number]> = { 0: [0.3, -0.66], 4: [-0.2, -0.72], 9: [-0.58, -0.5], 10: [0.08, -0.6] };

/** Every burst on the hull: the hits, then the breach's chain. */
export interface Blast {
  at: number;
  spot: Spot;
  /** 1 a lance, about 0.45 a bolt, 0.6 a chain explosion. */
  size: number;
  lance: boolean;
  seed: number;
}
export const BLASTS: Blast[] = [
  ...WITHDRAW_HITS.map((h, i) => ({ at: h.at, spot: SPOTS[i]!, size: h.kind === "lance" ? (i === BREACH ? 1.55 : 1) : 0.45, lance: h.kind === "lance", seed: i * 97 + 11 })),
  ...BREACH_CHAIN.map((c, j) => ({ at: WITHDRAW_HITS[BREACH]!.at + c.after, spot: CHAIN[j]!, size: 0.6, lance: false, seed: 1000 + j * 53 })),
];

/** A soft lump of smoke (source-over): a few blobs, so no two puffs look round. */
function smokeSprite(seed: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  for (let i = 0; i < 8; i++) {
    const x = 64 + (hash01(seed * 31 + i) - 0.5) * 50;
    const y = 64 + (hash01(seed * 17 + i * 7) - 0.5) * 50;
    const r = 20 + hash01(seed * 13 + i * 3) * 26;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, "rgba(255,255,255,0.32)");
    grd.addColorStop(0.55, "rgba(255,255,255,0.12)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
  }
  return c;
}
/** The same lump in a colour: smoke is drawn dark, lit a little by the fire under it. */
const tinted = new Map<string, HTMLCanvasElement>();
function smokeOf(seed: number, c: C3): HTMLCanvasElement {
  const key = `${seed}:${c.join(",")}`;
  let s = tinted.get(key);
  if (s) return s;
  s = smokeSprite(seed);
  const g = s.getContext("2d")!;
  g.globalCompositeOperation = "source-in";
  g.fillStyle = rgba(c, 1);
  g.fillRect(0, 0, 128, 128);
  tinted.set(key, s);
  return s;
}
/** A beam's cross-section: soft at both edges, even along its length (stretched along the beam). */
const beams = new Map<string, HTMLCanvasElement>();
function beamOf(c: C3): HTMLCanvasElement {
  const key = c.join(",");
  let s = beams.get(key);
  if (s) return s;
  s = document.createElement("canvas");
  s.width = 8;
  s.height = 64;
  const g = s.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, rgba(c, 0));
  grd.addColorStop(0.3, rgba(c, 0.35));
  grd.addColorStop(0.5, rgba(c, 1));
  grd.addColorStop(0.7, rgba(c, 0.35));
  grd.addColorStop(1, rgba(c, 0));
  g.fillStyle = grd;
  g.fillRect(0, 0, 8, 64);
  beams.set(key, s);
  return s;
}

/** The ship's turn (same order as the renderer: roll about x, pitch about z, yaw about y) as three rows. */
function rows(pose: Pose): [V3, V3, V3] {
  const cr = Math.cos(pose.roll);
  const sr = Math.sin(pose.roll);
  const cp = Math.cos(pose.pitch);
  const sp = Math.sin(pose.pitch);
  const cy = Math.cos(pose.yaw);
  const sy = Math.sin(pose.yaw);
  return [
    [cy * cp, -cy * sp * cr + sy * sr, cy * sp * sr + sy * cr],
    [sp, cp * cr, -cp * sr],
    [-sy * cp, sy * sp * cr + cy * sr, -sy * sp * sr + cy * cr],
  ];
}
/** A point of the ship in the world. */
function toWorld(pose: Pose, p: V3): V3 {
  const [a, b, c] = rows(pose);
  return [dot(a, p) + pose.pos[0], dot(b, p) + pose.pos[1], dot(c, p) + pose.pos[2]];
}
/** A direction of the ship in the world. */
function dirWorld(pose: Pose, v: V3): V3 {
  const [a, b, c] = rows(pose);
  return [dot(a, v), dot(b, v), dot(c, v)];
}

/** Rises from 0 to 1 at a = 1/6 s and dies away: how the ship lurches after a blow. */
const lurch = (a: number): number => (a <= 0 ? 0 : a * 6 * Math.exp(1 - a * 6));

/** How fast the ship is going in the jump (its forward distance), 0 before it. */
function jumpGo(t: number): number {
  const u = clamp01((t - T.JUMP_AT) / 0.55);
  return u * u * u * 420;
}

/** Where the ship is at film time t: a slow drift and roll, a lurch from every blow, the jump. */
export function poseAt(t: number): Pose {
  let roll = 1.3 * DEG * Math.sin(t * 0.42 + 0.6);
  let pitch = 0.5 * DEG * Math.sin(t * 0.31);
  const yaw = 0.3 * DEG * Math.sin(t * 0.23 + 2);
  let py = 0.1 * Math.sin(t * 0.5);
  let pz = 0;
  for (const b of BLASTS) {
    const a = t - b.at;
    if (a < 0 || a > 3) continue;
    const k = lurch(a) * b.size;
    // Pushed away from the blow (to port, the far side), rolled by it, and a ringing wobble.
    pz -= k * 0.16 * b.spot.n[2];
    py -= k * 0.08 * b.spot.n[1];
    roll += k * (b.spot.p[1] > 0.5 ? -1 : 1) * 1.6 * DEG + Math.exp(-a * 2.4) * Math.sin(a * 11) * 0.5 * DEG * b.size;
    pitch += k * (b.spot.p[0] > 0 ? -0.5 : 0.5) * DEG;
  }
  const charge = smooth(T.CHARGE_AT, T.JUMP_AT, t);
  pitch += charge * 0.15 * DEG * Math.sin(t * 57);
  return { pos: [t * 0.1 + jumpGo(t), py, pz], roll, pitch, yaw };
}

interface Cam {
  pos: V3;
  r: V3;
  d: V3;
  f: V3;
  focal: number;
  cx: number;
  cy: number;
}
/** A world point in the picture: x, y, depth, points per unit there; undefined behind the camera. */
function project(c: Cam, p: V3): [number, number, number, number] | undefined {
  const q = sub(p, c.pos);
  const z = dot(q, c.f);
  if (z < 0.2) return undefined;
  return [c.cx + (c.focal * dot(q, c.r)) / z, c.cy + (c.focal * dot(q, c.d)) / z, z, c.focal / z];
}

export function createWithdrawalScene({ theme }: { theme: CompanyTheme }): LossScene {
  const own = rgbOf(theme.primary);
  const own2 = rgbOf(theme.secondary);
  const engine = rgbOf(theme.glow);
  const model = buildShip();
  const drawShip = createRenderer(model);

  // Points on the planet's face (unit disc, upper part: the lower is off the picture). Veins of the enemy and the Company's lights.
  const seeds = [
    { u: -0.42, v: -0.5 },
    { u: 0.35, v: -0.62 },
    { u: 0.05, v: -0.25 },
  ];
  const pts = Array.from({ length: 170 }, (_, i) => {
    let u = 0;
    let v = 0;
    for (let k = 0; k < 12; k++) {
      u = hash01(i * 7 + k * 101) * 2 - 1;
      v = -hash01(i * 13 + k * 89) * 0.95;
      if (u * u + v * v < 0.93) break;
    }
    const d = Math.min(...seeds.map((s) => Math.hypot(s.u - u, s.v - v)));
    return { u, v, d, city: i % 3 === 0, size: 0.5 + hash01(i * 3 + 1) };
  });
  const maxD = Math.max(...pts.map((p) => p.d));
  const ignite = pts.map((p, i) => T.OVERRUN_AT + (p.d / maxD) * (T.VEINS_FULL - T.OVERRUN_AT - 0.6) + hash01(i * 17) * 0.6);
  const veins = pts.map((p, i) => ({ i, p })).filter((x) => !x.p.city);
  const links: [number, number][] = [];
  for (const a of veins) {
    const near = veins.filter((b) => b.i !== a.i).sort((x, y) => Math.hypot(x.p.u - a.p.u, x.p.v - a.p.v) - Math.hypot(y.p.u - a.p.u, y.p.v - a.p.v)).slice(0, 2);
    for (const b of near) if (a.i < b.i) links.push([a.i, b.i]);
  }
  const craftFrom = Array.from({ length: T.CRAFTS }, (_, k) => ({ u: -0.55 + (k / (T.CRAFTS - 1)) * 1.0 + (hash01(k * 5) - 0.5) * 0.08, v: -0.55 - hash01(k * 9) * 0.3 }));
  // Where each blast is in the world when it bursts (its sparks and plates fly from there, whatever the ship does next).
  const blastWorld = BLASTS.map((b) => {
    const pose = poseAt(b.at);
    return { p: toWorld(pose, b.spot.p), n: dirWorld(pose, b.spot.n) };
  });

  return {
    draw(g, w, h, t, free, quality) {
      const k = smooth(T.DEBRIEF_AT - 0.2, T.DEBRIEF_AT + 0.7, t);
      const { cx, cy, s } = frameOf(w, h, free, k);
      const drift = -t * s * 0.006;
      const burn = veinReach(t);
      const q = (rank: number) => rank < 0.35 + quality * 0.65;
      const ju = clamp01((t - T.JUMP_AT) / 0.55);
      const shipOn = ju < 0.75;
      const charge = smooth(T.CHARGE_AT, T.JUMP_AT, t);

      // The shake: every blow kicks the whole picture (a jolt that dies away in about half a second).
      const sk = shakeAt(t);
      const n1 = Math.sin(t * 71) * 0.6 + Math.sin(t * 133 + 1.3) * 0.4;
      const n2 = Math.sin(t * 67 + 2.1) * 0.6 + Math.sin(t * 119 + 0.4) * 0.4;
      const shx = sk * s * 0.03 * n1;
      const shy = sk * s * 0.03 * n2;
      const rot = sk * 0.012 * Math.sin(t * 53 + 0.7);
      g.save();
      g.translate(w / 2 + shx, h / 2 + shy);
      g.rotate(rot);
      const over = 1 + Math.min(0.08, sk * 0.05);
      g.scale(over, over);
      g.translate(-w / 2, -h / 2);

      // Space, with room to spare round the edges for the shake.
      g.fillStyle = "#010207";
      g.fillRect(-w * 0.1, -h * 0.1, w * 1.2, h * 1.2);
      g.save();
      g.globalCompositeOperation = "lighter";
      const star = sprite([210, 225, 255]);
      for (let i = 0; i < 240; i++) {
        const x = ((hash01(i * 3) * 1.2 - 0.1) * w + drift * 0.3 + w * 2) % (w * 1.2);
        const y = hash01(i * 5 + 1) * h;
        const tw = 0.55 + 0.45 * Math.sin(t * (1 + hash01(i) * 2) + i);
        glow(g, star, x, y, 1 + hash01(i * 7) * 1.6, 0.35 * tw);
      }
      g.restore();

      /* ---- The planet: a big dark night side low in the picture, a burning rim, veins, lights going out. ---- */
      const R = s * 0.74;
      const pcx = cx - s * 0.1 + drift;
      const pcy = cy + s * 0.84;
      const face = g.createRadialGradient(pcx - R * 0.3, pcy - R * 0.5, R * 0.1, pcx, pcy, R);
      face.addColorStop(0, "#0e1019");
      face.addColorStop(1, "#030407");
      g.fillStyle = face;
      g.beginPath();
      g.arc(pcx, pcy, R, 0, Math.PI * 2);
      g.fill();
      const at = (u: number, v: number): [number, number, number] => [pcx + u * R, pcy + v * R, Math.sqrt(Math.max(0, 1 - u * u - v * v))];
      g.save();
      g.globalCompositeOperation = "lighter";
      const rim = g.createRadialGradient(pcx, pcy, R * 0.96, pcx, pcy, R * 1.09);
      rim.addColorStop(0, rgba(HOSTILE, 0));
      rim.addColorStop(0.35, rgba(EMBER, 0.2 + burn * 0.28));
      rim.addColorStop(1, rgba(HOSTILE, 0));
      g.fillStyle = rim;
      g.beginPath();
      g.arc(pcx, pcy, R * 1.1, 0, Math.PI * 2);
      g.fill();
      const spV = sprite(HOSTILE);
      const spV2 = sprite(EMBER);
      links.forEach(([a, b], li) => {
        const ta = ignite[a]!;
        const tb = ignite[b]!;
        const from = ta <= tb ? a : b;
        const to = from === a ? b : a;
        const on = smooth(Math.min(ta, tb), Math.max(ta, tb) + 0.4, t);
        if (on <= 0) return;
        const [x1, y1, z1] = at(pts[from]!.u, pts[from]!.v);
        const [x2, y2, z2] = at(pts[to]!.u, pts[to]!.v);
        const bend = (hash01(li * 7 + 1) - 0.5) * 0.5;
        const mx = (x1 + x2) / 2 - (y2 - y1) * bend;
        const my = (y1 + y2) / 2 + (x2 - x1) * bend;
        const pt = (u: number): [number, number] => {
          const v = 1 - u;
          return [v * v * x1 + 2 * v * u * mx + u * u * x2, v * v * y1 + 2 * v * u * my + u * u * y2];
        };
        const depth = Math.min(z1, z2) * 0.7 + 0.3;
        // A faint glow under the vein (soft sprites along it), then the particles creeping along.
        for (let q2 = 0; q2 <= 6; q2++) {
          const u = (q2 / 6) * on;
          const [x, y] = pt(u);
          glow(g, spV, x, y, s * 0.012 * depth, 0.07 * depth);
        }
        const n = Math.round(6 * (0.4 + quality * 0.6));
        for (let q2 = 0; q2 < n; q2++) {
          const u = ((q2 + hash01(li * 13 + q2) * 0.6) / n + t * 0.12) % 1;
          if (u > on) continue;
          const [x, y] = pt(u);
          const fl = 0.55 + 0.45 * Math.sin(t * 8 + li + q2 * 2.1);
          glow(g, q2 % 3 ? spV : spV2, x, y, s * 0.0045 * depth * (0.7 + fl * 0.5), 0.6 * fl * depth);
        }
      });
      const spCity = sprite(own2);
      pts.forEach((p, i) => {
        const [x, y, z] = at(p.u, p.v);
        const tI = ignite[i]!;
        if (p.city) {
          const out = smooth(tI - 0.2, tI + 0.25, t);
          const stutter = out > 0 && out < 1 && hash01(Math.floor(t * 20) + i) < 0.4 ? 0.3 : 1;
          glow(g, spCity, x, y, s * 0.006 * p.size * (0.4 + z * 0.6), (1 - out) * 0.75 * stutter);
        } else if (t >= tI) {
          const age = t - tI;
          const fl = 0.65 + 0.35 * Math.sin(t * 7 + i * 2.3);
          glow(g, i % 4 ? spV : spV2, x, y, s * 0.008 * p.size * (0.4 + z * 0.6) * (1 + Math.max(0, 1 - age * 2) * 1.5), (0.5 + 0.3 * fl) * Math.min(1, age * 3));
        }
      });
      for (const sd of seeds) {
        const [x, y] = at(sd.u, sd.v);
        const p = 0.8 + 0.2 * Math.sin(t * 2.2 + sd.u * 9);
        glow(g, spV2, x, y, s * 0.05 * (0.5 + burn) * p, 0.4 * smooth(T.OVERRUN_AT, T.OVERRUN_AT + 1, t));
      }
      g.restore();

      /* ---- The camera and the ship. ---- */
      const axes = cameraAxes(58 + t * 0.7, 17 - t * 0.15, -3);
      const D = 31 - 3 * smooth(2, 9, t);
      const look: V3 = [0.4, 0.55, 0];
      // A punch in on every blow.
      const tall = h > w * 1.2;
      const focal = s * (tall ? 1.12 : 1.5) * (1 + sk * 0.025);
      const cam: Cam = { pos: sub(look, mul(axes.f, D)), r: axes.r, d: axes.d, f: axes.f, focal, cx: cx + s * 0.03, cy: cy - s * 0.13 };
      const pose = poseAt(t);
      const P = (p: V3) => project(cam, p);
      const onShip = (p: V3) => P(toWorld(pose, p));
      // Engines: steady, a stutter after the engine block is hit, a surge with the jump charge.
      const engineHit = WITHDRAW_HITS[9]!.at;
      const stutter = t > engineHit && t < engineHit + 1.6 ? (hash01(Math.floor(t * 14)) < 0.45 ? 0.25 : 0.8) : 1;
      const power = (t > engineHit ? 0.85 : 1) * stutter + charge * 1.4;
      const kickK = 0.35 + burn * 0.4;
      const lights: Lights = {
        key: unit([-0.35, 0.78, 0.5]),
        keyCol: [1.55, 1.42, 1.28],
        kick: unit([0.15, -0.9, 0.42]),
        kickCol: [0.62 * kickK + 0.1, 0.16 * kickK, 0.1 * kickK],
        amb: [0.085, 0.095, 0.135],
        engCol: [(engine[0] / 255) * 0.6, (engine[1] / 255) * 0.6, (engine[2] / 255) * 0.6],
        power: Math.min(1.6, power),
        fog: [0.02, 0.02, 0.04],
        fogNear: D * 0.9,
        fogFar: D * 2.2,
        fogMax: 0.25,
      };

      // Siege batteries charging on the ground (under the ship: their beams come later, over it).
      g.save();
      g.globalCompositeOperation = "lighter";
      for (const [is, uv] of Object.entries(BATTERY)) {
        const i = Number(is);
        const hit = WITHDRAW_HITS[i]!;
        const t0 = hit.at - T.LANCE_CHARGE;
        if (t < t0 || t > hit.at + 1.2) continue;
        const [bx, by] = at(uv[0], uv[1]);
        const c = clamp01((t - t0) / T.LANCE_CHARGE);
        const after = Math.max(0, t - hit.at);
        const fade = after > 0 ? Math.exp(-after * 3) : 1;
        const big = i === BREACH ? 1.4 : 1;
        glow(g, sprite(DEEP), bx, by, s * 0.09 * big * (0.4 + c), 0.55 * c * fade);
        glow(g, sprite(EMBER), bx, by, s * 0.03 * big * (0.5 + c), 0.9 * c * fade);
        glow(g, sprite(WHITE), bx, by, s * 0.012 * big * c, c * fade);
        // Motes pulled in to the battery.
        if (after === 0)
          for (let j = 0; j < 36; j++) {
            if (!q(hash01(j * 41 + i))) continue;
            const rate = 1.2 + hash01(j * 3 + i) * 1.4;
            const age = ((t - t0) * rate + hash01(j * 5 + i)) % 1;
            const an = hash01(j * 7 + i * 3) * Math.PI * 2 + age * 2.6;
            const rr = s * (0.03 + hash01(j * 11) * 0.11) * big * (1 - age);
            glow(g, sprite(j % 3 ? HOSTILE : EMBER), bx + Math.cos(an) * rr, by + Math.sin(an) * rr * 0.55, s * 0.0045, c * Math.sin(age * Math.PI) * 0.9);
          }
      }
      g.restore();

      let view: ReturnType<typeof drawShip> | undefined;
      if (shipOn) view = drawShip(g, cam, pose, lights, t);

      /* ---- Breaches: every hit that has landed leaves its mark for the rest of the film. ---- */
      // The ship's forward direction in the picture (smoke trails the other way).
      const bow = onShip([6, 0.5, 0]);
      const stern = onShip([-6, 0.5, 0]);
      let back: [number, number] = [-1, 0];
      if (bow && stern) {
        const dx = stern[0] - bow[0];
        const dy = stern[1] - bow[1];
        const l = Math.hypot(dx, dy) || 1;
        back = [dx / l, dy / l];
      }
      if (shipOn) {
        const shipFade = 1 - clamp01(ju / 0.75);
        for (let bi = 0; bi < BLASTS.length; bi++) {
          const b = BLASTS[bi]!;
          const a = t - b.at;
          if (a < 0.04) continue;
          drawBreach(g, b, a, shipFade);
        }
        // Smoke first (it is behind the flames), then fire.
        for (let bi = 0; bi < BLASTS.length; bi++) {
          const b = BLASTS[bi]!;
          const a = t - b.at;
          if (a < 0.12) continue;
          plume(g, b, a, shipFade);
        }
      }

      /** The mark of one blast on the hull: scorch, torn hole, molten rim, glowing cracks (laid on the side, in perspective). */
      function drawBreach(g: CanvasRenderingContext2D, b: Blast, a: number, fade: number): void {
        const sp = b.spot;
        const n = sp.n;
        // Two directions along the side.
        const u0: V3 = Math.abs(n[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0];
        const v0 = unit(cross(n, u0));
        const uu = unit(cross(v0, n));
        const r = sp.r;
        const c0 = onShip(sp.p);
        const cu = onShip(add(sp.p, mul(uu, r)));
        const cv = onShip(add(sp.p, mul(v0, r)));
        if (!c0 || !cu || !cv) return;
        const grow = 1 - Math.exp(-a * 9);
        g.save();
        g.transform(cu[0] - c0[0], cu[1] - c0[1], cv[0] - c0[0], cv[1] - c0[1], c0[0], c0[1]);
        g.globalAlpha = fade;
        // The scorch round it, in a few lumps.
        for (let j = 0; j < 4; j++) {
          const ox = (hash01(b.seed + j * 5) - 0.5) * 0.9;
          const oy = (hash01(b.seed + j * 9 + 1) - 0.5) * 0.9;
          const rr = (1.3 + hash01(b.seed + j * 3) * 0.9) * grow;
          const sc = g.createRadialGradient(ox, oy, 0, ox, oy, rr);
          sc.addColorStop(0, "rgba(6,4,4,0.85)");
          sc.addColorStop(0.55, "rgba(12,8,7,0.45)");
          sc.addColorStop(1, "rgba(12,9,8,0)");
          g.fillStyle = sc;
          g.fillRect(ox - rr, oy - rr, rr * 2, rr * 2);
        }
        // The torn hole: dark inside, red-hot towards its edge.
        const N = 13;
        const edge: [number, number][] = [];
        for (let j = 0; j < N; j++) {
          const an = (j / N) * Math.PI * 2;
          const rr = (0.42 + hash01(b.seed * 3 + j) * 0.34) * grow;
          edge.push([Math.cos(an) * rr, Math.sin(an) * rr]);
        }
        const cool = Math.exp(-a * 0.35);
        const hole = g.createRadialGradient(0, 0, 0, 0, 0, 0.8);
        hole.addColorStop(0, "rgba(4,2,2,1)");
        hole.addColorStop(0.55, "rgba(30,8,4,1)");
        hole.addColorStop(1, `rgba(${Math.round(110 + 120 * cool)},${Math.round(30 + 60 * cool)},12,1)`);
        g.fillStyle = hole;
        g.beginPath();
        edge.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        g.fill();
        // The molten rim and the cracks running out from it: soft embers, flickering, cooling but never out.
        g.globalCompositeOperation = "lighter";
        const heat = 0.4 + 0.6 * cool;
        const rimC = sprite(cool > 0.5 ? EMBER : FIRE);
        for (let j = 0; j < N; j++) {
          const [x0, y0] = edge[j]!;
          const [x1, y1] = edge[(j + 1) % N]!;
          for (const m of [0, 0.5]) {
            const fl = 0.7 + 0.3 * Math.sin(a * 13 + j * 2.7 + m * 5);
            glow(g, rimC, lerp(x0, x1, m), lerp(y0, y1, m), 0.16 * (0.8 + fl * 0.4), 0.75 * heat * fl * fade);
          }
        }
        const deepC = sprite(DEEP);
        const nC = b.lance ? 5 : 3;
        for (let c = 0; c < nC; c++) {
          let an = hash01(b.seed + c * 19) * Math.PI * 2;
          let x = Math.cos(an) * 0.6;
          let y = Math.sin(an) * 0.6;
          const reach = smooth(0, 0.5, a) * (0.7 + hash01(b.seed + c * 23) * 0.8);
          for (let j = 0; j < 7; j++) {
            if (j / 7 > reach) break;
            an += (hash01(b.seed + c * 31 + j) - 0.5) * 1.2;
            x += Math.cos(an) * 0.17;
            y += Math.sin(an) * 0.17;
            const fl = 0.6 + 0.4 * Math.sin(a * 9 + c + j);
            glow(g, j < 3 ? rimC : deepC, x, y, 0.13 * (1 - j / 9), 0.6 * heat * fl * fade * (1 - j / 8));
          }
        }
        // A glow from inside the hole.
        glow(g, sprite(FIRE), 0, 0, 0.9, (0.25 + 0.35 * cool) * fade * (0.8 + 0.2 * Math.sin(a * 17)));
        g.restore();
      }

      /** Fire licking out of a breach and the smoke streaming back off it (and vapour from the big ones). */
      function plume(g: CanvasRenderingContext2D, b: Blast, a: number, fade: number): void {
        const c0 = onShip(b.spot.p);
        const cn = onShip(add(b.spot.p, mul(b.spot.n, 0.6)));
        if (!c0 || !cn) return;
        const px = c0[3];
        const nx = cn[0] - c0[0];
        const ny = cn[1] - c0[1];
        const r = b.spot.r * px;
        const strength = Math.max(0.55, Math.exp(-a * 0.2)) * fade;
        // Smoke.
        const NS = b.lance ? 16 : 8;
        for (let j = 0; j < NS; j++) {
          if (!q(hash01(b.seed + j * 7))) continue;
          const life = 2.2 + hash01(b.seed + j) * 1.2;
          const age = (a + hash01(b.seed + j * 3) * life) % life;
          if (age > a) continue;
          const kk = age / life;
          const x = c0[0] + nx * kk * 1.4 + back[0] * kk * s * 0.3 + (hash01(b.seed + j * 13) - 0.5) * r;
          const y = c0[1] + ny * kk * 1.4 + back[1] * kk * s * 0.3 - kk * s * 0.05;
          const rr = r * (0.9 + kk * 4.2);
          const lit = Math.max(0, 1 - kk * 2.5);
          g.globalAlpha = Math.min(1, (kk < 0.1 ? kk / 0.1 : 1 - (kk - 0.1) / 0.9) * 0.8 * strength);
          g.drawImage(smokeOf(1 + (j % 3), [Math.round(26 + 70 * lit), Math.round(22 + 26 * lit), Math.round(24 + 10 * lit)]), x - rr, y - rr, rr * 2, rr * 2);
        }
        g.globalAlpha = 1;
        g.save();
        g.globalCompositeOperation = "lighter";
        // The fire's light thrown on the hull round it.
        glow(g, sprite(DEEP), c0[0], c0[1], r * 3.2, 0.32 * strength * (0.85 + 0.15 * Math.sin(a * 11 + b.seed)));
        // Fire.
        const NF = b.lance ? 20 : 10;
        for (let j = 0; j < NF; j++) {
          if (!q(hash01(b.seed + j * 11 + 3))) continue;
          const life = 0.45 + hash01(b.seed + j * 5) * 0.35;
          const age = (a + hash01(b.seed + j * 17) * life) % life;
          const kk = age / life;
          const sway = Math.sin(a * 7 + j) * 0.3;
          const x = c0[0] + (nx * 0.9 + back[0] * r * 0.9) * kk + (hash01(b.seed + j * 23) - 0.5) * r * 0.9 + sway * r * 0.3;
          const y = c0[1] + (ny * 0.9 + back[1] * r * 0.9) * kk + (hash01(b.seed + j * 29) - 0.5) * r * 0.6 - kk * r * 0.4;
          const sz = r * (0.75 - kk * 0.4) * (b.lance ? 1.2 : 1);
          glow(g, sprite(kk < 0.3 ? HOT : kk < 0.65 ? FIRE : DEEP), x, y, sz, (1 - kk) * 0.9 * strength);
        }
        // Air venting out of the big breaches: pale vapour streaming off.
        if (b.lance && b.size > 0.9) {
          for (let j = 0; j < 8; j++) {
            if (!q(hash01(b.seed + j * 37))) continue;
            const life = 0.9;
            const age = (a + (j / 8) * life) % life;
            const kk = age / life;
            const x = c0[0] + nx * kk * 2.2 + back[0] * kk * r * 1.5;
            const y = c0[1] + ny * kk * 2.2 + back[1] * kk * r * 1.5;
            glow(g, sprite(VAPOUR), x, y, r * (0.3 + kk * 1.4), 0.22 * (1 - kk) * strength);
          }
        }
        // Now and then a spray of sparks.
        for (let j = 0; j < 6; j++) {
          const per = 0.8 + hash01(b.seed + j) * 0.9;
          const age = (a + hash01(b.seed + j * 41) * per) % per;
          if (age > 0.4) continue;
          const kk = age / 0.4;
          const an = hash01(b.seed + j * 43 + Math.floor((a + hash01(b.seed + j * 41) * per) / per)) * Math.PI * 2;
          const d = kk * r * 2.4;
          glow(g, sprite(HOT), c0[0] + Math.cos(an) * d + nx * kk, c0[1] + Math.sin(an) * d + ny * kk + kk * kk * r, Math.max(0.8, r * 0.08), (1 - kk) * 0.9 * strength);
        }
        g.restore();
      }

      /* ---- Engines: a glow at each drive mouth and a stream behind it (as the intro's, smaller). ---- */
      if (view) {
        g.save();
        g.globalCompositeOperation = "lighter";
        const spE = sprite(engine);
        const spOwn = sprite(own);
        const pw = Math.min(2.2, power);
        for (const [zi, nz] of model.nozzles.entries()) {
          const c0 = onShip(nz.p);
          const c1 = onShip([nz.p[0] - nz.r * (4 + 4 * pw), nz.p[1], nz.p[2]]);
          if (!c0 || !c1) continue;
          const flick = 0.9 + 0.06 * Math.sin(t * 43 + zi * 2.1) + 0.04 * Math.sin(t * 71 + zi);
          const rr = nz.r * c0[3];
          glow(g, spE, c0[0], c0[1], rr * (2 + 1.6 * pw) * flick, 0.35 + 0.25 * pw);
          glow(g, sprite(WHITE), c0[0], c0[1], rr * 0.9 * flick, Math.min(1, 0.5 * pw));
          const dx = c1[0] - c0[0];
          const dy = c1[1] - c0[1];
          const dl = Math.hypot(dx, dy) || 1;
          g.save();
          g.translate(c0[0] + dx * 0.45, c0[1] + dy * 0.45);
          g.rotate(Math.atan2(dy, dx));
          for (const [tex, wd, len, al] of [
            [spE, 1.4, 1.2, 0.35],
            [spOwn, 0.8, 0.9, 0.5],
            [sprite(WHITE), 0.4, 0.55, 0.7],
          ] as const) {
            g.globalAlpha = Math.min(1, al * pw * flick);
            g.drawImage(tex, (-dl * len) / 2, -rr * wd, dl * len, rr * wd * 2);
          }
          g.restore();
          for (let j = 0; j < 4; j++) {
            const d = (0.6 + j * 0.7) / (4 + 4 * pw);
            glow(g, sprite(WHITE), lerp(c0[0], c1[0], d), lerp(c0[1], c1[1], d), rr * (0.5 - j * 0.08) * flick, Math.min(1, pw * (0.6 - j * 0.12)));
          }
        }
        g.restore();
      }

      g.save();
      g.globalCompositeOperation = "lighter";

      /* ---- Evacuation craft, and the shot that takes one. ---- */
      const spOwn = sprite(own);
      const spWhite = sprite(WHITE);
      for (let c = 0; c < T.CRAFTS; c++) {
        const t0 = craftLaunch(c);
        const t1 = craftEnd(c);
        if (t < t0) continue;
        const from = at(craftFrom[c]!.u, craftFrom[c]!.v);
        const toP = onShip([-0.45 + (c % 6) * 0.5, -0.1, 1.76]);
        if (!toP) continue;
        const to: [number, number] = [toP[0], toP[1]];
        const ctl: [number, number] = [lerp(from[0], to[0], 0.2), Math.min(from[1], to[1]) - s * 0.1];
        const lost = c === T.CRAFT_LOST;
        const pathAt = (u: number): [number, number] => {
          const e = u * u * (3 - 2 * u);
          const a2 = 1 - e;
          return [a2 * a2 * from[0] + 2 * a2 * e * ctl[0] + e * e * to[0], a2 * a2 * from[1] + 2 * a2 * e * ctl[1] + e * e * to[1]];
        };
        const u = (t - t0) / T.CRAFT_FLY;
        const uEnd = (t1 - t0) / T.CRAFT_FLY;
        if (t < t1) {
          for (let j = 0; j < 9; j++) {
            const uu = u - j * 0.016;
            if (uu < 0) break;
            const [x, y] = pathAt(uu);
            glow(g, j ? spOwn : spWhite, x, y, s * (j ? 0.0045 : 0.007) * (1 - j / 10), j ? 0.5 * (1 - j / 9) : 0.95);
          }
          if (lost && t > t1 - 0.35) {
            // The bolt that reaches it: a hot head and a trail.
            const [x, y] = pathAt(u);
            const src = at(-0.1, -0.35);
            const bb = clamp01((t - (t1 - 0.35)) / 0.35);
            for (let j = 0; j < 14; j++) {
              const b2 = bb - j * 0.03;
              if (b2 < 0) break;
              glow(g, j ? sprite(HOSTILE) : spWhite, lerp(src[0], x, b2), lerp(src[1], y, b2), s * (j ? 0.012 : 0.008) * (1 - j / 15), (j ? 0.7 : 1) * (1 - j / 14));
            }
          }
        } else if (lost) {
          const [x, y] = pathAt(uEnd);
          burst(g, x, y, s * 0.05, t - t1, 900 + c);
        } else if (t < t1 + 0.3 && shipOn) {
          glow(g, spOwn, to[0], to[1], s * 0.014, (1 - (t - t1) / 0.3) * 0.8);
        }
      }

      /* ---- The attacks. ---- */
      WITHDRAW_HITS.forEach((hit, i) => {
        const a = t - hit.at;
        const spot = SPOTS[i]!;
        const dstP = onShip(spot.p);
        if (!dstP || a > 1.4) return;
        const dst: [number, number] = [dstP[0], dstP[1]];
        if (hit.kind === "lance") {
          const big = i === BREACH ? 1.5 : 1;
          const [u, v] = BATTERY[i]!;
          const [sx, sy] = at(u, v);
          // Before it fires: a targeting glint on the hull, and a faint thread of motes climbing to it.
          if (a < 0 && a > -T.LANCE_CHARGE) {
            const c = 1 + a / T.LANCE_CHARGE;
            const blink = 0.6 + 0.4 * Math.sin(t * 40);
            glow(g, sprite(HOSTILE), dst[0], dst[1], s * 0.02 * (1.6 - c * 0.6) * big, 0.6 * c * blink);
            glow(g, spWhite, dst[0], dst[1], s * 0.005 * big, 0.8 * c * blink);
            for (let j = 0; j < 4; j++) {
              const an = (j / 4) * Math.PI * 2 + t * 3;
              const rr = s * 0.05 * (1 - c) * big + s * 0.008;
              glow(g, sprite(HOSTILE), dst[0] + Math.cos(an) * rr, dst[1] + Math.sin(an) * rr, s * 0.004, 0.8 * c);
            }
            for (let j = 0; j < 16; j++) {
              const f = ((j / 16 + t * 1.4) % 1) * c;
              glow(g, sprite(HOSTILE), lerp(sx, dst[0], f), lerp(sy, dst[1], f), s * 0.003, 0.25 * c);
            }
          }
          // The lance: it reaches the hull in 0.06 s, burns 0.45 s, thins away.
          if (a >= -0.06 && a < 0.6) {
            const head = clamp01((a + 0.06) / 0.06);
            const ex = lerp(sx, dst[0], head);
            const ey = lerp(sy, dst[1], head);
            const life = a < 0.4 ? 1 : 1 - (a - 0.4) / 0.2;
            const pulse = 0.85 + 0.15 * Math.sin(t * 90);
            const dx = ex - sx;
            const dy = ey - sy;
            const len = Math.hypot(dx, dy) || 1;
            g.save();
            g.translate(sx, sy);
            g.rotate(Math.atan2(dy, dx));
            for (const [c, wd, al] of [
              [DEEP, 0.1, 0.55],
              [HOSTILE, 0.052, 0.8],
              [FIRE, 0.028, 0.95],
              [HOT, 0.011, 1],
            ] as const) {
              const ww = s * wd * big * life * pulse;
              g.globalAlpha = al * life;
              g.drawImage(beamOf(c), 0, -ww, len, ww * 2);
            }
            g.restore();
            // Particles racing up it, and two strands winding round it.
            const nx = -dy / len;
            const ny = dx / len;
            for (let j = 0; j < 40; j++) {
              if (!q(hash01(j * 3 + i))) continue;
              const f = (j / 40 + t * 3.2) % 1;
              if (f > head) continue;
              const off = (hash01(j * 7 + Math.floor(t * 30)) - 0.5) * s * 0.02 * big;
              glow(g, sprite(j % 2 ? HOT : EMBER), sx + dx * f + nx * off, sy + dy * f + ny * off, s * 0.004 * big, 0.8 * life);
            }
            for (const strand of [0, Math.PI]) {
              for (let j = 0; j < 30; j++) {
                const f = j / 30;
                if (f > head) break;
                const wv = Math.sin(f * 26 - t * 40 + strand) * s * 0.028 * big * life;
                glow(g, sprite(HOSTILE), sx + dx * f + nx * wv, sy + dy * f + ny * wv, s * 0.005 * big, 0.55 * life);
              }
            }
            // Where it bites: a white-hot splash spitting particles.
            if (head >= 1) {
              glow(g, sprite(HOSTILE), dst[0], dst[1], s * 0.09 * big * pulse, 0.6 * life);
              glow(g, spWhite, dst[0], dst[1], s * 0.03 * big * pulse, life);
              for (let j = 0; j < 18; j++) {
                const k2 = (t * 4 + hash01(j * 5 + i)) % 1;
                const an = hash01(j * 13 + i + Math.floor(t * 4 + hash01(j * 5 + i))) * Math.PI * 2;
                const d = k2 * s * 0.07 * big;
                glow(g, sprite(HOT), dst[0] + Math.cos(an) * d, dst[1] + Math.sin(an) * d, s * 0.003, (1 - k2) * life);
              }
            }
          }
          // Afterglow along the way it burned.
          if (a >= 0.6 && a < 1.4) {
            const f2 = 1 - (a - 0.6) / 0.8;
            for (let j = 0; j < 20; j++) {
              const f = hash01(j * 17 + i);
              const up = (a - 0.6) * s * 0.03;
              glow(g, sprite(EMBER), lerp(sx, dst[0], f) + (hash01(j * 3) - 0.5) * s * 0.02, lerp(sy, dst[1], f) - up * hash01(j), s * 0.004, 0.4 * f2);
            }
          }
        } else if (a < 0 && a > -T.BOLT_FLY) {
          // A seeker bolt: up from the planet's edge, a long arc over, then it dives onto the hull.
          const side = hash01(i * 7) < 0.5 ? -1 : 1;
          const src = at(side * (0.75 + hash01(i * 3) * 0.2), -0.55 - hash01(i * 11) * 0.2);
          const ctl: [number, number] = [lerp(src[0], dst[0], 0.5) + side * s * (0.25 + hash01(i * 5) * 0.2), Math.min(src[1], dst[1]) - s * (0.35 + hash01(i * 13) * 0.2)];
          const pathAt = (u: number): [number, number] => {
            const v2 = 1 - u;
            return [v2 * v2 * src[0] + 2 * v2 * u * ctl[0] + u * u * dst[0], v2 * v2 * src[1] + 2 * v2 * u * ctl[1] + u * u * dst[1]];
          };
          const u = Math.pow(1 + a / T.BOLT_FLY, 1.5);
          for (let j = 0; j < 24; j++) {
            const uu = u - j * 0.014;
            if (uu < 0) break;
            const [x, y] = pathAt(uu);
            const k2 = j / 24;
            glow(g, sprite(j < 4 ? HOT : j < 10 ? HOSTILE : DEEP), x, y, s * (0.011 - k2 * 0.008), 0.85 * (1 - k2));
          }
          // Sparks shed along the way.
          for (let j = 0; j < 10; j++) {
            const born = (j / 10) * u;
            const [x, y] = pathAt(born);
            const age = (u - born) * T.BOLT_FLY;
            if (age > 0.4) continue;
            const an = hash01(i * 31 + j) * Math.PI * 2;
            glow(g, sprite(EMBER), x + Math.cos(an) * age * s * 0.06, y + Math.sin(an) * age * s * 0.06 + age * age * s * 0.1, s * 0.003, (1 - age / 0.4) * 0.8);
          }
          const [hx, hy] = pathAt(u);
          glow(g, sprite(HOSTILE), hx, hy, s * 0.035, 0.6);
          glow(g, spWhite, hx, hy, s * 0.01, 1);
        }
      });

      /* ---- The blasts on the hull. ---- */
      BLASTS.forEach((b, bi) => {
        const a = t - b.at;
        if (a < 0 || a > 6) return;
        const now = onShip(b.spot.p);
        const W = blastWorld[bi]!;
        // Flash, fireball and smoke ride with the ship (the first moments); sparks and plates fly in the world.
        if (now && a < 2.2) burst(g, now[0], now[1], now[3] * b.spot.r * 2.8 * b.size + s * 0.02 * b.size, a, b.seed);
        // A ring of particles running out over the hull round the blow.
        if (a < 0.7) {
          const n = W.n;
          const u0: V3 = Math.abs(n[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0];
          const v0 = unit(cross(n, u0));
          const uu = unit(cross(v0, n));
          const rr = (0.3 + 3.2 * Math.pow(a / 0.7, 0.6)) * b.size;
          const N = Math.round(54 * (0.5 + quality * 0.5));
          for (let j = 0; j < N; j++) {
            const an = (j / N) * Math.PI * 2;
            const pr = P(add(W.p, add(mul(uu, Math.cos(an) * rr), mul(v0, Math.sin(an) * rr))));
            if (!pr) continue;
            glow(g, sprite(j % 3 ? FIRE : HOT), pr[0], pr[1], Math.max(1, pr[3] * 0.09 * b.size), (1 - a / 0.7) * 0.8);
          }
        }
        // Sparks: flung out, slowing.
        const NS = Math.round((b.lance ? 34 : 16) * (0.5 + quality * 0.5));
        for (let j = 0; j < NS; j++) {
          const life = 0.6 + hash01(b.seed + j * 3) * 0.9;
          if (a > life) continue;
          const dir = unit(add(mul(W.n, 0.6 + hash01(b.seed + j * 5)), [hash01(b.seed + j * 7) - 0.5, hash01(b.seed + j * 11) - 0.5, hash01(b.seed + j * 13) - 0.5]));
          const speed = (4 + hash01(b.seed + j * 17) * 9) * b.size;
          const go = (speed * (1 - Math.exp(-a * 2.5))) / 2.5;
          const p0 = P(add(W.p, mul(dir, go)));
          const p1 = P(add(W.p, mul(dir, Math.max(0, go - speed * 0.04))));
          if (!p0 || !p1) continue;
          const f = 1 - a / life;
          glow(g, sprite(f > 0.5 ? HOT : EMBER), p0[0], p0[1], Math.max(1.2, p0[3] * 0.06), f);
          glow(g, sprite(FIRE), (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, Math.max(1, p0[3] * 0.045), f * 0.6);
          glow(g, sprite(DEEP), p1[0], p1[1], Math.max(0.8, p0[3] * 0.035), f * 0.4);
        }
      });
      g.restore();

      // Smoke left hanging where the heavy blows were: it stays after the ship has gone (the aftermath).
      BLASTS.forEach((b, bi) => {
        const a = t - b.at;
        if (a < 0.5 || b.size < 0.6) return;
        const W = blastWorld[bi]!;
        for (let j = 0; j < 5; j++) {
          const k = clamp01((a - 0.5) / 7);
          const dir = unit(add(W.n, [hash01(b.seed + j * 3) - 0.5, hash01(b.seed + j * 5) - 0.3, hash01(b.seed + j * 7) - 0.5]));
          const pr = P(add(W.p, mul(dir, (0.6 + j * 0.35) * b.size + a * 0.25)));
          if (!pr) continue;
          const rr = pr[3] * (0.8 + 2.4 * Math.sqrt(k)) * b.size;
          g.globalAlpha = 0.28 * Math.min(1, (a - 0.5) * 2) * (1 - k);
          g.drawImage(smokeOf(1 + (j % 3), [44, 30, 30]), pr[0] - rr, pr[1] - rr, rr * 2, rr * 2);
        }
      });
      g.globalAlpha = 1;

      // Torn hull plates: dark chunks of armour, rim-lit by the burning world below, a hot torn edge
      // cooling, a thread of smoke; they stay and drift (the wreckage of the aftermath).
      BLASTS.forEach((b, bi) => {
        const a = t - b.at;
        if (a < 0) return;
        const W = blastWorld[bi]!;
        const NP = b.lance ? (bi === BREACH ? 9 : 5) : b.size > 0.5 ? 2 : 1;
        for (let j = 0; j < NP; j++) {
          if (!q(hash01(b.seed + j * 59))) continue;
          const dir = unit(add(mul(W.n, 0.8 + hash01(b.seed + j * 61)), [hash01(b.seed + j * 67) - 0.5, hash01(b.seed + j * 71) - 0.3, hash01(b.seed + j * 73) - 0.5]));
          const speed = (1.6 + hash01(b.seed + j * 79) * 2.6) * Math.min(1.3, b.size + 0.3);
          const go = (speed * (1 - Math.exp(-a * 1.4))) / 1.4 + a * 0.08;
          const pr = P(add(W.p, mul(dir, go)));
          if (!pr || pr[0] < -w * 0.2 || pr[0] > w * 1.2 || pr[1] < -h * 0.2 || pr[1] > h * 1.2) continue;
          const size = Math.max(2.5, pr[3] * (0.1 + hash01(b.seed + j * 83) * 0.16) * Math.min(1.5, b.size + 0.5));
          const spin = a * (0.8 + hash01(b.seed + j * 89) * 2.4) * (j % 2 ? 1 : -1) + j;
          const heat = Math.exp(-a * 0.6);
          // Its smoke thread, back the way it came.
          g.save();
          g.globalCompositeOperation = "lighter";
          for (let m = 1; m <= 5; m++) {
            const back2 = P(add(W.p, mul(dir, Math.max(0, go - m * 0.18 * speed * Math.exp(-a * 1.4) - m * 0.05))));
            if (!back2) continue;
            glow(g, sprite(heat > 0.4 ? FIRE : DEEP), back2[0], back2[1], size * (0.5 + m * 0.12), 0.22 * heat * (1 - m / 6));
          }
          g.restore();
          plate(g, pr[0], pr[1], size, spin, b.seed + j, heat, clamp01(a / 0.05));
        }
      });

      /** A chunk of torn armour: dark metal in shadow, a warm rim where the burning world lights it, its torn edge glowing while hot. */
      function plate(g: CanvasRenderingContext2D, x: number, y: number, size: number, spin: number, seed: number, heat: number, alpha: number): void {
        g.save();
        g.translate(x, y);
        g.rotate(spin);
        const squash = 0.45 + 0.55 * Math.abs(Math.cos(spin * 0.7 + seed));
        g.scale(1, squash);
        g.globalAlpha = alpha;
        const shape = new Path2D();
        const N = 7;
        for (let i = 0; i < N; i++) {
          const an = (i / N) * Math.PI * 2;
          const rr = size * (0.5 + hash01(seed * 7 + i) * 0.55);
          const px = Math.cos(an) * rr * 1.3;
          const py = Math.sin(an) * rr * 0.8;
          if (i) shape.lineTo(px, py);
          else shape.moveTo(px, py);
        }
        shape.closePath();
        // The metal: dark, a little lighter on the side towards the far sun.
        const lit = 0.5 + 0.5 * Math.cos(spin + seed);
        const gr = g.createLinearGradient(-size, -size, size, size);
        gr.addColorStop(0, `rgb(${Math.round(42 + 46 * lit)},${Math.round(45 + 46 * lit)},${Math.round(54 + 48 * lit)})`);
        gr.addColorStop(0.55, "rgb(20,21,26)");
        gr.addColorStop(1, "rgb(12,12,15)");
        g.fillStyle = gr;
        g.fill(shape);
        g.clip(shape);
        g.globalCompositeOperation = "lighter";
        // The planet's crimson light on its lower rim, and the heat of the torn edge.
        const rimDir = -spin + Math.PI / 2;
        const rx = Math.cos(rimDir) * size;
        const ry = (Math.sin(rimDir) * size) / squash;
        const rim = g.createRadialGradient(rx, ry, 0, rx, ry, size * 1.4);
        rim.addColorStop(0, `rgba(255,96,60,${0.35 + 0.25 * burn})`);
        rim.addColorStop(1, "rgba(255,96,60,0)");
        g.fillStyle = rim;
        g.fillRect(-size * 2, -size * 2, size * 4, size * 4);
        if (heat > 0.03) {
          const hx = size * 1.1;
          const hot = g.createRadialGradient(hx, 0, 0, hx, 0, size * 1.2);
          hot.addColorStop(0, `rgba(255,${Math.round(120 + 100 * heat)},${Math.round(60 + 80 * heat)},${0.9 * heat})`);
          hot.addColorStop(1, "rgba(255,80,30,0)");
          g.fillStyle = hot;
          g.fillRect(-size * 2, -size * 2, size * 4, size * 4);
        }
        g.restore();
        if (heat > 0.05) {
          g.save();
          g.globalCompositeOperation = "lighter";
          const ex = x + Math.cos(spin) * size * 1.1;
          const ey = y + Math.sin(spin) * size * 1.1 * squash;
          glow(g, sprite(heat > 0.5 ? EMBER : DEEP), ex, ey, size * 0.8, heat * 0.8 * alpha);
          g.restore();
        }
      }
      /* ---- The jump: light gathering at the prow, the flash, the streak and the ring. ---- */
      g.save();
      g.globalCompositeOperation = "lighter";
      const prowP = P(toWorld(poseAt(Math.min(t, T.JUMP_AT)), [9.6, 0.1, 0]));
      if (prowP) {
        const prow: [number, number] = [prowP[0], prowP[1]];
        const L = s * 0.5;
        if (charge > 0 && t < T.JUMP_AT) {
          for (let j = 0; j < 110; j++) {
            if (!q(hash01(j * 29 + 1))) continue;
            const rate = 0.9 + hash01(j * 3) * 0.8;
            const age = ((t - T.CHARGE_AT) * rate + hash01(j * 5)) % 1;
            const an = hash01(j * 7) * Math.PI * 2 + age * 2.2;
            const r = L * (0.12 + hash01(j * 11) * 0.45) * (1 - age);
            glow(g, sprite(j % 3 ? own : own2), prow[0] + Math.cos(an) * r, prow[1] + Math.sin(an) * r * 0.7, s * 0.0045, charge * Math.sin(age * Math.PI) * 0.9);
          }
          glow(g, spWhite, prow[0], prow[1], L * 0.06 * (0.5 + charge * 1.5), 0.5 + charge * 0.5);
          glow(g, spOwn, prow[0], prow[1], L * 0.2 * charge, 0.6 * charge);
          for (let j = 0; j < 3; j++) {
            const ph = (t * 1.6 + j / 3) % 1;
            const rr = L * 0.25 * (1 - ph) * charge;
            for (let m = 0; m < 24; m++) {
              const an = (m / 24) * Math.PI * 2;
              glow(g, spOwn, prow[0] + Math.cos(an) * rr * 0.4, prow[1] + Math.sin(an) * rr, s * 0.003, ph * charge * 0.6);
            }
          }
        }
        if (t >= T.JUMP_AT) {
          const b = (t - T.JUMP_AT) / 1.8;
          if (b < 1) {
            // The streak to where it went.
            // Towards where it went (far ahead along its course).
            const gone = P(toWorld(poseAt(T.JUMP_AT), [400, 0.1, 0])) ?? [prow[0] + w, prow[1], 1, 1];
            const dx = gone[0] - prow[0];
            const dy = gone[1] - prow[1];
            const len = Math.max(w * 0.6, Math.hypot(dx, dy));
            g.save();
            g.translate(prow[0] - (len * 0.1 * dx) / (Math.hypot(dx, dy) || 1), prow[1] - (len * 0.1 * dy) / (Math.hypot(dx, dy) || 1));
            g.rotate(Math.atan2(dy, dx));
            for (const [c, wd, al] of [
              [own, 0.04, 0.6],
              [WHITE, 0.012, 1],
            ] as const) {
              g.globalAlpha = al * (1 - b);
              const ww = s * wd * (1 - b);
              g.drawImage(beamOf(c), 0, -ww, len * 1.2, ww * 2);
            }
            g.restore();
            const rr = L * (0.2 + b * 1.9);
            for (let j = 0; j < 180; j++) {
              if (!q(hash01(j * 31))) continue;
              const an = (j / 180) * Math.PI * 2 + hash01(j) * 0.05;
              const jr = rr * (0.94 + hash01(j * 3 + 1) * 0.12);
              glow(g, j % 5 ? spOwn : spWhite, prow[0] + Math.cos(an) * jr * 0.35, prow[1] + Math.sin(an) * jr, s * 0.006 * (1 - b * 0.5), (1 - b) * 0.55);
              // A soft haze of the ring under the particles, and a second ring a little behind it.
              if (j % 3 === 0) {
                glow(g, spOwn, prow[0] + Math.cos(an) * jr * 0.35, prow[1] + Math.sin(an) * jr, s * 0.03, (1 - b) * 0.12);
                glow(g, sprite(own2), prow[0] + Math.cos(an) * jr * 0.22 - s * 0.03 * b, prow[1] + Math.sin(an) * jr * 0.7, s * 0.005, (1 - b) * 0.35);
              }
            }
            // The flare where it tore away.
            glow(g, spWhite, prow[0], prow[1], s * 0.08 * (1 - b), 1 - b);
            glow(g, spOwn, prow[0], prow[1], rr * 0.5, (1 - b) * 0.25);
          }
        }
      }
      g.restore();

      g.restore(); // the shake

      // Every blow lights the whole picture for an instant; the jump whites it out.
      let flash = 0;
      for (const b of BLASTS) {
        const a = t - b.at;
        if (a >= 0 && a < 0.28) flash += (b.lance ? 0.2 : 0.08) * b.size * Math.pow(1 - a / 0.28, 2);
      }
      if (flash > 0.002) {
        g.save();
        g.globalCompositeOperation = "lighter";
        g.fillStyle = `rgba(255,190,140,${Math.min(0.5, flash)})`;
        g.fillRect(0, 0, w, h);
        g.restore();
      }
      if (t >= T.JUMP_AT && t < T.JUMP_AT + 0.45) {
        g.fillStyle = `rgba(255,255,255,${0.6 * (1 - (t - T.JUMP_AT) / 0.45)})`;
        g.fillRect(0, 0, w, h);
      }
      vignette(g, w, h, 0.65);
      grain(g, w, h, t, 0.1);
    },
  };

  /**
   * One explosion at a point of the picture, `a` seconds after it went off: a white flash, a fireball
   * in lobes turning from white-hot to orange to deep red, then dark smoke lit from below; R its size.
   */
  function burst(g: CanvasRenderingContext2D, x: number, y: number, R: number, a: number, seed: number): void {
    if (a < 0 || a > 2) return;
    g.save();
    // Smoke, behind the fire (drawn normally: it darkens what is behind it).
    g.globalCompositeOperation = "source-over";
    for (let j = 0; j < 6; j++) {
      const t0 = 0.12 + j * 0.03;
      if (a < t0) continue;
      const k = (a - t0) / (2 - t0);
      const an = hash01(seed + j * 7) * Math.PI * 2;
      const d = R * (0.3 + 0.9 * Math.sqrt(k));
      const rr = R * (0.5 + 1.1 * Math.sqrt(k));
      const lit = Math.max(0, 1 - k * 3);
      g.globalAlpha = 0.6 * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
      g.drawImage(smokeOf(1 + (j % 3), [Math.round(30 + 110 * lit), Math.round(24 + 40 * lit), Math.round(24 + 12 * lit)]), x + Math.cos(an) * d - rr, y + Math.sin(an) * d - rr - k * R * 0.3, rr * 2, rr * 2);
    }
    g.globalCompositeOperation = "lighter";
    // The fireball's lobes.
    for (let j = 0; j < 7; j++) {
      const an = hash01(seed + j * 13) * Math.PI * 2;
      const grow = 1 - Math.exp(-a * 7);
      const d = R * 0.45 * grow * (0.4 + hash01(seed + j * 3));
      const rr = R * (0.35 + 0.5 * grow) * (0.6 + hash01(seed + j * 5) * 0.6);
      const life = clamp01(1 - a / (0.7 + hash01(seed + j) * 0.5));
      if (life <= 0) continue;
      const c: C3 = a < 0.12 ? HOT : a < 0.35 ? FIRE : DEEP;
      glow(g, sprite(c), x + Math.cos(an) * d, y + Math.sin(an) * d - a * R * 0.2, rr, life * 0.85);
    }
    // The flash.
    if (a < 0.2) {
      const f = 1 - a / 0.2;
      glow(g, sprite(WHITE), x, y, R * (0.9 + a * 4), f);
      glow(g, sprite(HOT), x, y, R * 2.4, f * 0.6);
    }
    g.restore();
  }
}
