/**
 * Signal Lost in high detail (designer 2026-12-24: "In the same way, start improving visuals for other outros";
 * the ninth and last; a loss outro, so it stays as short as it was). The story and every moment are the first
 * film's (first.ts, SIGNAL in timeline.ts), so the sound fits. The display is now a thing in a place: a land of
 * light over the tactical table on the Flagship's dark bridge, the world being lost outside her window. It lights
 * the room: cold in the Company's colour, then crimson as the sectors fall; the consoles go out one by one. When
 * it has collapsed only the window and a turning alarm lamp are left.
 *
 * Drawn by the graphics card (outro/hd/kit.ts). Every moving thing is worked out from the film time alone.
 */

import { EMBER, frameOf, HOSTILE, rgba, rgbOf, smooth } from "../kit.js";
import { glitchAt, hash01, heldAt, SIGNAL, uplinkAt } from "../timeline.js";
import type { CompanyTheme } from "../../types.js";
import { bindTex, type Prog } from "../../../briefing/styles/intro2/hd/gl.js";
import { viewProj, type Cam } from "../../../briefing/styles/intro2/hd/scene.js";
import { QUAD_VS } from "../../../briefing/styles/intro2/hd/shaders.js";
import { add, clamp, cross, dot, lerp, mix3, mul, sub, TAU, unit, type V3 } from "../../../briefing/styles/intro2/math3.js";
import type { HdFilm } from "../../hd/choose.js";
import { camPath, createStage, light, type CamKey, type Stage } from "../../hd/kit.js";
import { FINAL_FS } from "../../hd/shaders.js";
import { buildBridge, buildCells, CENTRES, FALLS, reliefAt, TABLE } from "./room.js";
import { BRIDGE_FS, BRIDGE_VS, CELL_FS, CELL_VS, OUTSIDE_FS } from "./shaders.js";

const DEG = Math.PI / 180;
const T = SIGNAL;
const span = (n: number) => Array.from({ length: n }, (_, k) => k);
const RED: V3 = [1.0, 0.10, 0.05];
const HOT: V3 = [1.0, 0.40, 0.14];
const WHITE: V3 = [1, 0.95, 0.9];
/** Where the lost world hangs outside. */
const WORLD = unit([0.22, -0.86, -1]);
const ROWS = 24;

const key = (t: number, pos: V3, aim: V3, f: number, roll: number): CamKey => ({ t, pos, aim, f, roll });
const WAY: CamKey[] = [
  key(0, [-4.5, 10.5, 20.5], [0.3, 0.6, -3.5], 1.04, -1),
  key(2.8, [-2.4, 9.4, 17.6], [0.2, 0.4, -2.6], 1.04, 0),
  key(5.6, [1.6, 7.6, 13.6], [0, 0.4, -1.4], 1.02, 1.2),
  key(6.5, [2.0, 6.9, 12.4], [0, 0.6, -1.0], 1.0, 0.8),
  key(7.7, [2.1, 6.8, 13.6], [0, 1.0, -2.6], 1.0, 0),
  key(10.4, [2.4, 5.9, 18.5], [0, 2.2, -10], 1.0, 0),
  key(40, [3.4, 5.6, 23.0], [0, 2.4, -12], 1.0, 0),
];

/** The swarm: each flies in from beyond the display's edge to the sector it takes, dives on it as it falls, circles there. */
const SWARM = span(620).map((k) => {
  const target = Math.floor(hash01(k * 11 + 1) * CENTRES.length);
  const c = CENTRES[target]!;
  const arrive = FALLS[target]! - 0.02 - hash01(k * 5 + 2) * 0.35;
  return {
    c,
    arrive,
    start: arrive - 1.1 - hash01(k * 3 + 7) * 1.3,
    ang: Math.atan2(c[1], c[0]) + (hash01(k * 13 + 5) - 0.5) * 1.5,
    far: 10.5 + hash01(k * 17 + 9) * 3,
    bend: (hash01(k * 19 + 4) - 0.5) * 5,
    high: 1.6 + 2.8 * hash01(k * 23 + 1),
    orbit: 0.25 + hash01(k * 29 + 8) * 0.6,
    spin: (hash01(k * 31 + 6) < 0.5 ? -1 : 1) * (1.4 + hash01(k) * 2),
    phase: hash01(k * 37 + 2) * TAU,
    rank: hash01(k * 41 + 1),
  };
});

export function createSignalHd({ theme, soft }: { theme: CompanyTheme; soft: boolean }): HdFilm | undefined {
  const made = createStage(soft);
  if (!made) return undefined;
  const stage: Stage = made;
  const gl = stage.gl;
  const ownRgb = rgbOf(theme.primary);
  const own = light(ownRgb);
  const own2 = light(rgbOf(theme.secondary));
  const outside = stage.prog("outside", QUAD_VS, OUTSIDE_FS);
  const bridgeP = stage.prog("bridge", BRIDGE_VS, BRIDGE_FS, ["pos", "nor", "st", "zz", "col", "kk"]);
  const cellP = stage.prog("cell", CELL_VS, CELL_FS, ["pos", "nor", "st", "zz", "col", "kk"]);
  const final = stage.prog("final", QUAD_VS, FINAL_FS);
  let bridge: { vao: WebGLVertexArrayObject; count: number } | undefined;
  let cells!: { vao: WebGLVertexArrayObject; count: number };

  function warm(wait: boolean): boolean {
    if (!stage.warm(wait)) return false;
    if (!bridge) {
      const c = buildCells();
      cells = { vao: stage.mesh(c), count: c.length / 15 };
      const b = buildBridge();
      bridge = { vao: stage.mesh(b), count: b.length / 15 };
    }
    return true;
  }

  return {
    warm,
    dispose: () => stage.dispose(),
    draw(g, w, h, t, free) {
      warm(true);
      const { quality, full, pw, ph } = stage.frame(g, w, h, t);
      const kD = smooth(T.DEBRIEF_AT - 0.2, T.DEBRIEF_AT + 0.7, t);
      const frame = frameOf(w, h, free, kD);
      const s = frame.s;
      const q = (rank: number) => rank < 0.35 + quality * 0.65;

      /* ---- Where the story stands. ---- */
      const tear = glitchAt(t);
      const off = t >= T.COLLAPSE_END;
      const lost = 1 - heldAt(t) / FALLS.length;
      const c1 = smooth(T.COLLAPSE_AT, T.COLLAPSE_AT + 0.45, t);
      const c2 = smooth(T.COLLAPSE_AT + 0.45, T.COLLAPSE_END, t);
      const sq: V3 = [1 - 0.998 * c2, 1 - 0.995 * c1, 1 - 0.997 * c1];
      const beat = Math.floor(t * 14);
      const rows = new Float32Array(ROWS);
      if (t < T.COLLAPSE_AT + 0.2) for (const i of span(ROWS)) if (hash01(beat * 131 + i * 7) < tear * 0.5) rows[i] = (hash01(beat * 17 + i * 3) - 0.5) * 3.4 * tear;
      /** What the failing display does to a place in it (WARP in shaders.ts). */
      const warp = (p: V3): V3 => {
        const r = rows[clamp(Math.floor((p[2] + 8.4) / 0.7), 0, ROWS - 1)]!;
        return [(p[0] + r) * sq[0], 1.1 + (p[1] - 1.1) * sq[1], p[2] * sq[2]];
      };
      const black = tear > 0 && t < T.COLLAPSE_AT && hash01(beat * 7 + 1) < tear * 0.14 ? 0.12 : 1;
      const power = off ? 0 : black * (1 - 0.4 * c2);
      const beaconOn = t < T.LAST_AT;
      const strain = smooth(T.GLITCH_AT, T.LAST_AT, t);
      const stutter = strain > 0.4 && hash01(Math.floor(t * 18) + 5) < strain * 0.35 ? 0.3 : 1;
      const boom = beaconOn ? 0 : Math.exp(-(t - T.LAST_AT) * 4.5);
      const spark = off ? Math.exp(-(t - T.COLLAPSE_END) * 5) : 0;
      // The light the display throws into the room.
      const fresh = FALLS.reduce((m, f) => m + (t > f ? Math.exp(-(t - f) * 6) : 0), 0);
      let holo = mul(mix3(mul(own, 1.0), mul(RED, 0.95), smooth(0.05, 0.85, lost)), (0.9 * smooth(0, 0.9, t) + 0.10 * Math.min(4, fresh)) * power * (1 - 0.35 * c1));
      if (beaconOn) holo = add(holo, mul(own, 0.35 * stutter * power * smooth(0.3, 1.2, t)));
      holo = add(holo, mul(WHITE, 1.9 * boom + 1.5 * c1 * (1 - c2) + 2.2 * spark));
      const alarmOn = smooth(T.GLITCH_AT, T.GLITCH_AT + 0.8, t);
      const alarm = mul(RED, 1.15 * alarmOn * (off ? 0.9 : 0.8));
      const veins = smooth(-1.5, 8, t);
      const world = add(mul(own, 0.10 * (1 - veins)), mul([1, 0.20, 0.09], 0.10 + 0.62 * veins));

      /* ---- The camera; blows on the hull are felt as the sectors go. ---- */
      const c0 = camPath(WAY, t);
      const sk = 0.14 * Math.min(1, fresh * 0.25) + 1.0 * boom + 0.35 * tear * (off ? 0 : 0.4) + 0.5 * c1 * (1 - c2);
      const jig = (f: number, p: number) => Math.sin(t * f + p) + 0.6 * Math.sin(t * f * 1.61 + p * 2.3);
      const pos = add(c0.pos, add(mul([jig(41, 1), jig(47, 2), jig(37, 5)], 0.045 * sk), [0.05 * Math.sin(t * 0.7), 0.05 * Math.sin(t * 0.9), 0]));
      const f = unit(sub(c0.aim, pos));
      const r0 = unit(cross(f, [0, 1, 0]));
      const d0 = mul(cross(r0, f), -1);
      const ro = (c0.roll + 0.4 * sk * jig(33, 3)) * DEG;
      const tall = smooth(1, 0.62, w / h) * (1 - kD);
      const cam: Cam = {
        pos,
        f,
        r: add(mul(r0, Math.cos(ro)), mul(d0, Math.sin(ro))),
        d: add(mul(r0, -Math.sin(ro)), mul(d0, Math.cos(ro))),
        focal: s * c0.f * (1 + 0.1 * tall),
        cx: frame.cx,
        cy: frame.cy,
      };
      const VP = viewProj(cam, w, h, 400);
      const project = (p: V3): [number, number, number] | undefined => {
        const v = sub(p, cam.pos);
        const z = dot(v, cam.f);
        return z < 0.5 ? undefined : [cam.cx + (cam.focal * dot(v, cam.r)) / z, cam.cy + (cam.focal * dot(v, cam.d)) / z, z];
      };

      const u1 = (p: Prog, nm: string, v: number) => gl.uniform1f(p.u(nm), v);
      const u3 = (p: Prog, nm: string, v: V3) => gl.uniform3f(p.u(nm), v[0], v[1], v[2]);
      stage.begin(pw, ph, cam, VP, cam.focal * full, t);
      gl.useProgram(outside.p);
      gl.uniformMatrix3fv(outside.u("cam"), false, [...cam.r, ...cam.d, ...cam.f]);
      gl.uniform4f(outside.u("lens"), w / cam.focal, -h / cam.focal, -cam.cx / cam.focal, (h - cam.cy) / cam.focal);
      bindTex(gl, outside, "tV", 0, stage.block, gl.TEXTURE_3D);
      u3(outside, "wD", WORLD);
      u3(outside, "own", own);
      u1(outside, "T", t);
      u1(outside, "px", 1 / (cam.focal * full));
      u1(outside, "veins", veins);
      u1(outside, "dead", smooth(T.COLLAPSE_END, T.COLLAPSE_END + 2, t));
      stage.quad();

      /* ---- The bridge. ---- */
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(bridgeP.p);
      gl.uniformMatrix4fv(bridgeP.u("VP"), false, VP);
      bindTex(gl, bridgeP, "tN", 1, stage.noise);
      u3(bridgeP, "eye", cam.pos);
      u3(bridgeP, "holo", mul(holo, 0.8));
      u3(bridgeP, "own", own);
      u3(bridgeP, "world", world);
      u3(bridgeP, "alarm", alarm);
      u1(bridgeP, "T", t);
      u1(bridgeP, "on", (1 - smooth(T.LAST_AT, T.LAST_AT + 0.15, t)) * (tear > 0.3 && hash01(beat * 3 + 9) < tear * 0.3 ? 0.35 : 1));
      u1(bridgeP, "seen", 0.35 * smooth(8, 9, t));
      u1(bridgeP, "hot", smooth(T.GLITCH_AT, T.GLITCH_AT + 0.6, t));
      gl.uniform2f(bridgeP.u("beam"), t * 2.1, 0);
      gl.bindVertexArray(bridge!.vao);
      gl.drawArrays(gl.TRIANGLES, 0, bridge!.count);

      /* ---- The display. ---- */
      if (!off && c1 < 0.98) {
        gl.useProgram(cellP.p);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniformMatrix4fv(cellP.u("VP"), false, VP);
        gl.uniform1fv(cellP.u("rows"), rows);
        bindTex(gl, cellP, "tN", 1, stage.noise);
        u3(cellP, "sq", sq);
        u3(cellP, "eye", cam.pos);
        u3(cellP, "own", own);
        u3(cellP, "own2", own2);
        u1(cellP, "T", t);
        u1(cellP, "rise", 0.35 + t * 1.6);
        u1(cellP, "tear", t < T.COLLAPSE_AT ? tear : 0);
        u1(cellP, "white", 0.85 * c1);
        u1(cellP, "power", power);
        gl.bindVertexArray(cells.vao);
        gl.drawArrays(gl.TRIANGLES, 0, cells.count);
      }

      /* ---- Everything made of light. ---- */
      stage.glowOn();
      const { dots, ribbons, smoke } = stage;
      if (!off) {
        const P = power;
        // Threads of light from the table up to the display's edge.
        for (const e of span(96)) {
          if (!q(hash01(e * 3))) continue;
          const a = (e / 96) * TAU + 0.02 * Math.sin(t + e);
          const r = 8.6 * (0.93 + 0.07 * Math.cos(6 * a));
          const lit = 0.5 + 0.5 * Math.sin(t * 2 + e * 1.7);
          ribbons.strip([warp([Math.cos(a) * r * 0.96, TABLE, Math.sin(a) * r * 0.96]), warp([Math.cos(a) * r, 0.1, Math.sin(a) * r])], () => 0.045, (u) => mul(mix3(own, RED, smooth(0.1, 0.7, lost)), 0.10 * P * (1 - u * 0.7) * (0.4 + lit)), 0, 0.5);
        }
        // Each sector held: a light at its middle. As it falls: a crimson shaft, sparks torn upwards.
        CENTRES.forEach(([x, z], i) => {
          const F = FALLS[i]!;
          const top = 0.22 + 1.25 * reliefAt(x, z);
          if (i !== CENTRES.length >> 1 && t < F) {
            const a = 0.8 + 0.2 * Math.sin(t * 4 + i);
            dots.add(warp([x, top + 0.28, z]), 0.26, own, 0.75 * a * P * smooth(0.2, 1.2, t), 0.25);
            dots.add(warp([x, top + 0.28, z]), 0.06, mix3(own, WHITE, 0.6), 3.0 * a * P * smooth(0.2, 1.2, t));
          }
          const u = (t - F) / 1.1;
          if (u <= 0 || u >= 1) return;
          const fade = Math.pow(1 - u, 1.6);
          ribbons.strip(span(5).map((e) => warp([x, 0.1 + e * 1.15 * (0.4 + u), z])), (v) => 0.55 * (1 - 0.5 * v) * (1 - u * 0.6), (v) => mul(mix3(RED, HOT, fade), 1.5 * fade * (1 - v) * P), 0, hash01(i), 3);
          dots.add(warp([x, 0.6, z]), 2.3 * (0.6 + u), RED, 0.9 * fade * P, 0.2);
          for (const e of span(26)) {
            if (!q(hash01(e * 97 + i))) continue;
            const a = hash01(i * 53 + e * 7) * TAU;
            const v = 0.8 + 2.4 * hash01(i * 71 + e);
            const at = (y: number): V3 => {
              const o = 1 - Math.pow(1 - y, 2.2);
              return warp([x + Math.cos(a) * o * v * 0.8, 0.4 + (3.4 * hash01(i * 7 + e * 3) + 0.6) * o - 1.3 * y * y, z + Math.sin(a) * o * v * 0.8]);
            };
            ribbons.strip([at(Math.max(0, u - 0.09)), at(u)], (y) => 0.035 * (0.3 + y), (y) => mul(e % 3 ? HOT : mix3(own, WHITE, 0.3), 3.2 * y * fade * P), 0, 0.5);
          }
        });
        // The beacon: a braided column of the Company's light with rings of particles running out from its foot.
        const k = P * stutter * smooth(0.2, 1.3, t);
        if (beaconOn) {
          const tall2 = 6.5 * (1 - 0.35 * strain);
          const col = (e: number) => warp([0.05 * Math.sin(e * 3 + t * 5) * strain * e, 0.4 + e * tall2, 0]);
          ribbons.strip(span(17).map((e) => col(e / 16)), (u) => 0.75 * (1 - 0.4 * u), (u) => mul(own, 1.1 * k * Math.pow(1 - u, 1.3)), 0, 0.2, 4);
          ribbons.strip(span(17).map((e) => col(e / 16)), (u) => 0.34 * (1 - 0.3 * u), (u) => mul(mix3(own, WHITE, 0.3), 1.9 * k * (1 - u)), 1, 0.6, 3);
          dots.add(warp([0, 0.75, 0]), 1.7, own, 1.1 * k, 0.25);
          dots.add(warp([0, 0.75, 0]), 0.34, WHITE, 5 * k);
          for (const n of span(3)) {
            const u = (t * 0.55 + n / 3) % 1;
            const r = 0.4 + 5.2 * u * (1 - 0.45 * strain);
            for (const e of span(84)) {
              if (!q(hash01(e * 7 + n))) continue;
              const a = (e / 84) * TAU + n + hash01(e) * 0.05;
              dots.add(warp([Math.cos(a) * r, 0.75 + 0.6 * Math.sin(u * 3) + 0.08 * Math.sin(a * 5 + t * 6), Math.sin(a) * r]), 0.05 + 0.03 * hash01(e * 3), mix3(own, own2, hash01(e * 5)), 2.4 * k * Math.pow(1 - u, 1.4));
            }
          }
        } else {
          // It dies: a white burst, a ring of what it was, falling apart.
          const u = (t - T.LAST_AT) / 0.9;
          if (u < 1) {
            dots.add(warp([0, 1, 0]), 4.2 * (0.6 + u), WHITE, 2.2 * boom, 0.2);
            for (const e of span(420)) {
              if (!q(hash01(e * 83))) continue;
              const a = hash01(e * 89) * TAU;
              const el = Math.pow(hash01(e * 97), 2) * 1.3;
              const v = (3 + 9 * hash01(e * 101)) * Math.cos(el);
              const at = (y: number): V3 => {
                const o = 1 - Math.pow(1 - clamp(y), 2.6);
                return warp([Math.cos(a) * v * o, 0.9 + Math.sin(el) * 6 * o - 1.4 * y * y, Math.sin(a) * v * o]);
              };
              ribbons.strip([at(u - 0.07), at(u)], (y) => 0.05 * (0.3 + y), (y) => mul(e % 3 ? mix3(own, WHITE, 0.4) : HOT, 4 * y * Math.pow(1 - u, 1.5) * P), 0, 0.5);
            }
          }
        }
        // The swarm.
        for (const m of SWARM) {
          if (!q(m.rank) || t < m.start) continue;
          const at = (x: number): V3 => {
            if (x < m.arrive) {
              const u = clamp((x - m.start) / (m.arrive - m.start));
              const e = 1 - Math.pow(1 - u, 1.7);
              const [sx, sz] = [Math.cos(m.ang) * m.far, Math.sin(m.ang) * m.far];
              const bow = Math.sin(e * Math.PI) * m.bend;
              const [dx, dz] = [m.c[0] - sx, m.c[1] - sz];
              const l = Math.hypot(dx, dz) || 1;
              return [sx + dx * e - (dz / l) * bow, 0.7 + m.high * Math.sin(Math.PI * Math.pow(u, 0.6)) + 0.12 * Math.sin(x * 9 + m.phase), sz + dz * e + (dx / l) * bow];
            }
            const a = m.phase + (x - m.arrive) * m.spin;
            const r = m.orbit * (1 + 0.3 * Math.sin(x * 2 + m.phase));
            return [m.c[0] + Math.cos(a) * r, 0.75 + 0.5 * hash01(m.phase * 999) + 0.25 * Math.sin(x * 3 + m.phase), m.c[1] + Math.sin(a) * r];
          };
          const p = at(t);
          const here = smooth(10.6, 9.2, Math.hypot(p[0], p[2])) * P;
          if (here < 0.02) continue;
          const fly = t < m.arrive;
          const tone = m.rank < 0.25 ? HOT : RED;
          ribbons.strip([warp(at(t - (fly ? 0.13 : 0.2))), warp(at(t - 0.06)), warp(p)], (v) => 0.055 * (0.2 + v), (v) => mul(tone, (fly ? 3.4 : 1.7) * v * here), 0, m.rank);
          dots.add(warp(p), 0.17, tone, 0.8 * here, 0.25);
          dots.add(warp(p), 0.045, mix3(tone, WHITE, 0.5), 3.4 * here);
        }
        // The picture failing: strips of bare light where it tears.
        for (const i of span(ROWS)) {
          if (!rows[i]) continue;
          const z = -8.4 + 0.7 * (i + hash01(beat + i));
          const x = (hash01(beat * 5 + i) - 0.5) * 12;
          ribbons.strip(span(6).map((e): V3 => [x + e * 0.9, 0.5 + 0.9 * hash01(beat + i * 3), z]), () => 0.03, (u) => mul(mix3(own, WHITE, 0.4), 2.2 * tear * Math.sin(Math.PI * u) * P), 0, hash01(i));
        }
        // Switched off: a line, then a point, white-hot.
        if (c1 > 0) {
          const L = 9 * sq[0];
          ribbons.strip(span(15).map((e): V3 => [(e / 7 - 1) * L, 1.1, 0]), () => 0.10 + 0.25 * (1 - c1), (u) => mul(WHITE, 7 * c1 * Math.sin(Math.PI * u)), 0, 0.3);
          ribbons.strip(span(15).map((e): V3 => [(e / 7 - 1) * L, 1.1, 0]), () => 0.9, (u) => mul(RED, 1.3 * c1 * Math.sin(Math.PI * u)), 0, 0.7);
          dots.add([0, 1.1, 0], 0.8 + 1.1 * c2, WHITE, 1.6 * c2, 0.3);
        }
      } else {
        // The point's afterglow; ash of the display sinking on the dead table, sparks from its emitters.
        const u = t - T.COLLAPSE_END;
        if (u < 1.4) {
          dots.add([0, 1.1, 0], 0.5 + 1.4 * spark, WHITE, 4 * Math.exp(-u * 3.2), 0.4);
          dots.add([0, 1.1, 0], 2, RED, 0.9 * Math.exp(-u * 2.4), 0.2);
        }
        for (const e of span(260)) {
          if (!q(hash01(e * 3 + 77))) continue;
          const life = 4 + 4 * hash01(e * 5);
          const age = (u + hash01(e * 7) * life) % life;
          const a = hash01(e * 11) * TAU;
          const r = 8.5 * Math.sqrt(hash01(e * 13));
          const y = 3.4 * hash01(e * 17) + 0.6 - age * 0.55 + 0.5;
          if (y < TABLE + 0.1) continue;
          const c = Math.sin((age / life) * Math.PI) * smooth(0, 0.7, u) * (0.6 + 0.4 * Math.sin(t * 7 + e));
          dots.add([Math.cos(a) * r + 0.3 * Math.sin(t * 0.8 + e), y, Math.sin(a) * r], 0.035 + 0.04 * hash01(e * 19), e % 3 ? RED : HOT, 2.0 * c);
        }
        for (const n of span(4)) {
          const at = 0.35 + n * 0.62 + 0.3 * hash01(n * 5);
          const v = u - at;
          if (v < 0 || v > 0.7) continue;
          const [x, z] = [(hash01(n * 23) - 0.5) * 11, (hash01(n * 29) - 0.4) * 8];
          dots.add([x, TABLE + 0.1, z], 1.0, [0.6, 0.75, 1], 2 * Math.exp(-v * 14), 0.3);
          for (const e of span(22)) {
            const a = hash01(n * 31 + e) * TAU;
            const sp = 1 + 2.4 * hash01(e * 37 + n);
            const P2 = (y: number): V3 => [x + Math.cos(a) * sp * y, Math.max(TABLE + 0.05, TABLE + 0.1 + 4.4 * hash01(e * 41 + n) * y - 7 * y * y), z + Math.sin(a) * sp * y];
            ribbons.strip([P2(Math.max(0, v - 0.03)), P2(v)], () => 0.018, (y) => mul([1, 0.72, 0.42], 4.5 * y * (1 - v / 0.7)), 0, 0.5);
          }
        }
      }
      // Haze in the room, lit by what is left of the display, by the window and the lamps.
      const puffs = span(46).map((e) => {
        const p: V3 = [((hash01(e * 43) * 60 + t * 0.35) % 60) - 30, -4.5 + 13 * hash01(e * 47), -22 + 30 * hash01(e * 53)];
        const near = Math.hypot(p[0], p[1] - 1, p[2]);
        const c = add(add(mul(holo, (1.5 - 1.1 * boom) / (10 + near * near * 0.12)), mul(world, 0.05 * smooth(8, -20, p[2]))), mul(alarm, 0.012 + 0.05 * Math.pow(Math.max(0, Math.cos(t * 2.1 + e)), 6)));
        return { p, r: 4 + 5 * hash01(e * 59), c, z: dot(sub(p, cam.pos), cam.f), e };
      });
      puffs.sort((a, b) => b.z - a.z);
      for (const x of puffs) if (x.z > 3) smoke.add(x.p, x.r, x.c, 1, x.e + 0.13 * smooth(3, 9, x.z));
      stage.energy();

      /* ---- The finish. ---- */
      const mid = project([0, 1.1, 0]);
      stage.finish(final, (X) => {
        gl.uniform2f(X.u("eyeUV"), (mid?.[0] ?? w / 2) / w, 1 - (mid?.[1] ?? h / 2) / h);
        u3(X, "rayCol", mix3(own, WHITE, 0.3));
        u3(X, "flashCol", [1.3, 1.1, 1.0]);
        u1(X, "T", t);
        u1(X, "rays", power * 0.35);
        u1(X, "flash", 0.24 * boom + 0.2 * spark);
        u1(X, "shake", Math.min(1, sk));
        u1(X, "open", smooth(0, 0.7, t) * 1.05);
        u1(X, "ripple", beaconOn ? 0 : (t - T.LAST_AT) * 1.5);
        u1(X, "rippleK", beaconOn ? 0 : Math.max(0, 1 - (t - T.LAST_AT) * 1.8));
        u1(X, "vig", 1.25);
        u1(X, "desat", 0);
      });
      stage.show(g, w, h);

      /* ---- Written over it: the display's own numbers, then "NO SIGNAL". ---- */
      g.save();
      g.textBaseline = "top";
      if (t < T.COLLAPSE_AT) {
        const at = project([-13.5, -1.5, 7]);
        const fs = clamp(s * 0.019, 9, 14);
        const lx = Math.max(14, at?.[0] ?? 14);
        const ly = Math.min(h - fs * 8, Math.max(h * 0.3, at?.[1] ?? h * 0.7));
        const shift = tear > 0 && hash01(beat * 3) < tear * 0.5 ? (hash01(beat) - 0.5) * 26 * tear : 0;
        const held = heldAt(t);
        const link = uplinkAt(t);
        const ok = rgba(ownRgb, 0.9);
        const bad = rgba(HOSTILE, 1);
        g.globalAlpha = smooth(0.4, 1.1, t) * black * (1 - 0.5 * tear * hash01(beat * 11));
        g.font = `600 ${fs}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
        g.shadowBlur = 8;
        const line = (n: number, text: string, c: string) => {
          g.fillStyle = g.shadowColor = c;
          g.fillText(text, lx + shift * (n % 2 ? 1 : -0.6), ly + fs * 1.5 * n);
        };
        line(0, "TACTICAL // SECTOR CONTROL", rgba(ownRgb, 0.6));
        line(1, `SECTORS HELD  ${String(held).padStart(2, "0")} / ${FALLS.length}`, held > FALLS.length / 3 ? ok : bad);
        line(2, `UPLINK        ${String(link).padStart(3, " ")}%`, link > 40 ? ok : bad);
        line(3, `HOSTILE       ${Math.round(SWARM.filter((m) => t >= m.start).length * 2.1)}`, bad);
      } else if (off) {
        const at = project([0, 1.9, 0]);
        const fl = hash01(Math.floor(t * 10)) < 0.12 ? 0.3 : 1;
        g.globalAlpha = 0.85 * fl * smooth(T.COLLAPSE_END + 0.25, T.COLLAPSE_END + 0.9, t);
        g.font = `700 ${Math.max(13, s * 0.034)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
        g.letterSpacing = `${(s * 0.008).toFixed(1)}px`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = rgba(HOSTILE, 1);
        g.shadowColor = rgba(EMBER, 0.9);
        g.shadowBlur = s * 0.03;
        g.fillText("NO SIGNAL", at?.[0] ?? w / 2, at?.[1] ?? h / 2);
      }
      g.restore();
    },
  };
}
