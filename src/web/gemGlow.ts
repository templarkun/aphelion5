/**
 * The energy inside an Energy Gyro's picture glows (designer 2027-01-02: "Can you make gems (energy) inside those
 * illustrations have a glow effect in gameplay?"). Screen only, no rule.
 *
 * `scripts/build-unit-art.py` finds the energy in each picture (its yellow, red or blue light) and keeps it as a small
 * map, `art/glow/<style>/<ID>.webp`: red = the energy itself, green = its near light, blue = its far light. One quad
 * over the picture adds light there: the energy flows slowly inside the core and the lit cells, the light round it
 * swells and sinks. Yellow whirls, red boils, blue runs in thin currents. It is a child of the unit's tile, so it
 * moves, tilts and is dragged with it; only the clock changes from picture to picture, and one texture is read, so it
 * costs a phone next to nothing. Calm, like every light that stays on during play. It stands still with reduced motion
 * and with the lighter films chosen.
 */

import { GlProgram, type ImageSource, Mesh, MeshGeometry, Shader, Texture, UniformGroup } from "pixi.js";
import { filmChoice } from "./film/films.js";

const files = import.meta.glob("../../art/glow/*/*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;
const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(files)) {
  const m = /\/art\/glow\/([a-z0-9-]+)\/([A-Z]_\d\d)\.webp$/.exec(path);
  if (m) URLS.set(`${m[1]}/${m[2]}`, url);
}
/** The pictures that have a glow, as "style/unit". */
export const glowKeys = (): string[] => [...URLS.keys()].sort();

/** The kind of energy of an Energy Gyro: 0 Yellow (G_01-G_04), 1 Red (G_05, G_06), 2 Blue (G_07-G_09). */
export function glowKind(unitId: string): 0 | 1 | 2 | undefined {
  const n = Number(/^G_0([1-9])$/.exec(unitId)?.[1] ?? 0);
  return n === 0 ? undefined : n <= 4 ? 0 : n <= 6 ? 1 : 2;
}

const images = new Map<string, HTMLImageElement>();
let ready: Promise<void> | undefined;
/** Loads the maps once (they are inside the page). */
export function loadGlows(): Promise<void> {
  return (ready ??= Promise.all(
    [...URLS].map(
      ([key, url]) =>
        new Promise<void>((done) => {
          const img = new Image();
          img.onload = img.onerror = () => done();
          img.src = url;
          images.set(key, img);
        }),
    ),
  ).then(() => undefined));
}

const FS = `precision highp float; in vec2 vUV; out vec4 finalColor;
uniform sampler2D uMap; uniform float uT; uniform float uKind,uSeed; uniform vec4 uColor;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*97.3); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec3 m=texture(uMap,vUV).rgb; if(m.r+m.g+m.b<.02) discard;
  vec2 p=vUV*2.-1.; float t=uT+uSeed*7.; float r=length(p); float flow; vec3 c,hot;
  if(uKind<.5){ float a=-.55*t+2.2*log(r+.18); mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a)); flow=n(R*p*4.2+3.)*.65+n(R*p*9.+t*.2)*.35; c=vec3(1.,.80,.10); hot=vec3(1.,.97,.70); }
  else if(uKind<1.5){ vec2 q=p*3.4+vec2(n(p*3.+t*.22),n(p*3.+9.-t*.19))*1.7; flow=n(q+vec2(0.,-t*.24))*.7+n(q*2.3+t*.16)*.3; c=vec3(1.,.13,.05); hot=vec3(1.,.62,.34); }
  else { vec2 q=p*3.2+vec2(n(p*4.+t*.5),n(p*4.+5.-t*.46))*1.3; flow=1.-abs(n(q+t*.18)*2.-1.); flow=flow*flow; c=vec3(.10,.50,1.); hot=vec3(.72,.93,1.); }
  float breath=.5+.5*sin(t*1.35+1.1*n(vec2(t*.4,uSeed))); float vein=smoothstep(.42,.86,flow);
  float core=m.r*(.03+.14*breath+.52*vein); float halo=m.g*(.26+.46*breath)+m.b*(.20+.56*breath);
  vec3 light=c*(halo*(1.-.55*m.r)+core*.55)+hot*core*.75;
  float cover=min(.85,halo*.55*(1.-m.r));
  finalColor=vec4(min(light,vec3(1.)),cover)*uColor; }`;

const clock = new UniformGroup({ uT: { value: 24, type: "f32" } });
/** Sets the time of every glow on the Field, in seconds. */
export function glowClock(t: number): void {
  clock.uniforms.uT = filmChoice() === "light" ? 24 : (t % 1800) + 20;
  clock.update();
}

let program: GlProgram | undefined;
export const glowProgram = (): GlProgram =>
  (program ??= GlProgram.from({
    vertex: `in vec2 aPosition; in vec2 aUV; out vec2 vUV;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main(){ vUV=aUV; gl_Position=vec4((uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix*vec3(aPosition,1.)).xy,0.,1.); }`,
    fragment: FS,
    name: "gem-glow",
  }));

const textures = new Map<string, Texture>();
/** The map of a picture, on the graphics card for good; undefined: this picture has no glow. */
export function glowTexture(key: string): Texture | undefined {
  let tex = textures.get(key);
  if (!tex) {
    const img = images.get(key);
    if (!img?.complete || !img.naturalWidth) return undefined;
    tex = Texture.from(img);
    (tex.source as ImageSource).autoGarbageCollect = false;
    textures.set(key, tex);
  }
  return tex;
}

let quad: MeshGeometry | undefined;
const shaders = new Map<string, Shader>();
/** The glow over a picture `side` wide whose middle is at (x, y); undefined where there is none. */
export function glowMesh(key: string, unitId: string, x: number, y: number, side: number): Mesh<MeshGeometry, Shader> | undefined {
  const kind = glowKind(unitId);
  const tex = kind === undefined ? undefined : glowTexture(key);
  if (!tex || kind === undefined) return undefined;
  quad ??= new MeshGeometry({ positions: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
  // Two Gyros side by side do not breathe together.
  const seed = Math.abs(Math.round(x * 3 + y * 5)) % 5;
  const id = `${key}/${seed}`;
  let shader = shaders.get(id);
  if (!shader) {
    shader = new Shader({ glProgram: glowProgram(), resources: { clock, gem: new UniformGroup({ uKind: { value: kind, type: "f32" }, uSeed: { value: seed, type: "f32" } }), uMap: tex.source } });
    shaders.set(id, shader);
  }
  const mesh = new Mesh({ geometry: quad, shader });
  mesh.position.set(x, y);
  mesh.scale.set(side / 2);
  mesh.eventMode = "none";
  mesh.label = "gem-glow";
  return mesh;
}
