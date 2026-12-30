/**
 * Terraformer 2.0, the high-detail film: the world. All in ship units, the sector's middle at 0, y up; the
 * ground falls away as a parabola (RP), which over these distances is the globe to a hair and keeps its
 * numbers small. LIFE: how far inside the living land a place is. AIR_FS: the storm deck, and later the
 * white clouds, looked through step by step (drawn small). WORLD_FS: the ground, sea and sky. Looks only.
 */

import { BLOCK, STARS } from "../hd/shaders.js";

const LIFE = `uniform vec4 site[12]; uniform float reach,RP,T;
// > 0 inside the living land: how far from its edge.
float life(vec2 q){ float w=(texture(tV,vec3(q*.021,.37)).r-.5)*13.+(texture(tV,vec3(q*.083,.71)).g-.5)*4.; float m=reach-length(q)*(1.); for(int i=0;i<12;i++) m=max(m,site[i].z-length(q-site[i].xy)); return m+w*smoothstep(0.,14.,m+9.); }
float well(vec2 q){ float m=0.; for(int i=0;i<12;i++){ float r=site[i].w; if(r>0.) m=max(m,smoothstep(r,r*.45,length(q-site[i].xy))); } return m; }
// Where a look from E along d meets the height h: near and far, or -1.
vec2 meet(vec3 E,vec3 d,float h){ float A=dot(d.xz,d.xz)/(2.*RP),B=d.y+dot(E.xz,d.xz)/RP,C=E.y+dot(E.xz,E.xz)/(2.*RP)-h; float D=B*B-4.*A*C; if(D<0.) return vec2(-1.); D=sqrt(D); float q=-.5*(B+(B<0.?-D:D)); vec2 r=vec2(q/max(A,1e-9),C/q); return r.x<r.y?r:r.yx; }
float altOf(vec3 p){ return p.y+dot(p.xz,p.xz)/(2.*RP); }
`;

export const AIR_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 E,sunD,sunC,leaf; uniform float beamK[12]; uniform float up,H0,H1; uniform int steps;
${BLOCK}${LIFE}
float storm(vec3 p,float al,out float lf,out float hole){ lf=life(p.xz); hole=well(p.xz); float k=(al-H0)/(H1-H0); float a=fb(vec3(p.xz*.0105+vec2(T*.0030,0.),k*.22+T*.004)),b=fb(vec3(p.xz*.041+vec2(T*.010,T*.003),k*.6+.4)); float top=.55+.9*(a-.35); float body=smoothstep(0.,.18,k)*smoothstep(top,top-.35,k);
  float toxic=body*smoothstep(.36,.62,a*.72+b*.42-.05)*smoothstep(1.5,-3.5,lf)*(1.-hole);
  float c=fb(vec3(p.xz*.0145+vec2(T*.0025,3.),k*.35+2.)),e=fb(vec3(p.xz*.062+vec2(T*.004,1.),k*.9)); float fair=smoothstep(0.,.25,k)*smoothstep(1.,.35,k)*smoothstep(.610,.735,c*.8+e*.28)*smoothstep(3.,16.,lf)*(.0+1.*smoothstep(66.,120.,length(p.xz)));
  return toxic*1.15+fair*.95; }
void main(){ vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); vec2 g=meet(E,d,0.),a=meet(E,d,H1),b=meet(E,d,H0); float al0=altOf(E); float t0=0.,t1=0.;
  if(al0>H1){ if(a.y<0.){ o=vec4(0.,0.,0.,1.); return; } t0=max(a.x,0.); t1=b.x>0.?b.x:a.y; if(a.x<0.&&b.x<=0.) { o=vec4(0.,0.,0.,1.); return; } }
  else if(al0>H0){ t0=0.; t1=b.x>0.?b.x:a.y; } else { if(g.x>0.){ o=vec4(0.,0.,0.,1.); return; } t0=max(b.y,0.); t1=a.y; }
  t1=min(t1,t0+150.); t0=max(t0,0.); if(t1<=t0||t0>720.){ o=vec4(0.,0.,0.,1.); return; }
  float st=(t1-t0)/float(steps); float t=t0+st*h21(gl_FragCoord.xy*.71+fract(T)*19.); vec3 L=vec3(0.); float tr=1.; float mu=dot(d,sunD); float ph=.34+.55*pow(max(mu,0.),6.)+.6*pow(max(mu,0.),40.);
  for(int i=0;i<steps;i++,t+=st){ vec3 p=E+d*t; float al=altOf(p); float lf,ho; float de=storm(p,al,lf,ho); if(de<.012) continue; float k=(al-H0)/(H1-H0);
    float lf2,h2; float sh=storm(p+sunD*2.6+vec3(0.,.9,0.),al+1.6+2.6*sunD.y,lf2,h2); float open=exp(-sh*2.1); float old=smoothstep(4.,-3.,lf);
    vec3 alb=mix(vec3(.93,.95,1.),mix(vec3(.30,.085,.032),vec3(.62,.27,.12),smoothstep(.1,.8,k)),old); vec3 sky=mix(vec3(.030,.040,.075),vec3(.20,.30,.46),up)*(.45+.75*k);
    vec3 c=alb*(sunC*open*ph*mix(.72,1.25,old)+sky*mix(1.25,1.,old)); c+=old*vec3(1.6,.32,.05)*pow(1.-clamp(k,0.,1.),3.)*.20*(.5+texture(tV,vec3(p.xz*.018,.2)).g);
    // Lightning deep in the storm; the pylons' beams; the glow of the front that eats it.
    vec2 z=floor(p.xz/46.); float zb=floor(T*1.6+h21(z)*7.); if(h21(z+zb*1.7)>.72){ float zp=fract(T*1.6+h21(z)*7.); vec2 za=(z+.2+.6*vec2(h21(z+zb),h21(z-zb)))*46.; c+=old*vec3(1.,.62,.45)*exp(-dot(p.xz-za,p.xz-za)/110.)*(zp<.10?1.:zp<.17?.15:zp<.25?.8:0.)*2.6; }
    for(int j=0;j<12;j++) if(beamK[j]>0.){ float r=length(p.xz-site[j].xy); c+=alb*leaf*beamK[j]*(2.6/(1.+r*r*.10)+.10*exp(-r*.06)); }
    c+=mix(leaf,vec3(1.),.05)*exp(-pow((lf+1.2)/2.2,2.))*(.15+2.6*pow(texture(tV,vec3(p.xz*.12,T*.35)).r*1.2,2.5));
    float far=1.-exp(-t*.0021); vec3 air=mix(vec3(.05,.035,.05),vec3(.24,.40,.68)+vec3(.9,.45,.2)*pow(max(mu,0.),8.)*.35*(1.-.7*up),up); c=mix(c,air,far*.75);
    float ex=1.-exp(-de*st*.62); L+=tr*c*ex; tr*=1.-ex; if(tr<.02) break; }
  o=vec4(L,tr); }`;

export const WORLD_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 E,sunD,sunC,leaf; uniform float beamK[12]; uniform float px,up; uniform sampler2D tS; uniform int lite;
${BLOCK}${LIFE}${STARS}
float high(vec2 q){ return fb(vec3(q*.0046,.15))*.60+fb(vec3(q*.0163+.31,.6))*.28+fb(vec3(q*.071,.3))*.12; }
void main(){ vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); vec2 g=meet(E,d,0.); float mu=max(dot(d,sunD),0.); vec3 c;
  // How high this look passes over the edge of the world.
  float A=dot(d.xz,d.xz)/(2.*RP),B=d.y+dot(E.xz,d.xz)/RP; float tm=max(-B/(2.*max(A,1e-6)),0.); float low=altOf(E+d*tm); if(B>0.) low=altOf(E);
  vec3 warm=vec3(1.,.42,.13); float side=.12+.88*pow(.5+.5*dot(normalize(d.xz+1e-5),normalize(sunD.xz)),2.2);
  if(g.x<=0.){ float hh=B>0.?low+B*220.:low; c=stars(d)*(1.-.75*up*exp(-hh*.004)); float thin=exp(-hh*.13),mid=exp(-hh*.034),hi=exp(-hh*.0095);
    vec3 day=mix(vec3(.10,.20,.42),vec3(.30,.52,.95),up); vec3 glow=warm*(thin*1.5+mid*.55)*side*(.30+1.1*smoothstep(.0,.22,up))*(1.-.90*smoothstep(.2,.85,up));
    c=c*(1.-.8*thin)+day*(thin*.95+mid*.42+hi*.13)*(.10+.95*up)*(.55+.6*side)+glow+vec3(.05,.09,.18)*(thin*.6+mid*.2);
    float sa=acos(clamp(dot(d,sunD),-1.,1.)); float vis=smoothstep(0.,.03,up); c+=vis*(vec3(11.,8.6,6.)*smoothstep(.0155,.0125,sa)*smoothstep(-1.,1.5,low)+vec3(2.4,1.3,.6)*exp(-sa*30.)+vec3(.85,.42,.18)*exp(-sa*7.)*.40); }
  else { float t=g.x; vec3 p=E+d*t; vec2 q=p.xz; vec3 n0=normalize(vec3(q.x/RP,1.,q.y/RP)); float fp=t*px; float fg=fp/max(-dot(d,n0),.05); float det=clamp(1.-fg*1.4,0.,1.),det2=clamp(1.-fg*9.,0.,1.); float lf=life(q); float lv=smoothstep(-.4,2.6,lf);
    float sun0=dot(n0,sunD); vec3 key=sunC*smoothstep(-.02,.06,sun0); vec3 amb=mix(vec3(.020,.026,.046),vec3(.13,.20,.32),up);
    vec3 dead=vec3(0.),liv=vec3(0.);
    vec3 w=texture(tV,vec3(q*.05,.9)).rgb-.5; float f1=(texture(tV,vec3(q*.31,.2)).r-.5)*det,f2=(texture(tV,vec3(q*1.25,.7)).g-.5)*det2,f3=(texture(tV,vec3(q*4.3,.1)).b-.5)*clamp(1.-fg*16.,0.,1.);
    if(lv<1.){ float h=fb(vec3(q*.011+7.,.5))*.6+fb(vec3(q*.043,.8))*.4; float hs=fb(vec3((q+sunD.xz*1.6)*.011+7.,.5))*.6+fb(vec3((q+sunD.xz*1.6)*.043,.8))*.4; float sl=clamp((h-hs)*16.+.35,0.,1.5); vec3 alb=mix(vec3(.055,.028,.022),vec3(.20,.080,.042),smoothstep(.36,.62,h))*(1.+1.5*f1+1.4*f2+f3);
      float r1=1.-abs(texture(tV,vec3(q*.017+w.xy*.10,.3)).r*2.-1.),r2=1.-abs(texture(tV,vec3(q*.049+w.xy*.16,.6)).g*2.-1.); float rift=(pow(r1,60.)*1.2+pow(r2,34.)*smoothstep(.5,.95,r1))*smoothstep(3.,-5.,lf);
      dead=alb*(key*sl*.9+amb*1.1)+vec3(2.7,.60,.07)*rift+vec3(.34,.05,.012)*pow(r1,8.)*.7; }
    if(lv>0.){ float h=high(q); float sea=.492-.030*exp(-dot(q,q)/2600.)*0.+.018*exp(-dot(q+vec2(6.,4.),q+vec2(6.,4.))/900.); float e=h-sea; float bay=e+.010*f1+.006*f2;
      float land=smoothstep(-.0012-.0006*fg,.0012+.0006*fg,bay);
      if(land<1.){ float deep=smoothstep(0.,-.055,bay); vec3 wat=mix(vec3(.022,.120,.125),vec3(.005,.040,.088),pow(deep,.5)); wat+=vec3(.045,.060,.045)*smoothstep(-.010,0.,bay)*(1.+2.*f2);
        vec2 wq=q*.55; vec3 r1=texture(tV,vec3(wq*.42+T*vec2(.020,.011),T*.05)).rgb-.5,r3=texture(tV,vec3(wq*1.9-T*vec2(.05,.03),T*.11)).rgb-.5; vec3 wn=normalize(n0+vec3(r1.x*.10*det+r3.x*.055*det2,0.,r1.y*.10*det+r3.y*.055*det2)); float fr=.02+.98*pow(1.-max(dot(wn,-d),0.),5.); vec3 rd=reflect(d,wn); vec3 skyR=mix(vec3(.03,.05,.10),vec3(.26,.44,.72),up)+warm*pow(max(dot(rd,sunD),0.),7.)*.55*up; float gl=pow(max(dot(rd,sunD),0.),mix(90.,420.,det2)); 
        float foam=smoothstep(-.0055,-.0008,bay+.0028*sin(T*1.1+h*900.)*0.)*smoothstep(.40,.62,texture(tV,vec3(q*.9,T*.06)).r)*det; liv=wat*(key*.9+amb*1.6)*(1.-fr)+skyR*fr*.9+sunC*gl*1.7*smoothstep(-.02,.05,sun0)+vec3(.8,.85,.88)*foam*(key*.5+amb); }
      if(land>0.){ vec2 sd=sunD.xz/max(length(sunD.xz),.2); float hs=high(q+sd*2.2),hx=high(q+vec2(-sd.y,sd.x)*2.2); float sl=(h-hs)*13.; float steep=clamp(length(vec2(h-hs,h-hx))*15.,0.,1.); float wet=fb(vec3(q*.0091+3.,.44)); float up1=smoothstep(.0,.13,e);
        vec3 grass=mix(vec3(.105,.160,.042),vec3(.040,.100,.026),smoothstep(.38,.62,wet)); vec3 wood=vec3(.018,.046,.018); float fo=smoothstep(.46,.60,texture(tV,vec3(q*.052,.55)).r*.6+wet*.45+.10*f1*2.); vec3 alb=mix(grass,wood*(1.+1.4*f2+1.2*f3),fo*.88); alb=mix(vec3(.30,.255,.165),alb,smoothstep(.002,.010,e+.006*f2)); alb=mix(alb,vec3(.165,.135,.105)*(1.+f1),smoothstep(.55,1.0,steep+up1*.55+.5*f1)); alb=mix(alb,vec3(.72,.76,.82),smoothstep(.125,.150,e+.03*f1)); alb*=1.+.9*f1+.8*f2+.6*f3;
        // Rivers find their way down to the sea.
        float rv=1.-abs(texture(tV,vec3(q*.0125+w.xy*.05,.12)).b*2.-1.); float riv=smoothstep(.965-.004*min(fg,6.),.992,rv)*smoothstep(.12,.05,e)*smoothstep(.0,.01,e); vec3 col=alb*(key*clamp(.62*max(sun0,.0)+.42+sl,.05,1.7)+amb*1.15); vec3 rf=reflect(d,n0); col=mix(col,vec3(.02,.09,.12)*(key*.5+amb*2.)+sunC*pow(max(dot(rf,sunD),0.),60.)*.8,riv); liv=mix(liv,col,land); } }
    c=mix(dead,liv,lv);
    // Beneath the deck it is dark; the beams light the ground about them; the front glows as it runs.
    c*=mix(.62,1.,lv); for(int i=0;i<12;i++) if(beamK[i]>0.){ float r=length(q-site[i].xy); c+=leaf*beamK[i]*(.55*exp(-r*r*.5)*3.+.10/(1.+r*r*.05)); }
    float ed=exp(-pow((lf-.6)/(1.3+fg*.6),2.))*step(-14.,lf); c+=mix(leaf,vec3(.9,1.,.9),.18)*ed*(.35+2.4*pow(texture(tV,vec3(q*.21,T*.4)).r*1.25,3.))+leaf*exp(-max(lf,0.)*.35)*lv*.10;
    // Air between here and there.
    float air=1.-exp(-t*mix(.0011,.0016,up)); vec3 ac=mix(vec3(.055,.045,.070),vec3(.16,.33,.66),up)*(.35+.5*side*up+.25*up)+warm*side*(.10+.45*smoothstep(0.,.2,up)*(1.-.92*smoothstep(.2,.9,up)))*pow(air,1.5); c=mix(c,ac,air*.88); }
  vec4 s=texture(tS,uv); o=vec4(max(c*s.a+s.rgb,0.),1.); }`;
