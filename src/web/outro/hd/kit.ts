/**
 * What the high-detail outros share (designer 2026-12-24: "In the same way, start improving visuals for
 * other outros"): a WebGL2 canvas of their own, drawn with light brighter than white; the capital ship
 * of the intro's high-detail film (briefing/styles/intro2/hd) in other places and other light; soft
 * points and ribbons of light for everything made of energy; the light that spills over. Each film adds
 * its own sky and its own finish. Void Seal is the first (victory/voidseal/hd.ts).
 *
 * A film asks `stage.frame()` how finely to draw, draws into `stage.begin()` .. `stage.finish()`, and
 * `stage.show()` lays the stage's canvas under the page's, which then shows only what is written over the
 * film. A device that cannot keep up draws fewer points and particles, level by level (film/pace.ts), but
 * the picture is always laid out at the screen's own resolution (film/sharp.ts), as in the intro.
 * Looks only; no game data.
 */

import { bindTex, dropTarget, makeProg, makeTarget, progDone, type GL, type Prog, type Target } from "../../briefing/styles/intro2/hd/gl.js";
import { buildEscort, buildHull, marksPicture, STRIDE, VOX, voxels } from "../../briefing/styles/intro2/hd/hull.js";
import { inv, noisePicture, type Cam, type M4 } from "../../briefing/styles/intro2/hd/scene.js";
import * as SH from "../../briefing/styles/intro2/hd/shaders.js";
import { filmNow } from "../../film/FilmFps.js";
import { filmChoice, keepLevel, knownLevel, tooSlowHere } from "../../film/films.js";
import { createPace } from "../../film/pace.js";
import { SHARP_FS } from "../../film/sharp.js";
import { GLOW_FS } from "./shaders.js";
import { add, clamp, cross, dot, lerp, mul, rng, sub, TAU, unit, type V3 } from "../../briefing/styles/intro2/math3.js";

export type Rows = [V3, V3, V3];
/** "1": draw the high-detail films without a graphics card too (slow; for the gallery's pictures and the browser check). */
export const SOFT = "aphelion5.softgl";

/** How finely a film is drawn, from full detail down (film/pace.ts): points, simpler plates and flames, the share of particles. */
export const LEVELS = [
  { points: 2.6e6, lite: 0, quality: 1 },
  { points: 1.8e6, lite: 1, quality: 0.75 },
  { points: 1.3e6, lite: 1, quality: 0.6 },
  { points: 0.9e6, lite: 1, quality: 0.45 },
] as const;
/** The same without a graphics card (for pictures and the browser check). */
const SOFT_POINTS = 0.5e6;

/** How one picture is to be drawn: `full` points of the film to a point of the page, `quality` the share of particles. */
export interface Frame {
  pw: number;
  ph: number;
  full: number;
  quality: number;
}

/** A 0-255 colour as light. */
export const light = (c: readonly number[], k = 1): V3 => [0, 1, 2].map((i) => Math.pow(c[i]! / 255, 2.2) * k) as V3;

/** Round the ship: a dim sky and one great light far off (the void, a star). */
const SPACE_OPEN = `uniform float grime; uniform vec3 skyCol,glowDir,glowCol,kick,kickCol; uniform vec4 lampP[4]; uniform vec3 lampC[4];
vec3 space(vec3 d,float rough){ float g=max(dot(d,glowDir),0.); return skyCol*(.55+.45*d.y)+glowCol*pow(g,mix(30.,3.,rough)); }
`;
/** That great light on the plates, softly hidden by the ship herself, and up to four lamps close by. */
const MORE_LIGHT = `  { float kd=max(dot(n,kick)*.86+.14,0.); vec3 hk=normalize(kick+V); float ks=pow(max(dot(n,hk),0.),mix(70.,9.,rough))*mix(1.6,.35,rough);
    float hid=ao1>0.?mix(open(P+n*.06,kick),1.,.12):1.; c+=kickCol*hid*(dif*kd+F0*ks*step(0.,dot(n,kick)+.1)); }
  for(int i=0;i<4;i++){ if(lampP[i].w<=0.) continue; vec3 q=lampP[i].xyz-P; float d2=dot(q,q); vec3 l=q/sqrt(d2+1e-5); float nd=max(0.,dot(n,l)*.9+.1); vec3 h2=normalize(l+V); float sp=pow(max(dot(n,h2),0.),mix(90.,12.,rough));
    c+=lampC[i]*(dif*nd+F0*sp*1.4)*mix(ao,1.,.3)/(d2+lampP[i].w); }
`;

const RIBBON_VS = `in vec3 pos; in vec4 st; in vec3 col; uniform mat4 VP; out vec4 S; out vec3 C; void main(){ S=st; C=col; gl_Position=VP*vec4(pos,1.); }`;
/** st: along, across (-1..1), kind, a number of its own. Kinds: 0 soft trail, 1 taut thread, 2 great beam, 3 arc. */
const RIBBON_FS = `in vec4 S; in vec3 C; out vec4 o; uniform sampler2D tN; uniform float T;
void main(){ float u=S.x,v=S.y; int k=int(S.z+.5); float e=max(0.,1.-v*v); vec3 c;
  if(k==0) c=C*(exp(-v*v*5.)*.75+exp(-v*v*40.))*e*(.65+.7*texture(tN,vec2(u*.8-T*.6,v*.25+S.w)).x);
  else if(k==1){ float n=texture(tN,vec2(u*.35-T*.45,S.w)).x; float w=.30*sin(u*2.3+T*2.6+S.w*40.); float w2=.30*sin(u*2.3+T*2.6+S.w*40.+3.14);
    float s=exp(-pow((v-w)/.085,2.))+exp(-pow((v-w2)/.085,2.)); float core=exp(-v*v*110.); float run=pow(.5+.5*sin(u*.9-T*5.+S.w*60.),14.);
    c=C*(s*(.35+1.1*n)+core*(.55+3.2*run)+exp(-v*v*6.)*.16*(.5+n))*e; }
  else if(k==2){ float n=texture(tN,vec2(u*.055-T*3.4,v*.16+.2)).x,n2=texture(tN,vec2(u*.13-T*6.1,v*.33+.6)).y; float a=abs(v);
    float core=exp(-pow(a/.085,2.)); float body=exp(-pow(a/(.17+.10*n),2.)); float sheath=exp(-pow(a/.44,2.)*1.5)*(.15+1.5*pow(n2,2.2));
    float s=0.; for(int i=0;i<3;i++){ float w=.50*sin(u*.42-T*17.+float(i)*2.094)*(.7+.5*n); s+=exp(-pow((v-w)/.045,2.)); }
    c=(vec3(1.)*core*7.+C*(body*3.+sheath*1.5+s*.9*(.4+n2)))*e; }
  else c=C*(exp(-v*v*120.)*4.+exp(-v*v*7.)*.35)*e;
  o=vec4(c,1.); }`;
const DOT_VS = `in vec4 a; in vec4 b; uniform mat4 VP; uniform float H; out vec4 C; void main(){ C=b; gl_Position=VP*vec4(a.xyz,1.); float w=gl_Position.w; float s=a.w*2.*H/max(w,.01); gl_PointSize=clamp(s,1.5,420.); C.rgb*=min(1.,s*s/2.25)*smoothstep(.3,2.5,w); }`;
/** b.w: 0 a soft cloud, 1 a hard spark with a hot middle. */
const DOT_FS = `in vec4 C; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float e=1.-r; float g=mix(e*e*.6,exp(-r*22.)*2.2+exp(-r*5.)*.34*e,C.a); o=vec4(C.rgb*g,1.); }`;

/** Ribbons of light: strips turned to the camera. Filled anew for every picture. */
export class Ribbons {
  data = new Float32Array(10 * 6 * 9000);
  n = 0;
  eye: V3 = [0, 0, 0];
  private put(p: V3, u: number, v: number, kind: number, seed: number, c: V3): void {
    this.data.set([p[0], p[1], p[2], u, v, kind, seed, c[0], c[1], c[2]], this.n * 10);
    this.n++;
  }
  /** Along the points: half its width and its light at each; `u` runs in world lengths over `per`. */
  strip(pts: readonly V3[], width: (k: number) => number, col: (k: number) => V3, kind: number, seed = 0, per = 1, u0 = 0): void {
    const N = pts.length;
    if (N < 2 || (this.n + (N - 1) * 6) * 10 > this.data.length) return;
    let u = u0;
    let prev: { a: V3; b: V3; u: number; c: V3 } | undefined;
    for (let i = 0; i < N; i++) {
      const p = pts[i]!;
      const dir = sub(pts[Math.min(N - 1, i + 1)]!, pts[Math.max(0, i - 1)]!);
      if (i) u += Math.hypot(...sub(p, pts[i - 1]!)) / per;
      const s = mul(unit(cross(dir, sub(this.eye, p))), width(i / (N - 1)));
      const now = { a: sub(p, s), b: add(p, s), u, c: col(i / (N - 1)) };
      if (prev) {
        this.put(prev.a, prev.u, -1, kind, seed, prev.c);
        this.put(prev.b, prev.u, 1, kind, seed, prev.c);
        this.put(now.b, now.u, 1, kind, seed, now.c);
        this.put(prev.a, prev.u, -1, kind, seed, prev.c);
        this.put(now.b, now.u, 1, kind, seed, now.c);
        this.put(now.a, now.u, -1, kind, seed, now.c);
      }
      prev = now;
    }
  }
}
/** Smoke and fire that hide what is behind them. b.w: a whole number of its own + how thick it is (0..1). */
const SMOKE_VS = `in vec4 a; in vec4 b; uniform mat4 VP; uniform float H; out vec3 C; flat out vec2 K; void main(){ C=b.rgb; K=vec2(floor(b.w),fract(b.w)); gl_Position=VP*vec4(a.xyz,1.); float w=gl_Position.w; gl_PointSize=clamp(a.w*2.*H/max(w,.01),1.,700.); K.y*=smoothstep(1.,4.,w); }`;
const SMOKE_FS = `in vec3 C; flat in vec2 K; out vec4 o; uniform sampler2D tN;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.) discard; float an=K.x*2.399; mat2 R=mat2(cos(an),sin(an),-sin(an),cos(an)); vec2 p=R*q; vec2 at=p*.17+vec2(fract(K.x*.618),fract(K.x*.377));
  float n=texture(tN,at).x*.6+texture(tN,at*2.9).y*.4, n2=texture(tN,at+vec2(-.03,.035)).x*.6+texture(tN,at*2.9+vec2(-.04,.05)).y*.4; float d=smoothstep(.0,.75,(1.-r)*1.25+(n-.52)*1.5-.05)*smoothstep(1.,.62,r)*K.y;
  float sh=clamp(.55+(n-n2)*3.2-q.y*.30,.12,1.5); float hot=max(C.r,max(C.g,C.b)); vec3 c=C*mix(sh,.55+1.1*n,clamp(hot*1.2,0.,1.)); o=vec4(c*d,d); }`;

/** Points of light, `size` their radius in the world. */
export class Dots {
  data = new Float32Array(8 * 9000);
  n = 0;
  add(p: V3, size: number, c: V3, k: number, hard = 1): void {
    if (k <= 0.002 || (this.n + 1) * 8 > this.data.length) return;
    const d = this.data;
    const i = this.n++ * 8;
    d[i] = p[0];
    d[i + 1] = p[1];
    d[i + 2] = p[2];
    d[i + 3] = size;
    d[i + 4] = c[0] * k;
    d[i + 5] = c[1] * k;
    d[i + 6] = c[2] * k;
    d[i + 7] = hard;
  }
}

/** Soft noise filling space, repeating: four kinds in one block (each finer than the last). */
export function noiseBlock(n: number): Uint8Array {
  const out = new Uint8Array(n * n * n * 4);
  const R = rng(9091);
  for (let ch = 0; ch < 4; ch++) {
    const sum = new Float32Array(n * n * n);
    let amp = 1;
    let all = 0;
    for (let cells = 4; cells <= 16; cells *= 2) {
      const g = Float32Array.from({ length: cells ** 3 }, () => R());
      const at: [number, number, number][] = Array.from({ length: n }, (_, i) => {
        const f = (i / n) * cells;
        const a = Math.floor(f);
        const k = f - a;
        return [a, (a + 1) % cells, k * k * (3 - 2 * k)];
      });
      let i = 0;
      for (const [z0, z1, tz] of at)
        for (const [y0, y1, ty] of at) {
          const a = (z0 * cells + y0) * cells;
          const b = (z0 * cells + y1) * cells;
          const c = (z1 * cells + y0) * cells;
          const d = (z1 * cells + y1) * cells;
          for (const [x0, x1, tx] of at) {
            const p = lerp(lerp(g[a + x0]!, g[a + x1]!, tx), lerp(g[b + x0]!, g[b + x1]!, tx), ty);
            const q = lerp(lerp(g[c + x0]!, g[c + x1]!, tx), lerp(g[d + x0]!, g[d + x1]!, tx), ty);
            sum[i++]! += amp * lerp(p, q, tz);
          }
        }
      all += amp;
      amp *= 0.55;
    }
    for (let i = 0; i < sum.length; i++) out[i * 4 + ch] = clamp((sum[i]! / all - 0.5) * 1.75 + 0.5) * 255;
  }
  return out;
}

/** The light on the ship, all directions and places in the world. */
export interface ShipLight {
  /** The light that throws real shadows. */
  key: V3;
  keyCol: V3;
  /** The great light far off: on the plates, and mirrored in them. */
  kick: V3;
  kickCol: V3;
  glowCol: V3;
  sky: V3;
  fillCol: V3;
  haze: V3;
  lamps: { p: V3; r: number; col: V3 }[];
  power: number;
}
export interface Body {
  M: M4;
  R: Rows;
  pos: V3;
  k: number;
}

export interface Stage {
  gl: GL;
  canvas: HTMLCanvasElement;
  soft: boolean;
  noise: WebGLTexture;
  block: WebGLTexture;
  ribbons: Ribbons;
  dots: Dots;
  /** Smoke, put down far to near: `add(place, size, colour, 1, whole number + thickness 0..0.99)`. */
  smoke: Dots;
  /** Sets the film's own uniforms of the hull program (`hull` of createStage). */
  onHull?: (p: Prog) => void;
  prog(name: string, vs: string, fs: string, attribs?: string[]): Prog;
  /** A step of getting ready; true when everything is there. */
  warm(wait: boolean): boolean;
  /** How finely to draw the picture of film time t into the page's canvas (w x h). Throws when this device is too slow for the film. */
  frame(g: CanvasRenderingContext2D, w: number, h: number, t: number): Frame;
  /** Lays the finished picture under the page's canvas and clears that one, ready for what is written over the film. */
  show(g: CanvasRenderingContext2D, w: number, h: number): void;
  /** Starts a picture of pw x ph points and leaves it ready for the film's sky (`quad`). */
  begin(pw: number, ph: number, cam: Cam, VP: M4, focalPx: number, t: number): void;
  quad(): void;
  shadows(ship: Body, key: V3): void;
  ship(ship: Body, l: ShipLight): void;
  /** Something small built with hull.ts's Mesh, in the same light. */
  solid(vao: WebGLVertexArrayObject, count: number, b: Body, grime?: number): void;
  mesh(data: Float32Array): WebGLVertexArrayObject;
  escort: { vao: WebGLVertexArrayObject; count: number };
  /** From here on light is added to light. */
  glowOn(): void;
  flames(b: Body, l: ShipLight, all: boolean): void;
  /** Draws the ribbons and dots put down so far. */
  energy(): void;
  /** Ends the picture: the light that spills over is worked out, `finish` lays the film's own finish on it (`set` is called for the wide soft light, GLOW_FS, too). */
  finish(prog: Prog, set: (p: Prog) => void): void;
  dispose(): void;
}

/**
 * The stage, or undefined when this browser has no fast graphics (`soft`: without a graphics card too).
 * `hullToo`: a film's own uniforms, and code for the ship's plates (it changes `c`, their light).
 */
export function createStage(soft: boolean, hullToo: { head: string; more: string } = { head: "", more: "" }): Stage | undefined {
  if (typeof document === "undefined") return undefined;
  const canvas = document.createElement("canvas");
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
  const prog = (name: string, vs: string, fs: string, attribs: string[] = []): Prog => (P[name] = makeProg(gl, vs, fs, attribs));
  prog("hull", SH.HULL_VS, SH.hullFs(hullToo.head + SPACE_OPEN, MORE_LIGHT + hullToo.more, "grime"), SH.HULL_ATTRIBS);
  prog("shadow", SH.SHADOW_VS, SH.SHADOW_FS, ["pos"]);
  prog("flame", SH.FLAME_VS, SH.FLAME_FS);
  prog("point", SH.POINT_VS, SH.POINT_FS, ["a", "b"]);
  prog("ribbon", RIBBON_VS, RIBBON_FS, ["pos", "st", "col"]);
  prog("dot", DOT_VS, DOT_FS, ["a", "b"]);
  prog("smoke", SMOKE_VS, SMOKE_FS, ["a", "b"]);
  prog("down", SH.QUAD_VS, SH.DOWN_FS);
  prog("up", SH.QUAD_VS, SH.UP_FS);
  prog("glow", SH.QUAD_VS, GLOW_FS);
  prog("sharp", SH.QUAD_VS, SHARP_FS);

  const none = gl.createVertexArray()!;
  const quad = () => {
    gl.bindVertexArray(none);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const layout = (parts: number[], stride: number) => {
    let o = 0;
    parts.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o * 4);
      o += n;
    });
  };
  const buffer = (data: Float32Array | number, parts: number[], stride: number): { vao: WebGLVertexArrayObject; buf: WebGLBuffer } => {
    const vao = gl.createVertexArray()!;
    const buf = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    if (typeof data === "number") gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    else gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    layout(parts, stride);
    gl.bindVertexArray(null);
    return { vao, buf };
  };
  const mesh = (data: Float32Array) => buffer(data, [3, 3, 2, 2, 3, 2], STRIDE).vao;

  const SHADOW = 2048;
  const ribbons = new Ribbons();
  const dots = new Dots();
  const smoke = new Dots();
  let hull!: ReturnType<typeof buildHull>;
  let hullVao!: WebGLVertexArrayObject;
  let shadowVao!: WebGLVertexArrayObject;
  let lampVao!: WebGLVertexArrayObject;
  let sparkVao!: WebGLVertexArrayObject;
  let ribbonBuf!: ReturnType<typeof buffer>;
  let dotBuf!: ReturnType<typeof buffer>;
  let sparkN = 0;
  let vox!: WebGLTexture;
  let markTex!: WebGLTexture;
  let shadowTex!: WebGLTexture;
  let shadowFb!: WebGLFramebuffer;

  function pictures(): void {
    stage.noise = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, stage.noise);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePicture(256));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    markTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, markTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, marksPicture());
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
  }
  function blocks(): void {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    stage.block = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, stage.block);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 64, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseBlock(64));
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    vox = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, vox);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, VOX.n[0], VOX.n[1], VOX.n[2], 0, gl.RED, gl.UNSIGNED_BYTE, voxels());
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
  }
  function ships(): void {
    hull = buildHull();
    hullVao = mesh(hull.data);
    shadowVao = buffer(hull.data, [3], STRIDE).vao;
    const e = buildEscort();
    stage.escort = { vao: mesh(e.data), count: e.count };
    lampVao = buffer(new Float32Array(hull.lamps.flatMap((q) => [...q.p, q.size, ...q.col, q.period > 0 ? Math.round(q.period * 10) + clamp(q.phase / 10, 0, 0.99) : 0])), [4, 4], 8).vao;
    const R = rng(777);
    const s: number[] = [];
    for (const z of hull.nozzles) for (let i = Math.round(60 + 220 * z.r); i > 0; i--) s.push(z.p[0] - z.r, z.p[1], z.p[2], R() * TAU, 0.7 + R() * 2.2, R(), z.r * (0.35 + R() * 1.1), 3.2 + R() * 5);
    sparkN = s.length / 8;
    sparkVao = buffer(new Float32Array(s), [4, 4], 8).vao;
    ribbonBuf = buffer(ribbons.data.byteLength, [3, 4, 3], 10);
    dotBuf = buffer(dots.data.byteLength, [4, 4], 8);
  }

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
      const tw = Math.max(2, w >> i);
      const th = Math.max(2, h >> i);
      down.push(makeTarget(gl, tw, th, "hdr"));
      if (i < 6) up.push(makeTarget(gl, tw, th, "hdr"));
    }
    return (size = { w, h, msFb, msC, msD, hdr: makeTarget(gl, w, h, "hdr"), ldr: makeTarget(gl, w, h, "rgba8"), glow: makeTarget(gl, Math.max(2, w >> 2), Math.max(2, h >> 2), "hdr"), down, up });
  }

  const m4 = (p: Prog, n: string, m: M4) => gl.uniformMatrix4fv(p.u(n), false, m);
  const u3 = (p: Prog, n: string, v: V3) => gl.uniform3f(p.u(n), v[0], v[1], v[2]);
  const u1 = (p: Prog, n: string, v: number) => gl.uniform1f(p.u(n), v);
  let now!: { cam: Cam; VP: M4; H: number; t: number };
  let SM: M4 = new Float32Array(16);
  let lit!: ShipLight;
  const flick = () => 1 + 0.035 * Math.sin(now.t * 47) + 0.03 * Math.sin(now.t * 83 + 1);

  /** The light in a body's own frame. */
  function body(b: Body, main: boolean): void {
    const H = P.hull!;
    const l = lit;
    m4(H, "M", b.M);
    u3(H, "eye", mul(inv(b.R, sub(now.cam.pos, b.pos)), 1 / b.k));
    u3(H, "sun", inv(b.R, l.key));
    const k = inv(b.R, l.kick);
    u3(H, "kick", k);
    u3(H, "glowDir", k);
    const c = now.cam;
    u3(H, "fill", inv(b.R, unit(add(add(mul(c.f, -1), mul(c.r, 0.35)), mul(c.d, -0.45)))));
    u1(H, "power", main ? l.power * flick() : 0);
    u1(H, "ao1", main ? 1 : 0);
    for (let i = 0; i < 4; i++) {
      const q = l.lamps[i];
      const p: V3 = q ? mul(inv(b.R, sub(q.p, b.pos)), 1 / b.k) : [0, 0, 0];
      gl.uniform4f(H.u(`lampP[${i}]`), p[0], p[1], p[2], q ? q.r : 0);
      gl.uniform3f(H.u(`lampC[${i}]`), q?.col[0] ?? 0, q?.col[1] ?? 0, q?.col[2] ?? 0);
    }
  }

  const pace = createPace(LEVELS.length, knownLevel());
  let lastWall = 0;
  let lastT = 0;
  /** Keeps the film smooth: when most pictures come late, the next level down is drawn. */
  function keepPace(t: number): void {
    const at = performance.now();
    const wall = at - lastWall;
    const film = (t - lastT) * 1000;
    lastWall = at;
    lastT = t;
    // Only while it is really being played, picture after picture (at any speed setting), not across a skip.
    if (soft || film <= 0 || film > wall * 3 + 30) return;
    pace.note(wall);
    // Chosen by hand, the high-detail film plays however slowly.
    if (pace.slow === "now" && filmChoice() !== "high") {
      tooSlowHere();
      throw new Error("outro film: this device is too slow for it");
    }
  }

  let step = 0;
  const steps = [pictures, blocks, ships];
  const stage: Stage = {
    gl,
    canvas,
    soft,
    noise: none as unknown as WebGLTexture,
    block: none as unknown as WebGLTexture,
    ribbons,
    dots,
    smoke,
    prog,
    mesh,
    escort: { vao: none, count: 0 },
    quad,
    warm(wait) {
      if (gl.isContextLost()) throw new Error("outro film: the graphics were taken away");
      while (step < steps.length) {
        steps[step++]!();
        if (!wait) return false;
      }
      for (const k of Object.keys(P)) if (!progDone(gl, P[k]!, wait)) return false;
      return true;
    },
    frame(g, w, h, t) {
      keepPace(t);
      const { points, quality } = LEVELS[pace.level]!;
      const [ow, oh] = [Math.max(16, g.canvas.width), Math.max(16, g.canvas.height)];
      if (canvas.width !== ow || canvas.height !== oh) {
        canvas.width = ow;
        canvas.height = oh;
      }
      const full = Math.min(ow / w, Math.sqrt((soft ? SOFT_POINTS : points) / (w * h)));
      const [pw, ph] = [Math.max(16, Math.round(w * full)), Math.max(16, Math.round(h * full))];
      filmNow.note = `high detail, level ${pace.level + 1} of ${LEVELS.length} · drawn ${pw} × ${ph} · shown ${ow} × ${oh}`;
      return { pw, ph, full, quality };
    },
    show(g, w, h) {
      // Copying the whole picture into the page's canvas every time is slow on some tablets.
      const over = g.canvas;
      if (canvas.parentNode !== over.parentNode) {
        canvas.className = over.className;
        canvas.setAttribute("aria-hidden", "true");
        over.parentNode?.insertBefore(canvas, over);
      }
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.clearRect(0, 0, w, h);
    },
    begin(pw, ph, cam, VP, H, t) {
      if (gl.isContextLost()) throw new Error("outro film: the graphics were taken away");
      now = { cam, VP, H, t };
      ribbons.n = dots.n = smoke.n = 0;
      ribbons.eye = cam.pos;
      const Z = targets(pw, ph);
      gl.bindFramebuffer(gl.FRAMEBUFFER, Z.msFb);
      gl.viewport(0, 0, pw, ph);
      gl.depthMask(true);
      gl.clearDepth(1);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
    },
    shadows(ship, keyW) {
      const key = inv(ship.R, keyW);
      const sr = unit(cross(key, Math.abs(key[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]));
      const su = cross(sr, key);
      const C: V3 = [0, 0.9, 0];
      const [kx, ky, kz] = [1 / 10.2, 1 / 10.2, 1 / 13];
      SM = new Float32Array([sr[0] * kx, su[0] * ky, -key[0] * kz, 0, sr[1] * kx, su[1] * ky, -key[1] * kz, 0, sr[2] * kx, su[2] * ky, -key[2] * kz, 0, -dot(sr, C) * kx, -dot(su, C) * ky, dot(key, C) * kz, 1]);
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
    },
    ship(b, l) {
      lit = l;
      const H = P.hull!;
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(H.p);
      bindTex(gl, H, "vox", 3, vox, gl.TEXTURE_3D);
      bindTex(gl, H, "shad", 4, shadowTex);
      bindTex(gl, H, "tN", 2, stage.noise);
      bindTex(gl, H, "tM", 5, markTex);
      m4(H, "VP", now.VP);
      m4(H, "SM", SM);
      u3(H, "vmin", VOX.min);
      u3(H, "vsize", VOX.size);
      u3(H, "sunCol", l.keyCol);
      u3(H, "fillCol", l.fillCol);
      u3(H, "haze", l.haze);
      u3(H, "skyCol", l.sky);
      u3(H, "glowCol", l.glowCol);
      u3(H, "kickCol", l.kickCol);
      u1(H, "T", now.t);
      u1(H, "fade", 1);
      u1(H, "grime", 0.42);
      gl.uniform1i(H.u("lite"), LEVELS[pace.level]!.lite);
      gl.uniform4fv(H.u("noz"), hull.nozzles.slice(0, 6).flatMap((z) => [...z.p, z.r]));
      body(b, true);
      stage.onHull?.(H);
      gl.uniform4f(H.u("spin"), 0, 0, 1, 0);
      gl.bindVertexArray(hullVao);
      gl.drawArrays(gl.TRIANGLES, 0, hull.spinFrom);
      const sa = now.t * hull.spin.speed * TAU;
      gl.uniform4f(H.u("spin"), hull.spin.x, hull.spin.z, Math.cos(sa), Math.sin(sa));
      gl.drawArrays(gl.TRIANGLES, hull.spinFrom, hull.count - hull.spinFrom);
      gl.uniform4f(H.u("spin"), 0, 0, 1, 0);
    },
    solid(vao, count, b, grime = 0.42) {
      gl.useProgram(P.hull!.p);
      u1(P.hull!, "grime", grime);
      body(b, false);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, count);
    },
    glowOn() {
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
    },
    flames(b, l, all) {
      const F = P.flame!;
      gl.useProgram(F.p);
      gl.bindVertexArray(none);
      bindTex(gl, F, "tN", 2, stage.noise);
      m4(F, "VP", now.VP);
      m4(F, "M", b.M);
      u3(F, "eye", mul(inv(b.R, sub(now.cam.pos, b.pos)), 1 / b.k));
      u1(F, "T", now.t);
      u1(F, "fade", 1);
      gl.uniform1i(F.u("lite"), LEVELS[pace.level]!.lite);
      const pw = l.power;
      for (const z of all ? hull.nozzles : [{ p: [-0.2, 0.01, 0] as V3, r: 0.034 }]) {
        if (pw < 0.05) break;
        gl.uniform4f(F.u("nz"), z.p[0], z.p[1], z.p[2], z.r * (all ? 0.95 : 1));
        u1(F, "len", all ? 3 + 9.5 * Math.min(2.6, pw) : 15);
        u1(F, "power", all ? pw * flick() * 0.92 : 1.5);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (!all) return;
      const Q = P.point!;
      gl.useProgram(Q.p);
      m4(Q, "VP", now.VP);
      m4(Q, "M", b.M);
      u1(Q, "T", now.t);
      u1(Q, "H", now.H);
      u1(Q, "power", pw);
      u1(Q, "isSpark", 0);
      gl.bindVertexArray(lampVao);
      gl.drawArrays(gl.POINTS, 0, hull.lamps.length);
      if (pw > 0.3) {
        u1(Q, "isSpark", 1);
        gl.bindVertexArray(sparkVao);
        gl.drawArrays(gl.POINTS, 0, sparkN);
      }
    },
    energy() {
      const draw = (p: Prog, b: typeof ribbonBuf, data: Float32Array, n: number, stride: number, kind: number) => {
        if (!n) return;
        gl.useProgram(p.p);
        m4(p, "VP", now.VP);
        gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * stride);
        gl.bindVertexArray(b.vao);
        gl.drawArrays(kind, 0, n);
      };
      if (smoke.n) {
        const K = P.smoke!;
        gl.useProgram(K.p);
        bindTex(gl, K, "tN", 2, stage.noise);
        u1(K, "H", now.H);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        draw(K, dotBuf, smoke.data, smoke.n, 8, gl.POINTS);
        gl.blendFunc(gl.ONE, gl.ONE);
      }
      const B = P.ribbon!;
      gl.useProgram(B.p);
      bindTex(gl, B, "tN", 2, stage.noise);
      u1(B, "T", now.t);
      draw(B, ribbonBuf, ribbons.data, ribbons.n, 10, gl.TRIANGLES);
      gl.useProgram(P.dot!.p);
      u1(P.dot!, "H", now.H);
      draw(P.dot!, dotBuf, dots.data, dots.n, 8, gl.POINTS);
      ribbons.n = dots.n = smoke.n = 0;
    },
    finish(X, set) {
      const Z = size!;
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, Z.msFb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, Z.hdr.fb);
      gl.blitFramebuffer(0, 0, Z.w, Z.h, 0, 0, Z.w, Z.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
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
      const U = P.up!;
      gl.useProgram(U.p);
      gl.blendFunc(gl.ONE, gl.ONE);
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
      const G = P.glow!;
      into(Z.glow);
      gl.useProgram(G.p);
      bindTex(gl, G, "b2", 2, Z.down[2]!.tex);
      gl.uniform2f(G.u("res"), Z.w, Z.h);
      set(G);
      quad();
      into(Z.ldr);
      gl.useProgram(X.p);
      bindTex(gl, X, "t", 0, Z.hdr.tex);
      bindTex(gl, X, "b1", 1, Z.up[0]!.tex);
      bindTex(gl, X, "gw", 2, Z.glow.tex);
      gl.uniform2f(X.u("res"), Z.w, Z.h);
      set(X);
      quad();
      // Onto the screen, at its own resolution.
      const Y = P.sharp!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(Y.p);
      bindTex(gl, Y, "t", 0, Z.ldr.tex);
      gl.uniform2f(Y.u("src"), Z.w, Z.h);
      gl.uniform2f(Y.u("out0"), canvas.width, canvas.height);
      u1(Y, "T", now.t);
      quad();
    },
    dispose() {
      if (lastWall && !soft) keepLevel(pace.level);
      if (pace.slow && !soft && filmChoice() !== "high") tooSlowHere();
      canvas.remove();
      drop();
    },
  };
  return stage;
}

/** A camera led through moments: smooth through each (no stop at any). */
export interface CamKey {
  t: number;
  pos: V3;
  aim: V3;
  /** Focal length in picture sizes, and the roll in degrees. */
  f: number;
  roll: number;
}
export function camPath(keys: readonly CamKey[], t: number): Omit<CamKey, "t"> {
  const row = (k: CamKey) => [...k.pos, ...k.aim, k.f, k.roll];
  const n = keys.length;
  const x = Math.min(Math.max(t, keys[0]!.t), keys[n - 1]!.t);
  let i = 0;
  while (i < n - 2 && x > keys[i + 1]!.t) i++;
  const a = keys[i]!;
  const b = keys[i + 1]!;
  const h = b.t - a.t;
  const u = (x - a.t) / h;
  const [A, B] = [row(a), row(b)];
  const before = i > 0 ? keys[i - 1]! : undefined;
  const after = i + 2 < n ? keys[i + 2]! : undefined;
  const v = A.map((p, k) => {
    const q = B[k]!;
    const d = (q - p) / h;
    // The speed at each end: the mean of the slopes on both sides, none where the way turns back.
    const slope = (o: number) => (o * d <= 0 ? 0 : (2 * o * d) / (o + d));
    const m0 = before ? slope((p - row(before)[k]!) / (a.t - before.t)) : 0;
    const m1 = after ? slope((row(after)[k]! - q) / (after.t - b.t)) : 0;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * q + (u3 - u2) * h * m1;
  });
  return { pos: [v[0]!, v[1]!, v[2]!], aim: [v[3]!, v[4]!, v[5]!], f: v[6]!, roll: v[7]! };
}
