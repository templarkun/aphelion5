/**
 * The stage of the gameplay effects (designer 2026-12-25: "continue with gameplay effects ... unit
 * triggers, unit interaction, then all available attacks"): one see-through WebGL2 canvas over the whole
 * page, so an effect can start on a Bay button and end on the Field. Kept for the whole game, hidden
 * and doing nothing while no effect plays.
 *
 * Each frame of the Field (FieldView.tsx `frame`): `open()`, then the steps that play (anim.ts) put down
 * what they show (`bit`, `slab`), then `show()` draws it all in one go. What only lingers (smoke, embers)
 * is handed to `loose`: it goes on by itself on its own clock and the game does not wait for it.
 *
 * An iPad must stay cool over a long game: every soft thing is one instanced patch, only the part of the
 * page that is touched is drawn, there are never more than MOST_POINTS points, and fewer when pictures come late.
 * Where it cannot be drawn (no graphics card, "Light" films chosen, a failure) `battle()` is undefined and
 * the effects' first versions play (weapons.ts, eventFx.ts, revealFx.ts). Looks only; no game data.
 */

import { readPref } from "../briefing/prefs.js";
import { bindTex, dropTarget, makeProg, makeTarget, progDone, type GL, type Prog, type Target } from "../briefing/styles/intro2/hd/gl.js";
import { noisePicture } from "../briefing/styles/intro2/hd/scene.js";
import { features } from "../features.js";
import { filmChoice } from "../film/films.js";
import { speedFactor } from "../motion.js";
import * as SH from "./shaders.js";
import { fxNow } from "./clock.js";
import { type SlabMesh, SLAB_STRIDE, slabMesh } from "./slab.js";

export type Rgb = readonly [number, number, number];
export type Quat = readonly [number, number, number, number];
export type Kind = keyof typeof SH.K;

/** A picture for a plate: where the tile (2 sizes wide and high) lies in it. */
export interface Pic {
  tex: WebGLTexture;
  rect: [number, number, number, number];
}
export interface Piece {
  /** Moved from its own place, in tile sizes; z towards the player. */
  d: readonly [number, number, number];
  q: Quat;
  s?: number;
  heat?: number;
  fade?: number;
}
export interface Slab {
  x: number;
  y: number;
  size: number;
  /** 0 whole, 1..PATTERNS broken. */
  pattern: number;
  top: Pic;
  back?: Pic | undefined;
  piece: (i: number, mid: readonly [number, number]) => Piece;
  glow?: Rgb;
  side?: Rgb;
  /** Eaten away 0..1. */
  burn?: number;
  flash?: number;
  fade?: number;
  seed?: number;
  /** A light near it: place in tile sizes from its middle, colour. */
  lamp?: { p: readonly [number, number, number]; c: Rgb };
}
export interface BitOpts {
  rot?: number;
  seed?: number;
  t?: number;
  /** How much it covers what is behind it (0: light only). */
  a?: number;
  p?: readonly number[];
  /** Stands up although its kind lies on the board. */
  up?: boolean;
}
/** Kinds that lie on the board (and lean with it, tilt.ts). */
const LIES = new Set<Kind>(["ring", "hex", "skirt", "crack", "whirl", "gear"]);
/** Which of the three sheets a patch lies on: under the plates, over them, or light on top of all. */
export type Sheet = "under" | "over" | "light";

export const PATTERNS = 4;
const MOST_POINTS = 2.6e6;
const LEVELS = [1, 0.72, 0.5];
/** Numbers a patch, patches a sheet. */
const STRIDE = 16;
const MOST_BITS = 3000;
/** How bright all light is. */
const GAIN = 0.72;

class Sheetful {
  data = new Float32Array(STRIDE * MOST_BITS);
  n = 0;
}

export class Battle {
  readonly canvas = document.createElement("canvas");
  private gl: GL;
  private bits: Prog;
  private slabs: Prog;
  private bright: Prog;
  private blur: Prog;
  private lay: Prog;
  private noise: WebGLTexture;
  private blank: WebGLTexture;
  private quad: WebGLVertexArrayObject;
  private bitVao: WebGLVertexArrayObject;
  private bitBuf: WebGLBuffer;
  private meshes = new Map<string, SlabMesh & { vao: WebGLVertexArrayObject }>();
  private target: Target | undefined;
  private depth: WebGLRenderbuffer | undefined;
  private soft: Target[] = [];
  private sheets: Record<Sheet, Sheetful> = { under: new Sheetful(), over: new Sheetful(), light: new Sheetful() };
  private plates: Slab[] = [];
  private box = [1e9, 1e9, -1e9, -1e9];
  private was: number[] | undefined;
  private wandering: { t0: number; s: number; draw: (t: number) => void; keep: boolean }[] = [];
  /** When the Field last drew on it, and whether the stage draws by itself meanwhile (`pump`). */
  private fieldAt = -1e9;
  private alone = false;
  private raf = 0;
  private level = 0;
  private late = 0;
  private lastAt = 0;
  private ready = false;
  lost = false;
  /** The board's angle now, in radians (tilt.ts). */
  tilt = 0;
  /** Seconds, for what flickers and streams. */
  now = 0;

  constructor(gl: GL, canvas: HTMLCanvasElement) {
    this.gl = gl;
    this.canvas = canvas;
    canvas.className = "battle-fx";
    canvas.style.display = "none";
    canvas.setAttribute("aria-hidden", "true");
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
      canvas.remove();
      if (one === this) one = undefined;
    });
    gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float");
    this.bits = makeProg(gl, SH.BIT_VS, SH.BIT_FS);
    this.slabs = makeProg(gl, SH.SLAB_VS, SH.SLAB_FS);
    this.bright = makeProg(gl, SH.QUAD_VS, SH.BRIGHT_FS);
    this.blur = makeProg(gl, SH.QUAD_VS, SH.BLUR_FS);
    this.lay = makeProg(gl, SH.QUAD_VS, SH.LAY_FS);
    this.noise = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePicture(256));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.blank = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.quad = gl.createVertexArray()!;
    this.bitVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.bitVao);
    const corner = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corner);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.bitBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bitBuf);
    gl.bufferData(gl.ARRAY_BUFFER, STRIDE * 4 * MOST_BITS, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }
    gl.bindVertexArray(null);
    document.body.append(canvas);
  }

  /** True once the shaders are there. `wait`: hold everything until they are. */
  warm(wait: boolean): boolean {
    if (this.ready) return true;
    for (const p of [this.bits, this.slabs, this.bright, this.blur, this.lay]) if (!progDone(this.gl, p, wait)) return false;
    return (this.ready = true);
  }

  // -- What a frame shows ---------------------------------------------------

  open(own = false): void {
    if (!own) {
      this.fieldAt = performance.now();
      this.alone = false;
    }
    for (const s of Object.values(this.sheets)) s.n = 0;
    this.plates = [];
    this.box = [1e9, 1e9, -1e9, -1e9];
    this.now = (fxNow() / 1000) % 600;
  }

  /** One patch: its middle and half sides in CSS px of the page. */
  bit(sheet: Sheet, kind: Kind, x: number, y: number, hx: number, hy: number, c: Rgb, k = 1, o: BitOpts = {}): void {
    const s = this.sheets[sheet];
    if (s.n >= MOST_BITS || !(k > 0.002) || !(hx > 0) || !(hy > 0)) return;
    const p = o.p;
    if (sheet === "light") k *= GAIN;
    const i = s.n++ * STRIDE;
    const d = s.data;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = hx;
    d[i + 3] = hy;
    d[i + 4] = o.rot ?? 0;
    d[i + 5] = SH.K[kind] + (sheet === "under" || (LIES.has(kind) && !o.up) ? 100 : 0);
    d[i + 6] = o.seed ?? 0;
    d[i + 7] = o.t ?? 0;
    // Things that cover fade by their cover, light by its strength.
    const solid = kind === "smoke" || kind === "skirt" || kind === "chip" || kind === "body";
    d[i + 8] = c[0] * (solid ? 1 : k);
    d[i + 9] = c[1] * (solid ? 1 : k);
    d[i + 10] = c[2] * (solid ? 1 : k);
    d[i + 11] = (o.a ?? (solid ? 1 : 0)) * k;
    d[i + 12] = p?.[0] ?? 0;
    d[i + 13] = p?.[1] ?? 0;
    d[i + 14] = p?.[2] ?? 0;
    d[i + 15] = p?.[3] ?? 0;
    const r = o.rot ? Math.hypot(hx, hy) : 0;
    this.touch(x, y, r || hx, r || hy);
  }

  slab(s: Slab): void {
    this.plates.push(s);
    this.touch(s.x, s.y, s.size * 3.4, s.size * 3.4);
  }

  private touch(x: number, y: number, hx: number, hy: number): void {
    const b = this.box;
    if (x - hx < b[0]!) b[0] = x - hx;
    if (y - hy < b[1]!) b[1] = y - hy;
    if (x + hx > b[2]!) b[2] = x + hx;
    if (y + hy > b[3]!) b[3] = y + hy;
  }

  /** Goes on by itself for `s` seconds (at Normal speed); `draw` gets the seconds since it began. */
  loose(s: number, draw: (t: number) => void, lead = 0, keep = false): void {
    if (this.wandering.length > 60) this.wandering.shift();
    this.wandering.push({ t0: fxNow() - lead * 1000, s, draw, keep });
    this.pump();
  }
  /** Everything that lingers is gone (a tap, Undo), but not what is on its way between the panels (`keep`). */
  clear(all = false): void {
    this.wandering = all ? [] : this.wandering.filter((x) => x.keep);
  }
  /** What lingers is drawn by the stage itself while no Field does it (the Upgrade sheet, a Field at rest). */
  private pump(): void {
    if (this.raf || typeof requestAnimationFrame === "undefined") return;
    const go = () => {
      this.raf = 0;
      if (this.lost || (!this.wandering.length && !(this.alone && this.was))) return;
      if (this.alone || performance.now() - this.fieldAt > 150) {
        this.alone = true;
        this.open(true);
        this.show();
      }
      this.raf = requestAnimationFrame(go);
    };
    this.raf = requestAnimationFrame(go);
  }
  /** Nothing is shown any more (the Field is closed). */
  wipe(): void {
    this.clear(true);
    this.canvas.style.display = "none";
    this.was = undefined;
  }
  get busy(): boolean {
    return this.wandering.length > 0;
  }

  /** A picture for plates, the tile in its middle; `half`: half its width in tile sizes. */
  picture(c: HTMLCanvasElement, half = 1): Pic {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { tex, rect: [1 / half, 1 / half, 0.5 - 0.5 / half, 0.5 - 0.5 / half] };
  }
  drop(p: Pic): void {
    if (!this.lost) this.gl.deleteTexture(p.tex);
  }

  private mesh(pattern: number): SlabMesh & { vao: WebGLVertexArrayObject } {
    const key = `${features().corners}:${pattern}`;
    let m = this.meshes.get(key);
    if (!m) {
      const gl = this.gl;
      const vao = gl.createVertexArray()!;
      const made = slabMesh(pattern);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, made.data, gl.STATIC_DRAW);
      for (const [i, n, at] of [
        [0, 3, 0],
        [1, 3, 3],
        [2, 4, 6],
      ] as const) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, SLAB_STRIDE * 4, at * 4);
      }
      m = { ...made, vao };
      this.meshes.set(key, m);
    }
    return m;
  }

  // -- Drawing it -----------------------------------------------------------

  private room(w: number, h: number): { W: number; H: number } {
    const gl = this.gl;
    const full = Math.min(window.devicePixelRatio || 1, Math.sqrt(MOST_POINTS / (w * h)));
    const scale = full * LEVELS[this.level]!;
    const W = Math.max(8, Math.round(w * scale));
    const H = Math.max(8, Math.round(h * scale));
    if (this.target?.w === W && this.target.h === H) return { W, H };
    if (this.target) dropTarget(gl, this.target);
    this.soft.forEach((t) => dropTarget(gl, t));
    if (this.depth) gl.deleteRenderbuffer(this.depth);
    this.canvas.width = W;
    this.canvas.height = H;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.target = makeTarget(gl, W, H, "hdr");
    this.depth = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, W, H);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("no picture to draw into");
    this.soft = [0, 1].map(() => makeTarget(gl, Math.max(2, W >> 2), Math.max(2, H >> 2), "hdr"));
    this.was = undefined;
    return { W, H };
  }

  /** Fewer points when pictures keep coming late (only while an effect plays; a busy moment does not count). */
  private pace(at: number): void {
    const ms = at - this.lastAt;
    this.lastAt = at;
    if (ms <= 0 || ms > 250) return;
    this.late = Math.max(0, this.late + (ms > 30 ? 1 : -0.6));
    if (this.late > 24 && this.level < LEVELS.length - 1) {
      this.level++;
      this.late = 0;
    }
  }

  show(): void {
    if (this.lost) return;
    const at = fxNow();
    const speed = speedFactor() || 1;
    this.wandering = this.wandering.filter((x) => {
      const t = ((at - x.t0) / 1000) * speed;
      if (t >= x.s) return false;
      x.draw(Math.max(0, t));
      return true;
    });
    const { under, over, light } = this.sheets;
    const any = under.n + over.n + light.n + this.plates.length > 0;
    if (!any || !this.warm(false)) {
      if (this.was) {
        this.canvas.style.display = "none";
        this.was = undefined;
      }
      return;
    }
    this.pace(at);
    const gl = this.gl;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const { W, H } = this.room(w, h);
    const k = W / w;
    // Only the part of the page the effects touch, and what the last picture touched.
    const clampBox = (b: number[]) => [Math.max(0, Math.floor(b[0]! * k) - 14), Math.max(0, Math.floor(b[1]! * k) - 14), Math.min(W, Math.ceil(b[2]! * k) + 14), Math.min(H, Math.ceil(b[3]! * k) + 14)];
    const b = clampBox(this.box);
    if (b[2]! <= b[0]! || b[3]! <= b[1]!) return;
    const cut = (r: number[], f = 1) => gl.scissor(Math.floor(r[0]! / f), Math.floor((H - r[3]!) / f), Math.ceil((r[2]! - r[0]!) / f) + 1, Math.ceil((r[3]! - r[1]!) / f) + 1);
    gl.enable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target!.fb);
    gl.viewport(0, 0, W, H);
    cut(b);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.paintBits(under, w, h);
    this.paintSlabs(w, h);
    this.paintBits(over, w, h);
    this.paintBits(light, w, h);
    gl.disable(gl.BLEND);
    // The brightest light glows out.
    gl.bindVertexArray(this.quad);
    const pass = (p: Prog, from: Target, to: Target | null, dx: number, dy: number, f: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fb ?? null);
      gl.viewport(0, 0, to?.w ?? W, to?.h ?? H);
      cut(b, f);
      gl.useProgram(p.p);
      bindTex(gl, p, "tA", 0, from.tex);
      gl.uniform2f(p.u("px"), dx, dy);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const [s0, s1] = this.soft as [Target, Target];
    pass(this.bright, this.target!, s0, 1 / W, 1 / H, 4);
    pass(this.blur, s0, s1, 1.2 / s0.w, 0, 4);
    pass(this.blur, s1, s0, 0, 1.2 / s0.h, 4);
    pass(this.blur, s0, s1, 2.6 / s0.w, 0, 4);
    pass(this.blur, s1, s0, 0, 2.6 / s0.h, 4);
    // Over the page.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    // The browser does not keep the last picture: all of the canvas starts empty.
    gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    cut(b);
    gl.useProgram(this.lay.p);
    bindTex(gl, this.lay, "tA", 0, this.target!.tex);
    bindTex(gl, this.lay, "tB", 1, s0.tex);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
    if (!this.was) this.canvas.style.display = "";
    this.was = b;
  }

  /**
   * One picture of everything it can draw, never shown: a graphics card finishes a shader only when it first
   * draws with it, which held up a game's first Reveal (designer 2026-12-28).
   */
  rehearse(pic: Pic): void {
    if (this.lost || this.busy || this.was || !this.warm(false)) return;
    this.open(true);
    this.slab({ x: 12, y: 12, size: 8, pattern: 0, top: pic, back: pic, piece: () => ({ d: [0, 0, 0.1], q: [0, 0, 0, 1] }) });
    this.bit("under", "glow", 12, 12, 8, 8, [1, 1, 1]);
    this.bit("over", "smoke", 12, 12, 8, 8, [1, 1, 1]);
    this.bit("light", "glow", 12, 12, 8, 8, [1, 1, 1]);
    this.show();
    this.gl.flush(); // the card works on it while nothing plays; nobody waits
    this.open(true);
    this.canvas.style.display = "none";
    this.was = undefined;
  }

  private paintBits(s: Sheetful, w: number, h: number): void {
    if (!s.n) return;
    const gl = this.gl;
    const p = this.bits;
    gl.useProgram(p.p);
    gl.uniform2f(p.u("page"), w, h);
    gl.uniform1f(p.u("T"), this.now);
    gl.uniform1f(p.u("lie"), Math.cos(this.tilt));
    bindTex(gl, p, "tN", 0, this.noise);
    gl.bindVertexArray(this.bitVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bitBuf);
    gl.bufferData(gl.ARRAY_BUFFER, STRIDE * 4 * MOST_BITS, gl.DYNAMIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.data, 0, s.n * STRIDE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.n);
  }

  private paintSlabs(w: number, h: number): void {
    if (!this.plates.length) return;
    const gl = this.gl;
    const p = this.slabs;
    gl.useProgram(p.p);
    gl.uniform2f(p.u("page"), w, h);
    gl.uniform1f(p.u("T"), this.now);
    // The far edge goes away from the player.
    gl.uniform2f(p.u("lean"), Math.cos(this.tilt), Math.sin(this.tilt));
    bindTex(gl, p, "tN", 2, this.noise);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    const at = new Float32Array(18 * 4);
    const qt = new Float32Array(18 * 4);
    const ho = new Float32Array(18 * 2);
    for (const s of this.plates) {
      const m = this.mesh(s.pattern);
      m.mids.forEach((mid, i) => {
        const x = s.piece(i, mid);
        at.set([mid[0] + x.d[0], mid[1] + x.d[1], x.d[2], x.s ?? 1], i * 4);
        qt.set(x.q, i * 4);
        ho.set([x.heat ?? 0, x.fade ?? 1], i * 2);
      });
      gl.uniform4fv(p.u("at"), at);
      gl.uniform4fv(p.u("qt"), qt);
      gl.uniform2fv(p.u("ho"), ho);
      gl.uniform1f(p.u("S"), s.size);
      gl.uniform2f(p.u("mid"), s.x, s.y);
      bindTex(gl, p, "tTop", 0, s.top.tex);
      bindTex(gl, p, "tBack", 1, s.back?.tex ?? this.blank);
      gl.uniform4fv(p.u("rT"), s.top.rect);
      gl.uniform4fv(p.u("rB"), s.back?.rect ?? [1, 1, 0, 0]);
      gl.uniform3fv(p.u("glow"), s.glow ?? [1, 0.5, 0.15]);
      gl.uniform3fv(p.u("side"), s.side ?? [0.16, 0.18, 0.23]);
      gl.uniform1f(p.u("burn"), s.burn ?? 0);
      gl.uniform1f(p.u("seed"), s.seed ?? 0);
      gl.uniform1f(p.u("flash"), s.flash ?? 0);
      gl.uniform1f(p.u("fade"), s.fade ?? 1);
      gl.uniform3fv(p.u("lamp"), s.lamp?.p ?? [0, 0, 1]);
      gl.uniform3fv(p.u("lampC"), s.lamp?.c ?? [0, 0, 0]);
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
    }
    gl.disable(gl.DEPTH_TEST);
  }
}

let one: Battle | undefined;
let failed = false;
/** The gallery shows an effect's first version. */
let first = false;
export const firstVersions = (on: boolean): void => void (first = on);

export function giveUpBattle(why: unknown): void {
  console.warn("The gameplay effects cannot be drawn here; their first versions play instead.", why);
  failed = true;
  one?.canvas.remove();
  one = undefined;
}

/** The stage, made when first asked for; undefined where the first versions play. */
export function battle(): Battle | undefined {
  if (first || failed || typeof document === "undefined" || filmChoice() === "light") return undefined;
  if (one) return one;
  try {
    const canvas = document.createElement("canvas");
    // Without a graphics card every effect would be a slide show.
    const soft = readPref("aphelion5.softgl") === "1";
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: !soft, powerPreference: "high-performance" });
    if (!gl) {
      failed = true;
      return undefined;
    }
    return (one = new Battle(gl, canvas));
  } catch (e) {
    giveUpBattle(e);
    return undefined;
  }
}
/** The stage, ready to draw this moment; undefined: the first version plays. */
export function battleNow(): Battle | undefined {
  try {
    const b = battle();
    return b?.warm(false) ? b : undefined;
  } catch (e) {
    giveUpBattle(e);
    return undefined;
  }
}
/** Gets the shaders ready while nothing plays; `then` once they are. */
export function warmBattle(then?: () => void): () => void {
  let off = false;
  const go = () => {
    if (off || !battle()) return;
    if (battleNow()) then?.();
    else setTimeout(go, 120);
  };
  const id = setTimeout(go, 300);
  return () => ((off = true), clearTimeout(id));
}
