/**
 * The planet of the Campaign screen, drawn by the graphics card (designer 2027-01-02): the world of the intro (dark
 * rock, lava rifts, cloud, a thin lit air), small enough for a phone. Its ground is painted once into a picture; each
 * frame only looks it up. Prepared beside the page: `draw` answers false until it is ready. Looks only.
 */

import { bindTex, dropTarget, makeProg, makeTarget, progDone, type Prog, type Target } from "../styles/intro2/hd/gl.js";

const QUAD = `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const NOISE = `
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z)*2.-1.; }
const mat3 ROT=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fbm(vec3 p,int o){ float v=0.,a=.5; for(int i=0;i<o;i++){ v+=a*n3(p); p=ROT*p*2.03+1.7; a*=.5; } return v; }
`;
/** rgb ground + lava; cloud + height. Longitude across, latitude up. */
const GROUND = `
in vec2 uv; uniform int part; out vec4 o;
${NOISE}
void main(){
  float lon=(uv.x-.5)*6.2831853, lat=(uv.y-.5)*3.1415927;
  vec3 p=vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon));
  vec3 w=p+.09*vec3(fbm(p*4.+3.,3),fbm(p*4.+19.,3),fbm(p*4.+41.,3));
  float h=fbm(w*2.6+11.3,7); float ridge=1.-abs(n3(w*9.+5.)); ridge*=ridge;
  h+=smoothstep(-.05,.3,h)*.15*ridge-.03;
  if(part==0){
    vec3 c=mix(vec3(.050,.070,.110),vec3(.105,.110,.135),smoothstep(-.42,-.1,h));
    c=mix(c,vec3(.40,.25,.145),smoothstep(-.1,.0,h));
    c=mix(c,vec3(.34,.155,.085),smoothstep(.03,.16,h));
    c=mix(c,vec3(.19,.10,.085),smoothstep(.16,.28,h));
    c=mix(c,vec3(.60,.56,.55),smoothstep(.32,.46,h));
    c*=.72+.65*(fbm(p*34.,4)+.3);
    vec3 q=p+.03*vec3(fbm(p*14.,3),fbm(p*14.+9.,3),fbm(p*14.+21.,3));
    float r1=1.-abs(n3(q*6.5+31.5)), r2=1.-abs(n3(q*15.+3.5));
    float region=smoothstep(-.12,.2,fbm(p*2.1+vec3(7.3,1.9,4.4),3));
    float lava=region*clamp(pow(r1,34.)+.6*pow(r2,26.)*smoothstep(.5,.95,r1)+.10*pow(r1,6.),0.,1.);
    o=vec4(sqrt(clamp(c,0.,1.)),sqrt(lava));
  } else {
    float sw=n3(p*2.5+20.);
    vec3 cp=vec3(p.x*3.,p.y*6.5,p.z*3.)+vec3(sw*.9,sw*.5,0.);
    vec3 cw=p*11.+2.*vec3(fbm(p*9.,3),fbm(p*9.+7.,3),0.);
    float cl=smoothstep(-.02,.62,fbm(cp+9.,6)+.34*fbm(vec3(cw.x,cw.y*1.9,cw.z),5)); cl*=cl*(1.6-.6*cl);
    o=vec4(cl,clamp(h*.9+.5,0.,1.),fbm(p*5.+60.,4)*.5+.5,1.);
  }
}`;
/** The planet in the middle of a square picture `ext` radii to each side; light premultiplied over clear. */
const LOOK = `
in vec2 uv; out vec4 o; uniform sampler2D tA,tB; uniform mat3 back; uniform float ext,T,px,wake; uniform vec3 acc;
${NOISE}
vec2 at(vec3 m){ return vec2(atan(m.x,m.z)/6.2831853+.5,asin(clamp(m.y,-1.,1.))/3.1415927+.5); }
void main(){
  vec2 q=(uv*2.-1.)*ext; float r=length(q);
  vec3 L=normalize(vec3(.74,.60,.16));
  float edge=1.-smoothstep(1.-px,1.+px,r);
  vec3 col=vec3(0.); float a=0.;
  // The air outside the edge: a bright thread, then a soft glow; wide where the sun is.
  vec2 dir=q/max(r,1e-3); float day=dot(dir,normalize(L.xy)); float lit=smoothstep(-.75,.7,day);
  float hh=max(0.,r-1.);
  vec3 air=mix(vec3(.16,.34,1.),vec3(.50,.84,1.),lit);
  float halo=(.95*exp(-hh/.016)+.34*exp(-hh/.07)+.10*exp(-hh/.19))*(.10+1.05*lit)*smoothstep(ext,ext*.72,r);
  // Aurora hangs over the night side's edge.
  float cur=.5+.5*n3(vec3(dir*5.,T*.22)); float cur2=.5+.5*n3(vec3(dir*17.,T*.5+4.));
  halo+=.30*(1.-lit)*cur*cur*(.5+.7*cur2)*exp(-hh/.055);
  vec3 hcol=mix(mix(acc,vec3(.45,.35,1.),cur*.6),air,lit);
  // The sunrise burns through at one place.
  float sun=pow(max(0.,day),90.); halo+=sun*(.9*exp(-hh/.045)+.35*exp(-hh/.16)); hcol=mix(hcol,vec3(1.,.90,.72),clamp(sun*.9,0.,1.));
  if(r<1.+px){
    vec3 n=vec3(q,sqrt(max(0.,1.-min(r,1.)*min(r,1.)))); if(r>1.) n=normalize(n);
    vec3 m=back*n; vec2 g=at(m);
    vec4 A=textureLod(tA,g,0.),B=textureLod(tB,g,0.);
    float ca=cos(T*.012),sa=sin(T*.012); vec3 mc=vec3(m.x*ca+m.z*sa,m.y,-m.x*sa+m.z*ca);
    float cl=textureLod(tB,at(mc),0.).x;
    vec3 ml=back*L; float sh=textureLod(tB,at(normalize(mc+ml*.035)),0.).x;
    float rel=textureLod(tB,at(normalize(m+ml*.014)),0.).y-B.y;
    float d=dot(n,L); float sl=smoothstep(-.12,.85,d); sl*=.35+.65*sl;
    vec3 warm=mix(vec3(1.,.42,.16),vec3(1.,.95,.88),smoothstep(-.04,.38,d));
    vec3 star=vec3(.045,.075,.125);
    vec3 alb=A.rgb*A.rgb;
    vec3 grd=alb*(warm*sl*2.6*clamp(1.-rel*9.,.25,2.2)*(1.-.6*sh)+star*3.2);
    vec3 top=vec3(.84,.89,.96)*(warm*sl*1.25*clamp(1.-(sh-cl)*.8,.45,1.4)+star*.9);
    col=mix(grd,top,cl*.8);
    float night=1.-smoothstep(-.1,.3,d);
    float lv=A.a*A.a; float pulse=.78+.22*sin(T*1.1+m.x*9.+m.y*7.);
    col+=(vec3(1.5,.34,.05)*lv+vec3(1.3,.75,.25)*lv*lv)*pulse*(.25+night)*(1.-.75*cl);
    // Far lightning in the night clouds.
    vec3 cell=floor(mc*7.); float beat=floor(T*1.7+h31(cell)*9.); float hit=step(.982,h31(cell+beat*1.7)); vec3 c0=(cell+.5)/7.;
    col+=vec3(.5,.68,1.)*hit*night*cl*exp(-dot(mc-c0,mc-c0)*160.)*1.4*fract(-T*1.7-h31(cell)*9.+100.);
    float f=pow(1.-n.z,3.2); float in1=smoothstep(-.35,.6,d);
    col=mix(col,air*1.1,clamp(f*(.16+.9*in1),0.,1.)); col+=acc*.10*pow(1.-n.z,2.)*(1.-in1);
    // Waking: light runs over it from one pole to the other.
    float band=n.y-(1.3-2.6*wake)+.09*n3(m*5.+T)+.04*n3(m*15.-T); col*=smoothstep(.06,-.02,-band)*1.; col+=acc*1.6*exp(-band*band*900.)*step(.001,1.-wake);
    col=1.-exp(-col*1.45); a=edge;
  }
  vec3 h=hcol*halo*smoothstep(.35,1.,wake);
  float ha=clamp(max(h.r,max(h.g,h.b)),0.,1.);
  o=vec4(col*a+h*(1.-a*.999),a+ha*(1.-a));
}`;

export interface Planet {
  /** The picture, a square `EXT` radii to each side of the planet's middle. */
  readonly canvas: HTMLCanvasElement;
  /** Draws it `size` points wide; false while it is still being prepared. `wake` 0 to 1 as it appears. */
  draw(size: number, yaw: number, pitch: number, t: number, wake: number, acc: readonly number[]): boolean;
  dispose(): void;
}
export const EXT = 1.5;

/** Undefined where the graphics card cannot draw it. */
export function createPlanet(): Planet | undefined {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2;
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return undefined;
  const ground = makeProg(gl, QUAD, GROUND);
  const look: Prog = makeProg(gl, QUAD, LOOK);
  const vao = gl.createVertexArray();
  const maps: Target[] = [];
  let ready = false;
  return {
    canvas,
    draw(size, yaw, pitch, t, wake, acc) {
      if (gl.isContextLost()) throw new Error("the graphics card was taken away");
      gl.bindVertexArray(vao);
      if (!ready) {
        if (!progDone(gl, ground, false) || !progDone(gl, look, false)) return false;
        // One picture a frame, so the page never waits for both.
        const m = makeTarget(gl, 1024, 512, "rgba8");
        gl.bindTexture(gl.TEXTURE_2D, m.tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb);
        gl.viewport(0, 0, m.w, m.h);
        gl.useProgram(ground.p);
        gl.uniform1i(ground.u("part"), maps.length);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        maps.push(m);
        if (maps.length < 2) return false;
        ready = true;
      }
      if (canvas.width !== size) canvas.width = canvas.height = size;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, size, size);
      gl.useProgram(look.p);
      bindTex(gl, look, "tA", 0, maps[0]!.tex);
      bindTex(gl, look, "tB", 1, maps[1]!.tex);
      const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
      // The turn of sites.ts `turned`, backwards (its rows given as columns).
      gl.uniformMatrix3fv(look.u("back"), false, [cy, 0, sy, sy * sp, cp, -cy * sp, -sy * cp, sp, cy * cp]);
      gl.uniform1f(look.u("ext"), EXT);
      gl.uniform1f(look.u("px"), (1.2 * 2 * EXT) / size);
      gl.uniform1f(look.u("T"), t);
      gl.uniform1f(look.u("wake"), wake);
      gl.uniform3f(look.u("acc"), acc[0]! / 255, acc[1]! / 255, acc[2]! / 255);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
    dispose() {
      maps.forEach((m) => dropTarget(gl, m));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
