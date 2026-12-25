/**
 * The logo gate in 3D (designer 2026-12-25: "Upgrade mission intro and logo gate"): what moves when, and
 * one picture of it. A small WebGL2 canvas of its own, see-through where there is no door, so it closes
 * over one screen and opens on the next. Every picture is worked out from the time alone. It is kept
 * ready (`gateScene().warm`) because a gate never waits for it: not ready, the first version plays.
 * Silent. Looks only; no game data.
 */

import { filmFrame, filmNow } from "../../film/FilmFps.js";
import { wantsHighDetail } from "../../film/films.js";
import { Dots, Ribbons, SOFT } from "../../outro/hd/kit.js";
import { readPref } from "../prefs.js";
import { bindTex, dropTarget, makeProg, makeTarget, progDone, type GL, type Prog, type Target } from "../styles/intro2/hd/gl.js";
import { noisePicture, viewProj, type Cam, type M4 } from "../styles/intro2/hd/scene.js";
import { QUAD_VS } from "../styles/intro2/hd/shaders.js";
import { add, clamp, cross, easeOut, lerp, mix3, mul, rng, seg, smooth, TAU, unit, type V3 } from "../styles/intro2/math3.js";
import { buildGate, CELL, GATE, PART, PARTS, PLUG, STRIDE } from "./doors.js";
import * as SH from "./shaders.js";

const G = GATE;
const FAR = 3.3;
/** Points drawn at most, from full detail down; one step down is remembered when a gate ran slowly. */
const POINTS = [2.1e6, 1.4e6, 0.9e6, 0.5e6] as const;

const WHITE: V3 = [1, 0.97, 0.92];
const after = (t: number, at: number, fall: number): number => (t < at ? 0 : Math.exp(-(t - at) / fall));

/** How far apart the doors are, 0 shut .. 1 off the screen. */
export function apart(t: number): number {
  if (t < G.slam) return 1 - (t / G.slam) ** 2.4;
  const back = 0.012 * Math.sin((t - G.slam) * 40) * Math.exp(-(t - G.slam) * 14);
  if (t < G.open) return Math.max(0, back);
  const u = clamp((t - G.open) / (G.total - 0.06 - G.open));
  return u * u * (2.2 - 1.2 * u);
}
/** How far the plug's six wedges have drawn back, 0 shut .. 1. */
export const irisAt = (t: number): number => smooth(G.unlock + 0.02, G.open + 0.04, t);
/** Everything the gate measures on this shape of screen: its size against the height, and half the height in its own measure. */
export function fit(w: number, h: number): { s: number; up: number } {
  const s = Math.min(1, (w / h) * 1.3);
  return { s, up: 1 / s };
}

type Move = { p?: V3; rx?: number; ry?: number; rz?: number; k?: number };
function place({ p = [0, 0, 0], rx = 0, ry = 0, rz = 0, k = 1 }: Move): number[] {
  const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  // First about z, then x, then y.
  const m = [
    [c * e + d * b * f, -c * f + d * b * e, d * a],
    [a * f, a * e, -b],
    [-d * e + c * b * f, d * f + c * b * e, c * a],
  ];
  return [m[0]![0]! * k, m[1]![0]! * k, m[2]![0]! * k, 0, m[0]![1]! * k, m[1]![1]! * k, m[2]![1]! * k, 0, m[0]![2]! * k, m[1]![2]! * k, m[2]![2]! * k, 0, p[0], p[1], p[2], 1];
}

/** Where every part is at `t`; `up`: half the screen's height. */
export function moves(t: number, up: number): Move[] {
  const out: Move[] = [];
  const k = apart(t);
  const far = up + 0.42;
  const z = t < G.slam ? 0.55 * k : 0.35 * k;
  out[PART.top] = { p: [0, far * k, z], rx: 0.1 * k };
  out[PART.bottom] = { p: [0, -far * k, z], rx: -0.1 * k };
  // The plug comes from behind the viewer, turning, and drops into the collar.
  const come = 1 - clamp((t - 0.33) / (G.plug - 0.33));
  const near = (FAR * up + 0.3) * come ** 1.9;
  const pz = come > 0 ? near : 0.02 * Math.sin((t - G.plug) * 46) * Math.exp(-(t - G.plug) * 15);
  const turn = -2.6 * come ** 1.4;
  const iris = irisAt(t);
  const half = (y: number): number => (y > 0 ? 1 : -1) * far * k;
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU;
    // Drawn back into the collar, then carried off by its door.
    const r = 0.43 * iris;
    const y = Math.sin(a);
    out[PART.wedge + i] = { p: [Math.cos(a) * r, y * r + (t > G.open ? half(y || 1) : 0), pz - 0.13 * smooth(0, 0.35, iris) + (t > G.open ? z : 0)], rz: turn };
    // The bolts: out, thrust home as the lock closes, drawn again.
    const b = (i / 6) * TAU;
    const home = seg(t, G.lock - 0.05, G.lock) * (1 - smooth(G.unlock, G.unlock + 0.07, t));
    const by = i === 0 || i === 3 ? (i ? -1 : 1) : Math.sin(b);
    const br = 0.17 * (1 - home) + 0.004 * Math.sin((t - G.lock) * 60) * after(t, G.lock, 0.06);
    out[PART.bolt + i] = { p: [Math.cos(b) * br, Math.sin(b) * br + (t < G.slam || t > G.open ? half(by) : 0), 0.05 * (1 - home) + z] };
  }
  // The toothed ring rides on the plug, turns the lock, turns back and flies off past the viewer.
  const lockTurn = (Math.PI / 3) * (easeOut(seg(t, G.plug + 0.02, G.lock)) - smooth(G.unlock - 0.04, G.open, t));
  const go = clamp((t - G.open + 0.03) / 0.42);
  out[PART.ring] = { p: [0, 0, near * 1.08 + 3.6 * go ** 1.6], rz: turn * 0.6 + lockTurn, k: 1 + 0.9 * go };
  // The orbits tumble round the mark and settle into slow turning; at the end they whirl outwards.
  const on = easeOut(seg(t, G.plug - 0.12, G.lock + 0.06));
  const out1 = clamp((t - G.unlock - 0.04) / 0.34);
  const size = on * (1 + 1.6 * out1 ** 2);
  const whirl = 4.2 * (1 - on) + 5 * out1 ** 2;
  out[PART.orbitA] = { p: [0, 0, 0.42 + FAR * up * out1 ** 2], rx: 1.05 + whirl, ry: 0.42 + 0.35 * t, rz: 2.4 * t, k: Math.max(0.001, size * 0.86) };
  out[PART.orbitB] = { p: [0, 0, 0.42 + FAR * up * out1 ** 2], rx: -0.95 - whirl, ry: -0.5 - 0.3 * t, rz: -2.0 * t, k: Math.max(0.001, size * 0.86) };
  return out;
}

export interface GateScene {
  canvas: HTMLCanvasElement;
  /** A step of getting ready; true when it can play at once. */
  warm(): boolean;
  draw(t: number, w: number, h: number, acc: V3): void;
  /** The gate is over: the big pictures are let go of, and how fast it ran is remembered. */
  over(): void;
  readonly lost: boolean;
}

function create(soft: boolean): GateScene | undefined {
  const canvas = document.createElement("canvas");
  canvas.className = "gt-3d";
  canvas.setAttribute("aria-hidden", "true");
  const gl0 = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !soft });
  if (!gl0) return undefined;
  const gl: GL = gl0;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if ((!soft && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) || (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float"))) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return undefined;
  }
  gl.getExtension("OES_texture_float_linear");

  const solid = makeProg(gl, SH.SOLID_VS, SH.SOLID_FS, ["pos", "nrm", "emb"]);
  const shadow = makeProg(gl, SH.SHADOW_VS, SH.SHADOW_FS, ["pos", "nrm", "emb"]);
  const ribbon = makeProg(gl, SH.RIBBON_VS, SH.RIBBON_FS, ["pos", "st", "col"]);
  const dot0 = makeProg(gl, SH.DOT_VS, SH.DOT_FS, ["a", "b"]);
  const softer = makeProg(gl, QUAD_VS, SH.SOFT_FS);
  const wider = makeProg(gl, QUAD_VS, SH.WIDE_FS);
  const final = makeProg(gl, QUAD_VS, SH.FINAL_FS);
  const progs = [solid, shadow, ribbon, dot0, softer, wider, final];

  const SHADOW = 1024;
  const none = gl.createVertexArray()!;
  const quad = (): void => {
    gl.bindVertexArray(none);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const buffer = (data: Float32Array | number, parts: number[]) => {
    const vao = gl.createVertexArray()!;
    const buf = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    if (typeof data === "number") gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    else gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = parts.reduce((a, b) => a + b, 0) * 4;
    let o = 0;
    parts.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, o * 4);
      o += n;
    });
    gl.bindVertexArray(null);
    return { vao, buf };
  };
  const ribbons = new Ribbons();
  const dots = new Dots();
  let noise!: WebGLTexture;
  let shadowTex!: WebGLTexture;
  let shadowFb!: WebGLFramebuffer;
  let body!: { vao: WebGLVertexArrayObject; count: number };
  let ribbonBuf!: ReturnType<typeof buffer>;
  let dotBuf!: ReturnType<typeof buffer>;
  const steps = [
    () => {
      const b = buildGate();
      if (b.data.length !== b.count * STRIDE) throw new Error("gate: its triangles");
      body = { vao: buffer(b.data, [3, 3, 4]).vao, count: b.count };
    },
    () => {
      noise = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, noise);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePicture(256));
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      shadowTex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, shadowTex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      shadowFb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
      gl.drawBuffers([gl.NONE]);
      ribbonBuf = buffer(ribbons.data.byteLength, [3, 4, 3]);
      dotBuf = buffer(dots.data.byteLength, [4, 4]);
    },
  ];
  let step = 0;
  let tried = false;

  let size: { w: number; h: number; msFb: WebGLFramebuffer; msC: WebGLRenderbuffer; msD: WebGLRenderbuffer; hdr: Target; down: Target[]; up: Target[] } | undefined;
  function free(): void {
    if (!size) return;
    gl.deleteFramebuffer(size.msFb);
    gl.deleteRenderbuffer(size.msC);
    gl.deleteRenderbuffer(size.msD);
    for (const t of [size.hdr, ...size.down, ...size.up]) dropTarget(gl, t);
    size = undefined;
  }
  function targets(w: number, h: number): NonNullable<typeof size> {
    if (size && size.w === w && size.h === h) return size;
    free();
    const formats = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array | null;
    const samples = Math.min(4, formats?.[0] ?? 0);
    const store = (format: number): WebGLRenderbuffer => {
      const b = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, b);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
      return b;
    };
    const [msC, msD] = [store(gl.RGBA16F), store(gl.DEPTH_COMPONENT24)];
    const msFb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msC);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msD);
    const [down, up]: Target[][] = [[], []];
    for (let i = 1; i <= 5; i++) {
      down!.push(makeTarget(gl, Math.max(2, w >> i), Math.max(2, h >> i), "hdr"));
      if (i < 5) up!.push(makeTarget(gl, Math.max(2, w >> i), Math.max(2, h >> i), "hdr"));
    }
    return (size = { w, h, msFb, msC, msD, hdr: makeTarget(gl, w, h, "hdr"), down: down!, up: up! });
  }

  const u1 = (p: Prog, n: string, v: number) => gl.uniform1f(p.u(n), v);
  const u3 = (p: Prog, n: string, v: V3) => gl.uniform3f(p.u(n), v[0], v[1], v[2]);
  const m4 = (p: Prog, n: string, m: M4) => gl.uniformMatrix4fv(p.u(n), false, m);

  let level = 0;
  let late: number[] = [];
  let lastAt = 0;

  /** Sparks thrown when metal meets metal, light on its way along the edges. */
  function energy(t: number, up: number, s: number, acc: V3, k: number): { x: number; y: number } {
    const spark = (n: number, seed: number, t0: number, from: (R: () => number) => { p: V3; v: V3 }, life: number, g = 1.6): void => {
      const u0 = t - t0;
      if (u0 <= 0 || u0 > life) return;
      const R = rng(seed);
      for (let i = 0; i < n; i++) {
        const { p, v } = from(R);
        const lf = life * (0.35 + 0.65 * R());
        const z = R();
        const u = u0 / lf;
        if (u >= 1) continue;
        const at = (x: number): V3 => {
          const e = (1 - Math.exp(-2.6 * x)) / 2.6;
          return [p[0] + v[0] * e, p[1] + v[1] * e - g * x * x * 0.5, p[2] + v[2] * e];
        };
        const [a, b] = [at(u0), at(Math.max(0, u0 - 0.035))];
        const c = mix3(WHITE, z < 0.35 ? [1, 0.55, 0.2] : acc, Math.min(1, 0.25 + u * 1.3));
        const l = 9 * (1 - u) ** 2;
        ribbons.strip([b, a], () => 0.0045 + 0.004 * z, (h) => mul(c, l * (0.15 + 0.85 * h)), 0);
        if (i % 4 === 0) dots.add(a, 0.02 + 0.02 * z, c, l * 0.35, 1);
      }
    };
    // Along the zigzag where the doors meet.
    const wide = Math.min(3.6, up * 2.4);
    const zig = (x: number): number => {
      const W = Math.sqrt(3) * CELL;
      const f = (((x / W + 0.25) % 1) + 1) % 1;
      return (Math.abs(f - 0.5) * 2 - 0.5) * CELL * 0.5;
    };
    spark(Math.round(260 * k), 11, G.slam, (R) => {
      const x = (R() - 0.5) * 2 * wide;
      return { p: [x, zig(x), 0.02], v: [(R() - 0.5) * 2.2, (R() - 0.4) * 2.6, 0.6 + 3.2 * R()] };
    }, 0.6);
    spark(Math.round(300 * k), 23, G.plug, (R) => {
      const a = R() * TAU;
      const v = 1.4 + 4.6 * R();
      return { p: [Math.cos(a) * PLUG, Math.sin(a) * PLUG, 0.08], v: [Math.cos(a) * v, Math.sin(a) * v, 0.4 + 2.2 * R()] };
    }, 0.62);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      spark(Math.round(26 * k), 40 + i, G.lock, (R) => ({ p: [Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.12], v: [Math.cos(a) * 2 * R() + (R() - 0.5) * 2.4, Math.sin(a) * 2 * R() + (R() - 0.5) * 2.4, 0.5 + 1.6 * R()] }), 0.45);
    }
    // The light in the join, as it shuts and as it parts.
    const shut = after(t, G.slam, 0.16);
    const part = smooth(G.unlock + 0.04, G.open, t) * (1 - smooth(G.open + 0.06, G.open + 0.34, t));
    if (shut > 0.02 || part > 0.02) {
      const gap = (up + 0.42) * apart(t);
      for (const side of part > 0.02 ? [1, -1] : [1]) {
        const pts: V3[] = [];
        for (let i = 0; i <= 90; i++) {
          const x = lerp(-wide, wide, i / 90);
          pts.push([x, zig(x) + side * gap, 0.06]);
        }
        const run = shut > 0.02 ? (x: number) => Math.exp(-(((Math.abs(x - 0.5) * 2 - Math.min(1, (t - G.slam) / 0.16)) / 0.5) ** 2)) + 0.4 : () => 1;
        ribbons.strip(pts, () => 0.05 + 0.10 * part, (x) => mul(mix3(acc, WHITE, 0.35), (2.6 * shut + 2.2 * part) * run(x)), 1, 0.3 + side * 0.1, 1);
      }
    }
    // The mark lets go as light: motes that leave its lines and rush past the viewer.
    const u = t - G.unlock - 0.02;
    if (u > 0 && u < 0.62) {
      const R = rng(77);
      for (let i = 0; i < 420 * k; i++) {
        const e = Math.floor(R() * 6);
        const f = R();
        const c0 = (e / 6) * TAU;
        const c1 = ((e + 1) / 6) * TAU;
        const r0 = R() < 0.5 ? 0.345 : 0.2 * R();
        const x0 = lerp(Math.cos(c0), Math.cos(c1), f) * r0;
        const y0 = lerp(Math.sin(c0), Math.sin(c1), f) * r0;
        const [sp, tw, z] = [0.5 + R(), (R() - 0.5) * 3, R()];
        const at = (q: number): V3 => {
          const w = tw * q * q * 4;
          const r = 1 + 5.5 * q * q * sp;
          return [(x0 * Math.cos(w) - y0 * Math.sin(w)) * r, (x0 * Math.sin(w) + y0 * Math.cos(w)) * r, 0.1 + 6.4 * q * q * sp];
        };
        const [a, b] = [at(u), at(Math.max(0, u - 0.03))];
        if (a[2] > FAR / s - 0.25) continue;
        const l = 3.4 * Math.min(1, u * 14) * (1 - u / 0.62);
        ribbons.strip([b, a], () => 0.004 + 0.003 * z, (h) => mul(mix3(acc, WHITE, z * 0.7), l * (0.2 + h)), 0);
        if (i % 3 === 0) dots.add(a, 0.016 + 0.014 * z, acc, l * 0.6, 1);
      }
    }
    // Waves of light over the plates.
    for (const [t0, k0, sp] of [[G.plug, 1.4, 5.2], [G.lock, 0.9, 6.2]] as const) {
      const q = t - t0;
      if (q <= 0 || q > 0.5) continue;
      const r = PLUG + sp * q * (1 - q * 0.7);
      const pts = Array.from({ length: 73 }, (_, i): V3 => [Math.cos((i / 72) * TAU) * r, Math.sin((i / 72) * TAU) * r, 0.09]);
      ribbons.strip(pts, () => 0.05 + 0.16 * q, () => mul(acc, k0 * (1 - q / 0.5) ** 2), 1, 0.7, 1);
    }
    const hits: [number, number][] = [[G.slam, 0.02], [G.plug, 0.016], [G.lock, 0.007]];
    let [x, y] = [0, 0];
    for (const [t0, a] of hits) {
      const e = a * after(t, t0, 0.075);
      x += e * Math.sin((t - t0) * 83) * 0.7;
      y += e * Math.cos((t - t0) * 71);
    }
    return { x, y };
  }

  function render(t: number, pw: number, ph: number, ow: number, oh: number, acc: V3): void {
    const { s, up } = fit(ow, oh);
    const lite = level >= 2 ? 1 : 0;
    const Z = targets(pw, ph);
    ribbons.n = dots.n = 0;
    ribbons.eye = [0, 0, FAR / s];
    const quake = energy(t, up, s, acc, [1, 0.8, 0.6, 0.45][level]!);
    // A slow push in, and forward through the doors as they part.
    const dolly = (FAR / s) * (1 - 0.03 * smooth(G.slam, G.unlock, t) - 0.1 * smooth(G.unlock, G.total, t));
    const cam: Cam = { pos: [0, 0, dolly], r: [1, 0, 0], d: [0, -1, 0], f: [0, 0, -1], focal: (FAR / s) * s * ph * 0.5, cx: pw / 2 + quake.x * ph, cy: ph / 2 + quake.y * ph };
    const VP = viewProj(cam, pw, ph, 30);
    const M = new Float32Array(PARTS * 16);
    moves(t, up).forEach((q, i) => M.set(place(q), i * 16));

    // The shadows.
    const key = unit([-0.42, 0.62, 0.72] as V3);
    const sr = unit(cross(key, [0, 1, 0]));
    const su = cross(sr, key);
    const [kx, kz] = [1 / (up * 1.9 + 0.9), 1 / 9];
    const SM: M4 = new Float32Array([sr[0] * kx, su[0] * kx, -key[0] * kz, 0, sr[1] * kx, su[1] * kx, -key[1] * kz, 0, sr[2] * kx, su[2] * kx, -key[2] * kz, 0, 0, 0, 0, 1]);
    const motion = (p: Prog): void => {
      gl.uniformMatrix4fv(p.u("M[0]"), false, M);
      gl.uniform4f(p.u("beat"), t - G.slam, t - G.plug, t - G.lock, 0);
      u1(p, "swell", 1 - smooth(G.unlock, G.open, t));
    };
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clearDepth(1);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 3);
    gl.useProgram(shadow.p);
    m4(shadow, "SM", SM);
    motion(shadow);
    gl.bindVertexArray(body.vao);
    gl.drawArrays(gl.TRIANGLES, 0, body.count);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    // The doors.
    gl.bindFramebuffer(gl.FRAMEBUFFER, Z.msFb);
    gl.viewport(0, 0, pw, ph);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(solid.p);
    m4(solid, "VP", VP);
    m4(solid, "SM", SM);
    motion(solid);
    bindTex(gl, solid, "tN", 2, noise);
    bindTex(gl, solid, "tS", 4, shadowTex);
    u3(solid, "eye", cam.pos);
    u3(solid, "key", key);
    u3(solid, "acc", acc);
    u1(solid, "T", t);
    const mark = 0.16 + 0.84 * smooth(G.plug - 0.1, G.lock, t) + 1.1 * after(t, G.lock, 0.14) + 0.9 * smooth(G.unlock - 0.1, G.unlock + 0.06, t);
    u1(solid, "mark", mark * (1 - smooth(G.unlock + 0.04, G.open - 0.03, t)));
    u1(solid, "vein", t < G.plug ? 0.13 : 0.13 + 2.1 * (t - G.plug));
    u1(solid, "seam", after(t, G.slam, 0.2) + 0.35 * smooth(G.unlock, G.open, t));
    u1(solid, "iris", smooth(G.unlock - 0.02, G.unlock + 0.06, t));
    gl.uniform1i(solid.u("lite"), lite);
    const hub = 0.5 + 1.5 * smooth(G.plug - 0.1, G.lock, t) + 5 * after(t, G.plug, 0.12) + 3 * after(t, G.lock, 0.12);
    const lamps: [V3, number, V3][] = [
      [[0, 0, 0.75], 0.35, mul(acc, hub * 0.55)],
      [[0, 0, 0.3], 0.12, mul(mix3(acc, WHITE, 0.4), 6 * after(t, G.slam, 0.12) + 0.7 * smooth(G.unlock, G.open, t))],
      [[Math.cos(t * 5) * 0.7, Math.sin(t * 5) * 0.7, 0.4], 0.1, mul([1, 0.55, 0.16], 0.35 * smooth(G.plug, G.lock, t))],
    ];
    lamps.forEach(([p, r, c], i) => {
      gl.uniform4f(solid.u(`lamp[${i}]`), p[0], p[1], p[2], r);
      gl.uniform3f(solid.u(`lampC[${i}]`), ...c);
    });
    gl.bindVertexArray(body.vao);
    gl.drawArrays(gl.TRIANGLES, 0, body.count);

    // Light, added up; it leaves no door behind it.
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    gl.depthMask(false);
    const put = (p: Prog, b: { vao: WebGLVertexArrayObject; buf: WebGLBuffer }, data: Float32Array, n: number, stride: number, kind: number): void => {
      if (!n) return;
      gl.useProgram(p.p);
      m4(p, "VP", VP);
      u1(p, "T", t);
      u1(p, "H", cam.focal);
      bindTex(gl, p, "tN", 2, noise);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * stride);
      gl.bindVertexArray(b.vao);
      gl.drawArrays(kind, 0, n);
    };
    put(ribbon, ribbonBuf, ribbons.data, ribbons.n, 10, gl.TRIANGLES);
    put(dot0, dotBuf, dots.data, dots.n, 8, gl.POINTS);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, Z.msFb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, Z.hdr.fb);
    gl.blitFramebuffer(0, 0, pw, ph, 0, 0, pw, ph, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);

    // The light that spills over, and the finish.
    const into = (q: Target): void => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, q.fb);
      gl.viewport(0, 0, q.w, q.h);
    };
    gl.useProgram(softer.p);
    let from = Z.hdr;
    Z.down.forEach((q, i) => {
      into(q);
      bindTex(gl, softer, "t", 0, from.tex);
      gl.uniform2f(softer.u("px"), 1 / from.w, 1 / from.h);
      u1(softer, "first", i === 0 ? 1 : 0);
      quad();
      from = q;
    });
    gl.useProgram(wider.p);
    for (let i = Z.up.length - 1; i >= 0; i--) {
      const q = Z.up[i]!;
      into(q);
      bindTex(gl, wider, "t", 0, Z.down[i]!.tex);
      gl.uniform2f(wider.u("px"), 1 / q.w, 1 / q.h);
      u1(wider, "k", 1);
      quad();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const w = i === Z.up.length - 1 ? Z.down[i + 1]! : Z.up[i + 1]!;
      bindTex(gl, wider, "t", 0, w.tex);
      gl.uniform2f(wider.u("px"), 1 / w.w, 1 / w.h);
      u1(wider, "k", 0.92);
      quad();
      gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, ow, oh);
    gl.useProgram(final.p);
    bindTex(gl, final, "t", 0, Z.hdr.tex);
    bindTex(gl, final, "b", 1, Z.up[0]!.tex);
    gl.uniform2f(final.u("res"), ow, oh);
    u3(final, "flashCol", mix3(acc, WHITE, 0.5));
    u1(final, "flash", 0.5 * after(t, G.slam, 0.05) + 0.4 * after(t, G.plug, 0.05) + 0.3 * smooth(G.open - 0.08, G.open, t) * (1 - smooth(G.open, G.open + 0.2, t)));
    u1(final, "dark", 0.2);
    quad();
  }

  return {
    canvas,
    get lost() {
      return gl.isContextLost();
    },
    warm() {
      if (gl.isContextLost()) throw new Error("gate: the graphics were taken away");
      if (step < steps.length) {
        steps[step++]!();
        return false;
      }
      for (const p of progs) if (!progDone(gl, p, false)) return false;
      if (!tried) {
        // Some drivers finish their work only when a thing is first drawn: a tiny picture of every kind.
        canvas.width = canvas.height = 64;
        for (const t of [G.slam + 0.05, G.open]) render(t, 64, 64, 64, 64, [0.2, 0.7, 1]);
        free();
        tried = true;
      }
      return true;
    },
    draw(t, w, h, acc) {
      if (gl.isContextLost()) throw new Error("gate: the graphics were taken away");
      const now = performance.now();
      if (lastAt) late.push(now - lastAt);
      lastAt = now;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const full = Math.min(dpr, Math.sqrt((soft ? 0.36e6 : POINTS[level]!) / (w * h)));
      const [pw, ph] = [Math.max(16, Math.round(w * full)), Math.max(16, Math.round(h * full))];
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      render(t, pw, ph, pw, ph, acc);
      filmNow.note = `logo gate, level ${level + 1} of ${POINTS.length} · drawn ${pw} × ${ph}`;
      filmFrame(pw, ph);
    },
    over() {
      const mid = late.sort((a, b) => a - b)[late.length >> 1] ?? 0;
      // A display held at 30 pictures a second (33 ms) gains nothing from fewer points.
      if (!soft && late.length > 8 && mid > 37) level = Math.min(POINTS.length - 1, level + (mid > 70 ? 2 : 1));
      late = [];
      lastAt = 0;
      filmNow.note = "";
      canvas.remove();
      free();
    },
  };
}

let kept: GateScene | undefined;
let never = false;
let ready = false;
/** The one gate, made when first asked for; undefined where the first version plays (no fast graphics, the lighter films chosen). */
export function gateScene(): GateScene | undefined {
  const soft = readPref(SOFT) === "1";
  if (typeof document === "undefined" || (!soft && !wantsHighDetail())) return undefined;
  if (kept?.lost) {
    kept = undefined;
    ready = false;
  }
  if (!kept && !never) {
    kept = create(soft);
    never = !kept;
  }
  return kept;
}
/** It can play now. */
export const gateReady = (): boolean => ready && !!gateScene() && ready;
/** Something failed: the first version plays until the page is opened again. */
export function gateFailed(why: unknown): void {
  console.warn("The 3D logo gate cannot be drawn here; the first version plays instead.", why);
  kept?.canvas.remove();
  kept = undefined;
  never = true;
  ready = false;
}
/** Gets it ready a step at a time while nothing else is going on (`busy`). Returns how to stop. */
export function warmGate(busy: () => boolean): () => void {
  let timer = 0;
  const go = (): void => {
    if (busy()) return void (timer = window.setTimeout(go, 400));
    try {
      const g = gateScene();
      if (!g) return;
      ready = g.warm();
      if (!ready) timer = window.setTimeout(go, 50);
    } catch (e) {
      gateFailed(e);
    }
  };
  timer = window.setTimeout(go, 500);
  return () => clearTimeout(timer);
}
/** "110 231 255" as light. */
export const lightOf = (acc: string): V3 => {
  const c = acc.split(/[\s,]+/).map((x) => Math.pow((Number(x) || 0) / 255, 2.2)) as V3;
  return add(mul(c, 0.95), [0.004, 0.004, 0.004]);
};

