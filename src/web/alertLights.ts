/**
 * The animated Alert looks (Feature alertLook, designer 2026-12-27: "Lighpillar looks okay. But it's hard to
 * tell it apart from the card, as it blends. Alerts need to be animated. Create a few variants yourself. They
 * have to be noticeable, but not distracting"). Each is a small dark token on the tile's bottom corner, half
 * off the card so that it stands out from any colour, with one slow movement of its own and a soft red light
 * on the edge of the card near it. Drawn by a shader in the Field (tile lights, auras.ts). Looks only.
 */

import { LIB, TileLights, lightPainter } from "./auras.js";

/** The order in the shader. */
export const ALERTS = ["pillar", "sign", "core", "countdown", "fuse", "chevrons"] as const;
export type AlertLight = (typeof ALERTS)[number];
export const isAlertLight = (x: string): x is AlertLight => (ALERTS as readonly string[]).includes(x);
/** The picture reaches this many tile sizes from the middle of the tile. */
export const ALERT_REACH = 1.2;
/** The token: how far below the middle of the tile, and its radius (at least `least` points on small tiles). */
export const ALERT_TOKEN = { y: 0.86, r: 0.2, least: 9.5 };

const FS = `precision highp float; in vec2 vQ; out vec4 finalColor;
uniform float uT,uSeed,uK,uMode,uCorner,uPop,uR,uDim,uPx;
#define T uT
${LIB}
const vec3 RED=vec3(1.,.30,.10),AMB=vec3(1.,.66,.22),HOT=vec3(1.,.95,.80);
float seg(vec2 p,vec2 a,vec2 b){ vec2 u=p-a,v=b-a; return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.)); }
float ss(float w,float d){ return smoothstep(w,-w,d); }
// The "!": below 0 inside. A tapered bar and a dot.
float bang(vec2 p){ float k=clamp((p.y+.56)/.70,0.,1.); float bar=max(abs(p.x)-mix(.150,.075,k),abs(p.y+.21)-.35); vec2 e=p-vec2(0.,.42); return min(bar,length(e)-.125); }
float tri(vec2 p){ p.y-=.10; p.x=abs(p.x); return max(p.y-.56,dot(p-vec2(0.,-.92),vec2(.866,-.5))); }
void main(){
  vec2 q=vQ; float d=edge(q); int m=int(uMode+.5); vec3 c=vec3(0.); float cover=0.;
  float R=uR*max(uPop,.001); vec2 p=(q-vec2(0.,${ALERT_TOKEN.y.toFixed(2)}))/R; float px=uPx/R; float r=length(p);
  float slow=.5-.5*cos(T*TAU/2.6);
  // Soft red light on the card's edge near the token, and a faint line all round: this unit has an Alert.
  float near=exp(-max(.86-q.y,0.)*2.6); float rimK=(.30+.22*slow)*(m==4?.25:1.); c+=RED*(gl(d,.016)*(.22+.95*near)+gl(d,.050)*near*.55)*rimK; c+=RED*smoothstep(.02,-.02,d)*exp(-dot(p,p)*.10)*.26*(.6+.4*slow);
  vec3 g=vec3(0.); float sh=9.; // sh: distance to the token's outline
  if(m==0){ // Light pillar: a "!" of light stands on a dark plate; light climbs through it, motes rise from it.
    float b=bang((p-vec2(0.,-.30))/1.22)*1.22; float h=hexd(p-vec2(0.,.12))-.74; sh=min(h,b-.17); float climb=fract(T/2.6)*3.-.6; float run=gl(p.y-(.7-climb),.28); g+=mix(AMB,HOT,.55+.45*run)*ss(px,b)*(1.05+.45*run)+AMB*exp(-max(b,0.)*11.)*(.30+.22*slow)+RED*exp(-max(b,0.)*4.)*.07; g+=RED*gl(h+.05,.045)*step(0.,b-.13)*(.55+.3*slow);
    c+=mix(RED,AMB,.5)*gl(p.x,.30+.10*p.y*p.y*.2)*smoothstep(-.9,-1.4,p.y)*exp(-max(-p.y-1.2,0.)*1.5)*(.24+.20*slow); for(int i=0;i<4;i++){ float fi=float(i); float ti=T*.38+fi*.25; vec3 k=h3(vec2(floor(ti)+fi*7.,uSeed)); float u=fract(ti); vec2 e=p-vec2((k.x-.5)*.9+.10*sin(T*1.7+fi*2.),-.9-u*1.7); c+=mix(HOT,AMB,u)*exp(-dot(e,e)*150.)*sin(u*3.1416)*.95; } }
  else if(m==1){ // Warning sign: a dark glass triangle; light runs round its frame, the "!" swells slowly.
    vec2 z=p/1.12; float t=tri(z); sh=t-.10; float fr=gl(t+.05,.055); float an=atan(z.x,-(z.y-.16))/TAU; float s=fract(an-T/3.2),run=exp(-(1.-s)*4.5)*smoothstep(0.,.07,1.-s); g+=mix(RED,AMB,.45)*fr*(.60+.18*slow)+HOT*fr*run*1.05+RED*exp(-max(abs(t+.05)-.03,0.)*13.)*(.16+.30*run); float b=bang((z-vec2(0.,.13))/.70); g+=mix(AMB,HOT,slow)*ss(px,b)*(.72+.33*slow)+AMB*exp(-max(b,0.)*8.)*.22*slow; }
  else if(m==2){ // Reactor core: a hot core beats twice, then rests; a ring of light runs out from each beat.
    float ph=fract(T/2.8)*2.8; float b1=exp(-ph*4.5),b2=exp(-max(ph-.38,0.)*3.6)*step(.38,ph); float be=b1*.7+b2; sh=r-.94; g+=RED*gl(r-.84,.07)*(.62+.5*be); float tu=fbm(p*2.8+vec2(T*.30,-T*.22)); float co=.40+.10*be; g+=(mix(RED,AMB,.35+.65*tu)*.95+HOT*be*.45*exp(-r*r*6.))*ss(.10,r-co)+AMB*exp(-max(r-co,0.)*6.)*(.22+.55*be); for(int i=0;i<3;i++){ float a=float(i)*TAU/3.+T*.28; vec2 e=rot(a)*p; g+=vec3(.95,.42,.16)*ss(px,max(abs(e.x)-.055,abs(e.y+.68)-.09))*.8; } float o=(ph-.38)*1.5; if(o>0.&&o<1.4) c+=mix(AMB,RED,o*.7)*gl(r-.95-o*1.05,.055)*exp(-o*2.6)*.85; }
  else if(m==3){ // Countdown: marks round the "!" light one by one, flare together, and start again.
    float ph=fract(T/5.); float n=floor(min(ph/.80,1.)*12.+.001); float fl=smoothstep(.80,.83,ph)*exp(-max(ph-.83,0.)*15.); sh=r-1.02; float a=fract(atan(p.x,-p.y)/TAU+1.); float id=floor(a*12.),f=abs(fract(a*12.)-.5); float body=ss(px,abs(r-.84)-.085)*smoothstep(.42,.34,f); float on=step(id,n-.5)*step(ph,.995); float fresh=exp(-max(ph/.80*12.-id-1.,0.)*1.3)*on; g+=body*(vec3(.30,.10,.05)*(1.-on)+mix(RED,AMB,.25+.55*fl)*on*(.80+.5*fl)+HOT*(fresh*.40+fl*.45)); g+=RED*gl(r-.84,.17)*(.10*on+.55*fl); float b=bang(p/.72); g+=mix(AMB,HOT,.35+.65*fl)*ss(px,b)*(.88+.3*fl)+AMB*exp(-max(b,0.)*8.)*(.14+.4*fl); c+=RED*gl(r-1.05,.22)*fl*.5; }
  else if(m==4){ // Fuse: the card's lower edges smoulder; a glow creeps from the corner up both sides, embers drift off.
    float h=r-.60; sh=h; float b=bang(p/.56); g+=mix(AMB,HOT,.4)*ss(px,b)+RED*gl(h+.07,.06)*(.7+.3*slow)+AMB*exp(-max(b,0.)*7.)*.2; float al=clamp((.86-q.y)/1.10,0.,1.); float ph=fract(T/3.8),fr=ph*1.15; float beh=fr-al; float lit=smoothstep(-.03,.03,beh)*exp(-max(beh,0.)*2.2)*(1.-smoothstep(.70,1.,ph)); float lo=smoothstep(1.02,.75,al); float tw=n2(vec2(q.x*13.,q.y*13.-T*.9)+uSeed); c+=(RED*gl(d,.017)*(.40+.35*tw)+mix(RED,HOT,.55*lit)*gl(d,.018+.008*tw)*lit*1.15+RED*gl(d,.055)*(.12+.42*lit))*lo+RED*gl(d,.013)*.16*(1.-lo);
    for(int i=0;i<6;i++){ float fi=float(i); float ti=T*.42+fi*.167; vec3 k=h3(vec2(floor(ti)*3.+fi*5.,uSeed)); float u=fract(ti); float sx=(k.x-.5)*1.4; vec2 o=vec2(sx,.86-abs(sx)*.5774); vec2 e=q-o-vec2(.05*sin(T*1.3+fi*2.),-.24*u*(.5+k.y)); c+=mix(HOT,RED,u)*exp(-dot(e,e)*5200.)*sin(u*3.1416)*.9; } }
  else { // Rising chevrons: three marks light one after another, up into the card.
    float h=hexd(p)-.88; sh=h; g+=RED*gl(h+.05,.045)*.55; for(int i=0;i<3;i++){ float fi=float(i); vec2 e=p-vec2(0.,.42-.40*fi); float ds=min(seg(e,vec2(-.40,.16),vec2(0.,-.14)),seg(e,vec2(.40,.16),vec2(0.,-.14))); float s=fract(T/2.4-.13*fi); float k=smoothstep(0.,.06,s)*exp(-s*3.2); g+=mix(RED,mix(AMB,HOT,k),.25+.75*k)*ss(px,ds-.075)*(.46+.85*k)+AMB*exp(-max(ds-.07,0.)*8.)*k*.40; } }
  float seat=ss(px,sh); g=1.-exp(-g*2.3); g=mix(vec3(dot(g,vec3(.35,.45,.2)))*vec3(1.,.82,.58),g,uDim); g*=mix(.72,1.,uDim); c=(1.-exp(-c*1.3))*mix(.55,1.,uDim);
  // A thin dark margin keeps the token apart from what lies under it.
  float dark=max(seat,exp(-max(sh,0.)*7.-max(r-1.2,0.)*6.)*.55*step(.5,uPop)); float lum=max(c.r,max(c.g,c.b)); vec3 col=c*(1.-seat)+vec3(.035,.030,.040)*seat+g; cover=max(max(dark,lum*.7),max(g.r,max(g.g,g.b))*.85);
  col*=smoothstep(${ALERT_REACH.toFixed(2)},${(ALERT_REACH - 0.06).toFixed(2)},max(abs(q.x),abs(q.y))); finalColor=vec4(col,clamp(cover,0.,1.))*uK; }`;

interface AlertOpts {
  alpha?: number;
  seed?: number;
  /** 0..1 and a little over: how far the token has popped in. */
  pop?: number;
  /** Radius of the token in tile sizes. */
  r?: number;
  /** A Wreck's Alert is dimmer. */
  wreck?: boolean;
}
// uPx: one point of the picture in tile sizes, for soft outlines.
const vals = (look: AlertLight, size: number, t: number, o: AlertOpts) => ({ uPx: 1 / size, uT: (t % 1800) + 20, uSeed: Math.abs(o.seed ?? 0) % 97, uK: o.alpha ?? 1, uMode: ALERTS.indexOf(look), uPop: o.pop ?? 1, uR: o.r ?? ALERT_TOKEN.r, uDim: o.wreck ? 0.35 : 1 });

const painter = lightPainter(FS, ALERT_REACH);
/** One look, `side` points across, at `t` seconds; undefined: no graphics card here. */
export const paintAlert = (look: AlertLight, side: number, t: number, o: AlertOpts = {}): HTMLCanvasElement | undefined => painter(side, vals(look, side / 2 / ALERT_REACH, t, { seed: 5, ...o }));

/** The Alerts on the Field, set afresh every picture. */
export class AlertLights extends TileLights {
  constructor() {
    super("alerts", FS, ALERT_REACH, { uT: 1, uSeed: 1, uK: 1, uMode: 1, uPop: 1, uR: 1, uDim: 1, uPx: 1 });
  }
  put(look: AlertLight, x: number, y: number, size: number, t: number, o: AlertOpts = {}): void {
    this.set(x, y, size, vals(look, size, t, { r: Math.max(ALERT_TOKEN.r, ALERT_TOKEN.least / size), ...o }));
  }
}
