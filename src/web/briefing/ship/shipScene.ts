/**
 * A Company's Flagship on the Vessel screen, as she is in the films (designer 2026-12-24: "An actual rotating 3D
 * ship? If it has some interaction, that might be cool to see"): the intro's Capital Ship, V1's official ship,
 * drawn by the outros' kit. First a blueprint of light; then her real plating runs over it from the stern to the
 * bow. The camera goes round her; the light goes with it, so that she is well lit from every side. Looks only.
 */

import { bindTex, type Prog } from "../styles/intro2/hd/gl.js";
import { place, turn, viewProj, type Cam } from "../styles/intro2/hd/scene.js";
import { QUAD_VS } from "../styles/intro2/hd/shaders.js";
import { add, clamp, cross, dot, mul, sub, unit, type V3 } from "../styles/intro2/math3.js";
import { createStage, type ShipLight } from "../../outro/hd/kit.js";
import { FINAL_FS } from "../../outro/hd/shaders.js";

/** Where a Bay lies on the hull (ship units: bow at +x, y up), how wide its mark is, and the view that shows it best. */
export interface BaySpot {
  p: V3;
  r: number;
  yaw: number;
  pitch: number;
}
const DEG = Math.PI / 180;
export const BAY_SPOTS: Record<string, readonly BaySpot[]> = {
  V1: [
    { p: [4.3, 0.55, 0], r: 0.75, yaw: 32 * DEG, pitch: 24 * DEG },
    { p: [0.6, 0.0, 1.25], r: 0.75, yaw: 78 * DEG, pitch: 8 * DEG },
    { p: [-3.7, 2.3, 0], r: 0.95, yaw: 128 * DEG, pitch: 20 * DEG },
  ],
};
/** Seconds from the first picture to the finished ship. */
export const BUILD = { from: 0.25, to: 2.3 } as const;
/** Seen from here at first: from ahead, off her starboard bow. */
export const FIRST_VIEW = { yaw: 40 * DEG, pitch: 15 * DEG } as const;

const HEAD = `uniform vec4 spot[3]; uniform vec3 inkCol,lit; uniform float built;
`;
const MORE = `  if(ao1>0.){ float front=built*20.5-10.; float dx=P.x-front+(h1(floor(P.yz*7.))-.5)*.5; float plan=smoothstep(-.02,.06,dx);
    if(plan>0.){ vec2 e=min(S,Z-S); float ed=Z.x>0.?min(e.x,e.y):1.; float ln=smoothstep(pxw*1.8,pxw*.5,ed); float ct=smoothstep(pxw*1.6,pxw*.4,abs(fract(P.x*1.25)-.5)/1.25); float rim=pow(1.-nv,2.2); c=mix(c,inkCol*(.020+.55*ln+.16*ct+.42*rim),plan); }
    c+=inkCol*(3.2*exp(-pow(dx/.07,2.))+.5*exp(-pow(dx/.5,2.)))*step(.001,built)*(1.-smoothstep(.96,1.,built));
    for(int i=0;i<3;i++){ float d=length(P-spot[i].xyz); float w=spot[i].w; float on=lit[i]; if(on<.01||d>w*1.6) continue; float wave=fract(T*.6)*w*1.3; c+=inkCol*on*(1.5*exp(-pow((d-w)/(.018+pxw),2.))+.16*smoothstep(w,0.,d)+.5*exp(-pow((d-wave)/.05,2.))*(1.-wave/(w*1.3))); } }
`;
/** Behind her: a deep blue room with a chart of light under her keel. */
const ROOM_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 eye,ink; uniform float T,built;
void main(){ vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); vec2 c=uv-vec2(.5,.52); vec3 col=mix(vec3(.013,.030,.075),vec3(.003,.007,.022),smoothstep(.0,.75,length(c*vec2(1.,1.15)))); 
  if(d.y<-.01){ vec3 p=eye+d*((-3.1-eye.y)/d.y); float r=length(p.xz); vec2 w=fwidth(p.xz); vec2 g=abs(fract(p.xz*.5)-.5)*2.; vec2 l=smoothstep(w*1.4+.004,w*.3,1.-g)*clamp(.35/(w*2.+.2),0.,1.); float fade=exp(-r*r/210.); col+=ink*max(l.x,l.y)*.10*fade; float rw=fwidth(r); for(int i=0;i<3;i++){ float q=6.+float(i)*3.2; col+=ink*smoothstep(rw*1.6,rw*.3,abs(r-q))*.22*fade; } float a=atan(p.z,p.x)/6.2832; float k=abs(fract(a*72.)-.5); col+=ink*smoothstep(.30,.42,k)*smoothstep(rw,0.,abs(r-10.0)-.10)*.22*fade; col+=ink*.05*exp(-pow(length(p.xz*vec2(.55,1.5))/4.2,2.)); }
  o=vec4(col,1.); }`;

export interface ShipSight {
  yaw: number;
  pitch: number;
  /** Seconds since her first picture. */
  t: number;
  /** How far each Bay's mark is lit, 0..1. */
  lit: readonly number[];
  /** The Company's colour, as light. */
  ink: V3;
}
export interface Mark {
  /** In the picture, 0..1. */
  x: number;
  y: number;
  /** 0 behind the hull .. 1 in plain sight. */
  seen: number;
}
export interface ShipScene {
  /** A little more is made ready with each call; true when she can be drawn. */
  warm(): boolean;
  draw(g: CanvasRenderingContext2D, w: number, h: number, s: ShipSight): Mark[];
  dispose(): void;
}

const smooth = (a: number, b: number, x: number): number => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** Whole numbers would step: how much of her is plated at t. */
export const builtAt = (t: number): number => smooth(BUILD.from, BUILD.to, t);

/** Her eye at a view: `D` ship units from her middle. */
const MIDDLE: V3 = [-0.2, 0.75, 0];
const D = 27;
/** The ends of her: bow, drives, mast, keel (a little of the flames too). */
const CORNERS: readonly V3[] = [[9.2, 0, 0], [-9.8, 0, 3.4], [-9.8, 0, -3.4], [-3.4, 4.1, 0], [-7.5, -1.1, 0], [3, -1.0, 0]];
export const eyeAt = (yaw: number, pitch: number): V3 => add(MIDDLE, [D * Math.cos(yaw) * Math.cos(pitch), D * Math.sin(pitch), D * Math.sin(yaw) * Math.cos(pitch)]);

export function createShipScene(id: string, soft: boolean): ShipScene | undefined {
  const spots = BAY_SPOTS[id];
  if (!spots) return undefined;
  const made = createStage(soft, { head: HEAD, more: MORE });
  if (!made) return undefined;
  const stage = made;
  const gl = stage.gl;
  const room = stage.prog("room", QUAD_VS, ROOM_FS);
  const final = stage.prog("final", QUAD_VS, FINAL_FS);
  const R = turn(0, 0, 0);
  const ship = { R, pos: [0, 0, 0] as V3, k: 1, M: place(R, [0, 0, 0], 1) };
  return {
    warm: () => stage.warm(false),
    dispose: () => stage.dispose(),
    draw(g, w, h, s) {
      stage.warm(true);
      // Always the same moment: this small picture never judges how fast the device is.
      const { pw, ph, full } = stage.frame(g, w, h, 0);
      const built = builtAt(s.t);
      const pos = eyeAt(s.yaw, s.pitch);
      const f = unit(sub(MIDDLE, pos));
      const r = unit(cross(f, [0, 1, 0]));
      const d = mul(cross(r, f), -1);
      // As large as the panel allows from every side.
      const seenAt = (axis: V3) => {
        const at = CORNERS.map((c) => dot(sub(c, pos), axis) / dot(sub(c, pos), f));
        return { mid: (Math.max(...at) + Math.min(...at)) / 2, half: (Math.max(...at) - Math.min(...at)) / 2 };
      };
      const [across, down] = [seenAt(r), seenAt(d)];
      const focal = Math.min((0.455 * w) / across.half, (0.36 * h) / down.half, 0.078 * w * D);
      const cam: Cam = { pos, f, r, d, focal, cx: w / 2 - focal * across.mid, cy: h * 0.5 - focal * down.mid };
      const VP = viewProj(cam, w, h, 200);
      const sunK = 0.35 + 0.65 * built;
      const key = unit(add(add(mul(f, -0.42), mul(r, -0.62)), [0, 0.66, 0]));
      const look: ShipLight = {
        key,
        keyCol: mul([3.5, 3.25, 2.95], sunK),
        kick: unit(add(mul(f, 0.75), add(mul(r, 0.65), [0, 0.1, 0]))),
        kickCol: mul(s.ink, 0.55),
        glowCol: mul(s.ink, 0.12),
        sky: [0.09, 0.12, 0.19],
        fillCol: [0.42, 0.50, 0.66],
        haze: [0.02, 0.04, 0.09],
        lamps: [],
        power: 0.55 * smooth(0.75, 1, built),
      };
      stage.shadows(ship, key);
      stage.begin(pw, ph, cam, VP, cam.focal * full, s.t);
      gl.useProgram(room.p);
      gl.uniformMatrix3fv(room.u("cam"), false, [...cam.r, ...cam.d, ...cam.f]);
      gl.uniform4f(room.u("lens"), w / cam.focal, -h / cam.focal, -cam.cx / cam.focal, (h - cam.cy) / cam.focal);
      gl.uniform3f(room.u("eye"), ...pos);
      gl.uniform3f(room.u("ink"), ...s.ink);
      stage.quad();
      stage.onHull = (p: Prog) => {
        gl.uniform4fv(p.u("spot"), spots.flatMap((b) => [...b.p, b.r]));
        gl.uniform3f(p.u("lit"), s.lit[0] ?? 0, s.lit[1] ?? 0, s.lit[2] ?? 0);
        gl.uniform3f(p.u("inkCol"), ...s.ink);
        gl.uniform1f(p.u("built"), built);
        bindTex(gl, p, "tN", 2, stage.noise);
      };
      stage.ship(ship, look);
      stage.glowOn();
      stage.flames(ship, look, true);
      stage.finish(final, (X) => {
        gl.uniform2f(X.u("eyeUV"), 0.5, 0.5);
        gl.uniform3f(X.u("rayCol"), 1, 1, 1);
        gl.uniform3f(X.u("flashCol"), 1, 1, 1);
        for (const [n, v] of [["T", s.t], ["rays", 0], ["flash", 0], ["shake", 0], ["open", 1.25], ["ripple", 0], ["rippleK", 0], ["vig", 0.35], ["desat", 0]] as const) gl.uniform1f(X.u(n), v);
      });
      stage.show(g, w, h);
      return spots.map((b) => {
        const v = sub(b.p, pos);
        const z = dot(v, f);
        // On the far side: the mark fades.
        const out = unit([0, b.p[1] - 0.2, b.p[2]]);
        const side = b.p[2] === 0 ? 0.6 : dot(out, unit(sub(pos, b.p)));
        return { x: (cam.cx + (cam.focal * dot(v, r)) / z) / w, y: (cam.cy + (cam.focal * dot(v, d)) / z) / h, seen: smooth(-0.35, 0.15, side) };
      });
    },
  };
}
