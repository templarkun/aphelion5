/**
 * Style "intro2", the high-detail film: small WebGL2 helpers (programs, pictures to draw into).
 * Looks only; no game data.
 */

export type GL = WebGL2RenderingContext;

export interface Prog {
  p: WebGLProgram;
  /** The place of a uniform, looked up once. */
  u(name: string): WebGLUniformLocation | null;
}

/** Starts compiling; `progDone` says when it is ready (so the page does not freeze meanwhile). */
export function makeProg(gl: GL, vs: string, fs: string, attribs: string[] = []): Prog {
  const p = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nprecision highp sampler3D;\nprecision highp sampler2DShadow;\n${src}`);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  attribs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  const at = new Map<string, WebGLUniformLocation | null>();
  return {
    p,
    u(name) {
      if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name));
      return at.get(name)!;
    },
  };
}
/** True when linked. Throws with the driver's words when it cannot be. */
export function progDone(gl: GL, prog: Prog, wait: boolean): boolean {
  const ext = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
  if (!wait && ext && !gl.getProgramParameter(prog.p, ext.COMPLETION_STATUS_KHR)) return false;
  if (!gl.getProgramParameter(prog.p, gl.LINK_STATUS)) {
    const logs = (gl.getAttachedShaders(prog.p) ?? []).map((s) => gl.getShaderInfoLog(s) ?? "").join("\n");
    throw new Error(`intro film: ${gl.getProgramInfoLog(prog.p) ?? ""}\n${logs}`);
  }
  return true;
}

export interface Target {
  tex: WebGLTexture;
  fb: WebGLFramebuffer;
  w: number;
  h: number;
}
/** A picture to draw into; "hdr" keeps light brighter than white. */
export function makeTarget(gl: GL, w: number, h: number, kind: "hdr" | "rgba8", mips = false): Target {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  const levels = mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
  gl.texStorage2D(gl.TEXTURE_2D, levels, kind === "hdr" ? gl.RGBA16F : gl.RGBA8, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fb = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { tex, fb, w, h };
}
export function dropTarget(gl: GL, t: Target): void {
  gl.deleteTexture(t.tex);
  gl.deleteFramebuffer(t.fb);
}
export function bindTex(gl: GL, prog: Prog, name: string, unit: number, tex: WebGLTexture, kind: number = gl.TEXTURE_2D): void {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(kind, tex);
  gl.uniform1i(prog.u(name), unit);
}
