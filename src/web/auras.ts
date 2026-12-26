/**
 * Fields of light round and on the tiles, drawn by a shader inside the Field itself (so they lie down with a
 * tilted board and ride on a moving tile): the Barrier's energy shield and the "ready to tap" looks made new
 * on 2026-12-26 (designer: "left the old one ... Create an upgrade"; Aura, Ripple, Gyroscope, Helix, Radar,
 * Field lines, Constellation, Tide, Haze, Beacon and Glitter edge replaced). Each is worked out from the
 * hexagon's own outline, with the corners chosen in Features. Looks only.
 */

import { Container, GlProgram, Mesh, MeshGeometry, Shader, UniformGroup } from "pixi.js";
import { type Corner, features } from "./features.js";

/** The order in the shader. */
export const AURAS = ["barrier", "thrusters", "plasma", "cells", "charge", "phase", "mist", "cutter", "well", "circuit", "pools", "landing"] as const;
export type AuraLook = (typeof AURAS)[number];
export const isAura = (x: string): x is AuraLook => (AURAS as readonly string[]).includes(x);
/** The picture reaches this many tile sizes from the middle. */
const REACH = 1.7;
export const AURA_REACH = REACH;
/** The Barrier's light, and how far each kind covers what is under it. */
export const BARRIER_LIGHT = 0x59c8ff;
/** The light of a Dark or Cleared sector that is ready (deeper: it lies on blue). */
export const SECTOR_LIGHT = 0xff9d2a;
export const VEIL = { barrier: 0.5, ready: 0.45, sector: 0.85 };
const ROUND: Record<Corner, number> = { original: 0, soft: 0.1, round: 0.2, pebble: 0.36, bevel: 0.1 };

const VS = `in vec2 aPosition; in vec2 aUV; out vec2 vQ;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main(){ vQ=(aUV*2.-1.)*${REACH.toFixed(2)}; gl_Position=vec4((uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix*vec3(aPosition,1.)).xy,0.,1.); }`;
const FS = `precision highp float; in vec2 vQ; out vec4 finalColor;
uniform float uT,uSeed,uK,uMode,uRound; uniform vec4 uCol;
#define TAU 6.2831853
#define T uT
vec3 h3(vec2 q){ vec3 a=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yxz+33.33); return fract((a.xxy+a.yzz)*a.zyx); }
float n2(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h3(i).x,h3(i+vec2(1.,0.)).x,f.x),mix(h3(i+vec2(0.,1.)).x,h3(i+1.).x,f.x),f.y); }
float fbm(vec2 q){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n2(q); q=mat2(1.6,1.2,-1.2,1.6)*q+3.7; a*=.5; } return s/.9375; }
float gl(float x,float w){ return exp(-x*x/(w*w)); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
// Distance to the tile's edge in tile sizes (inside: below 0).
float hexd(vec2 q){ q=abs(q); return max(q.x,q.x*.5+q.y*.8660254); }
float edge(vec2 q){ float R=uRound*.78; q=abs(q); if(R<.01) return hexd(q)-.7794; float a=.7794-R; vec2 k=vec2(-.5,.8660254); vec2 p=q.yx; k=vec2(-.8660254,.5); p-=2.*min(dot(k,p),0.)*k; p-=vec2(clamp(p.x,-.57735*a,.57735*a),a); return length(p)*sign(p.y)-R; }
float rim(float a){ vec2 d=vec2(cos(a),sin(a)); float r=.85; for(int i=0;i<4;i++) r-=edge(d*r); return r; }
// Small hexagons: xy from the nearest one's middle, zw its number.
vec4 grid(vec2 q){ vec2 s=vec2(1.,1.7320508); vec4 c=floor(vec4(q,q-vec2(.5,1.))/s.xyxy)+.5; vec4 h=vec4(q-c.xy*s,q-(c.zw+.5)*s); return dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,c.xy):vec4(h.zw,c.zw+7.5); }
float dots(vec2 q,float r,float share){ vec2 c=floor(q); vec3 h=h3(c+uSeed); vec2 e=fract(q)-.5-(h.xy-.5)*.5; return exp(-dot(e,e)/(r*r*(.4+h.y)))*step(1.-share,h.z); }
const vec3 HOT=vec3(1.,.93,.78);
void main(){
  vec2 q=vQ; float r=length(q),a=atan(q.y,q.x),d=edge(q); float in_=smoothstep(.01,-.01,d); vec3 c=vec3(0.),C=uCol.rgb; float cover=0.; int m=int(uMode+.5); vec2 cs=q/max(r,.001);
  if(m==0){ // Barrier: a shell of hexagonal cells, seen from above; the light runs over it in waves.
    float R=1.0; float u=r/R; float halo=exp(-max(r-R,0.)*7.)*step(R-.01,r);
    if(u<1.){ float z=sqrt(1.-u*u); vec2 g=q*(asin(min(u,.999))/max(u,.001))/R*3.7+vec2(0.,.0); vec4 h=grid(rot(.16*sin(T*.21))*g*1.); float side=.5-hexd(h.xy); vec3 k=h3(h.zw+uSeed); float fr=pow(u,4.5); float wave=gl(fract(T*.24+uSeed*.13)*3.4-1.7-dot(q/R,vec2(.45,.89)),.26); float wave2=gl(fract(T*.17+.5)*3.4-1.7-dot(q/R,vec2(-.8,.6)),.2); float flow=n2(g*1.4+vec2(T*.5,-T*.35)); float ln=gl(side,.045)+.35*gl(side,.13); float spark=pow(.5+.5*sin(T*(1.+2.*k.y)+k.x*TAU),14.); float base=.10+.75*fr;
      c+=C*ln*(base*(.35+1.1*flow)+.75*wave+.45*wave2)*.95; c+=C*(.035+.55*fr*(.5+.7*flow)+.10*wave+.16*spark*(.35+fr)); c+=vec3(.85,1.,1.)*ln*(wave*.35+fr*.25*flow);
      vec3 nn=vec3(q/R,z); c+=vec3(.8,.97,1.)*pow(max(dot(nn,normalize(vec3(-.45,-.62,.62))),0.),26.)*.34; c+=vec3(.75,.95,1.)*gl(u-.975,.035)*(.12+.85*pow(n2(cs*3.+T*.6),1.5)); cover=.10*fr+.04; }
    c+=C*halo*.5*(.6+.6*n2(cs*3.+T*.5)); float an=a/TAU*26.; c+=vec3(.7,.95,1.)*dots(vec2(mod(an+T*.55,26.),(r-R)*11.+3.),.15,.5)*gl(r-R,.10)*1.1; }
  else if(m==1){ // Thrusters: ion jets under the two lower edges hold it up.
    float x=abs(q.x); for(int i=0;i<3;i++){ float nx=.15+.225*float(i); float y0=0.; vec2 p=vec2(nx,.62); for(int j=0;j<4;j++) p.y-=edge(p)*1.1; vec2 e=vec2(x,q.y)-p; float fl=.8+.35*n2(vec2(T*9.+float(i)*5.,sign(q.x)*3.+uSeed)); float L=(.40-.03*float(i))*fl; float y=e.y/L; if(y>-.15&&y<1.4){ float w=.030+.05*max(y,0.); float tur=n2(vec2(e.x*22.,e.y*9.-T*7.)+uSeed); float body=gl(e.x,w)*smoothstep(-.12,.06,y)*smoothstep(1.3,.1,y); float core=gl(e.x,w*.38)*smoothstep(-.1,.05,y)*smoothstep(.62,.05,y)*(.75+.5*pow(.5+.5*sin(y*22.-T*16.),2.)); c+=C*body*(.5+.9*tur)+HOT*core*1.1; } }
    c+=C*gl(d,.05)*smoothstep(.1,.6,q.y)*.55; c+=C*dots(vec2(q.x*9.,q.y*6.-T*4.),.16,.3)*smoothstep(.0,.06,d)*smoothstep(.42,.1,d)*smoothstep(.3,.7,q.y)*.9; c+=C*gl(d,.018)*.35; }
  else if(m==2){ // Plasma edge: threads of plasma writhe round the edge.
    float hz=fbm(cs*2.2+vec2(T*.35,-T*.2)+uSeed); for(int i=0;i<4;i++){ float fi=float(i); float o=(n2(cs*(2.2+fi)+vec2(T*(.5+.12*fi),fi*4.-T*.3)+uSeed)-.5)*(.17+.03*fi)+(n2(cs*9.+T*1.1+fi*7.)-.5)*.045; float w=.007+.007*n2(cs*4.-T+fi*3.); float s=.4+1.1*n2(cs*2.6-T*.8+fi*9.); c+=mix(C,HOT,.35+.3*step(fi,.5))*gl(d-o,w*1.4)*s*.95+C*gl(d-o,.045)*s*.30; } c+=C*gl(d,.13)*hz*.42; c+=HOT*dots(vec2(a/TAU*40.+T*.8,d*13.-T*.4),.13,.3)*gl(d,.14)*.8; }
  else if(m==3){ // Cells: a rim of small cells switches on and off in waves.
    vec2 g=q*8.6; vec4 h=grid(g); vec2 mid=(g-h.xy)/8.6; float dc=edge(mid); float on=smoothstep(.125,.095,abs(dc+.015)); vec3 k=h3(h.zw+uSeed); float am=atan(mid.y,mid.x); float w=pow(.5+.5*cos(am-T*1.1),5.)+pow(.5+.5*cos(am+T*.7+2.),7.)*.8; float lit=.12+.95*w*(.5+.7*k.x)+.8*pow(.5+.5*sin(T*(1.2+k.y*2.)+k.z*TAU),18.); float hx=hexd(h.xy); float body=smoothstep(.45,.38,hx),ed=gl(hx-.40,.05); c+=on*lit*(C*body*.62+HOT*ed*.62); c+=C*gl(d,.16)*w*.22; }
  else if(m==4){ // Charge: light climbs both sides and meets at the top.
    float ph=fract(T/2.4),front=ph*1.75-.1; float y=(.86-q.y)/1.72; float beh=front-y; float lit=smoothstep(-.015,.02,beh)*exp(-max(beh,0.)*2.1)*(1.-smoothstep(.72,1.,ph)*.6); float tw=n2(vec2(y*16.-T*3.,sign(q.x)*4.)+uSeed); c+=mix(C,HOT,lit*.6)*gl(d,.016+.012*tw)*(.28+1.5*lit*(.6+.6*tw))+C*gl(d,.07)*lit*.6; float hd=gl(beh,.028)*step(front,1.02)*step(0.,front); c+=HOT*hd*gl(d,.045)*1.4+C*hd*gl(d,.14)*.7; float f=(front-1.)/.3; if(f>0.){ vec2 e=q-vec2(0.,-rim(-1.5708)); float k=exp(-f*3.2); c+=(HOT*exp(-dot(e,e)*70.)*1.5+C*exp(-dot(e,e)*12.)*.65)*k; c+=mix(C,HOT,.4)*gl(d-f*.10,.02)*k*.5*smoothstep(.6,-.4,q.y); c+=HOT*dots(vec2(atan(e.y,e.x)*4.,length(e)*9.-f*5.),.15,.45)*k*smoothstep(.55,.05,length(e))*1.1; } }
  else if(m==5){ // Phase shift: the edge slips into two ghosts, trembles and snaps back whole.
    float ph=fract(T/2.9); float o=smoothstep(.12,.42,ph)*(1.-smoothstep(.60,.65,ph)); float jit=(h3(vec2(floor(q.y*17.),floor(T*16.))).x-.5)*.085*o*step(.62,h3(vec2(floor(q.y*17.),floor(T*9.)+4.)).y); vec2 of=vec2(.10*o+jit,.018*o); float w=.015+.007*o; vec3 A=mix(C,vec3(1.,.35,.12),.55*o),B=mix(C,vec3(.25,.85,1.),.9*o); float br=.6+.25*sin(ph*TAU); float sc=.65+.35*sin(q.y*95.-T*7.)*o; c+=A*(gl(edge(q-of),w)+.30*gl(edge(q-of),.05))*(br+.45*o)*sc+B*(gl(edge(q+of),w)+.30*gl(edge(q+of),.05))*(br+.45*o)*sc; float sn=ph-.635; if(sn>0.){ float k=exp(-sn*13.); c+=HOT*gl(d,.022)*k*1.3+C*gl(d-sn*.35,.05)*k*.9+C*in_*k*.10; } }
  else if(m==6){ // Mist: cold light rolls out from under the tile.
    float e=max(d,0.); vec2 o=cs*e; float f=fbm(q*2.7-cs*T*.32+vec2(0.,-T*.05)+uSeed),f2=fbm(q*6.-cs*T*.55+f*1.4+uSeed*2.); float body=smoothstep(.0,.03,d)*exp(-e*5.2)*smoothstep(.30,.75,f*.75+f2*.4); float br=.75+.25*sin(T*1.4); c+=mix(C,HOT,.25*f2)*body*1.15*br; c+=C*gl(d,.022)*(.4+.35*br); c+=HOT*dots(vec2(a/TAU*30.,e*8.-T*.6),.12,.3)*smoothstep(.0,.05,d)*exp(-e*6.)*.8; }
  else if(m==7){ // Cutter: a white-hot point cuts round the edge; the cut glows and cools, sparks fly.
    float sp=T/3.4; float s=fract(a/TAU),beh=fract(sp-s); float cool=exp(-beh*4.2); vec3 h=mix(vec3(.75,.16,.02),mix(C,HOT,smoothstep(.55,1.,cool)),smoothstep(.02,.5,cool)); c+=h*gl(d,.010+.012*cool)*(.30+1.35*cool)+vec3(1.,.42,.1)*gl(d,.05)*cool*cool*.6; float pa=sp*TAU; vec2 p=vec2(cos(pa),sin(pa))*rim(pa); vec2 e=q-p; float fl=.85+.3*n2(vec2(T*22.,1.)); c+=HOT*exp(-dot(e,e)*1500.)*2.*fl+vec3(1.,.72,.34)*exp(-dot(e,e)*90.)*.75*fl;
    for(int i=0;i<14;i++){ float fi=float(i); float life=.30+.35*h3(vec2(fi,1.)).x; float ti=T/life+fi*.137; float n=floor(ti),u=fract(ti); vec3 k=h3(vec2(n*1.7+fi*3.1,fi)); float a0=(T-u*life)/3.4*TAU; vec2 p0=vec2(cos(a0),sin(a0)); vec2 b=p0*rim(a0); vec2 v=(p0*(.35+.9*k.x)-vec2(-p0.y,p0.x)*(.25+1.*k.y))*.9; float t=u*life; vec2 g=q-(b+v*t+vec2(0.,1.1)*t*t); vec2 vd=normalize(v+vec2(0.,2.2)*t); vec2 l=vec2(dot(g,vd),dot(g,vec2(-vd.y,vd.x))); c+=mix(HOT,vec3(1.,.4,.08),u)*exp(-(l.x*l.x*900.+l.y*l.y*9000.))*(1.-u*u)*1.5; } }
  else if(m==8){ // The well: a shaft of light opens under the plate; points sink into it.
    float h=clamp(1.+d/.7794,0.,1.); float v=log(max(h,.02))*2.3; float ds=max(smoothstep(.04,.6,h),0.); float ring=pow(.5+.5*cos((v+T*.32)*TAU),16.); float sd=pow(abs(cos(a*3.)),60.); float nz=n2(vec2(a*3.,v*2.+T*.6)+uSeed); c+=C*ring*ds*(.04+1.1*nz*nz*nz)*(.4+.6*h); c+=C*gl(d+.02,.03)*.55; c+=C*.10*h*h; vec2 g=vec2(a/TAU*24.,v*2.4+T*.9); c+=HOT*dots(vec2(mod(g.x,24.),g.y),.14*(1.+.3*(1.-h)),.42)*ds*1.0; c+=C*sd*.10*ds; c*=smoothstep(.015,-.01,d); cover=.16*(1.-h)*in_; }
  else if(m==9){ // Circuit: packets of energy run along traces from the edge to the middle.
    float k=floor(a/TAU*6.+.5); vec2 p=rot(-k*TAU/6.)*q; float h=p.x/.7794; float w=p.y; float id=k+uSeed*.37; float g=0.,pk=0.; for(int i=0;i<4;i++){ float fi=float(i); float tr=-.30+.20*fi; vec3 z=h3(vec2(mod(k,6.)*2.3+fi,uSeed)); float inner=.42+.30*z.x; float yy=h>inner+.12?tr:h>inner?mix(tr*.55,tr,(h-inner)/.12):tr*.55; float ln=gl(w-yy,.011)*smoothstep(.30,.34,h)*step(h,1.); float s=fract(h*.9+T*(.32+.25*z.y)+z.z); float pkt=exp(-(1.-s)*14.)+.0; g+=ln; pk+=(gl(w-yy,.012)*1.2+gl(w-yy,.035)*.55)*pkt*smoothstep(.30,.36,h)*step(h,1.); vec2 pad=vec2(h-.32,(w-tr*.55)/.78); pk+=exp(-dot(pad,pad)*900.)*(.35+1.1*exp(-fract(T*(.32+.25*z.y)+z.z+.29)*5.)); } c+=C*g*.26+mix(C,HOT,.55)*pk*1.15; c+=C*gl(d+.015,.022)*(.5+.25*sin(T*1.7)); c*=smoothstep(.012,-.01,d); }
  else if(m==10){ // Pools: slow drops of plasma melt into each other on the plate.
    float f=0.; for(int i=0;i<7;i++){ float fi=float(i); vec3 z=h3(vec2(fi,uSeed)); vec2 p=vec2(sin(T*(.19+.17*z.x)+z.y*TAU),cos(T*(.23+.15*z.y)+z.z*TAU))*(.34+.28*z.x); vec2 e=q-p; f+=(.012+.013*z.z)/(dot(e,e)+.016); } f+=.20*smoothstep(-.22,0.,d); float b=smoothstep(.72,1.05,f),rm=gl(f-.84,.13); vec2 w=q*3.2+vec2(T*.12,-T*.09)+uSeed; float n=fbm(w+fbm(w+T*.15)*1.6); float vein=pow(1.-abs(2.*n-1.),5.); c+=(vec3(1.,.26,.03)*(.20+.25*n)+C*vein*.6+HOT*vein*vein*.35)*b*mix(.45,1.,smoothstep(.12,.42,length(q)))+mix(C,HOT,.3)*rm*(.25+.6*n)+C*.16*smoothstep(.2,.8,f)+C*gl(d+.02,.025)*.45; c*=smoothstep(.015,-.01,d); }
  else { // Landing lights: rows of lights run in from the six corners.
    for(int i=0;i<6;i++){ float an=float(i)*TAU/6.-1.5708; vec2 u=vec2(cos(an),sin(an)); float x=dot(q,u),y=dot(q,vec2(-u.y,u.x)); if(x<.1) continue; for(int j=0;j<5;j++){ float fj=float(j); float at=.74-.115*fj; float s=fract(T*.75-fj*.12); float k=.22+1.3*exp(-s*4.2)*smoothstep(0.,.04,s); vec2 e=vec2(x-at,y); float dd=dot(e,e); c+=k*(HOT*exp(-dd*(2100.+fj*450.))*1.1+C*exp(-dd*190.)*.55); } float s=fract(T*.75)*1.7; c+=C*gl(y,.02+.03*(1.-x))*exp(-max(.80-s*.75-x,0.)*30.)*exp(-max(x-.80+s*.75,0.)*7.)*.35*smoothstep(1.4,.6,s); } c+=C*gl(d+.012,.02)*.5; c*=smoothstep(.012,-.01,d); }
  c=1.-exp(-c*1.35); c*=smoothstep(${REACH.toFixed(2)},${(REACH - 0.18).toFixed(2)},max(abs(q.x),abs(q.y)))*uK; c+=(h3(gl_FragCoord.xy).x-.5)/300.*step(.004,max(c.r,max(c.g,c.b)));
  finalColor=vec4(max(c,0.),clamp(max(cover,max(c.r,max(c.g,c.b))*uCol.a),0.,1.)*uK); }`;

interface One {
  mesh: Mesh<MeshGeometry, Shader>;
  u: UniformGroup;
}

// -- The same, by itself: the small moving pictures on the Features page ------------------------------------

let alone: { gl: WebGL2RenderingContext; at: (n: string) => WebGLUniformLocation | null } | null | undefined;
/** Paints one look on a canvas of its own, `side` points across; undefined: no graphics card here. */
export function paintAura(look: AuraLook, side: number, t: number, colour: number, veil = 0): HTMLCanvasElement | undefined {
  if (alone === undefined) {
    alone = null;
    const gl = document.createElement("canvas").getContext("webgl2", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, depth: false, powerPreference: "low-power" });
    if (gl) {
      const p = gl.createProgram()!;
      const vs = `out vec2 vQ; void main(){ vec2 a=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vQ=vec2(a.x,-a.y)*${REACH.toFixed(2)}; gl_Position=vec4(a,0.,1.); }`;
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, FS]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, `#version 300 es\n${src}`);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (gl.getProgramParameter(p, gl.LINK_STATUS)) {
        gl.useProgram(p);
        alone = { gl, at: (n) => gl.getUniformLocation(p, n) };
      }
    }
  }
  if (!alone || alone.gl.isContextLost()) return undefined;
  const { gl, at } = alone;
  const cv = gl.canvas as HTMLCanvasElement;
  if (cv.width !== side || cv.height !== side) cv.width = cv.height = side;
  gl.viewport(0, 0, side, side);
  gl.uniform1f(at("uT"), t + 20);
  gl.uniform1f(at("uSeed"), 5);
  gl.uniform1f(at("uK"), 1);
  gl.uniform1f(at("uMode"), AURAS.indexOf(look));
  gl.uniform1f(at("uRound"), ROUND[features().corners]);
  gl.uniform4f(at("uCol"), ((colour >> 16) & 255) / 255, ((colour >> 8) & 255) / 255, (colour & 255) / 255, veil);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return cv;
}

/** Every one shown this picture: `begin()`, `put(...)` for each, `end()`. */
export class Auras {
  readonly layer = new Container();
  private pool: One[] = [];
  private n = 0;
  private program: GlProgram | undefined;
  private quad: MeshGeometry | undefined;

  begin(): void {
    this.n = 0;
  }
  /** `t`: seconds; `colour` 0xrrggbb; `veil` 0..1: how far it covers what is under it (0: pure light). */
  put(look: AuraLook, x: number, y: number, size: number, t: number, o: { alpha?: number; colour?: number; seed?: number; veil?: number } = {}): void {
    const one = (this.pool[this.n] ??= this.make());
    this.n++;
    const v = one.u.uniforms as Record<string, number | Float32Array>;
    const c = o.colour ?? 0xffb84a;
    v.uT = (t % 1800) + 20;
    v.uSeed = Math.abs(o.seed ?? 0) % 97;
    v.uK = o.alpha ?? 1;
    v.uMode = AURAS.indexOf(look);
    v.uRound = ROUND[features().corners];
    v.uCol = new Float32Array([((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, o.veil ?? 0]);
    one.u.update();
    one.mesh.position.set(x, y);
    one.mesh.scale.set(size * REACH);
    one.mesh.visible = true;
  }
  end(): void {
    for (let i = this.n; i < this.pool.length; i++) this.pool[i]!.mesh.visible = false;
  }
  private make(): One {
    this.program ??= GlProgram.from({ vertex: VS, fragment: FS, name: "auras" });
    this.quad ??= new MeshGeometry({ positions: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
    const f = { value: 0, type: "f32" as const };
    const u = new UniformGroup({ uT: { ...f }, uSeed: { ...f }, uK: { ...f }, uMode: { ...f }, uRound: { ...f }, uCol: { value: new Float32Array(4), type: "vec4<f32>" } });
    const mesh = new Mesh({ geometry: this.quad, shader: new Shader({ glProgram: this.program, resources: { auras: u } }) });
    mesh.eventMode = "none";
    this.layer.addChild(mesh);
    return { mesh, u };
  }
}
