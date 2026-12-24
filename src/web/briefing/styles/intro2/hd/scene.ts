/**
 * Style "intro2", the high-detail film (designer 2026-12-24: "Look at the Intro: capital ship.
 * Improve its visuals. Save old version for comparison."). The same story and the same moments as
 * the first film (../first.ts), so its music and effects fit: the drives light at 1.25 s, the lock
 * closes at 6.5 s, the name comes at 7.5 s, the ship burns away at 9.3 s.
 *
 * Drawn by the graphics card (WebGL2) on a canvas of its own, laid under the intro's canvas:
 *   1. space, the sun, the planet and its air (SKY), the ground painted once (GROUND);
 *   2. the ship: about 100 000 triangles (hull.ts) with plating worked out per point, sunlight with
 *      real shadows, the light of its own drives, darker where little open space is seen (HULL);
 *   3. the drives' flames as glowing gas, sparks, running lights, an escort of three craft;
 *   4. light spilling over, sun rays past the ship, film tone and grain (FINAL).
 * The camera starts low under the stern looking up at the ship, then rises and draws back.
 *
 * Every moving thing is worked out from the time alone. A slow computer gets a coarser picture by
 * itself, still laid out at the screen's own resolution (film/pace.ts, film/sharp.ts); one that cannot draw this at all gets the first film (../scene.ts decides).
 */

import { filmNow } from "../../../../film/FilmFps.js";
import { filmChoice, keepLevel, knownLevel, tooSlowHere } from "../../../../film/films.js";
import { createPace } from "../../../../film/pace.js";
import { SHARP_FS } from "../../../../film/sharp.js";
import type { IntroScene } from "../../types.js";
import { BURN_AT, FULL_SECONDS, IGNITE_AT, LOCK_AT, SHORT_SECONDS, TITLE_AT } from "../first.js";
import { add, cameraAxes, camToWorld, clamp, cross, dot, ease, easeOut, lerp, mix3, mul, rng, seg, sub, TAU, unit, type V3 } from "../math3.js";
import { SHIP_BOUNDS } from "../ship.js";
import { bindTex, dropTarget, makeProg, makeTarget, progDone, type GL, type Prog, type Target } from "./gl.js";
import { buildEscort, buildHull, marksPicture, STRIDE, VOX, voxels } from "./hull.js";
import * as SH from "./shaders.js";

const DEG = Math.PI / 180;
/** The globe's half-size as seen from the ship, and how fast the ground slides (degrees a second). */
const ANGLE = 62 * DEG;
const DRIFT = 0.5;
const NEAR = 0.15;

/* ---- Small matrices, column by column as the graphics card wants them. ---- */
export type M4 = Float32Array;
export const mulM = (a: M4, b: M4): M4 => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r]! += a[k * 4 + r]! * b[c * 4 + k]!;
  return o;
};
/** Rows of the turn that takes the ship's frame into the world, and its place. */
export const place = (rows: [V3, V3, V3], p: V3, k = 1): M4 =>
  new Float32Array([rows[0][0] * k, rows[1][0] * k, rows[2][0] * k, 0, rows[0][1] * k, rows[1][1] * k, rows[2][1] * k, 0, rows[0][2] * k, rows[1][2] * k, rows[2][2] * k, 0, p[0], p[1], p[2], 1]);
export const turn = (roll: number, pitch: number, yaw: number): [V3, V3, V3] => {
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return [
    [cy * cp, -cy * sp * cr + sy * sr, cy * sp * sr + sy * cr],
    [sp, cp * cr, -cp * sr],
    [-sy * cp, sy * sp * cr + cy * sr, -sy * sp * sr + cy * cr],
  ];
};
/** World direction into the ship's frame. */
export const inv = (R: [V3, V3, V3], v: V3): V3 => [0, 1, 2].map((k) => v[0] * R[0][k]! + v[1] * R[1][k]! + v[2] * R[2][k]!) as V3;

export interface Cam {
  pos: V3;
  r: V3;
  d: V3;
  f: V3;
  focal: number;
  cx: number;
  cy: number;
}
export function viewProj(c: Cam, w: number, h: number, FAR = 160): M4 {
  const u = mul(c.d, -1);
  const V = new Float32Array([c.r[0], u[0], c.f[0], 0, c.r[1], u[1], c.f[1], 0, c.r[2], u[2], c.f[2], 0, -dot(c.r, c.pos), -dot(u, c.pos), -dot(c.f, c.pos), 1]);
  const P = new Float32Array([(2 * c.focal) / w, 0, 0, 0, 0, (2 * c.focal) / h, 0, 0, (2 * c.cx) / w - 1, 1 - (2 * c.cy) / h, (FAR + NEAR) / (FAR - NEAR), 1, 0, 0, (-2 * FAR * NEAR) / (FAR - NEAR), 0]);
  return mulM(P, V);
}

/** What depends on the shape of the picture only. */
interface Shot {
  w: number;
  h: number;
  tall: boolean;
  focal: number;
  cx: number;
  cy: number;
  far: number;
  /** World: the planet's middle, the sun, the light on the ground, and the sunlight on the ship. */
  centre: V3;
  sun: V3;
  day: V3;
  key: V3;
}
const LOOK_FAR: V3 = [-0.2, 0.75, 0];
function makeShot(w: number, h: number): Shot {
  const tall = h > w * 1.15;
  const focal = (tall ? 0.98 : 1.12) * Math.sqrt(w * h);
  const axes = cameraAxes(tall ? 13 : 42, tall ? 24 : 15, tall ? 2 : 3);
  const cx = tall ? w * 0.5 : w * 0.55;
  const cy = tall ? h * 0.42 : h * 0.53;
  // The globe's edge passes above the middle of the closing picture, falling away to the left.
  const beta = ANGLE - Math.atan((cy - h * (tall ? 0.19 : 0.21)) / focal);
  const rho = (tall ? 4 : 9) * DEG;
  const centre: V3 = [Math.sin(beta) * Math.sin(rho), Math.sin(beta) * Math.cos(rho), Math.cos(beta)];
  const up = unit(sub([0, -1, 0], mul(centre, dot([0, -1, 0], centre))));
  const right = cross(centre, up);
  const phi = (tall ? 10 : 12.5) * DEG;
  const round = add(mul(up, Math.cos(phi)), mul(right, Math.sin(phi)));
  const at = (deg: number): V3 => unit(add(mul(centre, Math.cos(ANGLE + deg * DEG)), mul(round, Math.sin(ANGLE + deg * DEG))));
  const box: V3[] = [];
  for (const x of [SHIP_BOUNDS.x0, SHIP_BOUNDS.x1]) for (const y of [SHIP_BOUNDS.y0, SHIP_BOUNDS.y1]) for (const z of [-SHIP_BOUNDS.z, SHIP_BOUNDS.z]) box.push([x, y, z]);
  const fits = (dist: number): boolean => {
    const pos = sub(LOOK_FAR, mul(axes.f, dist));
    const xs: number[] = [];
    const ys: number[] = [];
    for (const p of box) {
      const q = sub(p, pos);
      const z = dot(q, axes.f);
      if (z < 0.5) return false;
      xs.push((focal * dot(q, axes.r)) / z);
      ys.push((focal * dot(q, axes.d)) / z);
    }
    return Math.max(...xs) - Math.min(...xs) <= w * (tall ? 1.3 : 1.16) && Math.max(...ys) - Math.min(...ys) <= h * (tall ? 0.54 : 0.88);
  };
  let lo = 4;
  let hi = 80;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  const W = (v: V3) => camToWorld(axes, v);
  const sun = W(at(2.6));
  // The sunlight on the ship: from the sun, brought round a little to starboard and up, so that it rakes along the flank and the decks.
  const key = unit(add(sun, [-0.12, 0.34, 0.34]));
  return { w, h, tall, focal, cx, cy, far: hi, centre: W(centre), sun, day: W(at(18.5)), key };
}

/** How hard the drives burn: idle, the light-up with its flash, cruise, then the burn away. */
function power(t: number): number {
  const flash = Math.exp(-Math.pow((t - IGNITE_AT - 0.34) / 0.2, 2)) * 1.1;
  const burn = seg(t, BURN_AT, BURN_AT + 0.6);
  return 0.05 * seg(t, 0.2, 1) + 0.95 * ease(seg(t, IGNITE_AT, IGNITE_AT + 0.8)) + flash + 1.9 * burn * burn;
}
/** How far forward the ship has gone: a slow creep, then away. */
function advance(t: number): number {
  const b = Math.max(0, t - BURN_AT);
  return 0.05 * t + 62 * b * b * b + 5 * b * b;
}
/** A shake that dies away after a moment `at`. */
const shakeAt = (t: number, at: number, k: number, len: number) => (t < at ? 0 : k * Math.exp(-(t - at) / len) * Math.min(1, (t - at) / 0.06));

function camera(S: Shot, t: number, go: number): { cam: Cam; shake: number } {
  const u = ease(seg(t, 1.55, 5.9));
  const v = ease(seg(t, 0.9, 5.2));
  const late = seg(t, 5.2, FULL_SECONDS);
  // From low astern, under the drives, up and round to her quarter; then a slow drift.
  const az = S.tall ? lerp(24, 13, v) - 1.5 * late : lerp(21, 42, v) + 3.5 * late;
  const el = S.tall ? lerp(1, 24, u) : lerp(-3.5, 15, u) - 1.2 * late;
  const roll = S.tall ? lerp(-3, 2, u) : lerp(-5, 3, u);
  const dist = lerp(S.far * (S.tall ? 0.42 : 0.4), S.far, u) * (1 - 0.045 * late) - 0.9 * seg(t, 0, 2.2);
  const look = mix3([-7.0, 1.15, 0.5], LOOK_FAR, u);
  look[0] += Math.min(3.2, go * 0.22) * seg(t, BURN_AT, FULL_SECONDS);
  const shake = shakeAt(t, IGNITE_AT + 0.05, 0.05, 0.5) + shakeAt(t, BURN_AT + 0.05, 0.06, 0.6);
  const jx = shake * (Math.sin(t * 61) + 0.6 * Math.sin(t * 97 + 1));
  const jy = shake * (Math.sin(t * 71 + 2) + 0.6 * Math.sin(t * 113));
  const ax = cameraAxes(az, el, roll + (jx + jy) * 4);
  const pos = add(add(sub(look, mul(ax.f, dist)), mul(ax.r, jx)), mul(ax.d, jy));
  return { cam: { pos, r: ax.r, d: ax.d, f: ax.f, focal: S.focal * lerp(0.86, 1, u), cx: lerp(S.w * 0.5, S.cx, u), cy: lerp(S.h * 0.5, S.cy, u) }, shake };
}

/** The escort: three small craft that come from behind the camera, pass the ship and take station ahead. */
function escort(i: number, t: number, go: number): { p: V3; bank: number; on: number } {
  const from = 3.3 + i * 0.16;
  const k = seg(t, from, from + 3.6);
  const e = 1 - Math.pow(1 - k, 2.4);
  const st: V3 = ([[7.4, 1.5, 6.3], [5.6, 1.9, 7.5], [5.4, 1.0, 5.2]] as V3[])[i]!;
  const a: V3 = ([[-24, -1.6, 13.5], [-26, -1.0, 15.2], [-26.4, -2.2, 12.2]] as V3[])[i]!;
  const p = mix3(a, st, e);
  p[1] += 0.12 * Math.sin(t * 0.9 + i * 2);
  p[0] += Math.max(0, go - 0.6) * 0.9;
  return { p, bank: -0.55 * Math.sin(Math.PI * Math.min(1, e * 1.02)) + 0.05 * Math.sin(t + i), on: k > 0 ? 1 : 0 };
}

/** Soft repeating noise, four different ones in one picture. */
export function noisePicture(n: number): Uint8Array {
  const out = new Uint8Array(n * n * 4);
  const R = rng(4242);
  for (let ch = 0; ch < 4; ch++) {
    const sum = new Float32Array(n * n);
    let amp = 0.5;
    for (let cells = 8; cells <= 64; cells *= 2) {
      const g = Float32Array.from({ length: cells * cells }, () => R());
      for (let y = 0; y < n; y++) {
        const fy = (y / n) * cells;
        const y0 = Math.floor(fy);
        const ty = ease(fy - y0);
        for (let x = 0; x < n; x++) {
          const fx = (x / n) * cells;
          const x0 = Math.floor(fx);
          const tx = ease(fx - x0);
          const x1 = (x0 + 1) % cells;
          const y1 = (y0 + 1) % cells;
          sum[y * n + x]! += amp * lerp(lerp(g[y0 * cells + x0]!, g[y0 * cells + x1]!, tx), lerp(g[y1 * cells + x0]!, g[y1 * cells + x1]!, tx), ty);
        }
      }
      amp *= 0.5;
    }
    for (let i = 0; i < n * n; i++) out[i * 4 + ch] = clamp((sum[i]! / 0.9375 - 0.5) * 1.7 + 0.5) * 255;
  }
  return out;
}

/** From full detail down: the most points drawn (the picture is then laid out at the screen's own resolution), and with fewer steps or not. */
const LEVELS = [
  { points: 2.2e6, lite: 0 },
  { points: 1.8e6, lite: 1 },
  { points: 1.3e6, lite: 1 },
  { points: 0.9e6, lite: 1 },
] as const;

export interface HdScene extends IntroScene {
  warm(w: number, h: number, mode: "full" | "short"): boolean;
  dispose(): void;
}

/**
 * The film, or undefined when this browser has no fast graphics. `soft`: draw even without a
 * graphics card, coarser (the pictures of the gallery and the browser check are made that way).
 */
export function createHdScene(soft = false): HdScene | undefined {
  if (typeof document === "undefined") return undefined;
  const canvas = document.createElement("canvas");
  const opt: WebGLContextAttributes = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !soft };
  const gl0 = canvas.getContext("webgl2", opt);
  if (!gl0) return undefined;
  const gl: GL = gl0;
  // Some browsers hand out graphics worked out by the processor without saying so: far too slow for this.
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (!soft && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return undefined;
  }
  if (!gl.getExtension("EXT_color_buffer_float") || !gl.getExtension("OES_texture_float_linear")) {
    // Half-size numbers are enough to draw into; without them there is no light brighter than white.
    if (!gl.getExtension("EXT_color_buffer_half_float")) return undefined;
  }

  /* ---- The programs: all start compiling at once. ---- */
  const P: Record<string, Prog> = {
    ground: makeProg(gl, SH.QUAD_VS, SH.GROUND_FS),
    sky: makeProg(gl, SH.QUAD_VS, SH.SKY_FS),
    hull: makeProg(gl, SH.HULL_VS, SH.HULL_FS, SH.HULL_ATTRIBS),
    shadow: makeProg(gl, SH.SHADOW_VS, SH.SHADOW_FS, ["pos"]),
    flame: makeProg(gl, SH.FLAME_VS, SH.FLAME_FS),
    point: makeProg(gl, SH.POINT_VS, SH.POINT_FS, ["a", "b"]),
    down: makeProg(gl, SH.QUAD_VS, SH.DOWN_FS),
    up: makeProg(gl, SH.QUAD_VS, SH.UP_FS),
    glow: makeProg(gl, SH.QUAD_VS, SH.GLOW_FS),
    final: makeProg(gl, SH.QUAD_VS, SH.FINAL_FS),
    sharp: makeProg(gl, SH.QUAD_VS, SHARP_FS),
  };
  const none = gl.createVertexArray()!;

  /* ---- Things made once, a piece at a time (warm). ---- */
  let hullVao: WebGLVertexArrayObject;
  let escVao: WebGLVertexArrayObject;
  let shadowVao: WebGLVertexArrayObject;
  let lampVao: WebGLVertexArrayObject;
  let sparkVao: WebGLVertexArrayObject;
  let hull: ReturnType<typeof buildHull>;
  let escN = 0;
  let lampN = 0;
  let sparkN = 0;
  let noise: WebGLTexture;
  let vox: WebGLTexture;
  let markTex: WebGLTexture;
  let shadowTex: WebGLTexture;
  let shadowFb: WebGLFramebuffer;
  let ground: { a: WebGLTexture; b: WebGLTexture; fb: WebGLFramebuffer; n: number } | undefined;
  const SHADOW = 2048;

  const buffer = (data: Float32Array, parts: number[], stride: number): WebGLVertexArrayObject => {
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    let o = 0;
    parts.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o * 4);
      o += n;
    });
    gl.bindVertexArray(null);
    return vao;
  };
  function makeShips(): void {
    hull = buildHull();
    hullVao = buffer(hull.data, [3, 3, 2, 2, 3, 2], STRIDE);
    shadowVao = buffer(hull.data, [3], STRIDE);
    const e = buildEscort();
    escN = e.count;
    escVao = buffer(e.data, [3, 3, 2, 2, 3, 2], STRIDE);
    const l = hull.lamps.flatMap((q) => [...q.p, q.size, ...q.col, q.period > 0 ? Math.round(q.period * 10) + clamp(q.phase / 10, 0, 0.99) : 0]);
    lampN = hull.lamps.length;
    lampVao = buffer(new Float32Array(l), [4, 4], 8);
    const R = rng(777);
    const s: number[] = [];
    for (const z of hull.nozzles) {
      const n = Math.round(60 + 220 * z.r);
      for (let i = 0; i < n; i++) s.push(z.p[0] - z.r, z.p[1], z.p[2], R() * TAU, 0.7 + R() * 2.2, R(), z.r * (0.35 + R() * 1.1), 3.2 + R() * 5);
    }
    sparkN = s.length / 8;
    sparkVao = buffer(new Float32Array(s), [4, 4], 8);
  }
  function makePictures(): void {
    noise = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, noise);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePicture(256));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    markTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, markTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, marksPicture());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    vox = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, vox);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, VOX.n[0], VOX.n[1], VOX.n[2], 0, gl.RED, gl.UNSIGNED_BYTE, voxels());
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
    shadowTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    shadowFb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
  }
  const quad = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  /** Paint the ground, strip by strip (the page stays alive meanwhile). */
  const STRIPS = 16;
  let strip = 0;
  function paintGround(size: number, strips: number): boolean {
    if (!ground) {
      const n = Math.min(size, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number);
      const tex = () => {
        const t = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(n)) + 1, gl.RGBA8, n, n);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const an = gl.getExtension("EXT_texture_filter_anisotropic");
        if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, soft ? 2 : 8);
        return t;
      };
      const a = tex();
      const b = tex();
      const fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      ground = { a, b, fb, n };
    }
    const { a, b, fb, n } = ground;
    if (strip >= STRIPS) return true;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, n, n);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    gl.useProgram(P.ground!.p);
    gl.bindVertexArray(none);
    for (let i = 0; i < strips && strip < STRIPS; i++, strip++) {
      gl.scissor(0, Math.floor((strip * n) / STRIPS), n, Math.ceil(n / STRIPS) + 1);
      quad();
    }
    gl.disable(gl.SCISSOR_TEST);
    if (strip < STRIPS) return false;
    for (const t of [a, b]) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    return true;
  }

  /* ---- The pictures drawn into, as large as the screen needs and the computer can manage. ---- */
  let size: { w: number; h: number; msFb: WebGLFramebuffer; msC: WebGLRenderbuffer; msD: WebGLRenderbuffer; hdr: Target; ldr: Target; glow: Target; down: Target[]; up: Target[] } | undefined;
  function targets(w: number, h: number): NonNullable<typeof size> {
    if (size && size.w === w && size.h === h) return size;
    if (size) {
      gl.deleteFramebuffer(size.msFb);
      gl.deleteRenderbuffer(size.msC);
      gl.deleteRenderbuffer(size.msD);
      for (const t of [size.hdr, size.ldr, size.glow, ...size.down, ...size.up]) dropTarget(gl, t);
    }
    const formats = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array | null;
    const samples = Math.min(4, formats?.[0] ?? 0);
    const msC = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, msC);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h);
    const msD = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, msD);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    const msFb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msC);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msD);
    const down: Target[] = [];
    const up: Target[] = [];
    for (let i = 1; i <= 6; i++) {
      const tw = Math.max(2, w >> i);
      const th = Math.max(2, h >> i);
      down.push(makeTarget(gl, tw, th, "hdr"));
      if (i < 6) up.push(makeTarget(gl, tw, th, "hdr"));
    }
    size = { w, h, msFb, msC, msD, hdr: makeTarget(gl, w, h, "hdr"), ldr: makeTarget(gl, w, h, "rgba8"), glow: makeTarget(gl, Math.max(2, w >> 2), Math.max(2, h >> 2), "hdr"), down, up };
    return size;
  }

  /* ---- Getting ready. ---- */
  let step = 0;
  const groundSize = (mode: "full" | "short") => (soft ? 1536 : mode === "short" ? 2048 : 3072);
  function warm(_w: number, _h: number, mode: "full" | "short", wait = false): boolean {
    if (gl.isContextLost()) throw new Error("intro film: the graphics were taken away");
    if (step === 0) {
      makePictures();
      step = 1;
      if (!wait) return false;
    }
    if (step === 1) {
      makeShips();
      step = 2;
      if (!wait) return false;
    }
    if (step === 2) {
      if (!progDone(gl, P.ground!, wait)) return false;
      if (!paintGround(groundSize(mode), wait ? STRIPS : 3)) return false;
      step = 3;
    }
    if (step === 3) {
      for (const k of Object.keys(P)) if (!progDone(gl, P[k]!, wait)) return false;
      step = 4;
    }
    return true;
  }

  const m4 = (p: Prog, n: string, m: M4) => gl.uniformMatrix4fv(p.u(n), false, m);
  const u3 = (p: Prog, n: string, v: V3) => gl.uniform3f(p.u(n), v[0], v[1], v[2]);
  const u1 = (p: Prog, n: string, v: number) => gl.uniform1f(p.u(n), v);

  let S: Shot | undefined;
  const pace = createPace(LEVELS.length, knownLevel());
  let lastWall = 0;
  let lastT = 0;
  /** Keeps the film smooth: when most pictures come late, the next level down is drawn. */
  function keepPace(t: number): void {
    const now = performance.now();
    const wall = now - lastWall;
    const film = (t - lastT) * 1000;
    lastWall = now;
    lastT = t;
    // Only while it is really being played, picture after picture.
    if (soft || film <= 0 || Math.abs(wall - film) > 20) return;
    pace.note(wall);
    // Chosen by hand, the high-detail film plays however slowly.
    if (pace.slow === "now" && filmChoice() !== "high") {
      tooSlowHere();
      throw new Error("intro film: this device is too slow for it");
    }
  }

  function render(w: number, h: number, dpr: number, t: number, mode: "full" | "short", time: number): { cam: Cam; sh: Shot } {
    if (!S || S.w !== w || S.h !== h) S = makeShot(w, h);
    const sh = S;
    const { points, lite } = LEVELS[pace.level]!;
    const full = Math.min(dpr, Math.sqrt((soft ? 1.0e6 : points) / (w * h)));
    const pw = Math.max(16, Math.round(w * full));
    const ph = Math.max(16, Math.round(h * full));
    const Z = targets(pw, ph);
    // The screen's own points, whatever the film is drawn with.
    const [ow, oh] = [Math.max(16, Math.round(w * dpr)), Math.max(16, Math.round(h * dpr))];
    if (canvas.width !== ow || canvas.height !== oh) {
      canvas.width = ow;
      canvas.height = oh;
    }
    filmNow.note = `high detail, level ${pace.level + 1} of ${LEVELS.length} · drawn ${pw} × ${ph} · shown ${ow} × ${oh}`;
    const i1 = (p: Prog, n: string, v: number) => gl.uniform1i(p.u(n), v);

    const go = advance(t);
    const { cam, shake } = camera(sh, t, go);
    const VP = viewProj(cam, w, h);
    const turnR = turn(1.7 * DEG * Math.sin(t * 0.4 + 0.6), 0.55 * DEG * Math.sin(t * 0.29) + 2.2 * DEG * seg(t, BURN_AT, FULL_SECONDS), 0.35 * DEG * Math.sin(t * 0.23 + 2));
    const pos: V3 = [go, 0.13 * Math.sin(t * 0.52), 0.05 * Math.sin(t * 0.31 + 1)];
    const M = place(turnR, pos);
    const eye = inv(turnR, sub(cam.pos, pos));
    const key = inv(turnR, sh.key);
    const pwr = power(t);
    const flick = 1 + 0.035 * Math.sin(t * 47) + 0.03 * Math.sin(t * 83 + 1);

    /* The shadows: the ship as the sun sees it. */
    const sr = unit(cross(key, [0, 1, 0]));
    const su = cross(sr, key);
    const C: V3 = [0, 0.9, 0];
    const [kx, ky, kz] = [1 / 10.2, 1 / 6.2, 1 / 13];
    const SM = new Float32Array([sr[0] * kx, su[0] * ky, -key[0] * kz, 0, sr[1] * kx, su[1] * ky, -key[1] * kz, 0, sr[2] * kx, su[2] * ky, -key[2] * kz, 0, -dot(sr, C) * kx, -dot(su, C) * ky, dot(key, C) * kz, 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(2, 4);
    gl.useProgram(P.shadow!.p);
    m4(P.shadow!, "SM", SM);
    gl.bindVertexArray(shadowVao);
    gl.drawArrays(gl.TRIANGLES, 0, hull.count);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    /* Space and the planet. */
    gl.bindFramebuffer(gl.FRAMEBUFFER, Z.msFb);
    gl.viewport(0, 0, pw, ph);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    const sky = P.sky!;
    gl.useProgram(sky.p);
    gl.bindVertexArray(none);
    bindTex(gl, sky, "tA", 0, ground!.a);
    bindTex(gl, sky, "tB", 1, ground!.b);
    bindTex(gl, sky, "tN", 2, noise);
    gl.uniformMatrix3fv(sky.u("cam"), false, new Float32Array([...cam.r, ...cam.d, ...cam.f]));
    gl.uniform4f(sky.u("lens"), w / cam.focal, -h / cam.focal, -cam.cx / cam.focal, (h - cam.cy) / cam.focal);
    const dist = 1 / Math.sin(ANGLE);
    const e2 = mul(sh.centre, -1);
    let e1 = unit(cross(sh.centre, [1, 0, 0]));
    let e3 = cross(e1, e2);
    if (e3[0] < 0) {
      e1 = mul(e1, -1);
      e3 = mul(e3, -1);
    }
    u3(sky, "Pc", mul(sh.centre, dist));
    u3(sky, "sunD", sh.sun);
    u3(sky, "dayD", sh.day);
    u3(sky, "e1", e1);
    u3(sky, "e2", e2);
    u3(sky, "e3", e3);
    u1(sky, "T", t);
    u1(sky, "drift", DRIFT);
    i1(sky, "lite", lite);
    u1(sky, "px", Math.sqrt(dist * dist - 1) / (cam.focal * full));
    quad();

    /* The ship and her escort. */
    gl.enable(gl.DEPTH_TEST);
    const H = P.hull!;
    gl.useProgram(H.p);
    bindTex(gl, H, "vox", 3, vox, gl.TEXTURE_3D);
    bindTex(gl, H, "shad", 4, shadowTex);
    bindTex(gl, H, "tN", 2, noise);
    bindTex(gl, H, "tM", 5, markTex);
    m4(H, "VP", VP);
    m4(H, "SM", SM);
    u3(H, "vmin", VOX.min);
    i1(H, "lite", lite);
    u3(H, "vsize", VOX.size);
    u3(H, "sunCol", [8.2, 5.3, 3.1]);
    u3(H, "fillCol", [0.2, 0.31, 0.52]);
    u3(H, "haze", [0.09, 0.06, 0.06]);
    u1(H, "T", t);
    u1(H, "fade", 1);
    gl.uniform4fv(H.u("noz"), hull.nozzles.slice(0, 6).flatMap((z) => [...z.p, z.r]));
    const body = (m: M4, R: [V3, V3, V3], e: V3, main: boolean) => {
      m4(H, "M", m);
      u3(H, "eye", e);
      u3(H, "sun", inv(R, sh.key));
      u3(H, "horizon", inv(R, unit(sub(sh.sun, mul(sh.centre, dot(sh.sun, sh.centre))))));
      u3(H, "down", inv(R, sh.centre));
      u3(H, "fill", inv(R, unit(add(add(mul(cam.f, -1), mul(cam.r, 0.35)), mul(cam.d, -0.45)))));
      u1(H, "power", main ? pwr * flick : 0);
      u1(H, "ao1", main ? 1 : 0);
    };
    body(M, turnR, eye, true);
    gl.uniform4f(H.u("spin"), 0, 0, 1, 0);
    gl.bindVertexArray(hullVao);
    gl.drawArrays(gl.TRIANGLES, 0, hull.spinFrom);
    const sa = t * hull.spin.speed * TAU;
    gl.uniform4f(H.u("spin"), hull.spin.x, hull.spin.z, Math.cos(sa), Math.sin(sa));
    gl.drawArrays(gl.TRIANGLES, hull.spinFrom, hull.count - hull.spinFrom);
    gl.uniform4f(H.u("spin"), 0, 0, 1, 0);
    const wing = mode === "short" ? [] : [0, 1, 2].map((i) => escort(i, t, go)).filter((q) => q.on);
    const wingM = wing.map((q) => {
      const R = turn(q.bank, 0, q.bank * 0.12);
      return { M: place(R, q.p, 1.25), eye: mul(inv(R, sub(cam.pos, q.p)), 1 / 1.25), R };
    });
    gl.bindVertexArray(escVao);
    for (const q of wingM) {
      body(q.M, q.R, q.eye, false);
      gl.drawArrays(gl.TRIANGLES, 0, escN);
    }

    /* Flames, sparks and lights: light added to light, hidden behind the hull but hiding nothing. */
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    gl.bindVertexArray(none);
    const F = P.flame!;
    gl.useProgram(F.p);
    bindTex(gl, F, "tN", 2, noise);
    m4(F, "VP", VP);
    i1(F, "lite", lite);
    u1(F, "T", t);
    u1(F, "fade", 1);
    const flame = (m: M4, e: V3, n: readonly [number, number, number, number], len: number, p: number) => {
      m4(F, "M", m);
      u3(F, "eye", e);
      gl.uniform4f(F.u("nz"), n[0], n[1], n[2], n[3]);
      u1(F, "len", len);
      u1(F, "power", p);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    if (pwr > 0.06) for (const z of hull.nozzles) flame(M, eye, [z.p[0], z.p[1], z.p[2], z.r * 0.95], 3 + 9.5 * Math.min(2.6, pwr), pwr * flick * 0.92);
    for (const q of wingM) flame(q.M, q.eye, [-0.2, 0.01, 0, 0.034], 15, 1.5);
    const Q = P.point!;
    gl.useProgram(Q.p);
    m4(Q, "VP", VP);
    m4(Q, "M", M);
    u1(Q, "T", t);
    u1(Q, "H", cam.focal * full);
    u1(Q, "power", pwr);
    u1(Q, "isSpark", 0);
    gl.bindVertexArray(lampVao);
    gl.drawArrays(gl.POINTS, 0, lampN);
    if (t > IGNITE_AT + 0.05) {
      u1(Q, "isSpark", 1);
      gl.bindVertexArray(sparkVao);
      gl.drawArrays(gl.POINTS, 0, sparkN);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);

    /* Light that spills over. */
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, Z.msFb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, Z.hdr.fb);
    gl.blitFramebuffer(0, 0, pw, ph, 0, 0, pw, ph, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindVertexArray(none);
    const into = (q: Target) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, q.fb);
      gl.viewport(0, 0, q.w, q.h);
    };
    gl.useProgram(P.down!.p);
    let from = Z.hdr;
    Z.down.forEach((q, i) => {
      into(q);
      bindTex(gl, P.down!, "t", 0, from.tex);
      gl.uniform2f(P.down!.u("px"), 1 / from.w, 1 / from.h);
      u1(P.down!, "first", i === 0 ? 1 : 0);
      quad();
      from = q;
    });
    gl.useProgram(P.up!.p);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = Z.up.length - 1; i >= 0; i--) {
      const q = Z.up[i]!;
      into(q);
      // This size's own light, and all the wider ones over it.
      bindTex(gl, P.up!, "t", 0, Z.down[i]!.tex);
      gl.uniform2f(P.up!.u("px"), 1 / q.w, 1 / q.h);
      u1(P.up!, "k", 1);
      quad();
      gl.enable(gl.BLEND);
      const wide = i === Z.up.length - 1 ? Z.down[i + 1]! : Z.up[i + 1]!;
      bindTex(gl, P.up!, "t", 0, wide.tex);
      gl.uniform2f(P.up!.u("px"), 1 / wide.w, 1 / wide.h);
      u1(P.up!, "k", 0.92);
      quad();
      gl.disable(gl.BLEND);
    }

    /* The finished picture. */
    const sz = dot(sh.sun, cam.f);
    const sx = cam.cx + (cam.focal * dot(sh.sun, cam.r)) / Math.max(0.05, sz);
    const sy = cam.cy + (cam.focal * dot(sh.sun, cam.d)) / Math.max(0.05, sz);
    // The rays fade as the sun leaves the picture.
    const away = Math.max(Math.abs(sx / w - 0.5), Math.abs(sy / h - 0.5));
    const rays = sz > 0.1 ? 1 - seg(away, 0.5, 0.85) : 0;
    const sunAt = (p: Prog) => {
      gl.uniform2f(p.u("sunUV"), sx / w, 1 - sy / h);
      gl.uniform2f(p.u("res"), pw, ph);
      u1(p, "rays", rays);
    };
    const G = P.glow!;
    into(Z.glow);
    gl.useProgram(G.p);
    bindTex(gl, G, "b2", 2, Z.down[2]!.tex);
    sunAt(G);
    quad();
    into(Z.ldr);
    const X = P.final!;
    gl.useProgram(X.p);
    bindTex(gl, X, "t", 0, Z.hdr.tex);
    bindTex(gl, X, "b1", 1, Z.up[0]!.tex);
    bindTex(gl, X, "gw", 2, Z.glow.tex);
    sunAt(X);
    // The flash spreads from the drives.
    const st = sub(add(pos, [-8, 0, 0]), cam.pos);
    const dz = Math.max(0.5, dot(st, cam.f));
    gl.uniform2f(X.u("hotUV"), (cam.cx + (cam.focal * dot(st, cam.r)) / dz) / w, 1 - (cam.cy + (cam.focal * dot(st, cam.d)) / dz) / h);
    u1(X, "T", t);
    u1(X, "shake", clamp(shake * 14));
    const burn = seg(t, BURN_AT, FULL_SECONDS);
    u1(X, "flash", 0.85 * burn * burn * burn * burn + 0.1 * Math.exp(-Math.pow((t - IGNITE_AT - 0.3) / 0.12, 2)));
    u1(X, "open", mode === "short" ? seg(time, 0, 0.18) : ease(seg(t, 0, 1.0)));
    quad();

    /* Onto the screen, point for point. */
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, ow, oh);
    const Y = P.sharp!;
    gl.useProgram(Y.p);
    bindTex(gl, Y, "t", 0, Z.ldr.tex);
    gl.uniform2f(Y.u("src"), pw, ph);
    gl.uniform2f(Y.u("out0"), ow, oh);
    u1(Y, "T", t);
    quad();
    return { cam, sh };
  }

  /** The lock: brackets close on the point of insertion at the horizon, with its readout. */
  function lock(g: CanvasRenderingContext2D, sh: Shot, cam: Cam, t: number): void {
    const k = seg(t, LOCK_AT, LOCK_AT + 0.9);
    const fade = 1 - seg(t, BURN_AT, BURN_AT + 0.5);
    if (k <= 0 || fade <= 0) return;
    // A point just inside the planet's edge, to the left of the sun.
    const up = unit(sub(sh.sun, mul(sh.centre, dot(sh.sun, sh.centre))));
    const side = cross(sh.centre, up);
    const turnBy = (sh.tall ? -13 : -25) * DEG;
    const round = add(mul(up, Math.cos(turnBy)), mul(side, Math.sin(turnBy)));
    const a = ANGLE - 1.6 * DEG;
    const dir = add(mul(sh.centre, Math.cos(a)), mul(round, Math.sin(a)));
    const z = dot(dir, cam.f);
    if (z < 0.1) return;
    const tx = cam.cx + (cam.focal * dot(dir, cam.r)) / z;
    const ty = cam.cy + (cam.focal * dot(dir, cam.d)) / z;
    const m = Math.min(sh.w, sh.h);
    const half = m * 0.05 * (1 + 2.4 * Math.pow(1 - k, 3));
    const snap = Math.exp(-Math.max(0, t - LOCK_AT - 0.85) * 5) * (t > LOCK_AT + 0.85 ? 1 : 0);
    g.save();
    g.globalAlpha = clamp(k * 3) * fade;
    g.shadowColor = "rgb(0 14 32 / 0.95)";
    g.shadowBlur = 6;
    g.translate(tx, ty);
    // A ring with its marks, turning to a stop as the brackets shut.
    g.strokeStyle = "rgb(190 244 255 / 0.75)";
    g.lineWidth = 1;
    const turnK = (1 - easeOut(k)) * 2.6;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(0, 0, half * 1.62, turnK + i * (TAU / 4) + 0.16, turnK + (i + 1) * (TAU / 4) - 0.16);
      g.stroke();
    }
    g.beginPath();
    for (let i = 0; i < 48; i++) {
      const an = -turnK * 1.6 + (i / 48) * TAU;
      const r0 = half * 1.72;
      const r1 = half * (i % 12 === 0 ? 1.95 : 1.8);
      g.moveTo(Math.cos(an) * r0, Math.sin(an) * r0);
      g.lineTo(Math.cos(an) * r1, Math.sin(an) * r1);
    }
    g.stroke();
    g.strokeStyle = snap > 0.02 ? `rgb(255 ${Math.round(255 - 25 * snap)} ${Math.round(255 - 110 * snap)})` : "#e4fcff";
    g.lineWidth = 2 + 1.5 * snap;
    const arm = half * 0.34;
    g.beginPath();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      g.moveTo(x * half, y * (half - arm));
      g.lineTo(x * half, y * half);
      g.lineTo(x * (half - arm), y * half);
    }
    g.stroke();
    g.lineWidth = 1.2;
    g.beginPath();
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      g.moveTo(x * half * 0.18, y * half * 0.18);
      g.lineTo(x * half * 0.5, y * half * 0.5);
    }
    g.stroke();
    g.fillStyle = "#fde68a";
    g.fillRect(-2, -2, 4, 4);
    g.translate(-tx, -ty);
    // The readout, once the brackets are shut: to the left of them (the name comes up below).
    const on = seg(k, 0.75, 1);
    if (on > 0) {
      g.globalAlpha = on * fade;
      const fs = clamp(m * 0.018, 11, 15);
      g.font = `600 ${fs}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      g.textBaseline = "top";
      const range = Math.round(lerp(18400, 420, easeOut(seg(t, LOCK_AT, BURN_AT + 0.6))));
      const rows = ["ORBIT LOCK", `RANGE  ${range.toLocaleString("en-US").replace(/,/g, " ")} km`, "VECTOR  STABLE", "INSERTION  GO"];
      const wide = Math.max(...rows.map((s) => g.measureText(s).width));
      const out = half * 2.05;
      let x = tx - out - 12 - wide;
      let y = ty - half;
      if (x < 10) {
        x = clamp(tx - wide / 2, 10, sh.w - wide - 10);
        y = ty + out + 8;
      }
      rows.forEach((s, i) => {
        g.fillStyle = i === 0 ? "#fde68a" : "#e9fdff";
        g.fillText(s, x, y + i * fs * 1.45);
      });
    }
    g.restore();
  }

  return {
    warm: (w, h, mode) => warm(w, h, mode),
    draw(g, w, h, time, mode) {
      if (!(w >= 2 && h >= 2)) return;
      if (step < 4) warm(w, h, mode, true);
      if (gl.isContextLost()) throw new Error("intro film: the graphics were taken away");
      // The short film is the end of the long one: the ship already there, then the burn away.
      const t = mode === "short" ? BURN_AT - 0.35 + time * ((FULL_SECONDS - BURN_AT + 0.35) / SHORT_SECONDS) : time;
      keepPace(time);
      const dpr = g.canvas.width / w || 1;
      const { cam, sh } = render(w, h, dpr, t, mode, time);
      // Its own canvas lies under the intro's, which shows only what is drawn over the film: copying
      // the whole picture across every time is slow on some tablets.
      const over = g.canvas;
      if (canvas.parentNode !== over.parentNode) {
        canvas.className = over.className;
        over.parentNode?.insertBefore(canvas, over);
      }
      g.clearRect(0, 0, w, h);
      if (mode === "full") lock(g, sh, cam, t);
      // Under the name, once it is up (and all through the short film): the foot of the picture a little darker.
      const foot = mode === "short" ? 1 : seg(t, TITLE_AT - 0.3, TITLE_AT + 0.5);
      if (foot > 0) {
        const fg = g.createLinearGradient(0, h * 0.58, 0, h);
        fg.addColorStop(0, "rgb(2 6 14 / 0)");
        fg.addColorStop(1, `rgb(2 6 14 / ${(0.55 * foot).toFixed(3)})`);
        g.fillStyle = fg;
        g.fillRect(0, h * 0.58, w, h * 0.42);
      }
    },
    dispose() {
      if (lastWall && !soft) keepLevel(pace.level);
      if (pace.slow && !soft && filmChoice() !== "high") tooSlowHere();
      canvas.remove();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
