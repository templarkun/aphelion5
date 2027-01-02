/**
 * Void Seal (designer 2026-12-05: "Create another spectacular end-of-campaign victory outro animation ...
 * Put more effort into creating both and be ambitious."), a victory outro: the Campaign's briefing says
 * "The Field went dark"; here the darkness is a void in space that has swallowed the starlight, and the
 * Flagship seals it.
 *
 * Act 1 "The Dark Field": a dark cloud with no stars in it, an ink blot with torn, wispy edges (baked
 * once from warped noise), turning slowly; the starlight round it is bent into arcs (a real lens: every
 * star is drawn where its light would be bent to), its ragged edge smoulders crimson, embers flake off
 * it, dust spirals in. The camera tilts down and the Flagship (the intro's capital ship, a lit solid)
 * glides into the picture below it, facing it, rim-lit by it. Act 2 "Anchors": one seal anchor per
 * mission won leaves the Flagship's spine on a trail of the Company's particles, curls round and strikes
 * the void's edge (a flash, a ring of sparks; its mission tag beside it); threads of light run round the
 * edge from anchor to anchor. Act 3 "The Weave": threads shoot inwards from knot to knot and weave an
 * uneven web of triangles over the dark (relay knots flare as each thread reaches them); the net
 * draws the void closed in two heavy pulls, the threads thrum, the edge heats from crimson to white; the
 * spinal lance charges at the bow (particles drawn in, arcs on the hull, the engines dim). Act 4
 * "Collapse": the lance fires; the void collapses to a point, spinning, and everything near it spirals
 * in; a held breath: only a ring of bent starlight round a black pupil; then the release: a white flash,
 * a ring of particles out through the camera, the picture shakes, and every swallowed star comes back as
 * the ring passes it, while the nebula the dark had hidden lights up behind. Act 5 "Light
 * returns": a ring of light where the void was with a newborn star in it, one beacon of the seal per
 * mission won round it, the camera drifts back while the Debrief slides in.
 *
 * Plain 2D canvas (no WebGL), the ship by intro2's renderer. Generic: the Company lends its colours (the
 * anchors, threads, lance, the shock ring, the nebula's light); any Company, any Campaign. Everything is
 * worked out from the film time alone (a skip, a still). The void and the far sky's haze are baked once
 * when the film starts (about a tenth of a second); the nebula a few rows per picture through acts 1-3.
 * Screen only.
 */

import { titleFont } from "../../../fonts.js";
import { createRenderer, type Lights, type Pose } from "../../../briefing/styles/intro2/mesh.js";
import { buildShip } from "../../../briefing/styles/intro2/ship.js";
import { add, cross, mul, sub, unit, type V3 } from "../../../briefing/styles/intro2/math3.js";
import { noise3 } from "../../../noise.js";
import type { CampaignStats, CompanyTheme } from "../../types.js";
import { frameOf, glow, grain, lerp, rgba, rgbOf, smooth, sprite, vignette, type LossScene } from "../../loss/kit.js";
import { anchorCount, anchorTimes, beaconTimes, hash01, hiddenStar, netOf, netPoints, rimPins, sealWave, starReturns, VOID, voidPull, voidShake, voidSize, voidTurn } from "../timeline.js";

const T = VOID;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
type C3 = [number, number, number];

const WHITE: C3 = [255, 255, 255];
const CRIMSON: C3 = [214, 34, 60];
const DEEP: C3 = [92, 10, 36];
const VIOLET: C3 = [118, 42, 186];
const EMBER: C3 = [255, 112, 44];
const HOT: C3 = [255, 200, 150];
const STARS: C3[] = [
  [226, 232, 255],
  [176, 202, 255],
  [255, 226, 192],
];

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const mix = (a: C3, b: C3, k: number): C3 => [Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k))];
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/** The rim's colour as it heats, 0 (crimson) .. 1 (white). */
function heatColour(h: number): C3 {
  if (h < 0.4) return mix(CRIMSON, EMBER, h / 0.4);
  if (h < 0.75) return mix(EMBER, HOT, (h - 0.4) / 0.35);
  return mix(HOT, WHITE, (h - 0.75) / 0.25);
}

/** The camera: where it stands and looks (the ship's frame at rest), and the picture. */
interface Cam {
  pos: V3;
  r: V3;
  d: V3;
  f: V3;
  focal: number;
  cx: number;
  cy: number;
}
function lookAt(pos: V3, target: V3, rollDeg: number): { r: V3; d: V3; f: V3 } {
  const f = unit(sub(target, pos));
  const r0 = unit(cross(f, [0, 1, 0]));
  const d0 = mul(cross(r0, f), -1);
  const g = rollDeg * DEG;
  return { f, r: add(mul(r0, Math.cos(g)), mul(d0, Math.sin(g))), d: add(mul(r0, -Math.sin(g)), mul(d0, Math.cos(g))) };
}
function project(c: Cam, p: V3): [number, number, number] | undefined {
  const q = sub(p, c.pos);
  const z = q[0] * c.f[0] + q[1] * c.f[1] + q[2] * c.f[2];
  if (z < 0.2) return undefined;
  return [c.cx + (c.focal * (q[0] * c.r[0] + q[1] * c.r[1] + q[2] * c.r[2])) / z, c.cy + (c.focal * (q[0] * c.d[0] + q[1] * c.d[1] + q[2] * c.d[2])) / z, z];
}

/** Where the void lies from the ship (very far: only the camera's turn moves it in the picture). */
const VOID_DIR: V3 = unit([0.9892, -0.0637, -0.132]);
/** The camera: where it stands and what it looks at, at the start, settled, pushed in (act 3), drifted back (act 5). */
const CAM_POS: V3[] = [
  [-30, 10, 12.6],
  [-24, 8.2, 10.2],
  [-42, 14, 17.5],
];
const CAM_AIM: V3[] = [
  [29.5, 10.9, 4.7],
  [9.0, 4.7, 5.2],
  [15.0, 2.9, 2.8],
  [-3.0, 8.7, 10.1],
];
/** The spinal lance's mouth on the bow, and the anchors' launch rails on the spine (the ship's own frame). */
const PROW: V3 = [9.6, 0.1, 0];
const BAYS: V3[] = Array.from({ length: 12 }, (_, k) => [3.1 - Math.floor(k / 2) * 0.62, 0.95, (k % 2 ? -1 : 1) * 0.4] as V3);

/** How the ship lurches after a blow, 0 -> 1 at 1/6 s -> dying away. */
const lurch = (a: number): number => (a <= 0 ? 0 : a * 6 * Math.exp(1 - a * 6));

/** A soft cross-section for beams and rays: bright in the middle, soft at both edges (stretched along). */
const sections = new Map<string, HTMLCanvasElement>();
function sectionOf(c: C3): HTMLCanvasElement {
  const key = c.join(",");
  let s = sections.get(key);
  if (s) return s;
  s = document.createElement("canvas");
  s.width = 8;
  s.height = 64;
  const g = s.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, rgba(c, 0));
  grd.addColorStop(0.28, rgba(c, 0.3));
  grd.addColorStop(0.5, rgba(c, 1));
  grd.addColorStop(0.72, rgba(c, 0.3));
  grd.addColorStop(1, rgba(c, 0));
  g.fillStyle = grd;
  g.fillRect(0, 0, 8, 64);
  sections.set(key, s);
  return s;
}
/** A soft streak, fading at both ends (the anchors' turning rays). */
const streaks = new Map<string, HTMLCanvasElement>();
function streakOf(c: C3): HTMLCanvasElement {
  const key = c.join(",");
  let s = streaks.get(key);
  if (s) return s;
  s = document.createElement("canvas");
  s.width = 256;
  s.height = 32;
  const g = s.getContext("2d")!;
  const gx = g.createLinearGradient(0, 0, 256, 0);
  gx.addColorStop(0, rgba(c, 0));
  gx.addColorStop(0.5, rgba(c, 1));
  gx.addColorStop(1, rgba(c, 0));
  g.fillStyle = gx;
  g.fillRect(0, 0, 256, 32);
  g.globalCompositeOperation = "destination-in";
  const gy = g.createLinearGradient(0, 0, 0, 32);
  gy.addColorStop(0, "rgba(0,0,0,0)");
  gy.addColorStop(0.5, "rgba(0,0,0,1)");
  gy.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gy;
  g.fillRect(0, 0, 256, 32);
  streaks.set(key, s);
  return s;
}
/** A streak laid from (x0, y0) to (x1, y1), w thick. */
function lay(g: CanvasRenderingContext2D, img: HTMLCanvasElement, x0: number, y0: number, x1: number, y1: number, w: number, alpha: number): void {
  if (alpha <= 0.004 || w <= 0.1) return;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  if (L < 0.5) return;
  g.save();
  g.translate(x0, y0);
  g.rotate(Math.atan2(dy, dx));
  g.globalAlpha = Math.min(1, alpha);
  g.drawImage(img, 0, -w / 2, L, w);
  g.restore();
}

/** The far sky's haze (unresolved stars and dust), in the picture's size units round the void: left, top, width, height. */
const HAZE = { u0: -3.2, v0: -2.2, uw: 6.4, vh: 4.4, w: 224, h: 154 };
let hazeBaked: HTMLCanvasElement | undefined;
/** A faint band of far starlight across the sky, mottled, cut by dust lanes: the void shows as a hole in it. */
function bakeHaze(): HTMLCanvasElement {
  if (hazeBaked) return hazeBaked;
  const c = document.createElement("canvas");
  c.width = HAZE.w;
  c.height = HAZE.h;
  const d = c.getContext("2d")!.createImageData(HAZE.w, HAZE.h);
  const fbm = (x: number, y: number, z: number, oct: number): number => {
    let v = 0;
    let a = 0.5;
    let f = 1;
    for (let o = 0; o < oct; o++) {
      v += a * noise3(x * f, y * f, z + o * 3.7);
      f *= 2.05;
      a *= 0.5;
    }
    return v;
  };
  for (let py = 0; py < HAZE.h; py++)
    for (let px = 0; px < HAZE.w; px++) {
      const u = HAZE.u0 + ((px + 0.5) / HAZE.w) * HAZE.uw;
      const v = HAZE.v0 + ((py + 0.5) / HAZE.h) * HAZE.vh;
      // The band runs corner to corner, a little bent.
      const across = (v * 0.93 + u * 0.36 - 0.15 + 0.2 * fbm(u * 0.4, 0, 2.2, 2)) / 0.75;
      const band = Math.exp(-across * across);
      const mottle = 0.5 + 0.9 * fbm(u * 1.3, v * 1.3, 4.4, 4);
      const lane = 1 - 0.8 * clamp01((fbm(u * 2.1 + 3, v * 2.1, 8.8, 4) - 0.02) / 0.2);
      const k = clamp01(band * mottle * lane) * 0.9 + 0.08 * clamp01(mottle);
      const warm = clamp01(0.5 + fbm(u * 0.8, v * 0.8, 12.5, 2) * 1.5);
      const col = mix([120, 132, 170], [176, 140, 118], warm);
      const i = (py * HAZE.w + px) * 4;
      d.data[i] = col[0];
      d.data[i + 1] = col[1];
      d.data[i + 2] = col[2];
      d.data[i + 3] = Math.round(255 * clamp01(k));
    }
  c.getContext("2d")!.putImageData(d, 0, 0);
  hazeBaked = c;
  return c;
}

/** The void's texture: how far it reaches (in units of its rim's mean radius) and how fine it is baked. */
const EXT = 1.75;
const BAKE = 288;
/** The rim's radius round the void (120 angles, in units of the mean), read off the baked cloud. */
const PROFILE_N = 120;
interface VoidBake {
  /** The dark itself: near black with faint crimson and violet ink inside, its alpha the darkness (wispy at the edge). */
  ink: HTMLCanvasElement;
  /** The edge smouldering, two flickers of it, and the white-hot edge (drawn "lighter", crossfaded). */
  edgeA: HTMLCanvasElement;
  edgeB: HTMLCanvasElement;
  hot: HTMLCanvasElement;
  profile: Float32Array;
  /** The rim's mean radius in the texture's own units (the texture spans -EXT .. EXT of them). */
  mean: number;
}
let baked: VoidBake | undefined;
/**
 * Bake the void once (about 1.5 million noise samples, under a tenth of a second): an ink blot of warped
 * noise, dark filaments torn off it, faint ink inside; the band of its edge in crimson (two flickers) and
 * white-hot; and its rim's radius at every angle (where the main body's darkness is a half).
 */
function bakeVoid(): VoidBake {
  if (baked) return baked;
  const N = BAKE;
  const mk = () => {
    const c = document.createElement("canvas");
    c.width = c.height = N;
    return c;
  };
  const ink = mk();
  const edgeA = mk();
  const edgeB = mk();
  const hot = mk();
  const dI = ink.getContext("2d")!.createImageData(N, N);
  const dA = edgeA.getContext("2d")!.createImageData(N, N);
  const dB = edgeB.getContext("2d")!.createImageData(N, N);
  const dH = hot.getContext("2d")!.createImageData(N, N);
  const fbm = (x: number, y: number, z: number, oct: number): number => {
    let v = 0;
    let a = 0.5;
    let f = 1;
    for (let o = 0; o < oct; o++) {
      v += a * noise3(x * f, y * f, z + o * 3.7);
      f *= 2.07;
      a *= 0.5;
    }
    return v;
  };
  /** The main body's reach at a point: its distance over the blot's ragged radius there (1 = the rim). */
  const reach = (x: number, y: number, wx: number, wy: number): number => {
    const big = fbm(x * 0.55 + wx * 0.7, y * 0.55 + wy * 0.7, 3.3, 3);
    const mid = fbm(x * 1.4 + wx * 0.8, y * 1.4 + wy * 0.8, 6.6, 2);
    return Math.hypot(x, y) / (1 + 0.62 * big + 0.16 * mid);
  };
  const warpAt = (x: number, y: number): [number, number] => [fbm(x * 1.1, y * 1.1, 1.3, 2), fbm(x * 1.1 + 5.2, y * 1.1 - 2.1, 7.1, 2)];
  const sm = (a: number, b: number, x: number): number => {
    const k = clamp01((x - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const x = ((px + 0.5) / N - 0.5) * 2 * EXT;
      const y = ((py + 0.5) / N - 0.5) * 2 * EXT;
      const [wx, wy] = warpAt(x, y);
      const e = reach(x, y, wx, wy);
      const i = (py * N + px) * 4;
      if (e > 1.75) continue;
      const fine = fbm(x * 3.1 + wx * 1.6, y * 3.1 + wy * 1.6, 11.1, 3);
      const fine2 = fbm(x * 3.3 - wy * 1.4, y * 3.3 + wx * 1.4, 17.9, 3);
      const fil = fbm(x * 2.3 + wx * 2.4, y * 2.3 + wy * 2.4, 21.7, 3);
      // Which stretches of the edge are lit (from behind) and which stay dark: the rim is never a whole ring.
      const lit = 0.12 + 0.88 * sm(-0.12, 0.3, fbm(x * 0.8 + 9.1, y * 0.8 - 4.3, 31.3, 2));
      // The body, its edge chewed by the fine noise; filaments of dark torn off it.
      const body = 1 - sm(0.8, 1.06 + 0.16 * fine, e);
      const tendril = sm(0.06, 0.2, fil) * (1 - sm(1.02, 1.6, e)) * 0.85;
      const dark = Math.max(body, tendril * (0.55 + 0.45 * sm(-0.2, 0.25, fine)));
      // Ink inside: faint crimson and violet smoke, deeper towards the heart.
      const smoke = clamp01(0.5 + fine2 * 1.3) * (1 - sm(0.2, 0.95, e) * 0.6) * body;
      const vi = clamp01(0.5 + fil * 1.6);
      dI.data[i] = Math.round(3 + 16 * smoke * (1 - vi * 0.5));
      dI.data[i + 1] = Math.round(1 + 2 * smoke);
      dI.data[i + 2] = Math.round(5 + 14 * smoke * (0.4 + vi));
      dI.data[i + 3] = Math.round(255 * clamp01(dark * 1.04));
      // The edge: a narrow band at the rim, broken where the fine noise is low, a faint glow outside it and along the filaments.
      const band = Math.exp(-(((e - 0.96 - 0.08 * fine) / (0.045 + 0.05 * sm(-0.3, 0.3, fil))) ** 2)) * lit;
      const halo = (0.2 * Math.exp(-(((e - 1.1) / 0.22) ** 2)) + 0.18 * tendril * Math.exp(-(((e - 1.2) / 0.25) ** 2))) * (0.3 + 0.7 * lit);
      const flick = (f: number) => clamp01(band * (0.25 + 1.05 * sm(-0.25, 0.3, f)) + halo);
      const a1 = flick(fine);
      const a2 = flick(fine2);
      const hb = Math.exp(-(((e - 0.95 - 0.04 * fine) / 0.05) ** 2)) * (0.5 + 0.5 * sm(-0.3, 0.2, fine)) * (0.35 + 0.65 * lit) + halo * 0.5;
      const put = (d: ImageData, a: number, c: C3) => {
        d.data[i] = c[0];
        d.data[i + 1] = c[1];
        d.data[i + 2] = c[2];
        d.data[i + 3] = Math.round(255 * clamp01(a));
      };
      put(dA, a1, band > 0.35 ? mix(CRIMSON, EMBER, clamp01((band - 0.35) * 1.2) * (0.5 + 0.5 * fine)) : mix(DEEP, CRIMSON, band / 0.35));
      put(dB, a2, band > 0.35 ? mix(CRIMSON, EMBER, clamp01((band - 0.35) * 1.2) * (0.5 + 0.5 * fine2)) : mix(DEEP, CRIMSON, band / 0.35));
      put(dH, hb, mix(HOT, WHITE, clamp01(hb)));
    }
  }
  ink.getContext("2d")!.putImageData(dI, 0, 0);
  edgeA.getContext("2d")!.putImageData(dA, 0, 0);
  edgeB.getContext("2d")!.putImageData(dB, 0, 0);
  hot.getContext("2d")!.putImageData(dH, 0, 0);
  // The rim at each angle: where the body's reach crosses 1 (marching out from the heart).
  const profile = new Float32Array(PROFILE_N);
  for (let k = 0; k < PROFILE_N; k++) {
    const a = (k / PROFILE_N) * TAU;
    let r = 0.4;
    for (; r < 1.7; r += 0.01) {
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      const [wx, wy] = warpAt(x, y);
      if (reach(x, y, wx, wy) >= 0.98) break;
    }
    profile[k] = r;
  }
  // In units of its mean, so R is the void's mean radius.
  let mean = 0;
  for (const r of profile) mean += r;
  mean /= PROFILE_N;
  for (let k = 0; k < PROFILE_N; k++) profile[k] = profile[k]! / mean;
  baked = { ink, edgeA, edgeB, hot, profile, mean };
  return baked;
}

export function createVoidSealScene({ theme, stats }: { theme: CompanyTheme; stats: CampaignStats }): LossScene {
  const own = rgbOf(theme.primary);
  const own2 = rgbOf(theme.secondary);
  const glowC = rgbOf(theme.glow);
  const missions = stats.missions.length ? stats.missions : [{ id: "", label: "", tag: "", threat: ["A"] }];
  const n = missions.length;
  const nA = anchorCount(n);
  const m = netPoints(n);
  const net = netOf(n);
  const threads = net.threads;
  const bow = threads.map((_, i) => (hash01(i * 37 + 4401) - 0.5) * 0.06);
  const launches = anchorTimes(n);
  const beacons = beaconTimes(n);
  const returns = starReturns();
  const { order, at: pinAt } = rimPins(n);
  const anchorOf = new Map(order.slice(0, nA).map((j, k) => [j, k]));
  const bake = bakeVoid();
  const haze = bakeHaze();
  const model = buildShip();
  const drawShip = createRenderer(model);

  // The stars the dark has left, in the picture's size units round the void's middle; they drift slowly across it.
  const sky = Array.from({ length: 2500 }, (_, k) => ({
    u: (hash01(k * 3 + 1) - 0.5) * 5.6,
    v: (hash01(k * 5 + 2) - 0.36) * 4.4,
    b: Math.pow(hash01(k * 7 + 3), 3),
    c: hash01(k * 11 + 4) < 0.6 ? 0 : hash01(k * 11 + 4) < 0.85 ? 1 : 2,
    tw: hash01(k * 13 + 5) * TAU,
    rank: hash01(k * 17 + 6),
  }));
  const lost = Array.from({ length: T.HIDDEN }, (_, k) => {
    const p = hiddenStar(k);
    return { u: p.u, v: p.v, b: Math.pow(hash01(k * 19 + 7), 2.4), c: hash01(k * 23 + 8) < 0.55 ? 0 : hash01(k * 23 + 8) < 0.85 ? 1 : 2, tw: hash01(k * 29 + 9) * TAU, rank: hash01(k * 31 + 10), at: returns[k]! };
  });
  // Embers flaking off the edge; dust spiralling in; the collapse's inrush; the shock ring; the ring of light after.
  const embers = Array.from({ length: 300 }, (_, k) => ({ a: hash01(k * 59 + 1) * TAU, drift: (hash01(k * 61 + 2) - 0.5) * 0.5, life: 1.6 + hash01(k * 67 + 3) * 2.4, ph: hash01(k * 71 + 4), size: 0.4 + hash01(k * 73 + 5), out: 0.05 + hash01(k * 79 + 6) * 0.22, rank: hash01(k * 83 + 7) }));
  const infall = Array.from({ length: 180 }, (_, k) => ({ arm: k % 3, ph: hash01(k * 103 + 1), off: (hash01(k * 107 + 2) - 0.5) * 0.25, rank: hash01(k * 109 + 3) }));
  const inrush = Array.from({ length: 260 }, (_, k) => ({ a: hash01(k * 113 + 1) * TAU, r: 0.18 + Math.pow(hash01(k * 127 + 2), 0.8) * 0.75, delay: hash01(k * 131 + 3) * 0.35, c: k % 4, rank: hash01(k * 137 + 4) }));
  const ringDots = Array.from({ length: 900 }, (_, k) => ({ a: hash01(k * 139 + 1) * TAU, speed: 0.84 + Math.pow(hash01(k * 151 + 3), 0.6) * 0.2, wob: hash01(k * 149 + 2) * TAU, c: k % 3, size: 0.5 + hash01(k * 153 + 5), rank: hash01(k * 157 + 4) }));
  const remnant = Array.from({ length: 560 }, (_, k) => ({ a: hash01(k * 163 + 1) * TAU, off: (hash01(k * 167 + 2) - 0.5) * 2, size: 0.4 + hash01(k * 173 + 3), c: hash01(k * 179 + 4), rank: hash01(k * 181 + 5) }));
  const motes = Array.from({ length: 60 }, (_, k) => ({ x: hash01(k * 191 + 1), y: hash01(k * 193 + 2), z: 0.3 + hash01(k * 197 + 3) * 0.7, rank: hash01(k * 199 + 4) }));

  // The nebula the dark had hidden: painted once, a few rows per picture through act 1 (a skip finishes it at once).
  const NW = 640;
  const NH = 640;
  /** The nebula's place round the void's middle, in the picture's size units: left, top, width, height. */
  const NEB = { u0: -1.6, v0: -1.25, uw: 3.2, vh: 3.2 };
  let nebula: HTMLCanvasElement | undefined;
  let nebRow = 0;
  let nebData: ImageData | undefined;
  const ROSE: C3 = [214, 52, 128];
  const DUSK: C3 = [70, 30, 120];
  function paintNebula(budgetMs: number): void {
    if (nebRow >= NH) return;
    if (!nebula) {
      nebula = document.createElement("canvas");
      nebula.width = NW;
      nebula.height = NH;
      nebData = nebula.getContext("2d")!.createImageData(NW, NH);
    }
    const d = nebData!;
    const t0 = performance.now();
    const fbm = (x: number, y: number, z: number, oct: number): number => {
      let v = 0;
      let a = 0.5;
      let f = 1;
      for (let o = 0; o < oct; o++) {
        v += a * noise3(x * f, y * f, z + o * 3.7);
        f *= 2.03;
        a *= 0.5;
      }
      return v;
    };
    while (nebRow < NH && performance.now() - t0 < budgetMs) {
      const y = nebRow++;
      for (let x = 0; x < NW; x++) {
        const u = NEB.u0 + (x / NW) * NEB.uw;
        const v = NEB.v0 + (y / NH) * NEB.vh;
        // Warped clouds, finer gas, dark dust lanes.
        const wx = fbm(u * 0.9, v * 0.9, 1.3, 3);
        const wy = fbm(u * 0.9 + 5.2, v * 0.9 - 2.1, 7.1, 3);
        const c1 = fbm(u * 1.1 + wx * 1.5, v * 1.1 + wy * 1.5, 2.0, 5) * 0.5 + 0.5;
        const c2 = fbm(u * 2.3 - wy, v * 2.3 + wx, 9.4, 4) * 0.5 + 0.5;
        const hue = fbm(u * 0.7 - 3.1, v * 0.7 + 1.7, 5.5, 3) * 0.5 + 0.5;
        const dust = fbm(u * 2.8 + wx * 2, v * 2.8 - wy * 2, 14.2, 4) * 0.5 + 0.5;
        const r = Math.hypot(u, v / 0.85);
        const core = Math.exp(-r * r * 0.9);
        // Fades out before the texture's own edges.
        const bx = Math.min(x, NW - 1 - x) / NW;
        const by = Math.min(y, NH - 1 - y) / NH;
        const edge = clamp01(Math.min(bx, by) / 0.14);
        let e = Math.max(0, c1 - 0.38) * 2.6;
        e = e * e * (0.75 + 0.5 * core) + Math.max(0, c2 - 0.56) * 1.3 * (0.5 + 0.5 * core);
        const lane = 1 - 0.95 * clamp01((dust - 0.48) / 0.14);
        e *= lane * edge * edge;
        // Colour: violet dusk in the faintest gas, rose and the Company's second colour in the body, its first in the brightest knots.
        const k1 = clamp01((hue - 0.35) * 2.4);
        let col = mix(DUSK, mix(ROSE, own2, k1), clamp01(e * 2.6));
        col = mix(col, own, clamp01((e - 0.45) * 1.8) * clamp01(c2 * 1.6 - 0.45));
        col = mix(col, WHITE, clamp01((e - 1.0) * 1.2));
        const i = (y * NW + x) * 4;
        const a = clamp01(Math.pow(e, 1.1) * 1.05);
        d.data[i] = col[0];
        d.data[i + 1] = col[1];
        d.data[i + 2] = col[2];
        d.data[i + 3] = Math.round(a * 255);
      }
    }
    if (nebRow >= NH || performance.now() - t0 >= budgetMs) nebula.getContext("2d")!.putImageData(d, 0, 0);
  }

  /** The rim's radius round the void (120 screen angles), worked out once a picture from the baked cloud, its size and its turn. */
  const RIM_N = 120;
  const rim = new Float32Array(RIM_N);
  function rimAt(a: number): number {
    const f = ((((a / TAU) % 1) + 1) % 1) * RIM_N;
    const i = Math.floor(f);
    const k = f - i;
    return rim[i % RIM_N]! * (1 - k) + rim[(i + 1) % RIM_N]! * k;
  }
  function profileAt(a: number): number {
    const f = ((((a / TAU) % 1) + 1) % 1) * PROFILE_N;
    const i = Math.floor(f);
    const k = f - i;
    return bake.profile[i % PROFILE_N]! * (1 - k) + bake.profile[(i + 1) % PROFILE_N]! * k;
  }

  /** The camera at film time t. */
  function camAt(t: number, cx: number, cy: number, s: number, tall: boolean): Cam {
    const settle = smooth(T.REVEAL_AT, T.SETTLE_AT, t);
    const push = smooth(T.TIGHT_AT - 2.2, T.FIRE_AT, t);
    const pull = voidPull(t);
    const pos = lerp3(lerp3(CAM_POS[0]!, CAM_POS[1]!, push), CAM_POS[2]!, pull);
    const aim = lerp3(lerp3(lerp3(CAM_AIM[0]!, CAM_AIM[1]!, settle), CAM_AIM[2]!, push), CAM_AIM[3]!, pull);
    const roll = -2.5 + 1.2 * settle + 0.8 * Math.sin(t * 0.21);
    const ax = lookAt(pos, aim, roll);
    return { pos, ...ax, focal: s * (tall ? 1.05 : 1.45), cx, cy: cy + (tall ? s * 0.18 : 0) };
  }

  /** Where the ship is at film time t: it glides in, recoils at each launch and at the lance, is pushed by the release, drifts on. */
  function poseAt(t: number): Pose {
    const glide = 1 - Math.pow(1 - smooth(0, T.SETTLE_AT + 0.8, t), 2);
    let x = -9 + 9 * glide + 0.12 * t;
    let roll = 1.2 * DEG * Math.sin(t * 0.37 + 0.4) - 3 * DEG * (1 - glide);
    let pitch = 0.4 * DEG * Math.sin(t * 0.29);
    for (const a of launches) {
      const k = lurch(t - a) * 0.12;
      x -= k * 0.4;
      pitch -= k * 0.5 * DEG;
    }
    const fire = lurch(t - T.FIRE_AT);
    x -= fire * 1.1;
    pitch += fire * 1.2 * DEG;
    const blow = lurch((t - T.RELEASE_AT) * 0.7);
    x -= blow * 1.6;
    roll += blow * 2.4 * DEG + Math.exp(-Math.max(0, t - T.RELEASE_AT) * 2) * Math.sin(Math.max(0, t - T.RELEASE_AT) * 9) * 0.8 * DEG * (t > T.RELEASE_AT ? 1 : 0);
    pitch -= blow * 1.4 * DEG;
    x += Math.max(0, t - T.ACT_AT[4]!) * 0.55;
    return { pos: [x, 0.08 * Math.sin(t * 0.5), 0], roll, pitch, yaw: 0.4 * DEG * Math.sin(t * 0.23 + 2) };
  }

  return {
    draw(g, w, h, t, free, quality) {
      if (t >= T.REVEAL_AT * 0.5 || nebRow < NH) paintNebula(t >= T.RELEASE_AT - 0.5 ? 1e6 : 5);
      const kD = smooth(T.DEBRIEF_AT - 0.2, T.DEBRIEF_AT + 0.7, t);
      const frame = frameOf(w, h, free, kD);
      const s = frame.s;
      const tall = h > w * 1.2 && kD < 0.5;
      const q = (rank: number) => rank < 0.35 + quality * 0.65;
      // The shake: the net's pulls, the lance, the release.
      const sk = voidShake(t);
      const shx = s * 0.014 * sk * (noise3(t * 9, 0.3, 1.7) * 1.4);
      const shy = s * 0.014 * sk * (noise3(0.7, t * 9, 4.1) * 1.4);
      const cam = camAt(t, frame.cx + shx, frame.cy + shy, s, tall);
      const far = project(cam, add(cam.pos, mul(VOID_DIR, 1e5)));
      const vx = far ? far[0] : frame.cx;
      const vy = far ? far[1] : frame.cy - s * 0.3;
      // The sky drifts slowly across the void (it is not quite infinitely far).
      const du = -0.035 * t;
      const dv = 0.006 * t;

      // The void: its size, its turn, its edge's heat, the lens.
      const size = voidSize(t);
      const R = s * 0.25 * size;
      const rot = voidTurn(t);
      const heat = clamp01(smooth(T.TIGHT_AT, T.FIRE_AT, t) * 0.75 + smooth(T.FIRE_AT, T.FREEZE_AT, t) * 0.25);
      for (let i = 0; i < RIM_N; i++) rim[i] = R * profileAt((i / RIM_N) * TAU - rot);
      // The lens: the void's own rim until the collapse; a tight ring of bent light through the held breath; gone after the release.
      const pupil = s * 0.045;
      const after = t - T.RELEASE_AT;
      const lensK = t < T.COLLAPSE_AT ? 1 : 0;
      const lensRing = t < T.COLLAPSE_AT ? 0 : t < T.RELEASE_AT ? pupil * smooth(T.COLLAPSE_AT, T.FREEZE_AT, t) : pupil * Math.exp(-after * 14);
      const released = t >= T.RELEASE_AT;
      const freeze = t >= T.FREEZE_AT && t < T.RELEASE_AT ? 1 : 0;
      const live = t < T.FREEZE_AT && R > 0.5;
      const heatC = heatColour(heat);

      const back0 = smooth(T.RELEASE_AT, T.RELEASE_AT + 1.6, t);
      /* ---- Background: black. ---- */
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.fillStyle = "#020205";
      g.fillRect(0, 0, w, h);

      /* ---- The nebula: hidden by the dark until the release; the shock ring uncovers it. ---- */
      if (released && nebula) {
        const reveal = smooth(T.RELEASE_AT + 0.05, T.NEBULA_FULL, t);
        const wr = sealWave(t) * s;
        g.save();
        g.beginPath();
        g.ellipse(vx, vy, Math.max(1, wr), Math.max(1, wr * T.WAVE_FLAT), 0, 0, TAU);
        g.clip();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = reveal;
        g.imageSmoothingEnabled = true;
        g.drawImage(nebula, vx + NEB.u0 * s, vy + NEB.v0 * s, NEB.uw * s, NEB.vh * s);
        g.restore();
      }

      /* ---- The far sky's haze, faint: the void is a hole in it. ---- */
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.34 + 0.12 * back0;
      g.imageSmoothingEnabled = true;
      g.drawImage(haze, vx + (HAZE.u0 + du) * s, vy + (HAZE.v0 + dv) * s, HAZE.uw * s, HAZE.vh * s);
      g.restore();

      /* ---- Stars, bent round the void (a point lens: each star's light is drawn where it is bent to). ---- */
      const back = smooth(T.RELEASE_AT, T.RELEASE_AT + 1.6, t);
      const dim = 0.62 + 0.38 * back;
      const arcs: [number, number, number, number, number, number][] = [];
      const dots: number[][] = [[], [], []];
      const dotA: number[][] = [[], [], []];
      const flares: [number, number, number, number, number][] = [];
      const drawStar = (u0: number, v0: number, b: number, c: number, tw: number, flare: number): void => {
        const dx = (u0 + du) * s;
        const dy = (v0 + dv) * s;
        let x = vx + dx;
        let y = vy + dy;
        let mu = 1;
        let rr = 0;
        const bb = Math.hypot(dx, dy) || 0.001;
        const ang = Math.atan2(dy, dx);
        let E = 0;
        if (lensK > 0 && R > 1) E = rimAt(ang) * 0.92;
        if (lensRing > 0.3) E = Math.max(E, lensRing);
        if (E > 0.3) {
          rr = (bb + Math.sqrt(bb * bb + 4 * E * E)) / 2;
          mu = rr / bb;
          x = vx + (dx / bb) * rr;
          y = vy + (dy / bb) * rr;
        }
        const twk = 0.8 + 0.2 * Math.sin(t * (2 + c) + tw);
        let a = (0.42 + b * 0.58) * dim * twk * Math.min(2.6, Math.sqrt(mu));
        if (freeze) a *= mu > 1.4 ? 1.4 : 0.35;
        if (x < -20 || y < -20 || x > w + 20 || y > h + 20) return;
        if (mu > 1.6) {
          arcs.push([rr, ang, Math.min(0.3, ((mu - 1) * (1.5 + b * 3)) / Math.max(rr, 1) * s * 0.008), Math.min(1, a * 0.75), c, 0.8 + b * 1.6]);
          // The second image, just inside the ring (faint).
          const r2 = (Math.sqrt(bb * bb + 4 * E * E) - bb) / 2;
          if (r2 > E * 0.86) arcs.push([r2, ang + Math.PI, 0.05 + (mu - 1) * 0.01, Math.min(1, a * 0.4 * ((r2 / E - 0.86) / 0.14)), c, 0.8]);
          return;
        }
        const sz = 1 + b * 1.4 + flare * 2.2;
        dots[c]!.push(x - sz / 2, y - sz / 2, sz);
        dotA[c]!.push(Math.min(1, a + flare));
        if (b > 0.7 || (flare > 0.05 && b > 0.35)) flares.push([x, y, (2.5 + b * 4.5) * (1 + flare * 2), (0.16 + flare * 0.5) * Math.min(1, a + flare), c]);
      };
      for (const st of sky) if (q(st.rank)) drawStar(st.u, st.v, st.b, st.c, st.tw, 0);
      if (released) {
        for (const st of lost) {
          if (t < st.at || !q(st.rank)) continue;
          const ag = t - st.at;
          drawStar(st.u, st.v, st.b * clamp01(ag / 0.12), st.c, st.tw, Math.exp(-ag * 5) * (0.4 + st.b));
        }
      }
      g.save();
      g.globalCompositeOperation = "lighter";
      // Dots in batches by colour and brightness.
      for (let c = 0; c < 3; c++) {
        const list = dots[c]!;
        const al = dotA[c]!;
        for (let band = 0; band < 6; band++) {
          g.beginPath();
          let any = false;
          for (let i = 0; i < al.length; i++) {
            if (Math.min(5, Math.floor(al[i]! * 6)) !== band) continue;
            g.rect(list[i * 3]!, list[i * 3 + 1]!, list[i * 3 + 2]!, list[i * 3 + 2]!);
            any = true;
          }
          if (!any) continue;
          g.fillStyle = rgba(STARS[c]!, (band + 0.5) / 6);
          g.fill();
        }
      }
      for (const [x, y, r, a, c] of flares) glow(g, sprite(STARS[c]!), x, y, r, a);
      g.restore();

      /* ---- The void: a faint shadow, the ink blot itself (turning), a deeper heart. ---- */
      const S = (2 * EXT * R) / bake.mean;
      if (R > 1) {
        g.save();
        const sh = g.createRadialGradient(vx, vy, R * 0.9, vx, vy, R * 1.9);
        sh.addColorStop(0, "rgba(0,0,0,0.45)");
        sh.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = sh;
        g.fillRect(vx - R * 2, vy - R * 2, R * 4, R * 4);
        g.translate(vx, vy);
        g.rotate(rot);
        g.imageSmoothingEnabled = true;
        g.globalAlpha = 1;
        g.drawImage(bake.ink, -S / 2, -S / 2, S, S);
        g.restore();
        g.save();
        const pu = g.createRadialGradient(vx, vy, 0, vx, vy, R * 0.6);
        pu.addColorStop(0, "rgba(0,0,0,0.8)");
        pu.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = pu;
        g.fillRect(vx - R, vy - R, 2 * R, 2 * R);
        g.restore();
      }

      /* ---- Arcs of bent starlight hugging the edge (drawn over the dark's wispy fringe): beads of light, brightest in the middle. ---- */
      g.save();
      g.globalCompositeOperation = "lighter";
      for (const [rr, ang, half, a, c, wd] of arcs) {
        const beads = Math.max(4, Math.min(40, Math.ceil((half * rr * 2) / 1.6)));
        for (let k = 0; k <= beads; k++) {
          const u = k / beads;
          const ba = ang - half + 2 * half * u;
          const fall = Math.sin(Math.PI * u);
          glow(g, sprite(STARS[c]!), vx + Math.cos(ba) * rr, vy + Math.sin(ba) * rr, (1.3 + wd) * (0.6 + 0.6 * fall), a * (0.2 + 0.6 * fall));
        }
      }
      g.restore();

      /* ---- The edge smouldering (two flickers crossfaded, white-hot as the net draws it in), embers, dust spiralling in. ---- */
      if (live) {
        g.save();
        g.globalCompositeOperation = "lighter";
        g.translate(vx, vy);
        g.rotate(rot);
        const fl = 0.5 + 0.5 * Math.sin(t * 1.3 + 0.6 * Math.sin(t * 2.9));
        const base = (0.75 + 0.35 * heat) * (1 - heat * 0.55);
        g.globalAlpha = clamp01(base * fl);
        g.drawImage(bake.edgeA, -S / 2, -S / 2, S, S);
        g.globalAlpha = clamp01(base * (1 - fl));
        g.drawImage(bake.edgeB, -S / 2, -S / 2, S, S);
        if (heat > 0.01) {
          g.globalAlpha = clamp01(heat * 1.3);
          g.drawImage(bake.hot, -S / 2, -S / 2, S, S);
        }
        g.restore();
        g.save();
        g.globalCompositeOperation = "lighter";
        // Embers: they leave the edge, drift outwards along it and fade; near a pinned anchor they take the Company's colour.
        for (const p of embers) {
          if (!q(p.rank)) continue;
          const life = (((t / p.life + p.ph) % 1) + 1) % 1;
          const a = p.a + rot + p.drift * life;
          const r = rimAt(a) * (0.96 + 0.08 * p.ph + p.out * life * (1 + heat));
          const x = vx + Math.cos(a) * r;
          const y = vy + Math.sin(a) * r;
          let pin = 0;
          for (let j = 0; j < m; j++) {
            if (t < pinAt[j]!) continue;
            let da = Math.abs(a - net.nodes[j]!.a - rot) % TAU;
            if (da > Math.PI) da = TAU - da;
            pin = Math.max(pin, Math.exp(-(da * da) / 0.02));
          }
          const col = mix(life < 0.3 ? mix(heatC, HOT, 0.4) : heatC, own, pin * (1 - heat * 0.6));
          glow(g, sprite(col), x, y, s * 0.0045 * p.size * (1 + heat) * (1 - life * 0.5), (0.55 + 0.4 * heat) * Math.sin(Math.PI * life));
        }
        // Dust spiralling in along three arms, stretched as it nears the edge.
        if (t < T.COLLAPSE_AT)
          for (const p of infall) {
            if (!q(p.rank)) continue;
            const ph = (p.ph + t * 0.09) % 1;
            const a = p.arm * (TAU / 3) + 0.8 + ph * 2.4 + p.off + rot;
            const r = rimAt(a) * (1 + 1.7 * Math.pow(1 - ph, 1.6));
            const x = vx + Math.cos(a) * r;
            const y = vy + Math.sin(a) * r;
            glow(g, sprite(ph > 0.8 ? HOT : EMBER), x, y, s * 0.004 * (0.6 + ph), 0.38 * Math.sin(Math.PI * ph));
          }
        g.restore();
      }

      /* ---- The net: knots on the edge (the anchors) and inside; its threads. ---- */
      /** Knot j on the picture: its angle turns with the void, its distance follows the ragged rim there. */
      const knotXY = (j: number, out = 1): [number, number] => {
        const p = net.nodes[j]!;
        const a = p.a + rot;
        const r = R > 0.5 ? rimAt(a) * p.rho * (p.rim ? out : 1) : 0;
        return [vx + Math.cos(a) * r, vy + Math.sin(a) * r];
      };
      const gone = 1 - smooth(T.COLLAPSE_AT + 0.1, T.FREEZE_AT, t);
      const thrumAmp = (at: number) => (t >= at ? Math.exp(-(t - at) * 3.2) : 0);
      const thrum = s * 0.007 * (thrumAmp(T.THRUM[0]) + thrumAmp(T.THRUM[1]) * 1.2 + thrumAmp(T.FIRE_AT) * 0.8);
      const stepA = TAU / m;
      if (t < T.FREEZE_AT) {
        g.save();
        g.globalCompositeOperation = "lighter";
        g.lineCap = "round";
        g.lineJoin = "round";
        threads.forEach((th, i) => {
          if (t < th.at) return;
          const hu = 1 - Math.pow(1 - clamp01((t - th.at) / T.THREAD_FLY), 2.2);
          const [ax, ay] = knotXY(th.a);
          const [bx, by] = knotXY(th.b);
          const a0 = net.nodes[th.a]!.a + rot;
          const path = (u: number): [number, number] => {
            if (th.rim) {
              const a = a0 + u * stepA;
              const r = rimAt(a) * 0.995;
              return [vx + Math.cos(a) * r, vy + Math.sin(a) * r];
            }
            let x = lerp(ax, bx, u);
            let y = lerp(ay, by, u);
            // Taut, a slight bow of its own; it thrums when the net pulls.
            const nx = -(by - ay);
            const ny = bx - ax;
            const nl = Math.hypot(nx, ny) || 1;
            const o = (bow[i]! * nl + thrum * Math.sin(t * 46 + i * 1.7)) * Math.sin(Math.PI * u);
            x += (nx / nl) * o;
            y += (ny / nl) * o;
            return [x, y];
          };
          const K = th.rim ? 14 : 8;
          const pts: [number, number][] = [];
          for (let k = 0; k <= K; k++) pts.push(path((k / K) * hu));
          const tension = 1 + 0.8 * heat;
          const a = gone * (th.rim ? 0.9 : 0.7);
          const stroke = (c: C3, alpha: number, lw: number) => {
            g.beginPath();
            pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
            g.strokeStyle = rgba(c, alpha);
            g.lineWidth = lw;
            g.stroke();
          };
          stroke(own, 0.07 * a * tension, s * 0.014);
          stroke(own, 0.18 * a * tension, s * 0.0045);
          stroke(mix(own, WHITE, 0.6), 0.45 * a * tension, Math.max(0.7, s * 0.0012));
          // Particles flowing along it, both ways.
          const P = th.rim ? 10 : 6;
          for (let j = 0; j < P; j++) {
            if (!q(hash01(i * 17 + j))) continue;
            const dir = j % 2 ? 1 : -1;
            const u = (((hash01(i * 13 + j * 7) + t * 0.32 * dir) % 1) + 1) % 1;
            if (u > hu) continue;
            const [x, y] = path(u);
            glow(g, sprite(j % 3 ? own : own2), x, y, s * 0.006, 0.7 * a);
          }
          // The head while it crosses.
          if (hu < 1) {
            const [x, y] = path(hu);
            glow(g, sprite(own), x, y, s * 0.02, 0.8 * a);
            glow(g, sprite(WHITE), x, y, s * 0.007, a);
          }
        });
        // The knots inside: each flares as the first thread reaches it, then burns steadily, hotter as the net pulls.
        net.nodes.forEach((p, j) => {
          if (p.rim || t < net.litAt[j]!) return;
          const ag = t - net.litAt[j]!;
          const [x, y] = knotXY(j);
          const f = Math.exp(-ag * 6);
          const strong = (1 + heat * 0.7) * gone;
          glow(g, sprite(own), x, y, s * (0.016 + 0.05 * f) * strong, (0.45 + 0.5 * f) * gone);
          glow(g, sprite(WHITE), x, y, s * (0.004 + 0.012 * f) * strong, gone);
          if (ag < 0.5)
            for (let e = 0; e < 12; e++) {
              if (!q(hash01(j * 23 + e))) continue;
              const ea = (e / 12) * TAU + j;
              const er = s * 0.05 * (1 - Math.exp(-ag * 7));
              glow(g, sprite(e % 2 ? own : own2), x + Math.cos(ea) * er, y + Math.sin(ea) * er, s * 0.0035, 1 - ag / 0.5);
            }
        });
        g.restore();
      }

      // Anchors: pinned to the edge (and relay drones where there are fewer than three missions), their tags.
      if (t < T.FREEZE_AT) {
        g.save();
        g.globalCompositeOperation = "lighter";
        for (let j = 0; j < m; j++) {
          const at = pinAt[j]!;
          if (t < at) continue;
          const k = anchorOf.get(j);
          const ag = t - at;
          const [x, y] = knotXY(j);
          const out = net.nodes[j]!.a + rot;
          const pulse = 0.75 + 0.25 * Math.sin(t * 7.5 + j * 1.3);
          const big = k === undefined ? 0.6 : 1;
          const strong = (1 + heat * 0.8) * gone;
          // Impact: a flash, a ring of sparks, sparks thrown outwards.
          if (ag < 0.7 && k !== undefined) {
            const f = Math.exp(-ag * 7);
            glow(g, sprite(WHITE), x, y, s * 0.07 * f + s * 0.01, f);
            glow(g, sprite(own), x, y, s * 0.12 * (0.4 + ag), 0.6 * f);
            const nr = 26;
            for (let e = 0; e < nr; e++) {
              if (!q(hash01(j * 7 + e))) continue;
              const ea = (e / nr) * TAU;
              const er = s * (0.012 + 0.11 * (1 - Math.exp(-ag * 5)));
              glow(g, sprite(e % 2 ? own : own2), x + Math.cos(ea) * er, y + Math.sin(ea) * er * 0.62, s * 0.005, (1 - ag / 0.7) * 0.9);
            }
            for (let e = 0; e < 14; e++) {
              const ea = out + (hash01(j * 11 + e) - 0.5) * 2.2;
              const sp = s * (0.06 + hash01(j * 13 + e) * 0.16) * (1 - Math.exp(-ag * 4));
              glow(g, sprite(e % 3 ? HOT : WHITE), x + Math.cos(ea) * sp, y + Math.sin(ea) * sp + s * 0.03 * ag * ag, s * 0.004, 1 - ag / 0.7);
            }
          }
          // The beacon: a white core, a halo in the Company's colour, four soft rays turning slowly.
          glow(g, sprite(own), x, y, s * 0.028 * big * pulse * strong, 0.55 * gone);
          glow(g, sprite(WHITE), x, y, s * 0.007 * big * strong, 0.95 * gone);
          const ray = s * 0.045 * big * pulse * strong;
          for (let e = 0; e < 4; e++) {
            const ra = t * 0.25 + j + (e * Math.PI) / 2;
            lay(g, streakOf(mix(own, WHITE, 0.4)), x - Math.cos(ra) * ray, y - Math.sin(ra) * ray, x + Math.cos(ra) * ray, y + Math.sin(ra) * ray, s * 0.004, 0.4 * gone);
          }
        }
        g.restore();
        // Tags: the mission each anchor stands for.
        const tagA = 1 - smooth(T.TIGHT_AT, T.TIGHT_AT + 0.7, t);
        if (tagA > 0.01) {
          g.save();
          g.font = `600 ${Math.max(10, Math.round(s * 0.022))}px ${titleFont()}`;
          g.textAlign = "center";
          g.textBaseline = "middle";
          for (let j = 0; j < m; j++) {
            const k = anchorOf.get(j);
            if (k === undefined || t < pinAt[j]! + 0.15) continue;
            const tag = missions[k]?.tag || `M${k + 1}`;
            const [x, y] = knotXY(j);
            const a = net.nodes[j]!.a + rot;
            const tx = x + Math.cos(a) * s * 0.07;
            const ty = y + Math.sin(a) * s * 0.055;
            g.globalAlpha = clamp01((t - pinAt[j]! - 0.15) / 0.3) * tagA;
            g.fillStyle = rgba(mix(own2, WHITE, 0.35), 0.95);
            g.shadowColor = rgba(own, 0.8);
            g.shadowBlur = 8;
            g.fillText(tag, tx, ty);
          }
          g.restore();
        }
      }

      /* ---- Collapse: everything near the void rushes into the point. ---- */
      if (t >= T.COLLAPSE_AT && t < T.FREEZE_AT + 0.05) {
        g.save();
        g.globalCompositeOperation = "lighter";
        // Everything near it spirals in, faster the closer it comes: particles with short trails.
        for (const p of inrush) {
          if (!q(p.rank)) continue;
          const span = T.FREEZE_AT - T.COLLAPSE_AT - p.delay * 0.6;
          const c = clamp01((t - T.COLLAPSE_AT - p.delay * 0.6) / span);
          if (c <= 0 || c >= 1) continue;
          const col = p.c === 0 ? WHITE : p.c === 1 ? own : p.c === 2 ? HOT : own2;
          for (let k = 0; k < 5; k++) {
            const ck = c - k * 0.04;
            if (ck <= 0) break;
            const r = s * p.r * Math.pow(1 - ck, 1.5);
            const a = p.a + 2.6 * ck * ck;
            glow(g, sprite(col), vx + Math.cos(a) * r, vy + Math.sin(a) * r * 0.85, s * 0.004 * (1 - k * 0.15) * (0.6 + c), 0.7 * Math.sin(Math.PI * c) * (1 - k / 5));
          }
        }
        // The point itself, white-hot.
        const c = smooth(T.COLLAPSE_AT, T.FREEZE_AT, t);
        glow(g, sprite(heatC), vx, vy, s * 0.1 * (1 - c * 0.6), 0.8);
        glow(g, sprite(WHITE), vx, vy, s * 0.02, 1);
        g.restore();
      }

      /* ---- The held breath: a ring of bent starlight round a black pupil. ---- */
      if (t >= T.FREEZE_AT - 0.1 && t < T.RELEASE_AT + 0.25) {
        g.save();
        const hold = smooth(T.FREEZE_AT - 0.1, T.FREEZE_AT + 0.1, t) * (1 - smooth(T.RELEASE_AT, T.RELEASE_AT + 0.25, t));
        // The rest of the picture darkens a little.
        g.fillStyle = `rgba(0,0,0,${(0.4 * hold).toFixed(3)})`;
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = "lighter";
        const beat = 1 + 0.06 * Math.sin((t - T.FREEZE_AT) * 16);
        const rr = pupil * beat;
        const ring = g.createRadialGradient(vx, vy, rr * 0.7, vx, vy, rr * 2.2);
        ring.addColorStop(0, "rgba(255,255,255,0)");
        ring.addColorStop(0.22, `rgba(255,250,240,${(0.3 * hold).toFixed(3)})`);
        ring.addColorStop(0.45, rgba(own, 0.18 * hold));
        ring.addColorStop(1, rgba(own, 0));
        g.fillStyle = ring;
        g.fillRect(vx - rr * 2.3, vy - rr * 2.3, rr * 4.6, rr * 4.6);
        for (let j = 0; j < 220; j++) {
          if (!q(hash01(j * 3 + 77))) continue;
          const a = hash01(j * 7 + 79) * TAU + (t - T.FREEZE_AT) * (j % 2 ? 1.4 : -0.9) * (0.5 + hash01(j * 11 + 81));
          const r = rr * (1 + 0.22 * Math.pow(hash01(j * 5), 2) * (j % 3 ? 1 : -0.5));
          glow(g, sprite(j % 4 ? WHITE : own), vx + Math.cos(a) * r, vy + Math.sin(a) * r, s * (0.002 + 0.003 * hash01(j * 13 + 83)), (0.4 + 0.5 * hash01(j * 17 + 85)) * hold);
        }
        g.globalCompositeOperation = "source-over";
        g.fillStyle = `rgba(0,0,0,${(0.95 * hold).toFixed(3)})`;
        g.beginPath();
        g.arc(vx, vy, rr * 0.78, 0, TAU);
        g.fill();
        g.restore();
      }

      /* ---- The ring of light where the void was, its newborn star, the seal's beacons. ---- */
      if (t >= T.RELEASE_AT + 0.05) {
        g.save();
        g.globalCompositeOperation = "lighter";
        const ag = t - T.RELEASE_AT;
        const grow = 1 - Math.exp(-ag * 0.9);
        const rr = s * (0.03 + 0.17 * grow + 0.004 * ag);
        const tilt = -0.32;
        const ct = Math.cos(tilt);
        const st = Math.sin(tilt);
        const flat = 0.56;
        const onRing = (a: number, r: number): [number, number] => {
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r * flat;
          return [vx + x * ct - y * st, vy + x * st + y * ct];
        };
        // The gas of the ring: an inner soft glow, then particles in a thick band.
        const inner = g.createRadialGradient(vx, vy, 0, vx, vy, rr * 1.2);
        inner.addColorStop(0, rgba(mix(own, WHITE, 0.6), 0.22 * grow));
        inner.addColorStop(0.6, rgba(own, 0.08 * grow));
        inner.addColorStop(1, rgba(own, 0));
        g.fillStyle = inner;
        g.fillRect(vx - rr * 1.3, vy - rr * 1.3, rr * 2.6, rr * 2.6);
        for (const p of remnant) {
          if (!q(p.rank)) continue;
          const a = p.a + ag * 0.05;
          const thick = 0.16 + 0.08 * noise3(Math.cos(p.a) * 2, Math.sin(p.a) * 2, 3.3);
          const r = rr * (1 + p.off * thick);
          const [x, y] = onRing(a, r);
          const col = p.c < 0.45 ? own : p.c < 0.8 ? own2 : mix(own, WHITE, 0.7);
          const front = 0.65 + 0.35 * Math.sin(a);
          glow(g, sprite(col), x, y, s * 0.012 * p.size * (0.6 + grow), 0.2 * grow * front * (1 - Math.abs(p.off) * 0.6));
        }
        // Filaments reaching out from the ring.
        for (let j = 0; j < 40; j++) {
          if (!q(hash01(j * 9 + 401))) continue;
          const a = hash01(j * 7 + 403) * TAU;
          const len = rr * (0.25 + hash01(j * 11 + 405) * 0.5) * grow;
          for (let e = 0; e < 6; e++) {
            const [x, y] = onRing(a + e * 0.01, rr * 1.08 + (len * e) / 6);
            glow(g, sprite(own2), x, y, s * 0.006, 0.09 * grow * (1 - e / 6));
          }
        }
        // The newborn star.
        const born = smooth(T.RELEASE_AT + 0.2, T.RELEASE_AT + 1.6, t);
        const breathe = 1 + 0.06 * Math.sin(t * 1.7);
        glow(g, sprite(glowC), vx, vy, s * 0.12 * born * breathe, 0.45 * born);
        glow(g, sprite(mix(own, WHITE, 0.7)), vx, vy, s * 0.04 * born * breathe, 0.9 * born);
        glow(g, sprite(WHITE), vx, vy, s * 0.012 * born, born);
        // Its corona: motes looping out of it and falling back, in the Company's colours.
        for (let j = 0; j < 70; j++) {
          if (!q(hash01(j * 5 + 611))) continue;
          const life = (((ag * (0.35 + 0.3 * hash01(j * 7 + 613)) + hash01(j * 11 + 617)) % 1) + 1) % 1;
          const a0 = hash01(j * 13 + 619) * TAU + ag * 0.2;
          const reachR = s * (0.03 + 0.06 * hash01(j * 17 + 621)) * born;
          const r = reachR * Math.sin(Math.PI * life);
          const a = a0 + 0.6 * life;
          const [x, y] = onRing(a, r / flat);
          glow(g, sprite(j % 3 ? own : mix(own, WHITE, 0.5)), x, y, s * 0.004, 0.6 * born * Math.sin(Math.PI * life));
        }
        // The seal's beacons, one per mission won, round the ring.
        const tagA = smooth(T.SEAL_END, T.SEAL_END + 0.5, t) * (1 - smooth(T.DEBRIEF_AT - 0.6, T.DEBRIEF_AT + 0.2, t));
        beacons.forEach((bt, k) => {
          if (t < bt) return;
          const bg = t - bt;
          const a = -Math.PI / 2 + (k * TAU) / nA + ag * 0.05;
          const [x, y] = onRing(a, rr * 1.0);
          const f = Math.exp(-bg * 5);
          const pulse = 0.8 + 0.2 * Math.sin(t * 3 + k);
          glow(g, sprite(own), x, y, s * (0.03 * pulse + 0.08 * f), 0.6 + 0.4 * f);
          glow(g, sprite(WHITE), x, y, s * 0.006 * (1 + f * 2), 1);
          if (tagA > 0.01) {
            g.save();
            g.globalCompositeOperation = "source-over";
            g.font = `600 ${Math.max(9, Math.round(s * 0.019))}px ${titleFont()}`;
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.globalAlpha = tagA * 0.9;
            g.fillStyle = rgba(mix(own2, WHITE, 0.4), 1);
            const [ox, oy] = onRing(a, rr * 1.32);
            g.fillText(missions[k]?.tag || `M${k + 1}`, ox, oy);
            g.restore();
          }
        });
        g.restore();
      }

      /* ---- The Flagship. ---- */
      const pose = poseAt(t);
      const charge = smooth(T.CHARGE_AT, T.FIRE_AT, t) * (t < T.FIRE_AT + 0.1 ? 1 : 0);
      const flash = released ? 0.9 * Math.exp(-after * 4.5) : 0;
      const rimLight = live ? 0.4 + heat * 0.9 : freeze ? 0.25 : 0;
      const newLight = smooth(T.RELEASE_AT, T.RELEASE_AT + 2.5, t);
      const lights: Lights = {
        key: unit([-0.35, 0.85, 0.4]),
        keyCol: [0.32 + 0.6 * newLight + 1.4 * flash, 0.36 + 0.55 * newLight + 1.4 * flash, 0.5 + 0.5 * newLight + 1.5 * flash],
        kick: unit([1, 0.3, -0.15]),
        kickCol: released
          ? [(own[0] / 255) * (1.1 * newLight + 1.6 * flash), (own[1] / 255) * (1.1 * newLight + 1.6 * flash), (own[2] / 255) * (1.1 * newLight + 1.6 * flash)]
          : [(heatC[0] / 255) * rimLight, (heatC[1] / 255) * rimLight * 0.8, (heatC[2] / 255) * rimLight * 0.8],
        amb: [0.05 + 0.04 * newLight, 0.05 + 0.04 * newLight, 0.08 + 0.05 * newLight],
        engCol: [(glowC[0] / 255) * 0.6, (glowC[1] / 255) * 0.6, (glowC[2] / 255) * 0.6],
        power: Math.max(0.2, 0.95 - charge * 0.7 - freeze * 0.4) + newLight * 0.3,
        fog: [0.01, 0.01, 0.02],
        fogNear: 1e6,
        fogFar: 2e6,
        fogMax: 0,
      };
      const view = drawShip(g, cam, pose, lights, t);
      const P = (p: V3) => view.project(p);

      /* ---- Anchors in flight: up off the spine, curling round onto the rim. ---- */
      g.save();
      g.globalCompositeOperation = "lighter";
      launches.forEach((la, k) => {
        const u0 = (t - la) / T.ANCHOR_FLY;
        if (u0 < -0.05 || u0 > 1.25) return;
        const bay = BAYS[k % BAYS.length]!;
        const [x0, y0] = P(bay);
        const [x1, y1] = P(add(bay, [2.2, 5.5, bay[2] * 3]));
        const ang = net.nodes[order[k]!]!.a + rot;
        const [x3, y3] = knotXY(order[k]!);
        const x2 = x3 + Math.cos(ang) * s * 0.42 + Math.sin(ang) * s * 0.12 * (k % 2 ? 1 : -1);
        const y2 = y3 + Math.sin(ang) * s * 0.42 - Math.cos(ang) * s * 0.12 * (k % 2 ? 1 : -1);
        const bez = (u: number): [number, number] => {
          const v = 1 - u;
          return [v * v * v * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x3, v * v * v * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y3];
        };
        const ease = (a: number) => 1 - Math.pow(1 - clamp01(a), 1.7);
        // The launch flash on the deck.
        if (u0 >= 0 && u0 < 0.25) {
          const f = 1 - u0 / 0.25;
          glow(g, sprite(own), x0, y0, s * 0.05 * f, 0.7 * f);
          glow(g, sprite(WHITE), x0, y0, s * 0.015 * f, f);
        }
        // The trail: particles left along the way, spreading and fading.
        const J = 42;
        for (let j = 1; j <= J; j++) {
          if (!q(hash01(k * 53 + j))) continue;
          const uj = u0 - j * 0.018;
          if (uj < 0 || uj > 1) continue;
          const [px, py] = bez(ease(uj));
          const age = j * 0.018 * T.ANCHOR_FLY;
          const sp = s * 0.03 * age;
          const jx = (hash01(k * 7 + j * 3) - 0.5) * sp;
          const jy = (hash01(k * 11 + j * 5) - 0.5) * sp;
          const fade = Math.pow(1 - j / J, 1.6) * (u0 > 1 ? 1 - (u0 - 1) / 0.25 : 1);
          const near = 1 - 0.6 * ease(uj);
          glow(g, sprite(j < 8 ? mix(own, WHITE, 0.5) : j % 2 ? own : own2), px + jx, py + jy, s * 0.011 * near * (1 + j / J), 0.5 * fade);
        }
        if (u0 >= 0 && u0 < 1) {
          const [hx, hy] = bez(ease(u0));
          const near = 1 - 0.65 * ease(u0);
          glow(g, sprite(own), hx, hy, s * 0.04 * near, 0.8);
          glow(g, sprite(WHITE), hx, hy, s * 0.012 * near, 1);
        }
      });
      g.restore();

      /* ---- The spinal lance: it charges at the bow, then fires into the void. ---- */
      const [px, py] = P(PROW);
      if (charge > 0 && t < T.FIRE_AT + 0.05) {
        g.save();
        g.globalCompositeOperation = "lighter";
        for (let j = 0; j < 80; j++) {
          if (!q(hash01(j * 5 + 901))) continue;
          const rate = 0.9 + hash01(j * 7 + 903) * 0.9;
          const life = ((t - T.CHARGE_AT) * rate + hash01(j * 11 + 905)) % 1;
          const a = hash01(j * 13 + 907) * TAU + life * 2.2;
          const r = s * (0.02 + 0.16 * hash01(j * 17 + 909)) * (1 - life) * (0.6 + charge);
          glow(g, sprite(j % 3 ? own : WHITE), px + Math.cos(a) * r, py + Math.sin(a) * r * 0.7, s * 0.004 * (0.6 + charge), Math.sin(Math.PI * life) * charge);
        }
        glow(g, sprite(own), px, py, s * (0.02 + 0.08 * charge), 0.7 * charge);
        glow(g, sprite(WHITE), px, py, s * (0.004 + 0.02 * charge), charge);
        // Arcs crawl over the bow.
        const tick = Math.floor(t / 0.05);
        for (let e = 0; e < 3; e++) {
          if (hash01(tick * 7 + e) > charge) continue;
          const a0 = P([9.6 - 2.5 * hash01(tick * 3 + e * 5), 0.5 * (hash01(tick * 11 + e) - 0.3), 0.6 * (hash01(tick * 13 + e) - 0.5)]);
          g.beginPath();
          g.moveTo(px, py);
          const segs = 5;
          for (let i = 1; i <= segs; i++) {
            const k2 = i / segs;
            g.lineTo(lerp(px, a0[0], k2) + (hash01(tick * 17 + e * 19 + i) - 0.5) * s * 0.02, lerp(py, a0[1], k2) + (hash01(tick * 23 + e * 29 + i) - 0.5) * s * 0.02);
          }
          g.strokeStyle = rgba(own, 0.35 * charge);
          g.lineWidth = 3;
          g.stroke();
          g.strokeStyle = rgba(WHITE, 0.8 * charge);
          g.lineWidth = 1;
          g.stroke();
        }
        g.restore();
      }
      if (t >= T.FIRE_AT && t < T.FREEZE_AT + 0.08) {
        g.save();
        g.globalCompositeOperation = "lighter";
        const on = smooth(T.FIRE_AT, T.FIRE_AT + 0.06, t) * (1 - smooth(T.COLLAPSE_AT + 0.15, T.FREEZE_AT + 0.08, t));
        const ex = vx;
        const ey = vy;
        const L = Math.hypot(ex - px, ey - py);
        const ux = (ex - px) / (L || 1);
        const uy = (ey - py) / (L || 1);
        const N = 26;
        for (let i = 0; i < N; i++) {
          const k0 = i / N;
          const k1 = (i + 1.15) / N;
          const wk = lerp(1, 0.16, k0);
          const fl = 0.85 + 0.15 * Math.sin(t * 70 + i * 1.3);
          const xa = px + ux * L * k0;
          const ya = py + uy * L * k0;
          const xb = px + ux * L * k1;
          const yb = py + uy * L * k1;
          lay(g, sectionOf(glowC), xa, ya, xb, yb, s * 0.09 * wk, 0.35 * on * fl);
          lay(g, sectionOf(own), xa, ya, xb, yb, s * 0.035 * wk, 0.75 * on * fl);
          lay(g, sectionOf(WHITE), xa, ya, xb, yb, s * 0.011 * wk, on);
        }
        // Two strands winding round it, particles racing along it.
        for (let j = 0; j < 70; j++) {
          if (!q(hash01(j * 3 + 701))) continue;
          const k0 = (hash01(j * 7 + 703) + (t - T.FIRE_AT) * 2.4) % 1;
          const wk = lerp(1, 0.16, k0);
          const tw = Math.sin(k0 * 30 - t * 24 + (j % 2) * Math.PI) * s * 0.03 * wk;
          const x = px + ux * L * k0 - uy * tw;
          const y = py + uy * L * k0 + ux * tw;
          glow(g, sprite(j % 2 ? own2 : WHITE), x, y, s * 0.007 * wk, 0.8 * on);
        }
        const muzzle = Math.exp(-(t - T.FIRE_AT) * 6);
        glow(g, sprite(own), px, py, s * (0.06 + 0.1 * muzzle), 0.75 * on);
        glow(g, sprite(WHITE), px, py, s * (0.018 + 0.05 * muzzle), on);
        glow(g, sprite(WHITE), ex, ey, s * 0.06, 0.8 * on);
        g.restore();
      }

      /* ---- The release: the ring of particles out through the camera, the bloom where the void was. ---- */
      if (released) {
        g.save();
        g.globalCompositeOperation = "lighter";
        const wr = sealWave(t) * s;
        const u = clamp01(after / (T.WAVE_END - T.RELEASE_AT));
        const fade = (1 - u) * (1 - u * 0.4);
        if (u < 1 && wr > 1) {
          // The ring itself is particles: a thick band, the fastest at its front brightest, curls of it lagging behind.
          for (const p of ringDots) {
            if (!q(p.rank)) continue;
            const lagK = (1.04 - p.speed) / 0.2;
            const r = wr * p.speed * (1 + 0.012 * Math.sin(p.a * 9 + p.wob + after * 3));
            const a = p.a + 0.04 * lagK * Math.sin(p.wob + after * 2);
            const x = vx + Math.cos(a) * r;
            const y = vy + Math.sin(a) * r * T.WAVE_FLAT;
            if (x < -40 || y < -40 || x > w + 40 || y > h + 40) continue;
            const front = 1 - lagK;
            const col = front > 0.8 ? mix(own, WHITE, 0.6) : p.c === 0 ? own : p.c === 1 ? own2 : mix(own, own2, 0.5);
            glow(g, sprite(col), x, y, s * (0.004 + 0.009 * u) * p.size * (0.7 + 0.6 * front), (0.25 + 0.7 * front) * fade);
          }
        }
        // The bloom where the void was.
        glow(g, sprite(mix(own, WHITE, 0.5)), vx, vy, s * (0.12 + 0.2 * (1 - Math.exp(-after * 3))), 0.65 * Math.exp(-after * 3.5));
        g.restore();
      }

      /* ---- Motes drifting close to the camera, lit by whatever light there is. ---- */
      g.save();
      g.globalCompositeOperation = "lighter";
      const moteCol = released ? mix(own, WHITE, 0.5) : heatC;
      for (const p of motes) {
        if (!q(p.rank)) continue;
        const x = ((((p.x - t * 0.012 * p.z) % 1) + 1) % 1) * w;
        const y = ((((p.y + t * 0.006 * p.z) % 1) + 1) % 1) * h;
        glow(g, sprite(moteCol), x, y, 1.2 + p.z * 2.5, 0.12 * p.z * (0.5 + rimLight * 0.5 + newLight * 0.5));
      }
      g.restore();

      /* ---- The release's flash over everything; the opening from black; the lens. ---- */
      if (released && after < 1.2) {
        g.save();
        g.globalCompositeOperation = "lighter";
        const f = 0.6 * Math.exp(-after * 16);
        const fl = g.createRadialGradient(vx, vy, 0, vx, vy, Math.max(w, h) * 0.9);
        fl.addColorStop(0, `rgba(255,255,255,${f.toFixed(3)})`);
        fl.addColorStop(0.5, `rgba(255,252,246,${(0.85 * f).toFixed(3)})`);
        fl.addColorStop(1, rgba(own, 0.5 * f));
        g.fillStyle = fl;
        g.fillRect(0, 0, w, h);
        g.restore();
      }
      vignette(g, w, h, 0.55 + 0.25 * freeze);
      grain(g, w, h, t, 0.035);
      const open = smooth(0, 1.3, t);
      if (open < 1) {
        g.fillStyle = `rgba(0,0,0,${(1 - open).toFixed(3)})`;
        g.fillRect(0, 0, w, h);
      }
    },
  };
}
