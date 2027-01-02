/**
 * Sunforge in high detail (designer 2026-12-24: "In the same way, start improving visuals for other
 * outros"; the fifth). The same story, length and moments as the first film (first.ts; FORGE in
 * ../timeline.ts), so its captions and sound fit.
 *
 * Drawn by the graphics card (outro/hd/kit.ts) in one real space: the star at 0, R across half; the
 * Flagship passes close by the camera; 362 panels, each a slab with its own plating (panels.ts), fly to
 * their places; the star is really behind them, so its light comes through whatever gap is left; the
 * keystones close the last gaps; the shell lights; then the worlds in their plane, far apart.
 *
 * Every moving thing is worked out from the film time alone.
 */

import { titleFont } from "../../../fonts.js";
import type { CampaignStats, CompanyTheme } from "../../types.js";
import { frameOf, rgba, rgbOf, smooth } from "../../loss/kit.js";
import { bindTex } from "../../../briefing/styles/intro2/hd/gl.js";
import { place, turn, viewProj, type Cam } from "../../../briefing/styles/intro2/hd/scene.js";
import { QUAD_VS } from "../../../briefing/styles/intro2/hd/shaders.js";
import { add, clamp, cross, dot, lerp, mix3, mul, sub, TAU, unit, type V3 } from "../../../briefing/styles/intro2/math3.js";
import type { HdFilm } from "../../hd/choose.js";
import { camPath, createStage, light, type Body, type CamKey, type Rows, type ShipLight, type Stage } from "../../hd/kit.js";
import { FINAL_FS } from "../../hd/shaders.js";
import { buildShell, worldOf } from "../forgeShell.js";
import { FORGE, FORGE_TILES, forgeShake, hash01, igniteAt, jetLength, keysBy, keystoneTimes, latticeReach, panelsBy, relayTimes, shockRadius, worldCount } from "../timeline.js";
import { buildPanels, buildSphere, lockTime } from "./panels.js";
import { FORGE_SKY_FS, PANEL_FS, PANEL_VS, WORLD_FS, WORLD_VS } from "./shaders.js";

const T = FORGE;
const DEG = Math.PI / 180;
const span = (n: number) => Array.from({ length: n }, (_, k) => k);
/** The star's radius in the ship's units; the shell's in star radii; the lattice's hexagon and reach in star radii. */
const R = 20;
const RS = 1.2;
const HEX = 2.5;
const EDGE = 32;
/** A keystone's flight, longer than a panel's. */
const KEY_FLY = 0.8;

const key = (t: number, pos: V3, aim: V3, f: number, roll: number): CamKey => ({ t, pos, aim, f, roll });
const WAY: CamKey[] = [
  key(0, [-10, 1, 104], [12, 1, 0], 1.3, -4),
  key(2.4, [2, 4, 98], [9, 0, 0], 1.22, -2),
  key(4.6, [13, 6, 90], [2, 0, 0], 1.14, 1),
  key(7.0, [50, 21, 44], [0, 2, 0], 1.08, 4),
  key(9.2, [47, 7, 4], [2, 0, -9], 1.0, 3),
  key(11.2, [44, -7, -26], [0, 0, 0], 1.0, 0),
  key(13.0, [34, 5, -56], [0, 0, 0], 1.02, -1),
  key(15.0, [15, 9, -64], [0, 0, 0], 1.0, -2),
  key(16.6, [4, -7, -66], [0, 1, 0], 0.98, 0),
  key(18.7, [-16, 6, -82], [0, 0, 0], 1.0, 2),
  key(20.0, [-90, 70, -170], [0, 0, 0], 1.02, 1),
  key(21.4, [-290, 290, -390], [0, 0, 0], 1.05, 0),
  key(22.9, [-450, 540, -590], [0, -62, 0], 1.06, 0),
  key(27, [-520, 580, -570], [0, -62, 0], 1.06, 0),
  key(60, [-790, 580, -170], [0, -62, 0], 1.06, 0),
];
/** World colours: rock, ice, ochre, gas, rust, moss (light). */
const TONES: V3[] = [[0.34, 0.27, 0.22], [0.42, 0.58, 0.78], [0.56, 0.36, 0.13], [0.22, 0.32, 0.6], [0.42, 0.13, 0.07], [0.26, 0.42, 0.32]];

const bodyOf = (Q: Rows, pos: V3, k: number): Body => ({ R: Q, pos, k, M: place(Q, pos, k) });
const apply = (b: Body, v: V3): V3 => [0, 1, 2].map((i) => b.pos[i]! + b.k * dot(b.R[i]!, v)) as V3;

export function createSunforgeHd({ theme, stats, soft }: { theme: CompanyTheme; stats: CampaignStats; soft: boolean }): HdFilm | undefined {
  const made = createStage(soft);
  if (!made) return undefined;
  const stage: Stage = made;
  const gl = stage.gl;
  const own = light(rgbOf(theme.primary));
  const own2 = light(rgbOf(theme.secondary));
  const white: V3 = [1, 0.97, 0.92];
  const pale = mix3(own, white, 0.5);
  const starC: V3 = [1, 0.56, 0.24];
  const missions = stats.missions.length ? stats.missions : [{ id: "", label: "", tag: "", threat: ["A"] }];
  const n = missions.length;
  const tiles = buildShell(n);
  const locks = tiles.map((tl) => lockTime(tl, n));
  const keys = tiles.filter((tl) => tl.key >= 0).sort((a, b) => a.key - b.key);
  const keyAt = keystoneTimes(n);
  const worlds = worldCount(n);
  const relays = relayTimes(n);
  const DRONES = 760;
  const drones = span(DRONES).map((k) => ({
    leave: T.SWARM_AT + (T.SWARM_SPAN * k) / DRONES,
    ro: 1.5 + hash01(k * 17 + 1) * 0.7,
    inc: (hash01(k * 19 + 2) - 0.5) * 1.5,
    ph: hash01(k * 23 + 3) * TAU,
    off: (hash01(k * 29 + 4) - 0.5) * 0.2,
    gone: T.PANEL_AT + 0.5 + (T.PANEL_END - T.PANEL_AT - 0.4) * hash01(k * 31 + 5),
  }));
  /** The seams: every panel's edges once, for the light that runs along them. */
  const edges: { a: V3; b: V3; y: number }[] = [];
  tiles.forEach((tl) => tl.corners.forEach((c, i) => {
    const d = tl.corners[(i + 1) % tl.corners.length]!;
    if (c[0] + c[1] * 1.3 + c[2] * 1.7 < d[0] + d[1] * 1.3 + d[2] * 1.7) edges.push({ a: c, b: d, y: (c[1] + d[1]) / 2 });
  }));

  const sky = stage.prog("sky", QUAD_VS, FORGE_SKY_FS);
  const final = stage.prog("final", QUAD_VS, FINAL_FS);
  const panelP = stage.prog("panel", PANEL_VS, PANEL_FS, ["pos", "nor", "st", "zz", "col", "kk"]);
  const worldP = stage.prog("world", WORLD_VS, WORLD_FS, ["pos", "nor"]);
  type Solid = { vao: WebGLVertexArrayObject; count: number };
  let shell: Solid | undefined;
  let ball!: Solid;
  function warm(wait: boolean): boolean {
    if (!stage.warm(wait)) return false;
    if (!shell) {
      const up = (d: Float32Array): Solid => ({ vao: stage.mesh(d), count: d.length / 15 });
      ball = up(buildSphere());
      shell = up(buildPanels(tiles, n));
    }
    return true;
  }

  /** The Flagship: past the camera from the left while the star fills the picture; later on station by the shell, small against it. */
  function shipAt(t: number): Body {
    if (t < 8.6) {
      const u = clamp((t - T.SHIP_AT + 0.6) / 5);
      const x = -50 + 57 * (1 - Math.pow(1 - u, 1.9)) + 0.5 * t;
      return bodyOf(turn((-5 * (1 - u) + 1.2 * Math.sin(t * 0.6)) * DEG, (0.8 * Math.sin(t * 0.4) - 1.5 * (1 - u)) * DEG, 2 * DEG), [x, -2.7 - 1.6 * (1 - u) + 0.12 * Math.sin(t * 0.7), 73], 1);
    }
    const s = t - T.JETS_AT;
    const blow = s > 0 ? s * 7 * Math.exp(1 - s * 3.2) * 0.35 : 0;
    const a = 200 * DEG;
    return bodyOf(turn((2 * Math.sin(t * 0.5) + 7 * blow * Math.sin(s * 5)) * DEG, (1 + 2 * blow) * DEG, a), [-17 - 0.35 * (t - 12), -11.5 + 0.2 * Math.sin(t * 0.6), -36 - 2.4 * blow], 0.5);
  }
  const orbitOf = (k: number, t: number): V3 => {
    const d = drones[k]!;
    const a = d.ph + t * (0.55 / Math.pow(d.ro, 1.5));
    const [x, z] = [Math.cos(a) * d.ro, Math.sin(a) * d.ro];
    return [x * R, (z * Math.sin(d.inc) + d.off) * R, z * Math.cos(d.inc) * R];
  };
  function droneAt(k: number, t: number): V3 {
    const d = drones[k]!;
    const u = clamp((t - d.leave) / T.SWARM_FLY);
    const to = orbitOf(k, t);
    if (u >= 1) {
      // One by one they go down to the shell with the panels they place.
      const g = smooth(d.gone - 0.7, d.gone, t);
      return g > 0 ? mul(to, lerp(1, (RS * R) / Math.hypot(...to), g)) : to;
    }
    const e = u * u * (3 - 2 * u);
    const from = apply(shipAt(d.leave), [1.5 + 2 * (hash01(k * 41) - 0.5), -1.3, 0.8]);
    const mid: V3 = [from[0] + 9 + 16 * hash01(k * 43), from[1] - 4 + 16 * (hash01(k * 47) - 0.2), from[2] - 16];
    const v = 1 - e;
    return [0, 1, 2].map((x) => v * v * from[x]! + 2 * v * e * mid[x]! + e * e * to[x]!) as V3;
  }
  /** A keystone on its way in, as PANEL_VS flies it. */
  function keyPos(i: number, t: number): V3 {
    const c = keys[i]!.c;
    const e = 1 - Math.pow(1 - clamp((t - keyAt[i]! + KEY_FLY) / KEY_FLY), 3);
    return mul(add(mul(add(mul(c, 4.2), [0, 1.4, 0]), 1 - e), mul(c, RS * e)), R);
  }
  const worldAt = (i: number, t: number): { p: V3; size: number; orbit: number } => {
    const w = worldOf(i, n, t);
    return { p: mul(w.p, R), size: w.size * R * 1.25, orbit: w.orbit * R };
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

      /* ---- Where the story stands. ---- */
      const cover = (panelsBy(t, n) + keysBy(t, n)) / FORGE_TILES;
      const gaps = t >= T.DARK_AT ? 0 : Math.max(0, 1 - cover);
      const thrum = T.THRUM.reduce((x, at) => x + (t >= at ? Math.exp(-(t - at) * 4) : 0), 0);
      const after = t - T.JETS_AT;
      const jet = smooth(-0.05, 0.25, after);
      const flash = after >= 0 ? Math.exp(-after * 5) : 0;
      const lit = smooth(T.IGNITE_AT, T.IGNITE_AT + T.IGNITE_SPAN, t);
      const far = smooth(T.PULL_AT, T.PULL_AT + 2.4, t);

      /* ---- The camera. ---- */
      const c0 = camPath(WAY, t);
      const sk = forgeShake(t);
      const jig = (f: number, p: number) => Math.sin(t * f + p) + 0.6 * Math.sin(t * f * 1.61 + p * 2.3);
      const back = 1 + 0.10 * smooth(1, 0.62, w / h) * (1 - kD) * (1 - far);
      const away = Math.hypot(...c0.pos);
      const pos = add(mul(c0.pos, t > 5 ? back : 1), mul([jig(53, 1), jig(61, 2), jig(47, 5)], 0.008 * Math.min(away, 90) * sk));
      const f = unit(sub(c0.aim, pos));
      const r0 = unit(cross(f, [0, 1, 0]));
      const d0 = mul(cross(r0, f), -1);
      const ro = (c0.roll + 1.4 * sk * jig(39, 3)) * DEG;
      const cam: Cam = {
        pos,
        f,
        r: add(mul(r0, Math.cos(ro)), mul(d0, Math.sin(ro))),
        d: add(mul(r0, -Math.sin(ro)), mul(d0, Math.cos(ro))),
        focal: s * c0.f * (1 + 0.12 * after * Math.exp(-Math.max(0, after) * 3) * jet),
        cx: frame.cx,
        cy: frame.cy,
      };
      const VP = viewProj(cam, w, h, 3000);
      const project = (p: V3): [number, number, number] | undefined => {
        const v = sub(p, cam.pos);
        const z = dot(v, cam.f);
        return z < 0.5 ? undefined : [cam.cx + (cam.focal * dot(v, cam.r)) / z, cam.cy + (cam.focal * dot(v, cam.d)) / z, z];
      };
      /** Whether a place on the shell (unit sphere) is on the side towards us. */
      const near = (c: V3) => dot(c, sub(cam.pos, mul(c, RS * R))) > 0;

      /* ---- The light on the ship. ---- */
      const ship = shipAt(t);
      const here = t < 8.6 || t < T.PULL_AT + 1.6;
      const toStar = unit(mul(ship.pos, -1));
      const shipLight: ShipLight = {
        key: toStar,
        keyCol: add(mul(starC, 9 * Math.pow(gaps, 0.7)), mul(own, 0.4 * thrum + 5.5 * lit + 14 * flash)),
        kick: toStar,
        kickCol: add(mul(starC, 1.6 * gaps), mul(own, 0.05 + 1.1 * lit + 5 * flash)),
        glowCol: add(mul(starC, 0.5 * gaps), mul(own, 0.5 * lit)),
        sky: [0.012, 0.016, 0.03],
        fillCol: [0.22, 0.29, 0.46],
        haze: mul(starC, 0.02 * gaps),
        lamps: t < 5 ? [{ p: apply(ship, [1.5, -1.9, 0.8]), r: 0.6, col: mul(own, 14 * smooth(T.SWARM_AT - 0.4, T.SWARM_AT, t) * (1 - smooth(T.SWARM_AT + T.SWARM_SPAN, T.SWARM_AT + T.SWARM_SPAN + 0.6, t))) }] : [],
        power: t < 8.6 ? 1.0 - 0.4 * smooth(3, 6, t) : 0.35,
      };
      stage.shadows(ship, toStar);
      stage.begin(pw, ph, cam, VP, cam.focal * full, t);
      const u1 = (p: typeof sky, name: string, v: number) => gl.uniform1f(p.u(name), v);
      const u3 = (p: typeof sky, name: string, v: V3) => gl.uniform3f(p.u(name), v[0], v[1], v[2]);
      gl.useProgram(sky.p);
      bindTex(gl, sky, "tV", 0, stage.block, gl.TEXTURE_3D);
      gl.uniformMatrix3fv(sky.u("cam"), false, [...cam.r, ...cam.d, ...cam.f]);
      gl.uniform4f(sky.u("lens"), w / cam.focal, -h / cam.focal, -cam.cx / cam.focal, (h - cam.cy) / cam.focal);
      u3(sky, "E", mul(cam.pos, 1 / R));
      u3(sky, "own", own);
      u3(sky, "own2", own2);
      u1(sky, "px", 1 / (cam.focal * full));
      u1(sky, "T", t);
      u1(sky, "corona", Math.pow(gaps, 0.8));
      u1(sky, "adapt", lerp(0.4, 1.15, smooth(T.PANEL_AT + 3, T.DARK_AT, t)));
      u1(sky, "starK", t >= T.DARK_AT + 0.1 ? 0 : 1);
      u1(sky, "shellK", lit * (0.9 + 2.4 * flash));
      u1(sky, "reach", latticeReach(t) * EDGE * 1.05);
      u1(sky, "HEX", HEX);
      u1(sky, "edgeR", EDGE);
      u1(sky, "vis", 1);
      stage.quad();

      /* ---- Solid things. The star itself only fills its place in depth: it is painted already. ---- */
      stage.ship(here ? ship : bodyOf(turn(0, 0, 0), [0, -2900, 0], 1), shipLight);
      const sphere = (at: V3, size: number) => {
        u3(worldP, "at", at);
        u1(worldP, "size", size);
        gl.drawArrays(gl.TRIANGLES, 0, ball.count);
      };
      gl.useProgram(worldP.p);
      gl.uniformMatrix4fv(worldP.u("VP"), false, VP);
      gl.bindVertexArray(ball.vao);
      gl.colorMask(false, false, false, false);
      sphere([0, 0, 0], R * 0.996);
      gl.colorMask(true, true, true, true);
      if (t > T.PANEL_AT - 1) {
        gl.useProgram(panelP.p);
        gl.uniformMatrix4fv(panelP.u("VP"), false, VP);
        bindTex(gl, panelP, "tN", 2, stage.noise);
        u3(panelP, "eye", cam.pos);
        u3(panelP, "own", own);
        u3(panelP, "own2", own2);
        u3(panelP, "starC", mul(starC, 3.2));
        // A cold light from over the camera's shoulder shows the plating.
        u3(panelP, "fillD", unit(add(add(mul(cam.f, -0.8), mul(cam.r, -0.75)), mul(cam.d, -0.8))));
        u1(panelP, "T", t);
        u1(panelP, "R", R);
        u1(panelP, "RS", RS);
        u1(panelP, "fly", T.PANEL_FLY);
        u1(panelP, "keyFly", KEY_FLY);
        u1(panelP, "shut", smooth(T.KEY_END, T.DARK_AT, t));
        u1(panelP, "open", t >= T.DARK_AT ? 0 : 1);
        u1(panelP, "thrum", thrum);
        u1(panelP, "lit", lit);
        u1(panelP, "flare", jet * (0.7 + 2.5 * flash));
        gl.bindVertexArray(shell!.vao);
        gl.drawArrays(gl.TRIANGLES, 0, shell!.count);
      }
      const system = smooth(T.PULL_AT + 0.2, T.PULL_AT + 1.4, t);
      if (system > 0) {
        gl.useProgram(worldP.p);
        bindTex(gl, worldP, "tV", 0, stage.block, gl.TEXTURE_3D);
        u3(worldP, "eye", cam.pos);
        u3(worldP, "own", own);
        u3(worldP, "own2", own2);
        u3(worldP, "litC", mul(mix3(own, white, 0.55), 2.1));
        u1(worldP, "T", t);
        gl.bindVertexArray(ball.vao);
        for (const i of span(worlds)) {
          const wd = worldAt(i, t);
          u3(worldP, "tone", TONES[i % TONES.length]!);
          u1(worldP, "seed", hash01(i * 91 + 7));
          u1(worldP, "gas", i % 6 === 3 ? 1 : 0);
          u1(worldP, "claimed", smooth(relays[i]! + T.RELAY_FLY, relays[i]! + T.RELAY_FLY + 0.8, t));
          sphere(wd.p, wd.size);
        }
      }

      /* ---- Everything made of light. ---- */
      stage.glowOn();
      const { dots, ribbons } = stage;
      const bay = apply(ship, [1.5, -1.5, 0.8]);
      const bayK = smooth(T.SWARM_AT - 0.4, T.SWARM_AT, t) * (1 - smooth(T.SWARM_AT + T.SWARM_SPAN, T.SWARM_AT + T.SWARM_SPAN + 0.6, t));
      if (bayK > 0) {
        dots.add(bay, 2.6, own, 1.5 * bayK, 0.3);
        dots.add(bay, 0.6, white, 4 * bayK);
      }
      // Arches of glowing gas on the star's edge: grains that climb one side and fall down the other.
      if (gaps > 0.35)
        for (const i of span(9)) {
          const a = hash01(i * 41 + 1) * TAU + 0.02 * t;
          const y = (hash01(i * 43 + 2) - 0.5) * 1.5;
          const c = unit([Math.cos(a), y, Math.sin(a)]);
          const side = unit(cross(c, unit([hash01(i * 47) - 0.5, 1, hash01(i * 53) - 0.5])));
          const wide = 0.10 + 0.13 * hash01(i * 59);
          const high = 0.10 + 0.20 * hash01(i * 61);
          const on = Math.min(1, (gaps - 0.35) * 4);
          for (const e of span(54)) {
            if (!q(hash01(e * 5 + i))) continue;
            const v = (hash01(e * 7 + i * 3) + t * (0.10 + 0.05 * hash01(e * 11))) % 1;
            const thick = 0.018 * (hash01(e * 13 + i) - 0.5);
            const way = (x: number): V3 => {
              const p = unit(add(c, mul(side, wide * Math.cos(Math.PI * x))));
              return mul(p, R * (0.995 + (high + thick) * Math.sin(Math.PI * clamp(x))));
            };
            ribbons.strip([way(v - 0.05), way(v - 0.025), way(v)], (x) => 0.05 + 0.13 * x, (x) => mul([1, 0.34, 0.09], 3.4 * x * on * Math.sin(Math.PI * v) ** 0.5), 0, hash01(e));
          }
        }
      // The swarm: grains with short tails, in the Company's colours.
      if (t > T.SWARM_AT && t < T.PANEL_END + 0.6)
        for (const k of span(DRONES)) {
          const d = drones[k]!;
          if (t < d.leave || t > d.gone || !q(hash01(k * 37))) continue;
          const fresh = 1 - smooth(1.2, 2.4, t - d.leave);
          const p = droneAt(k, t);
          const back1 = 0.035 + 0.03 * fresh;
          const c = k % 5 === 0 ? own2 : k % 5 === 1 ? white : own;
          const size = 0.0011 * Math.hypot(...sub(p, cam.pos));
          ribbons.strip([droneAt(k, Math.max(d.leave, t - 2 * back1)), droneAt(k, Math.max(d.leave, t - back1)), p], (x) => size * (0.4 + 0.9 * x), (x) => mul(c, 3.2 * x * x), 0, hash01(k));
          dots.add(p, size * 1.8, mix3(c, white, 0.4), 3.2);
        }
      // Welds: a flash and sparks where a panel has just locked.
      if (t > T.PANEL_AT && t < T.KEY_END + 1)
        tiles.forEach((tl, i) => {
          const since = t - locks[i]!;
          if (since < 0 || since > 0.75 || !near(tl.c)) return;
          const P = mul(tl.c, RS * R * 1.005);
          const strong = tl.key >= 0 ? 2.2 : 1;
          const fl = Math.exp(-since * 9);
          dots.add(P, 2.2 * strong * fl + 0.2, tl.key >= 0 ? own2 : [1, 0.6, 0.3], 1.8 * fl, 0.3);
          dots.add(P, 0.7 * strong * fl, white, 7 * fl);
          for (const e of span(tl.key >= 0 ? 60 : 12)) {
            if (!q(hash01(e * 3 + i))) continue;
            const c = tl.corners[e % tl.corners.length]!;
            const o = mul(c, RS * R * 1.004);
            const dir = unit(add(add(mul(tl.c, 0.5 + hash01(e * 7 + i)), mul(sub(c, tl.c), 6)), mul([hash01(e * 11 + i) - 0.5, hash01(e * 13 + i) - 0.5, hash01(e * 17 + i) - 0.5], 1.3)));
            const v = strong * (2.2 + 4 * hash01(e * 19 + i));
            const go = (x: number) => add(o, mul(dir, v * (1 - Math.exp(-Math.max(0, x) * 4))));
            ribbons.strip([go(since - 0.06), go(since)], () => 0.05, (x) => mul(e % 3 ? [1.6, 0.8, 0.3] : tl.key >= 0 ? own2 : white, 4 * x * Math.pow(1 - since / 0.75, 1.6)), 0, hash01(e));
          }
        });
      // The keystones come in from far out, burning.
      keys.forEach((tl, i) => {
        const since = t - keyAt[i]!;
        if (since < -KEY_FLY || since > 0.2) return;
        const p = keyPos(i, t);
        const fade = since > 0 ? 1 - since / 0.2 : 1;
        ribbons.strip(span(17).map((e) => keyPos(i, t - 0.34 * (1 - e / 16))), (x) => 0.15 + 1.1 * x, (x) => mul(own2, 1.3 * x * x * fade), 0, hash01(i), 6);
        dots.add(p, 5, own2, 1.5 * fade, 0.3);
        for (const e of span(110)) {
          const back1 = hash01(e * 7 + i) * 0.4;
          dots.add(add(keyPos(i, t - back1), mul([hash01(e * 11) - 0.5, hash01(e * 13) - 0.5, hash01(e * 17) - 0.5], 3)), 0.13, e % 2 ? own2 : white, 2.6 * (1 - back1 / 0.4) * fade);
        }
      });
      // In the dark the shell stirs: grains lift off its seams at each beat.
      T.THRUM.forEach((at, j) => {
        const since = t - at;
        if (since < 0 || since > 1.1) return;
        for (const e of span(340)) {
          if (!q(hash01(e * 3 + j))) continue;
          const ed = edges[Math.floor(hash01(e * 7 + j * 5) * edges.length)]!;
          const c = mix3(ed.a, ed.b, hash01(e * 11));
          dots.add(mul(c, R * (RS + 0.02 + 0.22 * (1 - Math.exp(-since * 3)) * (0.4 + hash01(e * 13)))), 0.09 + 0.08 * hash01(e * 17), e % 4 ? own : own2, 2.6 * Math.pow(1 - since / 1.1, 1.6));
        }
      });
      // Ignition: the front, a ring of sparks running from pole to pole; light runs along every seam.
      if (t > T.IGNITE_AT) {
        const yF = 1 - (2 * (t - T.IGNITE_AT)) / T.IGNITE_SPAN;
        if (yF > -1.1)
          for (const e of span(300)) {
            const a = hash01(e * 3) * TAU;
            const y = clamp(yF + 0.10 * Math.pow(hash01(e * 5), 2), -1, 1);
            const rr = Math.sqrt(1 - y * y);
            const lift = 0.02 + 0.13 * hash01(e * 7) ** 2;
            const c: V3 = [Math.cos(a) * rr, y, Math.sin(a) * rr];
            const p = mul(c, R * (RS + lift));
            ribbons.strip([mul(unit(add(c, [0, 0.07, 0])), R * (RS + lift * 0.5)), p], () => 0.09, (x) => mul(e % 4 ? pale : own2, 4 * x), 0, hash01(e));
          }
        const calm = 1 - 0.55 * far;
        for (const e of span(520)) {
          if (!q(hash01(e * 19))) continue;
          const ed = edges[Math.floor(hash01(e * 23) * edges.length)]!;
          const on = clamp((t - igniteAt(ed.y)) * 4);
          if (on <= 0) continue;
          const u = (hash01(e * 29) + t * (0.8 + 0.8 * hash01(e * 31))) % 1;
          // Towards the pole on its side.
          const up = (ed.b[1] - ed.a[1]) * ed.y > 0;
          const c = mix3(ed.a, ed.b, up ? u : 1 - u);
          dots.add(mul(c, R * (RS + 0.012)), 0.10 + 0.0004 * away, e % 5 ? pale : own2, 3 * on * calm * Math.sin(Math.PI * u));
        }
        // Along the meridians to both poles, gathering for the jets.
        const rush = smooth(T.IGNITE_AT + 0.7, T.JETS_AT, t) * (1 - 0.75 * smooth(T.JETS_AT + 1, T.JETS_AT + 3, t));
        if (rush > 0)
          for (const e of span(260)) {
            if (!q(hash01(e * 37))) continue;
            const u = (hash01(e * 41) + t * (0.7 + 0.6 * hash01(e * 43))) % 1;
            const pole = e % 2 ? 1 : -1;
            const a = hash01(e * 47) * TAU;
            const way = (x: number): V3 => {
              const la = clamp(x) * 86 * DEG;
              const an = a + 0.9 * x;
              return mul([Math.cos(la) * Math.cos(an), pole * Math.sin(la), Math.cos(la) * Math.sin(an)], R * (RS + 0.03 + 0.05 * Math.sin(Math.PI * clamp(x))));
            };
            ribbons.strip([way(u - 0.07), way(u - 0.035), way(u)], (x) => 0.04 + 0.15 * x, (x) => mul(mix3(e % 3 ? own : own2, white, 0.35), 4 * x * u * rush), 0, hash01(e));
          }
        const swell = smooth(T.IGNITE_AT + 0.6, T.JETS_AT, t) * (1 - jet);
        for (const p of [1, -1]) dots.add([0, p * RS * R * 1.02, 0], 5 * swell, pale, 2.6 * swell, 0.4);
      }
      // The jets.
      if (after > 0) {
        // Seen from far off they reach only a little out of the plane of the worlds.
        const L = jetLength(t) * R * (1 - 0.62 * far);
        const base = RS * R * 0.99;
        const strong = (0.55 + 0.45 * Math.exp(-after * 1.1) + 1.2 * flash) * (1 - 0.6 * far);
        for (const p of [1, -1]) {
          const at = (x: number): V3 => [0, p * (base + (L - base) * Math.pow(x, 1.6)), 0];
          if (L <= base) continue;
          const wide = Math.max(3.4 * (1 + 1.6 * flash), 0.012 * away);
          ribbons.strip(span(25).map((e) => at(e / 24)), (x) => wide * (1 + 1.6 * x) * (1 - smooth(0.05, 0.6, far)), (x) => mul(own, 1.1 * strong * Math.pow(1 - x, 1.3)), 2);
          // (Its white core cannot be dimmed, so from far off it thins away and a braided stream is left.)
          if (far > 0) ribbons.strip(span(25).map((e) => at(e / 24)), (x) => wide * (1 + 1.2 * x), (x) => mul(own, 2.4 * far * strong * Math.pow(1 - x, 1.3)), 1, 0.2, 14);
          ribbons.strip(span(25).map((e) => at(e / 24)), (x) => wide * 2.2 * (1 + 2.5 * x), (x) => mul(own, 0.6 * strong * Math.pow(1 - x, 1.5)), 0, 0.4, 9);
          for (const e of span(300)) {
            if (!q(hash01(e * 53))) continue;
            const u = (hash01(e * 59) + t * (0.5 + 0.5 * hash01(e * 61))) % 1;
            const y = base + Math.min(L - base, 330) * u;
            const r = wide * (0.5 + 1.1 * hash01(e * 67)) * (1 + 1.6 * u);
            const a = hash01(e * 71) * TAU + y * 0.045 - t * 6;
            const pt = (d: number): V3 => [Math.cos(a - d * 0.045) * r, p * (y - d), Math.sin(a - d * 0.045) * r];
            ribbons.strip([pt(5 + 9 * hash01(e * 73)), pt(2.5), pt(0)], (x) => (0.05 + 0.0006 * away) * (0.5 + x), (x) => mul(e % 4 ? pale : own2, 3.4 * x * strong * (1 - u)), 0, hash01(e));
          }
          dots.add([0, p * base, 0], 9 + 14 * flash, own, 1.1 * strong, 0.25);
          dots.add([0, p * base, 0], 2.4 + 4 * flash, white, 5 * strong);
        }
        // Two shock rings of grains: one in the plane of the worlds, one across it.
        if (t < T.RING_END) {
          const r = shockRadius(t) * R;
          const fade = Math.pow(1 - after / (T.RING_END - T.JETS_AT), 1.3);
          for (const e of span(620)) {
            if (!q(hash01(e * 79))) continue;
            const a = (e / 620) * TAU * 7.3;
            const tip = e % 3 === 0;
            const rr = r * (tip ? 0.72 : 1) * (0.93 + 0.09 * hash01(e * 83));
            const dir: V3 = tip ? unit([Math.cos(a), Math.sin(a) * 0.86, Math.sin(a) * 0.5]) : [Math.cos(a), 0.05 * (hash01(e * 89) - 0.5), Math.sin(a)];
            ribbons.strip([mul(dir, rr * 0.95), mul(dir, rr * 0.975), mul(dir, rr)], (x) => 0.08 + 0.0032 * rr * x, (x) => mul(e % 5 ? mix3(own, white, 0.35) : own2, 3.2 * x * x * fade), 0, hash01(e));
          }
        }
      }
      // The system: the orbits, a beam to each world, its orbit alight.
      if (system > 0)
        for (const i of span(worlds)) {
          const wd = worldAt(i, t);
          const arrive = relays[i]! + T.RELAY_FLY;
          const claimed = smooth(arrive, arrive + 0.6, t);
          const line = 0.0016 * away;
          const c = i % 2 ? own2 : own;
          const a0 = Math.atan2(wd.p[2], wd.p[0]);
          // The light runs round the orbit from the world both ways.
          const run = clamp((t - arrive) / 1.3);
          const ringP = (x: number): V3 => [Math.cos(a0 + x) * wd.orbit, 0, Math.sin(a0 + x) * wd.orbit];
          ribbons.strip(span(73).map((e) => ringP((e / 72) * TAU)), () => line * 0.8, () => mul([0.5, 0.6, 0.8], 0.22 * system), 0, hash01(i), 30);
          if (run > 0)
            for (const d of [1, -1]) ribbons.strip(span(37).map((e) => ringP(d * run * (e / 36) * Math.PI)), () => line * 1.5, (x) => mul(c, 0.42 + 2.4 * x * x * (1 - run)), 0, hash01(i * 3), 24);
          for (const e of span(claimed > 0 ? 90 : 0)) {
            const p = ringP(hash01(e * 7 + i) * TAU + t * (0.25 + 0.2 * hash01(e * 11)));
            dots.add(p, line * (0.7 + 0.9 * hash01(e * 13)), e % 3 ? c : white, 2.4 * claimed);
          }
          if (t < relays[i]!) continue;
          const u = clamp((t - relays[i]!) / T.RELAY_FLY);
          const from = mul(unit(wd.p), RS * R);
          const steady = u < 1 ? 1 : 0.35 + 0.65 * Math.exp(-(t - arrive) * 1.6);
          ribbons.strip(span(13).map((e) => mix3(from, wd.p, (e / 12) * u)), () => line * 5, () => mul(c, 1.9 * steady), 1, hash01(i * 5), 26);
          for (const e of span(26)) {
            const v = (hash01(e * 13 + i) + t * 1.1) % 1;
            if (v < u) dots.add(add(mix3(from, wd.p, v), mul([hash01(e * 17) - 0.5, hash01(e * 19) - 0.5, hash01(e * 23) - 0.5], line * 5)), line * 1.4, e % 2 ? pale : c, 2.6 * steady);
          }
          const hit = t >= arrive ? Math.exp(-(t - arrive) * 3) : 0;
          if (u < 1) dots.add(mix3(from, wd.p, u), line * 9, white, 3, 0.6);
          dots.add(wd.p, wd.size * (2.4 + 3 * hit), c, 0.55 * claimed + 2.4 * hit, 0.2);
          if (hit > 0.02)
            for (const e of span(60)) {
              const a = (e / 60) * TAU;
              const rr = wd.size * (1.3 + 5 * (1 - hit));
              const go = (x: number): V3 => add(wd.p, [Math.cos(a) * x, 0, Math.sin(a) * x]);
              ribbons.strip([go(rr * 0.8), go(rr)], () => line, (x) => mul(e % 3 ? c : white, 3.4 * x * hit), 0, hash01(e));
            }
        }
      if (lit > 0) dots.add([0, 0, 0], RS * R * (1.9 + 1.5 * far), own, 0.35 * far + 0.9 * flash, 0.05);
      // Dust past the camera, lit by the star.
      if (far < 1) {
        const box = 34;
        for (const e of span(220)) {
          if (!q(hash01(e * 199 + 4))) continue;
          const c = add(cam.pos, mul(cam.f, box * 0.5));
          const p = [0, 1, 2].map((x) => {
            const v = hash01(e * 191 + x * 7 + 1) * box + (x === 0 ? -0.5 * t : 0.12 * t);
            return v - Math.floor((v - c[x]!) / box + 0.5) * box;
          }) as V3;
          const edge = 1 - Math.max(...p.map((v, x) => Math.abs(v - c[x]!))) / (box / 2);
          dots.add(p, 0.014 + 0.02 * hash01(e * 193), gaps > 0.05 ? [1, 0.62, 0.32] : pale, clamp(edge * 4) * (0.2 + 0.6 * gaps + 0.35 * lit) * (1 - far));
        }
      }
      stage.energy();
      if (here) stage.flames(ship, shipLight, true);

      /* ---- The finish. ---- */
      const mid = project([0, 0, 0]);
      stage.finish(final, (X) => {
        const [ex, ey] = mid ? [mid[0], mid[1]] : [w / 2, h / 2];
        gl.uniform2f(X.u("eyeUV"), ex / w, 1 - ey / h);
        // While the shell closes, what is left of the star shines out through the gaps in beams.
        const beams = smooth(T.PANEL_AT, T.PANEL_AT + 2.5, t) * (t < T.DARK_AT ? 1 : 0);
        u3(X, "rayCol", t < T.DARK_AT ? [1, 0.62, 0.32] : mix3(own, white, 0.3));
        u3(X, "flashCol", mul(mix3(own, white, 0.4), 2.8));
        u1(X, "T", t);
        u1(X, "rays", mid ? (t < T.DARK_AT ? 0.45 + 2.1 * beams : 0.8 * lit * (1 - 0.7 * far) + 1.8 * flash) : 0);
        u1(X, "flash", after >= 0 ? 0.95 * Math.exp(-after * 7) : 0);
        u1(X, "shake", Math.min(1, sk));
        u1(X, "open", smooth(0, 1.2, t) * lerp(0.72, 1.12, smooth(T.PANEL_AT + 2, T.DARK_AT, t)) * (1 - 0.1 * lit));
        u1(X, "ripple", after > 0 ? 0.25 + after * 1.3 : 0);
        u1(X, "rippleK", after > 0 && after < 1.1 && mid ? 1 - after / 1.1 : 0);
        u1(X, "vig", 1.05);
        u1(X, "desat", 0);
      });
      stage.show(g, w, h);

      /* ---- The missions: a tag beside each keystone, then beside each world. ---- */
      const [c1, c2] = [rgbOf(theme.primary), rgbOf(theme.secondary)];
      g.save();
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.shadowColor = "rgba(0,4,12,0.9)";
      g.shadowBlur = 8;
      const tag = (p: V3, i: number, a: number, size: number, col: readonly number[], dy: number) => {
        const v = a > 0.01 ? project(p) : undefined;
        if (!v || !missions[i]) return;
        g.globalAlpha = clamp(a);
        g.font = `600 ${Math.max(10, Math.round(s * size))}px ${titleFont()}`;
        g.fillStyle = rgba(col.map((x) => Math.round(lerp(x, 255, 0.45))) as [number, number, number], 0.95);
        g.fillText(missions[i]!.tag || `M${i + 1}`, v[0], v[1] - dy);
      };
      const kA = 1 - smooth(T.THRUM[0], T.THRUM[0] + 0.5, t);
      keys.forEach((tl, i) => near(tl.c) && tag(mul(tl.c, RS * R * 1.09), i, smooth(0, 0.3, t - keyAt[i]!) * kA, 0.024, c2, s * 0.045));
      for (const i of span(worlds)) {
        const wd = worldAt(i, t);
        const v = project(wd.p);
        tag(wd.p, i, smooth(0, 0.5, t - relays[i]! - T.RELAY_FLY), 0.019, i % 2 ? c2 : c1, v ? (cam.focal * wd.size) / v[2] + s * 0.02 : 0);
      }
      g.restore();
    },
  };
}
