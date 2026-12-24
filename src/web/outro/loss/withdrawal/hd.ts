/**
 * Withdrawal in high detail (designer 2026-12-24: "In the same way, start improving visuals for other
 * outros"; the third). The same story, length and moments as the film before it (first.ts, reworked by the
 * designer's words of 2026-12-01: "real, impactful, real dramatic attacks ... screen shake on each impact ...
 * real visible damage to the ship"; WITHDRAW and WITHDRAW_HITS in ../timeline.ts), so its captions and
 * sound fit. Every hit lands on the same spot of the hull (BLASTS in first.ts).
 *
 * Drawn by the graphics card (outro/hd/kit.ts) in one real space: the ship at 0 over the night side of the
 * lost world, whose lights go out as the enemy's veins of heat spread. The siege lances come up from the
 * ground under the camera; every blow throws light on the hull, tears a hole into its plates (the wounds
 * are part of the hull itself, WOUND_MORE), a fireball that turns to smoke, sparks and torn armour that
 * stay as wreckage when the burning ship has jumped.
 *
 * Every moving thing is worked out from the film time alone.
 */

import type { CompanyTheme } from "../../types.js";
import { frameOf, rgbOf, smooth } from "../kit.js";
import { bindTex } from "../../../briefing/styles/intro2/hd/gl.js";
import { MAT, Mesh } from "../../../briefing/styles/intro2/hd/hull.js";
import { place, turn, viewProj, type Cam } from "../../../briefing/styles/intro2/hd/scene.js";
import { QUAD_VS } from "../../../briefing/styles/intro2/hd/shaders.js";
import { add, clamp, cross, dot, lerp, mix3, mul, rng, sub, TAU, unit, type V3 } from "../../../briefing/styles/intro2/math3.js";
import type { HdFilm } from "../../hd/choose.js";
import { camPath, createStage, light, type Body, type CamKey, type Rows, type ShipLight, type Stage } from "../../hd/kit.js";
import { FINAL_FS } from "../../hd/shaders.js";
import { BREACH, craftEnd, craftLaunch, hash01, shakeAt, veinReach, WITHDRAW, WITHDRAW_HITS } from "../timeline.js";
import { BLASTS, poseAt, SPOTS } from "./first.js";
import { LOST_SKY_FS, WOUND_HEAD, WOUND_MORE, WOUNDS } from "./shaders.js";

const T = WITHDRAW;
const DEG = Math.PI / 180;
const span = (n: number) => Array.from({ length: n }, (_, k) => k);
/** The lost world, seen as a globe 73 degrees to its edge. */
const PC = mul(unit([0.03, -1, 0.02]), 1 / Math.sin(73 * DEG));

const key = (t: number, pos: V3, aim: V3, f: number, roll: number): CamKey => ({ t, pos, aim, f, roll });
const WAY: CamKey[] = [
  key(0, [-21, 8.5, 21], [3, -1.5, 0], 1.32, -4),
  key(1.3, [-14.5, 6.2, 20], [2.2, -0.9, 0], 1.38, -3),
  key(3.2, [-3.5, 4.4, 19.5], [0.2, -0.9, 0], 1.42, 1),
  key(4.95, [-12.5, 6.6, 17.5], [-1.6, -0.5, 0], 1.42, 3),
  key(6.15, [1.5, 3.6, 17.5], [-0.6, -0.6, 0], 1.4, -2),
  key(7.3, [8.5, 4.6, 20], [3, -0.6, 0], 1.34, -3),
  key(8.6, [4.5, 5.4, 19.5], [0.4, -0.9, 0], 1.3, -1),
  key(10, [2, 5.8, 20.5], [-0.8, -1.0, 0], 1.28, 0),
];
/** Where each lance stands on the ground: under the camera's side of the ship. */
const BATTERY: Record<number, V3> = { 0: [74, -150, 58], 4: [-66, -160, 70], 9: [-104, -140, 46], [BREACH]: [22, -170, 84] };

const bodyOf = (R: Rows, pos: V3, k: number): Body => ({ R, pos, k, M: place(R, pos, k) });
const turned = (b: Body, v: V3): V3 => [0, 1, 2].map((i) => dot(b.R[i]!, v)) as V3;
const apply = (b: Body, v: V3): V3 => add(b.pos, mul(turned(b, v), b.k));

/** A torn piece of armour, about 1 across: a bent plate with ribs, its broken edge still hot. */
function buildShard(seed: number): Float32Array {
  const M = new Mesh();
  const R = rng(4000 + seed * 77);
  const steel: V3 = [0.15, 0.15, 0.165];
  const dark: V3 = [0.03, 0.03, 0.034];
  const N = 7;
  const rim = span(N).map((i): V3 => {
    const a = (i / N) * TAU;
    const r = 0.32 + R() * 0.3;
    return [Math.cos(a) * r * 1.25, (R() - 0.5) * 0.16, Math.sin(a) * r];
  });
  const tri = (a: V3, b: V3, c: V3, up: number, col: V3, mat: number) => {
    let n = unit(cross(sub(b, a), sub(c, a)));
    if (n[1] * up < 0) n = mul(n, -1);
    for (const p of [a, b, c]) M.v(p, n, p[0] + 3, p[2] + 3, 0, 0, col, mat);
  };
  const th: V3 = [0, 0.05, 0];
  for (const i of span(N)) {
    const [a, b] = [rim[i]!, rim[(i + 1) % N]!];
    M.seed = R();
    tri(add(a, th), add(b, th), th, 1, steel, MAT.hull);
    tri(sub(a, th), sub(b, th), mul(th, -1), -1, dark, MAT.bare);
    const out = unit([a[0] + b[0], 0, a[2] + b[2]]);
    M.quad([sub(a, th), sub(b, th), add(b, th), add(a, th)], out, i % 3 ? dark : [1.5, 0.21, 0.025], i % 3 ? MAT.bare : MAT.light, 9);
  }
  for (const i of span(3)) M.stand([(R() - 0.5) * 0.4, -0.05, (R() - 0.5) * 0.3], unit([1, 0, i - 1]), unit([1 - i, 0, 1]), [0, -1, 0], 0.16, 0.02, 0.05, dark, MAT.bare);
  return new Float32Array(M.out);
}

export function createWithdrawalHd({ theme, soft }: { theme: CompanyTheme; soft: boolean }): HdFilm | undefined {
  const made = createStage(soft, { head: WOUND_HEAD, more: WOUND_MORE });
  if (!made) return undefined;
  const stage: Stage = made;
  const gl = stage.gl;
  const own = light(rgbOf(theme.primary));
  const own2 = light(rgbOf(theme.secondary));
  const white: V3 = [1, 0.95, 0.88];
  const pale = mix3(own, white, 0.55);
  const crim: V3 = [1, 0.035, 0.03];
  const ember: V3 = [1.5, 0.42, 0.09];
  const hotC: V3 = [1.7, 1.0, 0.45];
  const sky = stage.prog("sky", QUAD_VS, LOST_SKY_FS);
  const final = stage.prog("final", QUAD_VS, FINAL_FS);
  let shards: { vao: WebGLVertexArrayObject; count: number }[] | undefined;

  function warm(wait: boolean): boolean {
    if (!stage.warm(wait)) return false;
    shards ??= span(4).map((i) => {
      const d = buildShard(i);
      return { vao: stage.mesh(d), count: d.length / 15 };
    });
    return true;
  }

  /** The ship: as in the first film (drift, a lurch from every blow), then stretched away by the jump. */
  function shipAt(t: number): Body {
    const p = poseAt(Math.min(t, T.JUMP_AT));
    const u = clamp((t - T.JUMP_AT) / 0.5);
    return bodyOf(turn(p.roll * 1.2, p.pitch * 1.2, p.yaw), [p.pos[0] + 380 * u * u * u, p.pos[1], p.pos[2]], 1);
  }
  const GONE = T.JUMP_AT + 0.42;
  // Where each blow landed, in the world: its sparks and wreckage fly from there whatever the ship does next.
  const landed = BLASTS.map((b) => {
    const s = shipAt(b.at);
    return { p: apply(s, b.spot.p), n: turned(s, b.spot.n) };
  });
  // The torn armour of every blow.
  const chunks = BLASTS.flatMap((b, i) =>
    span(b.lance ? (b.size > 1.2 ? 30 : 12) : b.size > 0.5 ? 6 : 3).map((j) => {
      const h = (k: number) => hash01(b.seed * 7 + j * 131 + k * 17);
      return {
        i,
        at: b.at,
        d: unit(add(mul(b.spot.n, 0.9 + h(1)), [(h(2) - 0.5) * 1.8, (h(3) - 0.35) * 1.4, (h(4) - 0.4) * 1.4])),
        v: (0.9 + 5.5 * h(5) * h(5)) * Math.min(1.3, b.size + 0.3),
        size: (0.13 + 0.6 * Math.pow(h(6), 4)) * Math.min(1.6, b.size + 0.55),
        ax: unit([h(7) - 0.5, h(8) - 0.5, h(9) - 0.5]),
        w: 0.7 + 3.2 * h(10),
        kind: Math.floor(h(11) * 4),
        rank: h(12),
      };
    }),
  );
  const chunkAt = (c: (typeof chunks)[number], a: number): V3 => add(landed[c.i]!.p, mul(c.d, (c.v * (1 - Math.exp(-a * 1.1))) / 1.1 + a * 0.12));
  function spun(ax: V3, a: number): Rows {
    const [x, y, z] = ax;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const k = 1 - c;
    return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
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
      const kD = smooth(T.DEBRIEF_AT - 0.2, T.DEBRIEF_AT + 0.7, t);
      const frame = frameOf(w, h, free, kD);
      const s = frame.s;
      const q = (rank: number) => rank < 0.35 + quality * 0.65;
      const burn = veinReach(t);
      const jumped = t - T.JUMP_AT;

      /* ---- The camera: every blow kicks it. ---- */
      const c0 = camPath(WAY, t);
      const sk = shakeAt(t);
      const jig = (f: number, p: number) => 0.6 * Math.sin(t * f + p) + 0.4 * Math.sin(t * f * 1.87 + p * 2.3);
      const pos = add(c0.pos, [0.42 * sk * jig(61, 1), 0.46 * sk * jig(71, 2), 0.3 * sk * jig(53, 5)]);
      const f = unit(sub(add(c0.aim, [0.16 * sk * jig(67, 0), 0.2 * sk * jig(59, 4), 0]), pos));
      const r0 = unit(cross(f, [0, 1, 0]));
      const d0 = mul(cross(r0, f), -1);
      const ro = (c0.roll + 1.5 * sk * jig(49, 3)) * DEG;
      const tall = smooth(1, 0.62, w / h) * (1 - kD);
      const cam: Cam = {
        pos,
        f,
        r: add(mul(r0, Math.cos(ro)), mul(d0, Math.sin(ro))),
        d: add(mul(r0, -Math.sin(ro)), mul(d0, Math.cos(ro))),
        focal: s * c0.f * (1 - 0.1 * tall) * (1 + 0.03 * Math.min(1.2, sk)),
        cx: frame.cx,
        cy: frame.cy,
      };
      const k = (g.canvas.width || w) / w;
      const full = Math.min(k, Math.sqrt((soft ? 0.5e6 : 2.6e6) / (w * h)));
      const [pw, ph] = [Math.max(16, Math.round(w * full)), Math.max(16, Math.round(h * full))];
      const VP = viewProj(cam, w, h, 420);
      const project = (p: V3): [number, number] | undefined => {
        const v = sub(p, cam.pos);
        const z = dot(v, cam.f);
        return z < 0.2 ? undefined : [cam.cx + (cam.focal * dot(v, cam.r)) / z, cam.cy + (cam.focal * dot(v, cam.d)) / z];
      };

      /* ---- The ship and the light on her. ---- */
      const ship = shipAt(t);
      const shipOn = t < GONE;
      if (jumped > 0) for (const i of [0, 1, 2]) ship.M[i]! *= 1 + 26 * Math.pow(clamp(jumped / 0.4), 2);
      const charge = smooth(T.CHARGE_AT, T.JUMP_AT, t) * (jumped < 0 ? 1 : Math.exp(-jumped * 6));
      const flash = jumped > 0 ? Math.exp(-jumped * 5) : 0;
      // The lamps: the brightest blows just now, the lance biting, the jump gathering at the bow.
      const lamps: ShipLight["lamps"] = [];
      let flare = 0;
      BLASTS.forEach((b, i) => {
        const a = t - b.at;
        if (a < -0.05) return;
        const pop = a < 0 ? 0 : Math.exp(-a * (b.lance ? 3.2 : 6));
        flare += pop * b.size;
        const glowK = 0.35 * Math.exp(-a * 0.35) * b.size * (0.8 + 0.2 * Math.sin(t * 13 + i));
        lamps.push({ p: add(apply(ship, b.spot.p), mul(turned(ship, b.spot.n), 0.5 + 1.1 * b.size)), r: 0.35, col: mul(mix3([1.5, 0.42, 0.09], [1.7, 1.25, 0.8], pop), 90 * pop * b.size + 5 * glowK) });
      });
      if (charge > 0.02) lamps.push({ p: apply(ship, [9.2, 0.2, 0]), r: 0.5, col: mul(pale, 40 * charge * charge) });
      lamps.sort((a, b) => b.col[0] + b.col[2] - a.col[0] - a.col[2]);
      lamps.length = Math.min(4, lamps.length);
      const engineHit = WITHDRAW_HITS[9]!.at;
      const cough = t > engineHit && t < engineHit + 1.6 ? (hash01(Math.floor(t * 14)) < 0.45 ? 0.25 : 0.8) : 1;
      const shipLight: ShipLight = {
        key: unit([-0.5, 0.62, 0.6]),
        keyCol: [2.0, 2.1, 2.5],
        kick: unit([0.12, -0.86, 0.45]),
        kickCol: mul([1.5, 0.21, 0.06], 0.5 + 1.5 * burn + 0.8 * flare),
        glowCol: mul([1, 0.14, 0.04], 0.12 + 0.4 * burn),
        sky: [0.02, 0.022, 0.034],
        fillCol: [0.1, 0.13, 0.2],
        haze: [0.05, 0.012, 0.008],
        lamps,
        power: (t > engineHit ? 0.75 : 0.95) * cough + 1.5 * charge,
      };
      stage.shadows(ship, shipLight.key);
      stage.begin(pw, ph, cam, VP, cam.focal * full, t);
      const u1 = (p: typeof sky, name: string, v: number) => gl.uniform1f(p.u(name), v);
      const u3 = (p: typeof sky, name: string, v: V3) => gl.uniform3f(p.u(name), v[0], v[1], v[2]);
      gl.useProgram(sky.p);
      bindTex(gl, sky, "tV", 0, stage.block, gl.TEXTURE_3D);
      gl.uniformMatrix3fv(sky.u("cam"), false, [...cam.r, ...cam.d, ...cam.f]);
      gl.uniform4f(sky.u("lens"), w / cam.focal, -h / cam.focal, -cam.cx / cam.focal, (h - cam.cy) / cam.focal);
      u3(sky, "Pc", PC);
      u3(sky, "town1", [1.7, 0.86, 0.34]);
      u3(sky, "town2", mix3(own, white, 0.45));
      u1(sky, "px", 1 / (cam.focal * full));
      u1(sky, "T", t);
      u1(sky, "reach", -0.03 + 0.34 * burn);
      u1(sky, "burn", burn * (1 + 0.3 * smooth(T.JUMP_AT, 9.5, t)));
      u1(sky, "flashK", Math.min(1.5, flare) + 2 * flash);
      stage.quad();

      const wounds = span(WOUNDS).map((i) => BLASTS[i]);
      stage.onHull = (p) => {
        gl.uniform4fv(p.u("hurt"), wounds.flatMap((b) => (b ? [...b.spot.p, b.spot.r] : [0, 0, 0, 1])));
        gl.uniform1fv(p.u("hurtAge"), wounds.map((b) => (b ? t - b.at : -1)));
      };
      stage.ship(shipOn ? ship : bodyOf(turn(0, 0, 0), [-400, -300, 0], 1), shipLight);
      // Wreckage.
      for (const c of chunks) {
        const a = t - c.at;
        if (a < 0 || !q(c.rank)) continue;
        const m = shards![c.kind]!;
        stage.solid(m.vao, m.count, bodyOf(spun(c.ax, 1 + c.w * (1 - Math.exp(-a * 0.7)) * 3 + a * 0.35 * c.w), chunkAt(c, a), c.size));
      }
      // The evacuation craft: up from the burning world to the hangar in her flank.
      const craftWay = (c: number, x: number): V3 => {
        const from: V3 = [-46 + 9 * c + 14 * (hash01(c * 5) - 0.5), -62 - 16 * hash01(c * 9), 34 + 30 * hash01(c * 13)];
        const to = apply(shipAt(craftLaunch(c) + x * T.CRAFT_FLY), [-0.4 + (c % 6) * 0.45, -0.15, 1.9]);
        const mid = add(to, [-7 + 14 * hash01(c * 17), -9, 13]);
        const e = 0.25 * x + 0.75 * (1 - Math.pow(1 - x, 2));
        const v = 1 - e;
        return [0, 1, 2].map((i) => v * v * from[i]! + 2 * v * e * mid[i]! + e * e * to[i]!) as V3;
      };
      const crafts = span(T.CRAFTS).filter((c) => t > craftLaunch(c) && t < craftEnd(c));
      const craftB = crafts.map((c) => {
        const x = (t - craftLaunch(c)) / T.CRAFT_FLY;
        const p = craftWay(c, x);
        const fw = unit(sub(craftWay(c, Math.min(1, x + 0.02)), craftWay(c, Math.max(0, x - 0.02))));
        const z = unit(cross(fw, [0, 1, 0]));
        const y = cross(z, fw);
        return bodyOf([0, 1, 2].map((i) => [fw[i]!, y[i]!, z[i]!]) as Rows, p, 1.7 * (1 - 0.45 * smooth(0.8, 1, x)));
      });
      for (const b of craftB) stage.solid(stage.escort.vao, stage.escort.count, b);

      /* ---- Fire, smoke, light. ---- */
      stage.glowOn();
      const { dots, ribbons, smoke } = stage;
      const puffs: { p: V3; r: number; c: V3; k: number; d: number }[] = [];
      const puff = (p: V3, r: number, c: V3, thick: number, id: number) => {
        if (thick < 0.02) return;
        puffs.push({ p, r, c, k: (id % 997) + clamp(thick, 0, 0.97), d: dot(sub(p, cam.pos), cam.f) });
      };
      /** Fire's colour as it cools, 0 (white-hot) .. 1 (dark smoke, lit red from below). */
      const cool = (x: number, up = 0): V3 =>
        x < 0.1 ? mix3([9, 6, 3], [4.6, 1.35, 0.22], x / 0.1) : x < 0.26 ? mix3([4.6, 1.35, 0.22], [0.75, 0.1, 0.014], (x - 0.1) / 0.16) : x < 0.44 ? mix3([0.75, 0.1, 0.014], [0.05, 0.03, 0.03], (x - 0.26) / 0.18) : [0.045 + 0.05 * burn * (1 - up), 0.028, 0.028];

      BLASTS.forEach((b, i) => {
        const a = t - b.at;
        if (a < 0) return;
        const W = landed[i]!;
        const big = b.size;
        const h = (x: number) => hash01(b.seed * 3 + x);
        const here = shipOn ? apply(ship, b.spot.p) : W.p;
        const nrm = shipOn ? turned(ship, b.spot.n) : W.n;
        // The flash.
        const fl = Math.exp(-a * 13);
        if (fl > 0.01) {
          dots.add(add(here, mul(nrm, 0.5)), 7 * big * (0.6 + 0.4 * fl), [1.6, 0.9, 0.5], 1.8 * fl, 0.3);
          dots.add(add(here, mul(nrm, 0.4)), 2.1 * big * fl + 0.2, white, 14 * fl);
        }
        // The fireball: lobes bursting out, rolling back over the hull, turning to smoke that hangs there.
        const N = b.lance ? (big > 1.2 ? 54 : 32) : 14;
        const life = b.lance ? 3.2 : 2.0;
        if (a < life)
          for (const j of span(N)) {
            if (!q(h(j * 7))) continue;
            const d = unit(add(mul(W.n, 0.55 + 0.7 * h(j * 11)), [h(j * 13) - 0.5, h(j * 17) - 0.45, h(j * 19) - 0.5]));
            const out = (1.1 + 3.4 * h(j * 23)) * big * (1 - Math.exp(-a * (2.6 + 2 * h(j * 29))));
            const p = add(add(W.p, mul(d, out)), [-0.5 * a * a * 0.5 - 0.35 * a, 0.22 * a, 0]);
            const x = clamp(Math.pow(a / life, 0.62) * (0.62 + 0.75 * h(j * 31)));
            puff(p, (0.32 + 0.6 * h(j * 37)) * big * (0.55 + 1.9 * Math.sqrt(x)), cool(x), 0.92 * Math.min(1, a * 30) * Math.pow(1 - x, 0.9), b.seed + j * 13);
          }
        // Sparks, flung far.
        if (a < 1.9)
          for (const j of span(b.lance ? 120 : 46)) {
            if (!q(h(j * 41 + 5))) continue;
            const ls = 0.5 + 1.3 * h(j * 43);
            if (a > ls) continue;
            const d = unit(add(mul(W.n, 0.5 + 0.8 * h(j * 47)), [(h(j * 53) - 0.5) * 1.7, (h(j * 59) - 0.45) * 1.5, (h(j * 61) - 0.5) * 1.5]));
            const v = (5 + 17 * h(j * 67)) * Math.sqrt(big);
            const go = (x: number): V3 => {
              const y = Math.max(0, x);
              return add(add(W.p, mul(d, (v * (1 - Math.exp(-y * 2.2))) / 2.2)), [0, -0.9 * y * y, 0]);
            };
            const fade = Math.pow(1 - a / ls, 1.3);
            ribbons.strip([go(a - 0.05), go(a - 0.025), go(a)], (x) => 0.012 + 0.035 * x, (x) => mul(mix3(ember, hotC, fade), 6 * x * fade), 0, h(j));
          }
        // A ring of torn light racing out over the hull.
        if (a < 0.55) {
          const n = nrm;
          const e1 = unit(cross(n, Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
          const e2 = cross(n, e1);
          const rr = (0.4 + 5.2 * Math.pow(a / 0.55, 0.55)) * big;
          for (const j of span(b.lance ? 120 : 60)) {
            const an = h(j * 9 + 1) * TAU;
            const r1 = rr * (0.45 + 0.75 * Math.sqrt(h(j * 3)));
            const o = add(mul(e1, Math.cos(an)), mul(e2, Math.sin(an)));
            const at = add(here, mul(n, 0.25));
            ribbons.strip([add(at, mul(o, r1 * (0.55 + 0.35 * h(j * 5)))), add(at, mul(o, r1))], (x) => 0.02 + 0.05 * big * x, (x) => mul(j % 3 ? ember : hotC, 4.5 * x * Math.pow(1 - a / 0.55, 1.4)), 0, h(j));
          }
        }
        // Smoke that stays where the heavy blows were, lit red from the burning world.
        if (b.size > 0.5 && a > 0.5)
          for (const j of span(b.lance ? 12 : 5)) {
            const x = clamp((a - 0.5) / 8);
            const d = unit(add(mul(W.n, 0.7), [h(j * 137) - 0.8, h(j * 139) - 0.4, h(j * 149) - 0.5]));
            const p = add(add(W.p, mul(d, (0.8 + 2.6 * h(j * 151)) * big)), [-0.55 * a, 0.42 * a, -1.5 * Math.min(2.6, a)]);
            puff(p, (1.1 + 2.6 * Math.sqrt(x)) * (0.6 + 0.6 * h(j * 157)) * Math.min(1.3, big + 0.2), [0.05 + 0.09 * burn, 0.026, 0.024], (shipOn ? 0.3 : 0.42) * smooth(0.5, 1.4, a) * Math.pow(1 - x, 1.2), b.seed + j * 41 + 77);
          }
        if (!shipOn || a < 0.1) return;
        // The wound burns on: flames at its lips, a trail of smoke streaming aft, air venting from the great ones.
        const r = b.spot.r;
        const strong = Math.max(0.5, Math.exp(-a * 0.22));
        for (const j of span(b.lance ? 18 : 9)) {
          if (!q(h(j * 71))) continue;
          const ls = 1.5 + 1.1 * h(j * 73);
          const age = (a + h(j * 79) * ls) % ls;
          if (age > a) continue;
          const x = age / ls;
          const from = shipAt(t - age);
          const p0 = apply(from, add(b.spot.p, [(h(j * 83) - 0.5) * r, (h(j * 89) - 0.5) * r * 0.6, 0]));
          const p = add(add(p0, mul(turned(from, b.spot.n), 0.15 + 1.1 * (1 - Math.exp(-age * 2)))), [-3.4 * age - 0.8 * age * age, 0.75 * age, 0.2 * age]);
          puff(p, r * (0.35 + 2.3 * x) * (0.8 + 0.5 * h(j * 97)), cool(0.2 + 0.8 * Math.min(1, x * 2.4)), 0.62 * strong * Math.min(1, x * 9) * Math.pow(1 - x, 1.1), b.seed + j * 29 + 401);
        }
        for (const j of span(b.lance ? 26 : 12)) {
          if (!q(h(j * 101))) continue;
          const ls = 0.3 + 0.35 * h(j * 103);
          const x = ((a + h(j * 107) * ls) % ls) / ls;
          const p = apply(ship, add(add(b.spot.p, mul(b.spot.n, 0.05 + 0.75 * r * x)), [(h(j * 109) - 0.5) * r * 1.1 - 1.3 * r * x * x, (h(j * 113) - 0.5) * r * 0.9 + 0.3 * r * x, 0]));
          dots.add(p, r * (0.30 - 0.2 * x), mix3([1.7, 0.7, 0.2], [1.1, 0.09, 0.015], x), 0.42 * strong * (1 - x), 0.15);
        }
        if (b.lance && big > 0.9)
          for (const j of span(3)) {
            const o = apply(ship, add(b.spot.p, [(j - 1) * r * 0.5, 0, 0]));
            const d = unit(add(turned(ship, b.spot.n), [-0.5 + 0.35 * (j - 1), 0.25 + 0.2 * Math.sin(t * 3 + j), 0]));
            const wob = 1 + 0.1 * Math.sin(t * 37 + j * 2);
            ribbons.strip(span(7).map((e) => add(o, mul(d, (e / 6) * 3.4 * strong * wob))), (x) => 0.06 + 0.5 * x, (x) => mul([0.5, 0.62, 0.8], 0.26 * strong * Math.pow(1 - x, 1.5)), 0, h(j) + 0.1, 1.5);
          }
        // Now and then a fresh gout of sparks.
        for (const j of span(10)) {
          const per = 0.7 + 0.9 * h(j * 127);
          const n0 = Math.floor(a / per + h(j * 131));
          const age = ((a / per + h(j * 131)) % 1) * per;
          if (age > 0.5) continue;
          const o = apply(ship, b.spot.p);
          const d = unit(add(turned(ship, b.spot.n), [hash01(n0 * 7 + j + b.seed) - 0.7, hash01(n0 * 11 + j + b.seed) - 0.4, hash01(n0 * 13 + j) - 0.5]));
          const go = (x: number) => add(add(o, mul(d, 3.2 * r * Math.max(0, x) * 2)), [0, -1.4 * x * x, 0]);
          ribbons.strip([go(age - 0.05), go(age)], () => 0.018, (x) => mul(hotC, 4 * x * (1 - age / 0.5)), 0, h(j));
        }
      });
      // Smoke threads behind the larger pieces.
      for (const c of chunks) {
        const a = t - c.at;
        if (a < 0.05 || a > 3 || c.size < 0.28 || !q(c.rank)) continue;
        const hot = Math.exp(-a * 1.1);
        ribbons.strip(span(9).map((e) => chunkAt(c, Math.max(0, a - 0.5 * (1 - e / 8)))), (x) => c.size * (0.12 + 0.2 * x), (x) => mul(ember, 1.1 * hot * x * x), 0, c.rank);
        for (const j of span(4)) puff(chunkAt(c, Math.max(0, a - 0.14 * (j + 1))), c.size * (0.45 + 0.3 * j), cool(0.35 + 0.15 * j + 0.3 * (1 - hot)), 0.38 * hot * (1 - j / 5), Math.floor(c.rank * 900) + j);
      }

      // The attacks.
      WITHDRAW_HITS.forEach((hit, i) => {
        const a = t - hit.at;
        if (a > 1.2) return;
        const spot = SPOTS[i]!;
        const dst = shipOn ? apply(ship, spot.p) : landed[i]!.p;
        const hh = (x: number) => hash01(i * 977 + x);
        if (hit.kind === "lance") {
          const S = BATTERY[i]!;
          const big = i === BREACH ? 1.55 : 1;
          if (a < 0 && a > -T.LANCE_CHARGE) {
            // The battery takes aim: a hair of light finds the hull, motes race up it, the point it touches burns.
            const c = 1 + a / T.LANCE_CHARGE;
            const blink = 0.65 + 0.35 * Math.sin(t * 46);
            ribbons.strip(span(33).map((e) => mix3(dst, S, Math.pow(e / 32, 1.6))), (x) => 0.02 + 0.5 * x, () => mul(crim, 1.6 * c * blink), 3);
            dots.add(add(dst, mul(turned(ship, spot.n), 0.12)), 0.75 * (1.5 - 0.6 * c) * big, crim, 2.6 * c * blink, 0.5);
            dots.add(add(dst, mul(turned(ship, spot.n), 0.12)), 0.14, white, 9 * c * blink);
            for (const j of span(50)) {
              const x = Math.pow(1 - ((hh(j * 3) + t * 1.7) % 1), 2);
              const an = j * 2.4 + t * 7;
              const rr = (0.25 + 9 * x) * (1 - 0.7 * c);
              dots.add(add(mix3(dst, S, x), [Math.cos(an) * rr, 0, Math.sin(an) * rr]), 0.05 + 0.8 * x, j % 3 ? crim : ember, 2.4 * c);
            }
          }
          if (a >= -0.06 && a < 0.62) {
            const head = clamp((a + 0.06) / 0.06);
            const life = a < 0.4 ? 1 : 1 - (a - 0.4) / 0.22;
            const E = mix3(S, dst, head);
            const beat = 0.92 + 0.08 * Math.sin(t * 90);
            ribbons.strip(span(41).map((e) => mix3(E, S, Math.pow(e / 40, 1.9))), (x) => (0.85 + 7.5 * x) * big * life * beat, () => mul([1, 0.075, 0.035], 3.4 * life), 2);
            for (const j of span(170)) {
              if (!q(hh(j * 5))) continue;
              const x = Math.pow(1 - ((hh(j * 7) + t * 2.6) % 1), 1.9);
              if (1 - x > head) continue;
              const an = j * 2.4 - t * 15 + x * 22;
              const rr = (0.7 + 7 * x) * big * life * (0.6 + 0.6 * hh(j * 11));
              dots.add(add(mix3(dst, S, x), [Math.cos(an) * rr, Math.sin(an) * rr * 0.35, Math.sin(an) * rr]), 0.05 + 0.5 * x, j % 4 ? ember : hotC, 3 * life);
            }
            if (head >= 1) {
              // Where it bites: white heat, plates boiling off sideways.
              const n = turned(ship, spot.n);
              dots.add(add(dst, mul(n, 0.3)), 2.8 * big * beat, ember, 1.6 * life, 0.3);
              dots.add(add(dst, mul(n, 0.3)), 0.9 * big * beat, white, 12 * life);
              for (const j of span(60)) {
                const x = (hh(j * 13) + t * 3.6) % 1;
                const n0 = Math.floor(hh(j * 13) + t * 3.6);
                const d = unit(add(mul(n, 0.35), [hash01(j * 17 + n0) - 0.5, hash01(j * 19 + n0) - 0.5, hash01(j * 23 + n0) - 0.5]));
                ribbons.strip([add(dst, mul(d, 4.2 * big * Math.max(0, x - 0.1))), add(dst, mul(d, 4.2 * big * x))], () => 0.03, (y) => mul(hotC, 6 * y * (1 - x) * life), 0, hh(j));
              }
            }
          }
        } else if (a < 0 && a > -T.BOLT_FLY) {
          // A seeker: up from under the picture in a long arc over her, then it dives onto the hull.
          const side = i % 2 ? 1 : -1;
          const S: V3 = [side * (46 + 26 * hh(1)), -58, 30 + 20 * hh(2)];
          const C1: V3 = add(dst, [side * (22 + 12 * hh(3)), 15 + 8 * hh(4), 9 + 8 * hh(5)]);
          const C2: V3 = add(dst, [side * (5 - 4 * hh(6)), 9 + 5 * hh(7), 5 + 3 * hh(8)]);
          const way = (x: number): V3 => {
            const v = 1 - x;
            return [0, 1, 2].map((e) => v * v * v * S[e]! + 3 * v * v * x * C1[e]! + 3 * v * x * x * C2[e]! + x * x * x * dst[e]!) as V3;
          };
          const u = Math.pow(1 + a / T.BOLT_FLY, 1.25);
          const from = Math.max(0, u - 0.36);
          const cork = (x: number): V3 => add(way(x), [0.35 * Math.sin(x * 60 + i), 0.35 * Math.cos(x * 60 + i), 0]);
          ribbons.strip(span(27).map((e) => cork(lerp(from, u, e / 26))), (x) => 0.05 + 0.32 * x * x, (x) => mul(mix3(crim, ember, x), 5 * x * x), 0, hh(9), 3);
          for (const j of span(18)) {
            const x = u - 0.02 * j - 0.01;
            if (x > 0) puff(way(x), 0.16 + 0.05 * j, cool(0.12 + 0.05 * j), 0.5 * (1 - j / 18), i * 31 + j);
          }
          dots.add(way(u), 1.5, crim, 2.2, 0.4);
          dots.add(way(u), 0.32, white, 10);
        }
      });
      // Far off, the last batteries fire on others: thin lances up from the night side.
      for (const j of span(9)) {
        const at = 0.8 + j * 0.93 + 0.5 * hash01(j * 31);
        const a = t - at;
        if (a < 0 || a > 0.7) continue;
        const x = -230 + 460 * ((j * 0.618 + 0.1) % 1);
        const A: V3 = [x, -86, -250];
        const B: V3 = add(A, [40 * (hash01(j * 37) - 0.5), 170, 30]);
        ribbons.strip([A, mix3(A, B, 0.5), B], (y) => 1.5 - y, (y) => mul(crim, 5 * Math.pow(1 - a / 0.7, 1.5) * (1 - 0.8 * y)), 3);
        dots.add(A, 9, ember, 1.6 * Math.exp(-a * 5), 0.3);
      }

      // The craft's trails; the one that does not arrive.
      crafts.forEach((c) => {
        const x = (t - craftLaunch(c)) / T.CRAFT_FLY;
        const pts = span(17).map((e) => craftWay(c, Math.max(0, x - 0.3 * (1 - e / 16))));
        ribbons.strip(pts, (y) => Math.min(0.03 + 0.09 * y, 0.005 * Math.hypot(...sub(pts[Math.round(y * 16)]!, cam.pos))), (y) => mul(mix3(own, pale, y), 2.2 * y * y), 0, hash01(c), 3);
      });
      {
        const c = T.CRAFT_LOST;
        const te = craftEnd(c);
        const P = craftWay(c, (te - craftLaunch(c)) / T.CRAFT_FLY);
        const a = t - te;
        if (a < 0 && a > -0.4) {
          const S: V3 = add(P, [30, -46, 6]);
          const x = 1 + a / 0.4;
          ribbons.strip(span(9).map((e) => mix3(S, P, Math.max(0, x - 0.35 * (1 - e / 8)))), (y) => 0.05 + 0.2 * y, (y) => mul(mix3(crim, ember, y), 5 * y * y), 0, 0.4, 2);
          dots.add(mix3(S, P, x), 0.35, white, 8);
        } else if (a >= 0 && a < 2.4) {
          dots.add(P, 5 * Math.exp(-a * 6) + 0.1, hotC, 4 * Math.exp(-a * 7), 0.3);
          dots.add(P, 1.6 * Math.exp(-a * 8), white, 12 * Math.exp(-a * 9));
          for (const j of span(18)) {
            const d = unit([hash01(j * 3 + 7) - 0.5, hash01(j * 5 + 7) - 0.5, hash01(j * 7 + 7) - 0.5]);
            const y = clamp(a / (1.4 + hash01(j * 11)));
            puff(add(P, add(mul(d, 1.8 * (1 - Math.exp(-a * 3))), [0, -0.8 * a, 0])), 0.3 + 0.9 * Math.sqrt(y), cool(y), 0.85 * (1 - y), 700 + j);
          }
          for (const j of span(60)) {
            const d = unit([hash01(j * 13) - 0.5, hash01(j * 17) - 0.5, hash01(j * 19) - 0.5]);
            const v = 3 + 9 * hash01(j * 23);
            const go = (x: number) => add(P, add(mul(d, (v * (1 - Math.exp(-Math.max(0, x) * 2))) / 2), [0, -1.2 * x * x, 0]));
            if (a < 1.3) ribbons.strip([go(a - 0.06), go(a)], () => 0.035, (x) => mul(hotC, 5 * x * Math.pow(1 - a / 1.3, 1.4)), 0, hash01(j));
          }
        }
      }

      // The jump drive: light drawn in along the hull to the bow, arcs, then the leap.
      if (charge > 0 && jumped < 0) {
        const c = apply(ship, [9.3, 0.2, 0]);
        for (const e of span(260)) {
          if (!q(hash01(e * 5 + 901))) continue;
          const x = ((t - T.CHARGE_AT) * (0.7 + 0.9 * hash01(e * 7 + 903)) + hash01(e * 11 + 905)) % 1;
          const an = hash01(e * 13 + 907) * TAU;
          const way = (y: number): V3 => {
            const z = clamp(y);
            const rr = (0.7 + 2.7 * hash01(e * 17 + 909)) * Math.pow(1 - z, 0.8);
            return apply(ship, [lerp(-7 + 12 * hash01(e * 19 + 911), 9.3, z * z), 0.4 + Math.cos(an + 2 * z) * rr, Math.sin(an + 2 * z) * rr]);
          };
          ribbons.strip([way(x - 0.09), way(x - 0.045), way(x)], (y) => 0.012 + 0.032 * y, (y) => mul(e % 3 ? own : pale, 3.2 * y * charge * Math.sin(Math.PI * x)), 0, hash01(e));
        }
        dots.add(c, 0.6 + 2.4 * charge, own, 1.2 * charge, 0.35);
        dots.add(c, 0.15 + 0.45 * charge, white, 8 * charge);
        const tick = Math.floor(t / 0.05);
        for (const e of span(7)) {
          if (hash01(tick * 7 + e) > charge) continue;
          const x0 = 8.4 - 15 * hash01(tick * 3 + e * 5);
          const sd = hash01(tick * 13 + e) < 0.35 ? -1 : 1;
          const pts = span(9).map((x) => apply(ship, [x0 + x * 0.42 + (hash01(tick * 19 + e * 23 + x) - 0.5) * 0.4, 0.45 + 0.7 * hash01(tick * 11 + e) + (hash01(tick * 29 + e * 31 + x) - 0.5) * 0.5, sd * (1.25 + 0.35 * hash01(tick * 37 + e * 41 + x))]));
          ribbons.strip(pts, () => 0.05, () => mul(pale, 2.2 * charge), 3);
        }
      }
      if (jumped > 0 && jumped < 2.2) {
        const B: V3 = [poseAt(T.JUMP_AT).pos[0], 0.3, 0];
        const st = Math.exp(-jumped * 3.2);
        dots.add(add(B, [7, 0, 0]), 13 * (0.5 + 0.5 * st), pale, 2.6 * Math.exp(-jumped * 5), 0.3);
        dots.add(add(B, [9, 0, 0]), 3.5 * st, white, 11 * Math.exp(-jumped * 6));
        const way = st * (1 - smooth(0.45, 0.95, jumped));
        if (way > 0.01) ribbons.strip(span(17).map((x) => add(B, [-9 + (x / 16) * 330, 0, 0])), (x) => (1.5 + 3 * x) * way, () => mul(own, 2.2 * way), 2);
        for (const e of span(520)) {
          if (!q(hash01(e * 19))) continue;
          const an = hash01(e * 23) * TAU;
          const x0 = -9 + 20 * hash01(e * 27);
          const v = 14 * (0.3 + hash01(e * 29));
          const go = (x: number): V3 => {
            const r = 1.4 + v * (1 - Math.exp(-Math.max(0, x) * 2.4));
            return add(B, [x0 + 9 * (1 - Math.exp(-Math.max(0, x) * 4)) * hash01(e * 37), Math.cos(an) * r, Math.sin(an) * r]);
          };
          ribbons.strip([go(jumped - 0.07), go(jumped)], (x) => 0.015 + 0.045 * x, (x) => mul(e % 5 === 0 ? ember : e % 4 ? own : white, 3.6 * x * Math.pow(1 - jumped / 2.2, 1.7)), 0, hash01(e));
        }
      }
      // Ash and embers adrift past the camera.
      const box = 26;
      for (const e of span(420)) {
        if (!q(hash01(e * 199 + 4))) continue;
        const c = add(cam.pos, mul(cam.f, box * 0.5));
        const p = [0, 1, 2].map((x) => {
          const v = hash01(e * 191 + x * 7 + 1) * box + (x === 1 ? 0.5 * t : x === 0 ? -0.9 * t : 0);
          return v - Math.floor((v - c[x]!) / box + 0.5) * box;
        }) as V3;
        const edge = 1 - Math.max(...p.map((v, x) => Math.abs(v - c[x]!))) / (box / 2);
        dots.add(p, 0.012 + 0.022 * hash01(e * 193), e % 3 ? ember : [0.4, 0.45, 0.6], clamp(edge * 4) * (0.25 + 1.2 * burn * (0.6 + 0.4 * Math.sin(t * 6 + e))));
      }
      puffs.sort((a, b) => b.d - a.d);
      for (const p of puffs) smoke.add(p.p, p.r, p.c, 1, p.k);
      stage.energy();
      if (shipOn) stage.flames(ship, shipLight, true);
      for (const b of craftB) stage.flames(b, shipLight, false);

      /* ---- The finish. ---- */
      const jp = project(add(poseAt(T.JUMP_AT).pos as V3, [9, 0, 0]));
      stage.finish(final, (X) => {
        const [ex, ey] = jp ?? [w / 2, h / 2];
        gl.uniform2f(X.u("eyeUV"), ex / w, 1 - ey / h);
        u3(X, "rayCol", mix3(own, white, 0.4));
        u3(X, "flashCol", jumped > 0 ? mul(mix3(own, white, 0.55), 2.4) : [1.6, 0.55, 0.22]);
        u1(X, "T", t);
        u1(X, "rays", jp ? 1.3 * charge * charge + 1.5 * flash : 0);
        u1(X, "flash", jumped > 0 ? 0.6 * Math.exp(-jumped * 8) : 0.045 * Math.min(2.2, flare) + 0.25 * Math.exp(-Math.pow((t - WITHDRAW_HITS[BREACH]!.at - 0.02) / 0.05, 2)));
        u1(X, "shake", Math.min(1, sk));
        u1(X, "open", smooth(0, 0.7, t) * (1 - 0.25 * smooth(T.JUMP_AT + 0.4, 9, t)));
        u1(X, "ripple", jumped > 0 ? 0.03 + jumped * 1.25 : 0);
        u1(X, "rippleK", jumped > 0 && jumped < 0.9 && jp ? 1 - jumped / 0.9 : 0);
        u1(X, "vig", 1.15);
        u1(X, "desat", 0.12 * smooth(T.JUMP_AT + 0.4, 9, t));
      });
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = "high";
      g.drawImage(stage.canvas, 0, 0, w, h);
    },
  };
}
