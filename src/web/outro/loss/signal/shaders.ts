/**
 * Signal Lost, the high-detail film: its programs. The bridge, lit by the display (its colour and strength are
 * worked out in hd.ts), by the window and by the alarm; what lies outside the window; the display's sectors, a
 * land of light. Looks only.
 */

import { BLOCK, STARS } from "../../hd/shaders.js";

/** Outside: stars and the night side of the world being lost, the enemy's veins of fire spreading over it. */
export const OUTSIDE_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 wD,own; uniform float T,px,veins,dead;
${BLOCK}${STARS}
void main(){ vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); vec3 c=stars(d)*.5+vec3(.0035,.005,.009); const float R=.80; float a=acos(clamp(dot(d,wD),-1.,1.)); vec3 hot=vec3(1.,.14,.05);
  if(a<R){ float k=a/R; vec3 m=normalize(d-wD*dot(d,wD)); vec3 n=normalize(m*k-wD*sqrt(max(0.,1.-k*k))); float mu=sqrt(max(0.,1.-k*k)); vec3 q=n*1.9; float land=fb(q*.55); vec3 g=mix(vec3(.004,.007,.013),vec3(.016,.017,.022),smoothstep(.44,.58,land)); float cl=fb(q*.8+vec3(T*.002,0.,3.)); 
    vec3 w=q+.22*(vec3(fb(q*.9+5.),fb(q*.9+11.),fb(q*.9+23.))-.5); float reach=smoothstep(0.,.30,veins*1.45-.25-fb(q*.35+9.)); float pat=smoothstep(.40,.62,fb(q*.7+31.)); float f1=abs(texture(tV,w*.93+.1).r-.5),f2=abs(texture(tV,w*2.3+.3).g-.5),f3=abs(texture(tV,w*5.7+.7).b-.5); float v=exp(-f1*70.)*.9*pat+exp(-f2*48.)*.55*pat*exp(-f1*9.)+exp(-f3*34.)*.35*exp(-f1*12.)*pat; float ci=pow(texture(tV,q*9.).r,9.)*26.*smoothstep(.5,.62,land)*pat; float fl=.65+.6*texture(tV,q*2.+vec3(0.,T*.25,0.)).b; c=g+hot*(v*1.05+ci*.5)*reach*fl*(.85+.5*dead)*(1.-.6*smoothstep(.45,.62,cl)); c+=vec3(.26,.028,.014)*reach*pat*(.08+.6*smoothstep(.40,.66,cl))*(.35+.5*dead);
    vec2 z=floor(n.xy*9.); float zb=floor(T*2.+h21(z)*9.); if(h21(z+zb*3.1)>.93){ float zp=fract(T*2.+h21(z)*9.); vec2 e=(z+.5+.6*(vec2(h21(z+zb),h21(z-zb))-.5))/9.; c+=vec3(1.,.5,.25)*exp(-dot(n.xy-e,n.xy-e)*14000.)*exp(-zp*5.)*2.4*reach; }
    c+=mix(own*.16,hot*.42,clamp(veins*.9,0.,1.))*pow(1.-mu,3.5); }
  float h=max(a-R,0.); c+=mix(own*.20,hot*.55,clamp(veins*.9,0.,1.))*exp(-h*42.)*step(R,a); o=vec4(c,1.); }`;

export const BRIDGE_VS = `in vec3 pos,nor; in vec2 st,zz; in vec3 col; in vec2 kk; uniform mat4 VP; out vec3 P,N,C; out vec2 S; flat out vec2 K; void main(){ P=pos+vec3(zz,0.)*0.; N=nor; S=st; C=col; K=kk; gl_Position=VP*vec4(pos,1.); }`;
export const BRIDGE_FS = `in vec3 P,N,C; in vec2 S; flat in vec2 K; out vec4 o; uniform vec3 eye,holo,own,world,alarm; uniform float T,on,seen,hot; uniform vec2 beam; uniform sampler2D tN;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ggx(float nh,float a){ float d=nh*nh*(a*a-1.)+1.; return a*a/(3.1416*d*d); }
void main(){ vec3 V=normalize(eye-P); vec3 n=normalize(N); if(dot(n,V)<0.) n=-n; vec3 c; const vec3 RED=vec3(1.,.09,.035);
  if(K.x>2.5){ // The table's glass: emitters in rings under it.
    float r=length(P.xz); vec2 q=P.xz*1.6; vec2 f=fract(q)-.5; float pw=fwidth(q.x)+fwidth(q.y); float d=smoothstep(.20+pw,.12,length(f))*clamp(1.4-pw*1.6,0.,1.); float ring=exp(-pow((fract(r*.42-T*.35)-.5)*5.,2.)); c=vec3(.006,.007,.009)+holo*(.010+d*(.05+.16*ring))*smoothstep(9.6,8.6,r); vec3 R=reflect(-V,n); float tz=(-26.-P.z)/min(R.z,-1e-3); vec3 e=P+R*tz; vec4 s1=texture(tN,P.xz*.06),s2=texture(tN,P.xz*vec2(.9,.12)+.3); e.xy+=(s1.xy-.5)*.55; float hit=step(R.z,-.001)*smoothstep(28.,22.,abs(e.x))*smoothstep(-3.,1.,e.y)*smoothstep(19.,14.,e.y); float bar=1.; for(int i=0;i<4;i++) bar*=smoothstep(.2,1.1,abs(e.x-(float(i)-1.5)*10.4)); c+=world*hit*bar*(.05+.75*pow(1.-max(dot(n,V),0.),3.))*(.8+.3*s1.z)*(1.-.10*s2.x); c+=vec3(.010,.009,.010)*d*(1.-smoothstep(0.,.02,dot(holo,vec3(1.)))); }
  else if(K.x>1.5){ // A console's screen: it runs, fills with noise, goes out.
    float id=floor(K.y); float off=3.1+3.0*h1(vec2(id,4.))+.0; float bad=smoothstep(off-1.1,off-.2,T); float live=1.-smoothstep(off,off+.08,T)*(1.-.0); vec2 q=vec2(S.x/1.5,S.y/1.4); float pw=fwidth(q.y); vec2 g=vec2(floor(q.x*16.),floor(q.y*13.)); float run=step(h1(vec2(g.y,id)),.72)*step(q.x,.15+.8*h1(vec2(g.y+floor(T*3.+id)*.0,id+3.)))*step(.35,h1(g+id+floor(T*2.+h1(vec2(g.y,id))*5.)*step(.7,h1(vec2(g.y,id*2.))))); run*=step(.25,fract(q.y*13.)); run=mix(run,.33,clamp(pw*16.,0.,1.)); float graph=smoothstep(.03+pw,.0,abs(q.y-.45-.25*texture(tN,vec2(q.x*.35+T*.05,id*.13)).x+.12))*step(.6,h1(vec2(id,8.))); vec3 tone=mix(own,RED*1.4,bad); float no=h1(floor(q*vec2(70.,50.))+floor(T*24.)); c=(tone*(run*.55+graph*1.3+.07)*(1.-bad*.7)+tone*no*bad*.55)*live*(.85+.15*sin(T*31.+id))*1.1; c+=vec3(.004); c*=smoothstep(0.,.03,q.x)*smoothstep(1.,.97,q.x)*smoothstep(0.,.03,q.y)*smoothstep(1.,.97,q.y); }
  else if(K.x>.5){ c=mix(own*.9,RED*2.2,hot)*on*(.55+.45*sin(T*1.7+K.y*6.))*.8+RED*seen*.5; }
  else { vec4 g=texture(tN,P.xz*.037+P.y*.021),g2=texture(tN,(abs(n.y)>.6?P.xz:abs(n.x)>.7?P.zy:P.xy)*.21); vec2 w=S/vec2(2.6,1.9); vec2 pf=min(fract(w),1.-fract(w))*vec2(2.6,1.9); float pw=max(fwidth(S.x),fwidth(S.y)); float seam=(1.-smoothstep(.025,.025+max(pw,.03),min(pf.x,pf.y)))*clamp(.12/pw,0.,1.); float tone=h1(floor(w)+floor(K.y*31.)); vec3 alb=C*(.65+.5*tone)*(1.-.6*seam)*(.65+.7*g.x); float ro=clamp(.26+.30*g2.x+.18*g.y,.16,.8); float a=ro*ro;
    c=vec3(0.);
    // The display's light: from a wide source over the table (three places), its underside lights the table's rim.
    for(int i=0;i<3;i++){ vec3 L=vec3(float(i-1)*5.2,1.5,float((i+1)%2)*2.5-1.2)-P; float d2=dot(L,L); L/=sqrt(d2); float under=smoothstep(-.9,-1.3,P.y)*smoothstep(12.,8.,length(P.xz)); float nl=max(dot(n,L),0.)*(1.-.92*under); vec3 H=normalize(L+V); c+=holo*(alb*nl*24./(14.+d2)+nl*ggx(max(dot(n,H),0.),a+.05)*.045*30./(20.+d2)); }
    // The window's cold or burning light, low, and its mirror on the floor.
    vec3 W=vec3(clamp(P.x,-20.,20.),5.,-27.)-P; float wd=length(W); W/=wd; float wl=max(dot(n,W),0.); c+=world*(alb*wl*340./(120.+wd*wd)); vec3 R=reflect(-V,n); float tz=(-26.-P.z)/min(R.z,-1e-3); vec3 q=P+R*tz; float hit=step(R.z,-.001)*smoothstep(27.+8.*ro,20.,abs(q.x))*smoothstep(-2.-6.*ro,2.,q.y)*smoothstep(17.+6.*ro,12.,q.y); float strut=1.-.6*smoothstep(1.6,.3,abs(abs(q.x)-5.4))-.5*smoothstep(1.6,.3,abs(abs(q.x)-15.)); float fre=.035+.9*pow(1.-max(dot(n,V),0.),5.); c+=world*hit*strut*fre*(1.-.7*ro)*2.3*(1.-.5*seam);
    // The alarm: two turning lamps under the ceiling.
    for(int i=0;i<2;i++){ vec3 A=vec3(float(i*2-1)*17.,18.,-6.)-P; float d2=dot(A,A); A/=sqrt(d2); vec2 h=normalize(P.xz-vec2(float(i*2-1)*17.,-6.)); float an=dot(h,vec2(cos(beam.x+float(i)*1.9),sin(beam.x+float(i)*1.9))); float b=pow(max(an,0.),14.); c+=alarm*(alb*max(dot(n,A),0.)*(.10+2.6*b)*300./(160.+d2)+ggx(max(dot(n,normalize(A+V)),0.),a+.03)*.012*b); }
    c+=alb*(world*.05+own*.004); }
  o=vec4(c,1.); }`;

/** How the failing display bends what it shows: strips slide sideways, then all of it is squashed to a line and a point. */
export const WARP = `uniform float rows[24]; uniform vec3 sq; vec3 warp(vec3 p){ int i=int(clamp(floor((p.z+8.4)/.7),0.,23.)); p.x+=rows[i]; return vec3(p.x*sq.x,1.1+(p.y-1.1)*sq.y,p.z*sq.z); }`;

export const CELL_VS = `in vec3 pos,nor; in vec2 st,zz; in vec3 col; in vec2 kk; uniform mat4 VP; uniform float T,rise; ${WARP}
out vec3 P; out vec2 S; out float Y,W,H; flat out vec3 F;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ float f=T-zz.x; float up=smoothstep(length(kk)*.075,length(kk)*.075+.35,rise); float held=.22+1.25*nor.x; held*=1.+.04*sin(T*3.+zz.y); float shock=f>0.?exp(-f*4.5)*(.9*sin(f*16.)+.5):0.; float sp=h1(floor(pos.xz*7.)+zz.y); float spike=pow(sp,5.)*(.9+.35*sin(T*5.+sp*40.)); float gone=.10+.30*nor.x+spike*.75; float y=mix(held,gone+shock*.7,smoothstep(-.02,.22,f))*up; if(f<0.) y+=smoothstep(-.5,0.,f)*.10*sin(T*60.+zz.y*9.); Y=y; W=nor.z; H=nor.y; S=st; F=vec3(f,zz.y,up); P=warp(vec3(pos.x,mix(-.12,y,nor.y),pos.z)); gl_Position=VP*vec4(P,1.); }`;
export const CELL_FS = `in vec3 P; in vec2 S; in float Y,W,H; flat in vec3 F; out vec4 o; uniform vec3 eye,own,own2; uniform float T,tear,white,power; uniform sampler2D tN;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ float f=F.x; float fr=floor(T*18.); if(F.z<.01||h1(vec2(F.y,fr))<tear*.13) discard; float fallen=smoothstep(0.,.18,f); float flash=f>0.?exp(-f*5.5):0.; float warn=smoothstep(-.9,0.,f)*(1.-fallen)*(.5+.5*sin(T*24.)); vec3 RED=vec3(1.,.085,.045); vec3 tone=mix(mix(own,vec3(1.,.28,.12),warn),RED,fallen);
  vec2 a=abs(S); float e=.8227-max(a.x,dot(a,vec2(.5,.86603))); float pw=fwidth(e)+1e-4; float line=exp(-pow(e/(.018+pw*.8),2.)); float halo=exp(-e*9.); vec3 V=normalize(eye-P); vec3 c; float al;
  if(W>.5){ float up=H; float ray=.55+.45*texture(tN,vec2((P.x+P.z)*.9,.3)).x; c=tone*(.30*up*up+.05)*ray+tone*exp(-pow((1.-up)*Y/(.02+pw),2.))*1.6; al=.38*up; }
  else { vec3 n=cross(dFdx(P),dFdy(P)); n=dot(n,n)>1e-16?normalize(n):vec3(0.,1.,0.); if(n.y<0.) n=-n; float sh=.25+.85*max(dot(n,normalize(vec3(-.5,.7,-.35))),0.); float rim=pow(1.-max(dot(n,V),0.),2.5); float lv=Y*9.; float lw=fwidth(lv); float con=(1.-smoothstep(.04,.04+lw*1.2,abs(fract(lv)-.5)))*clamp(1.3-lw*1.1,0.,1.); vec2 g=abs(fract(P.xz*4.)-.5); float gw=fwidth(P.x*4.)+fwidth(P.z*4.); float dots=(1.-smoothstep(.07,.07+gw,length(g-.5)))*clamp(1.2-gw*1.4,0.,1.); 
    float sc=exp(-pow((fract(P.z*.055+T*.23)-.5)*16.,2.)); vec3 hi=mix(tone,own2,.45*smoothstep(.45,1.1,Y)*(1.-fallen)); vec3 held=hi*(.055+.17*sh*(.35+Y)+con*.55+dots*.28+rim*.22+sc*.24);
    vec4 q=texture(tN,P.xz*.11),q2=texture(tN,P.xz*.39+T*.012); float cr=smoothstep(.075,.0,abs(q.x+.35*(q2.x-.5)-.5))+.5*smoothstep(.06,.0,abs(q2.y-.5)); float pul=.7+.5*sin(T*4.+F.y*2.+Y*6.); vec3 lost=RED*(.035+.10*sh+rim*.10)+vec3(1.,.20,.06)*cr*.85*pul+vec3(1.,.42,.16)*smoothstep(.45,1.1,Y)*.9; c=mix(held,lost,fallen); al=mix(.55,.72,fallen); }
  c+=tone*(line*(1.35-.55*fallen)+halo*.16)*(W>.5?0.:1.); c+=vec3(1.,.82,.66)*flash*(1.8+2.*line)*step(0.,f); float no=h1(floor(P.xz*22.)+fr); c+=tone*step(1.-tear*.10,no)*1.6; c*=(.88+.12*sin(P.y*60.-T*9.))*(1.-.35*tear*step(.6,h1(vec2(fr,3.)))); c=mix(c,vec3(1.3,1.1,1.05)*(.3+line),white); o=vec4(c*power,al*power*(1.-white)); }`;
