/**
 * Fields of light round and on the tiles, drawn by a shader inside the Field itself (so they lie down with a
 * tilted board and ride on a moving tile): the Barrier's energy shield and the "ready to tap" looks made new
 * on 2026-12-26 (designer: "left the old one ... Create an upgrade"; Aura, Ripple, Gyroscope, Helix, Radar,
 * Field lines, Constellation, Tide, Haze, Beacon and Glitter edge replaced). Each is worked out from the
 * hexagon's own outline, with the corners chosen in Features. Looks only.
 * Designer 2026-12-27 (later): Shutters, Coil, Stardust, Liquid light, Raised frame (units), Caustics and Iris
 * (sectors) in place of Original, Embers, Gather, Current, Scan, Glow breath and Warp.
 */

import { Container, GlProgram, Mesh, MeshGeometry, RenderTexture, Shader, UniformGroup, type WebGLRenderer } from "pixi.js";
import { pixiAhead } from "./shaderAhead.js";
import { type Corner, features } from "./features.js";

/** The order in the shader. */
export const AURAS = ["barrier", "thrusters", "plasma", "cells", "charge", "phase", "mist", "cutter", "well", "circuit", "pools", "landing", "shutters", "coil", "stardust", "liquid", "lift", "caustics", "iris"] as const;
export type AuraLook = (typeof AURAS)[number];
export const isAura = (x: string): x is AuraLook => (AURAS as readonly string[]).includes(x);
/** The picture reaches this many tile sizes from the middle. */
const REACH = 1.7;
export const AURA_REACH = REACH;
/** The Barrier's light, and how far each kind covers what is under it. */
export const BARRIER_LIGHT = 0x59c8ff;
/** The light of a Dark or Cleared sector that is ready (deeper: it lies on blue). */
export const SECTOR_LIGHT = 0xff9d2a;
/** The Light shell's calm, 0..1, `s` seconds after the Barrier formed: full for 1.2 s, then down over 2.8 s. */
export const barrierCalm = (s: number): number => {
  const k = Math.min(1, Math.max(0, (s - 1.2) / 2.8));
  return k * k * (3 - 2 * k);
};
export const VEIL = { barrier: 0.5, ready: 0.45, sector: 0.85 };
/** How round the shader's hexagon is, so that its corners lie on those of `hexOutline`. (Never call the uniform uRound: PixiJS has its own.) */
export const ROUND: Record<Corner, number> = { original: 0, soft: 0.13, round: 0.28, pebble: 0.5, bevel: 0.3 };

/** Shapes and noise for the shaders of the tile lights (alertLights.ts too). Needs the uniforms uSeed and uCorner. */
export const LIB = `#define TAU 6.2831853
vec3 h3(vec2 q){ vec3 a=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yxz+33.33); return fract((a.xxy+a.yzz)*a.zyx); }
float n2(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h3(i).x,h3(i+vec2(1.,0.)).x,f.x),mix(h3(i+vec2(0.,1.)).x,h3(i+1.).x,f.x),f.y); }
float fbm(vec2 q){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n2(q); q=mat2(1.6,1.2,-1.2,1.6)*q+3.7; a*=.5; } return s/.9375; }
float gl(float x,float w){ return exp(-x*x/(w*w)); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
// Distance to the tile's edge in tile sizes (inside: below 0).
float hexd(vec2 q){ q=abs(q); return max(q.x,q.x*.5+q.y*.8660254); }
float edge(vec2 q){ float R=uCorner*.78; q=abs(q); if(R<.01) return hexd(q)-.7794; float a=.7794-R; vec2 k=vec2(-.5,.8660254); vec2 p=q.yx; k=vec2(-.8660254,.5); p-=2.*min(dot(k,p),0.)*k; p-=vec2(clamp(p.x,-.57735*a,.57735*a),a); return length(p)*sign(p.y)-R; }
float rim(float a){ vec2 d=vec2(cos(a),sin(a)); float r=.85; for(int i=0;i<4;i++) r-=edge(d*r); return r; }
// Small hexagons: xy from the nearest one's middle, zw its number.
vec4 grid(vec2 q){ vec2 s=vec2(1.,1.7320508); vec4 c=floor(vec4(q,q-vec2(.5,1.))/s.xyxy)+.5; vec4 h=vec4(q-c.xy*s,q-(c.zw+.5)*s); return dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,c.xy):vec4(h.zw,c.zw+7.5); }
// Cracks: how far from the line between two cells (0 on it).
float vor(vec2 q){ vec2 i=floor(q),f=fract(q); float a=9.,b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); float l=length(g+h3(i+g+uSeed).xy*.86-f); if(l<a){ b=a; a=l; } else b=min(b,l); } return b-a; }
float dots(vec2 q,float r,float share){ vec2 c=floor(q); vec3 h=h3(c+uSeed); vec2 e=fract(q)-.5-(h.xy-.5)*.5; return exp(-dot(e,e)/(r*r*(.4+h.y)))*step(1.-share,h.z); }
`;
const FS = `precision highp float; in vec2 vQ; out vec4 finalColor;
uniform float uT,uSeed,uK,uMode,uCorner,uCalm; uniform vec4 uCol;
#define T uT
${LIB}const vec3 HOT=vec3(1.,.93,.78);
void main(){
  vec2 q=vQ; float r=length(q),a=atan(q.y,q.x),d=edge(q); float in_=smoothstep(.01,-.01,d); vec3 c=vec3(0.),C=uCol.rgb; float cover=0.; int m=int(uMode+.5); vec2 cs=q/max(r,.001);
  if(m==0){ // Barrier: a shell of hexagonal cells, seen from above; the light runs over it in waves (uCalm: clear in the middle, quiet).
    float R=1.0; float u=r/R; float halo=exp(-max(r-R,0.)*7.)*step(R-.01,r);
    if(u<1.){ float z=sqrt(1.-u*u); vec2 g=q*(asin(min(u,.999))/max(u,.001))/R*3.7+vec2(0.,.0); vec4 h=grid(rot(.16*sin(T*.21))*g*1.); float side=.5-hexd(h.xy); vec3 k=h3(h.zw+uSeed); float fr=pow(u,4.5); float wave=gl(fract(T*.24+uSeed*.13)*3.4-1.7-dot(q/R,vec2(.45,.89)),.26); float wave2=gl(fract(T*.17+.5)*3.4-1.7-dot(q/R,vec2(-.8,.6)),.2); float flow=n2(g*1.4+vec2(T*.5,-T*.35)); float ln=gl(side,.045)+.35*gl(side,.13); float spark=pow(.5+.5*sin(T*(1.+2.*k.y)+k.x*TAU),14.); float base=mix(.10+.75*fr,.05+.60*fr*fr,uCalm); float open_=mix(1.,smoothstep(.35,1.,u),uCalm); wave*=mix(1.,.34,uCalm); wave2*=mix(1.,.18,uCalm); spark*=1.-uCalm;
      c+=open_*C*ln*(base*(.35+1.1*flow)+.75*wave+.45*wave2)*.95; c+=open_*C*(mix(.035,.0,uCalm)+mix(.55,.34,uCalm)*fr*(.5+.7*flow)+.10*wave+.16*spark*(.35+fr)); c+=open_*vec3(.85,1.,1.)*ln*(wave*.35+fr*.25*flow);
      vec3 nn=vec3(q/R,z); c+=vec3(.8,.97,1.)*pow(max(dot(nn,normalize(vec3(-.45,-.62,.62))),0.),26.)*.34*(1.-.7*uCalm); c+=mix(1.,.62,uCalm)*vec3(.75,.95,1.)*gl(u-.975,.035)*(.12+.85*pow(n2(cs*3.+T*.6),1.5)); cover=mix(.10*fr+.04,.05*fr,uCalm); }
    c+=mix(1.,.6,uCalm)*C*halo*.5*(.6+.6*n2(cs*3.+T*.5)); float an=a/TAU*26.; c+=vec3(.7,.95,1.)*dots(vec2(mod(an+T*.55,26.),(r-R)*11.+3.),.15,.5)*gl(r-R,.10)*1.1*(1.-.6*uCalm); }
  else if(m==1){ // Thrusters: small ion jets idle under the two lower edges, in the gap between the tiles.
    float x=abs(q.x); for(int i=0;i<2;i++){ float nx=.22+.28*float(i); vec2 p=vec2(nx,.62); for(int j=0;j<4;j++) p.y-=edge(p)*1.1; vec2 e=vec2(x,q.y)-p; float fl=.85+.3*n2(vec2(T*2.2+float(i)*5.,sign(q.x)*3.+uSeed)); float y=e.y/(.150*fl); if(y>-.4&&y<1.3){ float tur=n2(vec2(e.x*20.,e.y*12.-T*2.4)+uSeed); float w=.056+.014*y; c+=(C*.60*(.6+.6*tur)+HOT*.22*gl(e.x,w*.5)*smoothstep(.8,.0,y))*gl(e.x,w)*smoothstep(-.35,.1,y)*smoothstep(1.2,.15,y); } }
    c+=C*gl(d,.022)*(.16+.30*smoothstep(.1,.6,q.y))*(.85+.15*sin(T*1.6)); }
  else if(m==2){ // Plasma edge: two fine threads of plasma lie along the edge and stir a little.
    for(int i=0;i<2;i++){ float fi=float(i); float o=(n2(cs*(2.4+fi)+vec2(T*(.20+.07*fi),fi*4.-T*.13)+uSeed)-.5)*.075+.004; float s=.12+.95*pow(n2(cs*1.9-T*.30+fi*9.+uSeed),1.6); c+=mix(C,HOT,.30-.2*fi)*gl(d-o,.010)*s*.95+C*gl(d-o,.032)*s*.26; } c+=C*gl(d,.012)*.14; }
  else if(m==3){ // Cells: a fine rim of small cells; a slow wave of light goes round it.
    vec2 g=q*11.; vec4 h=grid(g); vec2 mid=(g-h.xy)/11.; float dc=edge(mid); float on=smoothstep(.062,.045,abs(dc-.004)); vec3 k=h3(h.zw+uSeed); float am=atan(mid.y,mid.x); float w=pow(.5+.5*cos(am-T*.55),4.); float lit=.10+.46*w*(.55+.6*k.x)+.10*sin(T*(.5+k.y*.6)+k.z*TAU)*k.x; float hx=hexd(h.xy); c+=on*max(lit,0.)*(C*smoothstep(.45,.36,hx)*.55+HOT*gl(hx-.40,.05)*.30); }
  else if(m==4){ // Charge: light climbs both sides slowly and meets at the top.
    float ph=fract(T/4.2+uSeed*.17),front=ph*1.55-.1; float y=(.86-q.y)/1.72; float beh=front-y; float lit=smoothstep(-.05,.05,beh)*exp(-max(beh,0.)*1.5)*(1.-smoothstep(.70,1.,ph)); c+=mix(C,HOT,lit*.35)*gl(d,.013)*(.16+.62*lit)+C*gl(d,.040)*lit*.24; float f=(front-.98)/.45; if(f>0.){ vec2 e=q-vec2(0.,-rim(-1.5708)); float k=smoothstep(0.,.2,f)*exp(-f*2.6); c+=C*gl(d,.020)*exp(-dot(e,e)*9.)*k*.9; } }
  else if(m==5){ // Phase shift: the edge drifts apart into two faint ghosts and comes together again.
    float o=pow(.5-.5*cos(T*TAU/5.2),2.); vec2 of=vec2(.034*o,.006*o); vec3 A=mix(C,vec3(1.,.42,.16),.55*o),B=mix(C,vec3(.35,.85,1.),.75*o); float b=.34+.10*o; c+=A*(gl(edge(q-of),.012)+.22*gl(edge(q-of),.035))*b+B*(gl(edge(q+of),.012)+.22*gl(edge(q+of),.035))*b; }
  else if(m==6){ // Energy mist: a low mist of light lies along the inside of the edge; it never leaves its own tile.
    float e=max(-d,0.); float f=fbm(q*2.6+vec2(T*.10,-T*.07)+uSeed),f2=fbm(q*5.2+vec2(-T*.13,T*.05)+f*1.3+uSeed*2.); float body=exp(-e*7.5)*smoothstep(.32,.78,f*.6+f2*.5); c+=mix(C,HOT,.35*f2)*body*.62*(.85+.15*sin(T*1.1)); c+=C*gl(d+.010,.014)*(.22+.10*sin(T*1.1)); c*=smoothstep(.016,-.004,d); }
  else if(m==7){ // Cutter: a small hot point goes slowly round the edge; the cut glows behind it and cools.
    float sp=T/6.5+uSeed*.11; float beh=fract(sp-fract(a/TAU)); float cool=exp(-beh*5.); vec3 h=mix(vec3(.75,.24,.05),mix(C,HOT,smoothstep(.6,1.,cool)),smoothstep(.02,.5,cool)); c+=h*gl(d,.010+.006*cool)*(.24+.62*cool)+C*gl(d,.032)*cool*cool*.22; float pa=sp*TAU; vec2 e=q-vec2(cos(pa),sin(pa))*rim(pa); c+=HOT*exp(-dot(e,e)*1800.)*.9+C*exp(-dot(e,e)*260.)*.34;
    for(int i=0;i<4;i++){ float fi=float(i); float ti=T/.7+fi*.27; float n=floor(ti),u=fract(ti); vec3 k=h3(vec2(n*1.7+fi*3.1,fi)); float a0=(sp-u*.7/6.5)*TAU; vec2 p0=vec2(cos(a0),sin(a0)); vec2 l=q-p0*(rim(a0)+u*(.03+.06*k.x))+vec2(-p0.y,p0.x)*u*(.04+.08*k.y); c+=mix(HOT,vec3(1.,.5,.15),u)*exp(-dot(l,l)*9000.)*(1.-u)*.7; } }
  else if(m==8){ // The well: faint rings and a few points of light sink slowly into the plate.
    float h=clamp(1.+d/.7794,0.,1.); float v=log(max(h,.02))*1.5; float ds=smoothstep(.10,.75,h)*smoothstep(1.02,.9,h); c+=C*pow(.5+.5*cos((v+T*.13)*TAU),22.)*ds*.17; vec2 g=vec2(a/TAU*14.,v*1.8+T*.34); c+=mix(C,HOT,.6)*dots(vec2(mod(g.x,14.),g.y),.11,.26)*ds*.5; c+=C*gl(d+.016,.018)*(.26+.08*sin(T*1.3)); c*=smoothstep(.015,-.01,d); cover=.08*(1.-h)*in_; }
  else if(m==9){ // Circuit: fine faint traces; now and then a packet of light runs along one.
    float k=floor(a/TAU*6.+.5); vec2 p=rot(-k*TAU/6.)*q; float h=p.x/.7794,w=p.y; for(int i=0;i<3;i++){ float fi=float(i); float tr=-.26+.26*fi; vec3 z=h3(vec2(mod(k,6.)*2.3+fi,uSeed)); float inner=.50+.25*z.x; float yy=h>inner+.12?tr:h>inner?mix(tr*.55,tr,(h-inner)/.12):tr*.55; float ln=gl(w-yy,.009)*smoothstep(.36,.50,h)*step(h,1.); float s=fract(h*.55+T*(.10+.07*z.y)+z.z); c+=C*ln*.11+mix(C,HOT,.4)*(gl(w-yy,.011)*.62+gl(w-yy,.030)*.16)*exp(-(1.-s)*18.)*smoothstep(.36,.5,h)*step(h,1.); } c+=C*gl(d+.015,.018)*(.26+.10*sin(T*1.3)); c*=smoothstep(.012,-.01,d); }
  else if(m==10){ // Pools: a few soft drops of light melt slowly into each other on the plate.
    float f=0.; for(int i=0;i<5;i++){ float fi=float(i); vec3 z=h3(vec2(fi,uSeed)); vec2 p=vec2(sin(T*(.10+.08*z.x)+z.y*TAU),cos(T*(.12+.07*z.y)+z.z*TAU))*(.30+.26*z.x); vec2 e=q-p; f+=(.012+.012*z.z)/(dot(e,e)+.020); } float n=fbm(q*2.4+vec2(T*.06,-T*.05)+uSeed); c+=C*smoothstep(.55,1.25,f)*(.10+.13*n)+mix(C,HOT,.2)*gl(f-.84,.10)*.17+C*gl(d+.016,.018)*(.24+.08*sin(T*1.2)); c*=smoothstep(.015,-.01,d); }
  else if(m==11){ // Landing lights: small lights run in from the six corners, one soft wave at a time.
    float ph=fract(T/3.6); for(int i=0;i<6;i++){ float an=float(i)*TAU/6.-1.5708; vec2 u=vec2(cos(an),sin(an)); float x=dot(q,u),y=dot(q,vec2(-u.y,u.x)); if(x<.1) continue; for(int j=0;j<4;j++){ float fj=float(j); float s=ph-.10*fj-.04; float k=.13+.60*smoothstep(0.,.09,s)*exp(-max(s,0.)*5.5); vec2 e=vec2(x-.70+.115*fj,y); float dd=dot(e,e); c+=k*(mix(C,HOT,.6)*exp(-dd*2600.)*.9+C*exp(-dd*420.)*.30); } } c+=C*gl(d+.012,.016)*.26; c*=smoothstep(.012,-.01,d); }
  else if(m==12){ // Shutters: a short bar on each side slides out a little and back, light behind it.
    float k=floor(a/TAU*6.+.5); vec2 p=rot(-k*TAU/6.)*q; float o=.5-.5*cos(T*TAU/3.4-abs(k)*.35); float h=p.x-.782-.036*o,w=abs(p.y); float len=.17+.05*o; float bar=max(abs(h)-.0065,w-len); c+=mix(C,HOT,.35*o)*(smoothstep(.006,-.003,bar)*(.52+.26*o)+gl(max(bar,0.),.026)*(.12+.12*o)); c+=C*gl(d,.011)*(.20+.25*gl(w,.16)*o); c+=C*gl(w-len-.03,.010)*gl(h,.012)*.5; }
  else if(m==13){ // Coil: two strands of light are wound round the edge and turn slowly.
    float s=a*11.-T*.9; for(int i=0;i<2;i++){ float ph=s+float(i)*3.1416; float o=sin(ph)*.024,z=.5+.5*cos(ph); c+=mix(C,HOT,.45*z)*gl(d-o,.0075+.003*z)*(.14+.52*z)+C*gl(d-o,.026)*.09*z; } c*=.75+.35*n2(cs*2.+T*.25); }
  else if(m==14){ // Stardust: the finest dust lies along the edge; a slow wave makes it glitter.
    float w=n2(cs*1.7+vec2(T*.16,-T*.12)+uSeed); for(int i=0;i<2;i++){ float fi=float(i); vec2 g=vec2(a/TAU*(72.+34.*fi),d*(24.+12.*fi)+7.*fi+.5); vec2 id=floor(g); vec3 k=h3(id+uSeed+fi*31.); vec2 e=(fract(g)-.5-(k.xy-.5)*.5)*vec2(1.,1.); float tw=pow(.5+.5*sin(T*(.8+1.3*k.x)+k.y*TAU),5.); c+=mix(C,HOT,k.z*.8)*exp(-dot(e,e)*20.)*(.16+1.05*tw*smoothstep(.30,.75,w))*step(.34,k.z)*gl(d,.036); } c+=C*gl(d,.012)*(.16+.14*w); }
  else if(m==15){ // Liquid light: a thread of molten light on the edge swells and thins as it creeps round.
    float b=n2(cs*2.1+vec2(cos(T*.17),sin(T*.17))*1.4+uSeed),b2=n2(cs*4.3-vec2(T*.13,T*.09)+uSeed*2.); float w=.0035+.021*smoothstep(.42,.85,b*.7+b2*.3); float in2=smoothstep(.006,-.004,abs(d)-w); c+=mix(C*.8,mix(C,HOT,.75),smoothstep(w,-.2*w,abs(d+w*.35)))*in2*(.40+.42*smoothstep(.004,.02,w))+C*gl(max(abs(d)-w,0.),.018)*(.10+9.*w); }
  else if(m==16){ // Raised frame: a thin frame of light lifts off the card, hovers, and settles again.
    float k=.5-.5*cos(T*TAU/4.2); k=k*k*(3.-2.*k); vec2 of=vec2(0.,.050*k); float up=edge(q+of); c+=mix(C,HOT,.35*k)*(gl(up,.010)*(.44+.24*k)+gl(up,.030)*.13); c+=C*gl(d,.014)*(.34-.20*k); float be=smoothstep(.0,.012,-d)*smoothstep(-.012,.004,up)+smoothstep(.0,.012,d)*smoothstep(.012,-.004,up); c+=C*be*k*.16*(.6+.6*n2(q*9.+T*.3)); }
  else if(m==17){ // Caustics: a slow net of light lies on the plate, as on the floor of a pool.
    vec2 w=q*2.7+.42*vec2(n2(q*3.+vec2(T*.22,uSeed)),n2(q*3.+vec2(uSeed+7.,-T*.19))); float v1=vor(w+vec2(T*.05,uSeed)),v2=vor(w*1.25+vec2(9.-T*.06,T*.045)); float v=gl(v1,.10)*.55+gl(v2,.10)*.45+(gl(v1,.30)*gl(v2,.30))*.75; float m2=.15+.85*n2(q*1.6+vec2(-T*.10,T*.07)+uSeed); c+=mix(C,HOT,.35*min(v,1.))*v*.30*smoothstep(.30,.85,m2); c+=C*gl(d+.016,.018)*(.24+.08*sin(T*1.2)); c*=smoothstep(.015,-.01,d); }
  else { // Iris: six thin blades over a light in the middle of the plate; the opening widens and closes slowly.
    float k=.5-.5*cos(T*TAU/5.2); k=k*k*(3.-2.*k); float ap=.10+.17*k; mat2 R0=rot(-.55*k); vec2 p=R0*q; float hx=hexd(p.yx)-ap; c+=mix(C,HOT,.5-.4*r)*smoothstep(.03,-.05,hx)*(.13+.20*k)*(.8+.3*n2(q*6.+T*.4))+C*exp(-max(hx,0.)*9.)*(.05+.11*k); for(int i=0;i<6;i++){ vec2 e=rot(float(i)*TAU/6.)*p; float ln=gl(e.y-ap,.0085)*smoothstep(-ap*.60,-ap*.50,e.x)*smoothstep(.66,.30,e.x); c+=mix(C,HOT,.3)*ln*(.24+.22*k); } c+=C*gl(d+.014,.017)*.26; c*=smoothstep(.012,-.01,d); }
  c=1.-exp(-c*1.35); c*=smoothstep(${REACH.toFixed(2)},${(REACH - 0.18).toFixed(2)},max(abs(q.x),abs(q.y)))*uK; c+=(h3(gl_FragCoord.xy).x-.5)/300.*step(.004,max(c.r,max(c.g,c.b)));
  finalColor=vec4(max(c,0.),clamp(max(cover,max(c.r,max(c.g,c.b))*uCol.a),0.,1.)*uK); }`;

// -- One look by itself: the small moving pictures on the Features page ------------------------------------

type Vals = Record<string, number | Float32Array>;
const rgba = (c: number, a: number) => new Float32Array([((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, a]);

/** Paints a shader of tile lights on a canvas of its own; undefined: no graphics card here. */
export function lightPainter(fs: string, reach: number): (side: number, vals: Vals) => HTMLCanvasElement | undefined {
  let alone: { gl: WebGL2RenderingContext; at: (n: string) => WebGLUniformLocation | null } | null | undefined;
  return (side, vals) => {
    if (alone === undefined) {
      alone = null;
      const gl = document.createElement("canvas").getContext("webgl2", { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, depth: false, powerPreference: "low-power" });
      if (gl) {
        const p = gl.createProgram()!;
        const vs = `out vec2 vQ; void main(){ vec2 a=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vQ=vec2(a.x,-a.y)*${reach.toFixed(2)}; gl_Position=vec4(a,0.,1.); }`;
        for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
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
    for (const [n, v] of Object.entries({ ...vals, uCorner: ROUND[features().corners] })) {
      if (typeof v === "number") gl.uniform1f(at(n), v);
      else gl.uniform4fv(at(n), v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return cv;
  };
}

// -- The same on the Field ------------------------------------------------------------------------------------

interface One {
  mesh: Mesh<MeshGeometry, Shader>;
  u: UniformGroup;
}

/** Tile lights of one shader, set afresh every picture: `begin()`, `set(...)` for each, `end()`. */
export class TileLights {
  readonly layer = new Container();
  private pool: One[] = [];
  private n = 0;
  private program: GlProgram | undefined;
  private quad: MeshGeometry | undefined;
  /** `names`: the shader's uniforms, apart from uCorner: a number, or "4" for a vec4. */
  constructor(private name: string, private fs: string, private reach: number, private names: Record<string, 1 | 4>) {}

  /** How many are shown. */
  get shown(): number {
    return this.n;
  }
  begin(): void {
    this.n = 0;
  }
  set(x: number, y: number, size: number, vals: Vals): void {
    const one = (this.pool[this.n] ??= this.make());
    this.n++;
    Object.assign(one.u.uniforms, vals, { uCorner: ROUND[features().corners] });
    one.u.update();
    one.mesh.position.set(x, y);
    one.mesh.scale.set(size * this.reach);
    one.mesh.visible = true;
  }
  /** Its shader made ready beside the game, then one drawn unseen: the first one shown would freeze the game. */
  async warm(renderer: () => WebGLRenderer | undefined): Promise<void> {
    const first = renderer();
    if (!first) return;
    await pixiAhead(first.gl, this.programOf(), ["aPosition", "aUV"]);
    const r = renderer();
    if (!r) return; // the Field was closed meanwhile
    const { mesh, u } = this.make();
    this.layer.removeChild(mesh);
    u.update();
    const to = RenderTexture.create({ width: 8, height: 8 });
    r.render({ container: mesh, target: to });
    to.destroy(true);
    mesh.destroy();
  }
  end(): void {
    for (let i = this.n; i < this.pool.length; i++) this.pool[i]!.mesh.visible = false;
  }
  private programOf(): GlProgram {
    const vertex = `in vec2 aPosition; in vec2 aUV; out vec2 vQ;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main(){ vQ=(aUV*2.-1.)*${this.reach.toFixed(2)}; gl_Position=vec4((uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix*vec3(aPosition,1.)).xy,0.,1.); }`;
    return (this.program ??= GlProgram.from({ vertex, fragment: this.fs, name: this.name }));
  }
  private make(): One {
    const glProgram = this.programOf();
    this.quad ??= new MeshGeometry({ positions: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
    const u = new UniformGroup(Object.fromEntries(Object.entries({ ...this.names, uCorner: 1 }).map(([k, n]) => [k, n === 4 ? { value: new Float32Array(4), type: "vec4<f32>" } : { value: 0, type: "f32" }])) as ConstructorParameters<typeof UniformGroup>[0]);
    const mesh = new Mesh({ geometry: this.quad, shader: new Shader({ glProgram, resources: { lights: u } }) });
    mesh.eventMode = "none";
    this.layer.addChild(mesh);
    return { mesh, u };
  }
}

interface AuraOpts {
  alpha?: number;
  colour?: number;
  seed?: number;
  /** 0..1: how far it covers what is under it (0: pure light). */
  veil?: number;
  /** 0..1: the Barrier's calm (clear in the middle, quiet). */
  calm?: number;
}
const auraVals = (look: AuraLook, t: number, o: AuraOpts): Vals => ({ uT: (t % 1800) + 20, uSeed: Math.abs(o.seed ?? 0) % 97, uK: o.alpha ?? 1, uMode: AURAS.indexOf(look), uCalm: o.calm ?? 0, uCol: rgba(o.colour ?? 0xffb84a, o.veil ?? 0) });

const painter = lightPainter(FS, REACH);
/** One look, `side` points across, at `t` seconds; undefined: no graphics card here. */
export const paintAura = (look: AuraLook, side: number, t: number, o: AuraOpts = {}): HTMLCanvasElement | undefined => painter(side, auraVals(look, t, { seed: 5, ...o }));

export class Auras extends TileLights {
  constructor() {
    super("auras", FS, REACH, { uT: 1, uSeed: 1, uK: 1, uMode: 1, uCalm: 1, uCol: 4 });
  }
  /** `t`: seconds; `colour` 0xrrggbb. */
  put(look: AuraLook, x: number, y: number, size: number, t: number, o: AuraOpts = {}): void {
    this.set(x, y, size, auraVals(look, t, o));
  }
}
