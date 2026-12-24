/**
 * Surface Terraform in high detail (designer 2026-12-24: "In the same way, start improving visuals for other
 * outros"; the eighth), and longer: a flight down the new river and out over a new sea (river.ts). Until the
 * river is full, the story and its moments are the first film's (scene.ts, timeline.ts), so the sound fits. The look
 * stays the designer's of 2026-11-21: hard, gritty, geological; no trees, no flowers, no birds, no neon.
 *
 * Drawn by the graphics card (outro/hd/kit.ts) in one real space: a canyon of real rock (valley.ts), three spires
 * (spire.ts), the storm a layer of cloud above that opens in an eye, one air for everything (shaders.ts).
 *
 * Every moving thing is worked out from the film time alone.
 */

import { frameOf, rgbOf, smooth } from "../loss/kit.js";
import { hash01 } from "../loss/timeline.js";
import type { CompanyTheme } from "../types.js";
import { bindTex, dropTarget, makeTarget, type Prog, type Target } from "../../briefing/styles/intro2/hd/gl.js";
import { place, turn, viewProj, type Cam } from "../../briefing/styles/intro2/hd/scene.js";
import { QUAD_VS } from "../../briefing/styles/intro2/hd/shaders.js";
import { add, clamp, cross, dot, lerp, mix3, mul, sub, TAU, unit, type V3 } from "../../briefing/styles/intro2/math3.js";
import type { HdFilm } from "../hd/choose.js";
import { camPath, createStage, light, type Body, type CamKey, type Rows, type ShipLight, type Stage } from "../hd/kit.js";
import { FINAL_FS } from "../hd/shaders.js";
import { RIVER, waterRun, wetRun } from "./river.js";
import { DECK_FS, GROUND_FS, GROUND_VS, SHEET_FS, SHEET_VS, SPIRE_FS, SPIRE_VS, SURFACE_SKY_FS, CRAFT_VS, WORKS_FS, WORKS_VS } from "./shaders.js";
import { buildSpire, EMITTER, STROBES } from "./spire.js";
import { CLIMB, farCount, farTimes, FIRE_DELAY, FLARE, FLARE_AT, RAIN, SUN_AT, VORTEX_AT, WATER_AT, WATER_FULL } from "./timeline.js";
import { BRIDGE_RUN, BRIDGES, buildBridge, buildCargo, buildCrawler, buildLifter, buildWorks, DRIVES, PADS, RISE, WORKS } from "./works.js";
import { FAR_AT_SEA, heightAt, layGround, riverX, SPIRES_AT, WATER_LEVEL } from "./valley.js";

const DEG = Math.PI / 180;
const span = (n: number) => Array.from({ length: n }, (_, k) => k);
const SUN = unit([-0.40, 0.20, -0.90]);
const MOON = unit([0.42, 0.20, -0.88]);
/** The storm's deck. */
const DECK_LOW = 92;
const DECK_TOP = 140;
/** The great spire stands under the eye. */
const EYE = SPIRES_AT[0]!.p;
const ION: V3 = [0.55, 0.78, 1.25];

const key = (t: number, pos: V3, aim: V3, f: number, roll: number): CamKey => ({ t, pos, aim, f, roll });
const over = (z: number, y: number, dx = 0): V3 => [riverX(z) + dx, y, z];
const WAY: CamKey[] = [
  key(0, [-3, 6.2, 66], [6, 23, -60], 0.94, -1.5),
  key(3.0, [-5, 6.0, 58], [6, 27, -62], 0.94, 0),
  key(5.0, [-6, 6.6, 51], [3, 33, -64], 0.92, 1),
  key(6.6, [-6, 7.6, 45], [2, 21, -66], 0.96, 0.5),
  key(8.6, [-4, 7.4, 36], [3, 14, -66], 0.98, 0),
  key(10.2, [1, 5.6, 24], [2, 12, -72], 0.98, -1),
  key(11.4, over(-10, 2.3), [-2, 9, -96], 0.92, -4),
  key(12.4, over(-62, 1.8), [-10, 8, -150], 0.9, 3),
  key(13.3, over(-108, 2.1), over(-190, 7), 0.9, 5),
  key(14.2, over(-156, 3.6), [4, 8, -260], 0.92, -4),
  key(15.0, [2, 10, -200], [12, 12, -330], 0.94, 0),
  key(16.4, [12, 26, -240], [22, 20, -430], 0.94, 1),
  key(18.2, [20, 40, -262], [24, 33, -520], 0.94, 0),
  key(20.5, [24, 46, -268], [26, 38, -560], 0.94, 0),
  key(45, [60, 50, -276], [40, 40, -580], 0.94, 0),
];

const bodyOf = (R: Rows, pos: V3, k: number): Body => ({ R, pos, k, M: place(R, pos, k) });

export function createSurfaceHd({ theme, pylons, soft, onHorizon }: { theme: CompanyTheme; pylons: number; soft: boolean; onHorizon?: (y: number) => void }): HdFilm | undefined {
  const made = createStage(soft);
  if (!made) return undefined;
  const stage: Stage = made;
  const gl = stage.gl;
  const own = light(rgbOf(theme.primary));
  const white: V3 = [1, 0.97, 0.93];
  const far = farCount(pylons);
  const farAt = farTimes(far);
  const deck = stage.prog("deck", QUAD_VS, DECK_FS);
  const sky = stage.prog("sky", QUAD_VS, SURFACE_SKY_FS);
  const groundP = stage.prog("ground", GROUND_VS, GROUND_FS, ["pos", "nor", "li"]);
  const sheetP = stage.prog("sheet", SHEET_VS, SHEET_FS, ["pos"]);
  const spireP = stage.prog("spire", SPIRE_VS, SPIRE_FS, ["pos", "nor", "st", "zz", "col", "kk"]);
  const PARTS = ["pos", "nor", "st", "zz", "col", "kk"];
  const worksP = stage.prog("works", WORKS_VS(RISE), WORKS_FS, PARTS);
  const craftP = stage.prog("craft", CRAFT_VS, WORKS_FS, PARTS);
  const final = stage.prog("final", QUAD_VS, FINAL_FS);
  const land = layGround(SUN);
  let laid = false;
  let ground: { vao: WebGLVertexArrayObject; count: number } | undefined;
  let sheet!: { vao: WebGLVertexArrayObject; count: number };
  let spire!: { vao: WebGLVertexArrayObject; count: number };
  type Solid = { vao: WebGLVertexArrayObject; count: number };
  let made2: Record<"works" | "bridge" | "lifter" | "cargo" | "crawler", Solid> | undefined;
  let small: Target | undefined;

  function warm(wait: boolean): boolean {
    if (!stage.warm(wait)) return false;
    while (!laid) {
      laid = land.step();
      if (!wait) return false;
    }
    if (!ground) {
      const { points, index } = land.ground;
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]] as const) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      const flat: number[] = [];
      const up = (x: number, z: number) => flat.push(x, 0, z, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      const cell = (x0: number, x1: number, z0: number, z1: number) => [[x0, z0], [x1, z0], [x1, z1], [x0, z0], [x1, z1], [x0, z1]].forEach(([x, z]) => up(x!, z!));
      for (let z = 90; z > -270; z -= 30) cell(-90, 90, z, z - 30);
      for (let z = -270; z > -2600; z -= 233) for (let x = -1800; x < 1800; x += 300) cell(x, x + 300, z, z - 233);
      const d = new Float32Array(flat);
      sheet = { vao: stage.mesh(d), count: d.length / 15 };
      const sp = buildSpire();
      spire = { vao: stage.mesh(sp), count: sp.length / 15 };
      ground = { vao, count: index.length };
      if (!wait) return false;
    }
    if (!made2) {
      const up = (d: Float32Array): Solid => ({ vao: stage.mesh(d), count: d.length / 15 });
      made2 = { works: up(buildWorks()), bridge: up(buildBridge()), lifter: up(buildLifter()), cargo: up(buildCargo()), crawler: up(buildCrawler()) };
    }
    return true;
  }

  /** The capital ship comes down through the open eye, slowly, and stands over the sea at the end. */
  const shipAt = (t: number): Body => {
    const u = smooth(6.5, 19, t);
    return bodyOf(turn((2 + 1.2 * Math.sin(t * 0.4)) * DEG, (-3 * (1 - u) + 0.4 * Math.sin(t * 0.3)) * DEG, lerp(38, 62, u) * DEG), [lerp(-70, 78, u), lerp(300, 96, u), lerp(-300, -520, u)], 4.6);
  };

  /** A frame from its bow and (nearly) its up. */
  const facing = (x0: V3, y0: V3): Rows => {
    const x = unit(x0);
    const z = unit(cross(x, y0));
    const y = cross(z, x);
    return [0, 1, 2].map((i) => [x[i]!, y[i]!, z[i]!]) as Rows;
  };
  const LEVEL = WATER_LEVEL;
  /** Three lifters fly the river with the camera: from behind over its head, then ahead of it, and out over the sea. */
  const WING = [{ side: 0.4, up: 2.2, lead: 1.05 }, { side: 5.4, up: 4.0, lead: 0.78 }, { side: -5.2, up: 3.4, lead: 0.66 }] as const;
  function wingAt(i: number, t: number): V3 {
    const m = WING[i]!;
    const far = smooth(10.3 + i * 0.25, 12.0 + i * 0.25, t);
    const lead = lerp(-0.55, m.lead, far);
    const c = camPath(WAY, Math.min(t + lead, 14.9 + 0.25 * Math.max(0, t - 13.9)));
    const out = Math.max(0, t - 13.9);
    const z = c.pos[2] - 9 * far - 46 * out - 5 * out * out;
    const x = lerp(z > -190 ? riverX(z) : c.pos[0], c.pos[0], 0.35) + m.side * (1 + 0.55 * out);
    return [x + 0.5 * Math.sin(t * 1.3 + i * 2), Math.max(LEVEL + 1.8, c.pos[1]) + m.up * (1 - 0.35 * far) + 2.2 * (1 - far) + 2.4 * out * out + 0.25 * Math.sin(t * 1.9 + i), z];
  }
  /** The lifters that bring the settlement: down to a pad, a while on it, up and away. */
  const RUNS = PADS.map((p, i) => ({ p, at: p.at + 0.7 + 0.5 * hash01(i * 5), a: hash01(i * 7) * TAU }));
  function runAt(i: number, t: number): V3 {
    const { p, at, a } = RUNS[i]!;
    const down = 1 - smooth(at - 1.9, at + 0.5, t);
    const off = smooth(at + 1.9, at + 5.5, t);
    const k = down + off * off;
    const dir = down > 0 ? a : a + 2.2;
    return [p.x + Math.cos(dir) * 60 * k, p.y + 3.7 + 42 * k + 1.2 * Math.sin(Math.PI * Math.min(1, k * 4)), p.z - 34 * k + Math.sin(dir) * 26 * k];
  }
  /** Two work the great spires: slowly round them, a light on the wall. */
  function roundAt(i: number, t: number): V3 {
    const s = SPIRES_AT[i % 3]!;
    const a = t * (0.42 + 0.08 * i) * (i % 2 ? -1 : 1) + i * 2.4;
    return [s.p[0] + Math.cos(a) * 15 * s.k, s.p[1] + (17 + 9 * (i % 3) + 2 * Math.sin(t * 0.7 + i)) * s.k, s.p[2] + Math.sin(a) * 15 * s.k];
  }
  const flying = (path: (t: number) => V3, t: number, k: number): Body => {
    const [a, b, c] = [path(t - 0.08), path(t), path(t + 0.08)];
    const v = mul(sub(c, a), 1 / 0.16);
    const turnIn = mul(add(sub(c, b), sub(a, b)), 1 / 0.0064);
    const flat = Math.hypot(v[0], v[2]);
    // Slow, it hovers level; fast, it leans into its way.
    const bow: V3 = flat < 0.6 ? [1, 0, 0.3] : [v[0], v[1] * 0.35, v[2]];
    return bodyOf(facing(bow, add([0, 34, 0], mul(turnIn, 0.35 / (1 + Math.hypot(...turnIn) * 0.012)))), b, k);
  };
  /** One of the three arches of water a spire throws into the river: from its sluice (u 0) to the river (1). */
  const archAt = (S: (typeof SPIRES_AT)[number], j: number, u: number): V3 => {
    const e = Math.sign(riverX(S.p[2]) - S.p[0]);
    const from: V3 = [S.p[0] + e * 8.2 * S.k, S.p[1] + (10.5 - Math.abs(j)) * S.k, S.p[2] + j * 5.2 * S.k];
    const to: V3 = [riverX(from[2] + j * 3) - e * 1.5, LEVEL, from[2] + j * 3];
    return [lerp(from[0], to[0], u), lerp(from[1], to[1], u * u * 0.85 + u * 0.15) + 3.4 * Math.sin(Math.PI * u) * (1 - 0.4 * u), lerp(from[2], to[2], u)];
  };
  /** The crawlers' road along the right bank: how far down the canyon, and the ground there. */
  const crawlAt = (i: number, t: number): V3 => {
    const z = 22 - ((i * 19 + 3.4 * (t - 6)) % 210);
    const x = riverX(z) + 12.4;
    return [x, heightAt(x, z), z];
  };

  return {
    warm,
    dispose: () => stage.dispose(),
    draw(g, w, h, t, free) {
      warm(true);
      const { quality, full, pw, ph } = stage.frame(g, w, h, t);
      const kD = smooth(RIVER.DEBRIEF_AT - 0.2, RIVER.DEBRIEF_AT + 1.0, t);
      const frame = frameOf(w, h, free, kD);
      const s = frame.s;
      const q = (rank: number) => rank < 0.35 + quality * 0.65;

      /* ---- Where the story stands. ---- */
      const storm = 1 - smooth(3.6, 7.6, t);
      const eyeR = t < VORTEX_AT ? 0 : 7 * (t - VORTEX_AT) + 11 * Math.pow(t - VORTEX_AT, 2.5);
      const sunK = smooth(SUN_AT - 0.9, SUN_AT + 0.9, t);
      const sunC = mul([4.3, 3.75, 3.15], 0.10 + 0.90 * sunK);
      const on = span(3).map((i) => smooth(FLARE_AT[i]! - 0.7, FLARE_AT[i]! + 0.2, t));
      const fire = span(3).map((i) => {
        const d = t - FLARE_AT[i]! - FIRE_DELAY;
        return d <= 0 ? 0 : (1 + 1.6 * Math.exp(-d * 3)) * (1 - 0.86 * smooth(7.2, 10.2, t));
      });
      const plume = Math.max(...fire);
      const run = waterRun(t);
      const level = lerp(WATER_LEVEL - 1.7, WATER_LEVEL, smooth(WATER_AT, WATER_FULL + 0.8, t));
      const wet = wetRun(t);

      /* ---- The camera. ---- */
      const c0 = camPath(WAY, t);
      let sk = 0.05 * storm;
      span(3).forEach((i) => {
        const d = t - FLARE_AT[i]! - FIRE_DELAY;
        if (d > 0) sk += 0.5 * Math.exp(-d * 3.5);
      });
      const jig = (f: number, p: number) => Math.sin(t * f + p) + 0.6 * Math.sin(t * f * 1.61 + p * 2.3);
      const pos = add(c0.pos, add(mul([jig(41, 1), jig(47, 2), jig(37, 5)], 0.07 * sk), [0, 0.08 * Math.sin(t * 1.1), 0]));
      const f = unit(sub(c0.aim, pos));
      const r0 = unit(cross(f, [0, 1, 0]));
      const d0 = mul(cross(r0, f), -1);
      const ro = (c0.roll + 0.35 * sk * jig(33, 3)) * DEG;
      const tall = smooth(1, 0.62, w / h) * (1 - kD);
      const cam: Cam = {
        pos,
        f,
        r: add(mul(r0, Math.cos(ro)), mul(d0, Math.sin(ro))),
        d: add(mul(r0, -Math.sin(ro)), mul(d0, Math.cos(ro))),
        focal: s * c0.f * (1 + 0.22 * tall),
        cx: frame.cx,
        cy: frame.cy,
      };
      const VP = viewProj(cam, w, h, 3200);
      const project = (p: V3): [number, number, number] | undefined => {
        const v = sub(p, cam.pos);
        const z = dot(v, cam.f);
        return z < 0.5 ? undefined : [cam.cx + (cam.focal * dot(v, cam.r)) / z, cam.cy + (cam.focal * dot(v, cam.d)) / z, z];
      };
      const flat = unit([f[0], 0, f[2]]);
      onHorizon?.(project(add(cam.pos, mul(flat, 1000)))?.[1] ?? h / 2);

      /* ---- The light on the ship. ---- */
      const ship = shipAt(t);
      const seen = smooth(6.8, 9, t);
      const shipLight: ShipLight = {
        key: SUN,
        keyCol: mul(sunC, 0.8),
        kick: [0, -1, 0],
        kickCol: [0.16, 0.21, 0.25],
        glowCol: [0.05, 0.07, 0.10],
        sky: [0.10, 0.14, 0.20],
        fillCol: [0.24, 0.31, 0.40],
        haze: [0.10, 0.155, 0.21],
        lamps: [],
        power: 0.7,
      };
      stage.shadows(ship, SUN);

      const u1 = (p: Prog, nm: string, v: number) => gl.uniform1f(p.u(nm), v);
      const u3 = (p: Prog, nm: string, v: V3) => gl.uniform3f(p.u(nm), v[0], v[1], v[2]);
      const feet = new Float32Array(SPIRES_AT.flatMap((x, i) => [x.p[0], x.p[1], x.p[2], 0.25 * on[i]! + fire[i]!]));
      const air = (p: Prog) => {
        gl.useProgram(p.p);
        bindTex(gl, p, "tV", 0, stage.block, gl.TEXTURE_3D);
        bindTex(gl, p, "tN", 2, stage.noise);
        u3(p, "sunD", SUN);
        u3(p, "sunC", sunC);
        u1(p, "storm", storm);
        u1(p, "T", t);
        u1(p, "sunK", sunK);
        u1(p, "px", 1 / (cam.focal * full));
        u3(p, "eye", cam.pos);
        gl.uniformMatrix4fv(p.u("VP"), false, VP);
        gl.uniform4fv(p.u("spire"), feet);
        gl.uniform1i(p.u("lite"), quality > 0.9 ? 0 : 1);
      };
      const look = (p: Prog) => {
        air(p);
        gl.uniformMatrix3fv(p.u("cam"), false, [...cam.r, ...cam.d, ...cam.f]);
        gl.uniform4f(p.u("lens"), w / cam.focal, -h / cam.focal, -cam.cx / cam.focal, (h - cam.cy) / cam.focal);
        u3(p, "E", cam.pos);
      };
      // The storm's deck first, small.
      const [sw, sh] = [Math.max(8, Math.round(pw / 2.4)), Math.max(8, Math.round(ph / 2.4))];
      if (!small || small.w !== sw || small.h !== sh) {
        if (small) dropTarget(gl, small);
        small = makeTarget(gl, sw, sh, "hdr");
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.fb);
      gl.viewport(0, 0, sw, sh);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      if (eyeR < 2600) {
        look(deck);
        gl.uniform2f(deck.u("eyeP"), EYE[0], EYE[2]);
        u1(deck, "eyeR", eyeR);
        u1(deck, "H0", DECK_LOW);
        u1(deck, "H1", DECK_TOP);
        u1(deck, "plume", plume * smooth(FLARE_AT[0]! + FIRE_DELAY + CLIMB - 0.2, FLARE_AT[0]! + FIRE_DELAY + CLIMB + 0.3, t));
        gl.uniform1i(deck.u("steps"), soft ? 9 : quality > 0.9 ? 26 : quality > 0.5 ? 18 : 13);
        stage.quad();
      } else {
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      stage.begin(pw, ph, cam, VP, cam.focal * full, t);
      look(sky);
      u3(sky, "moonD", MOON);
      bindTex(gl, sky, "tS", 1, small.tex);
      stage.quad();

      /* ---- Who is about. ---- */
      const crews: { b: Body; load: boolean; burn: number }[] = [];
      if (t > 6.2) {
        if (t > 10.2 && t < 19) WING.forEach((_, i) => crews.push({ b: flying((x) => wingAt(i, x), t, 0.62), load: i > 0, burn: 1 }));
        RUNS.forEach((x, i) => {
          if (t > x.at - 1.9 && t < x.at + 5.4) crews.push({ b: flying((e) => runAt(i, e), t, 1.05), load: t < x.at + 1.1, burn: 0.35 + 0.65 * Math.min(1, Math.abs(t - x.at - 1.2) / 0.9) });
        });
        if (t < 13.5) span(5).forEach((i) => crews.push({ b: flying((x) => roundAt(i, x), t, 0.7), load: i % 2 === 0, burn: 0.8 * smooth(6.2, 7.2, t) }));
      }

      /* ---- Solid things. ---- */
      stage.ship(seen > 0 ? ship : bodyOf(turn(0, 0, 0), [0, -3000, 0], 1), shipLight);
      gl.disable(gl.CULL_FACE);
      air(spireP);
      gl.bindVertexArray(spire.vao);
      const stand = (at: V3, k: number, a: number, open: number, lit: number, m: Solid = spire) => {
        gl.bindVertexArray(m.vao);
        u3(spireP, "at", at);
        u1(spireP, "k", k);
        u1(spireP, "turn", a);
        u1(spireP, "open", open);
        u1(spireP, "on", lit);
        u1(spireP, "wetK", smooth(6.8, 9, t));
        gl.drawArrays(gl.TRIANGLES, 0, m.count);
      };
      SPIRES_AT.forEach((x, i) => stand(x.p, x.k, [0.25, -0.35, 0.6][i]!, smooth(FLARE_AT[i]!, FLARE_AT[i]! + FLARE, t), on[i]!));
      FAR_AT_SEA.slice(0, far).forEach((p, i) => stand([p[0], -8, p[2]], 1.9, i * 1.3, 1, smooth(farAt[i]! - 0.5, farAt[i]!, t)));
      if (t > 6.6) {
        const lit = (p: Prog) => {
          air(p);
          u3(p, "at", [0, -2000, 0]);
          u1(p, "k", 1);
          u1(p, "on", 1);
          u1(p, "wetK", 0.75 * smooth(6.8, 9, t));
        };
        BRIDGES.forEach((b) => {
          if (t < b.at - 1.6) return;
          stand([riverX(b.z), b.y, b.z], 1, Math.atan2(riverX(b.z + 3) - riverX(b.z - 3), 6) * -1, smooth(b.at, b.at + BRIDGE_RUN, t), 1, made2!.bridge);
        });
        lit(worksP);
        gl.bindVertexArray(made2!.works.vao);
        gl.drawArrays(gl.TRIANGLES, 0, made2!.works.count);
        lit(craftP);
        const craft = (m: Solid, b: Body) => {
          gl.uniformMatrix4fv(craftP.u("M"), false, b.M);
          gl.bindVertexArray(m.vao);
          gl.drawArrays(gl.TRIANGLES, 0, m.count);
        };
        for (const b of crews) {
          craft(made2!.lifter, b.b);
          if (b.load) craft(made2!.cargo, b.b);
        }
        span(11).forEach((i) => {
          const p = crawlAt(i, t);
          const d = sub(crawlAt(i, t + 0.4), p);
          if (Math.abs(d[2]) < 9 && p[1] < 9) craft(made2!.crawler, bodyOf(facing(d, [0, 1, 0]), p, 0.95));
        });
      }
      air(groundP);
      u1(groundP, "wet", wet > 0.1 ? wet : 0);
      u1(groundP, "level", level);
      gl.bindVertexArray(ground!.vao);
      gl.drawElements(gl.TRIANGLES, ground!.count, gl.UNSIGNED_INT, 0);
      if (t > WATER_AT) {
        air(sheetP);
        u1(sheetP, "run", run);
        u1(sheetP, "level", level);
        u1(sheetP, "TOP", 46);
        gl.bindVertexArray(sheet.vao);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.TRIANGLES, 0, sheet.count);
        gl.disable(gl.BLEND);
      }

      /* ---- Everything made of light, and what hangs in the air. ---- */
      stage.glowOn();
      const { dots, ribbons, smoke } = stage;
      const away = (p: V3) => Math.hypot(...sub(p, cam.pos));
      const dim = lerp(1, 0.55, storm);
      // The ion plumes: wide, pale, roaring up into the deck.
      SPIRES_AT.forEach((x, i) => {
        const top: V3 = [x.p[0], x.p[1] + EMITTER * x.k, x.p[2]];
        const F = fire[i]!;
        const d = t - FLARE_AT[i]! - FIRE_DELAY;
        const warmUp = on[i]! * (1 - smooth(0, 0.2, d));
        if (warmUp > 0.01) dots.add(top, 3.2 * x.k, ION, 0.9 * warmUp, 0.2);
        if (F <= 0) return;
        const reach = (DECK_TOP + 130 - top[1]) * clamp(d / CLIMB);
        const at = (u: number): V3 => add(top, [0, reach * u, 0]);
        ribbons.strip(span(19).map((e) => at(e / 18)), (u) => x.k * (2.6 + 8.5 * u), (u) => mul(ION, 1.0 * F * dim * (1 - 0.55 * u) * smooth(1, 0.72, u)), 0, hash01(i), 9);
        ribbons.strip(span(19).map((e) => at(e / 18)), (u) => x.k * (1.9 + 4.2 * u), (u) => mul(mix3(ION, white, 0.25), 0.95 * F * dim * (1 - 0.6 * u) * smooth(1, 0.72, u)), 1, hash01(i + 5), 13);
        for (const e of span(170)) {
          if (!q(hash01(e * 5 + i))) continue;
          const u = (hash01(e * 7 + i * 3) + t * (0.7 + 0.8 * hash01(e * 11))) % 1;
          const a = hash01(e * 13) * TAU + t * 2.5 + u * 6;
          const r = x.k * (0.3 + (2.2 + 6.4 * u) * Math.sqrt(hash01(e * 17)));
          const go = (v: number): V3 => add(at(clamp(v)), [Math.cos(a - (u - v) * 6) * r, 0, Math.sin(a - (u - v) * 6) * r]);
          const p = go(u);
          const size = 0.04 + 0.0007 * away(p);
          ribbons.strip([go(u - 0.05), go(u - 0.025), p], (v) => size * (0.4 + v), (v) => mul(e % 4 ? mix3(ION, white, 0.4) : own, 1.5 * v * F * dim * (1 - 0.6 * u) * smooth(1, 0.8, u)), 0, hash01(e));
        }
        dots.add(top, 5 * x.k, ION, 1.1 * F * dim, 0.2);
        dots.add(top, 1.3 * x.k, white, 4 * F);
      });
      // The other pylons, far off beyond the canyon.
      FAR_AT_SEA.slice(0, far).forEach((p, i) => {
        const d = t - farAt[i]!;
        if (d <= 0) return;
        const k = Math.min(1, d * 3) * (0.35 + 0.65 * (1 - storm)) * (1 - 0.35 * smooth(9, 12, t));
        const top: V3 = [p[0], EMITTER * 1.9 - 8, p[2]];
        ribbons.strip(span(13).map((e) => add(top, [0, 560 * (e / 12) * clamp(d / 0.6), 0])), (u) => 2.6 + 5 * u, (u) => mul(ION, 0.62 * k * Math.pow(1 - u, 1.5)), 0, hash01(i), 30);
        dots.add(top, 11, ION, 0.8 * k, 0.2);
        dots.add(top, 2.4, white, 3 * k);
      });
      // The hazard strobes.
      SPIRES_AT.forEach((x, i) => STROBES.forEach((v, j) => {
        const b = Math.pow(Math.max(0, Math.sin(t * 3.1 + i * 1.3 + (j >> 1) * 0.9)), 24) * on[i]!;
        if (b < 0.03) return;
        const a = [0.25, -0.35, 0.6][i]!;
        const p: V3 = add(x.p, mul([v[0] * Math.cos(a), v[1], v[0] * Math.sin(a)], x.k));
        dots.add(p, 1.5, [1, 0.5, 0.14], 1.6 * b, 0.25);
        dots.add(p, 0.3, white, 6 * b);
      }));
      // The lifters' drives, their wash on the water; the crawlers' lamps; sparks where a building is rising.
      for (const { b, burn } of crews) {
        for (const d of DRIVES) {
          const from = add(b.pos, mul([0, 1, 2].map((i) => dot(b.R[i]!, [d[0], d[1] - 0.66, d[2]])) as V3, b.k));
          const down = [0, 1, 2].map((i) => dot(b.R[i]!, [-0.35, -1, 0])) as V3;
          const L = (1.5 + 0.35 * Math.sin(t * 31 + d[0] * 5)) * b.k * (0.5 + burn);
          ribbons.strip(span(5).map((e) => add(from, mul(down, (L * e) / 4))), (u) => 0.36 * b.k * (1 - 0.55 * u), (u) => mul(mix3(ION, white, 0.25), 2.1 * burn * (1 - u)), 0, hash01(d[2] * 9), 2);
          dots.add(from, 1.0 * b.k, ION, 0.55 * burn, 0.25);
        }
        const blink = Math.pow(Math.max(0, Math.sin(t * 5 + b.pos[0])), 20);
        dots.add(add(b.pos, [0, 1.35 * b.k, 0]), 0.5, [1, 0.25, 0.1], 2.2 * blink, 0.3);
      }
      if (t > 6.6) {
        span(11).forEach((i) => {
          const p = crawlAt(i, t);
          if (p[1] > 9) return;
          const d = unit(sub(crawlAt(i, t + 0.4), p));
          for (const e of [-0.55, 0.55]) {
            const o = add(p, add(mul(d, 2.7), [d[2] * -e, 1.35, d[0] * e]));
            dots.add(o, 0.7, [1, 0.86, 0.62], 0.8, 0.3);
            ribbons.strip(span(4).map((x) => add(o, add(mul(d, x * 2.6), [0, -0.28 * x, 0]))), (u) => 0.12 + 0.9 * u, (u) => mul([1, 0.86, 0.62], 0.20 * (1 - u)), 0, 0.5);
          }
        });
        WORKS.forEach((w, i) => {
          const d = t - w.at;
          if (d < 0.1 || d > 1.9 || !q(hash01(i * 3))) return;
          const y = w.y - 3 + d * RISE;
          for (const e of span(9)) {
            const u = (hash01(i * 13 + e) + t * 2.3) % 1;
            const a = hash01(i * 17 + e + Math.floor(t * 2.3 + hash01(i * 13 + e)) * 7) * TAU;
            const at = (x: number): V3 => [w.x + Math.cos(a) * w.k * (2.4 + 2.2 * x), y + 1.6 * x - 5 * x * x, w.z + Math.sin(a) * w.k * (2.0 + 2.2 * x)];
            ribbons.strip([at(Math.max(0, u - 0.12)), at(u)], () => 0.05, (x) => mul([1, 0.62, 0.26], 3.4 * x * (1 - u)), 0, 0.5);
          }
        });
        // The river's source: the two spires beside it open their sluices, and the water arches over into its bed.
        const flow = smooth(6.5, 7.1, t) * (1 - 0.35 * smooth(14, 17, t));
        for (const S of [SPIRES_AT[0]!, SPIRES_AT[2]!]) {
          for (const j of [-1, 0, 1]) {
            const run2 = clamp((t - 6.5 - 0.1 * Math.abs(j)) / 0.75);
            const at = (u: number): V3 => archAt(S, j, u);
            for (const n of [0, 1, 2]) ribbons.strip(span(15).map((x) => at((x / 14) * run2)), (u) => (0.55 + 0.9 * u) * (n ? 0.55 : 1.25), (u) => mul([0.62, 0.74, 0.84], (n ? 0.13 : 0.12) * flow * (0.6 + 0.4 * (1 - u))), n ? 1 : 0, hash01(j + n * 3 + S.k * 7), 3.5, -t * 5.5);
            for (const x of span(34)) {
              if (!q(hash01(x * 5 + j))) continue;
              const u = (hash01(x * 7 + j * 3) + t * 1.15) % 1;
              if (u > run2) continue;
              const o: V3 = [(hash01(x * 11) - 0.5) * (0.6 + 1.8 * u), (hash01(x * 13) - 0.5) * (0.6 + 1.2 * u), (hash01(x * 17) - 0.5) * (0.6 + 1.8 * u)];
              ribbons.strip([add(at(Math.max(0, u - 0.035)), o), add(at(u), o)], () => 0.05, (y) => mul([0.85, 0.95, 1.0], 0.34 * flow * (0.3 + y)), 0, 0.5);
            }
          }
        }
      }
      const puffs: { p: V3; r: number; c: V3; k: number; z: number }[] = [];
      const put = (p: V3, r: number, c: V3, k: number, id: number) => {
        const z = dot(sub(p, cam.pos), cam.f);
        const near = k * smooth(2, 11, z);
        if (z > 1.5 && near > 0.004) puffs.push({ p, r, c, k: (id % 991) + Math.min(0.95, near), z });
      };
      // Dust torn sideways through the canyon while the storm stands.
      if (storm > 0.02)
        for (const e of span(90)) {
          if (!q(hash01(e * 19))) continue;
          const v = 26 + 22 * hash01(e * 23);
          const x = ((hash01(e * 29) * 190 + t * v) % 190) - 95;
          const z = 50 - 210 * hash01(e * 31);
          const near = smooth(10, 40, Math.abs(z - cam.pos[2]));
          put([x, 1.5 + 13 * Math.pow(hash01(e * 37), 2), z], 5 + 11 * hash01(e * 41), [0.215, 0.105, 0.050], 0.17 * storm * near * smooth(95, 70, Math.abs(x)), e);
        }
      // Later the spires breathe vapour, leaning on the wind; mist lies along the new water.
      const breath = smooth(7.4, 10.5, t);
      if (breath > 0) {
        SPIRES_AT.forEach((x, i) => {
          for (const e of span(34)) {
            const u = (hash01(e * 43 + i) + t * 0.055) % 1;
            const p: V3 = [x.p[0] + 46 * u * u + 2 * Math.sin(e + u * 9), x.p[1] + EMITTER * x.k + 34 * Math.pow(u, 0.75), x.p[2] - 14 * u];
            put(p, x.k * (1.6 + 10 * u), mix3([0.42, 0.48, 0.55], mul(sunC, 0.16), 0.5), 0.26 * breath * Math.sin(Math.PI * Math.min(1, u * 1.08 + 0.05)) * (1 - 0.6 * u), e * 7 + i);
          }
        });
        for (const e of span(70)) {
          if (!q(hash01(e * 47))) continue;
          const z = 30 - 225 * hash01(e * 53);
          const p: V3 = [riverX(z) + 16 * (hash01(e * 59) - 0.5) + 2 * Math.sin(t * 0.3 + e), WATER_LEVEL + 0.7 + 1.2 * hash01(e * 61), z];
          put(p, 3 + 4 * hash01(e * 67), [0.30, 0.36, 0.42], 0.11 * breath * smooth(4, 22, away(p)) * (0.6 + 0.4 * Math.sin(t * 0.5 + e)), e * 13);
        }
      }
      // Spray where the sluices strike the river, and behind the lifters that skim it.
      if (t > 7) {
        for (const S of [SPIRES_AT[0]!, SPIRES_AT[2]!])
          for (const n of span(66)) {
            // The arches themselves: heavy white water, breaking up as it falls.
            const j = (n % 3) - 1;
            const u = (hash01(n * 61 + S.k) + t * 1.0) % 1;
            if (u > clamp((t - 6.5 - 0.1 * Math.abs(j)) / 0.75)) continue;
            const p = add(archAt(S, j, u), mul([hash01(n * 67) - 0.5, hash01(n * 71) - 0.5, hash01(n * 73) - 0.5], 0.5 + 1.3 * u));
            put(p, 0.55 + 1.35 * u, [0.50, 0.57, 0.63], (0.62 - 0.30 * u) * smooth(6.5, 7.0, t) * (1 - 0.35 * smooth(14, 17, t)), n * 37 + 5);
          }
        for (const S of [SPIRES_AT[0]!, SPIRES_AT[2]!])
          for (const e of span(16)) {
            const u = (hash01(e * 83 + S.k) + t * 0.55) % 1;
            const z = S.p[2] + (hash01(e * 89) - 0.5) * 15;
            put([riverX(z) + (hash01(e * 97) - 0.5) * 9, LEVEL + 0.6 + 4.2 * u, z], 1.6 + 3.6 * u, [0.46, 0.53, 0.60], 0.30 * smooth(7, 7.8, t) * Math.sin(Math.PI * u), e * 17 + 3);
          }
        if (t > 11 && t < 16)
          WING.forEach((_, i) => {
            for (const e of span(12)) {
              const p = wingAt(i, t - 0.04 - e * 0.07);
              const low = smooth(7.5, 3.5, p[1]);
              put([p[0], LEVEL + 0.4 + 0.07 * e, p[2]], 0.8 + 0.28 * e, [0.44, 0.52, 0.60], 0.26 * low * (1 - e / 12), e * 29 + i);
            }
          });
      }
      puffs.sort((a, b) => b.z - a.z);
      for (const p of puffs) smoke.add(p.p, p.r, p.c, 1, p.k);
      // Near the camera: grit on the wind, then rain, then a little spray off the river as it skims it.
      const box = 26;
      const rain = smooth(RAIN[0], RAIN[1], t) * (1 - smooth(RAIN[1] + 1.2, RAIN[2], t));
      const hour = (n: number, fall: V3, tail: V3, size: number, c: V3, k: number, from: number) => {
        if (k < 0.01) return;
        for (const e of span(n)) {
          if (!q(hash01(e * 71 + from))) continue;
          const o = add(cam.pos, mul(cam.f, box * 0.5));
          const p = [0, 1, 2].map((x) => {
            const v = hash01(e * 73 + x * 7 + from) * box + fall[x]! * t;
            return v - Math.floor((v - o[x]!) / box + 0.5) * box;
          }) as V3;
          if (p[1] < 0.2) continue;
          const edge = 1 - Math.max(...p.map((v, x) => Math.abs(v - o[x]!))) / (box / 2);
          const L = away(p);
          ribbons.strip([sub(p, tail), p], () => (size * 0.4 + 0.0011 * L) * (0.6 + 0.8 * hash01(e * 79)), (x) => mul(c, k * clamp(edge * 4) * smooth(1.5, 5, L) * (0.3 + x)), 0, 0.5);
        }
      };
      hour(900, [34, -1.5, 5], [0.10, -0.004, 0.015], 0.02, [0.95, 0.52, 0.26], 0.75 * storm, 1);
      hour(900, [4, -33, 1], [0.07, -0.55, 0.02], 0.006, [0.42, 0.52, 0.66], 0.34 * rain, 2);
      hour(120, [0.6, 0.1, 0.2], [0.01, 0, 0], 0.012, [0.8, 0.9, 1], 0.5 * smooth(9, 11, t) * (1 - smooth(15, 17, t)), 3);
      stage.energy();
      if (seen > 0) stage.flames(ship, shipLight, true);

      /* ---- The finish. ---- */
      const sp = project(add(cam.pos, mul(SUN, 900)));
      stage.finish(final, (X) => {
        const [ex, ey] = sp ? [sp[0], sp[1]] : [w / 2, h / 2];
        const off = Math.max(Math.abs(ex / w - 0.5), Math.abs(ey / h - 0.5));
        const inView = sp ? 1 - smooth(0.6, 1.0, off) : 0;
        gl.uniform2f(X.u("eyeUV"), ex / w, 1 - ey / h);
        u3(X, "rayCol", [1, 0.92, 0.8]);
        u3(X, "flashCol", [1.1, 1.3, 1.6]);
        u1(X, "T", t);
        u1(X, "rays", inView * sunK * lerp(0.75, 1.9, smooth(4.2, 5.4, t) * (1 - smooth(7, 9.5, t))));
        u1(X, "flash", 0.05 * span(3).reduce((m, i) => Math.max(m, t > FLARE_AT[i]! + FIRE_DELAY ? Math.exp(-(t - FLARE_AT[i]! - FIRE_DELAY) * 6) : 0), 0));
        u1(X, "shake", Math.min(1, sk));
        u1(X, "open", smooth(0, 1.0, t) * lerp(1.02, 1.12, storm));
        u1(X, "ripple", 0);
        u1(X, "rippleK", 0);
        u1(X, "vig", 1.1);
        u1(X, "desat", 0.10 * (1 - storm));
      });
      stage.show(g, w, h);
    },
  };
}
