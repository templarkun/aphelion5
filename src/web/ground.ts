/**
 * The ground under the battle (designer 2027-01-02: the black round the sectors "is supposed to be a terrain (as
 * battle is happening on a planet's terrain)"; "what do you think would look good but not distracting"). A dim view of
 * the planet straight from above, in several versions to choose from (Features, `ground`); None = the black Field.
 *
 * It lies on its own canvas at the very back, under the Overload's sky (phaseSky.ts). That sky then shines on it
 * (styles.css, `.has-ground`), and the ground takes its colour. It is darkest beside the tiles. The land is worked
 * out once for a size of the Field and kept as a picture; after that only light, dust or glow moves over it, at most
 * 20 pictures a second (the still versions: one picture and no more). Its shaders are always made beside the game
 * (shaderAhead.ts), never on the spot: until then the Field is black. No graphics card, or films on Light: black.
 * Screen only, no rule.
 */

import type { GroundLook, OverloadLook } from "./features.js";
import { filmChoice } from "./film/films.js";
import { clearing } from "./phaseSky.js";
import { linkAhead } from "./shaderAhead.js";

/** The order of the looks in the shaders (None draws nothing). */
export const GROUND_LOOKS: readonly GroundLook[] = ["highlands", "painted", "dust", "survey", "faults"];
/** These never move (but for the Overload's light coming and going). */
export const STILL_GROUNDS: readonly GroundLook[] = ["highlands"];
/** Overloads whose light is violet; the others burn red and gold. */
const COLD: readonly OverloadLook[] = ["tempest", "rift"];
const STEP = 0.048;
/** Seconds for the land to appear, and for the Overload's light to come and go. */
const IN = 0.8;
const TURN = 1.6;

const painted = import.meta.glob("../../art/ground/painted.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;
export const PAINTED_GROUND = Object.values(painted)[0];

const VS = `#version 300 es
in vec2 a; out vec2 v; void main(){ v=a*.5+.5; gl_Position=vec4(a,0.,1.); }`;

const LIB = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform vec2 size; uniform int look;
vec2 h2(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
float h1(vec2 p){ return h2(p+3.7).x; }
float S(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*S(p); p=mat2(1.62,1.18,-1.18,1.62)*p+5.3; a*=.5; } return s/.9375; }`;

/** The land itself, once: rgb = the lit ground, a = what moves on it goes by (height, or how deep a crack is). */
const LAND = `${LIB}
uniform sampler2D tP; uniform vec2 pic; uniform float unit;
float ridged(vec2 p,int n){ float s=0.,a=.5,w=1.; for(int i=0;i<n;i++){ float r=1.-abs(2.*S(p)-1.); r*=r; s+=a*r*w; w=clamp(r*1.6,0.,1.); p=mat2(1.62,1.18,-1.18,1.62)*p+7.1; a*=.52; } return s; }
// Old craters: a bowl, a raised rim, a skirt of thrown-out ground.
float craters(vec2 p,float cells,float share){ p*=cells; vec2 c=floor(p); float s=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=c+vec2(i,j); vec2 k=h2(g+19.),m=h2(g+71.); if(m.x>share) continue; float r=mix(.14,.46,m.y*m.y); vec2 e=p-g-.3-.4*k; float d=length(e)/r*(1.+.14*(S(e*5./r+g)-.5));
    s+=r*(d<1.?(d*d-1.)*.55:0.)+r*.30*exp(-pow((d-1.)*(d<1.?5.:2.6),2.)); } return s/cells; }
float land(vec2 p){
  if(look==2){ // Dunes, long and bent by the wind, over a few drowned rocks.
    vec2 w=p+vec2(fbm(p*.45),fbm(p*.45+9.))*1.5; float a=w.x*.42+w.y*1.15; float t=fract(a*1.9+.7*fbm(w*.9)); float d=t<.72?t/.72:(1.-t)/.28; d=d*d*(3.-2.*d); float where=smoothstep(.3,.62,fbm(p*.5+3.));
    return d*.055*(.1+.9*where)+.3*fbm(p*.5)+.10*smoothstep(.62,.8,fbm(p*.9+17.))*ridged(p*2.,5); }
  vec2 w=p+(vec2(fbm(p*.55+1.3),fbm(p*.55+8.1))-.5)*1.7; float where=smoothstep(.36,.68,fbm(p*.42+2.2));
  if(look==3) return .62*fbm(w*.62)+.35*ridged(w*.5,4)*where+craters(p,.55,.4)*.9;
  float h=.42*ridged(w*.62,8)*(.22+.78*where)+.35*fbm(p*.5);
  h+=craters(p,.5,.42)+craters(p+4.4,1.3,.2)*(1.-.5*where)+craters(p+9.1,3.4,.10)*.7; return h+.010*fbm(p*16.); }
// How far from the nearest border of two plates of broken ground, and a number for the border.
vec2 broken(vec2 p){ vec2 c=floor(p),f=p-c,mg=vec2(0.),mr=vec2(0.); float md=9.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),r=g+.12+.76*h2(c+g)-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }
  float e=9.,id=0.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j),r=g+.12+.76*h2(c+g)-f; vec2 u=r-mr; if(dot(u,u)>1e-4){ float d=dot(.5*(mr+r),normalize(u)); if(d<e){ e=d; id=h1(c+g+c+mg); } } } return vec2(e,id); }
void main(){
  vec2 px=vec2(v.x,1.-v.y)*size; vec2 p=(px-.5*size)/unit+vec2(31.7,12.9);
  if(look==1){ // The painted picture, covering the Field.
    float k=max(size.x/pic.x,size.y/pic.y); vec2 u=(px-.5*size)/(pic*k)+.5; u.x+=(.5-.5*size.x/(pic.x*k))*.62; vec3 c=texture(tP,u).rgb; c=pow(c,vec3(1.35))*1.75; o=vec4(c,dot(c,vec3(.3,.6,.1))); return; }
  float e=1.6/unit; float h=land(p),hx=land(p+vec2(e,0.)),hy=land(p+vec2(0.,e));
  vec3 n=normalize(vec3((h-hx)/e*1.5,(h-hy)/e*1.5,1.)); float li=max(0.,dot(n,normalize(vec3(-.62,-.58,.62))));
  // A little of the shade that higher ground towards the sun throws.
  float sh=0.; for(int i=1;i<=5;i++){ float q=float(i)*.045; sh=max(sh,land(p+vec2(-.73,-.68)*q)-h-q*.62); } li*=1.-smoothstep(0.,.05,sh)*.7;
  float soil=fbm(p*1.1+40.); vec3 rock=mix(vec3(.50,.58,.72),vec3(.72,.62,.55),smoothstep(.45,.7,soil)); float a=clamp(h,0.,1.);
  vec3 c=rock*(.05+1.02*li*li)*(.72+.5*S(p*7.+soil*4.)*soil+.25*(h-.3));
  if(look==2) c=mix(vec3(.74,.60,.50),vec3(.52,.55,.66),smoothstep(.4,.7,soil))*(.06+.98*li*li);
  if(look==3){ // A survey: lines of equal height, every fifth one stronger, over the faintest relief.
    float q=h*26.,fw=max(length(vec2(hx-h,hy-h))/1.6*26.,.004); float l=abs(fract(q-.5)-.5)/fw; float big=step(abs(mod(floor(q+.5),5.)),.5); float ln=(1.-smoothstep(.35,1.25+.5*big,l))*(.42+.58*big)*smoothstep(.9,.35,fw);
    vec2 gr=abs(fract(p*.5)-.5)*2.*unit; vec2 cr=min(abs(fract(p*.5+.5)-.5),.5)*2.*unit; float cross_=step(min(cr.x,cr.y),.8)*step(max(cr.x,cr.y),6.);
    c=vec3(.10,.15,.21)*li*li*1.1+vec3(.34,.68,.86)*ln*.62+vec3(.5,.8,.95)*cross_*.7; a=ln; }
  if(look==4){ vec2 w=p+(vec2(fbm(p*1.3),fbm(p*1.3+6.))-.5)*.9+(vec2(S(p*6.),S(p*6.+3.))-.5)*.09; vec2 b=broken(w*.62),b2=broken(w*1.7+8.);
    float live=smoothstep(.40,.66,fbm(p*.5+21.)); float wd=.010+.030*live; float cr=smoothstep(wd*2.2,wd*.4,b.x),c2=smoothstep(.03,.0,b2.x)*.5; c*=(1.-.9*cr)*(1.-.75*c2)*.85; c*=1.-.35*exp(-b.x*9.);
    a=live*(smoothstep(wd,0.,b.x)+.30*exp(-b.x*14.))+live*live*c2*.35; }
  o=vec4(c,clamp(a,0.,1.)); }`;

/** The picture of every moment: the land, dimmed, and what moves on it. */
const SHOW = `${LIB}
uniform sampler2D tL,tD; uniform float T,k,ol,tile; uniform vec3 hot;
void main(){
  vec2 px=vec2(v.x,1.-v.y)*size; vec2 q=px/180.; vec4 L=texture(tL,v); float d=texture(tD,vec2(v.x,1.-v.y)).r*6.;
  // Darkest beside the tiles, a little more to be seen towards the edges.
  float far=smoothstep(.0,2.6,d); float dim=mix(.42,1.,far); vec3 c=L.rgb; float lum=dot(c,vec3(.3,.6,.1)); vec3 add=vec3(0.);
  if(look==0) c*=.52;
  else if(look==1){ // Shadows of high clouds cross it, slowly.
    float cl=smoothstep(.38,.68,fbm(q*.34+vec2(-T*.013,T*.005))); c*=mix(.66,.30,cl); }
  else if(look==2){ // The wind carries dust over the dunes, in gusts.
    vec2 w=vec2(.94,.34); vec2 u=vec2(dot(q,w),dot(q,vec2(-w.y,w.x))); u.y+=.16*sin(u.x*.9+T*.05)+.3*(S(q*.5)-.5); float gust=smoothstep(.40,.72,S(vec2(u.x*.28-T*.11,u.y*.5+T*.01)));
    float s=S(vec2(u.x*.9-T*.42,u.y*9.))*.6+S(vec2(u.x*1.7-T*.66,u.y*21.))*.4; float veil=fbm(vec2(u.x*.6-T*.20,u.y*1.5)); c*=.40*(1.-.35*gust*veil); add=vec3(.60,.50,.42)*gust*(smoothstep(.5,.85,s)*.12+veil*.07); }
  else if(look==3){ // A sweep of the survey passes over the lines, then a long pause.
    float ph=fract(T/17.)*17.; float at=ph/6.5*(size.x+size.y*.35+900.)-300.; float x=at-(px.x+px.y*.35); float pass=x>0.?exp(-x/230.):exp(x/14.); pass*=step(ph,6.5); c*=.5; add=vec3(.30,.66,.84)*L.a*pass*.26+vec3(.10,.24,.32)*pass*.06; }
  else { // Heat breathes in the cracks, here and there, never all at once.
    float b=.30+.70*smoothstep(.30,.72,S(q*.55+vec2(T*.05,-T*.035))*.65+.35*S(q*1.6-T*.06)); c*=.42; float g=L.a*mix(b,1.15,ol); vec3 e=mix(vec3(1.,.30,.07),hot,ol*.6); add=e*(g*.34+g*g*.24)*(1.+1.3*ol); }
  // An Overload's light falls on it, most at the edges where it burns.
  vec2 e2=min(px,size-px); float near=exp(-min(e2.x,e2.y)/tile*.38); c=mix(c,(c*.45+lum*hot*.26)*(.55+1.2*near),ol);
  if(look==3) add=mix(add,add.g*hot*1.3,ol);
  c=(c+add)*dim*k; c+=(h1(px+fract(T)*61.)-.5)/190.*k; o=vec4(max(c,0.),1.); }`;

export interface GroundNow {
  w: number;
  h: number;
  /** Seconds. */
  t: number;
  look: GroundLook;
  overload: boolean;
  edge: OverloadLook;
  still: boolean;
  spots: () => { x: number; y: number; s: number; f: number }[];
  mark: string;
}

type At = Record<string, WebGLUniformLocation | null>;

export class Ground {
  private cv: HTMLCanvasElement | undefined;
  private gl: WebGL2RenderingContext | undefined;
  private land: { p: WebGLProgram; at: At } | undefined;
  private show: { p: WebGLProgram; at: At } | undefined;
  private frame: WebGLFramebuffer | null = null;
  private landTex: WebGLTexture | null = null;
  private distTex: WebGLTexture | null = null;
  private picTex: WebGLTexture | null = null;
  private pic: { w: number; h: number } | undefined;
  private picAsked = false;
  private coming = false;
  private dead = false;
  private baked = "";
  private marked = "";
  private last = -1;
  private began = -1;
  private ol = 0;
  private tile = 60;

  constructor(private host: HTMLElement) {}

  /** Once per picture of the Field. Answers whether something on it moves. */
  update(o: GroundNow): boolean {
    if (this.dead || o.w < 20 || o.h < 20) return false;
    if (o.look === "none") {
      if (this.cv && this.cv.style.display !== "none") this.hide();
      return false;
    }
    if (!this.show || (o.look === "painted" && !this.pic)) {
      void this.warm(o.look);
      if (this.cv && this.cv.style.display !== "none") this.hide();
      return false;
    }
    const cv = this.cv!;
    if (cv.style.display === "none") {
      cv.style.display = "";
      this.host.classList.add("has-ground");
      this.last = this.began = -1;
    }
    if (this.began < 0) {
      this.began = o.t;
      this.ol = o.overload ? 1 : 0;
    }
    const goal = o.overload ? 1 : 0;
    // Until the picture with the land fully there is drawn.
    const coming = !o.still && (this.last < 0 || this.last - this.began < IN);
    const turning = this.ol !== goal;
    const moves = !o.still && (coming || turning || !STILL_GROUNDS.includes(o.look));
    const mark = `${o.mark}/${o.w}x${o.h}/${o.look}/${o.edge}/${o.still}`;
    if (mark === this.marked && this.last >= 0 && !turning && (!moves || (o.t >= this.last && o.t - this.last < STEP))) return moves;
    const dt = this.last < 0 ? 0 : Math.max(0, Math.min(0.1, o.t - this.last));
    this.ol = o.still ? goal : goal > this.ol ? Math.min(1, this.ol + dt / TURN) : Math.max(0, this.ol - dt / TURN);
    this.last = o.t;
    try {
      this.draw(o, mark);
    } catch (e) {
      this.stop(e);
      return false;
    }
    return moves;
  }

  private hide(): void {
    this.cv!.style.display = "none";
    this.host.classList.remove("has-ground");
    this.began = -1;
  }
  private stop(e?: unknown): void {
    if (e) console.warn("The ground cannot be drawn here:", e);
    this.dead = true;
    this.cv?.remove();
    this.host.classList.remove("has-ground");
  }

  /** Made ready beside the game. Nothing at all while the Field is black. */
  async warm(look: GroundLook): Promise<void> {
    if (this.dead || look === "none") return;
    if (look === "painted") this.askPicture();
    if (this.gl || this.coming) return;
    if (filmChoice() === "light") return void (this.dead = true);
    this.coming = true;
    const cv = document.createElement("canvas");
    cv.className = "field-ground";
    cv.setAttribute("aria-hidden", "true");
    cv.style.display = "none";
    let soft = false;
    try {
      soft = localStorage.getItem("aphelion5.softgl") === "1";
    } catch {
      // Storage blocked: as without the test switch.
    }
    const gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: !soft });
    if (!gl) return void (this.dead = true);
    const [a, b] = [await linkAhead(gl, VS, LAND), await linkAhead(gl, VS, SHOW)];
    this.coming = false;
    if (this.dead || !a || !b) {
      if (!this.dead) this.stop(gl.getError() || "its shaders");
      return void gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    const at = (p: WebGLProgram, names: string[]): At => Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)]));
    this.land = { p: a, at: at(a, ["size", "look", "tP", "pic", "unit"]) };
    this.show = { p: b, at: at(b, ["size", "look", "tL", "tD", "T", "k", "ol", "tile", "hot"]) };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    for (const p of [a, b]) {
      const i = gl.getAttribLocation(p, "a");
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 0, 0);
    }
    const tex = (unit: number): WebGLTexture => {
      const t = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [n, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, n, x);
      return t;
    };
    this.landTex = tex(0);
    this.distTex = tex(1);
    this.picTex = tex(2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.frame = gl.createFramebuffer();
    cv.addEventListener("webglcontextlost", () => this.stop());
    this.host.prepend(cv);
    this.cv = cv;
    this.gl = gl;
  }

  private bitmap: ImageBitmap | undefined;
  private askPicture(): void {
    if (this.picAsked) return;
    this.picAsked = true;
    if (!PAINTED_GROUND) return this.stop("no picture");
    const img = new Image();
    img.src = PAINTED_GROUND;
    img
      .decode()
      .then(() => createImageBitmap(img))
      .then((b) => {
        this.bitmap = b;
        this.pic = { w: b.width, h: b.height };
      })
      .catch((e) => this.stop(e));
  }

  /** The land for this size of the Field and this look: once. */
  private bake(o: GroundNow): void {
    const gl = this.gl!;
    const cv = this.cv!;
    const fine = Math.min(window.devicePixelRatio || 1, 1.5, 2600 / Math.max(o.w, o.h));
    cv.width = Math.round(o.w * fine);
    cv.height = Math.round(o.h * fine);
    if (o.look === "painted" && this.bitmap) {
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.bitmap);
      this.bitmap.close();
      this.bitmap = undefined;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cv.width, cv.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.landTex, 0);
    // Not read while it is written.
    gl.bindTexture(gl.TEXTURE_2D, null);
    const { p, at } = this.land!;
    gl.useProgram(p);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(at.size!, o.w, o.h);
    gl.uniform2f(at.pic!, this.pic?.w ?? 1, this.pic?.h ?? 1);
    gl.uniform1i(at.tP!, 2);
    gl.uniform1i(at.look!, GROUND_LOOKS.indexOf(o.look));
    gl.uniform1f(at.unit!, Math.max(120, Math.min(230, Math.max(o.w, o.h) / 7)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, this.landTex);
    cv.dataset.look = o.look;
  }

  private draw(o: GroundNow, mark: string): void {
    const gl = this.gl!;
    const cv = this.cv!;
    const size = `${o.w}x${o.h}/${o.look}`;
    if (size !== this.baked) {
      this.bake(o);
      this.baked = size;
    }
    if (mark !== this.marked) {
      this.marked = mark;
      const spots = o.spots();
      gl.activeTexture(gl.TEXTURE1);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 96, 0, gl.RED, gl.UNSIGNED_BYTE, clearing(o.w, o.h, spots));
      this.tile = Math.max(24, spots.reduce((a, p) => a + p.s, 0) / Math.max(1, spots.length));
    }
    const { p, at } = this.show!;
    gl.useProgram(p);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(at.size!, o.w, o.h);
    gl.uniform1i(at.tL!, 0);
    gl.uniform1i(at.tD!, 1);
    gl.uniform1i(at.look!, GROUND_LOOKS.indexOf(o.look));
    gl.uniform1f(at.T!, o.still ? 11 : (o.t % 3600) + 11);
    gl.uniform1f(at.k!, o.still ? 1 : Math.min(1, Math.max(0, (o.t - this.began) / IN)));
    gl.uniform1f(at.ol!, this.ol * this.ol * (3 - 2 * this.ol));
    gl.uniform1f(at.tile!, this.tile);
    gl.uniform3fv(at.hot!, COLD.includes(o.edge) ? [0.5, 0.36, 1] : [1, 0.36, 0.14]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  destroy(): void {
    this.gl?.getExtension("WEBGL_lose_context")?.loseContext();
    this.dead = true;
    this.cv?.remove();
    this.host.classList.remove("has-ground");
    this.bitmap?.close();
    this.gl = this.cv = undefined;
  }
}
