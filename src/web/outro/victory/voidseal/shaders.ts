/**
 * Void Seal, the high-detail film: its sky and its finish (the graphics card's programs).
 *
 * SKY: stars drawn where the void's pull bends their light to; the void itself, a body of darkness in
 * real depth looked through step by step, its torn edge smouldering; after the release the nebula it had
 * hidden (painted once, NEBULA), the wave of light, the ring of gas and the newborn star.
 * Lengths round the void are in its first radius (R0) unless said. Looks only.
 */

const BLOCK = `uniform sampler3D tV;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float fb(vec3 p){ return texture(tV,p).r*.52+texture(tV,p*2.13+.31).g*.28+texture(tV,p*4.7+.17).b*.14+texture(tV,p*9.7).a*.06; }
`;

/** How far round the void the painted nebula reaches. */
export const NEB_EXT = 6.2;

/** The hidden nebula: clouds with depth, lit from within by the star to come; a = how much sky shows through. */
export const NEBULA_FS = `in vec2 uv; out vec4 o; uniform vec3 own,own2; uniform int N;
${BLOCK}
float fd(vec3 p){ return texture(tV,p).r*.46+texture(tV,p*2.13+.31).g*.25+texture(tV,p*4.7+.17).b*.14+texture(tV,p*9.7).a*.09+texture(tV,p*21.3+.6).r*.06; }
float dens(vec3 p){ vec3 w=vec3(texture(tV,p*.050).r,texture(tV,p*.050+.37).g,texture(tV,p*.050+.71).b)-.5; vec3 q=p*.12+w*.28; float n=fd(q); float rid=1.-abs(texture(tV,q*1.7+.4).r*2.-1.); float ri2=1.-abs(texture(tV,q*5.3+.1).g*2.-1.); rid=rid*.6+ri2*ri2*.4;
  float r=length(p.xy*vec2(.82,1.08)); float hole=smoothstep(.25,1.5,length(p)); float body=smoothstep(6.2,1.6,r+2.4*(w.x+w.y));
  float d=smoothstep(.46,.72,n*.74+.30*rid*rid+.10*body-.03); return d*body*mix(.35,1.,hole)*1.5; }
void main(){
  vec2 q=(uv*2.-1.)*${NEB_EXT.toFixed(1)}; vec3 col=vec3(0.); float tr=1.; const float D=3.4; float st=2.*D/float(N); float j=h21(gl_FragCoord.xy);
  vec3 rose=vec3(.72,.055,.22),dusk=vec3(.085,.030,.26),teal=vec3(.03,.30,.36);
  for(int i=0;i<N;i++){ vec3 p=vec3(q,-D+(float(i)+j)*st); float d=dens(p); if(d<.004) continue;
    float l=length(p); vec3 L=-p/max(l,.001); float sh=dens(p+L*.22)*.9+dens(p+L*.6)*1.1+dens(p+L*1.3)*1.2; float lit=exp(-sh*1.25)*(1./(.35+l*l*.55));
    vec3 w0=texture(tV,p*.09).rgb-.5; float hue=texture(tV,p*.045+.2+w0*.1).g; float hue2=texture(tV,p*.06+.6).r;
    vec3 c=mix(rose,own2*vec3(1.,.62,.45),smoothstep(.42,.70,hue)); c=mix(c,own,smoothstep(.55,.22,hue2)*.85); c=mix(c,teal,smoothstep(.55,.75,hue2)*.5);
    vec3 e=c*lit*2.6+dusk*(.16+.5*lit)+mix(c,vec3(1.),.45)*pow(lit,2.2)*1.0;
    float dust=smoothstep(.52,.70,texture(tV,p*.16+w0*.3+.5).b+.45*(texture(tV,p*.52).r-.5)+.25*(texture(tV,p*1.3).g-.5));
    e*=1.-.9*dust; float a=1.-exp(-d*st*(1.5+5.*dust)); col+=tr*a*e; tr*=1.-a; if(tr<.02) break; }
  vec2 ed=smoothstep(vec2(1.),vec2(.72),abs(uv*2.-1.)); float f=ed.x*ed.y; o=vec4(col*f,mix(1.,tr,f)); }`;

export const SKY_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam,B; uniform vec4 lens; uniform vec3 VC; uniform float px,T;
uniform float R,R0,rot,heat,bend,wave,after,reveal,born,ringR,ringK,pupil,hold,point; uniform vec3 own,own2,glowC; uniform int steps; uniform sampler2D tNeb;
${BLOCK}
float swept(float e){ float k=clamp(e/12.8,0.,1.); return after-(1.-pow(1.-k,.625))*1.7; } // how long since the wave passed there
vec3 stars(vec3 d,float e){ vec3 s=vec3(0.);
  for(int k=0;k<3;k++){ float g=k==0?95.:k==1?210.:420.; vec3 a=abs(d); vec2 q=a.x>a.y&&a.x>a.z?d.yz/d.x:a.y>a.z?d.xz/d.y:d.xy/d.z; q=q*g+float(k)*37.+(a.x>a.y&&a.x>a.z?0.:91.); vec2 i=floor(q); float r=h21(i+3.1);
    if(r>(k==2?.965:.945)){ vec2 c=vec2(h21(i+7.),h21(i+17.))*.6+.2; float w=max(px*g*.85,.045); float l=length(fract(q)-c); float m=pow(h21(i+29.),9.)*(k==0?16.:6.)+(k==2?.05:.10); float tw=.82+.18*sin(T*(1.+3.*r)+r*90.);
      float gone=step(h21(i+53.),.72)*smoothstep(12.5,5.,e); float back=after<0.?0.:smoothstep(0.,.10,swept(e)); float pop=after<0.?0.:back*exp(-max(0.,swept(e))*4.5)*gone;
      m=m*mix(1.,back,gone)+pop*1.6;
      s+=mix(vec3(.66,.80,1.),vec3(1.,.80,.58),step(.70,h21(i+41.)))*m*tw*(exp(-l*l/(w*w))+(m>2.5?.05*exp(-l*l/(w*w*22.)):0.)); } }
  return s; }
// The darkness at a place in the void (its own radius = 1), and how near its torn skin that is.
vec2 dark(vec3 p){ float r=length(p); float an=rot+1.5*exp(-r*1.1)-.55*r; float c=cos(an),s=sin(an); vec3 q=vec3(c*p.x+s*p.y,-s*p.x+c*p.y,p.z);
  vec3 w=texture(tV,q*.17+vec3(0.,0.,T*.004)).rgb-.5; float n=fb(q*.27+w*.30+vec3(T*.003,0.,T*.006))-.5; float e=r/(1.+1.15*n+.30*w.x);
  float body=smoothstep(1.03,.80,e);
  float a=atan(p.y,p.x)-rot; float lr=log(max(r,.05)); vec3 sp=vec3(cos(a+2.6*lr)*.34,sin(a+2.6*lr)*.34,lr*.22+p.z*.30-T*.010); float f=texture(tV,sp).r*.62+texture(tV,sp*2.7+.2).g*.38;
  float arm=smoothstep(.55,.74,f)*smoothstep(1.95,1.0,r)*exp(-p.z*p.z*5.)*step(.7,r);
  return vec2(max(body,arm*.62),e); }
void main(){
  vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); float tca=dot(VC,d); vec3 pc=d*tca-VC; float b=length(pc); float ahead=step(0.,tca);
  vec3 dd=d; float stretch=1.;
  if(bend>0.&&ahead>.5){ float k=bend*bend/max(b*b,1e-3); k/=1.+pow(b/(bend*4.5),4.); dd=normalize(d-pc/tca*k); stretch=clamp(1.-k,-1.,1.); }
  vec3 q=vec3(dot(dd,B[0]),dot(dd,B[1]),dot(dd,B[2])); float D0=length(VC); vec2 n=q.xy/max(q.z,.04)*D0/R0; if(q.z<.04) n=vec2(40.);
  float e=length(n*vec2(1.,1.25));
  vec3 c=stars(dd,e);
  // The far band of unresolved starlight, cut by dust: the void is a hole in it.
  float bandAt=dot(q,normalize(vec3(.40,.88,-.12))); float f1=fb(q*.55+4.),f2=fb(q*1.3+11.); float band=exp(-pow(bandAt+.12*(f1-.5),2.)*16.);
  vec3 haze=band*(vec3(.020,.030,.062)*(.25+2.2*f1)+vec3(.060,.034,.030)*pow(f2,2.)*1.5)*(1.-.88*smoothstep(.50,.66,fb(q*.9+vec3(0.,7.,2.))+.10*(f2-.5)))+vec3(.0022,.0030,.0062)*(.4+1.4*f1);
  c+=haze*mix(smoothstep(.2,4.6,e),1.,reveal*.6);
  c*=1.-.55*hold;
  if(after>=0.&&ahead>.5){
    float sw=swept(e); float in1=smoothstep(0.,.35,sw)*reveal; vec4 nb=texture(tNeb,n/${NEB_EXT.toFixed(1)}*.5+.5);
    if(max(abs(n.x),abs(n.y))<${NEB_EXT.toFixed(1)}) c=c*mix(1.,nb.a,in1)+nb.rgb*in1*(1.+1.6*exp(-max(0.,sw)*2.4));
    // The wave of light: a bright torn front, streaks of light drawn out behind it.
    float dl=(e-wave); float k=clamp(1.-after/1.7,0.,1.); if(k>0.){ float an=atan(n.y*1.25,n.x); vec3 ap=vec3(cos(an),sin(an),0.); float tn=texture(tV,ap*.55+vec3(0.,0.,after*.25)).r; float tn2=texture(tV,ap*2.3+vec3(0.,0.,wave*.05)).g; float sharp=texture(tV,ap*6.1+vec3(0.,0.,wave*.02)).b;
      float at=dl+.55*(tn-.5)*(.4+wave*.18); float w=.05+.030*wave; float front=exp(-pow(at/w,2.)); float tail=at<0.?exp(at/(.30+.34*wave))*pow(sharp*.6+tn2*.4,3.)*2.6:0.;
      c+=k*(mix(own,vec3(1.),.55)*front*(.6+2.6*tn2)*2.2+mix(own,own2,smoothstep(.35,.65,tn))*tail*1.7); }
  }
  // The void, in depth.
  vec3 ro=-VC*B/max(R,.001), rd=d*B; // into its own frame
  if(R>.02&&ahead>.5){ float bb=dot(ro,rd),cc=dot(ro,ro)-3.9; float h=bb*bb-cc; if(h>0.){ h=sqrt(h); float t0=-bb-h,st=2.*h/float(steps); float t=t0+st*h21(gl_FragCoord.xy+fract(T)*61.); float tr=1.; vec3 em=vec3(0.); float limb=length(ro-rd*bb); float rim=mix(smoothstep(.60,1.0,limb),1.,.35*heat*heat);
    vec3 cr=vec3(.95,.018,.085),ember=vec3(1.75,.20,.11),hot=vec3(2.6,1.75,1.05);
    for(int i=0;i<steps;i++){ vec3 p=ro+rd*t; vec2 m=dark(p); float r=length(p);
      if(m.y<1.75){ float lit=smoothstep(.36,.66,texture(tV,p*.21+vec3(.3,.1,T*.004)).g); float fl=texture(tV,p*.9+vec3(0.,T*.05,-T*.03)).b; float fine=texture(tV,p*2.3+vec3(T*.02,0.,T*.05)).r;
        float skin=exp(-pow((m.y-.99)/(.055+.05*heat),2.)); float veil=exp(-pow((m.y-1.13)/.20,2.));
        float g=skin*pow(fl*.6+fine*.55,3.)*(.12+lit*1.9+1.2*heat); vec3 cc2=mix(mix(cr,ember,smoothstep(.46,.80,fine*.6+fl*.4)),hot,heat*heat);
        em+=tr*st*(cc2*g*(9.+22.*heat)*rim*rim+cr*g*.22*(1.-rim)+mix(cr*.32,ember*.5,heat)*veil*(.05+.42*lit*fl)*(.12+.88*rim)+vec3(.09,.012,.17)*exp(-pow((m.y-.80)/.12,2.))*fine*.40); }
      tr*=exp(-m.x*st*(m.y<.9?16.:9.)); t+=st; if(tr<.01) break; }
    c=c*tr+em; } }
  float a0=b/R0;
  // The point it falls to; the held breath: a thin ring of bent starlight round a black eye.
  c+=ahead*point*(mix(vec3(1.),vec3(1.,.5,.25),.4)*22.*exp(-a0*a0/.0022)+vec3(1.,.35,.2)*.8*exp(-a0/.11));
  if(hold>0.&&ahead>.5){ float an=atan(dot(pc,B[1]),dot(pc,B[0])); float nz=texture(tV,vec3(cos(an+T*.7),sin(an+T*.7),T*.1)*.8).r; float rr=a0/pupil; float disc=smoothstep(.94,.86,rr); c*=1.-disc*hold;
    c+=hold*(mix(vec3(1.,.93,.84),own,.25)*exp(-pow((rr-1.)/.045,2.))*(1.2+9.*pow(nz,3.))+own*.28*exp(-pow((rr-1.12)/.30,2.))*(.5+nz)); }
  // The ring of gas where the void was, and its star.
  if(ringK>0.&&ahead>.5){ vec3 o2=-VC*B/R0; float bb=dot(o2,rd),lim=ringR*1.55; float h=bb*bb-dot(o2,o2)+lim*lim; if(h>0.){ h=sqrt(h); int M=steps*3/4; float st=2.*h/float(M); float t=-bb-h+st*h21(gl_FragCoord.xy+fract(T)*37.); float ca=cos(-.34),sa=sin(-.34),cb=.52,sb=.854; float th=.17*ringR; vec3 g=vec3(0.);
      for(int i=0;i<M;i++){ vec3 p=o2+rd*t; p.xy=vec2(ca*p.x+sa*p.y,-sa*p.x+ca*p.y); p.yz=vec2(sb*p.y+cb*p.z,-cb*p.y+sb*p.z); // z: off the ring's plane
        float rho=length(p.xy); float dr=rho-ringR; float ph=atan(p.y,p.x)+after*.07*pow(ringR/max(rho,.05),1.5); vec3 np=vec3(cos(ph)*.62,sin(ph)*.62,rho*.55-after*.012); float n1=fb(np+vec3(0.,0.,p.z*.6)); float n2=texture(tV,vec3(cos(ph)*1.1,sin(ph)*1.1,rho*2.6+p.z*1.4)).g;
        float off=(n1-.5)*.8*th*2.; float dd2=(dr+off)*(dr+off)+p.z*p.z*2.2; float tube=exp(-dd2/(th*th)); float n3=texture(tV,vec3(cos(ph)*2.7,sin(ph)*2.7,rho*4.5+off*2.)).b; float fila=pow(smoothstep(.30,.80,n1*.45+n2*.35+n3*.28),2.4)+.06;
        float inner=exp(-pow(p.z/.07,2.))*smoothstep(ringR,ringR*.25,rho)*smoothstep(.05,.5,rho)*pow(n2,3.); float outer=exp(-pow(p.z/.10,2.))*smoothstep(ringR*1.5,ringR,rho)*step(ringR,rho)*pow(n2,2.5);
        vec3 col=mix(own,own2*vec3(1.,.70,.45),smoothstep(.44,.62,n1+.25*dr/th)); col=mix(col,vec3(1.),smoothstep(.75,1.,tube)*fila*.5);
        g+=st*(col*tube*(.10+5.2*fila)+own*inner*.9+mix(own2,own,.4)*outer*1.1)/ringR; t+=st; }
      c=c*(1.-.35*ringK*smoothstep(1.4,.9,a0/ringR))+g*ringK*1.5; } }
  if(born>0.&&ahead>.5){ float an=atan(dot(pc,B[1]),dot(pc,B[0])); float ry=texture(tV,vec3(cos(an)*.9,sin(an)*.9,T*.012)).r*.6+texture(tV,vec3(cos(an)*2.6,sin(an)*2.6,T*.02)).g*.5;
    float br=1.+.05*sin(T*1.7); c+=born*br*(vec3(1.,.97,.92)*70.*exp(-pow(a0/.036,2.))+mix(own,vec3(1.),.6)*2.6*exp(-a0/.055)+own*.55*exp(-a0/.24)*(.55+.9*pow(ry,2.))+mix(own,glowC,.5)*.9*pow(ry,5.)*exp(-a0/.42)); }
  o=vec4(max(c,0.),1.); }`;

/** The finished picture: spill, rays of light past the ship, the wave bending the picture, film tone, grain. */
export const FINAL_FS = `
in vec2 uv; out vec4 o; uniform sampler2D t,b1,b2; uniform vec2 res,eyeUV; uniform vec3 rayCol,flashCol; uniform float T,rays,flash,shake,open,ripple,rippleK,vig,desat;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 film(vec3 x){ x*=.82; const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
void main(){
  vec2 as=vec2(res.x/res.y,1.); vec2 p=uv; vec2 q=(uv-eyeUV)*as; float ql=length(q*vec2(1.,1.25));
  if(rippleK>0.){ float x=(ql-ripple)/(.05+.12*ripple); p-=q/as/max(ql,.01)*x*exp(-x*x)*.045*rippleK; }
  vec2 c=uv-.5; float r2=dot(c,c); vec2 ab=c*r2*(.0045+.022*shake)+(rippleK>0.?(uv-p)*.18:vec2(0.));
  vec3 x=vec3(texture(t,p-ab).r,texture(t,p).g,texture(t,p+ab).b);
  x+=texture(b1,p).rgb*.17;
  vec3 st=vec3(0.); for(int i=-10;i<=10;i++){ float f=float(i); st+=texture(b2,p+vec2(f*.019,0.)).rgb*exp(-abs(f)*.24); } x+=st*mix(vec3(.45,.72,1.),rayCol,.5)*.009;
  if(rays>0.){ vec2 d=(eyeUV-uv)/22.; float j=h1(gl_FragCoord.xy+T); vec3 g=vec3(0.); vec2 w=uv+d*j; for(int i=0;i<18;i++){ g+=min(texture(b2,w).rgb,vec3(9.))*exp(-float(i)*.02); w+=d; } x+=g*rayCol*rays*.018*exp(-length(q)*1.3); }
  x*=1.-vig*smoothstep(.12,.62,r2);
  x+=flashCol*flash*(.045+1.6*exp(-ql*3.0)+1.4*flash*flash);
  x=mix(x,vec3(dot(x,vec3(.3,.55,.15))),desat);
  x=film(x*open); x=pow(x,vec3(1./2.2)); x+=(h1(gl_FragCoord.xy+fract(T*7.13)*311.)-.5)*.024*(1.-x*.7);
  o=vec4(x,1.); }`;
