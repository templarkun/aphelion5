/**
 * Star Chart in high detail (designer 2026-12-24: "In the same way, start improving visuals for other
 * outros"; the sixth). The capital ship charges and jumps (leap.ts); the light she has become runs the Campaign's
 * road, and a star is lit where each mission was won; she drops out of the jump beside the finished
 * constellation. From the jump on the moments are the first film's (first.ts; CHART in ../timeline.ts), LEAD
 * seconds later: `t` in this file is the first film's time, so the ship's opening has times below 0.
 *
 * Drawn by the graphics card (outro/hd/kit.ts) in one real space: the constellation round 0, U to its unit
 * and with depth; the galaxy's plane is z = 0, its middle at G, its radius RG; the camera first flies with
 * the ship, then stands off, then goes back until the whole galaxy is in view.
 *
 * Every moving thing is worked out from the film time alone.
 */

import { titleFont } from "../../../fonts.js";
import type { CampaignStats, CompanyTheme } from "../../types.js";
import { frameOf, rgba, rgbOf, smooth } from "../../loss/kit.js";
import { bindTex, dropTarget, makeTarget, type Target } from "../../../briefing/styles/intro2/hd/gl.js";
import { place, turn, viewProj, type Cam } from "../../../briefing/styles/intro2/hd/scene.js";
import { QUAD_VS } from "../../../briefing/styles/intro2/hd/shaders.js";
import { add, clamp, cross, dot, lerp, mix3, mul, sub, TAU, unit, type V3 } from "../../../briefing/styles/intro2/math3.js";
import type { HdFilm } from "../../hd/choose.js";
import { camPath, createStage, light, type Body, type CamKey, type Rows, type ShipLight, type Stage } from "../../hd/kit.js";
import { FINAL_FS } from "../../hd/shaders.js";
import { CHART, chartOpen, coreFlareAt, hash01, linkTimes, pullBack, starPlaces, starTimes, waveRadius } from "../timeline.js";
import { LEAD, LEAP } from "./leap.js";
import { CHART_SKY_FS, CHART_SOFT_FS } from "./shaders.js";

const T = CHART;
const DEG = Math.PI / 180;
const span = (n: number) => Array.from({ length: n }, (_, k) => k);
/** The constellation's unit and the galaxy's radius, in the ship's units; the galaxy's middle. */
const U = 150;
const RG = 9000;
const TH = 62 * DEG;
const G: V3 = [Math.cos(TH) * T.CHART_RADIUS * RG, Math.sin(TH) * T.CHART_RADIUS * RG, 0];
const WIND = 4.8;
/** How far off the camera stands: over the constellation, and at the end. */
const D_NEAR = 400;
const D_FAR = 2.35 * RG;
/** She jumps, and is back (in the first film's time). */
const JUMP = LEAP.JUMP_AT - LEAD;
const BACK = LEAP.BACK_AT - LEAD;

const bodyOf = (Q: Rows, pos: V3, k: number): Body => ({ R: Q, pos, k, M: place(Q, pos, k) });
const apply = (b: Body, v: V3): V3 => add(b.pos, mul([0, 1, 2].map((i) => dot(b.R[i]!, v)) as V3, b.k));
const gauss = (k: number): number => Math.sqrt(-2 * Math.log(Math.max(1e-6, hash01(k)))) * Math.cos(TAU * hash01(k + 7919));

export function createStarChartHd({ theme, stats, soft }: { theme: CompanyTheme; stats: CampaignStats; soft: boolean }): HdFilm | undefined {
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
  const places = starPlaces(n);
  const lit = starTimes(n);
  const links = linkTimes(n);
  const mid = places.reduce((c, p) => ({ x: c.x + p.x / n, y: c.y + p.y / n }), { x: 0, y: 0 });
  /** The missions' stars, each at its own depth. */
  const stars = places.map((p, i): V3 => [(p.x - mid.x) * U, -(p.y - mid.y) * U * 0.86, (hash01(i * 23 + 5) - 0.5) * 0.42 * U]);
  const coreAt = coreFlareAt();
  const name = stats.campaignName.toUpperCase();

  /* The ship's road: in from the dark, close by each star as it lights, out, and round to a place below them all. */
  // (Not quite as far up and down as the stars themselves, or she would have to climb like a fighter.)
  const by = (i: number): V3 => [stars[i]![0], stars[i]![1] * 0.74 - 6, stars[i]![2] + 8];
  const [first, last] = [by(0), by(n - 1)];
  const outAt = lit[n - 1]! + T.COMET_OUT;
  const ROAD: CamKey[] = ([
    [T.COMET_AT - 0.4, add(first, [-190, 38, 60])],
    [T.COMET_AT, add(first, [-120, 22, 34])],
    ...lit.map((at, i) => [at, by(i)] as const),
    [outAt, add(last, [62, -10, 10])],
    [outAt + 1.2, add(last, [66, -64, 60])],
    [7.4, [58, -100, 96]],
    [10.4, [8, -92, 92]],
    [14, [-70, -90, 90]],
  ] as [number, V3][]).map(([t, pos]) => ({ t, pos, aim: [0, 0, 0], f: 1, roll: 0 }));
  /** Smoothed a little, or she would jerk at every star. */
  const smoothRoad = (t: number): V3 => {
    let p: V3 = [0, 0, 0];
    for (const [d, k] of [[-0.12, 0.2], [-0.05, 0.3], [0.05, 0.3], [0.12, 0.2]] as const) p = add(p, mul(camPath(ROAD, t + d).pos, k));
    return p;
  };
  // Worked out once: hundreds of grains of her wake ask for it in every picture.
  const [ROAD_FROM, ROAD_STEP] = [-1.5, 1 / 90];
  const road = span(Math.ceil((16 - ROAD_FROM) / ROAD_STEP)).map((i) => smoothRoad(ROAD_FROM + i * ROAD_STEP));
  const roadAt = (t: number): V3 => {
    const x = Math.min(road.length - 1.001, Math.max(0, (t - ROAD_FROM) / ROAD_STEP));
    const i = Math.floor(x);
    return mix3(road[i]!, road[i + 1]!, x - i);
  };
  /** Where she waits for the jump, her course, and its two sides. */
  const S0 = add(first, [-190, 38, 60]);
  const COURSE = unit(sub(roadAt(0.5), S0));
  const ABEAM = unit(cross(COURSE, [0, 1, 0]));
  const ABOVE = cross(ABEAM, COURSE);
  const waitAt = (t: number): V3 => add(S0, mul(COURSE, 1.7 * (Math.min(t, JUMP) - JUMP)));
  const rows = (x: V3, y0: V3): Rows => {
    const z = unit(cross(x, y0));
    const y = cross(z, x);
    return [0, 1, 2].map((i) => [x[i]!, y[i]!, z[i]!]) as Rows;
  };

  /* The galaxy's single stars: along the arms, and round the middle. */
  const STARS = 4600;
  const galaxy = span(STARS).map((k) => {
    const bulge = k % 9 === 0;
    const d = bulge ? Math.abs(gauss(k * 5 + 2)) * 0.10 : Math.pow(hash01(k * 11 + 4), 0.72);
    const a = bulge ? hash01(k * 7 + 3) * TAU : ((k % 3) * TAU) / 3 + d * WIND + gauss(k * 13 + 5) * (0.10 + (1 - d) * 0.2);
    const r = bulge ? d : 0.04 + d * 0.98 + gauss(k * 17 + 6) * 0.03;
    const p: V3 = [Math.cos(a) * r * RG, Math.sin(a) * r * RG, gauss(k * 3 + 1) * (bulge ? 0.045 : 0.012 + 0.012 * (1 - d)) * RG];
    const c = hash01(k * 23 + 8);
    const col: V3 = bulge || c < 0.2 ? [1, 0.72, 0.45] : c < 0.72 ? [0.55, 0.7, 1] : c < 0.82 ? [1, 0.45, 0.55] : [0.95, 0.97, 1];
    return { p: add(G, p), dc: Math.hypot(G[0] + p[0], G[1] + p[1]) / RG, b: 0.25 + Math.pow(hash01(k * 19 + 7), 3) * 2.4, col, own: hash01(k * 31 + 10) < 0.6 };
  });
  /** Stars the camera flies past on its way back. */
  const passed = span(620).map((k) => {
    const z = 60 + Math.pow(hash01(k * 41 + 1), 1.8) * 9000;
    const r = 30 + z * 0.62;
    return { p: [(hash01(k * 43 + 2) - 0.5) * r * 2, (hash01(k * 47 + 3) - 0.62) * r * 2, z] as V3, b: 0.4 + hash01(k * 53 + 4), c: k % 7 === 0 ? own : k % 11 === 0 ? own2 : ([0.8, 0.88, 1] as V3) };
  });
  const puffs = span(76).map((k) => {
    const along = hash01(k * 61 + 1) * (n + 1) - 1;
    const i = Math.max(0, Math.min(n - 1, Math.round(along)));
    const c = add(stars[i]!, [(hash01(k * 67) - 0.5) * 120, (hash01(k * 71) - 0.5) * 90, -18 - 80 * hash01(k * 73)]);
    return { p: c, r: 20 + 26 * hash01(k * 79), k };
  });

  const sky = stage.prog("sky", QUAD_VS, CHART_SKY_FS);
  const gas = stage.prog("gas", QUAD_VS, CHART_SOFT_FS);
  let small: Target | undefined;
  const final = stage.prog("final", QUAD_VS, FINAL_FS);

  return {
    warm: (wait) => stage.warm(wait),
    dispose: () => stage.dispose(),
    draw(g, w, h, film, free) {
      const t = film - LEAD;
      stage.warm(true);
      const { quality, full, pw, ph } = stage.frame(g, w, h, t);
      const kD = smooth(T.DEBRIEF_AT - 0.2, T.DEBRIEF_AT + 1.0, t);
      const frame = frameOf(w, h, free, kD);
      const s = frame.s;
      const q = (rank: number) => rank < 0.35 + quality * 0.65;
      const asc = t - T.NOVA_AT;
      const nova = asc >= 0 ? Math.exp(-asc * 4) : 0;
      const gather = smooth(T.GATHER_AT, T.NOVA_AT, t);
      const pb = pullBack(t);
      const wr = waveRadius(t);
      const coreK = t >= coreAt ? Math.exp(-(t - coreAt) * 1.5) : 0;

      /* ---- The camera: beside the ship, then over the constellation, then far back. ---- */
      const chase = (tt: number): { pos: V3; aim: V3 } => {
        let p: V3 = [0, 0, 0];
        const N = 7;
        for (const i of span(N)) p = add(p, mul(roadAt(tt - 0.24 + 0.08 * i), 1 / N));
        const at = mix3(p, roadAt(tt), 0.6);
        // It leans a little towards the star she is about to light.
        const next = lit.findIndex((x) => tt < x + 0.12);
        const lean = next >= 0 ? smooth(lit[next]! - 0.4, lit[next]! - 0.05, tt) * (1 - smooth(lit[next]!, lit[next]! + 0.12, tt)) : 0;
        const up = next >= 0 ? clamp((stars[next]![1] - at[1]) / 60, -0.5, 0.5) * 9 * lean : 0;
        const u = smooth(0.3, 4.6, tt);
        return { pos: add(p, [lerp(20, -17, u), lerp(3, 9, u), lerp(26, 45, smooth(0.4, 1.8, tt))]), aim: add(at, [lerp(-6, 9, u), 3.5 + up, -6]) };
      };
      const over = (tt: number): { pos: V3; aim: V3 } => {
        const u = pullBack(tt);
        const late = Math.max(0, tt - T.PULL_END);
        const d0 = D_NEAR * (1 + 0.32 * smooth(T.LINK_END, T.CHART_FULL + 0.3, tt)) * (1 - 0.16 * smooth(T.GATHER_AT, T.PULL_AT, tt));
        const dist = d0 * Math.pow(D_FAR / d0, u) * (1 + late * 0.006);
        // From square on the plane down to a low look across it.
        const az = (-20 + 34 * smooth(5, 10.4, tt)) * DEG * (1 - u);
        const el = lerp(8 * DEG * Math.sin(tt * 0.5), 0, u);
        const low = lerp(0, 90 - 31, smooth(0.10, 1, u)) * DEG;
        const swing = (16 * smooth(0.1, 1, u) + late * 1.6) * DEG;
        const dir0: V3 = unit([Math.sin(az), Math.sin(el), Math.cos(az)]);
        const far: V3 = [Math.sin(swing) * Math.sin(low), -Math.cos(swing) * Math.sin(low), Math.cos(low)];
        const dir = unit(mix3(dir0, far, smooth(0.02, 0.5, u)));
        const aim = mul(G, 0.74 * smooth(0.15, 1, u));
        return { pos: add(aim, mul(dir, dist)), aim };
      };
      // The opening: from ahead of her bow round to her quarter, close; there she jumps away from the camera.
      const beside = (tt: number): { pos: V3; aim: V3 } => {
        const u = smooth(-LEAD - 0.6, -0.75, tt);
        const o = waitAt(tt);
        const a = lerp(28, 146, u) * DEG;
        const d = lerp(13, 19.5, u) * (1 + 0.55 * smooth(1.1, 0.6, w / h));
        return { pos: add(o, add(mul(COURSE, Math.cos(a) * d), add(mul(ABEAM, Math.sin(a) * d), mul(ABOVE, lerp(1.0, 5.6, u))))), aim: add(o, add(mul(COURSE, lerp(1.5, 7, u)), mul(ABOVE, lerp(1.0, 0.6, u)))) };
      };
      const view = (tt: number): { pos: V3; aim: V3 } => {
        const k = smooth(4.35, 6.3, tt);
        if (k >= 1) return over(tt);
        const k0 = smooth(JUMP + 0.04, 0.72, tt);
        if (k0 <= 0) return beside(tt);
        const c = chase(tt);
        const o = k0 < 1 ? beside(tt) : c;
        const a = k0 < 1 ? { pos: mix3(o.pos, c.pos, k0), aim: mix3(o.aim, c.aim, k0) } : c;
        if (k <= 0) return a;
        const b = over(tt);
        return { pos: mix3(a.pos, b.pos, k), aim: mix3(a.aim, b.aim, k) };
      };
      const c0 = view(t);
      let sk = 0.55 * nova;
      if (t >= JUMP) sk += 0.12 * Math.exp(-(t - JUMP) * 5);
      lit.forEach((at) => (sk += t >= at ? 0.2 * Math.exp(-(t - at) * 6) : 0));
      const jig = (f: number, p: number) => Math.sin(t * f + p) + 0.6 * Math.sin(t * f * 1.61 + p * 2.3);
      const reach = Math.hypot(...sub(c0.pos, c0.aim));
      const pos = add(c0.pos, mul([jig(53, 1), jig(61, 2), jig(47, 5)], 0.006 * Math.min(400, reach) * sk));
      const f = unit(sub(c0.aim, pos));
      const r0 = unit(cross(f, [0, 1, 0]));
      const d0 = mul(cross(r0, f), -1);
      const ro = (lerp(-5, 0, smooth(0, 5, t)) + 0.8 * sk * jig(39, 3) + 7 * Math.sin(Math.PI * pb)) * DEG;
      const cam: Cam = {
        pos,
        f,
        r: add(mul(r0, Math.cos(ro)), mul(d0, Math.sin(ro))),
        d: add(mul(r0, -Math.sin(ro)), mul(d0, Math.cos(ro))),
        focal: s * 1.2 * (1 - 0.12 * Math.sin(Math.PI * pb)),
        cx: frame.cx,
        cy: frame.cy,
      };
      const VP = viewProj(cam, w, h, 90000);
      const project = (p: V3): [number, number, number] | undefined => {
        const v = sub(p, cam.pos);
        const z = dot(v, cam.f);
        return z < 0.5 ? undefined : [cam.cx + (cam.focal * dot(v, cam.r)) / z, cam.cy + (cam.focal * dot(v, cam.d)) / z, z];
      };
      const away = (p: V3) => Math.hypot(...sub(p, cam.pos));
      /** A size that keeps at least so many thousandths of the picture. */
      const least = (p: V3, size: number, k: number) => Math.max(size, away(p) * k);

      /* ---- The light on the ship. ---- */
      /** How far she still has to run to her place, `age` seconds after she is back (before that: the streak that becomes her). */
      const runIn = (age: number): number => (age < 0 ? 46 - 420 * age : 46 * Math.exp(-age * 4.2));
      /** Where she is after the jump: near the camera, low on one side, the chart before her; when the camera flies back she stays. */
      const restAt = (tt: number): Body => {
        const v = view(Math.min(tt, T.PULL_AT - 0.2));
        const f1 = unit(sub(v.aim, v.pos));
        const r1 = unit(cross(f1, [0, 1, 0]));
        const u1 = cross(r1, f1);
        const age = tt - BACK;
        const p = add(v.pos, add(mul(f1, 40 + 0.5 * Math.min(6, age)), add(mul(r1, lerp(-3.6, -10.5, smooth(0.6, 1.2, w / h))), mul(u1, -7.4 + 0.12 * Math.sin(tt * 0.8)))));
        const a = lerp(30, 58, smooth(0, 6.5, age)) * DEG;
        const x = unit(add(add(mul(f1, Math.cos(a)), mul(r1, Math.sin(a))), mul(u1, 0.10)));
        // She comes in bow first, from behind the camera's shoulder, and slows: never back along the way the light left.
        return bodyOf(rows(x, add(u1, mul(r1, 0.05 * Math.sin(tt * 0.6)))), add(p, mul(x, -runIn(age))), 1);
      };
      const waiting = t < JUMP;
      const back = t >= BACK;
      const here = waiting || (back && t < T.PULL_AT + 1.6);
      const ship = back ? restAt(t) : bodyOf(rows(COURSE, add(ABOVE, mul(ABEAM, 0.03 * Math.sin(t * 1.3)))), waitAt(t), 1);
      // Into the jump, and out of it, she is drawn out along her way.
      const long = waiting ? 1 + 5 * Math.pow(smooth(JUMP - 0.14, JUMP, t), 3) : back ? 1 + 4 * Math.pow(1 - smooth(0, 0.36, t - BACK), 2) : 1;
      if (long > 1.001) for (const i of [0, 1, 2]) ship.M[i]! *= long;
      const charge = smooth(LEAP.CHARGE_AT - LEAD, JUMP, t) * (waiting ? 1 : 0);
      const thrown = t >= JUMP ? Math.exp(-(t - JUMP) * 4) : 0;
      const landed = back ? Math.exp(-(t - BACK) * 2.6) : 0;
      /** The light she has become: along the road, then straight on past the last star and out of sight. */
      const cometAt = (tt: number): V3 => {
        if (tt <= outAt) return roadAt(tt);
        const on = tt - outAt;
        return add(roadAt(outAt), mul(sub(roadAt(outAt), roadAt(outAt - 0.05)), (on + 2.2 * on * on) / 0.05));
      };
      const gone = smooth(outAt + 0.05, outAt + 0.55, t);
      const near = lit
        .map((at, i) => ({ i, on: t >= at ? 1 + 5 * Math.exp(-(t - at) * 3) : 0, d: Math.hypot(...sub(stars[i]!, ship.pos)) }))
        .filter((x) => x.on > 0)
        .sort((a, b) => a.d - b.d);
      const shipLight: ShipLight = {
        key: unit([-0.35, 0.55, 0.75]),
        keyCol: add([0.95, 1.05, 1.35], mul(pale, 9 * nova)),
        kick: asc > -0.7 ? unit(mul(ship.pos, -1)) : near[0] ? unit(sub(stars[near[0].i]!, ship.pos)) : [0, 1, 0],
        kickCol: asc > -0.7 ? mul(pale, 1.2 * gather + 6 * nova + 1.6 * smooth(0, 0.6, asc)) : waiting ? mul(own, 1.1 * charge) : back ? add(mul(pale, 9 * landed), mul(own, 0.9)) : near[0] ? mul(near[0].i % 2 ? own2 : own, Math.min(6, (near[0].on * 260) / (60 + near[0].d ** 2))) : [0, 0, 0],
        glowCol: mul(own, 0.12 + 0.5 * nova + 0.5 * charge + landed),
        sky: [0.03, 0.035, 0.06],
        fillCol: [0.22, 0.26, 0.38],
        haze: mul(own, 0.02),
        lamps: waiting ? [{ p: add(ship.pos, mul(COURSE, 10.5)), r: 1.4, col: mul(pale, 30 * charge * charge) }] : near.slice(0, 3).map((x) => ({ p: stars[x.i]!, r: 1.6, col: mul(mix3(x.i % 2 ? own2 : own, white, 0.45), 26 * x.on) })),
        power: waiting ? 0.55 + 1.9 * charge : lerp(1.4, 0.4, smooth(BACK, BACK + 2.2, t)),
      };
      stage.shadows(ship, shipLight.key);
      const u1 = (p: typeof sky, nm: string, v: number) => gl.uniform1f(p.u(nm), v);
      const u3 = (p: typeof sky, nm: string, v: V3) => gl.uniform3f(p.u(nm), v[0], v[1], v[2]);
      const look = (p: typeof sky) => {
        gl.useProgram(p.p);
        bindTex(gl, p, "tV", 0, stage.block, gl.TEXTURE_3D);
        gl.uniformMatrix3fv(p.u("cam"), false, [...cam.r, ...cam.d, ...cam.f]);
        gl.uniform4f(p.u("lens"), w / cam.focal, -h / cam.focal, -cam.cx / cam.focal, (h - cam.cy) / cam.focal);
        u1(p, "T", t);
        u1(p, "close", 1 - smooth(0.02, 0.45, pb));
      };
      // The soft part first, small.
      const [sw, sh] = [Math.max(8, Math.round(pw / 2.6)), Math.max(8, Math.round(ph / 2.6))];
      if (!small || small.w !== sw || small.h !== sh) {
        if (small) dropTarget(gl, small);
        small = makeTarget(gl, sw, sh, "hdr");
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.fb);
      gl.viewport(0, 0, sw, sh);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      look(gas);
      u3(gas, "E", mul(sub(cam.pos, G), 1 / RG));
      u3(gas, "C0", mul(G, -1 / RG));
      u3(gas, "own", own);
      u3(gas, "own2", own2);
      u3(gas, "glowC", glowC);
      u1(gas, "gal", smooth(0.35, 0.85, pb));
      u1(gas, "wave", wr);
      u1(gas, "core", coreK);
      u1(gas, "flash", nova + 0.25 * gather);
      gl.uniform1i(gas.u("steps"), soft ? 14 : quality > 0.9 ? 40 : quality > 0.5 ? 28 : 20);
      stage.quad();
      stage.begin(pw, ph, cam, VP, cam.focal * full, t);
      look(sky);
      u1(sky, "px", 1 / (cam.focal * full));
      bindTex(gl, sky, "tS", 1, small.tex);
      stage.quad();
      stage.ship(here ? ship : bodyOf(turn(0, 0, 0), [0, 0, -80000], 1), shipLight);

      /* ---- Everything made of light. ---- */
      stage.glowOn();
      const { dots, ribbons, smoke } = stage;
      const closeA = 1 - smooth(0.05, 0.42, pb);
      // Gas along the road, lit by the stars that burn.
      if (closeA > 0) {
        const all = puffs.map((p) => ({ ...p, z: dot(sub(p.p, cam.pos), cam.f) })).filter((p) => p.z > 5 && q(hash01(p.k * 3))).sort((a, b) => b.z - a.z);
        for (const p of all) {
          let c: V3 = [0.004, 0.005, 0.010];
          lit.forEach((at, i) => {
            if (t < at) return;
            const d = Math.hypot(...sub(stars[i]!, p.p));
            c = add(c, mul(i % 2 ? own2 : own, ((0.05 + 0.5 * Math.exp(-(t - at) * 2.4)) * 900) / (900 + d * d)));
          });
          c = add(c, mul(pale, 0.25 * nova));
          smoke.add(p.p, p.r, c, 1, p.k + 0.20 * closeA * smooth(18, 60, p.z));
        }
      }
      // The drive charges: light is drawn in to her bow and along her sides.
      if (charge > 0) {
        const nose = add(ship.pos, mul(COURSE, 10.2));
        dots.add(nose, 1.2 + 5.5 * charge, own, 1.5 * charge * charge, 0.25);
        dots.add(nose, 0.4 + 1.1 * charge * charge, white, 9 * charge * charge);
        for (const e of span(260)) {
          if (!q(hash01(e * 3 + 1))) continue;
          const u = (hash01(e * 7) + t * (0.55 + 0.7 * hash01(e * 11))) % 1;
          const a = hash01(e * 13) * TAU + u * 2.6;
          const far = 3 + 15 * hash01(e * 17);
          const go = (x: number): V3 => {
            const v = clamp(x);
            const R0 = far * Math.pow(1 - v, 1.35) + 0.12;
            const an = a - (u - v) * 2.6;
            return add(nose, add(mul(COURSE, 7 * (hash01(e * 19) - 0.25) * (1 - v)), add(mul(ABEAM, Math.cos(an) * R0), mul(ABOVE, Math.sin(an) * R0))));
          };
          ribbons.strip([go(u - 0.07), go(u - 0.035), go(u)], (x) => 0.02 + 0.045 * x, (x) => mul(e % 4 ? own : e % 8 ? own2 : white, 3.4 * x * u * charge), 0, hash01(e));
        }
        for (const e of span(60)) {
          const u = (hash01(e * 23) + t * (0.8 + 0.6 * hash01(e * 29))) % 1;
          const a = hash01(e * 31) * TAU;
          const p = (x: number): V3 => add(ship.pos, add(mul(COURSE, lerp(-8.5, 9.5, x)), add(mul(ABEAM, Math.cos(a) * 2.1 * (1 - 0.7 * x * x)), mul(ABOVE, 0.7 + Math.sin(a) * 1.7 * (1 - 0.7 * x * x)))));
          ribbons.strip([p(u - 0.09), p(u - 0.045), p(u)], (x) => 0.02 + 0.03 * x, (x) => mul(pale, 2.6 * x * charge * charge * Math.sin(Math.PI * u)), 0, hash01(e));
        }
      }
      // The jump, and her coming out of it: a white flash, a ring thrown out, a torn streak along her way.
      for (const [at, P, dir, k] of [[t - JUMP, S0, COURSE, thrown], [t - BACK, back ? add(ship.pos, mul([0, 1, 2].map((i) => ship.R[i]![0]) as V3, runIn(t - BACK))) : ship.pos, [0, 1, 2].map((i) => ship.R[i]![0]) as V3, landed]] as const) {
        if (at < 0 || at > 1.6 || (k === landed && !back)) continue;
        dots.add(P, 15 * (0.4 + 0.6 * k), pale, 1.7 * k, 0.3);
        dots.add(P, 4.5 * k + 0.4, white, 10 * k);
        const s1 = unit(cross(dir, [0.1, 1, 0.05]));
        const up1 = cross(s1, dir);
        // A ring of grains that turns as it widens round her course; no rays.
        for (const e of span(560)) {
          if (!q(hash01(e * 37))) continue;
          const v = 17 * (0.86 + 0.20 * Math.pow(hash01(e * 43), 2));
          const go = (x: number): V3 => {
            const y = 1 - Math.exp(-Math.max(0, x) * 2.7);
            const R0 = v * y + 0.8;
            const a = hash01(e * 41) * TAU + 1.5 * y;
            return add(P, add(mul(dir, (hash01(e * 47) - 0.5) * 2.4 * y - 5 * y), add(mul(s1, Math.cos(a) * R0), mul(up1, Math.sin(a) * R0))));
          };
          for (const x of [0, 1, 2]) dots.add(go(at - 0.022 * x), (0.09 + 0.10 * hash01(e * 53)) * (1 - 0.2 * x), e % 4 ? own : white, (2.8 / (1 + x)) * smooth(0, 0.1, at) * Math.pow(1 - at / 1.6, 1.6));
        }
      }
      // She comes back as light along her own course, from behind the camera; the wake stays behind her drives.
      const age = t - BACK;
      if (age > -0.3 && age < 1.5) {
        const b = restAt(t);
        const bow = [0, 1, 2].map((i) => b.R[i]![0]) as V3;
        const head = age < 0 ? b.pos : add(b.pos, mul(bow, -7));
        const k = smooth(-0.3, -0.2, age) * Math.pow(1 - smooth(0.1, 1.5, age), 1.4);
        const L = lerp(90, 46, smooth(-0.1, 1.2, age));
        const line = span(25).map((e) => add(head, mul(bow, -L * (1 - e / 24))));
        ribbons.strip(line, (x) => 0.4 + 1.9 * x, (x) => mul(own, 1.1 * k * x * x), 0, 0.3, 14);
        ribbons.strip(line, (x) => 0.2 + 1.1 * x, (x) => mul(pale, 1.7 * k * x * x * x), 1, 0.6, 16);
        if (age < 0) {
          dots.add(head, 5, own, 1.6 * k, 0.2);
          dots.add(head, 1.3, white, 14 * k);
        }
      }
      // The light she has become: its head, and its tail.
      if (t >= JUMP && gone < 1) {
        const p = cometAt(t);
        const k = 1 - gone;
        dots.add(p, least(p, 6.5, 0.020), own, 1.5 * k, 0.2);
        dots.add(p, least(p, 2.2, 0.008), pale, 4.5 * k, 0.5);
        dots.add(p, least(p, 0.8, 0.0034), white, 18 * k);
      }
      if (t < outAt + 1.3 && t >= JUMP) {
        const k = 1 - smooth(outAt + 0.1, outAt + 1.2, t);
        const N = 40;
        // It begins softly where she jumped.
        const born0 = (x: number) => smooth(JUMP + 0.02, JUMP + 0.16, t - 0.95 * (1 - x));
        const pts = span(N + 1).map((e) => cometAt(Math.max(JUMP, t - 0.95 * (1 - e / N))));
        ribbons.strip(pts, (x) => 0.3 + 2.4 * x, (x) => mul(own, 0.85 * k * x * x * born0(x)), 0, 0.3, 14);
        ribbons.strip(pts, (x) => 0.2 + 1.5 * x, (x) => mul(pale, 1.5 * k * x * x * x * born0(x)), 1, 0.6, 16);
        for (const e of span(420)) {
          if (!q(hash01(e * 3))) continue;
          const cell = 1.3;
          const age = ((t * 1 + hash01(e * 7) * cell) % cell);
          const born = t - age;
          if (born < JUMP || born > outAt + 0.5) continue;
          const o = cometAt(born);
          const dir = unit([hash01(e * 11) - 0.5, hash01(e * 13) - 0.5, hash01(e * 17) - 0.5]);
          const p = add(o, mul(dir, (0.8 + 5.5 * hash01(e * 19)) * (1 - Math.exp(-age * 2)) + 0.6));
          dots.add(p, 0.10 + 0.16 * hash01(e * 23), e % 5 === 0 ? own2 : e % 3 ? own : white, 3 * k * Math.pow(1 - age / cell, 1.5));
        }
      }
      // The stars, one per mission won.
      const flare = asc >= 0 ? Math.exp(-asc * 2.2) : 0;
      if (closeA > 0)
        stars.forEach((P, i) => {
          const d = t - lit[i]!;
          const c = i % 2 ? own2 : own;
          if (d < -0.6) return;
          if (d < 0) {
            // Gas and light fall in as she nears.
            const k = 1 + d / 0.6;
            for (const e of span(90)) {
              if (!q(hash01(e * 5 + i))) continue;
              const x = clamp(k * 1.25 - 0.25 * hash01(e * 7));
              const way = (v: number): V3 => {
                const y = Math.max(0, v);
                const an = hash01(e * 11 + i) * TAU + 5 * y;
                const r = 26 * Math.pow(1 - Math.min(1, y), 1.4) * (0.5 + 0.5 * hash01(e * 13)) + 0.4;
                return add(P, [Math.cos(an) * r, (hash01(e * 17) - 0.5) * r * 0.9, Math.sin(an) * r]);
              };
              ribbons.strip([way(x - 0.07), way(x - 0.035), way(x)], (v) => 0.05 + 0.12 * v, (v) => mul(mix3(c, white, 0.35), 3 * v * k), 0, hash01(e));
            }
            dots.add(P, 3 + 7 * k, c, 0.8 * k, 0.3);
            return;
          }
          // During the gathering they give their light to the middle, then burn on, smaller.
          const give = asc < 0 ? 1 - gather * 0.45 : 0.45 + 0.55 * smooth(0, 1.2, asc);
          const burst = Math.exp(-d * 2.6);
          // Close by, its glow fills the picture anyway.
          const hush = lerp(0.3, 1, smooth(30, 230, away(P)));
          const a = closeA * give * (1 + 1.6 * flare) * hush;
          const tw = 0.92 + 0.08 * Math.sin(t * 5 + i * 2.1);
          dots.add(P, least(P, 13, 0.034) * (1 + 1.5 * burst), c, (0.75 + 1.5 * burst) * a * tw, 0.15);
          dots.add(P, least(P, 4.6, 0.013) * (1 + 1.2 * burst), mix3(c, white, 0.35), (2.2 + 4 * burst) * a, 0.5);
          dots.add(P, least(P, 1.7, 0.0052) * (1 + burst), white, 14 * a * tw);
          // Thin turning rays, and grains that boil off it.
          for (const e of span(9)) {
            const an = (e / 9) * TAU + t * 0.25 * (i % 2 ? 1 : -1) + hash01(e * 3 + i);
            const L = least(P, 13, 0.034) * (0.6 + 0.8 * hash01(e * 7 + i)) * (1 + 1.6 * burst) * (0.85 + 0.15 * Math.sin(t * 3 + e * 2));
            const dir = add(mul(cam.r, Math.cos(an)), mul(cam.d, Math.sin(an)));
            ribbons.strip([P, add(P, mul(dir, L * 0.5)), add(P, mul(dir, L))], (x) => L * 0.022 * (1 - x) + 0.01, (x) => mul(mix3(c, white, 0.5), 1.8 * a * (1 - x) ** 2), 0, hash01(e));
          }
          for (const e of span(26)) {
            if (!q(hash01(e * 9 + i))) continue;
            const x = (hash01(e * 11 + i) + t * 0.35) % 1;
            const dir = unit([hash01(e * 13 + i) - 0.5, hash01(e * 17 + i) - 0.5, hash01(e * 19 + i) - 0.5]);
            dots.add(add(P, mul(dir, 2 + 11 * x)), least(P, 0.11, 0.0009), e % 3 ? c : white, 2.2 * a * (1 - x) * Math.min(1, x * 6));
          }
          // The ignition: a white core, and a disc of light that spins outwards in arms, like a galaxy being born (no burst of sparks).
          if (d < 1.7) {
            dots.add(P, 34 * (0.5 + 0.5 * (1 - Math.exp(-d * 6))), c, 1.7 * hush * Math.exp(-d * 3.4) * closeA, 0.15);
            dots.add(P, 12 * Math.exp(-d * 5), white, 14 * hush * Math.exp(-d * 7) * closeA);
            const fade = Math.pow(1 - d / 1.7, 1.5) * closeA;
            const tilt = unit([hash01(i * 31) - 0.5, 1.2, hash01(i * 37) - 0.2]);
            const e1 = unit(cross(tilt, [0, 0, 1]));
            const e2 = cross(tilt, e1);
            for (const e of span(300)) {
              if (!q(hash01(e * 23 + i))) continue;
              const an = ((e % 3) * TAU) / 3 + 0.9 * (hash01(e * 29 + i) - 0.5);
              const v = 46 * (0.15 + 0.95 * hash01(e * 43 + i));
              const go = (x: number): V3 => {
                const y = 1 - Math.exp(-Math.max(0, x) * 2.6);
                const a = an + 4.6 * y - (2.4 * v) / 46;
                const r = v * y + 1.5;
                return add(P, add(add(mul(e1, Math.cos(a) * r), mul(e2, Math.sin(a) * r)), mul(tilt, 2.2 * (hash01(e * 31 + i) - 0.5))));
              };
              ribbons.strip([go(d - 0.09), go(d - 0.045), go(d)], (x) => 0.05 + 0.16 * x, (x) => mul(e % 5 ? mix3(c, white, 0.3) : white, 3.2 * x * x * fade), 0, hash01(e));
            }
          }
          // A companion per Threat column conquered, on its own small orbit.
          missions[i]!.threat.forEach((_, j) => {
            const on = smooth(0, 0.3, d - T.COMPANION_STEP * (j + 1));
            if (on <= 0) return;
            const r = 15 + 3.5 * j;
            const inc = 0.5 + 0.5 * hash01(j * 7 + i);
            const way = (x: number): V3 => {
              const an = (j / Math.max(1, missions[i]!.threat.length)) * TAU + i + x * (1.5 - 0.15 * j);
              return add(P, [Math.cos(an) * r, Math.sin(an) * r * Math.sin(inc), Math.sin(an) * r * Math.cos(inc)]);
            };
            const p = way(t);
            ribbons.strip(span(13).map((e) => way(t - 1.1 * (1 - e / 12))), (x) => least(P, 0.10, 0.0006) * (0.3 + x), (x) => mul(glowC, 1.8 * x * x * on * closeA), 0, hash01(j));
            dots.add(p, least(P, 1.5, 0.006), glowC, 1.2 * on * closeA, 0.4);
            dots.add(p, least(P, 0.4, 0.0016), white, 5 * on * closeA);
          });
          // The gathering: its light streams into the middle.
          if (gather > 0 && asc < 0.25) {
            const k = gather * (asc < 0 ? 1 : 1 - asc / 0.25);
            const side = unit(cross(P, [0, 0, 1]));
            const way = (x: number): V3 => add(mul(P, 1 - x), mul(side, Math.sin(Math.PI * x) * 16 * (i % 2 ? 1 : -1)));
            const N = 20;
            const head = clamp((t - T.GATHER_AT) / 0.45);
            ribbons.strip(span(N + 1).map((e) => way((e / N) * head)), (x) => 2.4 * (1 - 0.6 * x), (x) => mul(c, 1.7 * k), 1, hash01(i), 11);
            for (const e of span(70)) {
              const x = (hash01(e * 47 + i) + t * (0.9 + 0.7 * hash01(e * 53))) % 1;
              const y = x * x;
              if (y > head || !q(hash01(e * 59))) continue;
              dots.add(add(way(y), mul([hash01(e * 61) - 0.5, hash01(e * 67) - 0.5, hash01(e * 71) - 0.5], 7 * (1 - y))), 0.55 * (0.5 + hash01(e * 73)), e % 3 ? c : white, 3 * k);
            }
          }
        });
      // The links: a stream of light from star to star, bowed while it runs, then taut.
      if (closeA > 0)
        links.forEach((l, i) => {
          if (t < l) return;
          const u = smooth(l, l + T.LINK_FLY, t);
          const [A, B] = [stars[i]!, stars[i + 1]!];
          const side = unit(cross(sub(B, A), [0.2, 0.1, 1]));
          const bow = 15 * (1 - smooth(l + T.LINK_FLY, l + T.LINK_FLY + 0.7, t)) * (i % 2 ? 1 : -1);
          const way = (x: number): V3 => add(mix3(A, B, x), mul(side, Math.sin(Math.PI * x) * bow));
          const k = closeA * (1 + 1.5 * flare) * (1 - 0.4 * gather * (asc < 0 ? 1 : 0));
          const c = mix3(own, own2, i % 2 ? 0.35 : 0);
          ribbons.strip(span(21).map((e) => way((e / 20) * u)), () => least(A, 1.9, 0.0052), () => mul(c, (1.5 + 2.2 * (1 - u)) * k), 1, hash01(i * 3), 10);
          for (const e of span(54)) {
            if (!q(hash01(e * 79 + i))) continue;
            const x = (hash01(e * 83 + i) + t * (0.22 + 0.2 * hash01(e * 89))) % 1;
            if (x > u) continue;
            dots.add(add(way(x), mul([hash01(e * 97) - 0.5, hash01(e * 101) - 0.5, hash01(e * 103) - 0.5], 3.6)), 0.3 + 0.35 * hash01(e * 107), e % 4 ? c : white, 2.4 * k);
          }
          if (u < 1) {
            const p = way(u);
            dots.add(p, 9, c, 1.6, 0.3);
            dots.add(p, 2.4, white, 7);
          }
        });
      // The star chart: rings of light unfold round the constellation, each in its own plane, and turn.
      const ch = chartOpen(t) * (1 - smooth(T.GATHER_AT, T.NOVA_AT, t));
      const ringAt = (j: number, a: number, k: number): V3 => {
        const r = [1.04, 1.22, 1.42][j]! * U * (0.55 + 0.45 * k);
        const tilt = (1 - k) * (j - 1 ? 1.5 : -1.2) + [0.05, 0.16, -0.09][j]! * Math.sin(t * 0.4 + j);
        const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
        return [x, y * Math.cos(tilt), y * Math.sin(tilt)];
      };
      if (ch > 0) {
        const spin = [0.05, -0.08, 0.12];
        for (const j of span(3)) {
          const c = j === 1 ? own2 : own;
          const k = smooth(0.12 * j, 0.76 + 0.12 * j, ch);
          if (k <= 0) continue;
          const N = 120;
          ribbons.strip(span(N + 1).map((e) => ringAt(j, Math.PI / 2 - (e / N) * TAU * k, k)), () => 0.75, () => mul(c, 0.55 * ch), 0, hash01(j), 20);
          // Grains that run round it.
          for (const e of span(150)) {
            if (!q(hash01(e * 5 + j))) continue;
            const a = hash01(e * 7 + j * 3) * TAU + t * (0.12 + 0.2 * hash01(e * 11)) * (j % 2 ? -1 : 1);
            const p = ringAt(j, a, k);
            dots.add(p, 0.45 + 0.4 * hash01(e * 13), e % 4 ? c : white, 2.2 * ch * k);
          }
          // Its marks: every five degrees, long ones every thirty; on the outer ring four bright arcs.
          if (j < 2)
            for (const e of span(72)) {
              if (e / 72 > k) break;
              const a = spin[j]! * t + (e / 72) * TAU;
              const p = ringAt(j, a, k);
              ribbons.strip([p, mul(p, 1 + (e % 6 ? 0.022 : 0.055))], () => (e % 6 ? 0.28 : 0.5), () => mul(c, (e % 6 ? 1.3 : 2.4) * ch), 0, hash01(e));
            }
          else
            for (const e of span(4)) {
              const a = spin[2]! * t + (e * TAU) / 4;
              ribbons.strip(span(13).map((x) => mul(ringAt(2, a + (x / 12) * 0.42 * k, k), 1.02)), () => 1.5, () => mul(own, 1.8 * ch), 1, hash01(e), 9);
            }
        }
        // Lines of sight from the middle to each star of the road.
        stars.forEach((P, i) => {
          for (const e of span(14)) {
            const x = ((e + t * 1.2) % 14) / 14;
            dots.add(mul(P, x), 0.4, i % 2 ? own2 : own, 1.0 * ch * Math.sin(Math.PI * x));
          }
        });
      }
      // The new star in the middle of them.
      if (asc > -0.9) {
        const O: V3 = [0, 0, 0];
        if (asc < 0) {
          dots.add(O, 30 * gather, own, 1.5 * gather, 0.2);
          dots.add(O, 9 * gather * gather, pale, 4 * gather, 0.5);
          dots.add(O, 3 * gather, white, 16 * gather);
        } else {
          const boom = Math.exp(-asc * 1.5);
          const small = lerp(1, 0.45, pb);
          dots.add(O, least(O, 34 + 150 * boom, 0.075 * small), own, 0.75 + 1.6 * boom, 0.12);
          dots.add(O, least(O, 14 + 40 * boom, 0.026 * small), pale, 2.4 + 5 * boom, 0.5);
          dots.add(O, least(O, 5 + 14 * boom, 0.0085 * small), white, 18);
          if (asc < 4.5)
            for (const e of span(22)) {
              const an = (e / 22) * TAU + asc * 0.12 + hash01(e * 3) * 0.3;
              const L = least(O, 60, 0.11) * (0.5 + 1.3 * hash01(e * 7)) * (1 + 3.4 * boom);
              const dir = add(mul(cam.r, Math.cos(an)), mul(cam.d, Math.sin(an)));
              ribbons.strip([O, mul(dir, L * 0.4), mul(dir, L)], (x) => L * 0.030 * (1 - x) + 0.02, (x) => mul(mix3(e % 3 ? own : own2, white, 0.4), (0.5 + 2.6 * boom) * (1 - x) ** 2 * (1 - smooth(3, 4.5, asc))), 0, hash01(e));
            }
          // What it throws out: a shell, and three rings one after another, all of grains.
          if (asc < 3) {
            const fade = Math.pow(1 - asc / 3, 1.5);
            for (const e of span(900)) {
              if (!q(hash01(e * 17))) continue;
              const j = e % 4;
              const an = hash01(e * 19) * TAU;
              const late = j < 3 ? j * 0.13 : 0;
              const tilt = [0.2, 1.15, -0.95][j] ?? 0;
              const dir: V3 = j < 3 ? [Math.cos(an), Math.sin(an) * Math.cos(tilt), Math.sin(an) * Math.sin(tilt)] : unit([hash01(e * 23) - 0.5, hash01(e * 29) - 0.5, hash01(e * 31) - 0.5]);
              const v = (j < 3 ? 520 : 400) * (j < 3 ? 0.95 + 0.07 * hash01(e * 37) : 0.4 + 0.7 * hash01(e * 37));
              const go = (x: number) => mul(dir, v * (1 - Math.exp(-Math.max(0, x - late) * 1.15)));
              const p = go(asc);
              const size = Math.max(0.35, away(p) * 0.0009);
              ribbons.strip([go(asc - 0.10), go(asc - 0.05), p], (x) => size * (0.4 + x), (x) => mul(mix3([own, own2, glowC, own][j]!, white, 0.3), 3.2 * x * x * fade), 0, hash01(e));
            }
          }
        }
      }
      // The flight back: stars streak past.
      if (pb > 0.004 && pb < 0.995) {
        const gone = sub(cam.pos, view(t - 0.035).pos);
        const fast = Math.sin(Math.PI * Math.min(1, pb * 1.05));
        for (const st of passed) {
          if (!q(hash01(st.p[0]))) continue;
          const far = away(st.p);
          const L = Math.hypot(...gone);
          const back = mul(gone, Math.min(1, (far * 0.6) / Math.max(1e-6, L)));
          ribbons.strip([add(st.p, back), add(st.p, mul(back, 0.5)), st.p], (x) => far * 0.0010 * (0.4 + x), (x) => mul(st.c, 2.2 * st.b * fast * (0.15 + x * x)), 0, 0.5);
        }
      }
      // The galaxy's single stars, and the wave's crest over them.
      const gv = smooth(0.4, 0.9, pb);
      if (gv > 0) {
        const unitS = away(G) * 0.00075;
        galaxy.forEach((st, k) => {
          if (!q(hash01(k * 7))) return;
          const mine = st.own && wr > st.dc;
          const crest = wr > 0 && wr < T.WAVE_REACH ? Math.max(0, 1 - Math.abs(wr - st.dc) / 0.06) : 0;
          const c = mine ? mix3(k % 3 ? own : own2, white, 0.25) : st.col;
          const tw = 0.85 + 0.15 * Math.sin(t * 2.4 + k);
          dots.add(st.p, unitS * (0.8 + 0.55 * st.b) * (1 + 1.3 * crest), c, gv * tw * (0.7 + 0.9 * st.b) * (1 + 4 * crest), st.b > 1.4 ? 0.8 : 1);
        });
        if (coreK > 0.01) {
          dots.add(G, RG * 0.42 * (1.3 - 0.3 * coreK), own, 1.2 * coreK, 0.1);
          dots.add(G, RG * 0.09, white, 5 * coreK, 0.5);
        }
      }
      if (wr > 0 && wr < T.WAVE_REACH) {
        const fade = 1 - smooth(0.65, 1, wr / T.WAVE_REACH);
        for (const e of span(900)) {
          if (!q(hash01(e * 41))) continue;
          const a = hash01(e * 43) * TAU;
          const r = wr * RG * (1 - 0.05 * Math.pow(hash01(e * 47), 2));
          const p: V3 = [Math.cos(a) * r, Math.sin(a) * r, gauss(e * 53) * 0.012 * RG];
          if (Math.hypot(p[0] - G[0], p[1] - G[1]) > RG * 1.12) continue;
          const size = away(p) * 0.0009;
          ribbons.strip([mul(p, 0.955), mul(p, 0.98), p], (x) => size * (0.4 + 1.2 * x), (x) => mul(mix3(e % 4 ? own : own2, white, 0.4), 3.2 * x * x * fade), 0, hash01(e));
        }
      }
      // Dust past the camera while it flies with the ship.
      if (t < 7 && t > JUMP - 0.4) {
        const box = 50;
        for (const e of span(260)) {
          if (!q(hash01(e * 199 + 4))) continue;
          const c = add(cam.pos, mul(cam.f, box * 0.5));
          const p = [0, 1, 2].map((x) => {
            const v = hash01(e * 191 + x * 7 + 1) * box;
            return v - Math.floor((v - c[x]!) / box + 0.5) * box;
          }) as V3;
          const edge = 1 - Math.max(...p.map((v, x) => Math.abs(v - c[x]!))) / (box / 2);
          const gone = sub(cam.pos, view(t - 0.016).pos);
          ribbons.strip([add(p, mul(gone, 0.5)), p], () => 0.02 + 0.02 * hash01(e * 193), (x) => mul(e % 3 ? [0.7, 0.8, 1] : own, 1.2 * clamp(edge * 4) * (0.3 + x) * (1 - smooth(5.5, 7, t))), 0, 0.5);
        }
      }
      // The new star's place once far back: a turning mark of grains.
      const mk = smooth(0.7, 1, pb);
      if (mk > 0) {
        const r = away([0, 0, 0]) * 0.042;
        for (const e of span(150)) {
          const arc = e % 6;
          const a = t * 0.35 + (arc * TAU) / 6 + hash01(e * 3) * 0.52;
          dots.add(add(mul(cam.r, Math.cos(a) * r), mul(cam.d, Math.sin(a) * r)), r * 0.030, e % 3 ? own : white, 1.9 * mk);
        }
      }
      stage.energy();
      if (here) stage.flames(ship, shipLight, true);

      /* ---- The finish. ---- */
      const heart = project([0, 0, 0]);
      const lead = lit.reduce((b, at, i) => (t >= at - 0.02 && t < at + 0.7 ? i : b), -1);
      const eye = asc > -0.6 ? heart : lead >= 0 ? project(stars[lead]!) : undefined;
      stage.finish(final, (X) => {
        const [ex, ey] = eye ? [eye[0], eye[1]] : [w / 2, h / 2];
        const off = eye ? Math.max(Math.abs(ex / w - 0.5), Math.abs(ey / h - 0.5)) : 1;
        const seen = 1 - smooth(0.55, 0.95, off);
        const pop = lead >= 0 && asc < -0.6 ? Math.exp(-(t - lit[lead]!) * 5) : 0;
        gl.uniform2f(X.u("eyeUV"), ex / w, 1 - ey / h);
        u3(X, "rayCol", mix3(own, white, 0.4));
        u3(X, "flashCol", mul(mix3(own, white, 0.45), 2.8));
        u1(X, "T", t);
        u1(X, "rays", seen * (asc >= 0 ? 0.35 + 2 * Math.exp(-asc * 1.3) : asc > -0.6 ? 0.8 * gather : 0.7 * pop));
        u1(X, "flash", asc >= 0 ? 0.62 * Math.exp(-asc * 6) : 0.07 * pop * seen + 0.30 * Math.pow(thrown, 2) + 0.10 * landed * landed);
        u1(X, "shake", Math.min(1, sk + 0.5 * Math.sin(Math.PI * pb)));
        u1(X, "open", smooth(-LEAD, -LEAD + 0.8, t));
        u1(X, "ripple", asc > 0 ? 0.02 + asc * 1.3 : 0);
        u1(X, "rippleK", asc > 0 && asc < 1 ? seen * (1 - asc) : 0);
        u1(X, "vig", 1);
        u1(X, "desat", 0);
      });
      stage.show(g, w, h);

      /* ---- Words: each star's mission; the Campaign's name along the chart; its place in the galaxy. ---- */
      const [c1, c2] = [rgbOf(theme.primary), rgbOf(theme.secondary)];
      const tint = (c: readonly number[]) => rgba(c.map((x) => Math.round(lerp(x, 255, 0.45))) as [number, number, number], 0.96);
      g.save();
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.shadowColor = "rgba(0,4,14,0.9)";
      g.shadowBlur = 8;
      const tags = 1 - smooth(T.GATHER_AT - 0.3, T.GATHER_AT + 0.3, t);
      stars.forEach((P, i) => {
        const a = smooth(0.1, 0.5, t - lit[i]!) * tags;
        const v = a > 0.01 ? project(P) : undefined;
        if (!v || !missions[i]!.tag) return;
        const above = P[1] > 0 || t < 5;
        g.globalAlpha = a;
        g.fillStyle = tint(i % 2 ? c2 : c1);
        g.font = `600 ${Math.max(10, Math.round(s * 0.024))}px ${titleFont()}`;
        g.fillText(missions[i]!.tag, v[0], v[1] + (above ? -1 : 1) * Math.max(s * 0.05, (cam.focal * 21) / v[2]));
      });
      const shown = Math.floor(name.length * smooth(0.35, 1, ch));
      if (shown > 0) {
        // Letter by letter along the top of the outer ring.
        const size = Math.max(10, s * 0.030);
        g.font = `600 ${size}px ${titleFont()}`;
        g.fillStyle = tint(c2);
        g.globalAlpha = ch;
        const R = (1.32 * U * cam.focal) / reach;
        const ws = [...name].map((c) => g.measureText(c).width * 1.35);
        let a = Math.PI / 2 + ws.reduce((x, y) => x + y, 0) / R / 2;
        for (const i of span(shown)) {
          const m = a - ws[i]! / R / 2;
          a -= ws[i]! / R;
          const [p, p2] = [project(mul(ringAt(2, m, ch), 0.93)), project(mul(ringAt(2, m - 0.02, ch), 0.93))];
          if (!p || !p2) continue;
          g.save();
          g.translate(p[0], p[1]);
          g.rotate(Math.atan2(p2[1] - p[1], p2[0] - p[0]));
          g.fillText(name[i]!, 0, 0);
          g.restore();
        }
      }
      if (mk > 0 && heart) {
        const r = Math.max(16, s * 0.05);
        const [x, y] = [heart[0] + r * 1.25, heart[1] + r * 1.0];
        g.textAlign = "left";
        g.globalAlpha = 0.96 * mk;
        g.fillStyle = tint(c2);
        g.font = `600 ${Math.max(11, Math.round(s * 0.026))}px ${titleFont()}`;
        g.fillText(name, x, y);
        g.globalAlpha = 0.75 * mk;
        g.font = `500 ${Math.max(9, Math.round(s * 0.016))}px ${titleFont()}`;
        g.fillText(missions.map((m) => m.tag).filter(Boolean).join(" · "), x, y + Math.max(14, s * 0.032));
      }
      g.restore();
    },
  };
}
