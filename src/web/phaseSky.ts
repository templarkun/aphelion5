/**
 * The Overload as a phase of its own (designer 2026-12-25: "more filling (of empty space between screen edge
 * and field when available) ... "we right now in a different phase" type of effect. But at the same it
 * shouldn't get in a way of gameplay"). All the black round the board becomes the place the Overload is
 * happening in: gas, currents, storm or void, in the kind of the chosen Overload edge (features.ts
 * `overload`). Since 2026-12-26 it burns along the Field's edge too, in place of the older effects that still
 * ran over it (revealFx.ts, plasmaFx.ts, overloadPartner.ts): those play only where this one cannot.
 *
 * It lies on its own canvas behind the Field's, so it never covers a tile, a number or a glow, and it dies
 * down towards the board: the tiles stand in a calm dark clearing. Worked out for each point by the graphics
 * card, in a picture smaller than the screen, at most 30 times a second. Reduced motion: one still picture.
 * No graphics card: nothing, as before. Screen only, no rule.
 */

import type { OverloadLook } from "./features.js";
import { filmChoice } from "./film/films.js";
import { linkAhead } from "./shaderAhead.js";
import { noisePicture } from "./briefing/styles/intro2/hd/scene.js";

/** The order of the looks in the shader. */
export const SKY_LOOKS: readonly OverloadLook[] = ["inflow", "original", "loops", "tempest", "torrent", "breath", "embers", "rift", "pulsar", "swarm"];
/** Seconds: it rolls in from the edges, it is blown away. */
export const SKY_IN = 1.5;
export const SKY_OUT = 1.1;
const GRID_W = 128;
const GRID_H = 96;
/** The distances kept go up to this many tiles. */
const FAR = 6;

/** How far each point of the picture is from the nearest tile, in tiles (0 on one), as bytes. */
export function clearing(w: number, h: number, spots: readonly { x: number; y: number; s: number; f: number }[], gw = GRID_W, gh = GRID_H): Uint8Array {
  const out = new Uint8Array(gw * gh);
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const [x, y] = [((i + 0.5) / gw) * w, ((j + 0.5) / gh) * h];
      let d = FAR;
      for (const p of spots) {
        const [dx, dy] = [Math.abs(x - p.x) / p.s, Math.abs(y - p.y) / p.s / p.f];
        // A hexagon with its point up, 0.9 tall.
        d = Math.min(d, Math.max(dx, dx * 0.5 + dy * 0.866) - 0.78);
      }
      out[j * gw + i] = Math.round((Math.max(0, d) / FAR) * 255);
    }
  return out;
}

const VS = `#version 300 es
in vec2 a; out vec2 v; void main(){ v=a*.5+.5; gl_Position=vec4(a,0.,1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D tN,tD; uniform vec2 size,mid; uniform float T,k,gone,tile; uniform int look;
#define TAU 6.2831853
vec4 N(vec2 q){ return texture(tN,q); }
// Read without the squares of its grid showing.
float S(vec2 q){ q*=256.; vec2 i=floor(q-.5),f=q-.5-i; f=f*f*f*(f*(f*6.-15.)+10.); return texture(tN,(i+.5+f)/256.).r; }
float fbm(vec2 q){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*S(q); q=mat2(1.62,1.18,-1.18,1.62)*q+.37; a*=.5; } return s/.9375; }
vec2 turn(vec2 q,float a){ float c=cos(a),s=sin(a); return vec2(c*q.x-s*q.y,s*q.x+c*q.y); }
// Streaks that run along a direction: the same noise read a few times along it, carried on in two overlapping phases.
float run(vec2 q,vec2 d,float sp,float len,float fine){ float s=0.;
  for(int f=0;f<2;f++){ float ph=fract(T*.22+float(f)*.5); float w=1.-abs(2.*ph-1.); vec2 b=turn(q,.62)*fine-turn(d,.62)*(ph-.5)*sp+float(f)*.43; float l=0.; for(int i=0;i<6;i++) l+=S(b+turn(d,.62)*(float(i)-2.5)*len); s+=w*l/6.; } return s; }
vec3 rand(vec2 q){ vec3 a=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yxz+33.33); return fract((a.xxy+a.yzz)*a.zyx); }
// Motes carried the same way: x how bright, y a number of its own.
vec2 motes(vec2 q,vec2 d,float sp,float cells,float r){ vec2 b=vec2(0.);
  for(int f=0;f<2;f++){ float ph=fract(T*.16+float(f)*.5); float w=smoothstep(0.,.3,1.-abs(2.*ph-1.)); vec2 g=(q-d*(ph-.5)*sp)*cells+float(f)*17.3; vec2 c=floor(g); vec4 h=vec4(rand(c+9.),rand(c+77.).x); vec2 e=fract(g)-.5-(h.xy-.5)*.7; float l=length(vec2(dot(e,d)*.45,dot(e,vec2(-d.y,d.x)))); float m=exp(-l*l/(r*r*(.3+h.z)))*step(.52,h.w)*w; vec2 u=abs(fract(g)-.5); m*=smoothstep(.5,.36,max(u.x,u.y)); if(m>b.x) b=vec2(m,h.z); } return b; }
vec3 heat(float h){ h=max(h,0.); return vec3(1.,.13,.03)*h+vec3(.55,.36,.06)*h*h+vec3(.3,.4,.35)*h*h*h*h; }
vec3 cold(float h){ h=max(h,0.); return vec3(.34,.14,1.)*h+vec3(.35,.3,.3)*h*h*h; }
// Tongues of plasma standing on one side: sd along it, len its length, e how far in (tiles).
vec2 burn(float sd,float len,float side,float e,float fine){ float tong=S(vec2(sd*.028+side*.21,T*.013+e*.012)),lick=S(vec2(sd*.09-T*.02+side*.37,e*.05-T*.05)); float hi=.2+1.35*smoothstep(.35,.8,tong)+.5*(lick-.4); return vec2(smoothstep(hi,hi*.1,e)*(.2+1.2*smoothstep(.35,.75,lick*.6+fine*.5)),exp(-e*6.)*(.3+.9*lick)); }
void main(){
  vec2 px=vec2(v.x,1.-v.y)*size; vec2 q=px/90.; vec2 c=px-mid; float r=length(c); vec2 inw=-c/max(r,1.),tan_=vec2(-inw.y,inw.x);
  float d=texture(tD,vec2(v.x,1.-v.y)).r*${FAR.toFixed(1)};
  vec2 e2=min(px,size-px); float e=min(e2.x,e2.y)/tile; float ang=atan(c.y,c.x);
  // Eddies push everything about.
  vec2 ed=vec2(fbm(q*.055+vec2(T*.006,0.)),fbm(q*.055+vec2(.5,-T*.007)))-.5; vec2 qq=q+ed*1.6;
  vec2 dir; vec3 col=vec3(0.); float gas=fbm(q*.075+ed*.35+T*.004),fine=fbm(q*.21-ed*.5-T*.009); float vio=smoothstep(.5,.72,fbm(q*.045+7.3-T*.003));
  if(look==0){ // Inflow: currents pour in from the edges and are lost in the clearing.
    dir=normalize(inw+tan_*(ed.x*5.)); float s=run(qq*.11,dir,.5,.028,1.); float b=smoothstep(.36,.72,s*.75+gas*.35); vec2 m=motes(q,dir,3.4,1.5,.17);
    col=mix(heat(b*.8),cold(b*.9),vio)+mix(heat(m.x*1.1),cold(m.x*1.2),step(.72,m.y)); col+=heat(.13*gas); }
  else if(look==1){ // Original: two great winds pass each other round the board.
    float w=smoothstep(-.12,.12,ed.y+.12*sin(ang*2.+T*.08)); dir=normalize(mix(tan_,-tan_,w)+inw*.25); float s=run(qq*.1,dir,.7,.034,1.); float b=smoothstep(.38,.7,s*.8+gas*.28); vec2 m=motes(q,dir,4.4,1.3,.15); float sure=smoothstep(.1,.7,abs(2.*w-1.)); m.x*=sure; b*=.45+.55*sure;
    col=mix(heat(b*.85),cold(b),w)+mix(heat(m.x),cold(m.x*1.2),w); }
  else if(look==2){ // Solar loops: field lines arch over a boiling surface.
    float th=(fbm(q*.05+vec2(0.,T*.003))-.5)*9.; dir=vec2(cos(th),sin(th)); float s=run(qq*.12,dir,.35,.04,1.); float ridge=1.-abs(2.*s-1.); float b=pow(smoothstep(.55,1.,ridge),2.); float cell=fbm(q*.3+ed+T*.01);
    col=heat(b*.75+.28*smoothstep(.35,.8,cell)*smoothstep(3.2,0.,e))+heat(motes(q,dir,2.2,1.6,.15).x*.9); }
  else if(look==3){ // Ion tempest: clouds, lit from inside by lightning.
    float cl=smoothstep(.34,.78,gas*.62+fine*.42); float lit=0.; for(int i=0;i<4;i++){ float n=floor(T*.7+float(i)*.37),f=fract(T*.7+float(i)*.37); vec4 h=N(vec2(n*.137+float(i)*.31,.21*float(i)+n*.071)); vec2 p=vec2(h.x,h.y)*size; float fl=exp(-f*9.)*(.6+.4*sin(f*90.))*step(.35,h.z); float l=length(px-p)/(tile*3.2); lit+=fl*exp(-l*l*1.2); }
    dir=normalize(vec2(1.,.12)); float rain=run(q*.2,normalize(vec2(-.25,1.)),1.5,.03,1.); col=cold(cl*.5)+vec3(.05,.02,.16)*cl+vec3(.75,.68,1.)*lit*(.18+1.1*cl*fine)+cold(smoothstep(.66,.8,rain)*.35)+heat(.22*vio*cl); }
  else if(look==4){ // Plasma torrent: a river rushes round the board, deepest at the edge.
    dir=normalize(tan_+inw*ed.x*1.2); float dp=smoothstep(4.5,0.,e); float s=run(qq*.09,dir,1.5,.045,1.),s2=run(q*.2+3.,dir,2.2,.03,1.); float b=smoothstep(.36,.74,s*.6+s2*.35+dp*.1); vec2 m=motes(q,dir,7.,1.4,.16);
    col=heat(b*(.55+.5*dp))+mix(heat(m.x*1.2),cold(m.x),step(.86,m.y))+heat(.12*dp); }
  else if(look==5){ // Shock breath: it draws in, then blows a front towards the board.
    float ph=fract(T/4.6); float bl=smoothstep(.42,.5,ph); float far=min(size.x,size.y)*.5/tile+2.; float at=(ph-.45)/.5*far; float fr=exp(-pow((e-at)*(e<at?.7:3.),2.))*bl*(1.-smoothstep(.8,1.,ph)); dir=inw; float s=run(qq*.12,mix(-dir,dir,bl),.5,.03,1.);
    float b=smoothstep(.38,.74,s*.7+gas*.36); col=heat(b*(.42+.3*smoothstep(0.,.42,ph)*(1.-bl))+fr*(.35+.75*s))+heat(motes(q,mix(-dir,dir,bl),2.4,1.5,.15).x*(.6+fr)); }
  else if(look==6){ // Ember rise: a molten floor, heat climbing from it.
    float up=1.-px.y/size.y; dir=normalize(vec2(ed.x*2.2,-1.)); float s=run(qq*.1,dir,.9,.035,1.); float b=smoothstep(.38,.74,s*.75+gas*.33)*(1.-.55*up); vec2 m=motes(q,dir,4.6,1.7,.13); float bed=exp(-up*size.y/tile*1.1);
    col=heat(b*.8+bed*(.35+.5*fine))+heat(m.x*1.3*(1.-.4*up)); }
  else if(look==7){ // Void rift: dark, torn; everything is slowly wound in.
    vec2 w=turn(c,-.5*log(max(r,30.)/90.)-T*.02)/90.; vec2 z=N(w*.03+T*.002).rg-.5; float a=fbm(w*.07+z*.5); float tear=1.-abs(2.*fbm(w*.1+z*.8+T*.004)-1.); tear=pow(smoothstep(.86,1.,tear),2.); dir=normalize(inw*.8+tan_); float m=motes(q,dir,3.6,1.4,.14).x;
    col=vec3(.1,.02,.24)*smoothstep(.3,.8,a)*1.5+cold(tear*.95)+vec3(.8,.7,1.)*pow(tear,3.)*.5+cold(m); }
  else if(look==8){ // Pulsar: beams sweep round through thin gas.
    float a=ang-T*.42; float bm=pow(abs(cos(a)),40.)+.7*pow(abs(cos(a*1.-1.2-T*.0)),70.); float ring=pow(.5+.5*sin(r/tile*1.5-T*2.6),14.); dir=-inw; float b=smoothstep(.3,.8,gas*.6+fine*.45);
    col=heat(b*(.32+.9*bm+.32*ring))+heat(motes(q,dir,4.,1.5,.14).x*(.4+1.3*bm))+cold(.35*vio*b); }
  else { // Plasma swarm: currents of motes, gathering and scattering.
    float th=(fbm(q*.04+T*.008)-.5)*14.; dir=vec2(cos(th),sin(th)); float g=smoothstep(.4,.7,fbm(q*.06-T*.012)); vec2 m=motes(q,dir,4.2,1.3,.2),n=motes(q+3.7,dir,3.,2.2,.17); float s=smoothstep(.42,.74,run(qq*.11,dir,.8,.03,1.));
    col=mix(heat(m.x*(.5+g)),cold(m.x*(.6+g)),step(.7,m.y))+heat(n.x*.7*g)+heat(s*g*.5)+heat(.08*gas); }
  // Along the Field's edge it burns (designer 2026-12-26: this took over from the second effect that ran over it):
  // tongues of plasma lick in, ragged and slow, hottest at the very edge.
  float sd=e2.x<e2.y?px.y:px.x,len=e2.x<e2.y?size.y:size.x; float side=e2.x<e2.y?step(size.x*.5,px.x):2.+step(size.y*.5,px.y);
  vec2 bx=burn(px.y/tile,size.y/tile,step(size.x*.5,px.x),e2.x/tile,fine),by=burn(px.x/tile,size.x/tile,2.+step(size.y*.5,px.y),e2.y/tile,fine); float bn=max(bx.x,by.x)+.35*min(bx.x,by.x),hem=max(bx.y,by.y);
  float ck=look==3||look==7?.9:vio*.75; vec3 rim=mix(heat(bn*.55+hem*.42),cold(bn*.55+hem*.42),ck); col=max(col,rim)+.35*min(col,rim);
  if(look==2||look==0||look==1){ // Loops of plasma stand on it, grow, shake and fall.
    float n=max(1.,floor(len/tile/2.3)),w=len/tile/n,id=floor(sd/tile/w); for(int i=0;i<2;i++){ float ph=T*.085+N(vec2(id*.113+side*.29,.3+float(i)*.41)).x*7.+float(i)*.5; vec4 h=N(vec2(id*.171+side*.23,floor(ph)*.137+float(i)*.3)); float f=fract(ph),up=sin(3.14159*f); vec2 a=vec2(sd/tile-(id+.5)*w,e); a+=(vec2(S(a*.05+T*.012+id*.3),S(a*.05+.5-T*.012))-.5)*.4; float rx=.25+.45*h.x,ry=(.35+.95*h.y)*up+.05; float l=length(a/vec2(rx,ry)); float th=(l-1.+(S(a*.11+id*.17-T*.02)-.5)*.35)*min(rx,ry); float str=1.7*smoothstep(.25,.75,S(vec2(atan(a.y,a.x)*.13+T*.045,id*.2)))*smoothstep(-.05,.35,min(sd,len-sd)/tile-e); th*=.7+.9*S(a*.13+T*.03); float on=step(look==2?.25:.62,h.z)*smoothstep(0.,.25,up); col+=(heat(.8*exp(-th*th*420.))+vec3(1.,.2,.05)*.32*exp(-th*th*40.))*str*on; } }
  if(look==3){ // Lightning runs along it.
    for(int i=0;i<2;i++){ float ph=T*(1.1+.37*float(i))+float(i)*.5,n=floor(ph),f=fract(ph); vec4 h=N(vec2(n*.119+float(i)*.27,.6)); if(floor(h.x*4.)==side){ float at=h.y*len,x=(sd-at)/tile; float y=.35+.9*h.z+(S(vec2(sd/tile*.05,n*.17))-.5)*1.6+(S(vec2(sd/tile*.21,n*.31))-.5)*.5; float g=abs(e-y); col+=vec3(.72,.7,1.)*(.018/(g+.018)+.10*exp(-g*g*9.))*exp(-x*x*.12)*exp(-f*7.)*(.6+.4*sin(f*80.))*1.3; } } }
  // The clearing: it dies down towards the board, and only a glimmer shows between the tiles.
  float open=smoothstep(.12,1.7,d); float shade=mix(.62,1.,smoothstep(4.,.3,e));
  // It comes from the edges behind a burning front; it goes the same way it came, blown outwards.
  float reach=max(size.x,size.y)*.5/tile+1.; float jag=(fine-.5)*1.6; float inn=smoothstep(-.6,.6,k*(reach+1.)-e+jag); float fr=k<1.?exp(-pow((k*(reach+1.)-e+jag)*1.4,2.))*(1.-k):0.;
  float outw=gone>0.?smoothstep(.5,-.5,gone*(reach+1.5)-(reach-e)-jag):1.; float fo=gone>0.?exp(-pow((gone*(reach+1.5)-(reach-e)-jag)*1.3,2.))*(1.-gone):0.;
  col*=shade*open*inn*outw; col+=(heat(fr*1.1)+vec3(.7,.85,1.)*fo*.7)*mix(.25,1.,open); col+=(look==3||look==7?vec3(.05,.02,.13):vec3(.13,.025,.01))*(1.-open)*inn*outw;
  col=1.-exp(-col*1.05); col+=(N(px/256.+T).a-.5)/160.; o=vec4(col,1.); }`;

export interface SkyNow {
  w: number;
  h: number;
  /** Seconds, 0 = a still picture. */
  t: number;
  look: OverloadLook;
  on: boolean;
  still: boolean;
  /** The sectors as they are seen now, and what tells that they lie elsewhere than before. */
  spots: () => { x: number; y: number; s: number; f: number }[];
  mark: string;
}

export class PhaseSky {
  private cv: HTMLCanvasElement | undefined;
  private gl: WebGL2RenderingContext | undefined;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private dist: WebGLTexture | undefined;
  private marked = "";
  private began = -1;
  private left = -1;
  private last = -1;
  private mid = [0, 0];
  private tile = 60;
  private dead = false;

  constructor(private host: HTMLElement) {}

  /** Once per picture of the Field. Answers whether it shows. */
  update(o: SkyNow): boolean {
    if (this.dead || o.w < 20 || o.h < 20) return false;
    if (o.on) {
      if (this.began < 0 || this.left >= 0) this.began = this.left >= 0 ? o.t - SKY_IN * 0.4 : o.t;
      this.left = -1;
    } else if (this.began >= 0 && this.left < 0) this.left = o.t;
    const over = this.began < 0 || (this.left >= 0 && (o.still || o.t - this.left > SKY_OUT || o.t < this.left));
    if (over) {
      if (this.cv && this.cv.style.display !== "none") this.cv.style.display = "none";
      this.began = this.left = -1;
      return false;
    }
    if (!this.gl && !this.start()) return false;
    const cv = this.cv!;
    const mark = `${o.mark}/${o.w}x${o.h}/${o.look}`;
    if (cv.style.display === "none") {
      cv.style.display = "";
      this.last = -1;
    }
    // Slow gas: 30 pictures a second are plenty; a still one is drawn once.
    if (mark === this.marked && this.last >= 0 && (o.still || (o.t >= this.last && o.t - this.last < 0.03))) return true;
    this.last = o.t;
    try {
      this.draw(o, mark);
    } catch {
      this.dead = true;
      cv.remove();
      return false;
    }
    return true;
  }

  /** Made ready beside the game, long before the first Overload (its shader froze the game there). */
  async warm(): Promise<void> {
    if (this.gl || this.dead || this.coming) return;
    const made = this.open();
    if (!made) return;
    this.coming = true;
    const p = await linkAhead(made.gl, VS, FS);
    this.coming = false;
    // Needed sooner (then it was made on the spot), closed meanwhile, or not to be had (start() then says why).
    if (this.gl || this.dead || !p) return void made.gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.ready(made.cv, made.gl, p);
    // The card finishes a shader when it first draws with it.
    made.gl.drawArrays(made.gl.TRIANGLES, 0, 3);
  }
  private coming = false;

  private open(): { cv: HTMLCanvasElement; gl: WebGL2RenderingContext } | undefined {
    // "Light" films: as on a device without a graphics card, only the edge's own look.
    if (filmChoice() === "light") return void (this.dead = true);
    const cv = document.createElement("canvas");
    cv.className = "phase-sky";
    cv.setAttribute("aria-hidden", "true");
    const soft = (() => {
      try {
        return localStorage.getItem("aphelion5.softgl") === "1";
      } catch {
        return false;
      }
    })();
    const gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: !soft });
    if (!gl) return void (this.dead = true);
    cv.style.display = "none";
    return { cv, gl };
  }

  private start(): boolean {
    const made = this.open();
    if (!made) return false;
    const { cv, gl } = made;
    const part = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, part(gl.VERTEX_SHADER, VS));
    const fs = part(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.warn("The Overload's sky cannot be drawn here:", gl.getShaderInfoLog(fs) ?? gl.getProgramInfoLog(p));
      this.dead = true;
      return false;
    }
    this.ready(cv, gl, p);
    return true;
  }

  private ready(cv: HTMLCanvasElement, gl: WebGL2RenderingContext, p: WebGLProgram): void {
    gl.useProgram(p);
    for (const u of ["tN", "tD", "size", "mid", "T", "k", "gone", "tile", "look"]) this.at[u] = gl.getUniformLocation(p, u);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePicture(256));
    for (const [n, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]] as const) gl.texParameteri(gl.TEXTURE_2D, n, x);
    this.dist = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.dist);
    for (const [n, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, n, x);
    gl.uniform1i(this.at.tN!, 0);
    gl.uniform1i(this.at.tD!, 1);
    cv.addEventListener("webglcontextlost", () => {
      this.dead = true;
      cv.remove();
    });
    this.host.prepend(cv);
    this.cv = cv;
    this.gl = gl;
    this.marked = "";
  }

  private draw(o: SkyNow, mark: string): void {
    const gl = this.gl!;
    const cv = this.cv!;
    if (mark !== this.marked) {
      this.marked = mark;
      const spots = o.spots();
      // Soft things: at most about 700 points across.
      const fine = Math.min(1, 700 / Math.max(o.w, o.h) + 0.12);
      cv.width = Math.round(o.w * fine);
      cv.height = Math.round(o.h * fine);
      gl.activeTexture(gl.TEXTURE1);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, GRID_W, GRID_H, 0, gl.RED, gl.UNSIGNED_BYTE, clearing(o.w, o.h, spots));
      const n = Math.max(1, spots.length);
      this.mid = [spots.reduce((a, p) => a + p.x, 0) / n || o.w / 2, spots.reduce((a, p) => a + p.y, 0) / n || o.h / 2];
      this.tile = Math.max(24, spots.reduce((a, p) => a + p.s, 0) / n);
      cv.dataset.look = o.look;
    }
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(this.at.size!, o.w, o.h);
    gl.uniform2f(this.at.mid!, this.mid[0]!, this.mid[1]!);
    gl.uniform1f(this.at.tile!, this.tile);
    // Small numbers keep the noise fine; it never runs long enough for the step back to be seen.
    gl.uniform1f(this.at.T!, o.still ? 40 : (o.t % 3600) + 20);
    gl.uniform1f(this.at.k!, o.still ? 1 : Math.min(1, (o.t - this.began) / SKY_IN));
    gl.uniform1f(this.at.gone!, this.left < 0 ? 0 : Math.max(0.001, Math.min(1, (o.t - this.left) / SKY_OUT)));
    gl.uniform1i(this.at.look!, Math.max(0, SKY_LOOKS.indexOf(o.look)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  destroy(): void {
    this.gl?.getExtension("WEBGL_lose_context")?.loseContext();
    this.cv?.remove();
    this.gl = this.cv = undefined;
    this.dead = true;
  }
}
