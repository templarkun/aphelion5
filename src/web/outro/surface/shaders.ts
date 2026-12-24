/**
 * Surface Terraform, the high-detail film: its programs. One air for all of them (AIR): the ochre storm, then a
 * cold clear haze with the sun in it. The storm's deck is a real layer of cloud with an eye the plumes open in it
 * (DECK_FS, drawn small). Rock in bands, sand, wet basalt; water that mirrors the sky and the spires; the spires.
 * Ship units, y up. Geological, not botanical (designer 2026-11-21). Looks only.
 */

import { BLOCK, STARS } from "../hd/shaders.js";

const AIR = `uniform vec3 sunD,sunC; uniform float storm,T;
vec3 airCol(vec3 d){ float mu=max(dot(d,sunD),0.); float up=clamp(d.y,0.,1.); vec3 dust=mix(vec3(.30,.135,.055),vec3(.17,.075,.034),up)*(.8+.9*pow(mu,3.)); vec3 cold=mix(vec3(.225,.315,.395),vec3(.050,.098,.175),pow(up,.42))+sunC*(.026*pow(mu,5.)+.050*pow(mu,28.)); return mix(cold,dust,storm); }
vec3 inAir(vec3 c,vec3 E,vec3 P){ vec3 v=P-E; float L=length(v); vec3 d=v/L; float hy=max(.5*(E.y+P.y),0.); float k=mix(.00062*exp(-hy*.006),.0092*exp(-hy*.011),storm); float f=1.-exp(-L*k); return mix(c,airCol(vec3(d.x,max(d.y,.0)*.35,d.z)),f); }
`;

/** The deck of the storm from below: a layer between H0 and H1, its eye open to \`eyeR\` round \`eyeP\`. */
export const DECK_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 E; uniform vec2 eyeP; uniform float eyeR,H0,H1,plume; uniform int steps;
${BLOCK}${AIR}
float thick(vec3 p,out float rim){ vec2 q=p.xz-eyeP; float r=length(q); float k=(p.y-H0)/(H1-H0); float tw=1.9*exp(-r/max(eyeR*1.3,30.))*smoothstep(0.,20.,eyeR)+T*.03*exp(-r/220.); float c=cos(tw),s=sin(tw); q=mat2(c,-s,s,c)*q; q+=vec2(T*5.5,T*1.6);
  float a=fb(vec3(q*.0031,k*.35)),b=fb(vec3(q*.0118+.4,k*.8+T*.012)),e=texture(tV,vec3(q*.047,k*2.+T*.03)).r; float edge=eyeR*(1.+.9*(a-.5)+.55*(b-.5)); rim=(r-edge*(1.+.32*k))/max(12.,eyeR*.16);
  float open=smoothstep(-.35,1.1,rim); float body=smoothstep(0.,.25,k)*smoothstep(1.,.6,k); return body*open*(.35+1.25*smoothstep(.34,.66,a*.6+b*.4+.12*(e-.5)))*(.75+.5*e); }
void main(){ vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); if(d.y<.012){ o=vec4(0.,0.,0.,1.); return; } float t0=(H0-E.y)/d.y,t1=(H1-E.y)/d.y; if(t0>2600.){ o=vec4(0.,0.,0.,1.); return; } t1=min(t1,t0+420.);
  float st=(t1-t0)/float(steps); float t=t0+st*h21(gl_FragCoord.xy*.7+fract(T)*13.); vec3 L=vec3(0.); float tr=1.; float mu=max(dot(d,sunD),0.);
  for(int i=0;i<steps;i++,t+=st){ vec3 p=E+d*t; float rim; float de=thick(p,rim); if(de<.01) continue; float r2; float sh=thick(p+sunD*14.,r2)+.7*thick(p+sunD*34.,r2); float lit=exp(-sh*1.5); float clear=smoothstep(30.,140.,eyeR);
    vec3 alb=vec3(.56,.30,.155); float k=(p.y-H0)/(H1-H0); vec3 c=alb*(sunC*lit*(.10+.55*pow(mu,5.)+1.1*pow(mu,40.))*clear+mix(vec3(.24,.17,.12),vec3(.22,.24,.28),clear*.6)*(.55+.9*k)); c+=vec3(.80,.92,1.1)*plume*exp(-pow(length(p.xz-eyeP)/(26.+eyeR*.4),2.))*(.8+k); c+=sunC*.10*exp(-pow(rim*1.3,2.))*clear*lit;
    vec2 z=floor(p.xz/170.); float zb=floor(T*1.3+h21(z)*7.); if(h21(z+zb*1.7)>.80){ float zp=fract(T*1.3+h21(z)*7.); vec2 za=(z+.2+.6*vec2(h21(z+zb),h21(z-zb)))*170.; c+=vec3(1.,.72,.50)*exp(-dot(p.xz-za,p.xz-za)/800.)*(zp<.10?1.:zp<.17?.15:zp<.25?.8:0.)*.55*storm; }
    float ex=1.-exp(-de*st*.055); L+=tr*c*ex; tr*=1.-ex; if(tr<.02) break; }
  vec3 P=E+d*t0; float f=1.-exp(-t0*mix(.0009,.0042,storm)); vec3 a=airCol(vec3(d.x,d.y*.35,d.z)); L=mix(L,a*(1.-tr),f); o=vec4(L,tr); }`;

export const SURFACE_SKY_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 moonD; uniform float px; uniform sampler2D tS;
${BLOCK}${AIR}${STARS}
void main(){ vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); vec3 c=airCol(vec3(d.x,max(d.y,0.),d.z)); float cl=1.-storm; float hi=smoothstep(.05,.55,d.y); c+=stars(d)*.07*hi*cl; float mu=clamp(dot(d,sunD),-1.,1.); float sa=acos(mu); 
  // A great pale moon by day, low behind the ranges.
  float ma=acos(clamp(dot(d,moonD),-1.,1.)); const float mr=.115; if(ma<mr){ vec3 mn=normalize(d-moonD*dot(d,moonD)); float k=clamp(ma/mr,0.,1.); vec3 n=normalize(mn*k-moonD*sqrt(1.-k*k)); float cr=fb(n*.7+3.),c2=texture(tV,n*2.3).g; float l=max(0.,dot(n,normalize(sunD-moonD*.25))+.12*(c2-.5)); vec3 m=vec3(.62,.66,.72)*(.35+.9*cr)*l*.62; c+=m*smoothstep(mr,mr-px*2.,ma)*cl*smoothstep(-.02,.10,d.y)*(1.-.55*exp(-max(d.y,0.)*7.)); }
  c+=cl*(vec3(16.,14.5,12.5)*smoothstep(.0135,.0115,sa)+sunC*(.42*exp(-sa*34.)+.10*exp(-sa*9.)));
  vec4 s=texture(tS,uv); float low=smoothstep(.012,.05,d.y); c=mix(c,c*s.a+s.rgb,low); o=vec4(max(c,0.),1.); }`;

export const GROUND_VS = `in vec3 pos,nor; in vec2 li; uniform mat4 VP; out vec3 P,N; out vec2 S; void main(){ P=pos; N=nor; S=li; gl_Position=VP*vec4(pos,1.); }`;
export const GROUND_FS = `in vec3 P,N; in vec2 S; out vec4 o; uniform vec3 eye; uniform vec4 spire[3]; uniform float wet,level,sunK,px; uniform sampler2D tN; uniform int lite;
${BLOCK}${AIR}
void main(){ vec3 n0=normalize(N); vec3 V=eye-P; float L=length(V); V/=L; float fg=L*px/max(dot(n0,V),.08); float a1=clamp(1.-fg*.6,0.,1.),a2=clamp(1.-fg*1.9,0.,1.),a3=clamp(1.-fg*6.,0.,1.); vec3 q=P;
  // The shape of the stone beyond the grid: creases, then grain, along whichever plane it faces.
  vec2 w=abs(n0.y)>.62?q.xz:abs(n0.x)>abs(n0.z)?q.zy:q.xy; vec3 g1=texture(tV,q*.047).rgb-.5,g2=texture(tV,q*.171+.3).rgb-.5; vec4 t1=texture(tN,w*.085),t2=texture(tN,w*.37),t3=texture(tN,w*1.6); float st=1.-smoothstep(.55,.86,n0.y);
  vec3 bump=(g1*1.1+g2*.9*a1)*vec3(1.,.7,1.)+vec3(t2.x-.5,t2.y-.5,t2.z-.5)*1.5*a2+vec3(t3.x-.5,t3.y-.5,t3.z-.5)*1.5*a3; float lay=P.y*.62+1.3*g1.x+.22*g2.y*a1; float band=texture(tN,vec2(lay*.16,.37)).x*.6+texture(tN,vec2(lay*.61,.81)).y*.4*mix(.6,1.,a1); float ledge=texture(tN,vec2(lay*.61+.02,.81)).y-texture(tN,vec2(lay*.61-.02,.81)).y; bump.y+=ledge*4.*st*a1; vec3 n=normalize(n0+bump*(.26+.34*st));
  vec3 rock=mix(vec3(.145,.085,.055),vec3(.335,.185,.105),smoothstep(.36,.64,band)); rock=mix(rock,vec3(.075,.062,.058),smoothstep(.55,.72,texture(tV,vec3(lay*.045,.2,.6)).r)*.75); rock*=(.72+.75*t1.x)*(.80+.45*t2.y*a2+.2*(1.-a2));
  float drift=smoothstep(.80,.95,n.y)*(1.-.6*st); float rip=sin(dot(P.xz,vec2(.92,.40))*4.6+8.*g1.x+5.*g2.z)*.5+.5; vec3 sand=vec3(.36,.215,.125)*(.80+.35*t1.y)*(1.-.16*rip*a2)*(.86+.3*t3.x*a3); float peb=smoothstep(.62,.72,t3.z*.6+t2.z*.45)*a2; sand=mix(sand,vec3(.10,.080,.068)*(.7+.9*t3.y),peb*.85); vec3 alb=mix(rock,sand,drift);
  // The wet front: basalt darkens, takes the light like glass, minerals show in it.
  float d0=min(length(P.xz-spire[0].xz),min(length(P.xz-spire[1].xz),length(P.xz-spire[2].xz))); float fr=wet-d0+26.*g1.y+9.*g2.x; float we=smoothstep(0.,16.,fr)*step(.01,wet); float damp=we*(.55+.45*smoothstep(26.,0.,P.y-level)); vec3 min1=mix(vec3(.070,.082,.076),vec3(.128,.118,.098),smoothstep(.4,.62,band)); min1=mix(min1,vec3(.085,.135,.120),smoothstep(.56,.74,texture(tV,P*.013+.7).g)*.55); alb=mix(alb,min1*(.7+.7*t1.x)*(.8+.4*t2.y*a2),damp*.88); float shore=smoothstep(1.3,.0,P.y-level)*step(.01,wet)*we; alb*=1.-.45*shore; float ro=mix(.9,.34,damp*(.6+.4*drift)); 
  float sun=sunK*S.x*max(dot(n,sunD),0.); float ao=S.y*(.75+.25*clamp(1.+2.*(g2.y*a1),0.,1.3)); vec3 H=normalize(sunD+V); float nh=max(dot(n,H),0.); float gl=pow(nh,mix(8.,130.,damp))*mix(.02,1.5,damp); vec3 skyA=mix(vec3(.105,.150,.205),vec3(.30,.165,.085),storm); vec3 c=alb*(sunC*sun*1.05+skyA*ao*(1.15+.45*n.y))+sunC*sunK*S.x*gl*.055*(.3+1.1*t2.x*t3.x*2.);
  float fre=pow(1.-max(dot(n,V),0.),4.); c+=damp*fre*airCol(reflect(-V,n))*.55*ao; c+=vec3(.62,.85,1.)*exp(-pow((fr-3.)/5.,2.))*step(.01,wet)*step(1.,fr+20.)*.05*(1.-smoothstep(240.,500.,wet));
  // The spires' own light at their feet.
  for(int i=0;i<3;i++){ vec3 l=spire[i].xyz+vec3(0.,9.,0.)-P; float d2=dot(l,l); c+=alb*(vec3(.75,1.,1.5)*spire[i].w*2.2+vec3(1.4,.55,.13)*.9*step(.001,spire[i].w))*max(0.,dot(n,normalize(l)))*46./(60.+d2); }
  o=vec4(inAir(c,eye,P),1.); }`;

/** The water: a level sheet, there as far as it has run. */
export const SHEET_VS = `in vec3 pos; uniform mat4 VP; uniform float level; out vec3 P; void main(){ P=vec3(pos.x,level,pos.z); gl_Position=VP*vec4(P,1.); }`;
export const SHEET_FS = `in vec3 P; out vec4 o; uniform vec3 eye; uniform vec4 spire[3]; uniform float run,px,sunK,TOP;
${BLOCK}${AIR}
void main(){ vec3 V=P-eye; float L=length(V); V/=L; vec2 q=P.xz; float d0=min(length(q-spire[0].xz),min(length(q-spire[1].xz),length(q-spire[2].xz))); vec3 w0=texture(tV,vec3(q*.02,T*.05)).rgb-.5; float fr=run-d0+16.*w0.x; if(fr<0.) discard; float fg=L*px/max(-V.y,.02); float a1=clamp(1.-fg*.5,0.,1.),a2=clamp(1.-fg*3.,0.,1.); float sea=smoothstep(-190.,-300.,P.z); float amp=mix(.030,.062,sea);
  vec2 fl=vec2(.15,-1.)*(1.-sea)+vec2(.5,.35)*sea; vec3 r1=texture(tV,vec3(q*.060-fl*T*.075,T*.06)).rgb-.5,r2=texture(tV,vec3(mat2(.80,.60,-.60,.80)*q*.137-fl*T*.13,T*.10)).rgb-.5,r3=texture(tV,vec3(mat2(.28,.96,-.96,.28)*q*.71-fl*T*.4,T*.24)).rgb-.5; r2+=.6*(texture(tV,vec3(mat2(.6,-.8,.8,.6)*q*.031+.4,T*.04)).gbr-.5); vec2 s=(r1.xy*1.6*a1+r2.xy*1.2*a1+r3.xy*1.0*a2)*amp*2.; vec3 n=normalize(vec3(s.x,1.,s.y)); vec3 R=reflect(V,n); R.y=abs(R.y); vec3 c=airCol(R); float mu=max(dot(R,sunD),0.); float hide=0.;
  // The spires stand mirrored in it.
  for(int i=0;i<3;i++){ vec3 e=vec3(P.x-spire[i].x,0.,P.z-spire[i].z); float A=dot(R.xz,R.xz),B=dot(e.xz,R.xz); float t=-B/max(A,1e-5); if(t>0.){ vec2 m=e.xz+R.xz*t; float y=R.y*t; float r=mix(6.2,3.0,clamp(y/TOP,0.,1.)); float in1=smoothstep(r+.9,r-.4,length(m))*smoothstep(TOP+2.,TOP-2.,y); hide=max(hide,in1); c+=vec3(.75,1.,1.4)*spire[i].w*exp(-pow(length(m)/2.6,2.))*smoothstep(TOP-3.,TOP+3.,y)*.8; } }
  c=mix(c,vec3(.018,.022,.028),hide*.85); float fre=.03+.97*pow(1.-max(dot(n,-V),0.),5.); vec3 body=mix(vec3(.010,.022,.026),vec3(.006,.026,.040),sea)*(1.+3.*sunK); c=mix(body,c,fre); c+=sunC*sunK*(pow(mu,mix(420.,900.,a2))*mix(1.1,3.2,a2)+pow(mu,60.)*.055)*(1.-hide); float lip=exp(-pow(fr/2.6,2.)); c+=vec3(.55,.62,.66)*lip*(.25+1.2*texture(tV,vec3(q*.4,T*.5)).r)*(1.-smoothstep(200.,400.,run)); o=vec4(inAir(c,eye,P),smoothstep(0.,1.5,fr)); }`;

/** A spire: its fins slide out by \`open\`; its lights wake with \`on\`. */
export const SPIRE_VS = `in vec3 pos,nor; in vec2 st,zz; in vec3 col; in vec2 kk; uniform mat4 VP; uniform vec3 at; uniform float k,open,turn; out vec3 P,N,C; out vec2 S; flat out vec2 K; void main(){ vec3 p=pos; p.xz-=zz*(1.-open)*6.2; float c=cos(turn),s=sin(turn); p.xz=mat2(c,-s,s,c)*p.xz; vec3 n=nor; n.xz=mat2(c,-s,s,c)*n.xz; P=at+p*k; N=n; S=st; C=col; K=kk; gl_Position=VP*vec4(P,1.); }`;
export const SPIRE_FS = `in vec3 P,N,C; in vec2 S; flat in vec2 K; out vec4 o; uniform vec3 eye,at,own; uniform float on,sunK,wetK,k; uniform sampler2D tN;
${AIR}
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 V=eye-P; float L=length(V); V/=L; vec3 n=normalize(N); if(dot(n,V)<0.) n=-n; vec3 c;
  if(K.x>.5){ float fin=step(2.,C.x)*step(C.z,.2); c=C*on*(.7+.3*sin(T*2.+P.y*.6))*mix(1.,.8+.5*sin(T*3.+P.y*2.),fin)*.62; }
  else { vec2 w=S; float pw=max(fwidth(w.x),fwidth(w.y))+1e-4; float sd=K.y*37.; vec4 g=texture(tN,w*.05+sd),g2=texture(tN,vec2(w.x*.42,w.y*.06)+sd),g3=texture(tN,w*.55);
    vec2 pl=vec2(w.x/2.1,w.y/1.35); float row=floor(pl.y); pl.x+=h1(vec2(row,sd))*3.; vec2 id=vec2(floor(pl.x),row),pf=fract(pl); vec2 e=min(pf,1.-pf)*vec2(2.1,1.35); float seam=(1.-smoothstep(.03,.03+max(pw,.03),min(e.x,e.y)))*clamp(.16/pw,0.,1.); float tone=h1(id+sd);
    vec3 alb=C*(.62+.62*tone)*(1.-.62*seam)*(.68+.62*g.x); float streak=smoothstep(.50,.78,g2.x)*(1.-abs(n.y)); alb=mix(alb,vec3(.17,.078,.036),streak*.55); alb=mix(alb,vec3(.30,.185,.11),smoothstep(.55,.95,n.y)*.55*(1.-wetK)); alb*=mix(1.,.62,wetK); float foot=smoothstep(12.,0.,P.y-at.y); alb=mix(alb,vec3(.25,.145,.08)*(.6+.6*g.y),foot*.45*(1.-.8*wetK)); float ro=mix(.62,.30,wetK*.8)+.2*g3.x;
    float nl=max(dot(n,sunD),0.); vec3 H=normalize(sunD+V); float sp=pow(max(dot(n,H),0.),mix(80.,10.,ro))*(1.-ro); vec3 sky=mix(vec3(.105,.150,.205),vec3(.30,.165,.085),storm); c=alb*(sunC*sunK*nl+sky*(1.05+.35*n.y))+sunC*sunK*sp*.32; float fr=pow(1.-max(dot(n,V),0.),4.); c+=airCol(reflect(-V,n))*fr*.35;
    // Slits of light, in groups, up its faces.
    if(abs(n.y)<.5){ vec2 wc=vec2(w.x/.62,w.y/.78); vec2 wi=floor(wc),wf=fract(wc)-.5; float bay=step(.80,h1(vec2(floor(wc.x/2.),floor(wc.y/9.))+sd)); float li=step(.5,fract(wc.x*.5))*bay; float vy=fract(wc.y/9.); float sh=smoothstep(.10,.07,abs(wf.x))*smoothstep(.06,.09,vy)*smoothstep(.94,.91,vy)*step(.10,abs(fract(wc.y*.5)-.5)); c+=mix(vec3(1.5,.86,.36),vec3(.85,1.1,1.5),step(.75,h1(wi*1.3+sd)))*on*mix(li*sh,bay*.035,clamp((pw-.10)*6.,0.,1.))*1.3; }
    c+=vec3(.70,.92,1.35)*on*alb*3.2*exp(-pow((P.y-at.y-46.*k)/(9.*k),2.)); }
  o=vec4(inAir(c,eye,P),1.); }`;

/** The settlement: each building rises out of its footing to the height reached (`zz`: when it begins, its ground), its edge white-hot. */
export const WORKS_VS = (rise: number): string => `in vec3 pos,nor; in vec2 st,zz; in vec3 col; in vec2 kk; uniform mat4 VP; uniform float T; out vec3 P,N,C; out vec2 S; out float G; flat out vec2 K; void main(){ float cut=zz.y-3.+max(T-zz.x,0.)*${rise.toFixed(1)}; vec3 p=pos; p.y=min(p.y,cut); if(T<zz.x) p.y=zz.y-6.; P=p; N=nor; S=st; C=col; K=kk; G=cut-p.y; gl_Position=VP*vec4(p,1.); }`;
/** Anything that flies or drives. */
export const CRAFT_VS = `in vec3 pos,nor; in vec2 st,zz; in vec3 col; in vec2 kk; uniform mat4 VP,M; out vec3 P,N,C; out vec2 S; out float G; flat out vec2 K; void main(){ vec4 p=M*vec4(pos+vec3(zz,0.)*0.,1.); P=p.xyz; N=normalize(mat3(M)*nor); S=st; C=col; K=kk; G=99.; gl_Position=VP*p; }`;
export const WORKS_FS = SPIRE_FS.replace("in vec2 S;", "in vec2 S; in float G;").replace("  o=vec4(inAir(c,eye,P),1.);", "  float hot=exp(-G*1.5); c=mix(c,vec3(3.4,1.75,.62),hot*.85)+vec3(1.2,.42,.10)*exp(-G*.45)*.35; o=vec4(inAir(c,eye,P),1.);");
