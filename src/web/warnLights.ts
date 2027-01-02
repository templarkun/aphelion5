/**
 * The two warning signs of an Attack (designer 2027-01-02: the thin corner brackets and the thin dark line
 * "look weak; it's hard to see them, and they look dated"), drawn by a shader of tile lights (auras.ts):
 * - target: this unit can be Attacked. Heavy jaws on the tile's corners bite inwards, the two halves
 *   of a gun sight close on the unit, its edge burns red. Aimed at (`aim` 0..1): the jaws spring open round the piece held
 *   over it and lock.
 * - doom: the Mecha held over a target, since Attacking destroys it (Core Rules 4.2). Its tile breaks open in
 *   molten cracks and burns away from the edge inwards; embers leave it. `aim`: how far it has broken.
 * Every line of light lies on a dark one, so it reads on a white, an orange and a dark tile alike. Looks only.
 */

import { LIB, TileLights } from "./auras.js";

const REACH = 1.7;
const FS = `precision highp float; in vec2 vQ; out vec4 finalColor;
uniform float uT,uSeed,uMode,uAim,uPx,uCorner;
#define T uT
${LIB}const vec3 RED=vec3(1.,.17,.09),HOT=vec3(1.,.90,.74),DARK=vec3(.085,.008,.012);
vec4 O=vec4(0.);
// (uPx: the soft edge of a line, about a point of the screen. No fwidth: PixiJS makes this a WebGL 1 shader.)
// Paint laid over what is there, and light added to it.
void lay(vec3 c,float a){ a=clamp(a,0.,1.); O=vec4(c*a+O.rgb*(1.-a),a+O.a*(1.-a)); }
void lit(vec3 c){ O.rgb+=c; }
float fill(float d){ float w=uPx; return smoothstep(w,-w,d); }
void mark(float d,float hot){ lay(DARK,fill(d-.030)*.92); lit(RED*exp(-max(d,0.)*15.)*.42); lay(mix(RED,vec3(1.,.66,.36),hot*smoothstep(-.004,-.024,d)),fill(d)); }
void main(){
  vec2 q=vQ; float r=length(q),a=atan(q.y,q.x),d=edge(q);
  if(uMode<.5){
    // One beat every 1.1 s: a quick bite, a slow letting go.
    float ph=fract(T/1.1),bite=smoothstep(0.,.16,ph)*(1.-smoothstep(.30,1.,ph)); float aim=uAim;
    // Its Level at the top, its Strength at the foot and its glyph at the upper right stay clear: they decide whom to Attack.
    float free=smoothstep(.20,.40,length(vec2(q.x,abs(q.y)-.66)))*smoothstep(.20,.34,length(q-vec2(.58,-.35)));
    lay(DARK,smoothstep(-.34,.0,d)*step(d,.0)*.60*free); lit(RED*smoothstep(-.26,0.,d)*step(d,0.)*(.26+.34*bite)*free);
    lit(RED*exp(-max(d,0.)*9.)*step(0.,d)*(.34+.36*bite+.3*aim));
    float rim=abs(d)-.012; lay(DARK,fill(rim-.018)*.8); lay(mix(RED,HOT,.35*bite),fill(rim));
    // The jaws, one on each corner.
    float s=mod(a,TAU/6.)-TAU/12.;
    float lock=aim*(1.+.35*exp(-aim*4.)); float out_=mix(.055-.050*bite,.215,lock);
    float band=abs(d-out_)-(.030+.006*bite); float jaw=max(band,(abs(s)-.235)*r);
    float tooth=max(abs(s)*r-.060-.55*(d-out_),max(d-out_,-(d-out_)-.11));
    if(abs(q.x)<.3||(q.x>0.&&q.y<0.)) tooth=1.;
    mark(min(jaw,tooth),.75+.25*bite);
    // The sight itself, closing on the unit from both sides; gone once the Mecha itself covers it.
    float k=1.-smoothstep(.0,.4,aim); if(k>.01){ float R=.60-.045*bite; float g=atan(q.y,abs(q.x)); float arc=max(abs(r-R)-.019,max(g-.60,-.20-g)*r); float tick=max(abs(q.y)-.019,abs(abs(q.x)-R+.055)-.075); vec4 was=O; mark(min(arc,tick),.55+.45*bite); O=mix(was,O,k); }
  } else {
    float go=uAim,beat=.5+.5*sin(T*7.5); float in_=fill(d);
    // It burns away from the edge.
    float n=fbm(q*4.2+uSeed),n3=fbm(q*9.+vec2(0.,T*.7)+uSeed); float front=-d-(.02+.20*go)*(.35+1.3*n); float char_=fill(front)*in_;
    lay(vec3(.055,.022,.018)+vec3(.35,.06,.01)*pow(n3,3.),char_*.94);
    lit(in_*(vec3(1.,.30,.05)*exp(-abs(front)*30.)*(.9+.4*beat)+HOT*exp(-abs(front)*90.)*.8)*go);
    // Cracks: wide at the edge, thin at the middle; the middle breaks last.
    vec2 w=q+.10*(vec2(n2(q*5.+uSeed),n2(q*5.+uSeed+9.))-.5); float v=vor(w*1.75+uSeed*.37); float reach=smoothstep(1.-go*1.25,1.15-go*1.25,r/.85); float wd=(.035+.050*smoothstep(.1,.85,r))*reach; float cr=(v-wd)/1.75;
    lay(vec3(.06,.012,.01),fill(cr-.030)*reach*in_*.95);
    float flow=.65+.5*n2(q*6.-vec2(T*.9,T*.5)); vec3 melt=mix(vec3(1.,.24,.03),vec3(1.,.86,.50),smoothstep(0.,-.030,cr)*flow); lay(melt*(.85+.25*beat),fill(cr)*reach*in_);
    lit(in_*reach*vec3(1.,.22,.04)*exp(-max(cr,0.)*16.)*(.24+.20*beat));
    // Its light round it, and embers.
    lit(vec3(1.,.20,.05)*exp(-max(d,0.)*8.)*step(0.,d)*(.45+.35*beat)*go); float rim=abs(d)-.010; lay(mix(RED,HOT,.35+.4*beat),fill(rim)*go);
    for(int i=0;i<14;i++){ float fi=float(i); float ti=T/(1.+.5*h3(vec2(fi,3.)).x)+h3(vec2(fi,7.)).y; float u=fract(ti); vec3 z=h3(vec2(fi*1.7,floor(ti))+uSeed); float an=z.x*TAU; vec2 p=vec2(cos(an),sin(an))*(.35+.5*z.y)+vec2((z.z-.5)*.3*u+.03*sin(u*9.+fi),-.75*u); vec2 e=q-p; float s=.016+.016*z.y; lit(go*(HOT*exp(-dot(e,e)/(s*s))+vec3(1.,.35,.06)*exp(-dot(e,e)/(s*s*7.))*.5)*sin(3.1416*min(1.,u*1.1))); }
  }
  O*=smoothstep(${REACH.toFixed(2)},${(REACH - 0.25).toFixed(2)},max(abs(q.x),abs(q.y)));
  finalColor=vec4(min(O.rgb,1.),clamp(O.a,0.,1.));
}`;

export type Warning = "target" | "doom";

export class WarnLights extends TileLights {
  constructor() {
    super("warnings", FS, REACH, { uT: 1, uSeed: 1, uMode: 1, uAim: 1, uPx: 1 });
  }
  /** `t`: seconds; `aim` 0..1. */
  put(kind: Warning, x: number, y: number, size: number, t: number, seed: number, aim: number): void {
    this.set(x, y, size, { uT: (t % 1800) + 20, uSeed: Math.abs(seed) % 97, uMode: kind === "target" ? 0 : 1, uAim: aim, uPx: 0.7 / size });
  }
}
