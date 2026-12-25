/** What the graphics card does for the logo gate (scene.ts). Looks only. */

const PLACE = `uniform mat4 M[17]; uniform vec4 beat; uniform float swell;
// The plates heave as a blow runs through the door: beat = seconds since the doors met, since the plug landed, since the lock closed.
float heave(vec2 c){ if(c.x>90.) return 0.; float d=length(c),s=abs(c.y); float z=0.;
  float a=beat.x-s*.10; if(a>0.) z+=.045*sin(a*34.)*exp(-a*11.)*exp(-s*.7);
  float b=beat.y-d*.16; if(b>0.) z+=.070*sin(b*30.)*exp(-b*9.)*exp(-d*.45);
  return z*swell; }
`;
export const SOLID_VS = `in vec3 pos,nrm; in vec4 emb; uniform mat4 VP; out vec3 W,N,L; flat out vec2 C; flat out int K,P; ${PLACE}
void main(){ P=int(emb.y+.5); K=int(emb.x+.5); C=emb.zw; vec3 p=pos; p.z+=heave(emb.zw); vec4 w=M[P]*vec4(p,1.); W=w.xyz; N=mat3(M[P])*nrm; L=pos; gl_Position=VP*w; }`;
export const SHADOW_VS = `in vec3 pos,nrm; in vec4 emb; uniform mat4 SM; ${PLACE} void main(){ vec3 p=pos; p.z+=heave(emb.zw); gl_Position=SM*(M[int(emb.y+.5)]*vec4(p,1.)); }`;
export const SHADOW_FS = `void main(){}`;

export const SOLID_FS = `in vec3 W,N,L; flat in vec2 C; flat in int K,P; out vec4 o;
uniform vec3 eye,key,acc; uniform sampler2D tN; uniform sampler2DShadow tS; uniform mat4 SM; uniform float T,vein,mark,seam,iris; uniform vec4 lamp[3]; uniform vec3 lampC[3]; uniform int lite;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float hexd(vec2 p){ p=abs(p); return max(p.x,p.x*.5+p.y*.8660254); }
float bx(vec2 p,vec2 c,vec2 b){ vec2 d=abs(p-c)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float five(vec2 p){ p.x-=p.y*.10; float w=.030; return min(min(min(bx(p,vec2(.0,.185),vec2(.120,w)),bx(p,vec2(-.090,.105),vec2(w,.100))),min(bx(p,vec2(-.01,.020),vec2(.110,w)),bx(p,vec2(.090,-.075),vec2(w,.100)))),bx(p,vec2(-.01,-.165),vec2(.110,w))); }
vec3 env(vec3 d,float r){ float a=exp(-pow((d.y-.55+.2*d.x)/mix(.10,.6,r),2.)); float b=exp(-pow((d.x+.75)/mix(.08,.5,r),2.)); float c=exp(-pow((d.y+.7)/mix(.12,.6,r),2.));
  return vec3(.020,.030,.050)+(vec3(.95,1.05,1.25)*a+vec3(.55,.70,1.)*b*.6)*mix(1.,.38,r)+acc*c*.35*mix(1.,.5,r); }
float shade(vec3 w,vec3 n){ vec3 p=(SM*vec4(w+n*.012,1.)).xyz*.5+.5; if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.)))) return 1.; p.z-=.0018; if(lite>0) return texture(tS,p); float r=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) r+=texture(tS,vec3(p.xy+vec2(x,y)*.0011,p.z)); return r/9.; }
void main(){
  vec3 n=normalize(N),V=normalize(eye-W); if(dot(n,V)<0.) n=-n; vec2 q=L.xy; float g1=texture(tN,q*.55).x,g2=texture(tN,q*2.3+.3).y,g3=texture(tN,vec2(q.x*7.,q.y*1.2)).z;
  vec3 alb=vec3(.02),F0=vec3(.05),em=vec3(0.); float rough=.5,metal=0.; float r1=h21(floor(C*37.)+.5); float d=length(q);
  if(K==0){ alb=vec3(.012,.016,.024); rough=.6; float run=vein*2.9-d; float fr=smoothstep(-.02,.25,run); float he=exp(-pow(run/.16,2.)); float fl=texture(tN,q*.9-vec2(0.,T*.35)).x; em+=acc*(fr*(.30+1.5*fl*fl)+he*4.); em+=mix(acc,vec3(1.),.4)*seam*exp(-abs(q.y)*7.)*3.; em*=mix(.10+.9*exp((L.z+.045)*45.),1.,smoothstep(.3,.9,abs(normalize(N).z))); }
  else if(K==1){ // Painted armour: worn, two shades, a groove inside its edge.
    float sc=texture(tN,vec2(q.x*1.1+q.y*.4,q.y*9.)).y; float wear=smoothstep(.62,.80,sc*.6+g2*.4)*.55; alb=mix(vec3(.018,.036,.062),vec3(.050,.082,.125),r1*r1)*(.88+.24*g1); alb=mix(alb,vec3(.13,.15,.18),wear*.5); F0=mix(vec3(.05),vec3(.38,.41,.46),wear*.7+.15); rough=mix(.42,.30,wear)+.18*(g3-.5); metal=.35;
    if(C.x<90.){ vec2 c=q-C; float h=max(abs(c.x),abs(c.x)*.5+abs(c.y)*.8660254)/.2165; float gr=smoothstep(.022,.008,abs(h-.80)); alb*=1.-.75*gr; rough+=.2*gr; if(r1>.86){ float st=step(.5,fract((c.x+c.y)*13.)); float on=step(.80,h)*step(h,.90)*0.+step(h,.42); alb=mix(alb,mix(vec3(.03),vec3(.62,.40,.07),st)*(.5+.6*g1),on*(1.-wear*.7)); } } }
  else if(K==2){ alb=vec3(.16,.175,.20)*(.6+.6*g1); F0=vec3(.52,.55,.60); rough=.24+.30*g2+.12*(g3-.5); metal=.85; }
  else if(K==3){ em+=acc*(1.1+1.7*mark)*(.75+.25*sin(T*9.+d*8.)); }
  else if(K==4){ em+=vec3(1.,.56,.13)*(1.8+1.8*mark); }
  else { // The plug: dark glass-steel, the mark burning in it.
    alb=vec3(.030,.040,.060)*(.7+.6*g1); F0=vec3(.30,.34,.42); rough=.20+.22*g2; metal=.6; float px=fwidth(q.x)*.8+.0005; float h=hexd(q.yx);
    float f=five(q); float line=smoothstep(px,-px,f); float l2=smoothstep(.007+px,.007-px,abs(h-.300)); float l3=smoothstep(.0035+px,.0035-px,abs(h-.340)); float an=atan(q.y,q.x); float dash=step(.5,fract(an*7.6394));
    float ln=clamp(mark,0.,1.); float draw=step(fract(an/6.2832+.25),ln*1.02); em+=acc*(l2*draw*2.6+l3*dash*.9*ln+exp(-abs(h-.300)*42.)*.35*ln)*max(1.,mark); 
    vec3 w5=mix(acc,vec3(1.),.72); em+=w5*line*(1.6+1.3*mark)*smoothstep(.45,1.,mark)+acc*exp(-max(f,0.)*26.)*.45*smoothstep(.4,1.,mark); alb*=1.-.6*line;
    float ed=abs(fract((an)/1.0471976+.5)-.5)*d*1.047; em+=mix(acc,vec3(1.),.5)*iris*exp(-ed*60.)*5.; }
  float nv=max(dot(n,V),.02); vec3 fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.); vec3 dif=alb*(1.-metal*.7); vec3 c=dif*(env(n,1.)*.9+.05)+env(reflect(-V,n),rough)*fr;
  // Deep places are dark.
  float ao=K==0?.55:mix(.55,1.,smoothstep(-.06,.02,L.z)); c*=ao;
  float nl=dot(n,key); if(nl>0.){ float s=shade(W,n); vec3 h=normalize(key+V); float a=rough*rough,a2=a*a; float nh=max(dot(n,h),0.); float dd=nh*nh*(a2-1.)+1.; float sp=a2/(3.14*dd*dd)*.25/max(.1,mix(nl*nv,1.,.35)); c+=vec3(2.5,2.6,2.8)*s*nl*(dif*.9+fr*min(sp,7.)); }
  for(int i=0;i<3;i++){ if(lamp[i].w<=0.) continue; vec3 v=lamp[i].xyz-W; float d2=dot(v,v); vec3 l=v/sqrt(d2+1e-5); vec3 h=normalize(l+V); float k=max(0.,dot(n,l)*.88+.12); float sp=pow(max(dot(n,h),0.),mix(140.,8.,rough))*mix(3.,.4,rough); c+=lampC[i]*(dif*k+fr*sp*step(0.,dot(n,l)))/(d2+lamp[i].w); }
  o=vec4(min(c+em,vec3(40.)),1.); }`;

export const RIBBON_VS = `in vec3 pos; in vec4 st; in vec3 col; uniform mat4 VP; out vec4 S; out vec3 C; void main(){ S=st; C=col; gl_Position=VP*vec4(pos,1.); }`;
/** st: along, across, kind, seed. Kinds: 0 a streak, 1 light running in a line. */
export const RIBBON_FS = `in vec4 S; in vec3 C; out vec4 o; uniform sampler2D tN; uniform float T; void main(){ float v=S.y,e=max(0.,1.-v*v); float g=S.z<.5?exp(-v*v*5.)*.5+exp(-v*v*40.)*1.2:exp(-v*v*60.)*2.+exp(-v*v*6.)*(.2+.9*texture(tN,vec2(S.x*.7-T*1.7,S.w)).x); o=vec4(C*g*e,0.); }`;
export const DOT_VS = `in vec4 a,b; uniform mat4 VP; uniform float H; out vec4 C; void main(){ C=b; gl_Position=VP*vec4(a.xyz,1.); float w=gl_Position.w; float s=a.w*2.*H/max(w,.01); gl_PointSize=clamp(s,1.5,900.); C.rgb*=min(1.,s*s/2.25)*smoothstep(.05,.5,w); }`;
export const DOT_FS = `in vec4 C; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float e=1.-r; o=vec4(C.rgb*mix(e*e*.6,exp(-r*22.)*2.2+exp(-r*5.)*.34*e,C.a),0.); }`;

/** Smaller and softer, step by step; the last number is how much of the picture is door (for the doors' shadow on the screen behind). */
export const SOFT_FS = `in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float first; vec4 s(vec2 d){ vec4 c=min(texture(t,uv+d*px),vec4(40.)); if(first>.5){ float m=max(c.r,max(c.g,c.b)); c.rgb*=max(0.,m-.9)/max(m,1e-4); c.rgb/=1.+.12*m; } return c; }
void main(){ vec4 c=s(vec2(0.))*.25; c+=(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125; c+=(s(vec2(1.,0.))+s(vec2(-1.,0.))+s(vec2(0.,1.))+s(vec2(0.,-1.)))*.0625; o=c; }`;
export const WIDE_FS = `in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec4 c=texture(t,uv)*.25; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; c+=texture(t,uv+d*px)*.125; c+=texture(t,uv+(i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.))*px)*.0625; } o=c*k; }`;
/** The finished picture, see-through where there is no door: light added over the page, a soft shadow beside the doors. */
export const FINAL_FS = `in vec2 uv; out vec4 o; uniform sampler2D t,b; uniform vec2 res; uniform vec3 flashCol; uniform float flash,dark; float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 film(vec3 x){ x*=.82; const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
void main(){ vec4 x=texture(t,uv),w=texture(b,uv); vec2 c=uv-.5; float r2=dot(c,c); float a=clamp(x.a,0.,1.); vec3 l=x.rgb*(1.-.55*smoothstep(.12,.62,r2)*a)+w.rgb*.16; vec2 e=c*vec2(res.x/res.y,1.); l+=flashCol*flash*(.06+1.3*exp(-length(e)*2.6));
  l=max(film(l)-(film(vec3(0.))),0.); l=pow(l,vec3(1./2.2)); float sh=clamp(w.a*dark,0.,.6)*(1.-a); l+=(h1(gl_FragCoord.xy)-.5)/200.*a; float al=clamp(a+sh,0.,1.); o=vec4(max(l,0.),max(al,max(l.r,max(l.g,l.b))*.35*(1.-a))); }`;
