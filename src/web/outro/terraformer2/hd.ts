/**
 * Terraformer 2.0 in high detail (designer 2026-12-24: "In the same way, start improving visuals for other
 * outros"; the seventh), and longer, with a sunrise and a living world of their own (dawn.ts). Until the last
 * pylon stands, the story and its moments are the first film's (scene.ts, timeline.ts), so the sound fits.
 *
 * Drawn by the graphics card (outro/hd/kit.ts) in one real space: the sector's middle at 0 on the ground, the
 * capital ship HIGH above it; the storm deck between DECK_LOW and DECK_TOP is a real body of cloud (shaders.ts)
 * that each pylon blows a hole in, and that the fronts of living land eat from below.
 *
 * Every moving thing is worked out from the film time alone.
 */

import { titleFont } from "../../fonts.js";
import { frameOf, rgba, rgbOf, smooth } from "../loss/kit.js";
import { hash01 } from "../loss/timeline.js";
import type { CompanyTheme } from "../types.js";
import { bindTex, dropTarget, makeTarget, type Target } from "../../briefing/styles/intro2/hd/gl.js";
import { place, turn, viewProj, type Cam } from "../../briefing/styles/intro2/hd/scene.js";
import { QUAD_VS } from "../../briefing/styles/intro2/hd/shaders.js";
import { add, clamp, cross, dot, lerp, mix3, mul, sub, TAU, unit, type V3 } from "../../briefing/styles/intro2/math3.js";
import type { HdFilm } from "../hd/choose.js";
import { camPath, createStage, light, type Body, type CamKey, type Rows, type ShipLight, type Stage } from "../hd/kit.js";
import { FINAL_FS } from "../hd/shaders.js";
import { DAWN, lifeReach, sunUp } from "./dawn.js";
import { buildBay, buildPylon, buildWing, HINGE, JETS, TOP } from "./pylon.js";
import { AIR_FS, WORLD_FS } from "./shaders.js";
import { anchorTimes, BEAM_DELAY, DOORS_AT, DOORS_OPEN_AT, DRIFT, ENTRY_AT, LOWER, pylonCount, releaseTimes, SEED_DELAY, sitePlaces } from "./timeline.js";

const DEG = Math.PI / 180;
const span = (n: number) => Array.from({ length: n }, (_, k) => k);
const RP = 1500;
const HIGH = 38;
const DECK_LOW = 5;
const DECK_TOP = 12.5;
/** Where the pylons wait over their sites, and when all of them have got there. */
const WAIT = 17;
const WAIT_AT = 8.3;
/** The light of the work: emerald to cyan (the same for every Company, as in the first film). */
const LEAF: V3 = [0.10, 1.0, 0.58];

const key = (t: number, pos: V3, aim: V3, f: number, roll: number): CamKey => ({ t, pos, aim, f, roll });
const WAY: CamKey[] = [
  key(0, [12.5, 31, 9.5], [-1.5, 34.4, -0.5], 0.92, 4),
  key(2.3, [12, 29.6, 11.5], [-0.5, 33.0, 0], 0.95, 1),
  key(4.2, [13.5, 28.4, 17], [0, 30.4, 0], 0.98, -1),
  key(5.8, [2, 33, 30], [0, 21, 0], 1.02, -2),
  key(7.4, [-32, 36, 40], [0, 12, 0], 1.02, 0),
  key(9.0, [-54, 38, 41], [0, 3, 0], 1.04, 1),
  key(11.6, [-64, 38, 32], [2, 2, 0], 1.04, 0),
  key(12.6, [-63, 30, 23], [6, 4, -4], 1.02, -1),
  key(13.9, [-55, 12.5, 11], [16, 5, -12], 0.98, -3),
  key(15.2, [-49, 6.4, -5], [34, 5.5, -20], 0.94, 0),
  key(16.5, [-66, 15, -8], [24, 5, -12], 0.98, 2),
  key(18.7, [-130, 62, 14], [26, -4, -8], 1.04, 0),
  key(21, [-152, 80, 28], [28, -8, -8], 1.06, 0),
  key(45, [-150, 84, 70], [28, -8, -8], 1.06, 0),
];

const bodyOf = (R: Rows, pos: V3, k: number): Body => ({ R, pos, k, M: place(R, pos, k) });
const apply = (b: Body, v: V3): V3 => add(b.pos, mul([0, 1, 2].map((i) => dot(b.R[i]!, v)) as V3, b.k));
/** From here on the ship belongs to the last scene. */
const SHE_COMES = 15.0;
const aside = (b: Body, v: V3): V3 => [0, 1, 2].map((i) => dot(b.R[i]!, v)) as V3;
/** A frame from its x and (nearly) its y. */
function frameXY(x0: V3, y0: V3): Rows {
  const x = unit(x0);
  const z = unit(cross(x, y0));
  const y = cross(z, x);
  return [0, 1, 2].map((i) => [x[i]!, y[i]!, z[i]!]) as Rows;
}
const drop = (x: number, z: number): number => -(x * x + z * z) / (2 * RP);

export function createTerraformerHd({ theme, tags, soft }: { theme: CompanyTheme; tags: string[]; soft: boolean }): HdFilm | undefined {
  const made = createStage(soft);
  if (!made) return undefined;
  const stage: Stage = made;
  const gl = stage.gl;
  const white: V3 = [1, 0.97, 0.93];
  const leafPale = mix3(LEAF, white, 0.5);
  const n = pylonCount(tags.length);
  const sites = sitePlaces(n, false).map((p): V3 => [p.lon * 4.7, drop(p.lon * 4.7, p.lat * 4.7), p.lat * 4.7]);
  const free0 = releaseTimes(n);
  const stand = anchorTimes(n);
  const air = stage.prog("air", QUAD_VS, AIR_FS);
  const world = stage.prog("world", QUAD_VS, WORLD_FS);
  const final = stage.prog("final", QUAD_VS, FINAL_FS);
  type Solid = { vao: WebGLVertexArrayObject; count: number };
  let pylon: Solid | undefined;
  let wing!: Solid;
  let bay!: Solid;
  let door!: Solid;
  let small: Target | undefined;
  function warm(wait: boolean): boolean {
    if (!stage.warm(wait)) return false;
    if (!pylon) {
      const up = (d: Float32Array): Solid => ({ vao: stage.mesh(d), count: d.length / 15 });
      const b = buildBay();
      bay = up(b.frame);
      door = up(b.door);
      wing = up(buildWing(LEAF));
      pylon = up(buildPylon(LEAF, light(rgbOf(theme.livery), 0.9)));
    }
    return true;
  }

  const shipAt = (t: number): Body => {
    if (t < SHE_COMES) {
      // On station over the sector; while the camera goes down to the coast she climbs out of the picture.
      const c = Math.max(0, t - 12);
      return bodyOf(turn((1.2 * Math.sin(t * 0.5) - 1) * DEG, 0.5 * Math.sin(t * 0.37) * DEG, -24 * DEG), [-1 + 0.10 * t + 1.2 * c * c, HIGH + 0.15 * Math.sin(t * 0.6) + 6.5 * c * c, 0], 1);
    }
    // The last scene (designer 2026-12-24: "a way to show a ship closer/bigger in the final scene", then "now he is
    // blocking the terraform finished job ... something in between"): she comes from behind, close over the camera,
    // and flies on to the edge of the picture, over the horizon: large, with the whole finished world in view under her.
    const c = camPath(WAY, t);
    const f = unit(sub(c.aim, c.pos));
    const r = unit(cross(f, [0, 1, 0]));
    const over = cross(r, f);
    const u = 1 - Math.pow(1 - clamp((t - SHE_COMES) / 5.2), 2.4);
    const away = smooth(0.62, 1, u);
    const late = Math.max(0, t - 19);
    const at = add(c.pos, add(mul(f, lerp(-17, 34, u) + 0.15 * late), add(mul(r, lerp(6.5, 9.4, away)), mul(over, lerp(7.2, 10.6, away) + 0.12 * Math.sin(t * 0.6)))));
    // Her course: ahead with the camera, easing round until her side shows.
    const way = Math.atan2(-f[2], f[0]) / DEG;
    return bodyOf(turn((2.5 - 3.5 * smooth(16, 20, t)) * DEG, (6 * Math.sin(Math.PI * u) - 2) * DEG, (way - lerp(4, 56, smooth(15.9, 19.6, t)) - 0.5 * late / (1 + late * 0.05)) * DEG), at, 1);
  };
  /** Pylon i: where it is, how upright (0 lying, 1 standing), how far its wings are open, how hard it brakes. */
  function pylonAt(i: number, t: number): { b: Body; open: number; burn: number } {
    const since = t - free0[i]!;
    const lit = free0[i]! + LOWER + DRIFT;
    const ship = shipAt(t);
    const lane = [0, 0.9, -0.9, 1.8, -1.8][i % 5]! * 0.9;
    const a = (i / n) * TAU + 0.6;
    const fan: V3 = [Math.cos(a) * 6.4, -7.2 - 1.5 * hash01(i * 7), Math.sin(a) * 5.4];
    // Down on the cradle, then adrift, fanning out.
    const low = smooth(0, LOWER, since);
    const d = clamp((since - LOWER) / DRIFT);
    const out = d * d * (3 - 2 * d);
    const hang = apply(ship, [lane, -1.45 - 1.9 * low, 0]);
    let p = add(hang, mul(sub(add(ship.pos, fan), hang), out));
    let k = 1;
    const u = clamp((t - lit) / (WAIT_AT - lit));
    const S = sites[i]!;
    if (t > lit) {
      const e = u * u * u * (u * (u * 6 - 15) + 10);
      const from = add(shipAt(lit).pos, fan);
      const over: V3 = [S[0], WAIT, S[2]];
      p = [lerp(from[0], over[0], e), lerp(from[1], over[1], 0.35 * u + 0.65 * e), lerp(from[2], over[2], e)];
      p = add(p, [0.25 * Math.sin(t * 1.3 + i), 0.18 * Math.sin(t * 1.7 + i * 2), 0.25 * Math.cos(t * 1.1 + i)]);
      k = lerp(1, 1.75, e);
    }
    const go = Math.max(WAIT_AT, stand[i]! - 1.5);
    const v = clamp((t - go) / (stand[i]! - go));
    if (v > 0) {
      const e = 1 - Math.pow(1 - v, 2.1);
      const foot: V3 = [S[0], S[1] + 0.95 * 1.75, S[2]];
      p = mix3(p, foot, e);
      if (v >= 1) p = foot;
      k = 1.75;
    }
    const up = smooth(0.15, 1, d);
    const sway = 0.05 * Math.sin(t * 1.5 + i * 1.7) * (1 - v) * up;
    // Its spike looks astern while it lies, then down.
    const lie = aside(ship, [-1, 0, 0]);
    const x = unit(add(mul(lie, 1 - up), [sway, -up - 0.001, sway * 0.7]));
    const R = frameXY(x, [Math.cos(a + 0.5 * out), 0.02, Math.sin(a + 0.5 * out)]);
    const open = 0.16 * smooth(0, 1, d) + 0.14 * smooth(ENTRY_AT, ENTRY_AT + 0.8, t) + 0.7 * smooth(stand[i]!, stand[i]! + 0.7, t);
    const burn = t < lit ? 0 : (0.55 + 0.45 * Math.exp(-(t - lit) * 3) + 0.5 * Math.sin(Math.PI * v)) * (1 - smooth(stand[i]! - 0.12, stand[i]! + 0.1, t));
    return { b: bodyOf(R, p, k), open, burn };
  }

  return {
    warm,
    dispose: () => stage.dispose(),
    draw(g, w, h, t, free) {
      warm(true);
      const { quality, full, pw, ph } = stage.frame(g, w, h, t);
      const kD = smooth(DAWN.DEBRIEF_AT - 0.2, DAWN.DEBRIEF_AT + 1.0, t);
      const frame = frameOf(w, h, free, kD);
      const s = frame.s;
      const q = (rank: number) => rank < 0.35 + quality * 0.65;

      /* ---- The camera. ---- */
      const c0 = camPath(WAY, t);
      let sk = 0.10 * smooth(ENTRY_AT, ENTRY_AT + 0.5, t) * (1 - smooth(7.4, 8.4, t));
      stand.forEach((a) => (sk += t > a + BEAM_DELAY ? 0.22 * Math.exp(-(t - a - BEAM_DELAY) * 4) : 0));
      const jig = (f: number, p: number) => Math.sin(t * f + p) + 0.6 * Math.sin(t * f * 1.61 + p * 2.3);
      const pos = add(c0.pos, mul([jig(41, 1), jig(47, 2), jig(37, 5)], 0.16 * sk));
      const f = unit(sub(c0.aim, pos));
      const r0 = unit(cross(f, [0, 1, 0]));
      const d0 = mul(cross(r0, f), -1);
      const ro = (c0.roll + 0.5 * sk * jig(33, 3)) * DEG;
      const tall = smooth(1, 0.62, w / h) * (1 - kD);
      const cam: Cam = {
        pos,
        f,
        r: add(mul(r0, Math.cos(ro)), mul(d0, Math.sin(ro))),
        d: add(mul(r0, -Math.sin(ro)), mul(d0, Math.cos(ro))),
        focal: s * c0.f * (1 + 0.10 * tall) * (1 - 0.06 * kD),
        cx: frame.cx,
        cy: frame.cy,
      };
      const VP = viewProj(cam, w, h, 900);
      const project = (p: V3): [number, number, number] | undefined => {
        const v = sub(p, cam.pos);
        const z = dot(v, cam.f);
        return z < 0.5 ? undefined : [cam.cx + (cam.focal * dot(v, cam.r)) / z, cam.cy + (cam.focal * dot(v, cam.d)) / z, z];
      };

      /* ---- Where the story stands. ---- */
      const up = sunUp(t);
      // Over the edge at once, then slowly up into the morning.
      const sun = unit([0.93, -0.30 + 0.13 * smooth(12.0, 12.9, t) + 0.36 * up, -0.36]);
      const sunC = mul(mix3([4.6, 1.75, 0.55], [4.4, 3.7, 3.0], smooth(0.1, 0.75, up)), smooth(12.2, 13.4, t));
      const dusk: V3 = [0.62, 0.30, 0.17];
      const reach = lifeReach(t) || -400;
      const pylons = span(n).map((i) => (t > free0[i]! - 0.05 ? pylonAt(i, t) : undefined));
      const beams = stand.map((a) => {
        const d = t - a - BEAM_DELAY;
        return d <= 0 ? 0 : (0.75 + 1.8 * Math.exp(-d * 2.4)) * smooth(0, 0.08, d) * (1 - 0.45 * smooth(14, 18, t));
      });
      const field = new Float32Array(48);
      const lamps = new Float32Array(12);
      span(n).forEach((i) => {
        const S = sites[i]!;
        const d = t - stand[i]! - SEED_DELAY;
        const y = pylons[i]?.b.pos[1] ?? 99;
        // The thrusters blow a well in the deck as it comes down.
        const well = smooth(DECK_TOP + 6, DECK_TOP - 3, y) * 9.5;
        field.set([S[0], S[2], d > 0 ? 25 * (1 - Math.exp(-d * 0.75)) + 1.2 * d - 9 * Math.exp(-d * 6) : -200, t > WAIT_AT ? well : 0], i * 4);
        lamps[i] = beams[i]!;
      });
      for (const i of span(12)) if (i >= n) field.set([1e4, 1e4, -2e4, 0], i * 4);

      /* ---- The light. ---- */
      const ship = shipAt(t);
      const doors = smooth(DOORS_AT, DOORS_OPEN_AT, t) * (1 - smooth(9.5, 11.5, t));
      // Close by, she is lit so that all of her can be seen: from above, and by the bright world under her.
      const close = smooth(SHE_COMES - 0.4, SHE_COMES + 1.8, t);
      const bayK = doors * (1 - 0.8 * smooth(5, 8, t));
      const low = t > 12.2 ? sun : unit([0.75, -0.02, -0.65]);
      const shipLight: ShipLight = {
        key: t > 12.2 ? unit(mix3(unit([sun[0], Math.max(0.03, sun[1] + 0.12), sun[2]]), [-0.22, 0.80, -0.55], close)) : unit([0.45, 0.35, 0.82]),
        keyCol: add(mul(sunC, 0.9), mul([1.9, 1.75, 1.7], 1 - smooth(12.2, 13.4, t))),
        kick: [0, -1, 0],
        kickCol: mix3([0.95, 0.30, 0.12], [0.35, 0.65, 0.75], smooth(12.5, 15, t)),
        glowCol: add(mul(mul(sunC, 0.08), 1), [0.10, 0.045, 0.03]),
        sky: mix3([0.02, 0.026, 0.045], [0.10, 0.16, 0.27], up),
        fillCol: mul(mix3([0.20, 0.24, 0.36], [0.30, 0.36, 0.46], up), 1 + 1.7 * close),
        haze: mix3([0.05, 0.03, 0.03], [0.16, 0.22, 0.32], up),
        lamps: bayK > 0 ? [{ p: apply(ship, [0, -2.1, 0]), r: 1.1, col: mul([1, 0.62, 0.32], 16 * bayK) }] : [],
        power: 0.42,
      };
      stage.shadows(ship, shipLight.key);

      const u1 = (p: typeof world, nm: string, v: number) => gl.uniform1f(p.u(nm), v);
      const u3 = (p: typeof world, nm: string, v: V3) => gl.uniform3f(p.u(nm), v[0], v[1], v[2]);
      const look = (p: typeof world) => {
        gl.useProgram(p.p);
        bindTex(gl, p, "tV", 0, stage.block, gl.TEXTURE_3D);
        gl.uniformMatrix3fv(p.u("cam"), false, [...cam.r, ...cam.d, ...cam.f]);
        gl.uniform4f(p.u("lens"), w / cam.focal, -h / cam.focal, -cam.cx / cam.focal, (h - cam.cy) / cam.focal);
        u3(p, "E", cam.pos);
        u3(p, "sunD", low);
        u3(p, "sunC", t > 12.2 ? add(sunC, mul(dusk, 1 - smooth(12.2, 13.4, t))) : dusk);
        u3(p, "leaf", LEAF);
        gl.uniform4fv(p.u("site"), field);
        gl.uniform1fv(p.u("beamK"), lamps);
        u1(p, "reach", reach);
        u1(p, "RP", RP);
        u1(p, "T", t);
        u1(p, "up", up);
      };
      // The clouds first, small: they are far softer than the picture.
      const [sw, sh] = [Math.max(8, Math.round(pw / 2.4)), Math.max(8, Math.round(ph / 2.4))];
      if (!small || small.w !== sw || small.h !== sh) {
        if (small) dropTarget(gl, small);
        small = makeTarget(gl, sw, sh, "hdr");
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.fb);
      gl.viewport(0, 0, sw, sh);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      look(air);
      u1(air, "H0", DECK_LOW);
      u1(air, "H1", DECK_TOP);
      gl.uniform1i(air.u("steps"), soft ? 10 : quality > 0.9 ? 30 : quality > 0.5 ? 22 : 16);
      stage.quad();
      stage.begin(pw, ph, cam, VP, cam.focal * full, t);
      look(world);
      u1(world, "px", 1 / (cam.focal * full));
      bindTex(gl, world, "tS", 1, small.tex);
      stage.quad();

      /* ---- Solid things. ---- */
      stage.ship(ship, shipLight);
      // The bay is part of the first acts; on her way home it is shut.
      if (t < SHE_COMES) {
        const under = bodyOf(ship.R, apply(ship, [0, -1.28, 0]), 1);
        stage.solid(bay.vao, bay.count, under, 0.25);
        for (const e of [1, -1]) {
          const a = doors * 100 * DEG;
          const [c, sn] = [Math.cos(a), Math.sin(a)];
          // Hinged along the bay's side, each swings down and outwards.
          const X = aside(ship, [e, 0, 0]);
          const Z = aside(ship, [0, -sn, -c * e]);
          const Y = cross(Z, X);
          stage.solid(door.vao, door.count, bodyOf([0, 1, 2].map((i) => [X[i]!, Y[i]!, Z[i]!]) as Rows, apply(ship, [0, -1.44, 0.84 * e]), 1), 0.3);
        }
      }
      const hidden = (i: number) => {
        // Under the deck it cannot be seen until its own well or the living land has opened it.
        const y = pylons[i]!.b.pos[1];
        return t > WAIT_AT && y < DECK_TOP - 3 && field[i * 4 + 3]! < 6 && field[i * 4 + 2]! < 2;
      };
      pylons.forEach((p, i) => {
        if (!p || hidden(i)) return;
        stage.solid(pylon!.vao, pylon!.count, p.b, 0.3);
        for (const j of span(4)) {
          const a = ((j + 0.5) / 4) * TAU;
          const out = aside(p.b, [0, Math.cos(a), Math.sin(a)]);
          const along = aside(p.b, [1, 0, 0]);
          const an = p.open * 78 * DEG;
          // Folded along the body; opening, its tip swings out.
          const x = add(mul(along, Math.cos(an)), mul(out, -Math.sin(an)));
          const y = add(mul(out, Math.cos(an)), mul(along, Math.sin(an)));
          stage.solid(wing.vao, wing.count, bodyOf(frameXY(x, y), apply(p.b, [HINGE.x, Math.cos(a) * HINGE.r, Math.sin(a) * HINGE.r]), p.b.k * 1.05), 0.3);
        }
      });

      /* ---- Everything made of light. ---- */
      stage.glowOn();
      const { dots, ribbons, smoke } = stage;
      const far = (p: V3) => Math.hypot(...sub(p, cam.pos));
      // The bay's light, dust turning in it.
      if (bayK > 0) {
        for (const e of span(5)) dots.add(apply(ship, [-2 + e, -1.7, 0]), 1.5, [1, 0.6, 0.3], 0.42 * bayK, 0.1);
        for (const e of span(150)) {
          if (!q(hash01(e * 3))) continue;
          const x = (hash01(e * 5) + t * 0.10) % 1;
          dots.add(apply(ship, [5 * (hash01(e * 7) - 0.5), -1.6 - 6 * x, (1.3 + 1.5 * x) * (hash01(e * 11) - 0.5)]), 0.02 + 0.03 * hash01(e * 13), [1, 0.7, 0.4], 1.8 * bayK * Math.sin(Math.PI * x));
        }
      }
      // Braking: four blue-white plumes, down and a little outwards; what they blow away below.
      pylons.forEach((p, i) => {
        if (!p) return;
        const S = sites[i]!;
        if (p.burn > 0.02 && !hidden(i)) {
          const fl = 0.93 + 0.07 * Math.sin(t * 43 + i * 3);
          for (const j of span(4)) {
            const a = (j / 4) * TAU;
            const o = apply(p.b, [JETS.x, Math.cos(a) * JETS.r, Math.sin(a) * JETS.r]);
            const dir = unit(add(aside(p.b, [1, 0, 0]), mul(aside(p.b, [0, Math.cos(a), Math.sin(a)]), 0.24)));
            const L = 2.7 * p.b.k * p.burn * fl;
            const at = (x: number) => add(o, mul(dir, L * x));
            ribbons.strip([at(0), at(0.25), at(0.6), at(1)], (x) => p.b.k * (0.13 + 0.20 * x), (x) => mul([0.28, 0.55, 1.25], 2.6 * p.burn * Math.pow(1 - x, 1.5)), 0, hash01(i + j), 1.4);
            ribbons.strip([at(0), at(0.2), at(0.42)], (x) => p.b.k * 0.075 * (1 - 0.5 * x), (x) => mul([0.8, 0.95, 1.3], 7 * p.burn * (1 - x)), 0, 0.5);
            dots.add(o, 0.42 * p.b.k, [0.45, 0.7, 1.3], 1.5 * p.burn, 0.3);
            for (const e of span(9)) {
              const x = (hash01(e * 17 + j * 5 + i) + t * 2.6) % 1;
              dots.add(add(at(x * 1.7), mul([hash01(e * 19 + j) - 0.5, 0, hash01(e * 23 + i) - 0.5], 0.7 * x * p.b.k)), 0.035 * p.b.k, [0.7, 0.85, 1.2], 2.6 * p.burn * (1 - x));
            }
          }
        }
        // Where it goes through the deck: torn cloud thrown outwards.
        const deep = p.b.pos[1] - DECK_TOP;
        if (t > WAIT_AT && deep < 5 && t < stand[i]! + 1.2) {
          const k = smooth(5, 0, deep) * (1 - smooth(stand[i]! + 0.2, stand[i]! + 1.2, t));
          for (const e of span(26)) {
            if (!q(hash01(e * 29 + i))) continue;
            const x = (hash01(e * 31 + i) + t * 0.55) % 1;
            const a = e * 2.4 + i;
            const r = 2 + 9 * x;
            smoke.add([S[0] + Math.cos(a) * r, DECK_TOP - 2.2 + 1.6 * Math.sin(Math.PI * x), S[2] + Math.sin(a) * r], 1.4 + 2.6 * x, add([0.085, 0.028, 0.013], mul([0.05, 0.05, 0.07], p.burn * (1 - x))), 1, e + 0.34 * k * Math.sin(Math.PI * x));
          }
        }
        // Anchored: the ground gives, then the beam.
        const d = t - stand[i]!;
        if (d > 0 && d < 1.2) {
          for (const e of span(60)) {
            if (!q(hash01(e * 37 + i))) continue;
            const a = hash01(e * 41 + i) * TAU;
            const v = 2.5 + 6 * hash01(e * 43);
            const go = (x: number): V3 => [S[0] + Math.cos(a) * v * x, S[1] + 0.2 + (3 * hash01(e * 47) + 1) * x * (1.2 - x), S[2] + Math.sin(a) * v * x];
            ribbons.strip([go(Math.max(0, d - 0.08)), go(d)], () => 0.05, (x) => mul(e % 3 ? [1.6, 0.6, 0.2] : LEAF, 3 * x * (1 - d / 1.2)), 0, hash01(e));
          }
        }
        const B = beams[i]!;
        if (B > 0) {
          const top = apply(p.b, [TOP, 0, 0]);
          const run = 260 * (1 - Math.exp(-(d - BEAM_DELAY) * 3.2));
          const at = (x: number): V3 => add(top, [0, run * Math.pow(x, 1.5), 0]);
          const near = clamp(far(top) / 40, 0.4, 1.6);
          ribbons.strip(span(17).map((e) => at(e / 16)), (x) => 1.25 * near * (1 + 0.8 * x), (x) => mul(LEAF, 2.1 * B * Math.pow(1 - x, 1.2)), 1, hash01(i * 5), 7);
          ribbons.strip(span(17).map((e) => at(e / 16)), (x) => 0.42 * near * (1 - 0.4 * x), (x) => mul(leafPale, 2.6 * B * Math.pow(1 - x, 1.6)), 0, hash01(i * 7), 9);
          for (const e of span(60)) {
            if (!q(hash01(e * 53 + i))) continue;
            const y = ((hash01(e * 59 + i) + t * (0.35 + 0.4 * hash01(e * 61))) % 1) * Math.min(run, 60);
            const a = e * 2.4 + t * 3 + y * 0.3;
            const r = 0.3 + 1.1 * hash01(e * 67);
            dots.add([top[0] + Math.cos(a) * r, top[1] + y, top[2] + Math.sin(a) * r], 0.05 + 0.0012 * far(top), e % 4 ? LEAF : white, 2.6 * B * (1 - y / 60));
          }
          dots.add(top, 1.5 * near, LEAF, 1.2 * B, 0.25);
          dots.add(top, 0.35 * near, white, 5 * B);
        }
        // The living land runs out from it: grains swirling along its front.
        const R0 = field[i * 4 + 2]!;
        if (R0 > 0.4 && t < 14.5) {
          const k = (1 - smooth(13, 14.5, t)) * Math.min(1, R0 / 3) * (0.35 + 0.65 * Math.exp(-(d - SEED_DELAY) * 0.6));
          for (const e of span(150)) {
            if (!q(hash01(e * 71 + i))) continue;
            const a = hash01(e * 73 + i) * TAU + t * 0.5;
            const r = R0 * (0.90 + 0.16 * hash01(e * 79 + i));
            const y = 0.3 + 5 * Math.pow(hash01(e * 83 + i), 2);
            const go = (x: number): V3 => {
              const [X, Z] = [S[0] + Math.cos(a - x) * (r - 2 * x), S[2] + Math.sin(a - x) * (r - 2 * x)];
              return [X, drop(X, Z) + y - 2 * x, Z];
            };
            const p1 = go(0);
            const size = 0.03 + 0.0009 * far(p1);
            ribbons.strip([go(0.13), go(0.06), p1], (x) => size * (0.4 + x), (x) => mul(e % 4 ? LEAF : leafPale, 3 * x * k), 0, hash01(e));
          }
        }
      });
      // The great wave, once the fronts have met: a wall of light and mist that runs to the horizon.
      if (reach > 0 && reach < 620) {
        const k = (1 - smooth(420, 620, reach)) * smooth(34, 48, reach);
        for (const e of span(760)) {
          if (!q(hash01(e * 89))) continue;
          const a = hash01(e * 97) * TAU;
          const r = reach * (0.97 + 0.05 * hash01(e * 101));
          const [X, Z] = [Math.cos(a) * r, Math.sin(a) * r];
          const y = drop(X, Z) + (0.02 + 0.03 * hash01(e * 103)) * r * Math.pow(hash01(e * 107), 2) + 0.4;
          const p: V3 = [X, y, Z];
          const fr = far(p);
          if (fr > 620) continue;
          const back = 0.955 - 0.02 * hash01(e * 109);
          ribbons.strip([[X * back, y - 0.012 * r, Z * back], p], () => 0.03 + 0.0011 * fr, (x) => mul(e % 5 ? leafPale : white, 2.6 * x * x * k), 0, hash01(e));
        }
      }
      // Rain shafts and thin mist while the storm lets go; motes in the morning air near the camera.
      const box = 30;
      for (const e of span(240)) {
        if (!q(hash01(e * 199 + 4))) continue;
        const c = add(cam.pos, mul(cam.f, box * 0.5));
        const p = [0, 1, 2].map((x) => {
          const v = hash01(e * 191 + x * 7 + 1) * box + (x === 1 ? 0.25 * t : 0.6 * t);
          return v - Math.floor((v - c[x]!) / box + 0.5) * box;
        }) as V3;
        const edge = 1 - Math.max(...p.map((v, x) => Math.abs(v - c[x]!))) / (box / 2);
        dots.add(p, 0.012 + 0.018 * hash01(e * 193), mix3([1, 0.6, 0.4], white, up), clamp(edge * 4) * (0.35 + 0.4 * up) * (1 - smooth(17, 19, t)));
      }
      stage.energy();
      stage.flames(ship, shipLight, true);

      /* ---- The finish. ---- */
      const sp = project(add(cam.pos, mul(sun, 500)));
      stage.finish(final, (X) => {
        const [ex, ey] = sp && t > 12 ? [sp[0], sp[1]] : [w / 2, h / 2];
        const off = Math.max(Math.abs(ex / w - 0.5), Math.abs(ey / h - 0.5));
        const seen = sp && t > 12 ? 1 - smooth(0.6, 1.0, off) : 0;
        gl.uniform2f(X.u("eyeUV"), ex / w, 1 - ey / h);
        u3(X, "rayCol", mix3([1, 0.5, 0.2], [1, 0.86, 0.66], smooth(0.1, 0.7, up)));
        u3(X, "flashCol", mul(leafPale, 1.6));
        u1(X, "T", t);
        u1(X, "rays", seen * smooth(12.2, 13.2, t) * (1.5 - 0.8 * up));
        u1(X, "flash", 0.02 * stand.reduce((m, a) => Math.max(m, t > a + BEAM_DELAY ? Math.exp(-(t - a - BEAM_DELAY) * 7) : 0), 0));
        u1(X, "shake", Math.min(1, sk));
        u1(X, "open", smooth(0, 0.9, t) * lerp(1.12, 0.94, up));
        u1(X, "ripple", 0);
        u1(X, "rippleK", 0);
        u1(X, "vig", 1 - 0.35 * up);
        u1(X, "desat", 0);
      });
      stage.show(g, w, h);

      /* ---- The mission each pylon stands for. ---- */
      const [c1, c2] = [rgbOf(theme.primary), rgbOf(theme.secondary)];
      g.save();
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.shadowColor = "rgba(0,8,14,0.95)";
      g.shadowBlur = 8;
      g.font = `600 ${Math.max(10, Math.round(s * 0.021))}px ${titleFont()}`;
      tags.slice(0, n).forEach((tag, i) => {
        const a = smooth(0.2, 0.6, t - stand[i]! - BEAM_DELAY) * (1 - smooth(15.6, 16.2, t));
        const p = pylons[i];
        const v = p && a > 0.01 && tag ? project(add(p.b.pos, [0, -1, 0])) : undefined;
        if (!v || v[2] < 9) return;
        g.globalAlpha = a * 0.95;
        g.fillStyle = rgba((i % 2 ? c2 : c1).map((x) => Math.round(lerp(x, 255, 0.45))) as [number, number, number], 1);
        g.fillText(tag, v[0] + Math.max(s * 0.032, (cam.focal * 2.2) / v[2]), v[1]);
      });
      g.restore();
    },
  };
}
