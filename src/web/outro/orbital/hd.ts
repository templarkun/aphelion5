/**
 * Orbital Claim in high detail (designer 2026-12-24: "In the same way, start improving visuals for other
 * outros"; the fourth). The same story, length and moments as the first film (scene.ts; timeline.ts), so its
 * captions, readouts and sound fit: the beacon 0.7 s, the lock 5.65 s, the grid 7.6 s, "ASSET SECURED" 8.9 s.
 *
 * Drawn by the graphics card (outro/hd/kit.ts) in one real space, in the first film's measures: the liberated
 * sector at 0, up along y, the ground a globe of radius RP under it (shaders.ts draws it and the grid on it).
 * The ship is the intro's capital ship for every Company (chosen 2026-12-24; the first film drew each
 * Company's own outline, flagship.ts); the Company's colours are in everything made of light.
 *
 * Every moving thing is worked out from the film time alone.
 */

import type { CompanyTheme } from "../types.js";
import { frameOf, rgbOf, smooth } from "../loss/kit.js";
import { bindTex } from "../../briefing/styles/intro2/hd/gl.js";
import { MAT, Mesh } from "../../briefing/styles/intro2/hd/hull.js";
import { place, turn, viewProj, type Cam } from "../../briefing/styles/intro2/hd/scene.js";
import { QUAD_VS } from "../../briefing/styles/intro2/hd/shaders.js";
import { add, cameraAxes, clamp, cross, dot, lerp, mix3, mul, sub, TAU, unit, type V3 } from "../../briefing/styles/intro2/math3.js";
import type { HdFilm } from "../hd/choose.js";
import { camPath, createStage, light, type Body, type CamKey, type Rows, type ShipLight, type Stage } from "../hd/kit.js";
import { FINAL_FS } from "../hd/shaders.js";
import { hash01 } from "../loss/timeline.js";
import { buildJaw } from "../victory/homecoming/station.js";
import { groundPoint, RP } from "./globe.js";
import { CLAIM_SKY_FS } from "./shaders.js";
import { ARRIVE_AT, ARRIVE_FROM, BEAM_AT, BEAM_CLIMB, DEBRIEF_AT, GRID_AT, gridReach, LATTICE_AT, LOCK_AT, RING_EVERY, RING_FROM, satLaunch, SATS, satSnap, SECURED_AT, snappedBy, TETHER_FULL } from "./timeline.js";

const DEG = Math.PI / 180;
const span = (n: number) => Array.from({ length: n }, (_, k) => k);
/** The ship's height on station, the grid's hexagon and region, the lattice (as in scene.ts). */
const HOLD = 26;
const HEX = 4;
const REGION = 110;
/** Under the keel, where the clamps hold the beam (the ship's own frame). */
const HUB: V3 = [0.4, -1.95, 0];
const SUN = unit([0.84, -0.105, 0.5]);

/** Time, look-at height, round from astern and above (degrees), distance, focal, roll. */
const look = (t: number, x: number, y: number, az: number, el: number, dist: number, f: number, roll: number): CamKey => {
  const aim: V3 = [x, y, 0];
  return { t, aim, pos: add(aim, mul(cameraAxes(az, el).back, dist)), f, roll };
};
const WAY: CamKey[] = [
  look(0, 0, 11, 8, 2.6, 104, 1.22, -2),
  look(2.4, 0, 14, 17, 3.6, 88, 1.2, -1),
  look(4.2, 0, 21.5, 34, -1, 42, 1.14, 2),
  look(5.65, 0, 24, 54, -12, 22, 1.1, 4),
  look(6.8, 0, 20, 68, 8, 32, 1.08, 1),
  look(9.4, 0, 17, 84, 21, 38, 1.1, 0),
  look(12, 0, 17.5, 101, 24, 37, 1.1, -1),
  look(40, 0, 17.5, 126, 23, 37, 1.1, -1),
];

const bodyOf = (R: Rows, pos: V3, k: number): Body => ({ R, pos, k, M: place(R, pos, k) });
const apply = (b: Body, v: V3): V3 => add(b.pos, mul([0, 1, 2].map((i) => dot(b.R[i]!, v)) as V3, b.k));
/** A frame whose nose (x) looks along f, its y nearest to `up`. */
function facing(f: V3, up: V3 = [0, 1, 0]): Rows {
  const x = unit(f);
  const z = unit(cross(x, Math.abs(dot(x, up)) > 0.97 ? [0, 0, 1] : up));
  const y = cross(z, x);
  return [0, 1, 2].map((i) => [x[i]!, y[i]!, z[i]!]) as Rows;
}

type Ring = { x: number; r: number; mat: number; c: V3 };
const ring = (x: number, r: number, c: V3, mat: number = MAT.bare): Ring => ({ x, r, c, mat });
const STEEL: V3 = [0.17, 0.18, 0.21];
const PALE: V3 = [0.38, 0.38, 0.4];
const DARK: V3 = [0.04, 0.045, 0.055];

/** The tether's head under the keel: a drum, a ring of the Company's light, the mouth (its axis x points down). */
function buildHead(own: V3): Float32Array {
  const M = new Mesh();
  const lit = mul(own, 6);
  M.lathe(0, 0, [ring(1.0, 0.42, DARK), ring(0.98, 0.72, PALE), ring(0.7, 0.8, PALE), ring(0.66, 0.66, lit, MAT.light), ring(0.56, 0.66, lit, MAT.light), ring(0.52, 0.84, STEEL), ring(0.12, 0.92, STEEL), ring(-0.05, 1.15, STEEL), ring(-0.6, 1.2, STEEL)], 32);
  M.lathe(0, 0, [ring(1.0, 0.42, DARK), ring(0.6, 0.3, lit, MAT.light), ring(0.6, 0, lit, MAT.light)], 32, true);
  for (const i of span(8)) {
    const a = (i / 8) * TAU;
    M.seed = i / 8;
    M.stand([0.32, Math.cos(a) * 0.86, Math.sin(a) * 0.86], [1, 0, 0], [0, -Math.sin(a), Math.cos(a)], [0, Math.cos(a), Math.sin(a)], 0.22, 0.07, 0.12, PALE, MAT.bare, 0.1);
  }
  return new Float32Array(M.out);
}
/** A relay satellite, about 2 across its wings: a six-sided body, a dish, two ribbed wings, lit bands. */
function buildSat(own: V3): Float32Array {
  const M = new Mesh();
  const lit = mul(own, 5);
  M.lathe(0, 0, [ring(0.42, 0, DARK), ring(0.4, 0.09, PALE), ring(0.2, 0.17, STEEL), ring(0.12, 0.17, lit, MAT.light), ring(0.05, 0.17, lit, MAT.light), ring(0.03, 0.19, STEEL), ring(-0.3, 0.19, STEEL), ring(-0.34, 0.1, DARK), ring(-0.42, 0.3, PALE), ring(-0.43, 0.3, PALE), ring(-0.36, 0, DARK)], 6);
  for (const s of [1, -1]) {
    M.rod([0, 0, 0.15 * s], [0, 0, 1.15 * s], 0.035, PALE);
    for (const k of [0, 1]) {
      const [z0, z1] = [(0.3 + 0.42 * k) * s, (0.68 + 0.42 * k) * s];
      for (const g of [1, -1]) M.quad([[-0.24, 0.02 * g, z0], [0.24, 0.02 * g, z0], [0.24, 0.02 * g, z1], [-0.24, 0.02 * g, z1]], [0, g, 0], [0.035, 0.05, 0.1], MAT.dark, 0.3);
    }
    M.quad([[-0.1, 0.03, 1.1 * s], [0.1, 0.03, 1.1 * s], [0.1, 0.03, 1.17 * s], [-0.1, 0.03, 1.17 * s]], [0, 1, 0], lit, MAT.light, 9);
  }
  return new Float32Array(M.out);
}

export function createOrbitalHd({ theme, soft }: { theme: CompanyTheme; soft: boolean }): HdFilm | undefined {
  const made = createStage(soft);
  if (!made) return undefined;
  const stage: Stage = made;
  const gl = stage.gl;
  const own = light(rgbOf(theme.primary));
  const own2 = light(rgbOf(theme.secondary));
  const white: V3 = [1, 0.97, 0.92];
  const pale = mix3(own, white, 0.5);
  const sky = stage.prog("sky", QUAD_VS, CLAIM_SKY_FS);
  const final = stage.prog("final", QUAD_VS, FINAL_FS);
  type Solid = { vao: WebGLVertexArrayObject; count: number };
  let sat: Solid | undefined;
  let head!: Solid;
  let jaw!: Solid;
  function warm(wait: boolean): boolean {
    if (!stage.warm(wait)) return false;
    if (!sat) {
      const up = (d: Float32Array): Solid => ({ vao: stage.mesh(d), count: d.length / 15 });
      head = up(buildHead(own));
      jaw = up(buildJaw());
      sat = up(buildSat(own));
    }
    return true;
  }

  /** In from astern and above, slowing; then on station over the beacon. */
  function shipAt(t: number): Body {
    const u = clamp((t - ARRIVE_FROM) / (ARRIVE_AT - ARRIVE_FROM));
    const k = Math.pow(1 - u, 3);
    const hold = Math.max(0, t - ARRIVE_AT);
    const jolt = t > LOCK_AT ? Math.exp(-(t - LOCK_AT) * 4) * Math.sin((t - LOCK_AT) * 21) : 0;
    const x = -HUB[0] - 130 * k + 0.1 * Math.sin(hold * 0.5) * smooth(0, 1.5, hold);
    return bodyOf(turn((-9 * k + 0.5 * Math.sin(t * 0.6)) * DEG, (2.2 * k + 1.4 * u * (1 - u) + 0.3 * jolt) * DEG, 0), [x, HOLD + 10 * (1 - u) * (1 - u) - 0.14 * jolt, -6 * k], 1);
  }
  // The hexagons of the region, nearest first, with their three own sides (for the curtains of light at the wave's front).
  const hexes: { a: number; b: number; d: number }[] = [];
  for (let q = -40; q <= 40; q++)
    for (let r = -40; r <= 40; r++) {
      const [a, b] = [HEX * Math.sqrt(3) * (q + r / 2), HEX * 1.5 * r];
      const d = Math.hypot(a, b);
      if (d < REGION * 0.98) hexes.push({ a, b, d });
    }
  hexes.sort((x, y) => x.d - y.d);
  const slot = (k: number, t: number): V3 => {
    const inner = k < 6;
    const a = ((k % 6) * 60 + (inner ? 0 : 30)) * DEG + 0.05 * Math.max(0, t - LATTICE_AT);
    const r = inner ? 7.5 : 14.5;
    return [Math.cos(a) * r, (inner ? 16.5 : 12.6) + 0.12 * Math.sin(t * 0.9 + k), Math.sin(a) * r];
  };
  const ORDER = [0, 6, 1, 7, 2, 8, 3, 9, 4, 10, 5, 11];
  const LINKS = span(6).flatMap((k): [number, number][] => [[k, (k + 1) % 6], [6 + k, 6 + ((k + 1) % 6)], [k, 6 + k], [(k + 1) % 6, 6 + k]]);
  function satAt(i: number, t: number): V3 {
    const k = ORDER[i]!;
    const u = clamp((t - satLaunch(i)) / (satSnap(i) - satLaunch(i)));
    const hub = apply(shipAt(t), HUB);
    const to = slot(k, t);
    const e = 1 - Math.pow(1 - u, 2.6);
    const mid: V3 = [lerp(hub[0], to[0], 0.75), hub[1] - 3 - 2 * hash01(k), lerp(hub[2], to[2], 0.75)];
    const v = 1 - e;
    return [0, 1, 2].map((x) => v * v * hub[x]! + 2 * v * e * mid[x]! + e * e * to[x]!) as V3;
  }

  let last = 0;
  let slowK = 0;
  function pace(quality: number): void {
    const now = performance.now();
    const wall = now - last;
    last = now;
    if (soft || wall > 1500) return;
    slowK = quality < 0.5 && wall > 125 ? slowK + 1 : Math.max(0, slowK - 1);
    if (slowK >= 12) throw new Error("outro film: this computer is too slow for it");
  }

  return {
    warm,
    dispose: () => stage.dispose(),
    draw(g, w, h, t, free, quality) {
      warm(true);
      pace(quality);
      const kD = smooth(DEBRIEF_AT - 0.3, DEBRIEF_AT + 0.9, t);
      const frame = frameOf(w, h, free, kD);
      const s = frame.s;
      const q = (rank: number) => rank < 0.35 + quality * 0.65;
      const lockT = t - LOCK_AT;
      const calm = smooth(GRID_AT, GRID_AT + 2.2, t);
      const fired = t - BEAM_AT;

      /* ---- The camera. ---- */
      const c0 = camPath(WAY, t);
      const sk = (fired > 0 ? 0.35 * Math.exp(-fired * 2.2) : 0) + (lockT > 0 ? 0.75 * Math.exp(-lockT * 4.5) : 0) + (t > GRID_AT ? 0.4 * Math.exp(-(t - GRID_AT) * 3) : 0);
      const jig = (f: number, p: number) => Math.sin(t * f + p) + 0.6 * Math.sin(t * f * 1.61 + p * 2.3);
      const far = Math.hypot(...sub(c0.aim, c0.pos));
      const pos = add(c0.pos, mul([jig(53, 1), jig(61, 2), jig(47, 5)], 0.0035 * far * sk));
      const f = unit(sub(c0.aim, pos));
      const r0 = unit(cross(f, [0, 1, 0]));
      const d0 = mul(cross(r0, f), -1);
      const ro = (c0.roll + 0.6 * sk * jig(39, 3)) * DEG;
      const tall = smooth(1, 0.62, w / h) * (1 - kD);
      const cam: Cam = {
        pos,
        f,
        r: add(mul(r0, Math.cos(ro)), mul(d0, Math.sin(ro))),
        d: add(mul(r0, -Math.sin(ro)), mul(d0, Math.cos(ro))),
        focal: s * c0.f * (1 + 0.16 * tall) * (1 - 0.1 * kD),
        cx: frame.cx,
        cy: frame.cy,
      };
      const k = (g.canvas.width || w) / w;
      const full = Math.min(k, Math.sqrt((soft ? 0.5e6 : 2.6e6) / (w * h)));
      const [pw, ph] = [Math.max(16, Math.round(w * full)), Math.max(16, Math.round(h * full))];
      const VP = viewProj(cam, w, h, 700);
      const project = (p: V3): [number, number, number] | undefined => {
        const v = sub(p, cam.pos);
        const z = dot(v, cam.f);
        return z < 0.5 ? undefined : [cam.cx + (cam.focal * dot(v, cam.r)) / z, cam.cy + (cam.focal * dot(v, cam.d)) / z, z];
      };

      /* ---- Where everything is. ---- */
      const ship = shipAt(t);
      const hub = apply(ship, HUB);
      const u = clamp((t - ARRIVE_FROM) / (ARRIVE_AT - ARRIVE_FROM));
      const here = t > ARRIVE_FROM - 0.05;
      const over = here && Math.abs(hub[0]) < 6.5;
      const climb = fired <= 0 ? 0 : 420 * Math.pow(clamp(fired / BEAM_CLIMB), 1.7);
      // Her hull stops the beam as she comes over it, then the head under her keel takes it.
      const top = over ? Math.min(climb, lerp(hub[1] - 1, ship.pos[1] - 0.6, smooth(0.5, 1.4, Math.abs(hub[0])))) : climb;
      const tether = smooth(LOCK_AT, TETHER_FULL, t);
      const lockF = lockT > 0 ? Math.exp(-lockT * 4) : 0;
      const beam = fired <= 0 ? 0 : smooth(0, 0.12, fired) * (0.8 + 0.35 * tether + 1.3 * Math.exp(-fired * 2.4) + 0.9 * lockF);
      const pulse = 0.93 + 0.07 * Math.sin(t * 9);
      const gridK = smooth(GRID_AT, GRID_AT + 1.2, t);

      /* ---- The light on the ship. ---- */
      const lamps: ShipLight["lamps"] = [];
      if (over) lamps.push({ p: add(hub, [0, -1.6, 0]), r: 0.5, col: mul(pale, 7 * beam * pulse + 60 * lockF) });
      const shipLight: ShipLight = {
        key: unit([0.42, 0.16, 0.86]),
        keyCol: [3.6, 2.2, 1.3],
        kick: unit([0.05, -1, 0.12]),
        kickCol: mul(own, 0.18 + 0.5 * tether + 0.9 * gridK + 5 * lockF),
        glowCol: add(mul(own, 0.05 + 0.18 * gridK), [0.03, 0.02, 0.02]),
        sky: [0.02, 0.03, 0.058],
        fillCol: [0.13, 0.19, 0.33],
        haze: [0.02, 0.03, 0.055],
        lamps,
        power: lerp(1.35, 0.32, smooth(0.35, 1, u)),
      };
      stage.shadows(ship, shipLight.key);
      stage.begin(pw, ph, cam, VP, cam.focal * full, t);
      const u1 = (p: typeof sky, name: string, v: number) => gl.uniform1f(p.u(name), v);
      const u3 = (p: typeof sky, name: string, v: V3) => gl.uniform3f(p.u(name), v[0], v[1], v[2]);
      gl.useProgram(sky.p);
      bindTex(gl, sky, "tV", 0, stage.block, gl.TEXTURE_3D);
      gl.uniformMatrix3fv(sky.u("cam"), false, [...cam.r, ...cam.d, ...cam.f]);
      gl.uniform4f(sky.u("lens"), w / cam.focal, -h / cam.focal, -cam.cx / cam.focal, (h - cam.cy) / cam.focal);
      const Pc: V3 = [-cam.pos[0] / RP, -cam.pos[1] / RP - 1, -cam.pos[2] / RP];
      u3(sky, "Pc", Pc);
      // |Pc|^2 - 1, worked out here: too fine a difference for the graphics card's numbers.
      const y = cam.pos[1] / RP;
      u1(sky, "CC1", Pc[0] ** 2 + Pc[2] ** 2 + y * (2 + y));
      u3(sky, "sunD", SUN);
      u3(sky, "own", own);
      u3(sky, "own2", own2);
      u3(sky, "pale", pale);
      u1(sky, "px", 1 / (cam.focal * full));
      u1(sky, "T", t);
      u1(sky, "RP", RP);
      u1(sky, "HEX", HEX);
      u1(sky, "region", REGION);
      u1(sky, "reach", gridReach(t) * REGION * 1.08);
      u1(sky, "beam", Math.min(2.2, beam));
      u1(sky, "pulse", pulse);
      u1(sky, "calm", calm);
      u1(sky, "lockF", lockF);
      stage.quad();

      /* ---- Solid things. ---- */
      stage.ship(here ? ship : bodyOf(turn(0, 0, 0), [-600, -500, 0], 1), shipLight);
      const down: V3 = [0, -1, 0];
      if (here) {
        // The head comes down out of the keel, then its four jaws close on the beam.
        const out = smooth(4.3, 5.2, t);
        stage.solid(head.vao, head.count, bodyOf(facing(down, [1, 0, 0]), apply(ship, [HUB[0], lerp(-0.75, -1.35, out), 0]), 0.95), 0.25);
        const shut = Math.pow(smooth(LOCK_AT - 0.4, LOCK_AT, t), 2);
        for (const i of span(4)) {
          const a = (i + 0.5) * (TAU / 4);
          const o: V3 = [Math.cos(a), 0, Math.sin(a)];
          // The jaw reaches along -x and grips towards -y: turn it to reach down and grip inwards.
          const R = [0, 1, 2].map((j) => [-down[j]!, o[j]!, cross(mul(down, -1), o)[j]!]) as Rows;
          stage.solid(jaw.vao, jaw.count, bodyOf(R, add(apply(ship, [HUB[0], lerp(-0.7, -1.55, out), 0]), mul(o, lerp(1.5, 0.72, shut))), 1.25), 0.25);
        }
      }
      const sats = span(SATS).filter((i) => t >= satLaunch(i));
      for (const i of sats) {
        const p = satAt(i, t);
        const since = t - satSnap(i);
        const v = sub(satAt(i, t + 0.03), p);
        const out: V3 = unit([p[0], 0, p[2]]);
        const f1 = since < 0 ? unit(add(v, mul(out, 0.02))) : unit(add(mul(unit(v), Math.exp(-since * 6)), out));
        stage.solid(sat!.vao, sat!.count, bodyOf(facing(f1), p, 1.7 * smooth(satLaunch(i), satLaunch(i) + 0.25, t)), 0.15);
      }

      /* ---- Smoke of the battle, light. ---- */
      stage.glowOn();
      const { dots, ribbons, smoke } = stage;
      const puffs: { p: V3; r: number; c: V3; k: number; d: number }[] = [];
      for (const i of span(34)) {
        const a = hash01(i * 7 + 1) * TAU;
        const d = 7 + 40 * hash01(i * 11 + 2);
        for (const j of span(5)) {
          if (!q(hash01(i * 13 + j))) continue;
          const x = (hash01(i * 17 + j * 3) + t * 0.05) % 1;
          const p = groundPoint(Math.cos(a) * d + 6 * x + 1.4 * hash01(i + j * 5), Math.sin(a) * d + 2.4 * x, 0.4 + 5.5 * x);
          const lit = Math.exp(-Math.hypot(p[0], p[2]) / 13) * beam;
          const c = add([0.016 + 0.10 * Math.pow(1 - x, 4), 0.016 + 0.022 * Math.pow(1 - x, 4), 0.022], mul(own, 0.16 * lit));
          puffs.push({ p, r: 0.9 + 3.2 * x, c, k: ((i * 5 + j) % 997) + 0.42 * (1 - 0.75 * calm) * Math.sin(Math.PI * Math.min(1, x * 1.1 + 0.08)), d: dot(sub(p, cam.pos), cam.f) });
        }
      }
      puffs.sort((a, b) => b.d - a.d);
      for (const p of puffs) smoke.add(p.p, p.r, p.c, 1, p.k);

      // The beacon beam.
      if (top > 0) {
        const N = 28;
        const at = (e: number): V3 => [0, top * Math.pow(e / N, over ? 1 : 1.7), 0];
        const wide = 1.5 + 0.9 * (1 - tether) + 1.6 * Math.exp(-Math.max(0, fired) * 2.2) + 1.4 * lockF;
        ribbons.strip(span(N + 1).map(at), (x) => wide * (1 + (over ? 0 : 1.2 * x)), (x) => mul(own, 1.25 * beam * pulse * (over ? 1 : 1 - 0.75 * x)), 2);
        // Motes racing up, winding round it.
        const high = Math.min(top, 46);
        for (const i of span(330)) {
          if (!q(hash01(i * 3 + 31))) continue;
          const v = 9 + 16 * hash01(i * 5 + 32);
          const yy = (hash01(i * 7 + 33) * high + t * v) % high;
          if (yy > climb) continue;
          const a = i * 2.39996 + t * (3 + 3 * hash01(i)) + yy * 0.25;
          const r = 0.35 + 1.5 * hash01(i * 11 + 34) ** 2;
          dots.add([Math.cos(a) * r, yy, Math.sin(a) * r], 0.05 + 0.09 * hash01(i * 13), i % 4 ? own : i % 8 ? own2 : white, 2.6 * Math.min(1.4, beam) * Math.min(1, yy / 1.5));
        }
        // Where it leaves the ground.
        dots.add([0, 0.3, 0], 3.4 + 5 * Math.exp(-fired * 3), pale, 0.9 * beam, 0.3);
        dots.add([0, 0.3, 0], 0.9, white, 5 * beam);
        if (climb < 400) dots.add([0, climb, 0], 5, pale, 2.2, 0.4);
      }
      // Rings of ionised dust rising round it: grains, not lines.
      const ceiling = over ? hub[1] - 2 : 60;
      for (let n = 0; ; n++) {
        const born = RING_FROM + n * RING_EVERY;
        if (born > t) break;
        const age = t - born;
        const yy = 0.6 + age * (4.2 + 1.6 * age);
        if (yy > ceiling || age > 6) continue;
        const r = 1.0 + 2.1 * (1 - Math.exp(-age * 1.1));
        const fade = Math.min(1, age * 3) * smooth(ceiling, ceiling * 0.72, yy) * (1 - 0.45 * calm);
        for (const j of span(84)) {
          if (!q(hash01(j * 17 + n))) continue;
          const a = (j / 84) * TAU + n + t * 0.9;
          const wob = 1 + 0.07 * Math.sin(a * 5 + t * 6 + n) + 0.05 * (hash01(j * 19 + n) - 0.5);
          const tail = 0.10 + 0.08 * hash01(j * 23);
          const p = (x: number): V3 => [Math.cos(a - x) * r * wob, yy - x * 1.2 + 0.22 * (hash01(j * 29 + n) - 0.5), Math.sin(a - x) * r * wob];
          ribbons.strip([p(tail), p(0)], (x) => 0.02 + 0.06 * x, (x) => mul(j % 5 ? own : white, 3 * x * fade), 0, hash01(j));
        }
      }
      // The lock: a white flash under the keel, a ring thrown out, sparks, arcs running over the jaws.
      if (lockT > -0.5 && lockT < 1.6 && here) {
        const P = add(hub, [0, -0.9, 0]);
        if (lockT > 0) {
          const fl = Math.exp(-lockT * 6);
          dots.add(P, 10 * (0.4 + 0.6 * fl), pale, 2.4 * fl, 0.3);
          dots.add(P, 2.6 * fl + 0.1, white, 16 * fl);
          for (const j of span(200)) {
            if (!q(hash01(j * 31))) continue;
            const a = hash01(j * 37) * TAU;
            const flat = j % 3 > 0;
            const d: V3 = flat ? [Math.cos(a), 0.05 * (hash01(j * 41) - 0.5), Math.sin(a)] : unit([Math.cos(a), -0.4 - hash01(j * 43), Math.sin(a)]);
            const v = (flat ? 13 : 8) * (0.55 + 0.6 * hash01(j * 47));
            const go = (x: number) => add(P, mul(d, v * (1 - Math.exp(-Math.max(0, x) * 2.8))));
            ribbons.strip([go(lockT - 0.09), go(lockT)], (x) => 0.02 + 0.05 * x, (x) => mul(j % 4 ? own : white, 5 * x * Math.pow(clamp(1 - lockT / 1.4), 1.6)), 0, hash01(j));
          }
        }
      }
      if (over && t > 5) {
        const tick = Math.floor(t / 0.06);
        for (const e of span(5)) {
          if (hash01(tick * 7 + e) > 0.25 + 0.6 * lockF + 0.25 * tether) continue;
          const a = hash01(tick * 11 + e) * TAU;
          const A = add(hub, [0, -0.3, 0]);
          const B = apply(ship, [HUB[0] + 3.4 * (hash01(tick * 13 + e) - 0.5), -0.92, Math.sin(a) * 0.9]);
          ribbons.strip(span(8).map((x) => add(mix3(A, B, x / 7), x && x < 7 ? mul([hash01(tick * 17 + e * 19 + x) - 0.5, hash01(tick * 23 + e * 29 + x) - 0.5, hash01(tick * 31 + e * 37 + x) - 0.5], 0.5) : [0, 0, 0])), () => 0.045, () => mul(pale, 2.4), 3);
        }
      }
      // The satellites: a drive while they fly, a flash as they snap in, then the lattice between them.
      for (const i of sats) {
        const p = satAt(i, t);
        const since = t - satSnap(i);
        if (since < 0.3) {
          const pts = span(13).map((e) => satAt(i, Math.max(satLaunch(i), t - 0.32 * (1 - e / 12))));
          ribbons.strip(pts, (x) => 0.03 + 0.14 * x, (x) => mul(mix3(own, white, x * 0.6), 3.4 * x * x * (since > 0 ? 1 - since / 0.3 : 1)), 0, hash01(i), 3);
        }
        dots.add(p, 1.1, own, 1.1, 0.4);
        dots.add(p, 0.16, white, 3.4 + 1.5 * Math.sin(t * 5 + i));
        if (since > 0) {
          const fl = Math.exp(-since * 6);
          dots.add(p, 3.4 * fl + 0.1, pale, 3 * fl, 0.4);
          if (since < 0.7)
            for (const j of span(36)) {
              const a = (j / 36) * TAU;
              const rr = 2.6 * (1 - Math.exp(-since * 6)) * (0.8 + 0.4 * hash01(i * 41 + j));
              const e1 = cam.r;
              const e2 = cam.d;
              const go = (x: number) => add(p, mul(add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))), x));
              ribbons.strip([go(rr * 0.72), go(rr)], () => 0.03, (x) => mul(j % 3 ? own : own2, 3.6 * x * (1 - since / 0.7)), 0, hash01(j));
            }
          // A thread of light down to the ground it watches.
          const foot = groundPoint(p[0] * 1.6, p[2] * 1.6, 0.1);
          const kd = smooth(0.1, 0.6, since);
          ribbons.strip(span(9).map((e) => mix3(p, foot, (e / 8) * kd)), (x) => 0.10 + 0.14 * x, (x) => mul(own, 0.55 * (1 - 0.6 * x)), 1, hash01(i * 3), 3);
          if (kd >= 1) dots.add(foot, 0.7, own2, 1.6);
        }
      }
      const snapped = (k: number) => t - satSnap(ORDER.indexOf(k));
      LINKS.forEach(([a, b], i) => {
        const on = smooth(0, 0.45, Math.min(snapped(a), snapped(b)));
        if (on <= 0 || t < LATTICE_AT - 0.2) return;
        const [A, B] = [slot(a, t), slot(b, t)];
        const fresh = Math.exp(-Math.max(0, Math.min(snapped(a), snapped(b))) * 2);
        ribbons.strip(span(11).map((e) => mix3(A, B, (e / 10) * on)), () => 0.24, () => mul(mix3(own, white, 0.15), 1.7 + 2.6 * fresh), 1, hash01(i * 7), 2.4);
        for (const j of span(3)) {
          const x = (hash01(i * 11 + j) + t * 0.45) % 1;
          if (x < on) dots.add(mix3(A, B, i % 2 ? x : 1 - x), 0.13, j ? pale : own2, 3);
        }
      });
      // The wave of the grid: curtains of light stand up off the borders where its front passes, and fall back.
      const reach = gridReach(t) * REGION * 1.08;
      if (reach > 0 && t < GRID_AT + 3.2) {
        const thick = 11;
        for (let i = 0; i < hexes.length; i++) {
          const x = hexes[i]!;
          const since = reach - x.d;
          if (since < 0) break;
          if (since > thick) continue;
          if (!q(hash01(i * 53))) continue;
          const kk = Math.sin(Math.PI * clamp(since / thick)) * (1 - smooth(REGION * 0.6, REGION, x.d));
          const tallK = 2.6 * kk;
          if (tallK < 0.05) continue;
          for (const e of [0, 1, 2]) {
            const [p0, p1] = [e, e + 1].map((c) => {
              const an = (60 * c - 30) * DEG;
              return groundPoint(x.a + HEX * Math.cos(an), x.b + HEX * Math.sin(an), tallK * 0.5);
            }) as [V3, V3];
            ribbons.strip([p0, p1], () => tallK * 0.5, () => mul(mix3(own, white, 0.2), 0.8 * kk), 0, hash01(i + e * 7), 2);
          }
          for (const j of span(3)) {
            const an = hash01(i * 59 + j) * TAU;
            dots.add(groundPoint(x.a + Math.cos(an) * HEX * 0.9, x.b + Math.sin(an) * HEX * 0.9, 0.3 + 4 * hash01(i * 61 + j) * (since / thick)), 0.10 + 0.0016 * x.d, j ? own : white, 3.6 * kk);
          }
        }
      }
      // Dust adrift past the camera.
      const box = 26;
      for (const e of span(200)) {
        if (!q(hash01(e * 199 + 4))) continue;
        const c = add(cam.pos, mul(cam.f, box * 0.5));
        const p = [0, 1, 2].map((x) => {
          const v = hash01(e * 191 + x * 7 + 1) * box + (x === 1 ? 0.35 * t : -0.3 * t);
          return v - Math.floor((v - c[x]!) / box + 0.5) * box;
        }) as V3;
        const edge = 1 - Math.max(...p.map((v, x) => Math.abs(v - c[x]!))) / (box / 2);
        dots.add(p, 0.012 + 0.018 * hash01(e * 193), e % 2 ? [1, 0.72, 0.45] : pale, clamp(edge * 4) * 0.4);
      }
      stage.energy();
      if (here) stage.flames(ship, shipLight, true);

      /* ---- The finish. ---- */
      const lp = project(add(hub, [0, -0.9, 0]));
      const bp = project([0, 0.3, 0]);
      const eye = lockT > -0.1 && lockT < 1 ? lp : t < 3 ? bp : undefined;
      stage.finish(final, (X) => {
        const [ex, ey] = eye ?? [w / 2, h / 2];
        gl.uniform2f(X.u("eyeUV"), ex / w, 1 - ey / h);
        u3(X, "rayCol", mix3(own, white, 0.4));
        u3(X, "flashCol", mul(mix3(own, white, 0.6), 2));
        u1(X, "T", t);
        u1(X, "rays", eye ? (lockT > -0.1 && lockT < 1 ? 1.6 * lockF : 0.7 * Math.exp(-Math.max(0, fired) * 1.6) * (fired > 0 ? 1 : 0)) : 0);
        u1(X, "flash", lockT > 0 ? 0.32 * Math.exp(-lockT * 9) : fired > 0 ? 0.22 * Math.exp(-fired * 9) : 0);
        u1(X, "shake", sk * 0.6);
        u1(X, "open", smooth(0, 0.6, t));
        u1(X, "ripple", lockT > 0 ? 0.02 + lockT * 1.3 : 0);
        u1(X, "rippleK", lockT > 0 && lockT < 0.8 && eye ? 0.7 * (1 - lockT / 0.8) : 0);
        u1(X, "vig", 1);
        u1(X, "desat", 0);
      });
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = "high";
      g.drawImage(stage.canvas, 0, 0, w, h);

      /* ---- The readouts, beside what they measure (as in the first film). ---- */
      const [c1, c2] = [rgbOf(theme.primary), rgbOf(theme.secondary)];
      const css = (c: readonly number[], a: number) => `rgb(${c[0]} ${c[1]} ${c[2]} / ${clamp(a).toFixed(3)})`;
      const fs = clamp(s * 0.0165, 10, 15);
      g.save();
      g.textBaseline = "middle";
      g.shadowColor = "rgb(0 10 24 / 0.95)";
      g.shadowBlur = 7;
      const say = (x: number, yy: number, text: string, size: number, col: readonly number[], a: number, shown = 1) => {
        const n = Math.floor(text.length * clamp(shown));
        if (a <= 0.01 || n <= 0) return;
        g.font = `700 ${size}px system-ui, sans-serif`;
        g.letterSpacing = `${(size * 0.1).toFixed(1)}px`;
        g.fillStyle = css(col, a);
        g.fillText(text.slice(0, n), x, yy);
      };
      /** Two lines to the right of a place, or to its left where there is no room. */
      const note = (p: [number, number, number] | undefined, gap: number, a: number, one: string, two: string, shown: number) => {
        if (!p || a <= 0.01) return;
        g.font = `700 ${fs}px system-ui, sans-serif`;
        g.letterSpacing = `${(fs * 0.1).toFixed(1)}px`;
        const wide = Math.max(g.measureText(one).width, g.measureText(two).width);
        const room = p[0] + gap + wide < (free && kD > 0.5 ? free.x + free.w : w) - 8;
        const x = room ? p[0] + gap : Math.max(8, p[0] - gap - wide);
        g.strokeStyle = css(c1, 0.6 * a);
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(room ? p[0] + gap * 0.35 : p[0] - gap * 0.35, p[1]);
        g.lineTo(room ? x - 6 : x + wide + 6, p[1]);
        g.stroke();
        say(x, p[1] - fs * 0.62, one, fs, [255, 255, 255], a, shown);
        say(x, p[1] + fs * 0.72, two, fs, c1, a, shown);
      };
      const aSec = smooth(BEAM_AT + 0.2, BEAM_AT + 0.7, t) * (1 - smooth(3.3, 3.9, t));
      note(bp, s * 0.05, aSec, "SECTOR LIBERATED", `BEACON ${Math.min(2340, Math.round((climb / 420) * 2340))} KM`, (t - BEAM_AT - 0.2) / 0.6);
      if (here) {
        const a = smooth(ARRIVE_FROM + 1.1, ARRIVE_FROM + 1.6, t) * (1 - smooth(6.5, 6.9, t));
        const range = Math.max(0, Math.round(Math.hypot(hub[0], hub[2]) * 60));
        note(lp, s * 0.09, a, lockT > 0 ? "TETHER LOCKED" : "GEOSTATIONARY APPROACH", lockT > 0 ? "CLAMPS 4 / 4" : `RANGE ${range} M`, lockT > 0 ? lockT / 0.35 : (t - ARRIVE_FROM - 1.2) / 0.6);
      }
      const mid = project([0, 8, 0]);
      const aLat = smooth(satLaunch(0), satLaunch(0) + 0.4, t) * (1 - smooth(SECURED_AT - 0.2, SECURED_AT + 0.2, t));
      note(mid, s * 0.07, aLat, `RELAY LATTICE ${snappedBy(t)} / ${SATS}`, `GRID SWEEP ${Math.round(gridReach(t) * 100)}%`, (t - satLaunch(0)) / 0.5);
      const sec = t - SECURED_AT;
      if (sec > 0 && mid) {
        const big = fs * 1.75;
        const a = 1 - 0.35 * smooth(DEBRIEF_AT, DEBRIEF_AT + 1.5, t);
        const small = "SECTOR ANNEXED · ORBITAL TETHER STABLE";
        g.font = `700 ${big}px system-ui, sans-serif`;
        g.letterSpacing = `${(big * 0.1).toFixed(1)}px`;
        const w1 = g.measureText("ASSET SECURED").width;
        g.font = `700 ${fs * 0.86}px system-ui, sans-serif`;
        g.letterSpacing = `${(fs * 0.086).toFixed(1)}px`;
        const wide = Math.max(w1, g.measureText(small).width);
        const right = (free && kD > 0.5 ? free.x + free.w : w) - 14;
        const x = Math.min(mid[0] + s * 0.05, right - wide);
        const pop = 1 + 0.5 * Math.exp(-sec * 9);
        const [px0, py0, pw0, ph0] = [x - 12, mid[1] - big * 1.05, wide + 24, big * 2.5];
        g.strokeStyle = css(c1, 0.9 * a);
        g.lineWidth = 1.5;
        const arm = 11;
        g.beginPath();
        for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
          const bx = px0 + pw0 * (0.5 + (sx - 0.5) * pop);
          const by = py0 + ph0 * (0.5 + (sy - 0.5) * pop);
          g.moveTo(bx + (sx ? -arm : arm), by);
          g.lineTo(bx, by);
          g.lineTo(bx, by + (sy ? -arm : arm));
        }
        g.stroke();
        say(x, mid[1] - big * 0.12, "ASSET SECURED", big, [255, 255, 255], a, sec / 0.35);
        say(x, mid[1] + big * 0.86, small, fs * 0.86, c2, a, (sec - 0.3) / 0.5);
      }
      g.restore();
    },
  };
}
