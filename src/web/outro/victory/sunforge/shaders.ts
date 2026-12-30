/**
 * Sunforge, the high-detail film: its programs. The sky: stars, thin nebula, the star with its boiling surface
 * and corona, and in the last act the lattice of the Company's light in the plane of the worlds. The panels of
 * the shell, flown to their places here. The worlds. Lengths in the sky are in star radii. Looks only.
 */

import { BLOCK, STARS } from "../../hd/shaders.js";

export const FORGE_SKY_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 E,own,own2; uniform float px,T,corona,adapt,starK,shellK,reach,HEX,edgeR,vis;
${BLOCK}
${STARS}
void main(){
  vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); vec3 c=stars(d)*.9;
  float n1=fb(d*.8+2.),n2=fb(d*1.9+vec3(5.,1.,3.)+(n1-.5)*.6); c+=(mix(vec3(.030,.012,.045),vec3(.010,.030,.060),n1)*pow(max(0.,n2*1.5-.35),2.)*1.6+own*.05*pow(max(0.,n2-.35),2.)); c*=adapt;
  float b=-dot(E,d); float h2=max(0.,dot(E,E)-b*b); float h=sqrt(h2); float a=h-1.; float fp=px*max(b,1.);
  // The lattice in the plane of the worlds.
  if(reach>0.&&d.y<-1e-4){ float tp=-E.y/d.y; vec2 p=(E+d*tp).xz; float r=length(p); float fw=tp*px; float fg=fw/max(-d.y,.06);
    if(r<reach+HEX*2.){ vec2 R=vec2(3.,1.7320508)*HEX,H=R*.5; vec2 aa=mod(p+H,R)-H,bb=mod(p,R)-H; vec2 gv=dot(aa,aa)<dot(bb,bb)?aa:bb; vec2 id=p-gv; vec3 m=abs(vec3(gv.y,dot(gv,vec2(.8660254,.5)),dot(gv,vec2(.8660254,-.5)))); float e=.8660254*HEX-max(m.x,max(m.y,m.z));
      float dc=length(id); float since=reach-dc; float on=smoothstep(0.,HEX*.8,since)*(1.-smoothstep(edgeR*.62,edgeR,dc))*smoothstep(HEX*.7,HEX*1.3,dc); float w=max(.020,fg*.8); float core=exp(-pow(e/w,2.))*min(1.,.03/w+.35); float fresh=exp(-max(0.,since)/2.6);
      float hid=h21(floor(id*3.+.5)); float run=texture(tV,vec3(p*.06,T*.16)).r; run=.25+2.4*pow(smoothstep(.45,.85,run),1.6); float grain=pow(texture(tV,vec3(p*.9,T*.5)).g,5.)*7.;
      vec3 gc=mix(own,own2,step(.86,hid)); float inner=exp(-pow((e-.32*HEX)/(w*1.4),2.))*step(.55,hid)*.25;
      c+=vis*on*(gc*(core*(.35+run*.75+grain)+exp(-e/.16)*.07*(.5+run)+inner*run+.006+.02*step(.86,hid)*(1.+sin(T*2.+hid*30.)))+mix(gc,vec3(1.),.45)*fresh*(core*2.4+exp(-e/.3)*.35+.05)); } }
  if(b>0.&&starK>0.){ vec3 q=normalize(E+d*b);
    if(a>-fp){ float rays=fb(q*1.7+vec3(0.,T*.008,0.)), fine=texture(tV,q*5.2+vec3(T*.012,0.,a*.10)).g, hair=texture(tV,q*13.+vec3(0.,0.,T*.01+a*.05)).b; float st=pow(clamp(rays*1.55-.22,0.,1.),2.)*(.55+.9*fine)*(.7+.6*hair); float aa=max(a,0.);
      vec3 co=vec3(1.,.36,.085)*(exp(-aa*8.)*1.5+exp(-aa*1.9)*.62*st*2.2+exp(-aa*.75)*.16*st*1.6+.05*exp(-aa*.7))+vec3(1.,.22,.06)*exp(-aa*34.)*2.6;
      // Prominences: arches of gas standing on the edge.
      float w1=texture(tV,q*3.1+vec3(T*.010,0.,0.)).r; float foot=smoothstep(.60,.74,w1); float pr=texture(tV,q*11.+vec3(0.,aa*3.6-T*.05,T*.02)).g; float arch=foot*exp(-pow((aa-.13*w1)/.055,2.))*smoothstep(.36,.66,pr)*2.2+foot*exp(-aa*17.)*smoothstep(.45,.7,pr)*1.5; co+=vec3(1.,.27,.07)*arch*1.7;
      c+=co*corona*starK*smoothstep(-fp,fp,a); }
    if(a<fp){ float t=b-sqrt(max(0.,1.-h2)); vec3 n=normalize(E+d*t); float mu=clamp(dot(n,-d),0.,1.); float cs=cos(T*.03),sn=sin(T*.03); vec3 g=vec3(cs*n.x+sn*n.z,n.y,cs*n.z-sn*n.x); float spy=g.y; g=mat3(.707,.5,-.5,-.612,.780,-.084,.354,.366,.861)*g; // (turned, or the noise shows its grid towards us)
      float det=clamp(1.-fp*9.,0.,1.);
      vec3 w=texture(tV,g*1.6+vec3(0.,T*.010,0.)).rgb-.5; float big=fb(g*1.5+w*.30+vec3(T*.006)); vec3 w2=texture(tV,g*6.+w*.4-vec3(T*.022,0.,0.)).rgb-.5; float cell=1.-abs(texture(tV,g*8.5+w2*.18+vec3(0.,0.,T*.028)).r*2.-1.), cell2=1.-abs(texture(tV,g*23.+w2*.35-vec3(0.,T*.05,0.)).g*2.-1.);
      float lane=mix(.55,pow(cell,1.6)*.62+pow(cell2,1.8)*.46*det+.12,.9); float spot=smoothstep(.60,.70,fb(g*1.15+9.))*smoothstep(.75,.35,abs(spy)); float pen=smoothstep(.54,.62,fb(g*1.15+9.))*smoothstep(.75,.35,abs(spy));
      float br=.42+1.25*lane*(.55+big*.95); br*=1.-.72*spot-.20*pen*(1.-spot); br+=.7*pow(max(0.,cell-.62)*2.4,3.)*smoothstep(.52,.72,big);
      float limb=.30+.70*pow(mu,.62); float heat=clamp(br*limb*.86,0.,1.6); vec3 sc=mix(vec3(.80,.07,.006),vec3(1.,.27,.035),smoothstep(.10,.62,heat)); sc=mix(sc,vec3(1.,.52,.14),smoothstep(.55,1.10,heat)); sc=mix(sc,vec3(1.,.84,.55),smoothstep(1.05,1.6,heat));
      vec3 s=sc*(.08+.92*heat*heat+.20*heat)+vec3(1.,.20,.03)*pow(1.-mu,3.)*.9; c=mix(c,s*starK,smoothstep(fp,-fp,a)); } }
  // The light of the lit shell round it.
  if(shellK>0.&&b>0.){ float s=max(0.,h-1.2); vec3 q=normalize(E+d*b); float ry=fb(q*2.1+vec3(0.,T*.02,0.)); c+=shellK*step(1.19,h)*(mix(own,vec3(1.),.15)*exp(-s*5.5)*.55+own*exp(-s*1.1)*.30*pow(ry*1.3,2.)); }
  o=vec4(max(c,0.),1.); }`;

/** Where a panel is: it comes tumbling in from the swarm (a keystone from far out), and settles with a small knock. */
export const PANEL_VS = `in vec3 pos,nor; in vec2 st,zz; in vec3 col; in vec2 kk; uniform mat4 VP; uniform float T,R,RS,fly,keyFly,shut,thrum; out vec3 P,N,Q; out vec2 S; flat out vec4 K; flat out vec3 C;
vec3 turn(vec3 v,vec3 a,float g){ float c=cos(g),s=sin(g); return v*c+cross(a,v)*s+a*dot(a,v)*(1.-c); }
float h1(float x){ return fract(sin(x*127.1)*43758.5453); }
void main(){ float f=kk.x>.5?keyFly:fly; float u=clamp((T-zz.x+f)/f,0.,1.); S=st; K=vec4(zz,kk); C=col; Q=pos;
  if(u<=0.){ gl_Position=vec4(2.,2.,2.,1.); P=N=vec3(0.); return; }
  float e=1.-pow(1.-u,3.); float s=zz.y*97.; vec3 jit=vec3(h1(s)-.5,h1(s+1.)-.5,h1(s+2.)-.5); vec3 from=kk.x>.5?col*4.2+vec3(0.,1.4,0.):normalize(col+jit*vec3(1.2,.8,1.2))*2.3; vec3 ct=mix(from,col*RS,e)+sin(e*3.14159)*.35*vec3(cos(s),.3,sin(s));
  float since=T-zz.x; if(since>0.) ct*=1.+.022*exp(-since*8.)*cos(since*26.); ct*=1.+.007*thrum;
  vec3 ax=normalize(jit+vec3(.01,.4,.02)); float g=(1.-e)*(kk.x>.5?3.:5.5); float sc=RS*(.4+.6*e)*mix(.966,1.002,shut); P=R*(ct+turn(pos,ax,g)*sc); N=turn(nor,ax,g); gl_Position=VP*vec4(P,1.); }`;
export const PANEL_FS = `in vec3 P,N,Q; in vec2 S; flat in vec4 K; flat in vec3 C; out vec4 o; uniform vec3 eye,own,own2,fillD,starC; uniform float T,R,open,thrum,lit,flare; uniform sampler2D tN;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 n=normalize(N),v=normalize(eye-P); if(dot(n,v)<0.) n=-n; float since=T-K.x; float key=K.z; float seed=K.y; float pw=length(fwidth(Q))+1e-5; vec3 c; float e=clamp(S.x,0.,1.); // (never past an edge, or the glow there runs away)
  int part=int(S.y+.5);
  vec3 up=abs(C.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.); vec3 t1=normalize(cross(up,C)),t2=cross(C,t1); vec2 q=vec2(dot(Q,t1),dot(Q,t2))/.16; float ps=pw/.16;
  vec4 g=texture(tN,q*.33+seed*7.),g2=texture(tN,q*1.7+seed*3.); vec3 toS=-normalize(P); float nv=max(dot(n,v),.03);
  if(part==2){ float nl=max(dot(n,toS),0.); float ribs=smoothstep(.10,.22,abs(fract(e*5.)-.5)); vec3 alb=vec3(.42,.38,.34)*(.55+.6*g.x)*(.6+.4*ribs); c=starC*nl*alb*2.6*open+starC*.05*open; c+=own*lit*(.10+.5*exp(-e*9.)); }
  else if(part==1){ c=starC*(.35+1.5*e)*open*(.6+.5*g.x)+vec3(.012); c+=own*lit*(1.-e*.5)*2.2; }
  else {
    // The outer face: a rim, a groove, a raised plate, radiator fins in three of its sectors.
    float an=atan(q.y,q.x)+seed*6.28; float sec=floor(an/2.0944+3.); float loc=mod(an,2.0944)-1.0472; vec2 fd=vec2(cos(an-loc),sin(an-loc)); fd=vec2(dot(q,vec2(cos(an),sin(an)))*cos(loc),length(q)*sin(loc)); bool fin=h1(vec2(sec,seed*31.))>.42&&e>.30&&e<.74;
    float aa=ps*1.2; float groove=smoothstep(.030+aa,.030,abs(e-.24))+.8*smoothstep(.014+aa,.014,abs(e-.80)); groove*=clamp(.05/aa,0.,1.); float seam=smoothstep(.012+ps,.012,abs(fd.y))*step(.24,e)*step(e,.80)*clamp(.03/ps,0.,1.);
    float finL=fin?smoothstep(.10,.32,abs(fract(fd.x*11.)-.5))*clamp(.10/ps,0.,1.)+(1.-clamp(.10/ps,0.,1.))*.6:1.;
    vec3 alb=mix(vec3(.105,.112,.130),vec3(.165,.165,.170),step(.80,e))*(.62+.75*g.x)*(.82+.36*g2.y); if(fin) alb=vec3(.055,.060,.075)*finL*1.5; if(e<.24) alb*=.72; alb*=1.-.75*groove-.55*seam; alb*=.80+.40*seed; float ro=.30+.35*g2.x;
    vec3 F0=vec3(.05)+alb*.75; float nl=max(dot(n,fillD),0.); vec3 hv=normalize(fillD+v); float sp=pow(max(dot(n,hv),0.),mix(70.,14.,ro)); c=vec3(.40,.55,.85)*.95*nl*(alb+F0*sp*2.6)+vec3(.05,.06,.09)*alb;
    float fr=pow(1.-nv,3.); c+=starC*open*fr*(.10+alb*1.4)*.8+vec3(.03,.05,.09)*fr*F0*3.;
    c+=mix(own,vec3(1.),.2)*flare*pow(max(0.,abs(C.y)),2.)*(alb*3.+F0*pow(max(0.,dot(reflect(-v,n),vec3(0.,sign(C.y),0.))),8.)*4.);
    // Lamps on its corners, then a keystone's heart.
    float hub=smoothstep(.90,.96,e); c+=mix(own,own2,step(.7,seed))*hub*(.25+.9*step(.5,fract(T*.8+seed*5.)));
    if(key>.5){ float hk=smoothstep(-.7,0.,since); float ring=exp(-pow((e-.52)/.05,2.))+exp(-pow((e-.24)/.035,2.)); c+=own2*hk*(ring*2.2+hub*4.+.12+.5*pow(g.x*1.2,4.))*(.8+.2*sin(T*5.)+.8*thrum); }
    // Fresh from the weld: white-hot along its edge. The shell stirs in the dark.
    float hot=since>0.?exp(-since*1.9):0.; c+=(vec3(1.,.42,.12)*exp(-e*7.)*1.8+vec3(1.,.8,.55)*exp(-e*22.)*3.)*hot;
    c+=own*thrum*(exp(-e*20.)*1.1+groove*.35)*(.35+1.1*texture(tN,vec2(an*.4,seed*5.+T*.3)).x);
    // Ignition: the seams fill with the Company's light, then the groove and the veins of the plate.
    float ig=T-K.w; if(ig>0.){ float k=1.-exp(-ig*5.); float fl=exp(-ig*3.2); float run=texture(tN,vec2(an*.35+seed,T*.22+length(q)*.2)).x; float vein=pow(texture(tN,q*.42+vec2(T*.05,seed*4.)).x*1.32,7.);
      c+=k*(own*(exp(-pow(e/(.042+ps*.5),2.))*1.9+exp(-e*9.)*.34)+mix(own,own2,step(.62,seed))*groove*(.5+1.6*run)*1.2+own*vein*.65+own*hub*2.2)*(1.+.25*sin(T*3.-C.y*7.))+mix(own,vec3(1.),.6)*fl*(exp(-e*5.)*2.6+.2); }
  }
  o=vec4(clamp(c,0.,40.),1.); }`;

/** A world: rock, ice or gas by its number, lit by the forge in the middle; its night side lights up once the relay reaches it. */
export const WORLD_VS = `in vec3 pos,nor; uniform mat4 VP; uniform vec3 at; uniform float size; out vec3 P,N; void main(){ P=at+pos*size; N=nor; gl_Position=VP*vec4(P,1.); }`;
export const WORLD_FS = `in vec3 P,N; out vec4 o; uniform vec3 eye,at,own,own2,litC,tone; uniform float T,seed,claimed,gas,px;
${BLOCK}
void main(){ vec3 n=normalize(N),v=normalize(eye-P),l=-normalize(at); float cs=cos(T*.12+seed*9.),sn=sin(T*.12+seed*9.); vec3 g=vec3(cs*n.x+sn*n.z,n.y,cs*n.z-sn*n.x); float nl=dot(n,l); vec3 w=texture(tV,g*.9+seed*3.).rgb-.5;
  float h=fb(g*.85+seed*5.+w*.25); vec3 alb; if(gas>.5){ float y=g.y+w.x*.10; float bd=fb(vec3(.3,y*1.9+seed,.7)); alb=mix(tone*.55,mix(tone,vec3(.9,.85,.78),.5),smoothstep(.38,.66,bd+.12*w.y)); } else { float land=smoothstep(.49,.53,h); alb=mix(tone*vec3(.22,.30,.42),mix(tone*.8,vec3(.75,.74,.72),smoothstep(.58,.70,h)),land)*(.65+.8*texture(tV,g*5.).g); float cl=smoothstep(.54,.68,fb(g*1.3+w*.4+vec3(T*.004,0.,seed))); alb=mix(alb,vec3(.72),cl*.7); }
  float day=smoothstep(-.10,.35,nl)*max(.12,nl); vec3 c=alb*litC*day*1.5; float fr=pow(1.-max(dot(n,v),0.),2.6); c+=mix(litC,tone,.4)*fr*smoothstep(-.35,.5,nl)*.9+(vec3(.16,.19,.26)+own*.10)*alb*(.55+.45*fr);
  float town=pow(texture(tV,g*7.).r*1.35,9.)+pow(texture(tV,g*17.).g*1.3,10.)*.7; c+=mix(own,own2,.35)*claimed*town*2.2*(1.-smoothstep(-.1,.25,nl))+own*claimed*fr*1.1; o=vec4(c,1.); }`;
