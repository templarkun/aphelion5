/**
 * Solid plates (Features "Plate texture", "Plate border", "Plate height", designer 2026-12-25; the look of
 * the Omega kills' board). Each kind of plate is drawn once by the graphics card and kept as a picture; the
 * Field only lays pictures down, as it does with the glyphs, so a long game costs no more than before.
 * All three off, or no WebGL2: `platePicture` answers undefined and the Field draws the flat tile.
 */
import { Texture } from "pixi.js";
import { features, hexOutline, tiltOf, type Features } from "./features.js";

/** Half the picture's side, in tile sizes (room for the side under the plate). */
export const PLATE_HALF = 1.12;
export type PlateKind = "unit" | "cleared" | "dark";
type Looks = Pick<Features, "plateTexture" | "plateBorder" | "plateHeight" | "corners">;
const TEX = { flat: 0, worn: 1, brushed: 2, cells: 3, glass: 4 } as const;
const EDGE = { none: 0, bevel: 1, steel: 2, dark: 3, lit: 4 } as const;
const KIND = { unit: 0, cleared: 1, dark: 2 } as const;

/** Is any of the three on? */
export const platesOn = (f: Looks = features()): boolean => f.plateTexture !== "flat" || f.plateBorder !== "none" || f.plateHeight !== "flat";
/** The tile-count notches lie on the border: light ones on the dark borders. */
export const lightNotches = (f: Looks = features()): boolean => f.plateBorder === "dark" || f.plateBorder === "lit";

/** How far the side shows under the plate, in tile sizes; `layers`: tiles beneath. More when the board leans back. */
export function plateSide(how: Features["plateHeight"], kind: PlateKind, layers: number, tilt: number): number {
  if (how === "flat") return 0;
  if (kind === "cleared") return 0.03;
  const t = how === "low" ? 0.045 : how === "high" ? 0.095 : 0.04 + 0.0065 * Math.min(12, layers);
  return Math.min(0.15, t * (1 + 0.8 * Math.sin(tilt)));
}

/** The most points an outline may have. */
const N = 48;
const FS = `#version 300 es
precision highp float; out vec4 o; uniform vec2 pts[${N}]; uniform int n,kind,tex,edge; uniform float half_,px,thick,layers; uniform vec2 res; uniform vec3 col;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(.8,.6,-.6,.8)*p*2.07+7.3; a*=.5; } return s; }
float sd(vec2 p){ float d=1e9,s=1.; for(int i=0;i<n;i++){ vec2 a=pts[i],b=pts[(i+n-1)%n],e=b-a,w=p-a; vec2 q=w-e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.,1.); d=min(d,dot(q,q)); bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s; } return s*sqrt(d); }
// The height of the plate's top by the distance from its edge: a chamfer, a frame, a groove, the recessed middle.
float prof(float d){ if(edge==0) return 0.; if(edge==1) return .034*smoothstep(0.,.052,d); return .030*smoothstep(0.,.032,d)-.020*smoothstep(.084,.090,d)+.012*smoothstep(.096,.104,d); }
void main(){ vec2 p=(gl_FragCoord.xy/res*2.-1.)*half_; p.y=-p.y;
  float d=-sd(p); float aa=px; float topA=smoothstep(-aa,aa,d); vec3 c=vec3(0.); float al=topA;
  vec3 lin=pow(col,vec3(2.2)); vec3 key=normalize(vec3(-.42,-.62,.66));
  if(thick>0.&&topA<1.&&p.y>-.2){ // The side under the lower edges: dark metal, one lit seam per tile beneath.
    float best=-1.,at=0.; for(int i=1;i<=24;i++){ float t=thick*float(i)/24.; float q=-sd(p-vec2(0.,t)); if(q>=-aa&&best<0.){ float a=t-thick/24.,b=t; for(int j=0;j<6;j++){ float m=(a+b)*.5; if(-sd(p-vec2(0.,m))>=0.) b=m; else a=m; } best=1.; at=b; if(i==24) best=smoothstep(-aa,aa,-sd(p-vec2(0.,thick))); } }
    if(best>0.){ float u=at/thick; vec3 s=mix(vec3(.050,.056,.075),lin*.30,.45)*mix(1.15,.45,u)*(.75+.5*fb(p*9.)); float k=layers+1.; float ln=abs(fract(u*k)-.5); s*=1.-.55*smoothstep(.36,.5,ln); s+=(lin*1.1+.02)*exp(-pow((u*k-.5)/.20,2.))*.55; c=s; al=max(al,best); } }
  if(topA>0.){ vec2 e=vec2(.004,0.); vec2 g=vec2(sd(p+e.xy)-sd(p-e.xy),sd(p+e.yx)-sd(p-e.yx)); g/=max(length(g),1e-4);
    float sl=(prof(d+.004)-prof(d-.004))/.008; float n1=fb(p*2.3+col.rg*9.),n2=fb(p*7.+3.),n3=fb(p*vec2(26.,30.));
    float framed=edge>1?1.:0.; float fr=framed*(1.-smoothstep(.088,.096,d)); float groove=framed*smoothstep(.082,.090,d)*(1.-smoothstep(.096,.106,d));
    vec2 bump=vec2(0.); if(tex==1||edge>1) bump=vec2(fb(p*22.+.7)-fb(p*22.-.7),fb(p*22.+5.)-fb(p*22.+3.6))*.05*(tex==1?1.:fr); vec3 nn=normalize(vec3(g*sl*.85+bump,1.));
    // The middle stays about as light as the flat colour, so that the names and marks read the same.
    float big=kind==1?1.6:1.; vec3 in_=lin;
    if(tex==1) in_=lin*(1.+(n1-.47)*.42*big)*(1.-.16*smoothstep(.58,.75,n2)*n3);
    else if(tex==2){ float b=fb(vec2(p.x*2.2+3.,p.y*70.)),b2=vn(vec2(p.x*9.,p.y*160.)); in_=lin*(1.+((b-.47)*.50+(b2-.5)*.12)*big+.10*sin((p.x*.8+p.y*.35)*5.+.6)); }
    else if(tex==3){ vec2 q=p*7.; vec2 r=vec2(1.,1.7320508); vec2 a=mod(q,r)-r*.5,b=mod(q-r*.5,r)-r*.5; bool w=dot(a,a)<dot(b,b); vec2 v=abs(w?a:b); vec2 id=q-(w?a:b); float hx=.5-max(v.x,v.x*.5+v.y*.8660254); float seam=1.-smoothstep(.0,.06,hx); in_=lin*(1.+(h(id+.37)-.5)*.13*big)*(1.-.24*seam)*(1.+.10*smoothstep(.06,.11,hx)*(1.-smoothstep(.11,.17,hx))); }
    else if(tex==4){ float cen=1.-smoothstep(0.,.85,length(p)); in_=lin*(.86+.22*cen+.10*smoothstep(.0,.9,p.y)); }
    vec3 metal=(edge==2?mix(vec3(.30,.32,.37),lin,.22):mix(vec3(.040,.045,.062),lin,.13))*(.62+.6*n2)*(kind==1?.6:1.);
    vec3 alb=mix(in_,metal,fr); alb*=1.-.80*groove;
    // The soft inner shadow of the frame on the recessed middle.
    alb*=1.-.30*framed*exp(-max(d-.10,0.)*22.)*(1.-fr);
    float nl=max(dot(nn,key),0.)/key.z; vec3 hv=normalize(key+vec3(0.,0.,1.)); float sp=pow(max(dot(nn,hv),0.),mix(38.,60.,fr));
    float fall=tex+edge==0?1.:1.05-.10*(p.y+p.x*.4); c=mix(c,alb*(.24+.76*nl)*fall+mix(vec3(.05),vec3(.55,.62,.78),fr)*max(sp-.32,0.)*mix(edge==1?.25+smoothstep(.055,.03,d)*1.6:tex>0?.25:0.,.9,fr),topA);
    // A long soft light mirrored in the lacquer, along the top left.
    float gl=exp(-pow((dot(p,normalize(vec2(.45,.9)))+.50+.03*(n2-.5))/.13,2.)); if(tex==4){ float g2=smoothstep(.0,.03,-dot(p,normalize(vec2(.45,.9)))-.30)*.8; gl=max(gl*1.5,g2*.6); }
    if(tex>0) c+=topA*(1.-fr)*gl*(kind==1?.010:.045)*(.6+.8*n1)*(tex==4?1.7:1.);
    // A line of light in the plate's own colour, let into the frame.
    if(edge==4){ float ln=exp(-pow((d-.060)/.010,2.))+.30*exp(-pow((d-.060)/.030,2.)); vec3 lc=kind==1?vec3(.10,.16,.24):kind==2?vec3(.16,.42,.75):lin/max(lin.r,max(lin.g,lin.b)); c+=topA*ln*(lc*1.1+.06); }
  }
  c=pow(max(c,0.),vec3(1./2.2)); c+=(h(gl_FragCoord.xy)-.5)/255.; o=vec4(c*al,al); }`;

let gl: WebGL2RenderingContext | null | undefined;
let prog: WebGLProgram | undefined;
function start(): WebGL2RenderingContext | null {
  if (gl && gl.isContextLost()) gl = undefined;
  if (gl !== undefined) return gl;
  if (typeof document === "undefined") return (gl = null);
  const g = document.createElement("canvas").getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!g) return (gl = null);
  prog = g.createProgram()!;
  for (const [t, s] of [[g.VERTEX_SHADER, "#version 300 es\nvoid main(){ gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.); }"], [g.FRAGMENT_SHADER, FS]] as const) {
    const sh = g.createShader(t)!;
    g.shaderSource(sh, s);
    g.compileShader(sh);
    g.attachShader(prog, sh);
  }
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) {
    console.warn("plates: flat tiles instead", g.getProgramInfoLog(prog), ...(g.getAttachedShaders(prog) ?? []).map((s) => g.getShaderInfoLog(s)));
    return (gl = null);
  }
  return (gl = g);
}

/** One plate's picture, `side` x `side` pixels, or undefined where it cannot be drawn. */
export function platePicture(col: number, kind: PlateKind, layers: number, side: number, f: Looks = features(), tilt = 0): HTMLCanvasElement | undefined {
  if (!platesOn(f)) return undefined;
  const g = start();
  if (!g || !prog) return undefined;
  const cv = g.canvas as HTMLCanvasElement;
  cv.width = cv.height = side;
  g.viewport(0, 0, side, side);
  g.clearColor(0, 0, 0, 0);
  g.clear(g.COLOR_BUFFER_BIT);
  g.useProgram(prog);
  const p = prog;
  const u = (s: string) => g.getUniformLocation(p, s);
  const pts = hexOutline(0, 0, 0.9, f.corners);
  const n = f.plateHeight === "stack" ? Math.min(layers, 12) : 0;
  g.uniform2fv(u("pts"), new Float32Array(pts));
  g.uniform1i(u("n"), pts.length / 2);
  g.uniform1i(u("kind"), KIND[kind]);
  g.uniform1i(u("tex"), TEX[f.plateTexture]);
  g.uniform1i(u("edge"), EDGE[f.plateBorder]);
  g.uniform1f(u("half_"), PLATE_HALF);
  g.uniform1f(u("px"), PLATE_HALF / side);
  g.uniform1f(u("layers"), n);
  g.uniform1f(u("thick"), plateSide(f.plateHeight, kind, layers, tilt));
  g.uniform2f(u("res"), side, side);
  g.uniform3f(u("col"), ((col >> 16) & 255) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255);
  g.drawArrays(g.TRIANGLES, 0, 3);
  if (g.isContextLost()) return undefined;
  const keep = document.createElement("canvas");
  keep.width = keep.height = side;
  keep.getContext("2d")!.drawImage(cv, 0, 0);
  return keep;
}

const made = new Map<string, Texture>();
/** The Field's plate for the chosen Features, kept after its first use. `size`: the tile's size in CSS pixels. */
export function plateTexture(col: number, kind: PlateKind, layers: number, size: number): Texture | undefined {
  const f = features();
  if (!platesOn(f)) return undefined;
  const side = Math.min(1024, Math.ceil(size * PLATE_HALF * 2 * (window.devicePixelRatio || 1)));
  const n = f.plateHeight === "stack" && kind !== "cleared" ? Math.min(layers, 12) : 0;
  const tilt = f.plateHeight === "flat" ? 0 : tiltOf(f.tilt);
  const key = [side, col, kind, n, f.corners, f.plateTexture, f.plateBorder, f.plateHeight, tilt.toFixed(3)].join();
  const have = made.get(key);
  if (have) return have;
  const pic = platePicture(col, kind, n, side, f, tilt);
  if (!pic) return undefined;
  const tex = Texture.from(pic);
  made.set(key, tex);
  return tex;
}
/** Lets go of kept plates nothing shows any more (another size, other Features): `used` are on the board now. */
export function forgetPlates(used: Set<Texture>): void {
  if (made.size < 60) return;
  for (const [k, t] of made)
    if (!used.has(t)) {
      t.destroy(true);
      made.delete(k);
    }
}
