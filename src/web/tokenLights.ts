/**
 * Strength, Shield and Damage tokens made by the game itself (designer 2026-12-27: "create your own version, at
 * least 6 new ones for each. Play with different shapes, borders, textures, ideas. I also want them to be
 * animated, in a subtle way ... Slight movement, or shiny gloss running on them once in a while"). Each is a
 * small solid piece: an outline of its own, a lit bevel and a material, worked out by one shader. The gloss
 * runs over a unit's row of pieces one after another, then rests. They are children of the unit's tile, so
 * they move, tilt and are dragged with it; only the clock changes from picture to picture. Looks only.
 * The Unit level badges (designer 2026-12-27: "This one is ugly ... the sharp edges on the badge do not suit")
 * are made the same way: dark metal, a gold edge, the same gloss.
 */

import { GlProgram, Mesh, MeshGeometry, Shader, UniformGroup } from "pixi.js";
import { LIB, ROUND, lightPainter } from "./auras.js";
import { features } from "./features.js";
import type { TokenKind } from "./tokenArt.js";

/** The looks of each kind, in the order in the shader. */
export const TOKEN_LIGHTS = {
  boost: ["bolt", "plasmabead", "gem", "spearhead", "turbine", "ingot"],
  shield: ["aegis", "weave", "bubble", "buckler", "gate", "crystal"],
  damage: ["fissure", "breachhole", "shard", "leak", "burr", "torn"],
} as const;
export type TokenLight = (typeof TOKEN_LIGHTS)[TokenKind][number];
/** The Unit level badges, after them in the shader. */
export const LEVEL_LIGHTS = ["seal", "pebble", "crest"] as const;
export type LevelLight = (typeof LEVEL_LIGHTS)[number];
export const isLevelLight = (x: string): x is LevelLight => (LEVEL_LIGHTS as readonly string[]).includes(x);
const TOKENS: readonly string[] = [...TOKEN_LIGHTS.boost, ...TOKEN_LIGHTS.shield, ...TOKEN_LIGHTS.damage];
const ORDER: readonly string[] = [...TOKENS, ...LEVEL_LIGHTS];
export const isTokenLight = (x: string): x is TokenLight => TOKENS.includes(x);
/** A badge's place: its radius and how far above the tile's middle, in tile sizes. */
export const LEVEL_AT = { r: 0.172, y: -0.69, least: 9.5 };
/** The picture reaches this many times the piece's radius. */
export const TOKEN_REACH = 1.35;

const FS = `precision highp float; in vec2 vQ; out vec4 finalColor;
uniform float uT; uniform float uSeed,uCorner,uMode,uPx,uBio,uBig,uAt; uniform vec4 uColor;
#define T uT
${LIB}
#define ss(d) smoothstep(uPx,-uPx,d)
int m;
float seg(vec2 p,vec2 a,vec2 b){ vec2 u=p-a,v=b-a; return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.)); }
float side(vec2 p,vec2 a,vec2 b,inout float s){ vec2 e=b-a,w=p-a; bvec3 k=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x); if(all(k)||!any(k)) s=-s; float d=seg(p,a,b); return d; }
float quad(vec2 p,vec2 a,vec2 b,vec2 c,vec2 d){ float s=1.; float r=min(min(side(p,a,b,s),side(p,b,c,s)),min(side(p,c,d,s),side(p,d,a,s))); return r*s; }
float bolt(vec2 p){ float s=1.; vec2 a=vec2(.26,-.74),b=vec2(-.46,.12),c=vec2(-.06,.12),d=vec2(-.26,.74),e=vec2(.46,-.14),f=vec2(.06,-.14); float r=min(min(side(p,a,b,s),side(p,b,c,s)),min(side(p,c,d,s),side(p,d,e,s))); r=min(r,min(side(p,e,f,s),side(p,f,a,s))); return r*s; }
float tear(vec2 p){ float u=(p.x+p.y)*.7071; return (p.x-p.y)*.7071+.15*abs(fract(u*1.25+.2)*2.-1.)-.075+.05*sin(u*9.); }
// The outline of the piece (inside: below 0).
float S(vec2 p){ float r=length(p);
  if(m==0) return hexd(p)-.90;
  if(m==1||m==8||m==9) return r-.95;
  if(m==2){ vec2 q=abs(p); return max(max(q.x-.76,q.y-.98),q.x*.66+q.y*.75-.80); }
  if(m==3) return quad(p,vec2(0.,-1.08),vec2(.80,.80),vec2(0.,.42),vec2(-.80,.80))-.03;
  if(m==4){ float a=atan(p.y,p.x)+T*.35; return r-.84-.13*smoothstep(-.35,.35,cos(a*8.)); }
  if(m==5){ vec2 q=vec2(abs(p.x),p.y); return max(max(q.x-.74,q.y-.88),max(q.x*.60-q.y*.80-.78,q.x*.7071+q.y*.7071-1.0)); }
  if(m==6) return max(max(abs(p.x)-.80,-.86-p.y-.10*cos(p.x*3.9)),length(vec2(abs(p.x)+.52,p.y+.18))-1.32);
  if(m==7) return hexd(p)-.92;
  if(m==10) return max(hexd(p.yx)-.92,.045+.045*sin(T*1.1)-abs(p.x));
  if(m==11) return quad(p,vec2(0.,-1.04),vec2(.78,-.30),vec2(0.,1.08),vec2(-.78,-.30))-.02;
  if(m==12){ float a=atan(p.y,p.x); return r-.90+.07*n2(vec2(cos(a),sin(a))*2.6+uSeed)+.03*cos(a*5.+uSeed); }
  if(m==13){ vec2 q=abs(p); return max(max(q.x,q.y)-.86,(q.x+q.y)*.7071-1.0); }
  if(m==14) return quad(p,vec2(.28,-1.05),vec2(.80,.30),vec2(-.16,.98),vec2(-.74,-.02));
  if(m==15){ vec2 q=vec2(p.x+.03*sin(T*1.3+p.y*3.),p.y); float tip=quad(q,vec2(0.,-1.10),vec2(.545,.02),vec2(0.,.6),vec2(-.545,.02)); return min(length(q-vec2(0.,.30))-.625-.015*sin(T*1.9),tip); }
  if(m==16){ float a=atan(p.y,p.x)+T*.22; float t=abs(fract(a/TAU*9.)-.5)*2.; return (r-mix(.56,1.08,pow(t,1.35)))*.62; }
  if(m==18) return r-.95;
  if(m==19) return edge(p*.86)/.86-.02;
  if(m==20){ float k=uBig; return max((edge(vec2(p.x*k,p.y*k-.69))+.012)/k,length(p-vec2(0.,-.18))-1.10); }
  return max(hexd(p)-.94,(.085+.035*sin(T*1.0)-abs(tear(p)))*.8); }
void main(){
  vec2 p=vQ; m=int(uMode+.5); float r=length(p),a=atan(p.y,p.x),d=S(p),e=.05; vec2 gd=vec2(S(p+vec2(e,0.))-S(p-vec2(e,0.)),S(p+vec2(0.,e))-S(p-vec2(0.,e)));
  vec2 n=gd/max(length(gd),.001); const vec2 L=vec2(-.55,-.835); float li=dot(n,L);
  vec3 K0,K1,K2; // dark, main and light colour of the kind
  if(m<6){ K0=vec3(.17,.085,.015); K1=vec3(1.,.60,.09); K2=vec3(1.,.94,.72); }
  else if(m<12){ K0=mix(vec3(.02,.09,.21),vec3(.01,.15,.07),uBio); K1=mix(vec3(.10,.58,1.),vec3(.12,.82,.38),uBio); K2=mix(vec3(.80,.97,1.),vec3(.84,1.,.88),uBio); }
  else if(m<18) { K0=vec3(.17,.02,.015); K1=vec3(.96,.17,.09); K2=vec3(1.,.82,.66); }
  if(m>17){ K0=vec3(.035,.040,.055); K1=vec3(.92,.70,.34); K2=vec3(1.,.94,.78); }
  float br=.5-.5*cos(T*TAU/3.6+uAt*4.); // a slow breath
  float bev=smoothstep(-.20,-.13,d); float gr=n2(p*9.+uSeed); vec3 c=K1; float glow=0.;
  if(m==0){ // Bolt: a dark plate with an amber frame; charge runs down the bolt.
    float b=bolt(p*1.08); float run=gl(p.y-(fract(T/3.4+uAt)*4.-1.6),.30); c=mix(K0*.55,K1*.95,bev)+K1*exp(-max(b,0.)*6.)*(.28+.25*run)*(1.-bev); c=mix(c,mix(K1,K2,.45+.55*run),ss(b)); }
  else if(m==1){ // Plasma bead: hot plasma turns over inside a glass bead held by a metal ring.
    float f=fbm(rot(T*.12)*p*2.3+vec2(T*.10,uSeed)),f2=fbm(p*3.6+f*2.4-T*.08); float h=smoothstep(.30,.74,f2); c=mix(K1*.42,K1*1.1,h)+K2*smoothstep(.62,.88,f2)*.8; c*=1.15-.6*r*r; c+=vec3(1.)*exp(-dot(p-vec2(-.30,-.38),p-vec2(-.30,-.38))*22.)*.75; float ring=smoothstep(.73,.78,r); c=mix(c,vec3(.33,.27,.20)+vec3(.55,.45,.32)*max(li,0.),ring); }
  else if(m==2){ // Gem: cut amber; its facets catch a light that goes slowly round.
    float k=floor(a/TAU*8.+.5)/8.*TAU; float tb=max(max(abs(p.x)-.40,abs(p.y)-.55),abs(p.x)*.66+abs(p.y)*.75-.44); vec2 lm=vec2(cos(T*.45+uAt*3.),sin(T*.45+uAt*3.)); float f=.5+.5*dot(vec2(cos(k),sin(k)),normalize(L+.75*lm)); c=mix(K1*.36,mix(K1,K2,.45),f*f*1.05); vec3 tc=mix(K1*.75,K2,.28+.30*smoothstep(.5,-.6,p.x+p.y)+.14*sin(T*.45)); c=mix(c,tc,ss(tb)); c+=K2*gl(tb,.045)*.45; }
  else if(m==3){ // Spearhead: polished, one side in the light, its edge alive with energy.
    float sd=step(0.,p.x); c=mix(mix(K1,K2,.62),K1*.55,sd)*(.88+.22*n2(vec2(p.x*3.+p.y*.8,p.y*22.))); c+=K2*gl(p.x,.05)*.55; float w=.4+.6*pow(.5+.5*sin(p.y*4.+T*1.6),2.); c=mix(c,mix(K1,K2,.8)*1.1,smoothstep(-.15,-.04,d)*w); }
  else if(m==4){ // Turbine: a machined cog; the blades inside turn slowly round a hot hub.
    float th=a-T*.55+r*1.9; float bl=smoothstep(-.25,.55,cos(th*6.)); c=mix(vec3(.30,.24,.16),vec3(.95,.72,.36),.45+.5*li)*(.9+.2*gr); float in_=ss(r-.62); c=mix(c,mix(K0*.7,K1*(1.15-.55*r),bl),in_); c+=K1*gl(r-.62,.05)*.55; c+=K2*exp(-r*r*13.)*(1.05+.4*br); }
  else if(m==5){ // Ingot: forged plate, two chevrons cut into it; light climbs through the cuts.
    vec2 q=vec2(abs(p.x),p.y); c=mix(K1*.52,K1*.95,.5-.45*p.y)*(.86+.28*n2(vec2(p.x*4.,p.y*30.+uSeed))); for(int i=0;i<2;i++){ float y=.36-.50*float(i); float s=seg(q,vec2(0.,y-.32),vec2(.46,y+.10))-.095; float k=gl(fract(T/3.2+uAt)*2.6-.5-float(i)*.42,.34); c=mix(c,K0*.8,ss(s-.05)*.8); c=mix(c,mix(K1*.9,K2,.35+.65*k),ss(s)); } }
  else if(m==6){ // Aegis: a polished heraldic shield, its halves in light and shade, a raised spine.
    float sd=smoothstep(-.03,.03,p.x); c=mix(mix(K1,K2,.30),K1*.50,sd)*(1.05-.22*p.y); float in2=S(p*1.36); c=mix(c,c*.72+K0*.3,ss(in2)); c+=K2*gl(in2,.045)*(.35+.35*br)+K2*gl(p.x,.045)*.50*ss(in2); c=mix(c,mix(K1,K2,.78),bev*.85); }
  else if(m==7){ // Weave: seven cells of light in a frame; they brighten one after another.
    vec2 g=p*1.78; vec4 h=grid(g); float hd=hexd(h.xy)-.42; vec2 id=(g-h.xy); float an=length(id)<.3?6.:floor(atan(id.y,id.x)/TAU*6.+6.5); float on=pow(.5+.5*cos((an/7.-fract(T/5.2+uAt*.5))*TAU),5.); c=mix(K0*.7,mix(K1*.62,mix(K1,K2,.70),on),ss(hd))+K2*gl(hd,.045)*(.18+.4*on); c=mix(c,mix(K1,K2,.55),smoothstep(-.12,-.06,d)); }
  else if(m==8){ // Bubble: a thin film of light in a sphere, its colours drifting.
    float z=sqrt(max(1.-r*r/.91,0.)); float fr=pow(1.-z,1.7); float f=fbm(p*1.7+vec2(T*.13,-T*.09)+uSeed); vec3 ir=.5+.5*cos(TAU*(f*1.5+r*.55+vec3(0.,.33,.62))+T*.25); c=K0*.75+K1*(.16+.95*fr)+mix(K1,ir,.55)*(.20+.50*fr)*(.4+f); c+=K2*fr*fr*.75; vec2 q=p-vec2(-.34,-.42); c+=vec3(1.)*exp(-dot(q*vec2(1.,1.6),q*vec2(1.,1.6))*18.)*.95; q=p-vec2(.40,.46); c+=K2*exp(-dot(q,q)*20.)*.38; }
  else if(m==9){ // Buckler: turned metal in rings, the light lying on it like a fan that slowly turns.
    float fan=pow(abs(cos(a-T*.28-uAt)),7.)+.55*pow(abs(cos(a-T*.28+1.35)),12.); float gv=.5+.5*sin(r*44.); c=mix(K1*.40,mix(K1,K2,.35),fan)*(.86+.18*gv); float rg=gl(r-.62,.055); c=mix(c,K0*.7,rg*.9); c+=K1*gl(r-.62,.10)*(.4+.4*br); float bo=r-.27; c=mix(c,mix(K1*.7,K2,clamp(.55-.9*dot(p,-L)*-2.,0.,1.)),ss(bo)); c=mix(c,K0*.8,gl(bo-.05,.045)*.7); }
  else if(m==10){ // Gate: two plates; the light between them shows as they part a little and close.
    float x=abs(p.x); c=mix(vec3(.26,.34,.44),K1*.55,.35+.35*uBio)*(1.02-.25*p.y)*(.9+.2*gr); float bar=max(abs(abs(p.y)-.27)-.075,abs(x-.46)-.17); c=mix(c,K0*.6,ss(bar-.05)); c=mix(c,mix(K1,K2,.25+.55*br),ss(bar)); c+=K1*exp(-x*6.)*.9+K2*exp(-x*17.)*.8; c=mix(c,mix(K1,K2,.3)*(.75+.4*li),bev*.75); }
  else if(m==11){ // Crystal: ice in four faces, a star of light where they meet.
    vec2 q=p-vec2(0.,-.30); float f=q.y<0.?(q.x<0.?1.:.66):(q.x<0.?.60:.30); f+=.10*sin(T*.6+f*9.+uAt*3.); c=mix(K1*.42,mix(K1,K2,.85),f)*(.90+.22*fbm(p*vec2(5.,2.2)+uSeed)); c+=K2*(gl(q.x,.035)+gl(q.y,.035)*step(abs(q.x),.78))*.42; float st=exp(-dot(q,q)*20.)+.5*gl(q.x,.04)*exp(-abs(q.y)*5.)+.5*gl(q.y,.04)*exp(-abs(q.x)*5.); c+=vec3(1.)*st*(.35+.60*br); }
  else if(m==12){ // Fissure: burnt rock; the heat in its cracks swells and dies down.
    float v=vor(p*1.75+uSeed); float w=.07+.035*br; float fl=.65+.6*n2(p*3.+vec2(0.,T*.5)); c=mix(vec3(.17,.12,.11),vec3(.34,.22,.19),gr)*(1.+.55*li*bev); c+=K1*gl(v,.27)*(.50+.40*br)*fl; c=mix(c,mix(K1*1.1,vec3(1.,.86,.50),gl(v,w*.65)*(.55+.45*br)),gl(v,w)); }
  else if(m==13){ // Breach: a red plate shot through; torn rim still hot, cracks running out.
    float an=a+.12*n2(p*4.+uSeed); float hr=.31+.07*n2(vec2(cos(an),sin(an))*2.4+uSeed)+.035*cos(an*7.); float h=r-hr; c=mix(K1*.70,K1*.98,.5-.4*p.y)*(.84+.3*n2(vec2(p.x*24.,p.y*3.))); c*=1.-.62*exp(-max(h,0.)*4.2); for(int i=0;i<5;i++){ float ai=float(i)*TAU/5.+.5*h3(vec2(float(i),uSeed)).x; vec2 q=rot(-ai)*p; float cr=abs(q.y+.07*sin(q.x*9.+float(i)*2.))-.055*(1.05-q.x); c=mix(c,vec3(.07,.01,.01),ss(cr)*step(0.,q.x)*step(q.x,.86)); } c=mix(c,vec3(.03,.005,.005),ss(h)); c+=mix(K1,vec3(1.,.80,.40),.55)*gl(h-.02,.065)*(.75+.60*br); }
  else if(m==14){ // Shard: a splinter of red glass, each face with its own light.
    float f=p.x*.86+p.y*.35>.06?.24:(p.y>.10-p.x*.55?.50:.92); f+=.10*sin(T*.7+f*11.+uAt*3.); c=mix(K1*.34,mix(K1*1.05,K2,.42),f); c+=K2*(gl(p.x*.86+p.y*.35-.06,.04)*.45+gl(p.y-.10+p.x*.55,.035)*.4*step(p.x*.86+p.y*.35,.06)); c*=.92+.18*fbm(p*3.+uSeed); }
  else if(m==15){ // Leak: a heavy drop of red coolant, it quivers a little.
    c=mix(K1*.42,K1*1.05,smoothstep(.95,-.25,length(p-vec2(-.12,.10)))); c+=mix(K1,K2,.4)*exp(-dot(p-vec2(.16,.60),p-vec2(.16,.60))*7.)*.65; vec2 q=rot(.5)*(p-vec2(-.24,.10)); c+=vec3(1.,.95,.9)*exp(-dot(q*vec2(2.6,1.),q*vec2(2.6,1.))*9.)*.95; c=mix(c,K1*.30,smoothstep(-.12,0.,d)*.8); }
  else if(m==16){ // Burr: a red-hot spiked star turning slowly.
    c=mix(vec3(1.,.90,.55),K1,smoothstep(.0,.52,r-.05*br)); c=mix(c,K1*.42,smoothstep(.50,1.05,r)); c+=K1*.35*max(li,0.)*smoothstep(.45,.7,r); c+=vec3(1.,.92,.65)*exp(-r*r*8.)*(.35+.5*br); }
  else if(m==17){ // Torn plate: a red plate ripped in two; the halves strain apart and the metal between them glows.
    float x=abs(tear(p)); c=mix(K1*.62,K1*.95,step(0.,tear(p))*.6+.3*(.5-p.y*.6))*(.82+.34*n2(vec2(p.x*20.+p.y*6.,p.y*3.))); c=mix(c,mix(K1,vec3(1.,.86,.48),exp(-max(x-.09,0.)*16.)),exp(-max(x-.09,0.)*8.)*(.75+.25*br)); }
  else { // Level badges: a dark, softly domed face in a polished gold edge.
    float w=m==20?.13:.17; float ed=smoothstep(-w-uPx,-w+uPx,d); float dome=.5-.5*dot(p,vec2(.35,.85)); vec3 face=mix(vec3(.050,.056,.078),vec3(.17,.185,.235),smoothstep(.15,.95,dome)); if(m==18) face*=.93+.09*sin(r*40.); if(m==20) face*=.94+.10*n2(vec2(p.x*26.,p.y*2.)); float in2=d+w; face*=1.-.45*gl(in2,.07); vec3 gold=mix(K1*.62,K1,clamp(.55+.55*li,0.,1.)); gold=mix(gold,K2,pow(max(li,0.),3.)*.75); float fan=pow(.5+.5*cos(a-T*.35-uAt*TAU),18.); gold+=K2*fan*.40; c=mix(face,gold,ed); }
  // The bevel: lit from the upper left. Then the gloss: one band of light, once in five seconds.
  if(m<18&&m!=1&&m!=8&&m!=15&&m!=16) c*=1.+bev*(li*.55);
  float gz=fract(T/5.2-uAt)*5.2; float gs=gl(dot(p,vec2(.82,.57))-(gz*2.6-1.5),.20); c+=(K2*.55+.25)*gs*(m==8||m==12?.45:m>17?.34:.80);
  if(m<18&&uBig>.5) c=mix(c,K0*.55,.72*smoothstep(.80,.45,r));
  c=min(c,vec3(1.)); float in_=ss(d); float rim=smoothstep(.17,.17-3.*uPx-.02,d); float sh=exp(-max(S(p-vec2(.03,.08)),0.)*11.)*.45;
  float al=max(max(in_,rim*.93),sh); vec3 col=mix(vec3(.025,.028,.038)*rim,c,in_); if(m==17) col+=vec3(1.,.42,.10)*gl(tear(p),.10)*(1.-in_)*smoothstep(1.05,.85,hexd(p))*(.75+.35*br);
  if(m==16) col+=K1*exp(-max(d,0.)*9.)*.22*rim*(1.-in_);
  finalColor=vec4(col,al)*uColor; }`;

type Piece = TokenLight | LevelLight;
const mode = (look: Piece) => ORDER.indexOf(look);
interface TokenOpts {
  bio?: boolean;
  /** A numbered piece: its middle is dark, for the number. */
  big?: boolean;
  /** A level badge's radius in tile sizes. */
  share?: number;
  /** 0..1: this piece's turn for the gloss. */
  at?: number;
  seed?: number;
}
// uBig, for a level badge: its radius in tile sizes (the Crest follows the tile's own corner).
const vals = (look: Piece, px: number, o: TokenOpts) => ({ uSeed: o.seed ?? 3, uMode: mode(look), uPx: px, uBio: o.bio ? 1 : 0, uBig: o.share ?? (o.big ? 1 : 0), uAt: o.at ?? 0, uCorner: ROUND[features().corners] });

const painter = lightPainter(FS, TOKEN_REACH);
const WHITE = new Float32Array([1, 1, 1, 1]);
/** One look, `side` points across, at `t` seconds; undefined: no graphics card here. */
export const paintToken = (look: Piece, side: number, t: number, o: TokenOpts = {}): HTMLCanvasElement | undefined => painter(side, { uT: (t % 1800) + 20, uColor: WHITE, ...vals(look, (2 * TOKEN_REACH) / side, o) });

// -- On the Field: one mesh a piece; pieces that look the same share a shader, all of them one clock -----------

const clock = new UniformGroup({ uT: { value: 24, type: "f32" } });
/** Sets the time of every piece on the Field, in seconds. */
export function tokenClock(t: number): void {
  clock.uniforms.uT = (t % 1800) + 20;
  clock.update();
}
let program: GlProgram | undefined;
let quad: MeshGeometry | undefined;
const shaders = new Map<string, Shader>();

/** The shader of all pieces. */
export const tokenProgram = (): GlProgram =>
  (program ??= GlProgram.from({
    vertex: `in vec2 aPosition; in vec2 aUV; out vec2 vQ;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main(){ vQ=(aUV*2.-1.)*${TOKEN_REACH.toFixed(2)}; gl_Position=vec4((uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix*vec3(aPosition,1.)).xy,0.,1.); }`,
    fragment: FS,
    name: "tokens",
  }));

/** A piece of radius `r` (CSS pixels) at (x, y). */
export function tokenMesh(look: Piece, x: number, y: number, r: number, o: TokenOpts = {}): Mesh<MeshGeometry, Shader> {
  const glProgram = tokenProgram();
  quad ??= new MeshGeometry({ positions: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
  const at = Math.round((o.at ?? 0) * 40) / 40;
  const px = 1 / Math.max(1, Math.round(r * (window.devicePixelRatio || 1)));
  const v = vals(look, px, { ...o, at });
  const key = Object.values(v).join();
  let shader = shaders.get(key);
  if (!shader) {
    if (shaders.size > 300) shaders.clear(); // many window sizes later
    shader = new Shader({ glProgram, resources: { clock, piece: new UniformGroup(Object.fromEntries(Object.entries(v).map(([k, value]) => [k, { value, type: "f32" }])) as ConstructorParameters<typeof UniformGroup>[0]) } });
    shaders.set(key, shader);
  }
  const mesh = new Mesh({ geometry: quad, shader });
  mesh.position.set(x, y);
  mesh.scale.set(r * TOKEN_REACH);
  mesh.eventMode = "none";
  return mesh;
}
