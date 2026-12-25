/**
 * The stage of the high-detail kills (designer 2026-12-25: "upgrading all other animations ... start with
 * Omega wins"): a WebGL2 canvas over the page on which the Field is a real board of thick tiles in space.
 * One stage is made and kept (`killStage`); the films (alpha.ts, beta.ts, gamma.ts) say where everything
 * is at a time and `render` draws it. Kept sharp and smooth as the intro and the outros are
 * (film/pace.ts, film/sharp.ts, outro/hd/kit.ts LEVELS). Looks only; no game data.
 */

import { readPref } from "../../briefing/prefs.js";
import { bindTex, dropTarget, makeProg, makeTarget, progDone, type GL, type Prog, type Target } from "../../briefing/styles/intro2/hd/gl.js";
import { noisePicture, viewProj, type Cam, type M4 } from "../../briefing/styles/intro2/hd/scene.js";
import { DOWN_FS, QUAD_VS, UP_FS } from "../../briefing/styles/intro2/hd/shaders.js";
import { add, cross, dot, mul, sub, unit, type V3 } from "../../briefing/styles/intro2/math3.js";
import { filmFrame, filmNow } from "../../film/FilmFps.js";
import { filmChoice, filmRan, knownLevel, wantsHighDetail } from "../../film/films.js";
import { createPace, type Pace } from "../../film/pace.js";
import { SHARP_FS } from "../../film/sharp.js";
import { Dots, LEVELS, noiseBlock, Ribbons, SOFT } from "../../outro/hd/kit.js";
import { GLOW_FS } from "../../outro/hd/shaders.js";
import * as SH from "./shaders.js";
import { STRIDE, type Build } from "./solid.js";

export type Q4 = readonly [number, number, number, number];
/** The most pieces of one film. */
export const MOST = 1024;
const SOFT_POINTS = 0.36e6;
const SHADOW = 1536;

/** Where every piece is and how it glows, for one picture. */
export class Table {
  data = new Float32Array(MOST * 16);
  /** Puts piece `id` (its middle `c`) at `c + d`, turned by `q`, `s` times its size; heat 0..1.5, eaten away 0..1, frost 0..1, `w`: the glow of lit parts. */
  set(id: number, c: V3, d: V3, q: Q4 = [0, 0, 0, 1], s = 1, heat = 0, gone = 0, frost = 0, w = 1, tall = 1): void {
    this.data.set([c[0], c[1], c[2], s, q[0], q[1], q[2], q[3], d[0], d[1], d[2], tall, heat, gone, frost, w], id * 16);
  }
}

/** Panels: flat things of light in space. */
export class Panels {
  data = new Float32Array(14 * 6 * 160);
  n = 0;
  /** A panel round `c`, `x` and `y` its half sides; `kind` and its numbers: shaders.ts PANEL_FS. */
  add(c: V3, x: V3, y: V3, kind: number, p1: number, p2: number, col: V3, k = 1, seed = 0): void {
    if (k <= 0.003 || (this.n + 6) * 14 > this.data.length) return;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      this.data.set([c[0] + x[0] * u + y[0] * v, c[1] + x[1] * u + y[1] * v, c[2] + x[2] * u + y[2] * v, u, v, 0, 0, kind, p1, p2, seed, col[0] * k, col[1] * k, col[2] * k], this.n * 14);
      this.n++;
    }
  }
}

export interface Volume {
  c: V3;
  r: number;
  /** How eaten away 0..1, heat, thickness; kind: 0 fire and smoke, 1 mist lying low, 2 whirl. */
  gone: number;
  heat: number;
  thick: number;
  kind?: 0 | 1 | 2;
  stretch?: V3;
  /** How far its texture has risen. */
  rise?: number;
  tint: V3;
  smoke: V3;
}

/** The light and the finish of one picture. */
export interface Look {
  /** 0: exactly the game's own board; 1: the film's light. */
  real: number;
  key: V3;
  keyCol: V3;
  env: number;
  envTint: V3;
  /** The Omega's light: its veins, how strong, the cracks (0..1.5), the rim. */
  veinCol: V3;
  veins: number;
  crack: number;
  rim: number;
  heatCol: V3;
  scan?: { n: V3; d: number; on: number; col: V3 };
  emerge: number;
  scorch: V3 & { length: 3 };
  scorchK: number;
  scorchHeat: number;
  /** The light of the sectors' edges (film.ts board: `edge`), and what it turns into (`gold`). */
  edge: V3;
  edgeB: V3;
  /** How far round the middle shadows fall. */
  cover: number;
  /** Frost creeping over the board from the middle (world lengths). */
  frost: number;
  lamps: { p: V3; r: number; col: V3 }[];
  vols: Volume[];
  /** Exposure, darkened corners, how cold the picture is. */
  open: number;
  vig: number;
  cold: number;
  /** A flash of light round `eye`, a wave of bent air (its radius on the screen) round it. */
  eye: V3;
  flash: number;
  flashCol: V3;
  ripple: number;
  rippleK: number;
  shake: number;
  rays: number;
  rayCol: V3;
  /** A black hole: its middle and radius in the world, how strong. */
  hole?: { p: V3; r: number; k: number };
  sky: number;
}

/** The pictures of the board: the canvas and where world (x, z) lies on it: u = x * k + u0, v = z * k2 + v0. */
export interface BoardPicture {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  at: [number, number, number, number];
}

export interface Model {
  vao: WebGLVertexArrayObject;
  buf: WebGLBuffer;
  count: number;
  pieces: number;
}

export interface KillStage {
  canvas: HTMLCanvasElement;
  table: Table;
  ribbons: Ribbons;
  dots: Dots;
  smoke: Dots;
  panels: Panels;
  /** The share of particles to draw. */
  readonly quality: number;
  warm(wait: boolean): boolean;
  model(b: Build): Model;
  drop(m: Model): void;
  /** The board as it is after the kill, and the unit's own tile as it was before. */
  pictures(board: BoardPicture, before: BoardPicture): void;
  /** Starts a film: how finely to draw is learnt anew. */
  start(): void;
  over(): void;
  /** Starts a picture (points, dots, panels are put down after this). */
  clear(cam: V3): void;
  /** Draws what was put down: `w` x `h` CSS pixels. Throws when this device is too slow for it. */
  render(m: Model, cam: Cam, w: number, h: number, t: number, l: Look, pre: { id: number; k: number }): void;
  /** Where a point of the world lies on the picture (0..1, y up). */
  onScreen(p: V3): [number, number];
  dispose(): void;
  readonly lost: boolean;
}

const m4 = (gl: GL, p: Prog, n: string, m: M4) => gl.uniformMatrix4fv(p.u(n), false, m);

function create(soft: boolean): KillStage | undefined {
  if (typeof document === "undefined") return undefined;
  const canvas = document.createElement("canvas");
  canvas.className = "cb-kill3d";
  canvas.setAttribute("aria-hidden", "true");
  const gl0 = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !soft });
  if (!gl0) return undefined;
  const gl: GL = gl0;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  const drop = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
  if (!soft && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) return void drop();
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return void drop();
  gl.getExtension("OES_texture_float_linear");

  const P: Record<string, Prog> = {};
  const prog = (name: string, vs: string, fs: string, attribs: string[] = []) => (P[name] = makeProg(gl, vs, fs, attribs));
  prog("env", QUAD_VS, SH.ENV_FS);
  prog("sky", QUAD_VS, SH.SKY_FS);
  prog("solid", SH.SOLID_VS, SH.SOLID_FS, SH.SOLID_ATTRIBS);
  prog("shadow", SH.SHADOW_VS, SH.SHADOW_FS, SH.SOLID_ATTRIBS);
  prog("vol", QUAD_VS, SH.VOL_FS);
  prog("merge", QUAD_VS, SH.MERGE_FS);
  prog("ribbon", SH.RIBBON_VS, SH.RIBBON_FS, ["pos", "st", "col"]);
  prog("dot", SH.DOT_VS, SH.DOT_FS, ["a", "b"]);
  prog("smoke", SH.SMOKE_VS, SH.SMOKE_FS, ["a", "b"]);
  prog("panel", SH.PANEL_VS, SH.PANEL_FS, ["pos", "st", "par", "col"]);
  prog("down", QUAD_VS, DOWN_FS);
  prog("up", QUAD_VS, UP_FS);
  prog("glow", QUAD_VS, GLOW_FS);
  prog("final", QUAD_VS, SH.FINAL_FS);
  prog("sharp", QUAD_VS, SHARP_FS);

  const none = gl.createVertexArray()!;
  const quad = () => {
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

  const table = new Table();
  const ribbons = new Ribbons();
  const dots = new Dots();
  const smoke = new Dots();
  const panels = new Panels();
  let noise!: WebGLTexture;
  let block!: WebGLTexture;
  let env!: Target;
  let bones!: WebGLTexture;
  let shadowTex!: WebGLTexture;
  let shadowFb!: WebGLFramebuffer;
  let ribbonBuf!: ReturnType<typeof buffer>;
  let dotBuf!: ReturnType<typeof buffer>;
  let panelBuf!: ReturnType<typeof buffer>;
  const top: { board?: WebGLTexture; before?: WebGLTexture; at: BoardPicture["at"]; atB: BoardPicture["at"] } = { at: [0, 0, 0, 0], atB: [0, 0, 0, 0] };

  function noises(): void {
    noise = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, noise);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePicture(256));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    bones = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, bones);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 4, MOST);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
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
    panelBuf = buffer(panels.data.byteLength, [3, 4, 4, 3]);
  }
  function space(): void {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    block = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, block);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 64, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseBlock(64));
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  let envDone = false;
  function paintSpace(): void {
    env = makeTarget(gl, 1024, 512, "hdr", true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, env.fb);
    gl.viewport(0, 0, 1024, 512);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(P.env!.p);
    bindTex(gl, P.env!, "tV", 1, block, gl.TEXTURE_3D);
    quad();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, env.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    envDone = true;
  }

  let size: { w: number; h: number; msFb: WebGLFramebuffer; msC: WebGLRenderbuffer; msD: WebGLRenderbuffer; base: Target; hdr: Target; vol: Target; ldr: Target; glow: Target; down: Target[]; up: Target[] } | undefined;
  function free(): void {
    if (!size) return;
    gl.deleteFramebuffer(size.msFb);
    gl.deleteRenderbuffer(size.msC);
    gl.deleteRenderbuffer(size.msD);
    for (const t of [size.base, size.hdr, size.vol, size.ldr, size.glow, ...size.down, ...size.up]) dropTarget(gl, t);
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
    const msC = store(gl.RGBA16F);
    const msD = store(gl.DEPTH_COMPONENT24);
    const msFb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msC);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msD);
    const down: Target[] = [];
    const up: Target[] = [];
    for (let i = 1; i <= 6; i++) {
      down.push(makeTarget(gl, Math.max(2, w >> i), Math.max(2, h >> i), "hdr"));
      if (i < 6) up.push(makeTarget(gl, Math.max(2, w >> i), Math.max(2, h >> i), "hdr"));
    }
    const base = makeTarget(gl, w, h, "hdr");
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    return (size = { w, h, msFb, msC, msD, base, hdr: makeTarget(gl, w, h, "hdr"), vol: makeTarget(gl, Math.max(2, w >> 1), Math.max(2, h >> 1), "hdr"), ldr: makeTarget(gl, w, h, "rgba8"), glow: makeTarget(gl, Math.max(2, w >> 2), Math.max(2, h >> 2), "hdr"), down, up });
  }

  const u3 = (p: Prog, n: string, v: V3) => gl.uniform3f(p.u(n), v[0], v[1], v[2]);
  const u1 = (p: Prog, n: string, v: number) => gl.uniform1f(p.u(n), v);
  const u4 = (p: Prog, n: string, a: number, b: number, c: number, d: number) => gl.uniform4f(p.u(n), a, b, c, d);

  let pace: Pace = createPace(LEVELS.length, knownLevel());
  let running = false;
  let lastWall = 0;
  let lastT = 0;
  let shown = 0;
  function keepPace(t: number): void {
    const at = performance.now();
    const wall = at - lastWall;
    const film = (t - lastT) * 1000;
    lastWall = at;
    lastT = t;
    if (soft || film <= 0 || film > wall * 3 + 30) return;
    pace.note(wall);
    if (pace.slow === "now" && filmChoice() !== "high") throw new Error("kill film: this device is too slow for it");
  }

  let VP: M4 = new Float32Array(16);
  const steps = [noises, space];
  let step = 0;
  const picture = (old: WebGLTexture | undefined, c: BoardPicture["canvas"]): WebGLTexture => {
    if (old) gl.deleteTexture(old);
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c as HTMLCanvasElement);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return tex;
  };

  const stage: KillStage = {
    canvas,
    table,
    ribbons,
    dots,
    smoke,
    panels,
    get quality() {
      return soft ? 1 : LEVELS[pace.level]!.quality;
    },
    get lost() {
      return gl.isContextLost();
    },
    warm(wait) {
      if (gl.isContextLost()) throw new Error("kill film: the graphics were taken away");
      while (step < steps.length) {
        steps[step++]!();
        if (!wait) return false;
      }
      for (const k of Object.keys(P)) if (!progDone(gl, P[k]!, wait)) return false;
      if (!envDone) paintSpace();
      return true;
    },
    model(b) {
      if (b.pieces.length > MOST) throw new Error(`kill film: ${b.pieces.length} pieces`);
      const { vao, buf } = buffer(new Float32Array(b.data), [3, 3, 3]);
      return { vao, buf, count: b.data.length / STRIDE, pieces: b.pieces.length };
    },
    drop(m) {
      gl.deleteBuffer(m.buf);
      gl.deleteVertexArray(m.vao);
    },
    pictures(board, before) {
      top.board = picture(top.board, board.canvas);
      top.before = picture(top.before, before.canvas);
      top.at = board.at;
      top.atB = before.at;
    },
    start() {
      pace = createPace(LEVELS.length, knownLevel());
      running = true;
      shown = 0;
      lastT = 0;
      lastWall = performance.now();
    },
    over() {
      if (!running) return;
      running = false;
      filmNow.note = "";
      if (!soft && shown > 60) filmRan(pace);
      canvas.remove();
      // The big pictures are let go of until the next kill; the programs stay.
      free();
    },
    clear(eye) {
      ribbons.n = dots.n = smoke.n = panels.n = 0;
      ribbons.eye = eye;
    },
    onScreen(p) {
      const w = VP[3]! * p[0] + VP[7]! * p[1] + VP[11]! * p[2] + VP[15]!;
      return [((VP[0]! * p[0] + VP[4]! * p[1] + VP[8]! * p[2] + VP[12]!) / w) * 0.5 + 0.5, ((VP[1]! * p[0] + VP[5]! * p[1] + VP[9]! * p[2] + VP[13]!) / w) * 0.5 + 0.5];
    },
    render(m, cam, w, h, t, l, pre) {
      if (gl.isContextLost()) throw new Error("kill film: the graphics were taken away");
      keepPace(t);
      shown++;
      const { points, lite } = LEVELS[pace.level]!;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const [ow, oh] = [Math.max(16, Math.round(w * dpr)), Math.max(16, Math.round(h * dpr))];
      if (canvas.width !== ow || canvas.height !== oh) {
        canvas.width = ow;
        canvas.height = oh;
      }
      const full = Math.min(dpr, Math.sqrt((soft ? SOFT_POINTS : points) / (w * h)));
      const [pw, ph] = [Math.max(16, Math.round(w * full)), Math.max(16, Math.round(h * full))];
      filmNow.note = `high detail, level ${pace.level + 1} of ${LEVELS.length} · drawn ${pw} × ${ph} · shown ${ow} × ${oh}`;
      filmFrame(ow, oh);
      const c: Cam = { ...cam, focal: cam.focal * full, cx: cam.cx * full, cy: cam.cy * full };
      VP = viewProj(c, pw, ph, 120);
      const lens: [number, number, number, number] = [pw / c.focal, -c.cx / c.focal, ph / c.focal, -c.cy / c.focal];
      const Z = targets(pw, ph);

      // Where every piece is.
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bones);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, m.pieces, gl.RGBA, gl.FLOAT, table.data, 0);

      // 1. The shadows.
      const sr = unit(cross(l.key, Math.abs(l.key[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]));
      const su = cross(sr, l.key);
      const C: V3 = [0, 0.6, 0];
      const [kx, kz] = [1 / l.cover, 1 / (l.cover * 1.75)];
      const SM = new Float32Array([sr[0] * kx, su[0] * kx, -l.key[0] * kz, 0, sr[1] * kx, su[1] * kx, -l.key[1] * kz, 0, sr[2] * kx, su[2] * kx, -l.key[2] * kz, 0, -dot(sr, C) * kx, -dot(su, C) * kx, dot(l.key, C) * kz, 1]);
      const gone = (p: Prog) => {
        u4(p, "scan", l.scan?.n[0] ?? 0, l.scan?.n[1] ?? 0, l.scan?.n[2] ?? 0, l.scan?.d ?? 0);
        u1(p, "scanOn", l.scan?.on ?? 0);
        u1(p, "emerge", l.emerge);
        bindTex(gl, p, "tN", 2, noise);
        bindTex(gl, p, "tB", 0, bones);
      };
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.clearDepth(1);
      // Never read a picture while drawing into it.
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFb);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      if (l.real > 0) {
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.5, 3);
        gl.useProgram(P.shadow!.p);
        m4(gl, P.shadow!, "SM", SM);
        gone(P.shadow!);
        gl.bindVertexArray(m.vao);
        gl.drawArrays(gl.TRIANGLES, 0, m.count);
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }

      // 2. Space and everything solid; how far away each point is stays in the fourth number.
      gl.bindFramebuffer(gl.FRAMEBUFFER, Z.msFb);
      gl.viewport(0, 0, pw, ph);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      const S = P.sky!;
      gl.useProgram(S.p);
      bindTex(gl, S, "tE", 1, env.tex);
      const eyes = (p: Prog) => {
        u3(p, "eye", cam.pos);
        u3(p, "cr", cam.r);
        u3(p, "cd", cam.d);
        u3(p, "cf", cam.f);
        u4(p, "lens", ...lens);
        u1(p, "T", t);
      };
      eyes(S);
      u1(S, "k", l.sky * l.real);
      quad();
      gl.enable(gl.DEPTH_TEST);
      const X = P.solid!;
      gl.useProgram(X.p);
      m4(gl, X, "VP", VP);
      m4(gl, X, "SM", SM);
      gone(X);
      bindTex(gl, X, "tE", 1, env.tex);
      bindTex(gl, X, "tS", 4, shadowTex);
      bindTex(gl, X, "tTop", 5, top.board!);
      bindTex(gl, X, "tPre", 6, top.before!);
      u4(X, "uvT", ...top.at);
      u4(X, "uvP", ...top.atB);
      gl.uniform1i(X.u("preId"), pre.id);
      u1(X, "pre", pre.k);
      u3(X, "eye", cam.pos);
      u3(X, "cf", cam.f);
      u3(X, "key", l.key);
      u3(X, "keyCol", l.keyCol);
      u3(X, "envTint", l.envTint);
      u1(X, "envK", l.env);
      u3(X, "veinCol", l.veinCol);
      u1(X, "veins", l.veins);
      u1(X, "crack", l.crack);
      u1(X, "rimK", l.rim);
      u3(X, "heatCol", l.heatCol);
      u3(X, "scanCol", l.scan?.col ?? [0, 0, 0]);
      u1(X, "real", l.real);
      u1(X, "T", t);
      u1(X, "frostG", l.frost);
      u3(X, "edgeA", l.edge);
      u3(X, "edgeB", l.edgeB);
      gl.uniform1i(X.u("lite"), lite);
      u4(X, "blob", 0, 0, 0.75, pre.k * 0.55 * l.real);
      u4(X, "scorch", l.scorch[0], l.scorch[1], Math.max(0.01, l.scorch[2]), l.scorchK);
      for (let i = 0; i < 5; i++) {
        const q = l.lamps[i];
        u4(X, `lampP[${i}]`, q?.p[0] ?? 0, q?.p[1] ?? 0, q?.p[2] ?? 0, q ? q.r : 0);
        gl.uniform3f(X.u(`lampC[${i}]`), q?.col[0] ?? 0, q?.col[1] ?? 0, q?.col[2] ?? 0);
      }
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, Z.msFb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, Z.base.fb);
      gl.blitFramebuffer(0, 0, pw, ph, 0, 0, pw, ph, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      const into = (q: Target) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, q.fb);
        gl.viewport(0, 0, q.w, q.h);
      };

      // 3. Gas.
      const vols = l.vols.filter((v) => v.thick > 0.01 && v.r > 0.01).slice(0, 3);
      into(Z.vol);
      if (vols.length) {
        const V = P.vol!;
        gl.useProgram(V.p);
        eyes(V);
        bindTex(gl, V, "tV", 1, block, gl.TEXTURE_3D);
        bindTex(gl, V, "tD", 0, Z.base.tex);
        u3(V, "key", l.key);
        u3(V, "keyCol", l.keyCol);
        gl.uniform1i(V.u("nv"), vols.length);
        gl.uniform1i(V.u("steps"), lite ? 14 : 22);
        vols.forEach((v, i) => {
          u4(V, `vC[${i}]`, v.c[0], v.c[1], v.c[2], v.r);
          u4(V, `vA[${i}]`, v.gone, v.heat, v.thick, v.kind ?? 0);
          const s = v.stretch ?? [1, 1, 1];
          u4(V, `vS[${i}]`, s[0], s[1], s[2], v.rise ?? 0);
          u3(V, `vT[${i}]`, v.tint);
          u3(V, `vG[${i}]`, v.smoke);
        });
        quad();
      } else {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      into(Z.hdr);
      gl.useProgram(P.merge!.p);
      bindTex(gl, P.merge!, "t", 0, Z.base.tex);
      bindTex(gl, P.merge!, "v", 1, Z.vol.tex);
      quad();

      // 4. Smoke puffs, then everything made of light, added up.
      gl.enable(gl.BLEND);
      const put = (p: Prog, b: { vao: WebGLVertexArrayObject; buf: WebGLBuffer }, data: Float32Array, n: number, stride: number, kind: number) => {
        if (!n) return;
        gl.useProgram(p.p);
        m4(gl, p, "VP", VP);
        u1(p, "T", t);
        u1(p, "H", c.focal);
        bindTex(gl, p, "tD", 0, Z.base.tex);
        bindTex(gl, p, "tN", 2, noise);
        gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * stride);
        gl.bindVertexArray(b.vao);
        gl.drawArrays(kind, 0, n);
      };
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      put(P.smoke!, dotBuf, smoke.data, smoke.n, 8, gl.POINTS);
      gl.blendFunc(gl.ONE, gl.ONE);
      put(P.panel!, panelBuf, panels.data, panels.n, 14, gl.TRIANGLES);
      put(P.ribbon!, ribbonBuf, ribbons.data, ribbons.n, 10, gl.TRIANGLES);
      put(P.dot!, dotBuf, dots.data, dots.n, 8, gl.POINTS);
      gl.disable(gl.BLEND);

      // 5. The light that spills over, the finish, the screen.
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
      const U = P.up!;
      gl.useProgram(U.p);
      for (let i = Z.up.length - 1; i >= 0; i--) {
        const q = Z.up[i]!;
        into(q);
        bindTex(gl, U, "t", 0, Z.down[i]!.tex);
        gl.uniform2f(U.u("px"), 1 / q.w, 1 / q.h);
        u1(U, "k", 1);
        quad();
        gl.enable(gl.BLEND);
        const wide = i === Z.up.length - 1 ? Z.down[i + 1]! : Z.up[i + 1]!;
        bindTex(gl, U, "t", 0, wide.tex);
        gl.uniform2f(U.u("px"), 1 / wide.w, 1 / wide.h);
        u1(U, "k", 0.92);
        quad();
        gl.disable(gl.BLEND);
      }
      const eye = stage.onScreen(l.eye);
      const G = P.glow!;
      into(Z.glow);
      gl.useProgram(G.p);
      bindTex(gl, G, "b2", 2, Z.down[2]!.tex);
      gl.uniform2f(G.u("res"), pw, ph);
      gl.uniform2f(G.u("eyeUV"), ...eye);
      u3(G, "rayCol", l.rayCol);
      u1(G, "rays", lite ? l.rays * 0.7 : l.rays);
      quad();
      into(Z.ldr);
      const F = P.final!;
      gl.useProgram(F.p);
      bindTex(gl, F, "t", 0, Z.hdr.tex);
      bindTex(gl, F, "b1", 1, Z.up[0]!.tex);
      bindTex(gl, F, "gw", 2, Z.glow.tex);
      gl.uniform2f(F.u("res"), pw, ph);
      gl.uniform2f(F.u("eyeUV"), ...eye);
      u3(F, "flashCol", l.flashCol);
      u1(F, "flash", l.flash);
      u1(F, "shake", l.shake);
      u1(F, "open", l.open);
      u1(F, "ripple", l.ripple);
      u1(F, "rippleK", l.rippleK);
      u1(F, "vig", l.vig);
      u1(F, "real", l.real);
      u1(F, "cold", l.cold);
      u3(F, "tint", l.veinCol);
      if (l.hole && l.hole.k > 0) {
        const at = stage.onScreen(l.hole.p);
        const away = Math.max(0.2, dot(sub(l.hole.p, cam.pos), cam.f));
        u4(F, "hole", at[0], at[1], (l.hole.r * c.focal) / away / ph, l.hole.k);
      } else u4(F, "hole", 0, 0, 0, 0);
      quad();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, ow, oh);
      const Y = P.sharp!;
      gl.useProgram(Y.p);
      bindTex(gl, Y, "t", 0, Z.ldr.tex);
      gl.uniform2f(Y.u("src"), pw, ph);
      gl.uniform2f(Y.u("out0"), ow, oh);
      u1(Y, "T", t);
      quad();
    },
    dispose() {
      canvas.remove();
      drop();
    },
  };
  return stage;
}

let kept: KillStage | undefined;
let never = false;
/** The one stage, made when first asked for; undefined where the lighter kills play (no fast graphics, or chosen so). */
export function killStage(): KillStage | undefined {
  const soft = readPref(SOFT) === "1";
  if (!soft && !wantsHighDetail()) return undefined;
  if (kept?.lost) kept = undefined;
  if (!kept && !never) {
    kept = create(soft);
    never = !kept;
  }
  return kept;
}
/** Something failed: the lighter kills play until the page is opened again. */
export function giveUp(why: unknown): void {
  console.warn("The high-detail kill cannot be drawn here; the first version plays instead.", why);
  kept?.dispose();
  kept = undefined;
  never = true;
}

/** A camera at `el` above and `az` round the place it looks at (0: from the player's side), degrees; `far` away. */
export function cameraAt(look: V3, az: number, el: number, far: number, roll: number, focal: number, cx: number, cy: number): Cam {
  const D = Math.PI / 180;
  const [a, e, o] = [az * D, el * D, roll * D];
  const back: V3 = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
  const f = mul(back, -1);
  const r0: V3 = [Math.cos(a), 0, -Math.sin(a)];
  const d0 = cross(f, r0);
  const r = add(mul(r0, Math.cos(o)), mul(d0, Math.sin(o)));
  const d = add(mul(d0, Math.cos(o)), mul(r0, -Math.sin(o)));
  return { pos: add(look, mul(back, far)), r, d, f, focal, cx, cy };
}
