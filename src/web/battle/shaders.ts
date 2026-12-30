/**
 * What the graphics card draws for the gameplay effects (stage.ts). Looks only.
 *
 *   bits:  every soft thing (glow, spark, smoke, fire, ring, beam, lightning, dome, cracks ...) is one
 *          flat patch on the screen, all of them drawn together in one go; `kind` says what it is
 *   slabs: a tile as a solid plate in space, whole or in pieces, its top the game's own picture of it
 *   then the picture is laid over the page: the brightest light glows out a little and turns white
 */

/** The kinds of patch. p = its four numbers. */
export const K = {
  /** A soft light. p0: a small hot middle. */
  glow: 0,
  /** A spark flying to its right end, its tail behind it. */
  streak: 1,
  /** A lit puff of smoke or dust. p0: eaten away 0..1, p1: lit from within, p2: how fine. */
  smoke: 2,
  /** Burning gas. p0: eaten away 0..1, p1: heat. */
  fire: 3,
  /** A wave running out. p0: radius 0..1, p1: thickness, p2: how torn, p3: light left behind it. */
  ring: 4,
  /** A beam along its length. p0, p1: from and to (0..1), p2: how churned, p3: how fast it streams. */
  beam: 5,
  /** Lightning along its length. p0: how far it reaches, p1: how wild, p2: thickness, p3: its moment. */
  bolt: 6,
  /** An energy shield round a unit. p0: closed 0..1, p1: ripple 0..1 (0 none), p2: where it was struck (angle), p3: cells across. */
  dome: 7,
  /** A small bit of metal. p0: how lit, p1: how hot. */
  chip: 8,
  /** Light on a sector's edge and face. p0: edge, p1: face, p2: a band of light at this height (-1..1), p3: the tile's radius in the patch. */
  hex: 9,
  /** Cracks glowing in a sector. p0: how far they have run 0..1, p1: thickness, p3: the tile's radius in the patch. */
  crack: 10,
  /** A whirl. p0: how wound up, p1: dark middle, p2: speed, p3: how torn. */
  whirl: 11,
  /** Shafts of light bursting out. p0: how many, p1: inner gap. */
  rays: 12,
  /** A turning ring in segments. p0: radius, p1: thickness, p2: segments, p3: turn. */
  gear: 13,
  /** The body of a missile or a shell. p0: how pointed, p1: how hot at the tail. */
  body: 14,
  /** Light rising from the ground. p0: how fast it streams, p1: its top 0..1. */
  pillar: 15,
  /** Fine pale dust pressed out evenly from under a sector's whole edge. p0: how far it has come (tile sizes), p1: how thin, p2: how round the tile's corners are, p3: the tile's radius in the patch. */
  skirt: 16,
} as const;

export const BIT_VS = `layout(location=0) in vec2 corner; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2; layout(location=4) in vec4 i3;
uniform vec2 page; uniform float lie; out vec2 v; flat out vec2 H; flat out float seed,t; flat out int kind; flat out vec4 col,p;
// What lies on the board (rings, cracks, edges, whirls) lies down with it when it is tilted: lie = cos of its angle.
void main(){ v=corner; H=i0.zw; int kd=int(i1.y+.5); bool flat_=kd>=100; kind=flat_?kd-100:kd; seed=i1.z; t=i1.w; col=i2; p=i3; float c=cos(i1.x),s=sin(i1.x); vec2 q=corner*i0.zw; q=vec2(c*q.x-s*q.y,(s*q.x+c*q.y)*(flat_?lie:1.))+i0.xy;
  gl_Position=vec4(q.x/page.x*2.-1.,1.-q.y/page.y*2.,0.,1.); }`;

export const BIT_FS = `in vec2 v; flat in vec2 H; flat in float seed,t; flat in int kind; flat in vec4 col,p; out vec4 o; uniform sampler2D tN; uniform float T;
#define TAU 6.2831853
vec4 N(vec2 q){ return texture(tN,q); }
vec2 turn(vec2 q,float a){ float c=cos(a),s=sin(a); return vec2(c*q.x-s*q.y,s*q.x+c*q.y); }
float hexd(vec2 q){ q=abs(q); return max(q.x,q.x*.5+q.y*.8660254); }
// A tile's edge with its corners rounded (as edge() in auras.ts), in tile sizes.
float redge(vec2 q,float uCorner){ float R=uCorner*.78; q=abs(q); if(R<.01) return hexd(q)-.7794; float a=.7794-R; vec2 k=vec2(-.5,.8660254); vec2 p=q.yx; k=vec2(-.8660254,.5); p-=2.*min(dot(k,p),0.)*k; p-=vec2(clamp(p.x,-.57735*a,.57735*a),a); return length(p)*sign(p.y)-R; }

// Glowing by heat: dark red, the colour itself, white.
vec3 hot(float h,vec3 c){ h=max(h,0.); return pow(max(c,vec3(.001)),vec3(1.9*(1.-min(h,1.))+.45))*h*(1.+3.*h*h); }
vec3 hash3(vec2 q){ vec3 a=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yxz+33.33); return fract((a.xxy+a.yzz)*a.zyx); }
// How near a line between cracked cells (0 on it).
float cells(vec2 q){ vec2 g=floor(q),f=fract(q); vec2 mr=vec2(0.); float md=9.; vec2 mg=vec2(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 e=vec2(i,j); vec2 r=e+hash3(g+e+seed*7.).xy-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=e; } }
  md=9.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 e=mg+vec2(i,j); vec2 r=e+hash3(g+e+seed*7.).xy-f; if(dot(mr-r,mr-r)>.0001) md=min(md,dot(.5*(mr+r),normalize(r-mr))); }
  return md; }
void main(){
  vec3 c=col.rgb; float d=length(v); vec4 r=vec4(0.);
  float lim=smoothstep(1.,.82,d);
  if(kind==0){ float f=exp(-d*d*4.5)*lim; r=vec4(c*(f+p.x*exp(-d*d*46.))+vec3(.6)*p.x*exp(-d*d*90.),f*col.a); }
  else if(kind==1){ float u=(v.x+1.)*.5; float w=v.y/mix(.12,1.,u*u); float f=exp(-w*w*5.)*u*u*smoothstep(1.,.88,u); float k=exp(-w*w*26.)*pow(u,3.)*smoothstep(1.,.9,u); r=vec4(c*f+(c*.5+vec3(.7))*k*1.6,0.); }
  else if(kind==2){ vec2 q=v*(.17*p.z+.10)+vec2(seed*.37,seed*.71); vec4 a=N(q+vec2(0.,t*.04)),b=N(q*2.7-vec2(t*.03,0.)); float n=a.r*.62+b.g*.38; float body=1.02-d*1.05+(n-.5)*1.7-p.x*1.5; float al=smoothstep(0.,.62,body)*lim;
    float n2=N(q+vec2(-.016,-.024)).r*.62+N(q*2.7+vec2(-.016,-.024)).g*.38; float lit=clamp(.5+(n-n2)*5.5+(-v.y-v.x*.6)*.22,0.,1.3);
    vec3 s=c*(.18+lit*.95); s+=vec3(1.,.42,.10)*p.y*smoothstep(.3,1.1,body)*1.4; al*=col.a; r=vec4(s*al,al); }
  else if(kind==3){ vec2 q=v*.23+vec2(seed*.37,seed*.71); vec4 a=N(q-v*t*.03),b=N(q*2.9+vec2(0.,t*.12)); float n=a.r*.58+b.g*.42; float body=1.05-d*1.1+(n-.5)*2.1-p.x*1.6; float al=smoothstep(0.,.36,body)*lim;
    float h=p.y*(.22+body*.85+(b.g-.5)*.9); r=vec4(hot(h,c)*1.5*al,al*col.a); }
  else if(kind==4){ vec2 dir=v/max(d,.001); float n=N(dir*.21+vec2(seed*.31,t*.02)).r*.6+N(dir*.9+vec2(seed,t*.05)).g*.4; float R=p.x*.9*(1.+(n-.5)*.22*p.z); float x=(d-R)/p.y; float f=exp(-x*x*(x>0.?6.:1.6))*mix(1.,smoothstep(.30,.68,n)*1.7,p.z);
    float in_=x<0.?exp(x*.9)*.30:0.; float dust=N(v*1.9+seed).b; r=vec4(c*(f*(1.+.8*exp(-x*x*22.))+in_*(.4+dust)+p.w*smoothstep(R,0.,d)*.12)*lim,f*col.a*lim); }
  else if(kind==5){ float u=(v.x+1.)*.5; float len=H.x*2./H.y; float in_=smoothstep(p.x-.004,p.x+.02,u)*smoothstep(p.y+.004,p.y-.02,u); vec2 q=vec2(u*len*.045-T*p.w,v.y*.13+seed); vec4 a=N(q),b=N(q*vec2(2.3,2.1)+vec2(-T*p.w*.7,.3)); float y=v.y+(a.r-.5)*p.z*.6; float n=.45+1.1*a.g*b.r*2.;
    float core=exp(-y*y*150.),sheath=exp(-y*y*16.)*mix(1.,n,min(1.,p.z*1.6+.35)),air=exp(-v.y*v.y*5.)*.22*(1.-v.y*v.y); float tip=exp(-pow((u-p.y)*len*.55,2.))*exp(-v.y*v.y*9.); float pulse=.86+.14*sin(u*len*1.2-T*46.);
    r=vec4((c*(sheath*1.5+air)+(c*.35+vec3(1.))*core*2.4*pulse+(c+vec3(.5))*tip*1.6)*in_,(core+sheath*.4)*col.a*in_); }
  else if(kind==6){ float u=(v.x+1.)*.5; float len=H.x*2./H.y; float fl=floor(p.w); vec3 s=vec3(0.); float pin=pow(clamp(4.*u*(1.-u),0.,1.),.45);
    for(int i=0;i<3;i++){ float fi=float(i); vec2 q=vec2(u*len*.045,seed*.37+fl*.171+fi*.313); float off=((N(q).r-.5)*1.5+(N(q*vec2(3.7,1.)+.2).g-.5)*.55+(N(q*vec2(11.,1.)+.6).a-.5)*.13)*p.y*pin*(1.+fi*.55); float w=p.z*(i==0?1.:.42); float y=abs(v.y-off); float a=i==0?1.:.55*step(.35,fract(seed*3.1+fl*.37+fi*.4)); s+=a*(c*(w*.30/(y+w*.55)*.55)+(c*.4+vec3(1.))*exp(-y*y/(w*w)*3.)*2.); }
    r=vec4(s*smoothstep(p.x+.01,p.x-.03,u)*smoothstep(1.,.6,abs(v.y)),0.); }
  else if(kind==7){ float R=.86; float x=d/R; if(x<1.){ float z=sqrt(1.-x*x); vec2 q=v/R/(.42+.58*z)*p.w; vec2 s=vec2(1.,1.7320508); vec2 a=mod(q,s)-s*.5,b=mod(q-s*.5,s)-s*.5; bool ab=dot(a,a)<dot(b,b); vec2 g=ab?a:b; vec2 id=q-g; float e=.5-max(abs(g.x),abs(g.x)*.5+abs(g.y)*.8660254); float line=exp(-e*e*420.); vec3 h=hash3(id*3.7+seed);
      float up=smoothstep(0.,.22,p.x*1.35-(1.-v.y/R)*.5-h.x*.16); float edge=up*(1.-smoothstep(.22,.55,p.x*1.35-(1.-v.y/R)*.5-h.x*.16)); float fres=pow(1.-z,2.); float cell=.10+.16*h.y*(.5+.5*sin(T*5.+h.z*TAU));
      float sheen=pow(max(0.,dot(normalize(vec3(v/R,z)),normalize(vec3(-.45,-.62,.64)))),14.); float rp=0.; if(p.y>0.){ vec2 hp=vec2(cos(p.z),sin(p.z))*.72; float hd=length(v/R-hp); rp=exp(-pow((hd-p.y*2.)/.13,2.))*(1.-p.y)*2.4+exp(-hd*hd*10.)*(1.-p.y)*(1.-p.y)*3.; }
      float k=up*(fres*1.25+line*(.28+rp*1.3)+cell*(.35+rp)+sheen*.55)+edge*(line*1.8+.5); r=vec4(c*k+vec3(1.)*(up*sheen*.35+edge*line*.8+rp*line*.5+up*fres*fres*.5),k*.16*col.a); }
    else r=vec4(c*exp(-(x-1.)*26.)*.7*smoothstep(0.,1.,p.x)*lim,0.); }
  else if(kind==8){ vec2 q=v; float a=seed*TAU; float m=max(dot(q,vec2(cos(a),sin(a))),max(dot(q,vec2(cos(a+2.2),sin(a+2.2)))*1.3,dot(q,vec2(cos(a+4.3),sin(a+4.3)))*.95)); float aa=fwidth(m); float f=smoothstep(.62+aa,.62-aa,m); float bev=smoothstep(.62,.40,m); vec3 s=c*(.25+p.x*(.65+.5*bev))+vec3(1.)*pow(p.x,6.)*.5; s+=hot(p.y*(1.15-bev*.5),vec3(1.,.45,.12)); r=vec4(s*f*col.a,f*col.a); }
  else if(kind==9){ float R=p.w*.8660254; float h=hexd(v)-R; float n=N(v*.35+vec2(seed,T*.05)).r; float fl=N(vec2(atan(v.y,v.x)*.159+T*.12,seed)).g; float e=exp(-abs(h)/R*(h>0.?9.:15.))*.55+exp(-pow(h/R*48.,2.))*1.5*(.6+.8*fl); float in_=smoothstep(.01,-.01,h); float y=v.y/p.w; float band=exp(-pow((y-p.z)*9.,2.))*in_*1.2+exp(-pow((y-p.z)*42.,2.))*in_*1.5; float face=in_*(.35+.9*smoothstep(-R,0.,h)+(n-.5)*.7);
    float k=p.x*e+p.y*face+(p.z>-1.4&&p.z<1.4?band:0.); r=vec4(c*k+vec3(1.)*(p.x*exp(-pow(h/R*70.,2.))*.6),in_*p.y*.25*col.a+k*col.a*.2)*lim; }
  else if(kind==10){ float R=p.w*.8660254; float h=hexd(v)-R; float in_=smoothstep(.01,-.02,h); vec2 q=v/p.w+(vec2(N(v*.6+seed).r,N(v*.6+seed+.4).r)-.5)*.35; float e=cells(q*2.1+seed*13.); float f2=cells(q*4.6+seed*5.); float run=smoothstep(.12,-.05,length(v)/p.w-p.x*1.15+(N(v*.8+seed).g-.5)*.4); float w=p.y*(.6+.8*N(v*1.3+seed).r)*run; float k=exp(-pow(e/max(w,.001),2.)*1.4)+exp(-e/max(w*3.5,.001))*.32; float k2=exp(-pow(f2/max(w*.7,.001),2.))*.35*smoothstep(.45,.9,p.x);
    k=(k+k2)*run*in_; r=vec4(c*k+vec3(1.)*pow(k,3.)*.7,min(1.,k)*col.a); }
  else if(kind==11){ float a=p.x/(d+.16)+T*p.z; vec2 q=turn(v,a); vec4 n1=N(q*.42+seed),n2=N(q*1.3-seed); float n=n1.r*.6+n2.g*.4; float arm=smoothstep(.36,.72,n+.10*(1.-d)); float body=arm*pow(1.-min(d,1.),.7)*smoothstep(p.y*.5,p.y*.5+.28,d)*(1.-p.w*smoothstep(.4,1.,d)); float hole=smoothstep(p.y+.10,p.y-.05,d)*step(.001,p.y); float lip=exp(-pow((d-p.y-.05)*16.,2.))*step(.001,p.y);
    r=vec4((c*body*1.6+vec3(1.)*pow(body,3.)+(c+vec3(.4))*lip*1.3)*lim,max(hole,body*.35*col.a)*(hole>0.?1.:lim)); r.rgb*=1.-hole*.9; }
  else if(kind==12){ vec2 dir=v/max(d,.001); float n=N(dir*.045*p.x+vec2(seed,t*.015)).r*.55+N(dir*.13*p.x+vec2(seed*.7,-t*.03)).g*.45; float f=pow(smoothstep(.40,.78,n),1.5)*exp(-d*2.6)*smoothstep(p.y*.6,p.y+.12,d)*lim; r=vec4((c*2.2+vec3(.8)*exp(-d*7.))*f,0.); }
  else if(kind==13){ float x=(d-p.x)/p.y; float a=atan(v.y,v.x)/TAU*p.z+p.w; float s=fract(a); float id=mod(floor(a),p.z); float g=smoothstep(0.,.06,s)*smoothstep(.80,.72,s); float n=.55+.9*N(vec2(a*.13,d*2.+T*.2)).g; float f=exp(-x*x*3.)*g*n+exp(-x*x*22.)*g*.9; float comet=.35+.65*s; r=vec4(c*f*comet*1.5+vec3(1.)*exp(-x*x*30.)*g*comet*.7,f*.25*col.a); }
  else if(kind==14){ float u=(v.x+1.)*.5; float w=mix(1.,smoothstep(1.,1.-.5*p.x,u),step(.5,u)); float y=v.y/max(w,.02); float al=smoothstep(1.,.86,abs(y))*smoothstep(0.,.03,u)*step(.02,w); float nz=sqrt(max(0.,1.-y*y)); float l=.16+.75*max(0.,nz*.7-y*.6)+pow(max(0.,nz*.8-y*.55),14.)*1.2; float seam=1.-.45*exp(-pow((u-.36)*40.,2.))-.45*exp(-pow((u-.62)*40.,2.)); r=vec4((c*l*seam+hot(p.y*smoothstep(.42,0.,u),vec3(1.,.5,.14)))*al,al); }
  else if(kind==15){ float y=(1.-v.y)*.5; vec2 q=vec2(v.x*.32+seed,y*H.y/H.x*-.22+T*p.x); float n=N(q*vec2(1.,.35)).g*.6+N(q*vec2(2.6,.5)).r*.4; float wv=exp(-v.x*v.x*4.2); float f=wv*smoothstep(p.y,p.y*.35,y)*smoothstep(0.,.06,y); float st=smoothstep(.42,.74,n); r=vec4(c*f*(.35+1.7*st)+vec3(1.)*f*exp(-v.x*v.x*50.)*.5,f*.12*col.a); }
  else if(kind==16){ float h=redge(v/p.w*.9,p.z); vec2 dir=v/max(d,.001); float n=N(dir*.10+vec2(seed*.31,t*.03)).r; float grain=N(v*1.6-dir*p.x*.5+seed).b; float w=p.x*(.86+.30*(n-.5)); float x=h/max(w,.001); float al=smoothstep(-.012,.012,h)*(1.-smoothstep(.15,1.,x))*(.62+.55*x*step(x,1.)); al*=1.-p.y*(.35+.8*grain); al=clamp(al,0.,1.)*col.a*lim; float rim=exp(-abs(h)*(h>0.?20.:34.))*pow(1.-p.y,5.)*.5; r=vec4(c*(.92+.14*grain)*al+c*rim,al); }
  o=r; }`;

export const SLAB_VS = `layout(location=0) in vec3 pos; layout(location=1) in vec3 nrm; layout(location=2) in vec4 ex; uniform vec2 page; uniform vec4 at[18],qt[18]; uniform vec2 ho[18]; uniform float S; uniform vec2 mid; uniform vec2 lean; out vec3 W,Nn; out vec2 U; out float E; flat out int M; flat out vec2 hv;
vec3 turnBy(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
// The eye is right above the tile's own place, so a plate lying flat is exactly the game's own tile.
void main(){ int id=int(ex.w+.5); vec4 a=at[id]; vec3 w=turnBy(qt[id],pos*a.w)+a.xyz; Nn=turnBy(qt[id],nrm); w=vec3(w.x,w.y*lean.x-w.z*lean.y,w.y*lean.y+w.z*lean.x); Nn=vec3(Nn.x,Nn.y*lean.x-Nn.z*lean.y,Nn.y*lean.y+Nn.z*lean.x); W=w; U=ex.xy; M=int(floor(ex.z+.001)); E=fract(ex.z+.001); hv=ho[id]; float k=7./max(.6,7.-w.z); vec2 q=mid+w.xy*k*S; gl_Position=vec4(q.x/page.x*2.-1.,1.-q.y/page.y*2.,clamp(-w.z*.12,-1.,1.),1.); }`;

export const SLAB_FS = `in vec3 W,Nn; in vec2 U; in float E; flat in int M; flat in vec2 hv; out vec4 o; uniform sampler2D tTop,tBack,tN; uniform vec3 glow,side; uniform float T,burn,seed,flash,fade; uniform vec3 lamp; uniform vec3 lampC; uniform vec4 rT,rB;
vec3 hot(float h,vec3 c){ h=max(h,0.); return pow(max(c,vec3(.001)),vec3(1.9*(1.-min(h,1.))+.45))*h*(1.+3.*h*h); }
void main(){ vec3 n=normalize(Nn); vec4 nz=texture(tN,U*.55+seed); float g=nz.r*.6+texture(tN,U*2.3+seed).g*.4; float cut=burn*1.25-.12; if(burn>0.&&g<cut) discard;
  vec3 c; float metal; if(M==0){ vec4 t=texture(tTop,U*rT.xy+rT.zw); if(t.a<.35) discard; c=t.rgb/max(t.a,.01); metal=.25; } else if(M==2){ vec4 t=texture(tBack,vec2(1.-U.x,U.y)*rB.xy+rB.zw); c=t.a>.3?t.rgb/t.a:side*.4; metal=.3; } else { c=side*(.55+.35*step(.5,fract(E*3.))); metal=.8; }
  vec3 L=normalize(vec3(-.42,-.62,1.05)); float flat_=L.z; float nl=max(dot(n,L),0.); float lit=mix(.34,1.,clamp(nl/flat_,0.,1.25)); vec3 h=normalize(L+vec3(0.,0.,1.)); float base=pow(max(h.z,0.),60.); float sp=max(0.,pow(max(dot(n,h),0.),60.)-base)*1.3+max(0.,pow(max(dot(n,h),0.),9.)-pow(h.z,9.))*.35;
  c=c*lit+vec3(.75,.88,1.)*sp*(.35+metal);
  vec3 q=lamp-W; float d2=dot(q,q); c+=lampC*(max(0.,dot(n,normalize(q)))*.7+.18)/(d2+.25)*(M==0?mix(vec3(.5),c,.6):vec3(.5));
  // Hot along the broken edges.
  float rim=M==1?1.:smoothstep(.30,.0,E); c+=hot(hv.x*(rim*.95+.10+(g-.5)*.7),glow)*(M==1?1.5:1.)*step(.001,hv.x);
  if(burn>0.) c+=(glow*2.4+vec3(1.))*smoothstep(.13,.0,g-cut)*1.3;
  c=mix(c,vec3(1.35),flash*(M==0?1.:.4)); float a=fade*hv.y; o=vec4(c*a,a); }`;

export const QUAD_VS = `out vec2 uv; void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); uv=q; gl_Position=vec4(q*2.-1.,0.,1.); }`;
export const BRIGHT_FS = `in vec2 uv; out vec4 o; uniform sampler2D tA; uniform vec2 px; void main(){ vec3 s=vec3(0.); for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec3 c=min(texture(tA,uv+(vec2(i,j)*2.-1.)*px).rgb,vec3(6.)); s+=max(c-vec3(.85),vec3(0.)); } o=vec4(s*.25,1.); }`;
export const BLUR_FS = `in vec2 uv; out vec4 o; uniform sampler2D tA; uniform vec2 px; void main(){ vec3 s=texture(tA,uv).rgb*.227; s+=(texture(tA,uv+px*1.385).rgb+texture(tA,uv-px*1.385).rgb)*.316; s+=(texture(tA,uv+px*3.231).rgb+texture(tA,uv-px*3.231).rgb)*.0703; o=vec4(s,1.); }`;
/** Up to .9 a colour is left exactly as it is (a tile's own picture); above it keeps its hue and only slowly turns white. */
export const LAY_FS = `in vec2 uv; out vec4 o; uniform sampler2D tA,tB; void main(){ vec4 a=texture(tA,uv); vec3 c=a.rgb+texture(tB,uv).rgb*.6; float m=max(c.r,max(c.g,c.b)); if(m>.9){ float q=.9+.1*(1.-exp(-(m-.9)/.35)); c=mix(c*(q/m),vec3(q),1.-exp(-max(0.,m-1.05)*.2)); } float l=max(c.r,max(c.g,c.b)); o=vec4(c,clamp(max(a.a,l*.92),0.,1.)); }`;
