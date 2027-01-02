/**
 * Homecoming in high detail (designer 2026-12-24; the second outro redrawn, after Void Seal), and since the
 * same day longer, with scenes of its own (times.ts; the first film, first.ts, keeps the old story and length).
 *
 * Drawn by the graphics card (outro/hd/kit.ts) in one real space: the ship's berth at 0, the station's wheel
 * 40 lengths ahead of it, the home world below. The ship drops out of its jump and runs past the camera; the
 * escorts pull in and spiral round her; the world answers: from its night side a stream of light climbs for
 * each mission won and builds the length of the wheel that was still missing; the clamps lock; the lights race and
 * a shell of energy cells closes round the station, beats, and a wave of light runs over the world.
 *
 * Every moving thing is worked out from the film time alone.
 */

import { titleFont } from "../../../fonts.js";
import type { CampaignStats, CompanyTheme } from "../../types.js";
import { frameOf, rgba, rgbOf, smooth, type LossScene } from "../../loss/kit.js";
import { bindTex } from "../../../briefing/styles/intro2/hd/gl.js";
import { place, turn, viewProj, type Cam } from "../../../briefing/styles/intro2/hd/scene.js";
import { QUAD_VS } from "../../../briefing/styles/intro2/hd/shaders.js";
import { add, clamp, cross, dot, lerp, mix3, mul, sub, TAU, unit, type V3 } from "../../../briefing/styles/intro2/math3.js";
import { camPath, createStage, light, type Body, type CamKey, type Rows, type ShipLight, type Stage } from "../../hd/kit.js";
import { FINAL_FS } from "../../hd/shaders.js";
import { hash01 } from "../timeline.js";
import { buildCells } from "./hardlight.js";
import { HOME_SKY_FS, SHELL_FS, SHELL_VS } from "./shaders.js";
import { buildFrame, buildJaw, buildStation, sectionAt, sectionHalf, sectionOf, splitWheel, WHEEL } from "./station.js";
import { crystalTimes, crystalTurn, guardIn as escortIn, guardSet as escortSet, HOMEWARD, shellClosed, spiral, waveRun, wheelLit as ringLit } from "./times.js";

const T = HOMEWARD;
const DEG = Math.PI / 180;
const span = (n: number) => Array.from({ length: n }, (_, k) => k);
/** The station: its middle, how large it is drawn. */
const HUB: V3 = [39.6, 0.1, 0];
const BIG = 2;
/** The home world, seen as a globe 76 degrees to its edge; the sunlight on it, and on the ship. */
const PC = mul(unit([0.10, -1, -0.06]), 1 / Math.sin(76 * DEG));
const DAY = unit([-0.72, -0.075, 0.60]);
const KEY = unit([-0.38, 0.5, 0.74]);
const MOON = unit([0.86, 0.33, -0.40]);

const key = (t: number, pos: V3, aim: V3, f: number, roll: number): CamKey => ({ t, pos, aim, f, roll });
const WAY: CamKey[] = [
  key(0, [-66, 4.6, 21], [-118, -1, 0], 1.45, 3),
  key(1.5, [-68, 3.4, 17], [-94, 0.4, 0], 1.3, 2),
  key(2.3, [-72, 3.6, 17], [-58, 0.6, -2], 1.12, -2),
  key(3.5, [-80, 6.6, 19], [-14, -1.5, -3], 1.22, -3),
  key(5.6, [-70, 7.2, 18], [-26, -0.4, -1], 1.2, -1),
  key(7.0, [-62, 8.4, 21], [-14, 0, -2], 1.12, 1),
  key(8.6, [-60, 11, 29], [14, -3, -4], 1.1, 2),
  key(11.3, [-50, 14, 35], [24, 3.5, -3], 1.06, 1),
  key(14.0, [-21, 7.2, 18.5], [12, 0.6, -1], 1.3, 2),
  key(14.9, [-22, 7.8, 21], [12, 0.8, -1], 1.24, 1.5),
  key(17.2, [-80, 21, 60], [31, 0, -2], 1.12, 0),
  key(19.2, [-92, 28, 66], [30, -9, -4], 1.1, -1),
  key(21.5, [-99, 31, 71], [29, -10, -4], 1.12, -1),
];
/** The ship's way in: she comes out of the jump fast, slows, and glides onto the berth. */
const RUN: CamKey[] = ([[0.6, -122], [1.1, -99], [1.7, -80], [2.6, -66], [4, -53], [6.4, -39], [9, -25], [11.6, -10], [13.3, -1.9], [14, 0]] as const).map(([t, x]) => key(t, [x, 0, 0], [0, 0, 0], 1, 0));

/** Where a look along `d` meets the home world (a globe so large that its places do not shift as the camera moves). */
function groundAt(d: V3): { d: V3; n: V3 } {
  const b = dot(d, PC);
  const far = b - Math.sqrt(Math.max(0, b * b - (dot(PC, PC) - 1)));
  return { d, n: unit(sub(mul(d, far), PC)) };
}
const SHELL_R = 54;

const bodyOf = (R: Rows, pos: V3, k: number): Body => ({ R, pos, k, M: place(R, pos, k) });
const apply = (b: Body, v: V3): V3 => [0, 1, 2].map((i) => b.pos[i]! + b.k * dot(b.R[i]!, v)) as V3;

export function createHomecomingHd({ theme, stats, soft }: { theme: CompanyTheme; stats: CampaignStats; soft: boolean }): (Omit<LossScene, "warm"> & { warm(wait: boolean): boolean; dispose(): void }) | undefined {
  const made = createStage(soft);
  if (!made) return undefined;
  const stage: Stage = made;
  const gl = stage.gl;
  const own = light(rgbOf(theme.primary));
  const own2 = light(rgbOf(theme.secondary));
  const glowC = light(rgbOf(theme.glow));
  const white: V3 = [1, 0.96, 0.9];
  const pale = mix3(own, white, 0.55);
  const amber: V3 = [1, 0.42, 0.1];
  const missions = stats.missions.length ? stats.missions : [{ id: "", label: "", tag: "", threat: ["A"] }];
  const n = missions.length;
  const hardens = crystalTimes(n);
  /** Where on the world each stream leaves from: as the eye sees it, and as a place on the globe. */
  const feet = hardens.map((_, i) => {
    const u = n > 1 ? ((i * 0.618 + 0.2) % 1) : 0.4;
    const [az, dep] = [lerp(-62, 34, u) * DEG, (17.5 + 10 * hash01(i * 43 + 5)) * DEG];
    return groundAt([Math.cos(az) * Math.cos(dep), -Math.sin(dep), Math.sin(az) * Math.cos(dep)]);
  });
  const waveFrom = groundAt(unit([0.80, -0.42, -0.42])).n;
  const wheelTurn = (t: number) => 0.055 * t;
  /** The angle of mission i's light: on the wheel where its length is, then racing round the station while the shell is woven. */
  const angleOf = (i: number, t: number): number => sectionAt(i, n) + wheelTurn(Math.min(t, T.WEAVE_AT)) + (t > T.WEAVE_AT ? crystalTurn(t) - crystalTurn(T.WEAVE_AT) : 0);
  const orbit = (i: number, t: number, r = 39): V3 => {
    const a = angleOf(i, t);
    const out = smooth(T.WEAVE_AT, T.WEAVE_AT + 0.7, t);
    const R = lerp(30, r, out);
    return add(HUB, [-5 * out, Math.cos(a) * R, Math.sin(a) * R]);
  };
  /** The last length is in: a light runs once round the whole wheel. */
  const whole = hardens[n - 1]! + 0.75;
  const sky = stage.prog("sky", QUAD_VS, HOME_SKY_FS);
  const final = stage.prog("final", QUAD_VS, FINAL_FS);
  const shellP = stage.prog("shell", SHELL_VS, SHELL_FS, ["pos", "nor", "st", "zz"]);
  type Mesh = { vao: WebGLVertexArrayObject; count: number };
  let wheel: Mesh | undefined;
  let hub!: Mesh;
  let jaw!: Mesh;
  let frame0!: Mesh;
  let sections!: { m: Mesh; at: V3; from: V3 }[][];
  let cells!: Mesh;

  function warm(wait: boolean): boolean {
    if (!stage.warm(wait)) return false;
    if (!wheel) {
      const up = (d: Float32Array): Mesh => ({ vao: stage.mesh(d), count: d.length / 15 });
      const s = buildStation(light(rgbOf(theme.livery), 0.9));
      hub = up(s.hub);
      jaw = up(buildJaw());
      const parts = splitWheel(s.wheel, n);
      frame0 = up(buildFrame(n));
      sections = parts.sections.map((six) => six.map((p) => ({ m: up(p.data), at: p.at, from: p.from })));
      cells = up(buildCells());
      wheel = up(parts.rest);
      if (!wait) return false;
    }
    return true;
  }

  function shipAt(t: number): Body {
    const x = camPath(RUN, t).pos[0];
    const slow = smooth(1.2, 4, t) * (1 - smooth(12.4, 13.8, t));
    const jolt = t > T.DOCK_AT ? Math.exp(-(t - T.DOCK_AT) * 5) * Math.sin((t - T.DOCK_AT) * 26) : 0;
    const come = Math.exp(-Math.max(0, t - T.ARRIVE_AT) * 2.2);
    return bodyOf(turn((1.4 * slow * Math.sin(t * 0.9 + 0.5) - 7 * come) * DEG, (0.4 * slow * Math.sin(t * 0.7) + 0.25 * jolt) * DEG, 0), [x + 0.05 * jolt, 0.12 * slow * Math.sin(t * 0.8), 0], 1);
  }
  /** Escort k's place beside the ship: a wide arrowhead, a little above her on one side and below on the other. */
  const slot = (k: number): V3 => {
    const s = k % 2 ? 1 : -1;
    const r = Math.floor(k / 2);
    return [9 - r * 4.0, 1.4 + r * 0.45 + (s > 0 ? -2.2 : 0.8), s * (6.6 + r * 1.9)];
  };
  function escortAt(k: number, t: number): V3 {
    const s = k % 2 ? 1 : -1;
    const place = slot(k);
    // Once round the ship, drawn in close on the way.
    const turned = spiral(k, t);
    if (turned > 0 && turned < 1) {
      const an = turned * TAU;
      const near = 1 - 0.36 * Math.sin(Math.PI * turned);
      const [y, z] = [place[1], place[2]];
      place[1] = (y * Math.cos(an) - z * Math.sin(an)) * near;
      place[2] = (y * Math.sin(an) + z * Math.cos(an)) * near;
    }
    const at = add(shipAt(t).pos, place);
    at[1] += 0.14 * Math.sin(t * 1.7 + k * 1.9);
    const u = clamp((t - escortIn(k)) / (escortSet(k) - escortIn(k)));
    const e = 1 - Math.pow(1 - u, 2.3);
    // In from behind, wide and from above or below, curling into place.
    at[0] -= (1 - e) * (44 + 14 * hash01(k * 31));
    // Those on the camera's side stay between it and the ship.
    at[2] += s > 0 ? Math.sin(Math.PI * e) * 1.2 - (1 - e) * 1.5 : -Math.sin(Math.PI * e) * 5 - (1 - e) * 8;
    at[1] += (1 - e) * (s > 0 ? 9 : 15) * (0.6 + hash01(k * 37)) - Math.sin(Math.PI * e) * 1.6;
    // After the dock they pull up and away, one after another.
    const p = Math.max(0, t - T.PEEL_AT - k * T.PEEL_STEP);
    at[0] += 9 * p * p;
    at[1] += 7 * p * p;
    at[2] += s * 13 * p * p;
    return at;
  }
  function escortBody(k: number, t: number): Body {
    const [a, b, c] = [escortAt(k, t - 0.05), escortAt(k, t), escortAt(k, t + 0.05)];
    const ship = shipAt(t).pos[0] - shipAt(t - 0.05).pos[0];
    const v = unit(add(sub(c, a), [0.35 + ship, 0, 0]));
    // Banks into its turn.
    const turnZ = (c[2] - 2 * b[2] + a[2]) / 0.0025;
    const bank = clamp(turnZ * 0.018, -1.1, 1.1);
    const z0 = unit(cross(v, [0, 1, 0]));
    const y0 = cross(z0, v);
    const y = add(mul(y0, Math.cos(bank)), mul(z0, Math.sin(bank)));
    const z = cross(v, y);
    return bodyOf([0, 1, 2].map((i) => [v[i]!, y[i]!, z[i]!]) as Rows, b, 3);
  }
  /** A place on the wheel: its angle (as the wheel turns), how far out, how far along its axis (the station's own size). */
  const onWheel = (a: number, r: number, x: number, t: number): V3 => {
    const an = a + wheelTurn(t);
    return add(HUB, [x * BIG, Math.cos(an) * r * BIG, Math.sin(an) * r * BIG]);
  };

  /** How far piece j of length i is still from its place, 1 (not there yet) .. 0. */
  const pieceAway = (i: number, j: number, t: number): number => {
    const u = clamp((t - hardens[i]! + 0.16 - 0.05 * j) / 0.62);
    return u <= 0 ? 1 : 0.999 * Math.pow(1 - u, 2.6);
  };

  return {
    warm,
    dispose: () => stage.dispose(),
    draw(g, w, h, t, free) {
      warm(true);
      const { quality, full, pw, ph } = stage.frame(g, w, h, t);
      const kD = smooth(T.DEBRIEF_AT - 0.2, T.DEBRIEF_AT + 1.0, t);
      const frame = frameOf(w, h, free, kD);
      const s = frame.s;
      const q = (rank: number) => rank < 0.35 + quality * 0.65;
      const came = t - T.ARRIVE_AT;
      const docked = t - T.DOCK_AT;

      /* ---- The camera. ---- */
      const c0 = camPath(WAY, t);
      const sk = (came > 0 ? 0.8 * Math.exp(-came * 3) : 0) + (docked > 0 ? 0.35 * Math.exp(-docked * 6) : 0);
      const jig = (f: number, p: number) => Math.sin(t * f + p) + 0.6 * Math.sin(t * f * 1.61 + p * 2.3);
      const pos = add(c0.pos, [0.05 * sk * jig(53, 1), 0.1 * sk * jig(61, 2), 0.05 * sk * jig(47, 5)]);
      const f = unit(sub(c0.aim, pos));
      const r0 = unit(cross(f, [0, 1, 0]));
      const d0 = mul(cross(r0, f), -1);
      const ro = (c0.roll + 0.7 * sk * jig(39, 3)) * DEG;
      const tall = smooth(1, 0.62, w / h) * (1 - kD);
      const cam: Cam = {
        pos,
        f,
        r: add(mul(r0, Math.cos(ro)), mul(d0, Math.sin(ro))),
        d: add(mul(r0, -Math.sin(ro)), mul(d0, Math.cos(ro))),
        focal: s * c0.f * (1 - 0.12 * tall) * (1 - 0.2 * kD),
        cx: frame.cx,
        cy: frame.cy,
      };
      const VP = viewProj(cam, w, h, 420);
      const project = (p: V3): [number, number, number] | undefined => {
        const v = sub(p, cam.pos);
        const z = dot(v, cam.f);
        return z < 0.2 ? undefined : [cam.cx + (cam.focal * dot(v, cam.r)) / z, cam.cy + (cam.focal * dot(v, cam.d)) / z, z];
      };

      /* ---- Where everything is, and its light. ---- */
      const ship = shipAt(t);
      const here = came >= 0;
      if (came >= 0 && came < 0.45) {
        // Drawn out along her way as she drops out of the jump.
        const long = 1 + 9 * Math.pow(1 - smooth(0, 0.42, came), 2);
        for (const i of [0, 1, 2]) ship.M[i]! *= long;
      }
      const jump = came >= 0 ? Math.exp(-came * 3.4) : 0.6 * smooth(-0.5, 0, came);
      let boom: V3 = [0, 0, 0];
      let boomK = 0;
      hardens.forEach((b, i) => {
        const e = t >= b ? Math.exp(-(t - b) * 2.2) : 0;
        boom = add(boom, mul(i % 2 ? own2 : own, e));
        boomK += e;
      });
      const closed = shellClosed(t);
      const wave = waveRun(t);
      const beat = t >= T.WAVE_AT ? Math.exp(-(t - T.WAVE_AT) * 2.4) : 0;
      const woven = smooth(0, 1, closed);
      const lit = ringLit(t) / T.RING_SEGMENTS;
      const lamps: ShipLight["lamps"] = [];
      const berth: V3 = [8.4, 0, 0];
      lamps.push({ p: add(berth, [1.5, 3.4, 2.6]), r: 1.2, col: mul(amber, 5 + 6 * smooth(10, 13.6, t)) });
      lamps.push({ p: [-2, -4.4, 0], r: 1.5, col: mul(pale, 7 * lit) });
      if (docked >= 0) lamps.push({ p: add(berth, [0.4, 0, 1.4]), r: 0.4, col: mul(pale, 40 * Math.exp(-docked * 5) + 2) });
      const shipLight: ShipLight = {
        key: KEY,
        keyCol: [4.6, 3.2, 2.1],
        kick: unit([0.8, 0.35, -0.5]),
        kickCol: add(mul(boom, 0.9), add(mul(pale, 0.35 + 0.9 * lit + 0.9 * woven + 5 * beat), mul(pale, 16 * (came >= 0 ? Math.exp(-came * 5) : 0)))),
        glowCol: add(mul(boom, 0.4), mul(own, 0.1 + 0.25 * lit + 0.35 * woven + 1.5 * beat)),
        sky: [0.02, 0.032, 0.062],
        fillCol: [0.13, 0.2, 0.36],
        haze: [0.02, 0.03, 0.055],
        lamps,
        power: 0.3 + 0.85 * (1 - smooth(9, 13.6, t)) + 1.2 * Math.exp(-Math.max(0, came) * 1.6) - 0.24 * smooth(13.7, 14.7, t),
      };
      stage.shadows(ship, KEY);
      stage.begin(pw, ph, cam, VP, cam.focal * full, t);

      const u1 = (p: typeof sky, name: string, v: number) => gl.uniform1f(p.u(name), v);
      const u3 = (p: typeof sky, name: string, v: V3) => gl.uniform3f(p.u(name), v[0], v[1], v[2]);
      gl.useProgram(sky.p);
      bindTex(gl, sky, "tV", 0, stage.block, gl.TEXTURE_3D);
      gl.uniformMatrix3fv(sky.u("cam"), false, [...cam.r, ...cam.d, ...cam.f]);
      gl.uniform4f(sky.u("lens"), w / cam.focal, -h / cam.focal, -cam.cx / cam.focal, (h - cam.cy) / cam.focal);
      u3(sky, "Pc", PC);
      u3(sky, "dayD", DAY);
      u3(sky, "moonD", MOON);
      u3(sky, "own", own);
      u3(sky, "own2", own2);
      u3(sky, "glowC", glowC);
      u1(sky, "px", 1 / (cam.focal * full));
      u1(sky, "T", t);
      u1(sky, "fest", smooth(T.ACT_AT[2], T.RING_FULL, t));
      u1(sky, "wave", wave);
      u3(sky, "waveN", waveFrom);
      span(12).forEach((i) => {
        const [foot, b] = [feet[i], hardens[i] ?? 0];
        const k = foot ? smooth(b - T.RISE - 0.7, b - T.RISE + 0.1, t) * (1 - smooth(b - 0.6, b + 1.2, t)) : 0;
        gl.uniform4f(sky.u(`foot[${i}]`), foot?.n[0] ?? 0, foot?.n[1] ?? 0, foot?.n[2] ?? 0, k);
      });
      stage.quad();

      /* ---- Solid things. ---- */
      if (here) stage.ship(ship, shipLight);
      else {
        // The station needs the light set even before the ship is there: she waits far out of sight.
        stage.ship(bodyOf(turn(0, 0, 0), [-400, -300, 0], 1), shipLight);
      }
      const wing = span(T.ESCORTS).filter((i) => t > escortIn(i) - 0.02 && t < T.PEEL_AT + i * T.PEEL_STEP + 2.6);
      const wingB = wing.map((i) => escortBody(i, t));
      for (const b of wingB) stage.solid(stage.escort.vao, stage.escort.count, b);
      const spin = bodyOf(turn(wheelTurn(t), 0, 0), HUB, BIG);
      stage.solid(wheel!.vao, wheel!.count, spin, 0.1);
      // Each mission's length of the wheel: an open frame until its light arrives; then its pieces come in and close it.
      if (t < whole) stage.solid(frame0.vao, frame0.count, spin, 0.2);
      sections.forEach((six, i) =>
        six.forEach((p, j) => {
          const away = pieceAway(i, j, t);
          if (away < 1 && p.m.count) stage.solid(p.m.vao, p.m.count, bodyOf(spin.R, apply(spin, mul(p.from, away)), BIG), 0.1);
        }),
      );
      stage.solid(hub.vao, hub.count, bodyOf(turn(0, 0, 0), HUB, BIG), 0.12);
      const shut = smooth(T.DOCK_AT - 0.45, T.DOCK_AT, t);
      for (const i of span(4)) {
        const a = (i + 0.5) * (TAU / 4);
        const [y, z]: V3[] = [[0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]];
        const R = [0, 1, 2].map((j) => [j === 0 ? 1 : 0, y![j]!, z![j]!]) as Rows;
        stage.solid(jaw.vao, jaw.count, bodyOf(R, add([8.5, 0.1, 0], mul(y!, lerp(4.4, 2.15, shut * shut))), 2.4));
      }

      /* ---- Everything made of light. ---- */
      stage.glowOn();
      const { dots, ribbons } = stage;
      // The jump: light gathers far off, then a white flash, a ring thrown out, the torn streak behind her.
      if (came < 2.4) {
        const P: V3 = [-122, 0, 0];
        if (came < 0) {
          const e = smooth(-0.5, 0, came);
          dots.add(P, 1 + 7 * e, own, 2.4 * e, 0.4);
          dots.add(P, 0.4 + 2 * e, white, 6 * e);
          for (const i of span(160)) {
            const u = clamp((came + 0.55 - 0.2 * hash01(i * 7)) / 0.45);
            const d = unit([hash01(i * 11) - 0.5, hash01(i * 13) - 0.5, hash01(i * 17) - 0.5]);
            const way = (x: number) => add(P, mul(d, 16 * Math.pow(1 - clamp(x), 1.6)));
            if (u > 0 && u < 1) ribbons.strip([way(u - 0.08), way(u)], () => 0.09, (x) => mul(pale, 3 * x * u), 0, hash01(i));
          }
        } else {
          const fl = Math.exp(-came * 4.5);
          dots.add(add(P, [6, 0, 0]), 26 * (0.4 + 0.6 * fl), pale, 3.2 * fl, 0.35);
          dots.add(P, 9 * fl + 1, white, 12 * fl);
          const front = ship.pos[0] - 8;
          const st = Math.exp(-came * 2.6);
          ribbons.strip(span(13).map((x) => [lerp(-190, front, x / 12), 0.3, 0] as V3), (x) => 0.4 + 2.4 * x * st, (x) => mul(own, 1.5 * st * x * x), 2);
          for (const i of span(520)) {
            if (!q(hash01(i * 19))) continue;
            const a = hash01(i * 23) * TAU;
            const v = 20 * (0.45 + 0.75 * hash01(i * 29));
            const go = (x: number): V3 => {
              const r = v * (1 - Math.exp(-Math.max(0, x) * 2.6)) + 1.5;
              return [P[0] + 10 * (1 - Math.exp(-x * 3)) * hash01(i * 37) + 2, Math.cos(a) * r, Math.sin(a) * r];
            };
            ribbons.strip([go(came - 0.09), go(came)], (x) => 0.05 + 0.1 * x, (x) => mul(i % 4 ? own : white, 3.4 * x * Math.pow(1 - came / 2.4, 1.6)), 0, hash01(i));
          }
          // Threads of the jump still clinging to the hull.
          for (const i of span(44)) {
            const a = hash01(i * 41) * TAU;
            const x0 = 8 - 16 * hash01(i * 43) - came * 26 * hash01(i * 47);
            const r = 1.6 + 1.2 * hash01(i * 53);
            const p = (d: number) => apply(ship, [x0 - d, 0.6 + Math.cos(a) * r, Math.sin(a) * r * 1.3]);
            ribbons.strip([p(5), p(2.5), p(0)], (x) => 0.03 + 0.05 * x, (x) => mul(pale, 3 * x * Math.exp(-came * 2.4)), 0, hash01(i));
          }
        }
      }
      // Guide lights along the way in: buoys whose light runs towards the berth.
      const guide = smooth(1.4, 3.2, t) * (1 - 0.6 * smooth(14, 15, t));
      for (const i of span(40)) {
        const x = 5 - i * 3.6;
        const run = Math.pow(0.5 + 0.5 * Math.cos((i * 0.42 + t * 5.2) % TAU), 6);
        for (const z of [-5.6, 5.6]) {
          dots.add([x, -5.2, z], 0.5, amber, guide * (0.35 + 1.6 * run), 0.6);
          dots.add([x, -5.2, z], 0.13, white, guide * (0.8 + 5 * run));
        }
      }
      // The wheel's lights: dim amber, then length by length in the Company's colours, each with a flare.
      const N = T.RING_SEGMENTS;
      const litN = ringLit(t);
      for (const j of span(N)) {
        const a = -(j / N) * TAU - 1.2;
        const half = (TAU / N) * 0.40;
        // A length that is still missing has no light yet.
        const part = sectionOf(a, n);
        const from = Math.max(T.RING_AT + (j / N) * (T.RING_FULL - T.RING_AT), part < 0 ? 0 : hardens[part]! + 0.5);
        const on = j < litN && t >= from;
        const age = t - from;
        // Once all is built, a light runs both ways round it.
        const lap = (t - whole) / 1.1;
        const pass = lap > 0 && lap < 1.3 ? Math.exp(-Math.pow((lap - Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI) * 5, 2)) : 0;
        const flare = on ? Math.max(Math.exp(-age * 3.6), pass) : 0;
        const col = j % 2 ? own : own2;
        if (on)
          for (const [r, x, wd] of [[15.0, -1.42, 0.55], [16.0, 0, 0.7], [15.0, 1.42, 0.4]] as const) {
            ribbons.strip(span(7).map((e) => onWheel(a - half + (e / 6) * 2 * half * smooth(0, 0.3, age), r, x, t)), () => wd * (1 + 1.6 * flare), () => mul(mix3(col, white, 0.25 + 0.4 * flare), 1.5 + 5 * flare), 3);
            if (flare > 0.05) dots.add(onWheel(a, r, x, t), 6 * flare + 1, col, 1.4 * flare, 0.4);
          }
        const blink = 0.5 + 0.5 * Math.sin(t * 4 + j * 1.7);
        dots.add(onWheel(a - half * 1.25, 16.25, 0, t), 0.8, on ? col : amber, on ? 1.4 : 0.35 + 0.5 * blink);
        // Sparks run off each length as it lights.
        if (on && age < 0.9)
          for (const e of span(16)) {
            const o = onWheel(a + (hash01(j * 7 + e) - 0.5) * 2 * half, 15.6, -1.3, t);
            const d: V3 = [-(2 + 6 * hash01(j * 11 + e)), (hash01(j * 13 + e) - 0.5) * 7, (hash01(j * 17 + e) - 0.5) * 7];
            const go = (x: number) => add(o, mul(d, 1 - Math.exp(-Math.max(0, x) * 3)));
            ribbons.strip([go(age - 0.08), go(age)], () => 0.08, (x) => mul(e % 2 ? pale : col, 3.4 * x * (1 - age / 0.9)), 0, hash01(e));
          }
      }
      // The hub's beacons and the light in the berth.
      const blinks = Math.pow(0.5 + 0.5 * Math.sin(t * 3.1), 8);
      dots.add(add(HUB, [19.5, 5.2, 0]), 1.6, own, 0.5 + 2 * blinks);
      dots.add(add(HUB, [-24.6, 0, 0]), 1.6, amber, 0.8, 0);
      for (const i of span(12)) dots.add(add([8.9, 0.1, 0], [0, Math.cos((i / 12) * TAU) * 4.3, Math.sin((i / 12) * TAU) * 4.3]), 0.42, docked >= 0 ? own : amber, 1.4 + (docked >= 0 ? 4 * Math.exp(-docked * 3) : 1.2 * Math.pow(0.5 + 0.5 * Math.sin(t * 7 - i), 4)));
      // Home traffic: small lights on their lanes round the station and over the world.
      for (const i of span(70)) {
        const a = hash01(i * 61) * TAU;
        const v = (0.02 + 0.05 * hash01(i * 67)) * (i % 2 ? 1 : -1);
        const r = 44 + 70 * hash01(i * 71);
        const p = (x: number): V3 => add(HUB, [Math.cos(a + v * x) * r + 10, -12 + 30 * (hash01(i * 73) - 0.5) + 5 * Math.sin(a * 3 + v * x * 2), Math.sin(a + v * x) * r - 20]);
        dots.add(p(t), 0.32, i % 3 ? white : amber, 1.2 + 0.6 * Math.sin(t * 5 + i));
        ribbons.strip([p(t - 0.9), p(t - 0.45), p(t)], (x) => 0.03 + 0.08 * x, (x) => mul(i % 3 ? own : amber, 0.7 * x * x), 0, hash01(i));
      }
      // The escorts' trails.
      wing.forEach((i) => {
        const len = 0.5 + 0.7 * (1 - smooth(escortSet(i) - 0.5, escortSet(i) + 0.6, t)) - 0.25 * smooth(0, 0.8, t - T.PEEL_AT - i * T.PEEL_STEP) + 0.55 * Math.sin(Math.PI * spiral(i, t - 0.15));
        const K = 24;
        const pts = span(K + 1).map((e) => add(escortAt(i, t - len * (1 - e / K)), [-0.6, 0, 0]));
        // Never a broad band where it passes close by the camera.
        const far = pts.map((p) => 0.0045 * Math.hypot(...sub(p, cam.pos)));
        const moving = clamp(Math.hypot(...sub(escortAt(i, t), escortAt(i, t - 0.1))) / 1.4);
        ribbons.strip(pts, (x) => Math.min(0.05 + 0.13 * x, far[Math.round(x * K)]!), (x) => mul(mix3(own, pale, x), (t > T.PEEL_AT ? 0.8 : 1.5 + 1.2 * Math.sin(Math.PI * spiral(i, t - 0.15))) * x * x * moving), 0, hash01(i), 4);
      });
      // The world answers: a braided stream of light climbs from its night side for each mission won ...
      hardens.forEach((b, i) => {
        const age = t - b;
        const col = i % 2 ? own2 : own;
        if (age > -T.RISE && age < 0.7) {
          const P = orbit(i, t);
          const F = add(cam.pos, mul(feet[i]!.d, 330));
          const mid = add(mix3(F, P, 0.62), [0, -26 - 10 * hash01(i * 7), 0]);
          const way = (u: number): V3 => {
            const v = 1 - u;
            return [0, 1, 2].map((x) => v * v * F[x]! + 2 * v * u * mid[x]! + u * u * P[x]!) as V3;
          };
          const head = Math.pow(clamp((age + T.RISE) / T.RISE), 0.8);
          const tail = Math.pow(clamp((age + 0.55) / 1.25), 1.6);
          if (head > tail) {
            const N = 44;
            const wide = (p: V3) => Math.hypot(...sub(p, cam.pos));
            const line = span(N + 1).map((e) => lerp(tail, head, e / N));
            const pts = line.map(way);
            const far = pts.map(wide);
            const fall = (x: number) => Math.min(1, x * 5) * Math.min(1, (1 - x) * 9 + 0.35);
            // A soft body, three strands wound round it, and grains that run up it.
            ribbons.strip(pts, (x) => 0.021 * far[Math.round(x * N)]! * (1 - 0.6 * line[Math.round(x * N)]!), (x) => mul(col, 0.62 * fall(x)), 0, hash01(i), 9);
            for (const s of span(3)) {
              const strand = pts.map((p, e) => {
                const an = line[e]! * 21 - t * 5 + (s * TAU) / 3;
                const r = 0.0150 * far[e]! * (0.6 + 0.4 * Math.sin(line[e]! * 9 + s)) * (1 - 0.75 * Math.pow(line[e]!, 6));
                return add(p, add(mul(cam.r, Math.cos(an) * r), mul(cam.d, Math.sin(an) * r * 0.6)));
              });
              ribbons.strip(strand, (x) => 0.0021 * far[Math.round(x * N)]!, (x) => { const e = x * N; const front = Math.sin(line[Math.round(e)]! * 21 - t * 5 + (s * TAU) / 3); return mul(mix3(col, white, 0.25), (0.75 + 0.6 * front) * 1.3 * fall(x)); }, 0, hash01(i * 3 + s), 5);
            }
            for (const e of span(260)) {
              if (!q(hash01(e * 5 + i))) continue;
              const u = tail + (head - tail) * ((hash01(e * 7 + i * 3) + t * (0.5 + 0.5 * hash01(e * 11))) % 1);
              const p = way(u);
              const fr = wide(p);
              const an = hash01(e * 13) * TAU + t * 5;
              const r = fr * 0.024 * Math.sqrt(hash01(e * 17)) * (1 - 0.6 * u);
              dots.add(add(p, add(mul(cam.r, Math.cos(an) * r), mul(cam.d, Math.sin(an) * r))), fr * (0.0009 + 0.0014 * hash01(e * 19)), mix3(col, white, 0.4), 2.2 * fall((u - tail) / (head - tail + 1e-4)));
            }
            const hp = way(head);
            dots.add(hp, wide(hp) * 0.018, col, 1.3, 0.35);
            dots.add(hp, wide(hp) * 0.0045, white, 6);
          }
        }
        // Until then: work lights blinking on the open frame.
        if (age < 0.2)
          for (const e of [-0.8, 0, 0.8]) dots.add(onWheel(sectionAt(i, n) + e * sectionHalf(n), 16.1, 0, t), 0.9, amber, (0.5 + 1.8 * Math.pow(0.5 + 0.5 * Math.sin(t * 5 + i * 1.9 + e), 6)) * smooth(1.5, 3, t) * smooth(0.2, 0, age), 0.4);
        // The pieces come in white-hot; the joints flash as they close, and sparks run off them.
        if (age > -0.2 && age < 1.6) {
          sections[i]!.forEach((p, j) => {
            const far = pieceAway(i, j, t);
            if (far >= 1) return;
            const spin = bodyOf(turn(wheelTurn(t), 0, 0), HUB, BIG);
            const at = apply(spin, add(p.at, mul(p.from, far)));
            const hot = Math.exp(-Math.max(0, age - 0.1) * 2.6);
            dots.add(at, 5.5, col, 0.8 * hot, 0.25);
            const back = apply(spin, add(p.at, mul(p.from, Math.min(1.25, far * 1.5 + 0.05))));
            if (far > 0.02) ribbons.strip([back, mix3(back, at, 0.5), at], (x) => 0.4 + 1.6 * x, (x) => mul(mix3(col, white, 0.3), 1.6 * x * Math.min(1, far * 4)), 0, hash01(i * 7 + j), 5);
          });
          const shutAt = age - 0.42;
          if (shutAt > 0) {
            const fl = Math.exp(-shutAt * 4);
            const H0 = sectionHalf(n);
            for (const e of [-1, -0.34, 0.34, 1]) {
              const a = sectionAt(i, n) + e * H0;
              ribbons.strip(span(9).map((x) => { const an = (x / 8) * TAU; return onWheel(a, 15 + Math.cos(an) * 1.02, Math.sin(an) * 1.42, t); }), () => 0.28 + 0.5 * fl, () => mul(mix3(col, white, 0.5), 5.5 * fl), 0, hash01(e + 3));
              for (const x of span(16)) {
                const o = onWheel(a, 15 + 1.1 * Math.cos(x), 1.5 * Math.sin(x), t);
                const d = add(mul(unit(sub(o, HUB)), 3 + 6 * hash01(x * 7 + i)), [(hash01(x * 11 + i) - 0.5) * 14, (hash01(x * 13) - 0.5) * 6, (hash01(x * 17) - 0.5) * 6]);
                const go = (y: number) => add(o, mul(d, 1 - Math.exp(-Math.max(0, y) * 2.6)));
                ribbons.strip([go(shutAt - 0.08), go(shutAt)], () => 0.09, (y) => mul(x % 3 ? [1.6, 0.95, 0.42] : pale, 4 * y * Math.pow(clamp(1 - shutAt / 1.1), 1.5)), 0, 0.5);
              }
            }
          }
        }
        if (age > -0.35 && age < 1.5) {
          const P = orbit(i, t);
          for (const e of span(110)) {
            if (!q(hash01(e * 3 + i))) continue;
            const u = clamp((age + 0.35 - 0.5 * hash01(e * 23)) / 0.9);
            if (u <= 0 || u >= 1) continue;
            const p = (x: number): V3 => {
              const v = clamp(x);
              const an = hash01(e * 29) * TAU + v * 8;
              const r = 7.5 * Math.pow(1 - v, 1.5) + 0.6;
              return add(P, [Math.sin(an * 1.3 + e) * r * 0.5, Math.cos(an) * r, Math.sin(an) * r]);
            };
            ribbons.strip([p(u - 0.07), p(u - 0.035), p(u)], (x) => 0.04 + 0.07 * x, (x) => mul(mix3(col, white, 0.3 + 0.4 * u), 3.2 * x * Math.sin(Math.PI * u)), 0, hash01(e));
          }
          if (age > 0) dots.add(P, 11, col, 0.8 * Math.exp(-age * 3), 0.25);
        }
        // While the shell is woven its light leaves the wheel and races round the station.
        const comet = smooth(T.WEAVE_AT - 0.1, T.WEAVE_AT + 0.25, t) * (1 - smooth(T.WEAVE_FULL - 0.1, T.WEAVE_FULL + 0.5, t));
        if (comet > 0.01) {
          const P = orbit(i, t);
          dots.add(P, 3.4, col, 1.5 * comet, 0.3);
          dots.add(P, 0.7, white, 5 * comet);
          const pace = (crystalTurn(t) - crystalTurn(t - 0.1)) / 0.1;
          const len = clamp((pace - 0.2) * 0.3) * 0.26 * comet;
          if (len > 0.02)
            for (const s of span(3)) ribbons.strip(span(19).map((e) => add(orbit(i, t - len * (1 - e / 18), 39 + (s - 1) * (0.4 + 1.6 * (1 - e / 18))), [Math.sin(e * 0.5 + s * 2.1 + t * 6) * 1.2 * (1 - e / 18), 0, 0])), (x) => (s === 1 ? 1.5 : 0.75) * (0.25 + 0.75 * x), (x) => mul(mix3(col, white, 0.3 * x), (s === 1 ? 1.1 : 0.7) * x * x * clamp(len * 6)), 0, hash01(i + s * 7), 5);
          if (len > 0.05)
            for (const e of span(46)) {
              if (!q(hash01(e * 3 + i))) continue;
              const u = (hash01(e * 7 + i) + t * 0.9) % 1;
              dots.add(add(orbit(i, t - len * 1.8 * u, 39 + 4 * u * (hash01(e * 11) - 0.5)), [4 * u * (hash01(e * 13) - 0.5), 0, 0]), 0.10 + 0.16 * hash01(e * 17), mix3(col, white, 0.4), 2.6 * (1 - u) * clamp(len * 6));
            }
          // (Not across the station once the front has gone round to its far side.)
          const feeds = 1 - smooth(0.5, 0.72, closed);
          // While the shell closes, each feeds it: threads of grains out to the front.
          if (closed > 0 && closed < 0.72)
            for (const s of span(5)) {
              const fa = Math.min(Math.PI, closed * 1.32 * Math.PI) - 0.12 * hash01(s + i * 5);
              const an = angleOf(i, t) - 0.35 + (s - 2) * 0.24;
              const Q = add(HUB, mul([-Math.cos(fa), Math.sin(fa) * Math.cos(an), Math.sin(fa) * Math.sin(an)], SHELL_R));
              const bow = add(mix3(P, Q, 0.5), mul(unit(sub(mix3(P, Q, 0.5), HUB)), 6));
              const pts = span(13).map((e) => { const u = e / 12; const v = 1 - u; return [0, 1, 2].map((x) => v * v * P[x]! + 2 * v * u * bow[x]! + u * u * Q[x]!) as V3; });
              for (const e of span(16)) {
                const u = (hash01(e * 7 + s * 3 + i) + t * 1.7) % 1;
                const at = pts[Math.round(u * 12)]!;
                const next = pts[Math.min(12, Math.round(u * 12) + 1)]!;
                dots.add(add(mix3(at, next, u * 12 - Math.round(u * 12) + 0.5), mul([hash01(e * 11) - 0.5, hash01(e * 13) - 0.5, hash01(e * 17) - 0.5], 1.6)), 0.16 + 0.14 * hash01(e * 19), mix3(col, white, 0.45), 2.4 * feeds * Math.sin(Math.PI * u) * smooth(0, 0.1, closed));
              }
              ribbons.strip(pts, () => 0.5, (x) => mul(mix3(col, white, 0.2), 0.8 * feeds * (0.3 + x)), 0, hash01(i * 9 + s), 4, -t * 9);
              dots.add(Q, 1.5, col, 1.1 * feeds, 0.4);
            }
        }
      });
      const hard = (p: typeof shellP) => {
        gl.useProgram(p.p);
        gl.uniformMatrix4fv(p.u("VP"), false, VP);
        bindTex(gl, p, "tN", 2, stage.noise);
        u3(p, "eye", cam.pos);
        u1(p, "T", t);
      };
      if (closed > 0) {
        hard(shellP);
        u3(shellP, "at", HUB);
        u1(shellP, "size", SHELL_R);
        u3(shellP, "own", own);
        u3(shellP, "own2", own2);
        u1(shellP, "shut", closed);
        u1(shellP, "beat", beat);
        u1(shellP, "dim", 1 - 0.35 * smooth(T.WAVE_AT + 0.8, T.DEBRIEF_AT + 0.8, t));
        gl.bindVertexArray(cells.vao);
        gl.drawArrays(gl.TRIANGLES, 0, cells.count);
      }
      // The beat throws a ring of grains off the shell, out over the world.
      const thrown = t - T.WAVE_AT;
      if (thrown > 0 && thrown < 2.6)
        for (const e of span(420)) {
          if (!q(hash01(e * 31))) continue;
          const a = hash01(e * 37) * TAU;
          const v = 150 * (0.72 + 0.35 * hash01(e * 41));
          const d = unit([Math.cos(a), -0.16 + 0.1 * (hash01(e * 43) - 0.5), Math.sin(a)]);
          const go = (x: number) => add(HUB, mul(d, SHELL_R * 0.96 + v * (1 - Math.exp(-Math.max(0, x) * 0.8))));
          ribbons.strip([go(thrown - 0.10), go(thrown - 0.05), go(thrown)], (x) => 0.07 + 0.13 * x, (x) => mul(mix3(e % 3 ? own : own2, white, 0.4), 3 * x * x * Math.pow(1 - thrown / 2.6, 1.4)), 0, hash01(e));
        }
      // The clamps: a flash, sparks, a breath of vapour.
      if (docked >= 0 && docked < 2.5) {
        const fl = Math.exp(-docked * 5);
        dots.add([8.6, 0.1, 0], 5.5 * (0.4 + 0.6 * fl), pale, 2.2 * fl, 0.4);
        for (const i of span(4)) {
          const a = (i + 0.5) * (TAU / 4);
          const o: V3 = [7.2, 0.1 + Math.cos(a) * 1.5, Math.sin(a) * 1.5];
          dots.add(o, 1.8 * fl + 0.2, white, 8 * fl);
          for (const e of span(34)) {
            const d: V3 = [-(1 + 5 * hash01(i * 5 + e)), Math.cos(a) * 2 + (hash01(i * 7 + e * 3) - 0.5) * 7, Math.sin(a) * 2 + (hash01(i * 11 + e * 5) - 0.5) * 7];
            const go = (x: number) => add(o, mul(d, (1 - Math.exp(-Math.max(0, x) * 3.4)) * 0.8));
            if (docked < 1) ribbons.strip([go(docked - 0.06), go(docked)], () => 0.03, (x) => mul(e % 3 ? [1.6, 0.9, 0.4] : pale, 5 * x * Math.pow(1 - docked, 1.5)), 0, hash01(e));
          }
          for (const e of span(16)) {
            const u = 1 - Math.exp(-docked * 1.8);
            const p = add(o, [-(0.5 + 3.5 * hash01(i * 13 + e)) * u, (Math.cos(a) * 3.2 + (hash01(i * 17 + e) - 0.5) * 2.4) * u, (Math.sin(a) * 3.2 + (hash01(i * 19 + e) - 0.5) * 2.4) * u]);
            dots.add(p, 0.3 + 1.7 * u, [0.55, 0.65, 0.8], 0.10 * Math.pow(clamp(1 - docked / 2.5), 1.5), 0);
          }
        }
      }
      // Dust adrift round the camera: her speed shows in it.
      const box = 30;
      const speed = shipAt(t).pos[0] - shipAt(t - 0.03).pos[0];
      for (const e of span(260)) {
        if (!q(hash01(e * 199 + 4))) continue;
        const c = add(cam.pos, mul(cam.f, box * 0.5));
        const p = [0, 1, 2].map((x) => {
          const v = hash01(e * 191 + x * 7 + 1) * box;
          return v - Math.floor((v - c[x]!) / box + 0.5) * box;
        }) as V3;
        const edge = 1 - Math.max(...p.map((v, x) => Math.abs(v - c[x]!))) / (box / 2);
        dots.add(p, 0.012 + 0.018 * hash01(e * 193), [1, 0.85, 0.7], clamp(edge * 4) * (0.4 + 0.2 * clamp(speed)));
      }
      stage.energy();
      if (here) stage.flames(ship, shipLight, true);
      for (const b of wingB) stage.flames(b, shipLight, false);

      /* ---- The finish. ---- */
      const jp = project(came < 2 ? [-122, 0, 0] : HUB);
      stage.finish(final, (X) => {
        const [ex, ey] = jp ? [jp[0], jp[1]] : [w / 2, h / 2];
        const seen = jp ? 1 : 0;
        gl.uniform2f(X.u("eyeUV"), ex / w, 1 - ey / h);
        u3(X, "rayCol", mix3(own, white, 0.4));
        u3(X, "flashCol", mul(mix3(own, white, 0.6), 2.6));
        u1(X, "T", t);
        u1(X, "rays", came < 1.6 ? seen * 1.6 * jump : 0.5 * beat);
        u1(X, "flash", came >= 0 && came < 2 ? 0.5 * seen * Math.exp(-came * 9) : 0.13 * beat * beat);
        u1(X, "shake", sk * 0.7);
        u1(X, "open", smooth(0, 0.5, t));
        const beaten = t - T.WAVE_AT;
        u1(X, "ripple", beaten > 0 ? 0.3 + beaten * 0.7 : came >= 0 ? 0.02 + came * 1.3 : 0);
        u1(X, "rippleK", beaten > 0 ? (beaten < 1.2 ? 0.55 * seen * (1 - beaten / 1.2) : 0) : came >= 0 && came < 0.9 ? seen * (1 - came / 0.9) : 0);
        u1(X, "vig", 1);
        u1(X, "desat", 0);
      });
      stage.show(g, w, h);

      /* ---- Words: the mission each length of the wheel is for; the berth. ---- */
      g.save();
      g.textAlign = "center";
      g.textBaseline = "middle";
      const [c1, c2] = [rgbOf(theme.primary), rgbOf(theme.secondary)];
      const say = (text: string, p: [number, number, number] | undefined, alpha: number, size: number, col: readonly number[]) => {
        if (!p || alpha <= 0.01) return;
        g.globalAlpha = clamp(alpha);
        g.font = `600 ${Math.max(10, Math.round(s * size))}px ${titleFont()}`;
        g.fillStyle = rgba(col.map((x) => Math.round(lerp(x, 255, 0.4))) as [number, number, number], 0.95);
        g.fillText(text, p[0], p[1]);
      };
      g.shadowColor = "rgba(0,8,20,0.9)";
      g.shadowBlur = 8;
      const named = 1 - smooth(T.WEAVE_AT - 0.4, T.WEAVE_AT + 0.2, t);
      hardens.forEach((b, i) => say(missions[i]?.tag || `M${i + 1}`, project(onWheel(sectionAt(i, n), 18.4, 0, t)), smooth(0.2, 0.6, t - b) * named, 0.022, i % 2 ? c2 : c1));
      if (docked >= 0) say("BERTH 01 · CLAMPS LOCKED", project([7.4, -4.6, 3]), smooth(0, 0.5, docked) * named * 0.9, 0.018, c1);
      g.restore();
    },
  };
}
