/**
 * End the Overload, drawn by the graphics card (designer 2026-12-26: "all buttons from the feature list left
 * original. Upgrade them all"). The seven looks of features.ts `endButton` as solid, lit things: a boiling sun,
 * a hexagonal reactor in a metal frame, a black hole that bends the light of its own disc, a glass sphere full
 * of plasma, a warning diamond with a turning beacon, a block of molten metal under a cracked crust, a gate
 * with a rippling surface. Same shapes, colours and places as before (endButtonFx.ts, the first versions:
 * they play where there is no graphics card or the films are set to Light).
 *
 * One canvas for the whole game, put into the button while it shows; at most 30 pictures a second, nothing
 * while the game rests. `go` 0..1: pressed, it draws itself together and is gone; battle/endBurst.ts goes on
 * from there over the page. Looks only.
 */

import { noisePicture } from "./briefing/styles/intro2/hd/scene.js";
import { readPref } from "./briefing/prefs.js";
import { CORONAL_REACH, type Walls } from "./coronalFx.js";
import type { EndButton } from "./features.js";
import { filmChoice } from "./film/films.js";
import { linkAhead } from "./shaderAhead.js";

export const BUTTON_LOOKS: readonly EndButton[] = ["sun", "reactor", "singularity", "orb", "hazard", "forge", "gate"];
/** The most points across: soft looks need fewer. */
const MOST: Record<EndButton, number> = { sun: 480, singularity: 440, orb: 520, reactor: 680, hazard: 680, forge: 560, gate: 680 };

const VS = `#version 300 es
void main(){ gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.); }`;
// q: from the button's middle, y up, 1 = the button's radius.
const FS = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D tN; uniform float side,T,k,go; uniform int look; uniform vec4 wall;
#define TAU 6.2831853
vec4 N(vec2 q){ return texture(tN,q); }
float S(vec2 q){ q*=256.; vec2 i=floor(q-.5),f=q-.5-i; f=f*f*(3.-2.*f); return texture(tN,(i+.5+f)/256.).r; }
float fbm(vec2 q){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*S(q); q=mat2(1.62,1.18,-1.18,1.62)*q+.37; a*=.5; } return s/.9375; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
float hexd(vec2 q){ q=abs(q); return max(q.x,q.x*.5+q.y*.8660254); }
float box(vec2 q,float b,float r){ q=abs(q)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec3 heat(float h){ h=max(h,0.); return vec3(1.,.30,.06)*h+vec3(.75,.52,.14)*h*h+vec3(.35,.45,.45)*h*h*h; }
float gl(float x,float w){ return exp(-x*x/(w*w)); }
vec3 hash3(vec2 q){ vec3 a=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yxz+33.33); return fract((a.xxy+a.yzz)*a.zyx); }
// Motes: one to a cell of a moving grid, x how bright, y a number of its own; n: how many cells go round (0: any).
vec2 motes(vec2 q,float r,float n){ vec2 c=floor(q); vec2 id=n>0.?vec2(mod(c.x,n),c.y):c; vec3 h=hash3(id+3.),h2=hash3(id+71.); vec2 e=fract(q)-.5-(h.xy-.5)*.62; float big=.5+.9*h2.y; float a=step(.52,h.z)*(.35+.65*pow(.5+.5*sin(T*(1.5+3.5*h2.x)+h.x*TAU),2.)); return vec2(exp(-dot(e,e)/(r*r*big*big))*a,h2.z); }
float crackd(vec2 q){ vec2 g=floor(q),f=fract(q),mr=vec2(0.),mg=vec2(0.); float md=9.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 e=vec2(i,j); vec2 r=e+.5+.38*sin(hash3(g+e).xy*TAU+T*.12)-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=e; } }
  md=9.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 e=mg+vec2(i,j); vec2 r=e+.5+.38*sin(hash3(g+e).xy*TAU+T*.12)-f; if(dot(mr-r,mr-r)>.0001) md=min(md,dot(.5*(mr+r),normalize(r-mr))); } return md; }
// Brushed dark metal lit from the upper left; n: which way its surface leans.
vec3 metal(vec2 n,vec2 q,vec3 c){ vec3 nn=normalize(vec3(n,1.)); float l=max(dot(nn,normalize(vec3(-.45,.62,.64))),0.); float s=pow(max(dot(nn,normalize(vec3(-.25,.36,.9))),0.),40.); float g=.8+.4*S(q*vec2(.05,.4)); return c*(.12+1.05*l)*g+vec3(.75,.85,1.)*s*.35; }
// A bent spark that jumps along the angle a.
float arc_(vec2 q,float a,float r0,float r1,float seed){ q=rot(-a)*q; float u=(q.x-r0)/(r1-r0); if(u<0.||u>1.) return 0.; float fl=floor(T*18.); float y=(S(vec2(q.x*.055+seed,fl*.137+seed))-.5)*.75*sqrt(u); return (.012/(abs(q.y-y)+.012))*smoothstep(1.,.55,u)*smoothstep(0.,.05,u); }
vec3 col; float al;
void lay(vec3 c,float a){ col=mix(col,c,a); al=mix(al,1.,a); }
void main(){
  vec2 px=vec2(gl_FragCoord.x,side-gl_FragCoord.y); vec2 q=(gl_FragCoord.xy/side*2.-1.)*${CORONAL_REACH.toFixed(2)}; float aa=${(2 * CORONAL_REACH).toFixed(2)}/side;
  // Pressed: it is drawn together, whirling, whiter and whiter.
  float sq=1.-.82*go*go; q=rot(go*go*2.4)*q/sq; aa/=sq; float r=length(q),a=atan(q.y,q.x); col=vec3(0.); al=0.; vec2 dir=q/max(r,.001);
  if(look==0){ // Sun
    float R=.94; if(r<R+.02){ float z=sqrt(max(0.,R*R-r*r)); vec3 p=vec3(q,z)/R; p.xz=rot(T*.10)*p.xz; vec2 s=vec2(atan(p.x,p.z)*.16,p.y*.32); vec2 w=vec2(fbm(s*1.1+T*.004),fbm(s*1.1+.5-T*.005))-.5; float g=fbm(s*1.7+w*.35+T*.006),f=fbm(s*5.+w*.9-T*.012); float ridge=1.-abs(2.*fbm(s*2.6+w*.6+T*.01)-1.); float mu=z/R; float h=.34+.75*smoothstep(.3,.75,g)*.8+.55*pow(ridge,5.)+(f-.5)*.75; h*=.45+.62*pow(mu,.55); h-=.5*smoothstep(.70,.80,fbm(s*1.3+4.1));
      lay(vec3(1.,.27,.03)*h*.95+vec3(.8,.48,.07)*h*h*.52+vec3(.25,.4,.3)*pow(h,4.)*.35,smoothstep(R+aa,R-aa,r)*.97); }
    float n=fbm(dir*.13+vec2(T*.006,-T*.009)),n2=fbm(dir*.42+vec2(-r*.05-T*.02,r*.10)); float out_=max(r-.92,0.); float st=smoothstep(.30,.78,n*.6+n2*.55); float cor=exp(-out_*3.4)*(.55+.9*st)+exp(-out_*1.45)*.42*st*st; cor*=smoothstep(.86,.96,r);
    // Prominences: loops of plasma standing on its edge.
    float pr=0.; for(int i=0;i<4;i++){ float fi=float(i); float ph=T*.075+fi*.27; float c=floor(ph),f=fract(ph); vec4 h=N(vec2(c*.137+fi*.31,fi*.17+.05)); float th=h.x*TAU; vec2 e=rot(-th)*q-vec2(.93,0.); float up=sin(3.14159*f); float w=.20+.16*h.y; vec2 b=vec2(e.x/(.32+.42*h.z)/max(up,.05),e.y/w); float d=length(b)+(S(e*.12+T*.01)-.5)*.35; pr+=gl(d-1.,.13)*step(-.02,e.x)*up*(.55+.7*S(vec2(atan(b.y,b.x)*.11-T*.05,fi*.3))); }
    col+=heat(cor*.95)+heat(pr*.75)*smoothstep(.90,.95,r); al=max(al,min(1.,cor*.35+pr*.3)); }
  else if(look==1){ // Reactor
    vec2 h=q; float d=hexd(h.yx)-.90; float bev=smoothstep(0.,-.05,d)-smoothstep(-.13,-.17,d); vec2 g=normalize(vec2(hexd((h+vec2(.01,0.)).yx)-hexd((h-vec2(.01,0.)).yx),hexd((h+vec2(0.,.01)).yx)-hexd((h-vec2(0.,.01)).yx))+1e-5); float lean=smoothstep(-.055,0.,d)-smoothstep(-.12,-.17,d)*1.1; float in_=smoothstep(aa,-aa,d);
    float beat=pow(.5+.5*sin(T*2.6),3.);
    if(d<.02){ vec3 m=metal(g*lean*1.5,q,vec3(.15,.19,.25)); float seg=gl(abs(fract(a/TAU*6.+.5)-.5)-.0,.02)*smoothstep(-.17,-.13,d); m*=1.-.7*seg; float slit=gl(d+.088,.011); m+=vec3(.10,.75,1.)*slit*(1.3+1.2*beat)*(1.-seg);
      // The chamber: a dark pit with rings of plasma round a beating core.
      vec3 c=vec3(.004,.02,.035)+vec3(.02,.16,.24)*exp(-r*r*3.)*(1.+beat); float fog=fbm(q*.16+T*.01); c+=vec3(.02,.20,.30)*fog*fog*.8; for(int i=0;i<3;i++){ float fi=float(i); vec2 e=rot(fi*1.047+T*.16*(i==1?-1.:1.))*q; float tl=.30+.10*sin(T*.5+fi*2.); vec2 b=vec2(e.x,e.y/tl); float l=length(b)-(.50+.05*fi); float an=atan(b.y,b.x)/TAU; float n=S(vec2(an*2.*.5+T*(.05+.02*fi)*(i==1?1.:-1.),fi*.3)); float fr=b.y<0.?1.:.35; float w=.028+.03*n; c+=(vec3(.06,.62,1.)*gl(l*tl*1.6,w)*.9+vec3(.6,.95,1.)*gl(l*tl*1.6,w*.32))*(.25+1.7*n*n)*fr; }
      float core=r+(S(dir*.1+T*.05)-.5)*.10; c+=vec3(.10,.75,1.)*exp(-core*core*(18.-7.*beat))*1.15+vec3(1.)*exp(-core*core*(70.-24.*beat))*1.5; c*=1.-.55*smoothstep(-.24,-.17,d);
      lay(mix(c,m,smoothstep(-.17-aa,-.17+aa,d)),in_); }
    float ex=max(d,0.); col+=vec3(.05,.55,.85)*(exp(-ex*5.)*.55+exp(-ex*1.6)*.14)*(1.-in_)*(.7+.5*beat);
    for(int i=0;i<3;i++){ float fi=float(i); float ph=T*(.9+.23*fi)+fi*.4; float c=floor(ph),f=fract(ph); vec4 h2=N(vec2(c*.117+fi*.21,.4+fi*.11)); float th=floor(h2.x*6.)*1.0472+.5236*3.; float s=arc_(rot(.0)*(q-rot(th)*vec2(.98,0.)),th+(h2.y-.5)*1.2,0.,.55+.5*h2.z,c*.13+fi)*step(f,.42)*(1.-f*2.); col+=vec3(.35,.85,1.)*s*1.6; }
    vec2 m2=motes(vec2(a/TAU*26.,r*4.5-T*.8),.13,26.); col+=vec3(.3,.85,1.)*m2.x*exp(-ex*2.)*(1.-in_)*.8; }
  else if(look==2){ // Singularity: each ray is bent on its way past the hole and gathers the disc's light.
    vec3 ro=vec3(q*1.5,6.),v=vec3(0.,0.,-1.); float tl=.30+.03*sin(T*.3); mat2 m=rot(tl); ro.yz=m*ro.yz; v.yz=m*v.yz; ro.xy=rot(-.24)*ro.xy; v.xy=rot(-.24)*v.xy; vec3 L=cross(ro,v); float h2=dot(L,L); vec3 c=vec3(0.); float tr=1.; bool in_=false; ro+=v*3.2;
    for(int i=0;i<64;i++){ float d=length(ro); if(d<.40){ in_=true; break; } if(d>3.6&&dot(ro,v)>0.) break; float st=clamp(d*.16,.035,.30); v+=-.60*h2*ro/(d*d*d*d*d)*st*1.; vec3 nx=ro+v*st; if(ro.y*nx.y<0.){ vec3 p=mix(ro,nx,ro.y/(ro.y-nx.y)); float pr=length(p.xz); if(pr>.66&&pr<1.95){ float an=atan(p.z,p.x); float sp=T*1.1/pow(pr,1.5)*.6; float u=an/TAU; float uu=u+.5; float n=mix(S(vec2(uu*.10+sp*.035,pr*.16)),S(vec2((uu-1.)*.10+sp*.035,pr*.16)),uu),n1=mix(S(vec2(uu*.16+sp*.05,pr*.5+.3)),S(vec2((uu-1.)*.16+sp*.05,pr*.5+.3)),uu); float e=smoothstep(.66,.80,pr)*smoothstep(1.95,1.0,pr); float dop=1.+.62*dot(normalize(vec2(-p.z,p.x)),vec2(1.,0.)); float f=e*(.25+1.05*n*n+1.*pow(n1,3.))*dop*dop; float tp=1.55-pr*.62; c+=tr*(vec3(1.,.36,.07)*f*tp*.62+vec3(.8,.62,.30)*pow(f*tp,2.)*.24+vec3(.35,.12,.55)*f*.18); tr*=1.-min(.75,f*.6); } } ro=nx; v=normalize(v); }
    float fade=smoothstep(2.3,1.5,r); col=c*fade; al=min(1.,(in_?1.:0.)+dot(c,vec3(.33))*.7)*fade; if(in_) al=1.;
    col+=heat(.13*exp(-r*r*.7)); vec2 e=rot(1.6/(r+.35)+T*.10)*q; vec2 m2=motes(vec2(atan(e.y,e.x)/TAU*30.,(log(r+.05))*5.+T*.9),.12,30.); col+=mix(vec3(1.,.55,.2),vec3(.7,.5,1.),step(.7,m2.y))*m2.x*smoothstep(1.05,1.5,r)*smoothstep(2.6,1.7,r)*.9; }
  else if(look==3){ // Plasma orb
    float R=.95; if(r<R+.02){ float z=sqrt(max(0.,R*R-r*r))/R; vec3 c=vec3(.030,.006,.075)+vec3(.12,.02,.26)*exp(-r*r*2.2); float core=exp(-r*r*34.),c2=exp(-r*r*7.);
      for(int i=0;i<7;i++){ float fi=float(i); float th=fi*.8976+T*.17+.5*sin(T*.31+fi*1.9); float bend=(S(vec2(r*.075-T*.022+fi*.17,fi*.29+T*.006))-.5)*2.5*r+(S(vec2(r*.24-T*.05,fi*.41))-.5)*.75*r; float da=mod(a-th-bend+3.14159,TAU)-3.14159; float x=da*r; float fl=.55+.75*S(vec2(T*.11+fi*.2,fi*.37)); float w=.018+.022*(1.-r); c+=(vec3(1.,.22,.85)*.55*gl(x,w*3.6)+vec3(.62,.32,1.)*.30*gl(x,w*9.)+vec3(1.,.86,1.)*gl(x,w)*1.05)*fl*smoothstep(R,.75,r)*smoothstep(.02,.16,r); float ts=R*.95; vec2 tp=ts*vec2(cos(th+(S(vec2(ts*.075-T*.022+fi*.17,fi*.29+T*.006))-.5)*2.5*ts+(S(vec2(ts*.24-T*.05,fi*.41))-.5)*.75*ts),sin(th+(S(vec2(ts*.075-T*.022+fi*.17,fi*.29+T*.006))-.5)*2.5*ts+(S(vec2(ts*.24-T*.05,fi*.41))-.5)*.75*ts)); c+=vec3(.85,.5,1.)*exp(-dot(q-tp,q-tp)*46.)*.8*fl; }
      c+=vec3(1.,.45,.95)*c2*.55+vec3(1.,.92,1.)*core*1.5; float fr=pow(1.-z,2.6); c+=vec3(.52,.34,1.)*fr*.95; vec2 hl=(q-vec2(-.36,.44))*rot(.72); c+=vec3(.9,.88,1.)*(gl(length(hl*vec2(1.,2.3)),.20)*.42+gl(length(q-vec2(.40,-.52)),.13)*.10); c+=vec3(.7,.6,1.)*gl(r-.885,.018)*(.10+.5*smoothstep(-.2,-1.,dot(dir,normalize(vec2(-.5,.7)))));
      lay(c,smoothstep(R+aa,R-aa,r)*.96); }
    float ex=max(r-R,0.); col+=vec3(.42,.16,.95)*(exp(-ex*6.)*.55+exp(-ex*1.8)*.16)*smoothstep(R-.02,R+.02,r); for(int i=0;i<3;i++){ float fi=float(i); float ph=T*(.8+.19*fi)+fi*.37; float c=floor(ph),f=fract(ph); vec4 h=N(vec2(c*.127+fi*.23,.7+fi*.13)); float th=h.x*TAU; col+=vec3(.75,.5,1.)*arc_(q-rot(th)*vec2(.95,0.),th+(h.y-.5)*1.6,0.,.5+.6*h.z,c*.11+fi)*step(f,.4)*(1.-2.1*f)*1.5; } }
  else if(look==4){ // Hazard
    float d=(abs(q.x)+abs(q.y))*.7071-.76; vec2 g=normalize(sign(q)+1e-4); float in_=smoothstep(aa,-aa,d); float sw=T*1.7; float bl=.55+.45*sin(sw);
    // The beacon: a shaft of light turning round behind it through thin smoke.
    float smk=fbm(q*.14+vec2(T*.012,0.)); for(int i=0;i<2;i++){ float da=mod(a-sw-float(i)*3.14159+3.14159,TAU)-3.14159; float be=exp(-da*da*9.)*smoothstep(2.6,.7,r); col+=(1.-in_)*be*(vec3(1.,.42,.05)*(.25+1.1*smk*smk)*1.0+vec3(1.,.8,.4)*gl(da*r,.05)*.3); }
    col+=vec3(1.,.36,.04)*exp(-max(d,0.)*4.5)*.38*(1.-in_);
    if(d<.02){ float lean=smoothstep(-.05,0.,d)-smoothstep(-.17,-.22,d)*0.-.9*(smoothstep(-.215,-.185,d)-smoothstep(-.185,-.165,d)); vec3 m=metal(g*lean*1.35,q,vec3(.17,.15,.13));
      // Hazard stripes on the frame, worn.
      float s=fract((q.x*sign(q.y)*1.+abs(q.y)*0.+q.x*0.)*4.2+.25*sign(q.x)); float str=smoothstep(.46,.50,s)*smoothstep(1.,.96,s)*smoothstep(-.17,-.155,d)*smoothstep(-.035,-.05,d); float wear=smoothstep(.36,.55,fbm(q*.5+2.)); m=mix(m,metal(g*lean,q,vec3(.95,.52,.04)),str*(.55+.45*wear)); float dda=mod(a-sw+3.14159,TAU)-3.14159,ddb=mod(a-sw+TAU,TAU)-3.14159; m+=vec3(1.,.55,.15)*(exp(-dda*dda*2.)+exp(-ddb*ddb*2.))*.10;
      vec3 c=vec3(.035,.014,.002)+vec3(.16,.055,.0)*exp(-r*r*2.5); c*=.75+.25*sin(gl_FragCoord.y/side*620.); for(int i=0;i<4;i++){ float f=fract(T*.36+float(i)*.25); float y=q.y-(-.72+1.35*f)+abs(q.x)*.62-.0; float e=sin(3.14159*f); float w=smoothstep(.40,.30,abs(q.x)); float b=smoothstep(.060,.045,abs(y)); float n=.7+.6*S(vec2(q.x*.6,q.y*.9)+T*.05); c+=.72*(vec3(1.,.50,.05)*b*1.05*n+vec3(1.,.45,.05)*gl(y,.13)*.35)*w*e; } c*=1.-.6*smoothstep(-.29,-.215,d); lay(mix(c,m,smoothstep(-.20-aa,-.20+aa,d)),in_); }
    float ln=gl(d-.075,.011)*(.35+.65*bl); col+=vec3(1.,.28,.05)*ln*.9; }
  else if(look==5){ // Forge
    float d=box(q,.86,.24); float in_=smoothstep(aa,-aa,d); vec2 e=vec2(.01,0.); vec2 g=normalize(vec2(box(q+e.xy,.86,.24)-box(q-e.xy,.86,.24),box(q+e.yx,.86,.24)-box(q-e.yx,.86,.24))+1e-5);
    if(d<.02){ vec2 w=q+(vec2(fbm(q*.09+T*.004),fbm(q*.09+.5-T*.004))-.5)*.55; float cr=crackd(w*2.3),c2=crackd(w*5.1+7.); float hot=fbm(q*.10+vec2(0.,-T*.022)); float open=.05+.16*smoothstep(.35,.75,hot); float lava=smoothstep(open,open*.25,cr)+.45*smoothstep(.09,.0,c2)*smoothstep(.42,.7,hot); float edge=smoothstep(-.02,-.24,d);
      float hgt=smoothstep(open*.7,open+.16,cr); float hx=smoothstep(open*.7,open+.16,crackd((w+vec2(.03,0.))*2.3))-hgt,hy=smoothstep(open*.7,open+.16,crackd((w+vec2(0.,.03))*2.3))-hgt; vec2 nn=-vec2(hx,hy)*1.5+g*smoothstep(-.13,0.,d)*1.15+(vec2(S(q*.55),S(q*.55+.3))-.5)*.75; vec3 crust=metal(nn,q,vec3(.13,.10,.095))+heat(.10+.42*exp(-cr*7.)*(.5+hot))*.55; float flow=.65+.75*fbm(w*.35+vec2(T*.012,-T*.02)); float hh=flow*(.55+.75*lava); vec3 c=mix(crust,vec3(1.,.25,.02)*hh*1.35+vec3(.7,.55,.12)*pow(hh,3.)*.55,lava); c+=heat(.30*exp(-cr*5.)*hot); c*=.72+.28*edge; c+=vec3(1.,.5,.2)*gl(d+.02,.02)*.35*(.4+max(dot(g,vec2(-.5,.8)),0.)); lay(c,in_); }
    float ex=max(d,0.); col+=heat((exp(-ex*5.)*.34+exp(-ex*1.6)*.10))*(1.-in_);
    // Flames lick off its top, embers ride up on the heat.
    vec2 f=vec2(q.x+(S(vec2(q.x*.12,q.y*.12-T*.06))-.5)*.5,q.y); float fl=fbm(vec2(f.x*.20,f.y*.10-T*.075)); float up=q.y-.80; float body=smoothstep(.0,.25,fl*1.05-.22-up*.62)*smoothstep(-.12,.02,up)*smoothstep(.92,.55,abs(q.x)); col+=heat(body*.85)*(1.-in_); al=max(al,body*.4);
    vec2 m=motes(vec2(q.x*4.2+(S(vec2(q.y*.09,T*.01))-.5)*2.5,q.y*3.1-T*1.35),.12,0.); col+=heat(m.x*1.25)*(1.-in_)*smoothstep(.3,.9,q.y)*smoothstep(2.5,1.1,q.y)*smoothstep(1.35,.7,abs(q.x)); }
  else { // Star gate
    float d=abs(r-.84)-.125; float in_=smoothstep(aa,-aa,d); float head=mod(T*1.6,9.);
    if(r<.74){ // The surface: light on moving water, a tunnel behind it.
      vec2 w=q; float rip=0.; vec2 n=vec2(0.); for(int i=0;i<3;i++){ float fi=float(i); vec4 h=N(vec2(fi*.31+floor(T*.23+fi*.33)*.17,.2)); vec2 c=(h.xy-.5)*.8; float f=fract(T*.23+fi*.33); float l=length(q-c); float x=sin((l-f*1.5)*24.)*exp(-pow((l-f*1.5)*3.5,2.))*(1.-f); rip+=x; n+=normalize(q-c+1e-4)*x; } n+=(vec2(fbm(q*.16+T*.012),fbm(q*.16+.5-T*.014))-.5)*2.2; w=q+n*.10; float rr=length(w),aw=atan(w.y,w.x); float ca=1.-abs(2.*fbm(w*.26+vec2(T*.013,-T*.010))-1.); ca=pow(ca,6.); float tun=S(vec2(aw/TAU*2.*.5+rr*.12,.35/(rr+.12)*.22+T*.05)); vec3 c=mix(vec3(.02,.16,.34),vec3(.03,.34,.62),smoothstep(.74,.1,rr))*.75+vec3(.15,.70,1.)*ca*.75+vec3(.30,.35,1.)*pow(tun,3.)*.75; c+=vec3(.75,.95,1.)*(exp(-rr*rr*9.)*.60+max(rip,0.)*.35+pow(max(dot(normalize(vec3(n,1.6)),normalize(vec3(-.4,.6,.7))),0.),22.)*.5); c*=1.-.45*smoothstep(.55,.73,r); lay(c,1.); }
    if(d<.02){ float lean=smoothstep(-.045,0.,d); vec2 g=dir*sign(r-.84); vec3 m=metal(g*lean*1.5,q,vec3(.20,.23,.29)); float s9=a/TAU*36.+T*.10; float cut=gl(abs(fract(s9)-.5)-.5,.035)*smoothstep(.125,.10,abs(r-.80)); m*=1.-.65*cut; m*=1.-.5*gl(r-.895,.010); m+=vec3(.05,.45,.8)*gl(r-.735,.03)*.7; for(int i=0;i<9;i++){ float fi=float(i); float th=1.5708-fi*TAU/9.; vec2 e=rot(-th)*q-vec2(.865,0.); float dd=mod(head-fi+9.,9.); float lit=dd<1.?1.:max(.18,1.-dd/4.); float sh=max(abs(e.x)-.085,abs(e.y)*1.0+e.x*-.35-.050); float on=smoothstep(aa,-aa,sh); vec3 lc=dd<1.?vec3(1.,.62,.15):vec3(1.,.36,.05); m=mix(m,metal(e*9.,q,vec3(.30,.27,.25)),on*.8); float gm=smoothstep(.045,.02,length(e*vec2(.8,1.1))); m=mix(m,lc*(.25+1.6*lit),gm); m+=lc*exp(-dot(e,e)*130.)*lit*.8; } lay(m,in_); }
    float ex=max(r-.965,0.); col+=vec3(.06,.42,.85)*(exp(-ex*6.)*.42+exp(-ex*1.8)*.13)*smoothstep(.95,.97,r); vec2 m2=motes(vec2(a/TAU*30.-T*.35,r*4.8+T*.5),.12,30.); col+=vec3(.45,.8,1.)*m2.x*exp(-ex*1.6)*smoothstep(1.,1.1,r)*.8; }
  // The way out: all of it turns to light.
  col+=col*go*2.+(vec3(1.)*exp(-r*r*(3.-2.*go))*go*go*1.5); al=max(al,exp(-r*r*2.)*go*go);
  col=1.-exp(-col*1.25);
  // Nothing is cut off by the Field's edge, nor by the canvas.
  vec2 e=min(px-wall.xy,wall.zw-px)/side*${(2 * CORONAL_REACH).toFixed(2)}; float edge=smoothstep(0.,.16,min(e.x,e.y)); if(length((gl_FragCoord.xy/side*2.-1.)*${CORONAL_REACH.toFixed(2)})<1.02) edge=step(0.,min(e.x,e.y));
  float f=k*edge*(1.-smoothstep(.86,1.,go)); col+=(N(px/256.).a-.5)/200.; o=vec4(max(col,0.)*f,clamp(max(al,max(col.r,max(col.g,col.b))*.35),0.,1.)*f); }`;

export class ButtonGl {
  readonly canvas: HTMLCanvasElement;
  lost = false;
  private at: Record<string, WebGLUniformLocation | null> = {};
  /** `made`: its program, prepared beforehand (warmButton). */
  constructor(private gl: WebGL2RenderingContext, made?: WebGLProgram) {
    this.canvas = gl.canvas as HTMLCanvasElement;
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.addEventListener("webglcontextlost", () => {
      this.lost = true;
      one = undefined;
    });
    const p = made ?? this.link();
    gl.useProgram(p);
    for (const u of ["side", "T", "k", "go", "look", "wall"]) this.at[u] = gl.getUniformLocation(p, u);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePicture(256));
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR);
    gl.disable(gl.BLEND);
  }
  private link(): WebGLProgram {
    const { gl } = this;
    const p = gl.createProgram()!;
    const parts = ([[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const).map(([t, s]) => {
      const sh = gl.createShader(t)!;
      gl.shaderSource(sh, s);
      gl.compileShader(sh);
      gl.attachShader(p, sh);
      return sh;
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(parts[1]!) || gl.getProgramInfoLog(p) || "no program");
    return p;
  }
  /** `d`: the button's width in CSS px; `walls`: the Field's edges in shares of the canvas. */
  draw(o: { look: EndButton; d: number; t: number; fade: number; go: number; walls: Walls }): void {
    const { gl, at } = this;
    const side = Math.round(Math.min(MOST[o.look], o.d * CORONAL_REACH * Math.min(2, window.devicePixelRatio || 1)));
    if (side < 8) return;
    if (this.canvas.width !== side || this.canvas.height !== side) this.canvas.width = this.canvas.height = side;
    gl.viewport(0, 0, side, side);
    gl.uniform1f(at.side!, side);
    gl.uniform1f(at.T!, (o.t % 900) + 30);
    gl.uniform1f(at.k!, o.fade);
    gl.uniform1f(at.go!, o.go);
    gl.uniform1i(at.look!, BUTTON_LOOKS.indexOf(o.look));
    gl.uniform4f(at.wall!, o.walls.left * side, o.walls.top * side, o.walls.right * side, o.walls.bottom * side);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

let one: ButtonGl | undefined;
let failed = false;
const context = (): WebGL2RenderingContext | null =>
  document.createElement("canvas").getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: readPref("aphelion5.softgl") !== "1" });
/** Gets the painter ready beside the game, before the first Overload. */
export async function warmButton(): Promise<void> {
  if (one || failed || filmChoice() === "light") return;
  const gl = context();
  if (!gl) return void (failed = true);
  const p = await linkAhead(gl, VS, FS);
  if (p && !one) one = new ButtonGl(gl, p);
}
/** The button's painter; undefined: its first version is drawn (endButtonFx.ts, coronalFx.ts). */
export function buttonGl(): ButtonGl | undefined {
  if (failed || typeof document === "undefined" || filmChoice() === "light") return undefined;
  if (one) return one;
  try {
    const gl = context();
    if (!gl) return void (failed = true);
    return (one = new ButtonGl(gl));
  } catch (e) {
    console.warn("End the Overload is drawn as before:", e);
    failed = true;
    return undefined;
  }
}
