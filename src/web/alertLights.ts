/**
 * The animated Alert looks (Feature alertLook, designer 2026-12-27). Each is a small dark token on the tile's
 * bottom corner, half off the card so that it stands out from any colour, with a movement of its own and red
 * light on the edge of the card near it. The first six were too dull ("I really need to pay attention for them
 * ... Make them brighter and the animation for the icon slightly more noticeable. My favorites are: Reactor core
 * and Fuse. Others, remove and replace"): those two are brighter now, and Overcharge, Eclipse, Detonator and
 * Breach are new. Drawn by a shader in the Field (tile lights, auras.ts). Looks only.
 */

import { LIB, TileLights, lightPainter } from "./auras.js";

/** The order in the shader. */
export const ALERTS = ["core", "fuse", "overcharge", "eclipse", "detonator", "breach"] as const;
export type AlertLight = (typeof ALERTS)[number];
export const isAlertLight = (x: string): x is AlertLight => (ALERTS as readonly string[]).includes(x);
/** The picture reaches this many tile sizes from the middle of the tile. */
export const ALERT_REACH = 1.2;
/** The token: how far below the middle of the tile, and its radius (at least `least` points on small tiles). */
export const ALERT_TOKEN = { y: 0.86, r: 0.21, least: 10.5 };

const FS = `precision highp float; in vec2 vQ; out vec4 finalColor;
uniform float uT,uSeed,uK,uMode,uCorner,uPop,uR,uDim,uPx;
#define T uT
${LIB}
const vec3 RED=vec3(1.,.30,.10),AMB=vec3(1.,.66,.22),HOT=vec3(1.,.95,.80);
float ss(float w,float d){ return smoothstep(w,-w,d); }
// The "!": below 0 inside. A tapered bar and a dot.
float bang(vec2 p){ float k=clamp((p.y+.56)/.70,0.,1.); float bar=max(abs(p.x)-mix(.150,.075,k),abs(p.y+.21)-.35); vec2 e=p-vec2(0.,.42); return min(bar,length(e)-.125); }
void main(){
  vec2 q=vQ; float d=edge(q); int m=int(uMode+.5); vec3 c=vec3(0.); float cover=0.;
  float R=uR*max(uPop,.001); vec2 p=(q-vec2(0.,${ALERT_TOKEN.y.toFixed(2)}))/R; float px=uPx/R; float r=length(p);
  float slow=.5-.5*cos(T*TAU/2.2);
  // Reactor core: a hot core beats twice, then rests. The whole token swells with each beat.
  float ph=fract(T/2.4)*2.4; float b1=exp(-ph*4.2)*smoothstep(0.,.05,ph),b2=exp(-max(ph-.36,0.)*3.2)*step(.36,ph); float be=b1*.75+b2;
  // Detonator: the claws close (0..1), lock with a flash, and spring open.
  float dt=fract(T/2.4),shut=smoothstep(.10,.62,dt)*(1.-smoothstep(.80,.97,dt)),hit=exp(-max(dt-.62,0.)*11.)*step(.62,dt);
  float beat=m==0?.2+.8*be:m==4?.45*shut+.55*hit:m==5?smoothstep(.25,1.,slow):slow;
  if(m==0) p/=1.+.13*be; else if(m==1) p/=1.+.09*slow; else if(m==4) p/=1.+.12*hit; else if(m==5) p/=1.+.07*beat; r=length(p); px=uPx/R;
  // Red light on the card's edge near the token, and a line all round: this unit has an Alert.
  float near=exp(-max(.86-q.y,0.)*2.2); float rimK=(.50+.55*beat)*(m==1?.35:1.); c+=mix(RED,AMB,.35*beat)*(gl(d,.018)*(.34+1.15*near)+gl(d,.055)*(.08+near*.75))*rimK; c+=RED*smoothstep(.02,-.02,d)*exp(-dot(p,p)*.085)*(.22+.30*beat);
  vec3 g=vec3(0.); float sh=9.; // sh: distance to the token's outline
  if(m==0){ // A ring of light runs out from each beat.
    sh=r-.94; g+=mix(RED,AMB,.25+.5*be)*gl(r-.84,.08)*(.85+.8*be); float tu=fbm(p*2.8+vec2(T*.45,-T*.34)); float co=.44+.12*be; g+=(mix(RED,AMB,.45+.65*tu)*1.35+HOT*(.35+be*1.1)*exp(-r*r*7.))*ss(.10,r-co)+AMB*exp(-max(r-co,0.)*5.5)*(.34+.8*be); for(int i=0;i<3;i++){ float a=float(i)*TAU/3.+T*.75; vec2 e=rot(a)*p; g+=vec3(1.,.55,.20)*ss(px,max(abs(e.x)-.07,abs(e.y+.68)-.10))*(1.+.6*be); } for(int i=0;i<2;i++){ float o=(ph-.36*float(i))*1.45; if(o>0.&&o<1.5) c+=mix(HOT,RED,min(o*1.1,1.))*gl(r-.95-o*1.25,.075)*exp(-o*2.1)*(.75+.6*float(i)); } }
  else if(m==1){ // Fuse: the card's lower edges burn; a glow creeps from the corner up both sides, embers fly off.
    float h=r-.66; sh=h; float b=bang(p/.60); float fl=.8+.4*n2(vec2(T*3.1,uSeed)); g+=mix(AMB,HOT,.35+.6*slow)*ss(px,b)*(1.25+.5*slow)+mix(RED,AMB,slow)*gl(h+.07,.075)*(1.05+.7*slow)*fl+AMB*exp(-max(b,0.)*6.)*(.28+.40*slow); c+=mix(RED,AMB,.4)*exp(-max(h,0.)*4.2)*(.25+.45*slow)*fl; float al=clamp((.86-q.y)/1.10,0.,1.); float fp=fract(T/3.),fr=fp*1.15; float beh=fr-al; float lit=smoothstep(-.03,.03,beh)*exp(-max(beh,0.)*1.9)*(1.-smoothstep(.72,1.,fp)); float lo=smoothstep(1.02,.75,al); float tw=n2(vec2(q.x*13.,q.y*13.-T*1.5)+uSeed); c+=(RED*gl(d,.020)*(.75+.6*tw)+mix(RED,HOT,.75*lit)*gl(d,.022+.012*tw)*lit*2.1+mix(RED,AMB,lit*.6)*gl(d,.065)*(.24+.80*lit))*lo+RED*gl(d,.015)*.30*(1.-lo);
    for(int i=0;i<9;i++){ float fi=float(i); float ti=T*.55+fi*.111; vec3 k=h3(vec2(floor(ti)*3.+fi*5.,uSeed)); float u=fract(ti); float sx=(k.x-.5)*1.4; vec2 o=vec2(sx,.86-abs(sx)*.5774); vec2 e=q-o-vec2(.05*sin(T*1.6+fi*2.),-.32*u*(.5+k.y)); c+=mix(HOT,RED,u*.9)*(exp(-dot(e,e)*3600.)*1.7+exp(-dot(e,e)*420.)*.16)*sin(u*3.1416); } }
  else if(m==2){ // Overcharge: a dark glass ball holds a hot point; lightning reaches from it to the glass and leaps along the card's edge.
    sh=r-.95; float an=atan(p.y,p.x); g+=mix(RED,AMB,.4)*gl(r-.87,.07)*(1.1+.5*slow)+HOT*exp(-r*r*26.)*(1.3+.5*slow)+AMB*exp(-r*3.4)*(.55+.35*slow); for(int i=0;i<4;i++){ float fi=float(i); float ti=T*1.15+fi*.25; float n=floor(ti),u=fract(ti); vec3 k=h3(vec2(n+fi*9.,uSeed)); float a0=k.x*TAU+.7*(u-.5); vec2 e=rot(-a0)*p; float wob=(n2(vec2(e.x*5.-T*3.,n*7.+fi))-.5)*.52*smoothstep(.0,.35,e.x)*smoothstep(1.,.62,e.x); float en=sin(u*3.1416); float ln=e.y-wob; float on=step(0.,e.x)*step(e.x,.90); g+=on*en*(HOT*gl(ln,.045)*1.35+mix(RED,AMB,.6)*gl(ln,.14)*.65); g+=AMB*en*exp(-dot(e-vec2(.86,0.),e-vec2(.86,0.))*24.)*1.1; }
    for(int i=0;i<2;i++){ float sd=i==0?-1.:1.; float ti=T*.85+float(i)*.5; float n=floor(ti),u=fract(ti); float al=(.86-q.y)/.95; float o=(n2(vec2(al*16.+n*5.,T*5.+n))-.5)*.10; float reach=smoothstep(0.,.25,u)*1.1; c+=step(0.,q.x*sd)*(HOT*gl(d-o*.5,.012)*1.5+AMB*gl(d-o*.5,.045)*.55)*smoothstep(reach,reach-.15,al)*exp(-u*2.6)*smoothstep(1.05,.75,al)*(.7+.3*h3(vec2(n,3.)).x); } }
  else if(m==3){ // Eclipse: a black disc in front of a blazing corona; a bead of light runs round its rim.
    sh=r-.62; float an=atan(p.y,p.x); vec2 cc=p/max(r,.001); float fl=fbm(cc*2.2+vec2(0.,-T*.5)+uSeed),f2=n2(cc*5.5+vec2(T*.9,-r*2.6+T*1.3)); float len=.30+.62*fl*(.7+.6*slow); float co=exp(-max(r-.60,0.)/len*2.6); c+=(mix(RED,AMB,co)*1.15*co*(.55+.9*f2)+HOT*exp(-max(r-.62,0.)*13.)*1.15)*step(.58,r)*(.85+.35*slow); g+=HOT*gl(r-.60,.035)*1.3; float ba=T*1.5; vec2 e=p-.60*vec2(cos(ba),sin(ba)); c+=HOT*(exp(-dot(e,e)*34.)*1.9+exp(-dot(e,e)*6.)*.40); g+=HOT*exp(-dot(e,e)*40.)*1.3; float b=bang(p/.50); g+=mix(AMB,HOT,slow)*ss(px,b)*(.95+.5*slow); }
  else if(m==4){ // Detonator: three claws close on a warning mark, lock with a flash, and spring open.
    float h=hexd(p)-.60; float rr=1.12-.24*shut; mat2 M=rot(1.05*shut); vec2 z=M*p; float an=atan(z.y,z.x)/TAU*3.; float f=abs(fract(an)-.5); float cl=max(abs(r-rr)-.105,(.13-(.5-f))*r*1.6); sh=min(h,cl-.05); float b=bang(p/.62); g+=mix(AMB,HOT,.35+.65*hit)*ss(px,b)*(1.15+.9*hit)+AMB*exp(-max(b,0.)*7.)*(.20+.9*hit)+RED*gl(h+.05,.05)*(.8+1.1*hit); g+=(mix(RED,AMB,.25+.6*shut)*(.95+.35*shut)+HOT*hit*1.1)*ss(px,cl); c+=mix(HOT,RED,min((dt-.62)*5.,1.))*step(.62,dt)*gl(r-1.05-(dt-.62)*3.4,.09)*exp(-(dt-.62)*7.)*1.25; }
  else { // Breach: the corner of the card splits open; molten cracks run up into it with every surge.
    float h=max(hexd(p),hexd(p.yx)*.97)-.70; sh=h; float b=bang(p/.66); float mo=n2(p*3.+vec2(0.,T*1.1)); g+=mix(AMB,HOT,.3+.5*beat+.3*mo)*ss(px,b)*(1.2+.6*beat)+mix(RED,AMB,.4)*exp(-max(b,0.)*5.5)*(.42+.55*beat)+RED*gl(h+.06,.06)*(.9+.6*beat); float dist=length(q-vec2(0.,.86)); float reach=.42+.42*beat; float v=vor(q*3.6+uSeed); float w=.050*(1.-dist/1.15); float in_=smoothstep(.01,-.02,d)*smoothstep(reach+.12,reach-.22,dist); float ln=gl(v,max(w,.012)),halo=gl(v,.17); float fw=.65+.6*n2(q*6.+vec2(0.,T*1.4)); c+=in_*(mix(RED,HOT,smoothstep(.75,.15,dist)*(.5+.5*beat))*ln*1.55*fw+RED*halo*.42*fw)*(.65+.55*beat)*(1.-.6*gl(q.y-.46,.13)*smoothstep(.62,.45,abs(q.x))); for(int i=0;i<5;i++){ float fi=float(i); float ti=T*.6+fi*.2; vec3 k=h3(vec2(floor(ti)*3.+fi*5.,uSeed)); float u=fract(ti); vec2 e=q-vec2((k.x-.5)*.6,.80-(.15+.55*k.y)*u); c+=mix(HOT,RED,u)*exp(-dot(e,e)*3800.)*1.5*sin(u*3.1416); } }
  float seat=ss(px,sh); g=1.-exp(-g*2.6); g=mix(vec3(dot(g,vec3(.35,.45,.2)))*vec3(1.,.82,.58),g,uDim); g*=mix(.72,1.,uDim); c=(1.-exp(-c*1.55))*mix(.55,1.,uDim);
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
