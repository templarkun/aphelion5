/**
 * Void Seal in high detail (designer 2026-12-24: "In the same way [as the Capital ship intro], start
 * improving visuals for other outros; start with Void seal outro. The old ship can be replaced with the
 * upgraded ship from Capital ship intro."). The same story, length and moments as the first film
 * (first.ts; VOID in ../timeline.ts), so captions, sound hooks and the Debrief are the same.
 *
 * Drawn by the graphics card (outro/hd/kit.ts) in one real space: the ship at the middle, the void 150
 * lengths ahead of her bow. The ship is the intro's, lit by far starlight with real shadows, by the void's
 * smoulder on her bow, by each launch, by the lance, and at the end by the newborn star. The seal's
 * anchors are solid machines; its web is a dome of taut threads over the void's face. The camera starts
 * under the bow's way with only the dark ahead; the ship slides in overhead; it rises to her quarter,
 * leans in along her flank for the web and the lance, and draws far back at the end.
 *
 * Every moving thing is worked out from the film time alone.
 */

import type { CampaignStats, CompanyTheme } from "../../types.js";
import { frameOf, rgba, rgbOf, smooth, type LossScene } from "../../loss/kit.js";
import { bindTex, makeTarget } from "../../../briefing/styles/intro2/hd/gl.js";
import { MAT, Mesh } from "../../../briefing/styles/intro2/hd/hull.js";
import { place, turn, viewProj, type Cam } from "../../../briefing/styles/intro2/hd/scene.js";
import { QUAD_VS } from "../../../briefing/styles/intro2/hd/shaders.js";
import { add, clamp, cross, dot, lerp, mix3, mul, sub, TAU, unit, type V3 } from "../../../briefing/styles/intro2/math3.js";
import { camPath, createStage, light, type Body, type CamKey, type Rows, type ShipLight, type Stage } from "../../hd/kit.js";
import { anchorCount, anchorTimes, beaconTimes, hash01, netOf, netPoints, rimPins, sealWave, VOID, voidShake, voidSize, voidTurn } from "../timeline.js";
import { FINAL_FS } from "../../hd/shaders.js";
import { NEBULA_FS, SKY_FS } from "./shaders.js";

const T = VOID;
const DEG = Math.PI / 180;
/** The void: its middle and its first radius, in the world (the ship at 0, her bow along x). */
const VC: V3 = [150, 3, 0];
const R0 = 30;
/** The wave's reach in timeline.ts is in picture sizes, a quarter of which was the first film's void. */
const WAVE = 4;
/** The void's own directions: right, up, away, as seen from behind the ship. */
const BZ = unit(sub(VC, [-20, 7, 10]));
const BX = unit(cross(BZ, [0, 1, 0]));
const BY = cross(BX, BZ);
/** A place round the void: right, up, towards us, in its first radius. */
const at = (x: number, y: number, z: number): V3 => add(add(add(VC, mul(BX, x * R0)), mul(BY, y * R0)), mul(BZ, -z * R0));

const PROW: V3 = [8.9, 0.1, 0];
const BAYS: V3[] = Array.from({ length: 12 }, (_, k) => [3.1 - Math.floor(k / 2) * 0.62, 0.95, (k % 2 ? -1 : 1) * 0.4]);

const WIDE: CamKey[] = [
  { t: 0, pos: [8, -3.8, 6.4], aim: [150, 1, 0], f: 1.3, roll: -8 },
  { t: 1.5, pos: [-9, -3.4, 7.0], aim: [100, 8, -10], f: 1.2, roll: -7 },
  { t: 4.6, pos: [-22, 7.8, 9.4], aim: [37, 1.2, -2.6], f: 1.42, roll: -2 },
  { t: 8, pos: [-18.5, 8.2, 8.2], aim: [41, 3.6, -3.6], f: 1.45, roll: 0 },
  { t: 10.4, pos: [-15, 6.6, 7.6], aim: [44, 3.2, -4], f: 1.42, roll: 1 },
  { t: 13, pos: [-12, 5.4, 7], aim: [47, 2, -5], f: 1.56, roll: 1.5 },
  { t: 15.2, pos: [-10.5, 4.8, 6.6], aim: [48, 0.2, -5.4], f: 1.64, roll: 2 },
  { t: 16.3, pos: [-11, 5, 6.8], aim: [48, 0.4, -5.2], f: 1.6, roll: 2 },
  { t: 19.4, pos: [-24, 8.6, 11.5], aim: [35, 2.6, -1], f: 1.45, roll: 0 },
  { t: 25.5, pos: [-36, 12.5, 18], aim: [23, 6.4, 5.2], f: 1.42, roll: -2 },
];
const TALL: CamKey[] = [
  { t: 0, pos: [8, -4, 5.5], aim: [150, 1, 0], f: 1.2, roll: -5 },
  { t: 1.5, pos: [-9, -4, 5.6], aim: [120, 4, -2], f: 1.15, roll: -4 },
  { t: 4.6, pos: [-27, 14, 9], aim: [36, -3, 0], f: 1.35, roll: -1 },
  { t: 10.4, pos: [-20, 12, 6.5], aim: [60, -2, 0], f: 1.4, roll: 1 },
  { t: 15.2, pos: [-12, 8, 6], aim: [90, -2, 0], f: 1.55, roll: 1.5 },
  { t: 16.3, pos: [-13, 8.4, 6.2], aim: [90, -2, 0], f: 1.5, roll: 1.5 },
  { t: 19.4, pos: [-26, 14, 9], aim: [60, -3, 0], f: 1.35, roll: 0 },
  { t: 25.5, pos: [-40, 18, 14], aim: [40, 1, 0], f: 1.3, roll: -1 },
];

const lurch = (a: number): number => (a <= 0 ? 0 : a * 6 * Math.exp(1 - a * 6));
const span = (n: number) => Array.from({ length: n }, (_, k) => k);

/** A body's frame whose nose looks along `f`. */
function facing(f: V3, spin: number): Rows {
  const x = unit(f);
  const z0 = unit(cross(x, Math.abs(x[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0]));
  const y0 = cross(z0, x);
  const y = add(mul(y0, Math.cos(spin)), mul(z0, Math.sin(spin)));
  const z = cross(x, y);
  return [0, 1, 2].map((i) => [x[i]!, y[i]!, z[i]!]) as Rows;
}
const bodyOf = (R: Rows, pos: V3, k: number): Body => ({ R, pos, k, M: place(R, pos, k) });
const apply = (b: Body, v: V3): V3 => [0, 1, 2].map((i) => b.pos[i]! + b.k * dot(b.R[i]!, v)) as V3;

/** One seal anchor, about 1 long, its spike along x: a six-sided core, a long spike, four swept blades, lit slits. */
function buildAnchor(glowC: V3, folded: boolean): Float32Array {
  const M = new Mesh();
  const steel: V3 = [0.16, 0.17, 0.2];
  const dark: V3 = [0.05, 0.055, 0.07];
  const bone: V3 = [0.42, 0.42, 0.42];
  const ring = (x: number, r: number, c: V3, mat: number = MAT.bare) => ({ x, r, mat, c });
  M.lathe(0, 0, [ring(0.62, 0.002, bone), ring(0.18, 0.055, bone), ring(0.16, 0.1, dark), ring(0.08, 0.13, steel), ring(-0.02, 0.13, steel)], 6);
  M.lathe(0, 0, [ring(-0.02, 0.1, glowC.map((x) => x * 7) as V3, MAT.light), ring(-0.07, 0.1, glowC.map((x) => x * 7) as V3, MAT.light)], 6);
  M.lathe(0, 0, [ring(-0.07, 0.14, steel), ring(-0.2, 0.12, steel), ring(-0.3, 0.07, dark), ring(-0.38, 0.05, dark), ring(-0.38, 0.0, dark)], 6);
  const open = folded ? 0.35 : 1;
  for (const q of span(4)) {
    const a = (q + 0.5) * (TAU / 4);
    const o: V3 = [0, Math.cos(a), Math.sin(a)];
    const s: V3 = [0, -Math.sin(a), Math.cos(a)];
    const P = (x: number, r: number, w: number): V3 => add([x, 0, 0], add(mul(o, r), mul(s, w)));
    const tip = 0.12 + 0.42 * open;
    const shape = (w: number): V3[] => [P(0.02, 0.1, w), P(-0.22, 0.1, w), P(-0.42 - 0.1 * (1 - open), tip, w * 0.4), P(-0.12 - 0.3 * (1 - open), tip * 0.92, w * 0.4)];
    for (const w of [0.02, -0.02]) {
      const f = shape(w);
      const n = unit(cross(sub(f[1]!, f[0]!), sub(f[3]!, f[0]!)));
      M.seed = 0.3;
      M.quad(f, dot(n, s) * w > 0 ? n : mul(n, -1), steel, MAT.bare, 9);
    }
    const [e, g] = [shape(0.02), shape(-0.02)];
    // The leading edge glows.
    M.quad([e[0]!, e[3]!, g[3]!, g[0]!], unit(add([1, 0, 0], mul(o, 0.4))), glowC.map((x) => x * 4) as V3, MAT.light, 9);
  }
  return new Float32Array(M.out);
}

/** The film, or undefined when this browser has no fast graphics. */
export function createVoidSealHd({ theme, stats, soft }: { theme: CompanyTheme; stats: CampaignStats; soft: boolean }): (Omit<LossScene, "warm"> & { warm(wait: boolean): boolean; dispose(): void }) | undefined {
  const made = createStage(soft);
  if (!made) return undefined;
  const stage: Stage = made;
  const gl = stage.gl;
  const own = light(rgbOf(theme.primary));
  const own2 = light(rgbOf(theme.secondary));
  const glowC = light(rgbOf(theme.glow));
  const white: V3 = [1, 0.97, 0.93];
  const pale = mix3(own, white, 0.55);
  const missions = stats.missions.length ? stats.missions : [{ id: "", label: "", tag: "", threat: ["A"] }];
  const n = missions.length;
  const nA = anchorCount(n);
  const m = netPoints(n);
  const net = netOf(n);
  const launches = anchorTimes(n);
  const beacons = beaconTimes(n);
  const { order, at: pinAt } = rimPins(n);
  const anchorOf = new Map(order.slice(0, nA).map((j, k) => [j, k]));

  const sky = stage.prog("sky", QUAD_VS, SKY_FS);
  const neb = stage.prog("nebula", QUAD_VS, NEBULA_FS);
  const final = stage.prog("final", QUAD_VS, FINAL_FS);
  let nebula: ReturnType<typeof makeTarget> | undefined;
  let row = 0;
  const ROWS = 48;
  let open: { vao: WebGLVertexArrayObject; count: number } | undefined;
  let shut: typeof open;

  function warm(wait: boolean): boolean {
    if (!stage.warm(wait)) return false;
    if (!open) {
      const mk = (folded: boolean) => {
        const d = buildAnchor(own, folded);
        return { vao: stage.mesh(d), count: d.length / 15 };
      };
      open = mk(false);
      shut = mk(true);
      nebula = makeTarget(gl, soft ? 512 : 1280, soft ? 512 : 1280, "hdr");
    }
    while (row < ROWS) {
      const N = nebula!.w;
      gl.bindFramebuffer(gl.FRAMEBUFFER, nebula!.fb);
      gl.viewport(0, 0, N, N);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, Math.floor((row * N) / ROWS), N, Math.ceil(N / ROWS) + 1);
      gl.useProgram(neb.p);
      bindTex(gl, neb, "tV", 0, stage.block, gl.TEXTURE_3D);
      gl.uniform3f(neb.u("own"), ...own);
      gl.uniform3f(neb.u("own2"), ...own2);
      gl.uniform1i(neb.u("N"), soft ? 26 : 96);
      stage.quad();
      gl.disable(gl.SCISSOR_TEST);
      row++;
      if (!wait && row % 2 === 0) return false;
    }
    return true;
  }

  /** The ship: glides in from behind the camera, recoils at each launch and at the lance, is pushed by the release, drifts on. */
  function shipAt(t: number): Body {
    const u = clamp(t / 4.8);
    const glide = 1 - Math.pow(1 - u, 2.2);
    let x = -21 + 21 * glide + 0.05 * t;
    let roll = 1.2 * DEG * Math.sin(t * 0.37 + 0.4) - 4 * DEG * (1 - glide);
    let pitch = 0.4 * DEG * Math.sin(t * 0.29);
    for (const a of launches) {
      const k = lurch(t - a) * 0.12;
      x -= k * 0.4;
      pitch -= k * 0.5 * DEG;
    }
    const fire = lurch(t - T.FIRE_AT);
    x -= fire * 1.1;
    pitch += fire * 1.2 * DEG;
    const since = t - T.RELEASE_AT;
    const blow = lurch(since * 0.7);
    x -= blow * 1.6;
    roll += blow * 2.6 * DEG + (since > 0 ? Math.exp(-since * 2) * Math.sin(since * 9) * 0.9 * DEG : 0);
    pitch -= blow * 1.6 * DEG;
    x += Math.max(0, t - T.ACT_AT[4]) * 0.55;
    const R = turn(roll, pitch, 0.4 * DEG * Math.sin(t * 0.23 + 2));
    return bodyOf(R, [x, 0.1 * Math.sin(t * 0.5), 0], 1);
  }

  /** Knot j of the net: on the rim, or on the dome of the web over the void's face. */
  function knot(j: number, size: number, rot: number, out = 1): V3 {
    const p = net.nodes[j]!;
    const a = -(p.a + rot);
    const r = p.rho * (p.rim ? out * (1 + 0.05 * Math.sin(j * 2.4)) : 1) * size;
    return at(Math.cos(a) * r, Math.sin(a) * r, 0.62 * Math.sqrt(Math.max(0, 1 - p.rho * p.rho)) * size + 0.06);
  }
  /** On the ring of light left behind: its plane leans as the sky's (SKY_FS). */
  function onRing(a: number, r: number, off = 0): V3 {
    const x = Math.cos(a) * r;
    const y0 = Math.sin(a) * r;
    // Undo SKY_FS's two turns: first the lean towards us, then the tilt.
    const y1 = 0.854 * y0 - 0.52 * off;
    const zAway = 0.52 * y0 + 0.854 * off;
    const [c, s] = [Math.cos(-0.34), Math.sin(-0.34)];
    return at(c * x - s * y1, s * x + c * y1, -zAway);
  }

  let last = 0;
  let slow = 0;
  /** A computer that cannot keep up even with the coarsest picture gets the first film. */
  function pace(quality: number): void {
    const now = performance.now();
    const wall = now - last;
    last = now;
    if (soft || wall > 1500) return;
    slow = quality < 0.5 && wall > 125 ? slow + 1 : Math.max(0, slow - 1);
    if (slow >= 12) throw new Error("outro film: this computer is too slow for it");
  }

  return {
    warm,
    dispose: () => stage.dispose(),
    draw(g, w, h, t, free, quality) {
      warm(true);
      pace(quality);
      const kD = smooth(T.DEBRIEF_AT - 0.2, T.DEBRIEF_AT + 0.7, t);
      const frame = frameOf(w, h, free, kD);
      const s = frame.s;
      const q = (rank: number) => rank < 0.35 + quality * 0.65;
      const after = t - T.RELEASE_AT;
      const released = after >= 0;

      /* ---- The camera. ---- */
      const [a, b] = [camPath(WIDE, t), camPath(TALL, t)];
      const kT = smooth(1, 0.62, w / h) * (1 - kD);
      const sk = voidShake(t);
      const jig = (f: number, p: number) => Math.sin(t * f + p) + 0.6 * Math.sin(t * f * 1.61 + p * 2.3);
      const pos = add(mix3(a.pos, b.pos, kT), [0.1 * sk * jig(53, 1), 0.12 * sk * jig(61, 2), 0.12 * sk * jig(47, 5)]);
      const aim = mix3(a.aim, b.aim, kT);
      const f = unit(sub(aim, pos));
      const r0 = unit(cross(f, [0, 1, 0]));
      const d0 = mul(cross(r0, f), -1);
      const ro = (lerp(a.roll, b.roll, kT) + 1.1 * sk * jig(39, 3)) * DEG;
      const cam: Cam = {
        pos,
        f,
        r: add(mul(r0, Math.cos(ro)), mul(d0, Math.sin(ro))),
        d: add(mul(r0, -Math.sin(ro)), mul(d0, Math.cos(ro))),
        focal: s * lerp(a.f, b.f, kT) * (1 - 0.14 * kD) * (1 + 0.05 * smooth(T.COLLAPSE_AT, T.RELEASE_AT, t) * (released ? Math.exp(-after * 5) : 1)),
        cx: frame.cx + s * 0.012 * sk * jig(71, 0),
        cy: frame.cy + s * 0.012 * sk * jig(83, 4),
      };
      const k = (g.canvas.width || w) / w;
      const full = Math.min(k, Math.sqrt((soft ? 0.5e6 : 2.6e6) / (w * h)));
      const [pw, ph] = [Math.max(16, Math.round(w * full)), Math.max(16, Math.round(h * full))];
      const VP = viewProj(cam, w, h, 420);
      const project = (p: V3): [number, number, number] | undefined => {
        const v = sub(p, cam.pos);
        const z = dot(v, cam.f);
        return z < 0.2 ? undefined : [cam.cx + (cam.focal * dot(v, cam.r)) / z, cam.cy + (cam.focal * dot(v, cam.d)) / z, z];
      };

      /* ---- Where everything is. ---- */
      const size = voidSize(t);
      const rot = voidTurn(t);
      const heat = clamp(smooth(T.TIGHT_AT, T.FIRE_AT, t) * 0.75 + smooth(T.FIRE_AT, T.FREEZE_AT, t) * 0.25);
      const live = t < T.FREEZE_AT;
      const hold = smooth(T.FREEZE_AT - 0.1, T.FREEZE_AT + 0.08, t) * (1 - smooth(T.RELEASE_AT - 0.02, T.RELEASE_AT + 0.08, t));
      const flash = released ? Math.exp(-after * 4.2) : 0;
      const born = smooth(T.RELEASE_AT + 0.15, T.RELEASE_AT + 1.6, t);
      const dawn = smooth(T.RELEASE_AT, T.RELEASE_AT + 2.6, t);
      const charge = smooth(T.CHARGE_AT, T.FIRE_AT, t) * (t < T.FIRE_AT ? 1 : 0);
      const beam = smooth(T.FIRE_AT, T.FIRE_AT + 0.05, t) * (1 - smooth(T.COLLAPSE_AT + 0.15, T.FREEZE_AT + 0.05, t));
      const grow = released ? 1 - Math.exp(-after * 0.9) : 0;
      const ringR = 0.14 + 0.7 * grow + 0.016 * Math.max(0, after);
      const wave = sealWave(t) * WAVE;
      const ship = shipAt(t);
      const prow = apply(ship, PROW);
      const toVoid = unit(sub(VC, ship.pos));

      /* ---- The light on the ship. ---- */
      const lamps: ShipLight["lamps"] = [];
      if (charge > 0 || beam > 0) lamps.push({ p: add(prow, [0.5, 0, 0]), r: 0.6, col: mul(mix3(own, white, 0.3), 16 * charge * charge * (0.85 + 0.15 * Math.sin(t * 57)) + 60 * beam) });
      launches.forEach((la, i) => {
        const u = t - la;
        if (u > -0.12 && u < 0.45 && lamps.length < 4) lamps.push({ p: apply(ship, add(BAYS[i % 12]!, [0.2 + u * 3, 0.5 + u * 9, 0])), r: 0.25, col: mul(own, 9 * Math.exp(-Math.max(0, u) * 7) * smooth(-0.12, 0, u)) });
      });
      const smoulder = live ? (0.55 + 0.1 * Math.sin(t * 1.9)) * Math.pow(size, 0.6) + 2.4 * heat * heat : 0;
      const red = mix3([1, 0.09, 0.07], [1, 0.72, 0.45], heat);
      const shipLight: ShipLight = {
        key: released ? unit(add(toVoid, [-0.25, 0.42, 0.3])) : unit([-0.42, 0.72, 0.56]),
        keyCol: released ? add(mul(pale, 2.6 * dawn + 26 * flash), [0.12, 0.13, 0.17]) : [1.25, 1.5, 2.05],
        kick: toVoid,
        kickCol: released ? mul(mix3(own, white, 0.3), 2.6 * dawn + 12 * flash) : mul(red, 2.3 * smoulder),
        glowCol: released ? mul(mix3(own, white, 0.4), 1.6 * born + 6 * flash) : mul(red, 0.55 * smoulder),
        sky: released ? add([0.012, 0.016, 0.03], mul(mix3(own2, [0.7, 0.1, 0.3], 0.6), 0.075 * dawn)) : [0.018, 0.024, 0.044],
        fillCol: add(mul([0.1, 0.13, 0.2], 1 - 0.25 * hold), mul(own, 0.12 * dawn)),
        haze: released ? mul(own, 0.05) : [0.03, 0.006, 0.01],
        lamps,
        power: Math.max(0.16, 0.95 - charge * 0.7 - hold * 0.4) + 0.25 * dawn + 0.5 * (1 - smooth(1.5, 4.8, t)),
      };

      stage.shadows(ship, shipLight.key);
      stage.begin(pw, ph, cam, VP, cam.focal * full, t);

      /* ---- The sky and the void. ---- */
      gl.useProgram(sky.p);
      bindTex(gl, sky, "tV", 0, stage.block, gl.TEXTURE_3D);
      bindTex(gl, sky, "tNeb", 1, nebula!.tex);
      const u1 = (p: typeof sky, name: string, v: number) => gl.uniform1f(p.u(name), v);
      const u3 = (p: typeof sky, name: string, v: V3) => gl.uniform3f(p.u(name), v[0], v[1], v[2]);
      gl.uniformMatrix3fv(sky.u("cam"), false, [...cam.r, ...cam.d, ...cam.f]);
      gl.uniformMatrix3fv(sky.u("B"), false, [...BX, ...BY, ...BZ]);
      gl.uniform4f(sky.u("lens"), w / cam.focal, -h / cam.focal, -cam.cx / cam.focal, (h - cam.cy) / cam.focal);
      u3(sky, "VC", sub(VC, cam.pos));
      u1(sky, "px", 1 / (cam.focal * full));
      u1(sky, "T", t);
      u1(sky, "R", live ? size * R0 : 0);
      u1(sky, "R0", R0);
      u1(sky, "rot", rot);
      u1(sky, "heat", heat);
      const pupil = 0.2 * (1 + 0.05 * Math.sin((t - T.FREEZE_AT) * 16));
      u1(sky, "bend", R0 * (t < T.COLLAPSE_AT ? size * 1.02 : t < T.RELEASE_AT ? Math.max(size, pupil * smooth(T.COLLAPSE_AT, T.FREEZE_AT, t)) : pupil * Math.exp(-after * 12)));
      u1(sky, "wave", wave);
      u1(sky, "after", released ? after : -1);
      u1(sky, "reveal", smooth(T.RELEASE_AT, T.NEBULA_FULL, t) * 0.55 + 0.45 * smooth(T.RELEASE_AT, T.RELEASE_AT + 0.5, t));
      u1(sky, "born", born);
      u1(sky, "ringR", ringR);
      u1(sky, "ringK", smooth(T.RELEASE_AT + 0.05, T.RELEASE_AT + 1.3, t));
      u1(sky, "pupil", pupil);
      u1(sky, "hold", hold);
      u1(sky, "point", smooth(T.COLLAPSE_AT, T.FREEZE_AT, t) * (1 - smooth(T.FREEZE_AT - 0.02, T.FREEZE_AT + 0.1, t)));
      u3(sky, "own", own);
      u3(sky, "own2", own2);
      u3(sky, "glowC", glowC);
      gl.uniform1i(sky.u("steps"), soft ? 22 : quality > 0.75 ? 60 : quality > 0.55 ? 38 : 28);
      stage.quad();

      /* ---- The ship, her escort, the anchors. ---- */
      stage.ship(ship, shipLight);
      const wing = span(3).map((i) => {
        const p: V3 = ([[5.5, 2.6, -9], [2.5, 1.2, -12], [-7, -2.6, -8.5]] as V3[])[i]!;
        const lag = Math.pow(1 - clamp(t / (5.4 + i * 0.4)), 2);
        const push = lurch(after * 0.8 - i * 0.05);
        return bodyOf(turn(0.06 * Math.sin(t * 0.8 + i * 2) + 0.4 * lag + 0.35 * push, 0, 0.02 * Math.sin(t * 0.5 + i)), add(p, [ship.pos[0] - 26 * lag - 2.6 * push, 0.15 * Math.sin(t * 0.9 + i * 2) + 0.6 * push, 0]), 1.25);
      });
      for (const q2 of wing) stage.solid(stage.escort.vao, stage.escort.count, q2);
      const flights = launches.map((la, i) => {
        const j = order[i]!;
        const bay = apply(ship, BAYS[i % 12]!);
        const end = knot(j, size, rot);
        const out = unit(sub(end, VC));
        const side = i % 2 ? -1 : 1;
        const c1 = add(bay, [3 + 2 * hash01(i + 9), 13, side * 5]);
        const c2 = add(end, add(mul(out, R0 * 0.75), mul(BZ, -R0 * 1.5)));
        const way = (u: number): V3 => {
          const v = 1 - u;
          return [0, 1, 2].map((x) => v * v * v * bay[x]! + 3 * v * v * u * c1[x]! + 3 * v * u * u * c2[x]! + u * u * u * end[x]!) as V3;
        };
        const ease = (x: number) => 0.35 * clamp(x) + 0.65 * Math.pow(clamp(x), 2.1);
        return { j, u: (t - la) / T.ANCHOR_FLY, way, ease, spin: i * 1.3, grow: (u: number) => 0.55 + 4.4 * Math.pow(u, 1.6) };
      });
      flights.forEach((fl) => {
        if (fl.u < 0) return;
        if (fl.u < 1) {
          const u = fl.ease(fl.u);
          const p = fl.way(u);
          const dir = sub(fl.way(Math.min(1, u + 0.02)), fl.way(Math.max(0, u - 0.02)));
          const o = fl.u > 0.55 ? open! : shut!;
          stage.solid(o.vao, o.count, bodyOf(facing(dir, fl.spin + t * 5), p, fl.grow(u)));
        } else if (live) {
          const p = knot(fl.j, size, rot);
          stage.solid(open!.vao, open!.count, bodyOf(facing(add(sub(VC, p), mul(BZ, R0 * 0.5)), fl.spin + 0.2 * t), p, 4.95 * (0.5 + 0.5 * size)));
        }
      });
      if (released)
        beacons.forEach((bt, i) => {
          if (t < bt - 0.3) return;
          const an = Math.PI / 2 - (i * TAU) / nA + after * 0.05;
          stage.solid(open!.vao, open!.count, bodyOf(facing(sub(VC, onRing(an, ringR * 1.13)), i + 0.3 * t), onRing(an, ringR * 1.13), 4.2 * smooth(bt - 0.3, bt, t)));
        });

      /* ---- Everything made of light. ---- */
      stage.glowOn();
      const { dots, ribbons } = stage;
      const fire = mix3([1, 0.07, 0.1], [1.4, 0.95, 0.6], heat);
      if (live) {
        // Embers torn off the edge, drifting out along it.
        for (const i of span(420)) {
          if (!q(hash01(i * 83 + 7))) break;
          const life = (t / (1.8 + hash01(i * 67 + 3) * 2.6) + hash01(i * 71 + 4)) % 1;
          const an = -(hash01(i * 59 + 1) * TAU + rot + (0.2 + 0.7 * hash01(i * 61 + 2)) * life);
          const rr = size * (0.98 + 0.12 * hash01(i * 5) + (0.08 + 0.4 * hash01(i * 79 + 6)) * life * (1 + heat));
          dots.add(at(Math.cos(an) * rr, Math.sin(an) * rr, (hash01(i * 91) - 0.3) * 0.5 * size), 0.2 + 0.3 * hash01(i * 73 + 5), life < 0.3 ? [1.4, 0.45, 0.25] : fire, (1.1 + 2.5 * heat) * Math.sin(Math.PI * life));
        }
        // Dust falling in along three long arms.
        if (t < T.COLLAPSE_AT)
          for (const i of span(900)) {
            if (!q(hash01(i * 109 + 3))) continue;
            const ph = (hash01(i * 103 + 1) + t * (0.05 + 0.03 * hash01(i * 7)) * (1 + 1.5 * heat)) % 1;
            const way = (x: number): V3 => {
              const rr = size * (1.05 + 2.3 * Math.pow(1 - clamp(x), 1.5));
              const an = -((i % 3) * (TAU / 3) + 0.8 + x * 3.1 + (hash01(i * 107 + 2) - 0.5) * (0.7 - 0.45 * x) + rot);
              return at(Math.cos(an) * rr, Math.sin(an) * rr, (hash01(i * 97) - 0.5) * 0.22 * rr + 0.35 * Math.sin(an) * (rr - size));
            };
            const len = 0.008 + 0.022 * hash01(i * 89) * (1 + heat);
            ribbons.strip([way(ph - len), way(ph)], (x) => 0.06 + (0.1 + 0.16 * hash01(i * 101)) * x, () => mul(mix3([0.5, 0.05, 0.12], [1.5, 0.42, 0.25], ph), (0.5 + 1.5 * hash01(i * 113) ** 2) * Math.sin(Math.PI * ph)), 0, hash01(i));
          }
        // The web.
        const gone = 1 - smooth(T.COLLAPSE_AT + 0.1, T.FREEZE_AT, t);
        const pluck = (x: number) => (t >= x ? Math.exp(-(t - x) * 3.2) : 0);
        const thrum = R0 * 0.03 * (pluck(T.THRUM[0]) + 1.3 * pluck(T.THRUM[1]) + 0.8 * pluck(T.FIRE_AT));
        const step = TAU / m;
        const taut = gone * (1.5 + 1.5 * heat + 1.6 * (pluck(T.THRUM[0]) + pluck(T.THRUM[1])));
        net.threads.forEach((th, i) => {
          if (t < th.at) return;
          const hu = 1 - Math.pow(1 - clamp((t - th.at) / T.THREAD_FLY), 2.2);
          const [A, C] = [knot(th.a, size, rot), knot(th.b, size, rot)];
          const a0 = net.nodes[th.a]!.a + rot;
          const path = (u: number): V3 => {
            if (th.rim) {
              const an = -(a0 + u * step);
              const rr = size * (1 + 0.05 * lerp(Math.sin(th.a * 2.4), Math.sin(th.b * 2.4), u) - 0.05 * Math.sin(Math.PI * u));
              return at(Math.cos(an) * rr, Math.sin(an) * rr, 0.06 + 0.1 * Math.sin(Math.PI * u) * size);
            }
            // Over the dome, a slight bow of its own; it thrums when the net pulls.
            const bow = Math.sin(Math.PI * u);
            const p = mix3(A, C, u);
            return add(p, add(mul(BZ, -bow * R0 * 0.07 * size), mul(BY, bow * (thrum * Math.sin(t * 46 + i * 1.7) + (hash01(i * 37 + 4401) - 0.5) * 2 * size))));
          };
          const K = th.rim ? 16 : 10;
          const pts = span(K + 1).map((x) => path((x / K) * hu));
          ribbons.strip(pts, () => 1.0, () => mul(own, taut * (th.rim ? 1.15 : 0.95)), 1, hash01(i * 11), 6);
          for (const x of span(th.rim ? 9 : 6)) {
            if (!q(hash01(i * 17 + x))) continue;
            const u = (((hash01(i * 13 + x * 7) + t * 0.32 * (x % 2 ? 1 : -1)) % 1) + 1) % 1;
            if (u < hu) dots.add(add(path(u), mul(BZ, -0.4)), 0.42 + 0.3 * hash01(i + x * 5), x % 3 ? pale : own2, 1.7 * gone);
          }
          if (hu < 1) {
            dots.add(path(hu), 2.6, own, 1.8);
            dots.add(path(hu), 0.9, white, 4);
          }
        });
        net.nodes.forEach((p, j) => {
          if (p.rim || t < net.litAt[j]!) return;
          const ag = t - net.litAt[j]!;
          const P = add(knot(j, size, rot), mul(BZ, -0.5));
          const fl = Math.exp(-ag * 5);
          dots.add(P, 1.3 + 5 * fl, own, (1.3 + 2.4 * fl + 1.2 * heat) * gone);
          dots.add(P, 0.55 + fl, white, (2.4 + 4 * fl) * gone);
          if (ag < 0.6)
            for (const e of span(16)) {
              const d = unit([hash01(j * 23 + e) - 0.5, hash01(j * 29 + e * 3) - 0.5, hash01(j * 31 + e * 7) - 0.5]);
              dots.add(add(P, mul(d, 6 * (1 - Math.exp(-ag * 6)))), 0.4, e % 2 ? pale : own2, 2.4 * (1 - ag / 0.6));
            }
        });
        // The anchors' light, and each strike.
        for (const j of span(m)) {
          const ag = t - pinAt[j]!;
          if (ag < 0) continue;
          const mine = anchorOf.has(j);
          const P = add(knot(j, size, rot), mul(BZ, -0.8));
          const pulse = 0.8 + 0.2 * Math.sin(t * 7.5 + j * 1.3);
          dots.add(P, (mine ? 5.2 : 3) * pulse, own, 0.85 * gone, 0.4);
          dots.add(P, mine ? 1.15 : 0.8, white, 3.4 * pulse * gone);
          if (!mine || ag > 0.9) continue;
          const fl = Math.exp(-ag * 6);
          dots.add(P, 15 * (0.5 + 0.5 * fl), pale, 3.2 * fl, 0.5);
          dots.add(P, 4 * fl, white, 9 * fl);
          const outward = unit(sub(P, VC));
          for (const e of span(46)) {
            if (!q(hash01(j * 7 + e))) continue;
            const d = unit(add(mul(outward, 0.7), [hash01(j * 11 + e) - 0.5, hash01(j * 13 + e * 3) - 0.5, hash01(j * 17 + e * 5) - 0.5]));
            const v = (5 + 17 * hash01(j * 19 + e)) * 1.0;
            const go = (x: number) => add(P, mul(d, v * (1 - Math.exp(-Math.max(0, x) * 3.6))));
            const fade = Math.pow(1 - ag / 0.9, 1.5);
            ribbons.strip([go(ag - 0.07), go(ag)], (x) => 0.12 + 0.2 * x, (x) => mul(e % 3 ? [1.6, 0.8, 0.35] : pale, 5 * fade * x), 0, hash01(e));
          }
          for (const e of span(40)) {
            const an = (e / 40) * TAU;
            const rr = 9 * (1 - Math.exp(-ag * 4.5));
            const t1 = unit(cross(outward, BZ));
            dots.add(add(P, add(mul(t1, Math.cos(an) * rr), mul(BZ, Math.sin(an) * rr))), 0.55, e % 2 ? own : own2, 1.6 * (1 - ag / 0.9));
          }
        }
      }
      // Anchors in flight: a launch flash, a tail of light, a drive.
      launches.forEach((la, i) => {
        const fl = flights[i]!;
        if (fl.u < -0.03 || fl.u > 1.4) return;
        const age = t - la;
        if (age > -0.04 && age < 0.5) {
          const p = apply(ship, BAYS[i % 12]!);
          const k1 = Math.exp(-Math.max(0, age) * 9);
          dots.add(add(p, [0, 0.2, 0]), 1.5 * k1 + 0.2, pale, 5 * k1, 0.6);
          for (const e of span(26)) {
            const an = hash01(i * 7 + e) * TAU;
            const v = 1.5 + 3.5 * hash01(i * 11 + e * 3);
            const x = 1 - Math.exp(-Math.max(0, age) * 4);
            dots.add(add(p, [Math.cos(an) * v * x * 0.5, 0.1 + v * x * 0.5, Math.sin(an) * v * x * 0.5]), 0.05 + 0.22 * x, mix3(own, [0.6, 0.6, 0.7], x), 0.5 * (1 - age / 0.5), 0.3);
          }
        }
        const tail = 26;
        const tEnd = clamp(fl.u);
        const from = Math.max(0, fl.u - 0.34);
        if (tEnd > from) {
          const pts = span(tail + 1).map((x) => fl.way(fl.ease(lerp(from, tEnd, x / tail))));
          const fade = fl.u > 1 ? 1 - (fl.u - 1) / 0.4 : 1;
          ribbons.strip(pts, (x) => fl.grow(fl.ease(lerp(from, tEnd, x))) * 0.34 * (0.3 + 0.7 * x), (x) => mul(mix3(own, pale, x * x), 2.6 * x * x * fade), 0, hash01(i * 3), 5);
          for (const e of span(70)) {
            if (!q(hash01(i * 53 + e))) continue;
            const ua = fl.u - 0.5 * hash01(i * 59 + e * 3);
            if (ua < 0 || ua > 1) continue;
            const old = fl.u - ua;
            const g1 = fl.grow(fl.ease(ua));
            const p = add(fl.way(fl.ease(ua)), mul([hash01(e * 7 + i) - 0.5, hash01(e * 11 + i) - 0.5, hash01(e * 13 + i) - 0.5], g1 * (0.3 + 3 * old)));
            dots.add(p, g1 * 0.11, e % 4 ? own : own2, 1.6 * (1 - old / 0.5) * fade);
          }
        }
        if (fl.u >= 0 && fl.u < 1) {
          const u = fl.ease(fl.u);
          dots.add(fl.way(Math.max(0, u - 0.004)), fl.grow(u) * 0.75, pale, 2.4, 0.7);
        }
      });
      // The lance gathers at the bow.
      if (charge > 0) {
        const c = add(prow, [0.5, 0, 0]);
        for (const e of span(260)) {
          if (!q(hash01(e * 5 + 901))) continue;
          const life = ((t - T.CHARGE_AT) * (0.8 + hash01(e * 7 + 903)) + hash01(e * 11 + 905)) % 1;
          const d = unit([hash01(e * 13 + 907) * 1.5 - 0.6, hash01(e * 17 + 909) - 0.5, hash01(e * 19 + 911) - 0.5]);
          const way = (x: number): V3 => {
            const rr = (0.8 + 4.2 * hash01(e * 23 + 913)) * Math.pow(1 - clamp(x), 1.4);
            const an = 3 * x;
            return add(c, [d[0] * rr, (d[1] * Math.cos(an) - d[2] * Math.sin(an)) * rr, (d[1] * Math.sin(an) + d[2] * Math.cos(an)) * rr]);
          };
          ribbons.strip([way(life - 0.09), way(life - 0.045), way(life)], (x) => 0.012 + 0.03 * x, (x) => mul(e % 3 ? own : pale, 3.4 * x * charge * Math.sin(Math.PI * life)), 0, hash01(e));
        }
        dots.add(c, 0.5 + 2.2 * charge, own, 1.4 * charge, 0.4);
        dots.add(c, 0.12 + 0.42 * charge, white, 7 * charge);
        const tick = Math.floor(t / 0.055);
        for (const e of span(6)) {
          if (hash01(tick * 7 + e) > charge * 1.1) continue;
          const side = hash01(tick * 13 + e) < 0.5 ? 1 : -1;
          const end = apply(ship, [8.2 - 5.5 * hash01(tick * 3 + e * 5), 0.2 + 0.45 * hash01(tick * 11 + e), side * (0.35 + 0.8 * hash01(tick * 17 + e))]);
          const pts = span(10).map((x) => add(mix3(c, end, x / 9), mul([hash01(tick * 19 + e * 23 + x) - 0.5, hash01(tick * 29 + e * 31 + x) - 0.4, (hash01(tick * 37 + e * 41 + x) - 0.5) * 1.2], x && x < 9 ? 0.55 : 0)));
          ribbons.strip(pts, () => 0.07, () => mul(pale, 2.4 * charge), 3);
        }
      }
      // The lance.
      if (beam > 0) {
        const from = add(prow, [0.25, 0, 0]);
        const reach = smooth(T.FIRE_AT, T.FIRE_AT + 0.09, t);
        const end = mix3(from, VC, reach);
        ribbons.strip(span(41).map((x) => mix3(from, end, Math.pow(x / 40, 2))), (x) => (0.75 + 4.6 * x * x) * beam, () => mul(own, 1.7 * beam * (0.9 + 0.1 * Math.sin(t * 83))), 2);
        const kick = Math.exp(-(t - T.FIRE_AT) * 5);
        dots.add(add(prow, [0.5, 0, 0]), 1.3 + 2.2 * kick, own, (1.2 + 2.2 * kick) * beam, 0.5);
        dots.add(add(prow, [0.5, 0, 0]), 0.6 + 0.7 * kick, white, (4 + 8 * kick) * beam);
        dots.add(end, 13, pale, 2.6 * beam, 0.6);
        for (const e of span(240)) {
          if (!q(hash01(e * 3 + 701))) continue;
          const x = Math.pow((hash01(e * 7 + 703) + (t - T.FIRE_AT) * 1.9) % 1, 2) * reach;
          const an = e * 2.4 + t * 11 + x * 40;
          const rr = 0.35 + 3 * x + 0.5 * hash01(e * 11);
          dots.add(add(mix3(from, VC, x), [0, Math.cos(an) * rr, Math.sin(an) * rr]), 0.05 + 0.75 * x, e % 3 ? own : own2, 2.4 * beam);
        }
      }
      // Everything near the void rushes into the point.
      if (t >= T.COLLAPSE_AT - 0.1 && t < T.FREEZE_AT + 0.05)
        for (const e of span(420)) {
          if (!q(hash01(e * 137 + 4))) continue;
          const wait = hash01(e * 131 + 3) * 0.25;
          const c = clamp((t - T.COLLAPSE_AT + 0.1 - wait) / (T.FREEZE_AT - T.COLLAPSE_AT + 0.1 - wait));
          if (c <= 0 || c >= 1) continue;
          const an0 = hash01(e * 113 + 1) * TAU;
          const way = (x: number): V3 => {
            const rr = (0.7 + 3 * hash01(e * 127 + 2)) * Math.pow(1 - clamp(x), 1.6);
            const an = -(an0 + 2.8 * x * x);
            return at(Math.cos(an) * rr, Math.sin(an) * rr * 0.9, (hash01(e * 7) - 0.4) * rr * 0.8);
          };
          ribbons.strip([way(c - 0.1), way(c - 0.05), way(c)], (x) => 0.1 + 0.32 * x, (x) => mul(e % 4 === 0 ? white : e % 4 === 1 ? own : e % 4 === 2 ? [1.5, 0.6, 0.25] : own2, 3 * x * Math.sin(Math.PI * c)), 0, hash01(e));
        }
      if (released) {
        const u = clamp(after / (T.WAVE_END - T.RELEASE_AT));
        if (u < 1) {
          // The wave's front: motes of light, the fastest first.
          const fade = (1 - u) * (1 - 0.4 * u);
          for (const e of span(1100)) {
            if (!q(hash01(e * 157 + 4))) continue;
            const sp = 0.8 + 0.24 * Math.pow(hash01(e * 151 + 3), 0.6);
            const an = hash01(e * 139 + 1) * TAU;
            const rr = wave * sp * (1 + 0.012 * Math.sin(an * 9 + after * 3));
            const front = (sp - 0.8) / 0.24;
            dots.add(at(Math.cos(an) * rr, Math.sin(an) * rr * T.WAVE_FLAT, 0.2 * (hash01(e * 11) - 0.5) * rr), (0.5 + 1.2 * u) * (0.5 + hash01(e * 153 + 5)), front > 0.75 ? pale : e % 3 ? own : own2, (0.5 + 2.6 * front) * fade);
          }
          // Shards of light thrown out past the camera.
          for (const e of span(260)) {
            if (!q(hash01(e * 171 + 9))) continue;
            const an = hash01(e * 173 + 1) * TAU;
            const wide = 0.05 + 0.5 * hash01(e * 179 + 2);
            const d = unit(add(mul(BZ, -1), add(mul(BX, Math.cos(an) * wide), mul(BY, Math.sin(an) * wide))));
            const v = 130 + 190 * hash01(e * 181 + 3);
            const go = (x: number) => add(VC, mul(d, v * Math.max(0, x)));
            ribbons.strip([go(after - 0.05), go(after)], (x) => 0.05 + 0.13 * x, (x) => mul(e % 3 ? pale : own2, 5 * x * fade), 0, hash01(e));
          }
          dots.add(VC, R0 * (0.7 + 1.3 * (1 - Math.exp(-after * 3))), pale, 2.4 * Math.exp(-after * 3.2), 0.3);
        }
        // Glints riding round the ring; motes looping out of the star.
        const kR = smooth(T.RELEASE_AT + 0.4, T.RELEASE_AT + 2.2, t);
        for (const e of span(900)) {
          if (!q(hash01(e * 181 + 5))) continue;
          const an = hash01(e * 163 + 1) * TAU - after * (0.05 + 0.05 * hash01(e * 5));
          const off = (hash01(e * 167 + 2) + hash01(e * 169 + 3) - 1) * 0.42;
          const tw = 0.55 + 0.45 * Math.sin(t * (1 + 3 * hash01(e * 7)) + e);
          dots.add(onRing(an, ringR * (1 + off), (hash01(e * 191) - 0.5) * 0.12), 0.16 + 0.34 * Math.pow(hash01(e * 173 + 3), 3), hash01(e * 179 + 4) < 0.5 ? pale : hash01(e * 179 + 4) < 0.8 ? own : own2, 1.7 * tw * kR);
        }
        for (const e of span(150)) {
          if (!q(hash01(e * 5 + 611))) continue;
          const life = (after * (0.25 + 0.25 * hash01(e * 7 + 613)) + hash01(e * 11 + 617)) % 1;
          const rr = (0.08 + 0.26 * hash01(e * 17 + 621)) * Math.sin(Math.PI * life);
          dots.add(onRing(hash01(e * 13 + 619) * TAU + after * 0.2 + 0.7 * life, rr, 0.1 * Math.sin(Math.PI * life) * (hash01(e * 3) - 0.5)), 0.28, e % 3 ? own : pale, 2.2 * born * Math.sin(Math.PI * life));
        }
        beacons.forEach((bt, i) => {
          if (t < bt) return;
          const fl = Math.exp(-(t - bt) * 4.5);
          const P = add(onRing(Math.PI / 2 - (i * TAU) / nA + after * 0.05, ringR * 1.13), mul(BZ, -0.8));
          const pulse = 0.85 + 0.15 * Math.sin(t * 3 + i);
          dots.add(P, 4.4 * pulse + 9 * fl, own, 0.9 + 2.6 * fl, 0.4);
          dots.add(P, 1.0 + 1.6 * fl, white, 4.2 * pulse + 6 * fl);
          // A thread of light from each to the star.
          const k1 = smooth(bt, bt + 0.6, t);
          ribbons.strip(span(9).map((x) => mix3(P, VC, (x / 8) * k1)), () => 0.55, (x) => mul(own, 0.75 * (1 - 0.75 * x)), 1, hash01(i * 3), 6);
        });
      }
      // Dust adrift round the ship: the camera's own movement shows in it.
      const box = 26;
      for (const e of span(420)) {
        if (!q(hash01(e * 199 + 4))) continue;
        const c = add(cam.pos, mul(cam.f, box * 0.5));
        const p = [0, 1, 2].map((x) => {
          const v = hash01(e * 191 + x * 7 + 1) * box - (x === 0 ? t * 0.5 : 0) + (x === 1 ? 0.1 * Math.sin(t * 0.4 + e) : 0);
          return v - Math.floor((v - c[x]!) / box + 0.5) * box;
        }) as V3;
        const edge = 1 - Math.max(...p.map((v, x) => Math.abs(v - c[x]!))) / (box / 2);
        dots.add(p, 0.012 + 0.02 * hash01(e * 193), released ? mix3(pale, own2, hash01(e * 3)) : mix3([0.5, 0.6, 0.85], red, 0.6), clamp(edge * 4) * (0.35 + 0.8 * dawn + 3 * flash + 0.8 * heat));
      }
      stage.energy();
      stage.flames(ship, shipLight, true);
      for (const q2 of wing) stage.flames(q2, shipLight, false);

      /* ---- The finish. ---- */
      const vp = project(VC);
      const [vx, vy] = vp ? [vp[0], vp[1]] : [w / 2, h / 2];
      stage.finish(final, (X) => {
        const away = Math.max(Math.abs(vx / w - 0.5), Math.abs(vy / h - 0.5));
        const seen = vp ? 1 - smooth(0.55, 0.95, away) : 0;
        gl.uniform2f(X.u("eyeUV"), vx / w, 1 - vy / h);
        u3(X, "rayCol", released ? mix3(own, white, 0.35) : mix3([1, 0.25, 0.15], white, 0.6 * heat));
        u3(X, "flashCol", mul(mix3(own, white, 0.7), 3));
        u1(X, "T", t);
        u1(X, "rays", seen * (released ? 1.5 * born + 2.2 * flash : 0.35 + 0.9 * heat));
        u1(X, "flash", released ? 0.95 * Math.exp(-after * 9) : t >= T.FIRE_AT ? 0.06 * Math.exp(-(t - T.FIRE_AT) * 14) : 0);
        u1(X, "shake", sk);
        u1(X, "open", smooth(0, 1.4, t) * (1 - 0.35 * hold));
        const rip = (wave * R0 * cam.focal) / (vp?.[2] ?? 1) / h;
        u1(X, "ripple", rip);
        u1(X, "rippleK", released ? Math.max(0, 1 - after / 1.2) : 0);
        u1(X, "vig", 1.0 + 0.5 * hold);
        u1(X, "desat", 0.6 * hold);
      });
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = "high";
      g.drawImage(stage.canvas, 0, 0, w, h);

      /* ---- The mission each anchor, then each beacon, stands for. ---- */
      const tag = (p: V3, i: number, alpha: number, fs: number) => {
        const v = alpha > 0.01 ? project(p) : undefined;
        if (!v) return;
        g.globalAlpha = clamp(alpha);
        g.font = `600 ${Math.max(10, Math.round(s * fs))}px system-ui, sans-serif`;
        g.fillText(missions[i]?.tag || `M${i + 1}`, v[0], v[1]);
      };
      g.save();
      g.textAlign = "center";
      g.textBaseline = "middle";
      const [c1, c2] = [rgbOf(theme.primary), rgbOf(theme.secondary)];
      g.fillStyle = rgba(c2.map((x) => Math.round(lerp(x, 255, 0.4))) as [number, number, number], 0.95);
      g.shadowColor = rgba(c1, 0.8);
      g.shadowBlur = 8;
      const tagA = 1 - smooth(T.TIGHT_AT, T.TIGHT_AT + 0.7, t);
      for (const [j, i] of anchorOf) if (t > pinAt[j]! + 0.15) tag(knot(j, size * 1.28, rot), i, ((t - pinAt[j]! - 0.15) / 0.3) * tagA, 0.022);
      const tagB = smooth(T.SEAL_END, T.SEAL_END + 0.5, t) * (1 - smooth(T.DEBRIEF_AT - 0.6, T.DEBRIEF_AT + 0.2, t));
      if (tagB > 0) for (const i of span(nA)) tag(onRing(Math.PI / 2 - (i * TAU) / nA + after * 0.05, ringR * 1.45), i, tagB * 0.9, 0.019);
      g.restore();
    },
  };
}
