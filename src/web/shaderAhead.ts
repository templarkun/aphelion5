/**
 * Shaders prepared before they are needed (designer 2026-12-28). On a PC the big light shaders take one to two
 * seconds each to prepare, and the page stands still if it asks for one that is not ready: that froze the game at the
 * first Barrier, Alert or Overload, most often on a Reveal. Started early and only asked about now and then, they
 * are prepared by the browser beside the game. Looks only.
 */

const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Starts a program and waits for it without holding up the page. Undefined: it cannot be made (or the context is lost). */
export async function linkAhead(gl: WebGL2RenderingContext, vertex: string, fragment: string): Promise<WebGLProgram | undefined> {
  const p = gl.createProgram();
  if (!p) return undefined;
  for (const [type, src] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  return (await linked(gl, p)) ? p : undefined;
}
async function linked(gl: WebGL2RenderingContext, p: WebGLProgram): Promise<boolean> {
  const ext = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
  if (ext) while (!gl.isContextLost() && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) await pause(40);
  return !gl.isContextLost() && !!gl.getProgramParameter(p, gl.LINK_STATUS);
}

let early = false;
/**
 * The Field's big shaders, prepared once while the player is still in the briefing, on a small canvas of their own: the
 * browser keeps them for every canvas of the page, and the mission opens without a wait. The Unit level badges stand
 * on the Field from its first picture, so there is no quieter moment later.
 */
export async function shadersEarly(programs: () => { vertex?: string; fragment?: string }[]): Promise<void> {
  if (early || typeof document === "undefined") return;
  early = true;
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return;
  try {
    for (const p of programs()) await pixiAhead(gl, p, ["aPosition", "aUV"]);
  } catch (e) {
    console.warn("shaders early:", e); // made when first needed, as before
  }
  gl.getExtension("WEBGL_lose_context")?.loseContext();
}

/**
 * For a shader PixiJS makes itself, all at once: the same program made beside the game first, so that the browser
 * then has it at hand. PixiJS links a second time with the attributes in order of their names; so does this.
 */
export async function pixiAhead(gl: WebGL2RenderingContext, program: { vertex?: string; fragment?: string }, attributes: string[]): Promise<void> {
  if (!program.vertex || !program.fragment) return;
  const p = await linkAhead(gl, program.vertex, program.fragment);
  if (!p) return;
  [...attributes].sort().forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  await linked(gl, p);
}
