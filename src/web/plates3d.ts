/**
 * PROTOTYPE (not in the game): the look of the Omega kills' solid plates on the Field. Each kind of plate
 * is drawn once by the graphics card (light, machined frame, worn surface, thickness) and kept as a
 * picture; the Field then only lays pictures down, as it does with the glyphs.
 * Without WebGL2 `plateTexture` answers undefined and the Field draws today's flat tile.
 */
import { Texture } from "pixi.js";
import { features, hexOutline } from "./features.js";

/** Half the picture's side, in tile sizes. */
export const PLATE_HALF = 1.12;
const N = 48;
const FS = `#version 300 es
precision highp float; out vec4 o; uniform vec2 pts[${N}]; uniform int n,kind; uniform float half_,px,thick,layers; uniform vec2 res; uniform vec3 col;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(.8,.6,-.6,.8)*p*2.07+7.3; a*=.5; } return s; }
float sd(vec2 p){ float d=1e9,s=1.; for(int i=0;i<n;i++){ vec2 a=pts[i],b=pts[(i+n-1)%n],e=b-a,w=p-a; vec2 q=w-e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.,1.); d=min(d,dot(q,q)); bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s; } return s*sqrt(d); }
// The height of the plate's top by the distance from its edge: a chamfer, a frame, a groove, the recessed middle.
float prof(float d){ return .030*smoothstep(0.,.032,d)-.020*smoothstep(.084,.090,d)+.012*smoothstep(.096,.104,d); }
void main(){ vec2 p=(gl_FragCoord.xy/res*2.-1.)*half_; p.y=-p.y;
  float d=-sd(p); float aa=px; float topA=smoothstep(-aa,aa,d); vec3 c=vec3(0.); float al=topA;
  vec3 lin=pow(col,vec3(2.2)); vec3 key=normalize(vec3(-.42,-.62,.66));
  if(topA<1.&&p.y>-.2){ // The side under the lower edges: dark metal, one lit seam per tile beneath.
    float best=-1.,at=0.; for(int i=1;i<=24;i++){ float t=thick*float(i)/24.; float q=-sd(p-vec2(0.,t)); if(q>=-aa&&best<0.){ float a=t-thick/24.,b=t; for(int j=0;j<6;j++){ float m=(a+b)*.5; if(-sd(p-vec2(0.,m))>=0.) b=m; else a=m; } best=1.; at=b; if(i==24) best=smoothstep(-aa,aa,-sd(p-vec2(0.,thick))); } }
    if(best>0.){ float u=at/thick; vec3 s=mix(vec3(.050,.056,.075),lin*.30,.45)*mix(1.15,.45,u)*(.75+.5*fb(p*9.)); float k=layers+1.; float ln=abs(fract(u*k)-.5); s*=1.-.55*smoothstep(.36,.5,ln); s+=(lin*1.1+.02)*exp(-pow((u*k-.5)/.20,2.))*.55; c=s; al=max(al,best); } }
  if(topA>0.){ vec2 e=vec2(.004,0.); vec2 g=vec2(sd(p+e.xy)-sd(p-e.xy),sd(p+e.yx)-sd(p-e.yx)); g/=max(length(g),1e-4);
    float sl=(prof(d+.004)-prof(d-.004))/.008; float n1=fb(p*2.3+col.rg*9.),n2=fb(p*7.+3.),n3=fb(p*vec2(26.,30.));
    vec2 bump=vec2(fb(p*22.+.7)-fb(p*22.-.7),fb(p*22.+5.)-fb(p*22.+3.6))*.05; vec3 nn=normalize(vec3(g*sl*.85+bump,1.));
    float fr=1.-smoothstep(.088,.096,d); float groove=smoothstep(.082,.090,d)*(1.-smoothstep(.096,.106,d));
    // The middle stays as light as today's flat colour, so that the names and marks read the same.
    float tone=kind==1?.62+.62*n1:.86+.30*n1; vec3 in_=lin*tone*(1.-.16*smoothstep(.58,.75,n2)*n3);
    if(kind==2){ vec2 q=p*7.; vec2 r=vec2(1.,1.7320508); vec2 a=mod(q,r)-r*.5,b=mod(q-r*.5,r)-r*.5; vec2 v=dot(a,a)<dot(b,b)?a:b; v=abs(v); float hx=.5-max(v.x,v.x*.5+v.y*.8660254); in_*=1.-.20*(1.-smoothstep(.0,.05,hx))*(.4+.6*n1); }
    vec3 metal=mix(vec3(.040,.045,.062),lin,.13)*(.62+.6*n2)*(kind==1?.6:1.);
    vec3 alb=mix(in_,metal,fr); alb*=1.-.80*groove;
    // The soft inner shadow of the frame on the recessed middle.
    alb*=1.-.30*exp(-max(d-.10,0.)*22.)*(1.-fr);
    float nl=max(dot(nn,key),0.)/key.z; vec3 hv=normalize(key+vec3(0.,0.,1.)); float sp=pow(max(dot(nn,hv),0.),mix(38.,60.,fr));
    float fall=1.05-.10*(p.y+p.x*.4); c=mix(c,alb*(.24+.76*nl)*fall+mix(vec3(.05),vec3(.55,.62,.78),fr)*max(sp-.32,0.)*mix(.25,.9,fr),topA);
    // A long soft light mirrored in the lacquer, along the top left.
    float gl=exp(-pow((dot(p,normalize(vec2(.45,.9)))+.50+.03*(n2-.5))/.13,2.)); c+=topA*(1.-fr)*gl*(kind==1?.010:.045)*(.6+.8*n1);
  }
  c=pow(max(c,0.),vec3(1./2.2)); c+=(h(gl_FragCoord.xy)-.5)/255.; o=vec4(c*al,al); }`;

let gl: WebGL2RenderingContext | null | undefined;
let prog: WebGLProgram;
function start(): WebGL2RenderingContext | null {
  if (gl !== undefined) return gl;
  const cv = document.createElement("canvas");
  gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  prog = gl.createProgram()!;
  for (const [t, s] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){ gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.); }"], [gl.FRAGMENT_SHADER, FS]] as const) {
    const sh = gl.createShader(t)!;
    gl.shaderSource(sh, s);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.log("plates error", gl.getShaderInfoLog(sh));
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return (gl = null);
  return gl;
}
const made = new Map<string, Texture>();
export const plateStats = { made: 0, ms: 0, bytes: 0 };

/** The picture of one plate. kind: 0 a unit, 1 Cleared, 2 Dark. `layers`: tiles beneath (its thickness). */
export function plateTexture(col: number, kind: 0 | 1 | 2, layers: number, size: number): Texture | undefined {
  const dpr = window.devicePixelRatio || 1;
  const side = Math.min(1024, Math.ceil(size * PLATE_HALF * 2 * dpr));
  const n = Math.min(layers, 12);
  const key = [col, kind, n, side, features().corners].join();
  const have = made.get(key);
  if (have) return have;
  const g = start();
  if (!g) return undefined;
  const t0 = performance.now();
  const cv = g.canvas as HTMLCanvasElement;
  cv.width = cv.height = side;
  g.viewport(0, 0, side, side);
  g.clearColor(0, 0, 0, 0);
  g.clear(g.COLOR_BUFFER_BIT);
  g.useProgram(prog);
  const u = (s: string) => g.getUniformLocation(prog, s);
  const pts = hexOutline(0, 0, 0.9);
  g.uniform2fv(u("pts"), new Float32Array(pts));
  g.uniform1i(u("n"), pts.length / 2);
  g.uniform1i(u("kind"), kind);
  g.uniform1f(u("half_"), PLATE_HALF);
  g.uniform1f(u("px"), PLATE_HALF / side);
  g.uniform1f(u("layers"), n);
  g.uniform1f(u("thick"), kind === 1 ? 0.03 : 0.045 + 0.0065 * n);
  g.uniform2f(u("res"), side, side);
  g.uniform3f(u("col"), ((col >> 16) & 255) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255);
  g.drawArrays(g.TRIANGLES, 0, 3);
  const keep = document.createElement("canvas");
  keep.width = keep.height = side;
  keep.getContext("2d")!.drawImage(cv, 0, 0);
  const tex = Texture.from(keep);
  made.set(key, tex);
  plateStats.made++;
  plateStats.ms += performance.now() - t0;
  plateStats.bytes += side * side * 4;
  console.log("plates", plateStats.made, Math.round(plateStats.ms) + " ms", (plateStats.bytes / 1e6).toFixed(1) + " MB");
  return tex;
}
