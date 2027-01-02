/**
 * Strength, Shield and Damage tokens made by the game itself (designer 2026-12-27: "create your own version, at
 * least 6 new ones for each. Play with different shapes, borders, textures, ideas. I also want them to be
 * animated, in a subtle way ... Slight movement, or shiny gloss running on them once in a while"). Each is a
 * small solid piece: an outline of its own, a lit bevel and a material, worked out by one shader. The gloss
 * runs over a unit's row of pieces one after another once in ten seconds, then rests. They are children of the unit's tile, so
 * they move, tilt and are dragged with it; only the clock changes from picture to picture. Looks only.
 * The Unit level badges (designer 2026-12-27: "This one is ugly ... the sharp edges on the badge do not suit")
 * are made the same way: dark metal, a gold edge, the same gloss.
 * The attack arrows (designer 2027-01-02: "upgrade the looks") are made the same way too: steel with a red-hot tip,
 * never the amber, blue or broken black of the pieces, so an arrow is not counted as Strength (ARROW_LIGHTS).
 * Designer 2027-01-02: one family of three matching pieces (FAMILIES); every look of a single kind is gone (git has them).
 */

import { GlProgram, Mesh, MeshGeometry, Shader, UniformGroup } from "pixi.js";
import { LIB, ROUND, lightPainter } from "./auras.js";
import { features } from "./features.js";

/** What a piece on a unit says: a point of its own Strength ("boost"), a Shield or Bio-shield, or Damage. */
export type TokenKind = "shield" | "boost" | "damage";
/** The Unit level badges, first in the shader. */
export const LEVEL_LIGHTS = ["seal", "pebble", "crest"] as const;
export type LevelLight = (typeof LEVEL_LIGHTS)[number];
export const isLevelLight = (x: string): x is LevelLight => (LEVEL_LIGHTS as readonly string[]).includes(x);
/** The attack arrows, last in the shader. Drawn pointing up; `turn` is how far the mesh is turned, so the light stays put. */
export const ARROW_LIGHTS = ["blade", "tracer", "chevrons"] as const;
export type ArrowLight = (typeof ARROW_LIGHTS)[number];
export const isArrowLight = (x: string): x is ArrowLight => (ARROW_LIGHTS as readonly string[]).includes(x);
/** An arrow's place: its radius and how far from the tile's middle, in tile sizes: across the tile's edge, clear of the row of pieces. */
export const ARROW_AT = { r: 0.17, d: 0.78 };
/**
 * The families (designer 2027-01-02: "Those 3 icons should all be of one family"): one shape in three states, so the
 * pieces on a unit are simply counted. Strength, a boosted Strength (Shield) in a shell of light, a broken one (Damage).
 */
export const FAMILIES = ["diamond", "splinter", "arrowhead", "slant", "spark"] as const;
export type Family = (typeof FAMILIES)[number];
const STATES = ["boost", "shield", "damage"] as const;
export type FamilyPiece = `${Family}-${(typeof STATES)[number]}`;
export const isFamily = (x: string): x is Family => (FAMILIES as readonly string[]).includes(x);
/** A family's piece for Strength ("boost"), a Shield or Damage. */
export const familyPiece = (f: Family, kind: TokenKind): FamilyPiece => `${f}-${kind}`;
const ORDER: readonly string[] = [...LEVEL_LIGHTS, ...FAMILIES.flatMap((f) => STATES.map((k) => familyPiece(f, k))), ...ARROW_LIGHTS];
/** A badge's place: its radius and how far above the tile's middle, in tile sizes. */
export const LEVEL_AT = { r: 0.172, y: -0.69, least: 9.5 };
/** The picture reaches this many times the piece's radius. */
export const TOKEN_REACH = 1.35;

const FS = `precision highp float; in vec2 vQ; out vec4 finalColor;
uniform float uT; uniform float uTurn,uSeed,uCorner,uMode,uPx,uBio,uBig,uAt; uniform vec4 uColor;
#define T uT
${LIB}
#define ss(d) smoothstep(uPx,-uPx,d)
int m;
float seg(vec2 p,vec2 a,vec2 b){ vec2 u=p-a,v=b-a; return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.)); }
float side(vec2 p,vec2 a,vec2 b,inout float s){ vec2 e=b-a,w=p-a; bvec3 k=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x); if(all(k)||!any(k)) s=-s; float d=seg(p,a,b); return d; }
float quad(vec2 p,vec2 a,vec2 b,vec2 c,vec2 d){ float s=1.; float r=min(min(side(p,a,b,s),side(p,b,c,s)),min(side(p,c,d,s),side(p,d,a,s))); return r*s; }
// The families (designer 2027-01-02): Strength, Shield and Damage are one shape in three states. fm = family, st = 0 Strength,
// 1 boosted (Shield), 2 broken (Damage); st is -1 for every other look.
int fm; int st; const vec2 BRK=vec2(.055,.075);
float fam(vec2 p){
  if(fm==0) return quad(p,vec2(0.,-.94),vec2(.64,0.),vec2(0.,.94),vec2(-.64,0.));
  if(fm==1) return quad(p,vec2(.34,-.96),vec2(.60,.18),vec2(-.20,.96),vec2(-.62,-.22));
  if(fm==2) return quad(p,vec2(0.,-.92),vec2(.70,.80),vec2(0.,.44),vec2(-.70,.80));
  if(fm==3) return quad(p,vec2(-.16,-.80),vec2(.72,-.80),vec2(.16,.80),vec2(-.72,.80));
  vec2 q=abs(p); return max(min(dot(q-vec2(0.,.96),vec2(.910,.415)),dot(q-vec2(.80,0.),vec2(.470,.883))),length(p*vec2(1.12,1.))-.93); }
float crack(vec2 p){ float u=(p.x*.80-p.y*.60),v=p.x*.60+p.y*.80; return v-.02+.17*abs(fract(u*1.15+.15)*2.-1.)-.085+.03*sin(u*11.); }
float famS(vec2 p){ if(st==2){ float k=crack(p); return max(fam(p-(k<0.?-1.:1.)*BRK),(.055-abs(k))*.8); } float d=fam(p); return st==1?d-.205:d; }
// Light and shade of a family's faces, 0..1.
float facets(vec2 p){
  if(fm==0) return p.y<0.?(p.x<0.?1.:.58):(p.x<0.?.50:.16);
  if(fm==1) return p.x*.86+p.y*.35>.06?.18:(p.y>.10-p.x*.55?.52:1.);
  if(fm==2) return p.x<0.?.92:.28;
  if(fm==3) return p.y<-.08-p.x*.25?.95:.38;
  float k=p.x*p.y>0.?1.:0.; vec2 q=abs(p/vec2(.77,.95)); float o=q.x>q.y?1.:0.; return p.x+p.y<0.?(mix(1.,.62,abs(k-o))):(mix(.50,.16,abs(k-o))); }
// The attack arrows, pointing up: a head clearly longer than wide, so its tip is never taken for a wing; or two chevrons.
float head(vec2 p){ return quad(p,vec2(0.,-.76),vec2(.66,.66),vec2(0.,.44),vec2(-.66,.66))-.03; }
float chev(vec2 p,float y){ vec2 q=vec2(abs(p.x),p.y-y); return max(abs(q.y-q.x*.85)*.762-.165,q.x-.66); }
// The outline of the piece (inside: below 0).
float S(vec2 p){ float r=length(p);
  if(m==30) return min(chev(p,-.54),chev(p,.08));
  if(m>27) return head(p);
  if(m==10) return r-.95;
  if(m==11) return edge(p*.86)/.86-.02;
  if(m==12){ float k=uBig; return max((edge(vec2(p.x*k,p.y*k-.69))+.012)/k,length(p-vec2(0.,-.18))-1.10); }
  return famS(p); }
void main(){
  vec2 p=vQ; m=int(uMode+.5); st=-1; fm=0; if(m>12&&m<28){ fm=(m-13)/3; st=m-13-fm*3; } float r=length(p),a=atan(p.y,p.x),d=S(p),e=.05; vec2 gd=vec2(S(p+vec2(e,0.))-S(p-vec2(e,0.)),S(p+vec2(0.,e))-S(p-vec2(0.,e)));
  vec2 n=gd/max(length(gd),.001); float ct=cos(uTurn),sn=sin(uTurn); mat2 tu=mat2(ct,-sn,sn,ct); vec2 L=tu*vec2(-.55,-.835); float li=dot(n,L);
  vec3 K0,K1,K2; // dark, main and light colour of the kind
  K0=vec3(.17,.085,.015); K1=vec3(1.,.60,.09); K2=vec3(1.,.94,.72);
  if(m<13){ K0=vec3(.035,.040,.055); K1=vec3(.92,.70,.34); K2=vec3(1.,.94,.78); }
  if(m>27){ K0=vec3(.035,.040,.055); K1=vec3(1.,.20,.07); K2=vec3(1.,.95,.84); }
  float br=.5-.5*cos(T*TAU/3.6+uAt*4.); // a slow breath
  float gr=n2(p*9.+uSeed); vec3 c=K1;
  if(m==28){ // Blade: the Level badge's dark metal in a bright steel edge, a ridge down the middle; the tip burns.
    float fc=p.x<0.?-1.:1.; float l2=.5+.5*dot(vec2(fc*.9,-.44),L); vec3 face=mix(vec3(.050,.056,.078),vec3(.25,.275,.34),l2); vec3 steel=mix(vec3(.66,.70,.78),vec3(1.),clamp(.5+.5*li,0.,1.)); float h=smoothstep(.16+.12*br,-.34,p.y);
    c=mix(mix(face,K1,h),mix(steel,K2,h),smoothstep(-.17-uPx,-.17+uPx,d)); }
  else if(m==29){ // Tracer: a polished steel head in two faces, cut like the Strength pieces; its tip is red-hot.
    float fc=p.x<0.?-1.:1.; float l2=.5+.5*dot(vec2(fc*.9,-.44),L); float h=smoothstep(.10+.14*br,-.22,p.y); c=mix(vec3(.50,.54,.63),vec3(.97,.98,1.),l2); c=mix(c,mix(K1*.78,mix(K1,K2,.22),l2),h); c=mix(c,vec3(1.),smoothstep(-.13,-.05,d)*(.30+.30*li)); }
  else if(m==30){ // Chevrons: two bars of light; a pulse runs outwards through them.
    float i=p.y-abs(p.x)*.85<-.23?1.:0.; float k=pow(.5+.5*cos((T/2.2+uAt-i*.28)*TAU),3.); c=mix(vec3(.72,.76,.84),vec3(1.),.35+.65*k); c=mix(c,K1,i*.9); c=mix(c,K2,i*k*.45); }
  else if(m>12){ // The families: Strength; the same piece charged, in a shell of light (a Shield); the same piece dead and broken (Damage).
    vec2 q=p; float e0=fam(p); if(st==2){ float s2=crack(p)<0.?-1.:1.; q=p-s2*BRK; e0=fam(q); } float f=facets(q);
    vec3 live=mix(K1*.46,mix(K1,K2,.50),f*f*.35+f*.65); live=mix(live,mix(K1,K2,.8),smoothstep(-.13,-.05,e0)*(.45+.35*li));
    if(st==0) c=live*1.08+K1*.07;
    else if(st==1){ vec3 B1=mix(vec3(.10,.62,1.),vec3(.14,.86,.40),uBio),B2=mix(vec3(.82,.98,1.),vec3(.86,1.,.90),uBio); live=live*(1.10+.10*br)+K1*.10; float sh=e0-.065; vec3 band=mix(B1,B2,clamp(.38+.40*li+.14*br,0.,1.)); c=mix(vec3(.02,.05,.09),live,ss(e0)); c=mix(c,band,smoothstep(-uPx,uPx,sh)); }
    else { c=mix(vec3(.095,.085,.095),vec3(.30,.27,.28),f)*(.85+.3*gr); c=mix(c,vec3(.93,.24,.15),smoothstep(-.12,-.06,e0)*.85); c+=vec3(1.,.30,.09)*exp(-max(abs(crack(p))-.05,0.)*9.)*(.70+.25*br); } }
  else { // Level badges: a dark, softly domed face in a polished gold edge.
    float w=m==12?.13:.17; float ed=smoothstep(-w-uPx,-w+uPx,d); float dome=.5-.5*dot(p,vec2(.35,.85)); vec3 face=mix(vec3(.050,.056,.078),vec3(.17,.185,.235),smoothstep(.15,.95,dome)); if(m==10) face*=.93+.09*sin(r*40.); if(m==12) face*=.94+.10*n2(vec2(p.x*26.,p.y*2.)); float in2=d+w; face*=1.-.45*gl(in2,.07); vec3 gold=mix(K1*.62,K1,clamp(.55+.55*li,0.,1.)); gold=mix(gold,K2,pow(max(li,0.),3.)*.75); float fan=pow(.5+.5*cos(a-T*.35-uAt*TAU),18.); gold+=K2*fan*.40; c=mix(face,gold,ed); }
  // The shine: one band of light, once in ten seconds (designer 2027-01-02; it was five, and brighter).
  float gz=fract(T/10.-uAt)*10.; float gs=gl(dot(p,vec2(.82,.57))-(gz*2.6-1.5),.20); c+=(K2*.55+.25)*gs*(st==2?.22:m<13||m>27?.24:.56);
  if(m>12&&m<28&&uBig>.5) c=mix(c,K0*.55,.72*smoothstep(.80,.45,r));
  c=min(c,vec3(1.)); float in_=ss(d); float rim=smoothstep(.17,.17-3.*uPx-.02,d); float sh=exp(-max(S(p-tu*vec2(.03,.08)),0.)*11.)*.45;
  float al=max(max(in_,rim*.93),sh); vec3 col=mix(vec3(.025,.028,.038)*rim,c,in_);
  if(st==2) col+=vec3(1.,.20,.06)*gl(crack(p),.085)*(1.-in_)*ss(fam(p)+.05)*(.60+.25*br);
  finalColor=vec4(col,al)*uColor; }`;

export type Piece = LevelLight | FamilyPiece | ArrowLight;
/** Its number in the shader, which counts from 10. */
const mode = (look: Piece) => 10 + ORDER.indexOf(look);
interface TokenOpts {
  bio?: boolean;
  /** A numbered piece: its middle is dark, for the number. */
  big?: boolean;
  /** A level badge's radius in tile sizes. */
  share?: number;
  /** 0..1: this piece's turn for the gloss. */
  at?: number;
  seed?: number;
  /** An arrow: how far its mesh is turned clockwise, in radians. */
  turn?: number;
}
// uBig, for a level badge: its radius in tile sizes (the Crest follows the tile's own corner).
const vals = (look: Piece, px: number, o: TokenOpts) => ({ uTurn: o.turn ?? 0, uSeed: o.seed ?? 3, uMode: mode(look), uPx: px, uBio: o.bio ? 1 : 0, uBig: o.share ?? (o.big ? 1 : 0), uAt: o.at ?? 0, uCorner: ROUND[features().corners] });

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
