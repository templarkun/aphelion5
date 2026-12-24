/**
 * Orbital Claim, the high-detail film: its sky program. The claimed world from close above: rock with
 * rifts of lava, thin cloud, the last fires of the battle, first light along the edge ahead; the light of
 * the beacon on it all; the territory grid, laid out on the curve of the ground itself, and the Company's
 * lights that come up inside every hexagon it has claimed. pq: places on the ground in ship units, the
 * liberated sector at 0 (globe.ts's groundPoint). And the works that rise on it. Looks only.
 */

import { BLOCK, LAMPS, STARS } from "../hd/shaders.js";

export const CLAIM_SKY_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 Pc,sunD,own,own2,pale; uniform float px,T,CC1,RP,HEX,region,reach,beam,pulse,calm,lockF,dawn,front;
${BLOCK}
${STARS}${LAMPS}
vec3 airCol(float day){ return mix(mix(vec3(.04,.06,.24),vec3(1.,.40,.13),smoothstep(-.10,-.015,day)),vec3(.42,.62,1.),smoothstep(-.01,.10,day)); }
float ground(vec3 g){ return fb(g*19.+vec3(.2,.7,.1))*.62+fb(g*71.+.4)*.25+texture(tV,g*260.).r*.13; }
void main(){
  vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); float b=dot(d,Pc),disc=b*b-CC1; float hgt=b<0.?CC1*.5:(CC1-b*b)*.5; float edge=b<0.?1.:clamp(hgt/(px*max(b,.01)*1.4)+.5,0.,1.);
  vec3 sky=vec3(0.),land=vec3(0.);
  if(edge>0.){ sky=stars(d)*.85; float hh=max(hgt,0.); vec3 q=normalize(d*max(b,0.)-Pc); float day=dot(q,sunD); float ts=max(0.,dot(d,sunD)); float lit=smoothstep(-.17,.05,day)*(.12+.88*pow(max(0.,dot(normalize(d-q*dot(d,q)),normalize(sunD-q*dot(sunD,q)))*.5+.5),2.5));
    float thin=exp(-hh/.0011),mid=exp(-hh/.0036),high=exp(-hh/.013); { float f=smoothstep(0.,.8*sqrt(CC1),b); thin*=f; mid*=mix(.12,1.,f); high*=mix(.4,1.,f); }
    sky*=1.-.85*thin; sky+=airCol(day)*lit*(thin*1.0+mid*.42+high*.10)*1.5*(1.+2.5*pow(ts,14.))+vec3(.012,.05,.10)*(thin*.7+mid*.22)+vec3(1.,.62,.30)*pow(ts,40.)*(.10+.5*mid)+vec3(1.,.5,.2)*pow(ts,6.)*mid*.12;
    // The sun itself, once it comes up.
    if(dawn>0.){ float sa=acos(clamp(dot(d,sunD),-1.,1.)); sky+=dawn*edge*(vec3(9.,6.2,3.6)*smoothstep(.0165,.0135,sa)+vec3(2.6,1.25,.45)*exp(-sa*26.)+vec3(.70,.27,.16)*exp(-sa*6.5)*.34); } }
  if(edge<1.){ float t=CC1/(b+sqrt(max(0.,disc))); vec3 n=normalize(d*t-Pc); float mu=clamp(-dot(d,n),0.,1.); vec2 pq=n.xz/max(n.y,.2)*RP; float fw=t*px*RP; float fg=fw/max(mu,.04); float day=dot(n,sunD); vec3 g=n; float r=length(pq);
    float h=ground(g); vec3 sd=normalize(sunD-n*dot(sunD,n)); float hs=ground(g+sd*.0009); vec3 toB=normalize(vec3(-pq.x,0.,-pq.y)+1e-4); float hb=ground(g+toB*.0006); float slope=clamp((h-hs)*13.+.5,0.,1.6), slopeB=clamp((h-hb)*15.+.6,0.,1.8);
    float near=clamp(1.-fg*.6,0.,1.); float fine=(texture(tV,g*700.).g-.5)*near+(texture(tV,g*2100.).b-.5)*.6*clamp(1.-fg*3.,0.,1.);
    float low=smoothstep(.52,.44,h); vec3 alb=mix(vec3(.115,.070,.052),vec3(.050,.048,.058),low); alb=mix(alb,vec3(.20,.17,.155),smoothstep(.56,.68,h)); alb*=1.+1.5*fine;
    vec3 w=texture(tV,g*27.).rgb-.5; float r1=1.-abs(texture(tV,g*33.+w*.10).r*2.-1.),r2=1.-abs(texture(tV,g*88.+w*.2+.3).g*2.-1.),r3=1.-abs(texture(tV,g*240.+.6).b*2.-1.); float zone=smoothstep(.50,.64,texture(tV,g*8.+.35).a+.12*low);
    float tame=1.-.86*smoothstep(front-2.,front-15.,r); float rift=tame*(pow(r1,70.)*1.2+pow(r2,40.)*smoothstep(.6,.97,r1)+pow(r3,20.)*smoothstep(.6,.97,r2)*.7)*zone; float bed=pow(r1,9.)*zone*tame;
    vec3 L=vec3(.018,.026,.050)+airCol(day)*smoothstep(-.13,.06,day)*slope*1.5;
    float bl=beam*pulse*(.9/(1.+pow(r/2.6,2.))+.17*exp(-r/15.)+.035*exp(-r/48.)); vec3 beamL=own*bl*14.*(1.-.45*(1.-tame));
    vec3 col=alb*(L+beamL*slopeB)+(vec3(2.6,.62,.08)*rift*1.2+vec3(3.,1.5,.4)*rift*rift*rift+vec3(.30,.045,.010)*bed)*(.8+.2*sin(T*1.4+pq.x*.4))*.62;
    // The battle's last fires, close round the sector.
    vec2 fc=floor(pq/5.5); float fr=h21(fc+4.); vec2 fa=(fc+.2+.6*vec2(h21(fc+9.),h21(fc+19.)))*5.5; float fd=length(pq-fa); float fire=step(.60,fr)*exp(-r*r/3600.)*(1.-.8*calm)*(.65+.35*sin(T*(7.+5.*fr)+fr*50.)); col+=fire*(vec3(3.6,1.05,.18)*exp(-fd*fd*9.)+vec3(1.,.22,.04)*exp(-fd*1.7)*.22);
    // Cloud.
    vec3 cp=vec3(g.x*17.,g.y*17.,g.z*30.)+(texture(tV,g*23.+vec3(T*.0015,0.,0.)).rgb-.5)*.34+vec3(T*.0022,0.,.4); float cd=fb(cp)+.07*(texture(tV,g*170.+w*.2).g-.5)*near+.05*(texture(tV,g*560.).b-.5)*near; float cloud=smoothstep(.50,.72,cd)*(1.-.75*smoothstep(9.,1.5,r)*beam); float cs=smoothstep(.50,.72,cd-.045);
    float zap=0.; vec2 zc=floor(pq/62.); float zb=floor(T*1.7+h21(zc)*5.); if(h21(zc+zb*1.3)>.80){ float zp=fract(T*1.7+h21(zc)*5.); vec2 za=(zc+.25+.5*vec2(h21(zc+zb),h21(zc-zb)))*62.; zap=exp(-dot(pq-za,pq-za)/75.)*(zp<.10?1.:zp<.18?.2:zp<.26?.8:0.)*(1.-calm)*smoothstep(30.,60.,r); }
    vec3 top=vec3(.62,.66,.74)*(vec3(.016,.024,.046)*1.5+airCol(day)*smoothstep(-.14,.05,day)*clamp(.5+(cloud-cs)*1.6,.1,1.4)*1.3+beamL*.55*(.6+.8*(cloud-cs)))+vec3(.55,.70,1.)*zap*(1.2+2.*cd);
    col=mix(col,top,cloud*.80)+vec3(.55,.70,1.)*zap*.10;
    // The territory grid.
    if(reach>0.){ vec2 R=vec2(1.7320508,3.)*HEX,H=R*.5; vec2 a=mod(pq+H,R)-H,bb=mod(pq,R)-H; vec2 gv=dot(a,a)<dot(bb,bb)?a:bb; vec2 id=pq-gv; float ap=.8660254*HEX; vec3 m=abs(vec3(gv.x,dot(gv,vec2(.5,.8660254)),dot(gv,vec2(.5,-.8660254)))); float m1=max(m.x,max(m.y,m.z)); float m2=m1==m.x?max(m.y,m.z):m1==m.y?max(m.x,m.z):max(m.x,m.y); float e=ap-m1; float corner=exp(-pow((e+(m1-m2)*.6)/.42,2.));
      float dc=length(id); float since=reach-dc; float on=smoothstep(0.,2.5,since)*(1.-smoothstep(region*.86,region,dc)); if(on>0.){ float w=max(.055,fg*.75); float core=exp(-pow(e/w,2.))*min(1.,.055/w*2.2+.25); float halo=exp(-e/.34); float fresh=exp(-max(since,0.)/8.5); float home=1.-smoothstep(HEX*1.80,HEX*1.86,dc);
        float hid=h21(floor(id*3.+.5)); vec3 gc=mix(own,own2,home); float run=texture(tV,vec3(pq*.045,T*.22)).r; run=.35+2.6*pow(smoothstep(.45,.85,run),1.5); float mote=pow(texture(tV,vec3(pq*.55,T*.8)).g,5.)*6.;
        float fill=.5+.5*sin(e*9.-T*2.2+hid*6.); vec3 gg=gc*(core*(.16+run*.55+mote*.8)+halo*.045*(.4+run)+corner*.40+.012*fill+.030*home*(1.+.5*sin(T*2.4)))+mix(pale,gc,.3)*fresh*(core*4.5+halo*1.0+.10+.35*pow(texture(tV,vec3(pq*.30,T*1.6)).b,4.));
        // The Company's lights inside each claimed hexagon.
        float town=smoothstep(.35,1.,hid)*smoothstep(.0,1.2,e)*smoothstep(6.,26.,since); float li=lamps(pq,1.25,fg,.16*town)*1.2+lamps(pq+3.,3.1,fg,.30*town)*1.0; vec3 lc=mix(vec3(1.7,.95,.45),mix(own,own2,step(.7,hid))*1.6,step(.45,h21(floor(id*3.+.5)+5.)));
        col=col*(1.-.25*on)+on*(gg*1.15+lc*li*1.35); } }
    col+=own*beam*pulse*(3.2*exp(-r*r/1.1)+.5*exp(-r/1.9))+pale*lockF*.5*exp(-r/10.);
    float ed=pow(1.-mu,3.2); float lit=smoothstep(-.16,.05,day)*(.15+.85*pow(max(0.,dot(normalize(d-n*dot(d,n)),sd))*.5+.5,2.)); float veil=clamp(ed*1.05,0.,1.); land=col*(1.-.82*veil)+airCol(day)*lit*veil*1.15+vec3(.012,.046,.092)*(.10+1.1*ed); }
  o=vec4(max(mix(land,sky,edge),0.),1.); }`;

/** The Company's works (towers.ts): each rises out of the ground as the front passes, its foot still white-hot. */
export const WORKS_VS = `in vec3 pos,nor; in vec2 st,zz; in vec3 col; in vec2 kk; uniform mat4 VP; uniform float front,depth; out vec3 P,N; out vec2 S; out float U; flat out vec4 K;
void main(){ float u=clamp((front-zz.x-kk.y)/depth,0.,1.); u=1.-pow(1.-u,2.6); U=u; float down=(1.-u)*(zz.y*1.25+.4); P=pos-vec3(0.,down,0.); S=vec2(st.x,st.y-down); K=vec4(col.z,kk.x,zz.x,down); N=nor; gl_Position=VP*vec4(P,1.); }`;
export const WORKS_FS = `in vec3 P,N; in vec2 S; in float U; flat in vec4 K; out vec4 o; uniform vec3 eye,own,own2,sun,sunCol,skyCol,haze; uniform float T,beam,hazeD; uniform sampler2D tN;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ if(S.y<-.02||U<=0.) discard; vec3 n=normalize(N),v=normalize(eye-P); float real=S.y+K.w; // height in the finished work
  vec3 c; vec3 lc=K.x>.74?own2:own;
  if(K.y>.5){ // Light held between fields: it streams upwards, hotter towards its middle.
    float nv=abs(dot(n,v)); float a=texture(tN,vec2(S.x*.33+K.x*7.,real*.11-T*.55)).x,b2=texture(tN,vec2(S.x*.9-K.x,real*.34-T*1.1)).y; float flow=pow(a*1.25,3.)*1.5+pow(b2*1.2,5.); c=lc*(.22+.35*nv+2.6*flow*nv)+mix(lc,vec3(1.),.55)*pow(flow,2.)*nv*1.6+lc*pow(1.-nv,3.)*1.2; }
  else {
    float seed=K.x*91.; bool roof=n.y>.9; vec2 w=vec2(S.x,real); float pw=max(fwidth(w.x),fwidth(w.y))+1e-4;
    vec4 g=texture(tN,vec2(w.x*.21,w.y*.13)+seed),g2=texture(tN,vec2(w.x*1.3,w.y*.35)+seed*.7);
    // Long panels of dark metal, hairline seams, brushed along their height.
    vec2 pl=vec2(w.x/.62,w.y/2.3); pl.y+=h1(vec2(floor(pl.x),seed))*3.; vec2 pid=floor(pl); vec2 pf=fract(pl); vec2 ed=min(pf,1.-pf)*vec2(.62,2.3); float seam=(1.-smoothstep(.004,.004+max(pw,.010),min(ed.x,ed.y)))*clamp(.04/pw,0.,1.);
    float tone=h1(pid+seed); vec3 alb=mix(vec3(.052,.060,.078),vec3(.125,.135,.155),step(.72,tone))*(.8+.35*tone)*(1.-.55*seam)*(.78+.45*g2.x); float rough=.22+.22*tone+.15*g.y; if(roof) alb=vec3(.05,.055,.065);
    vec3 F0=vec3(.05)+alb*.8;
    float nl=max(dot(n,sun),0.); vec3 hv=normalize(sun+v); float sp=pow(max(dot(n,hv),0.),mix(90.,18.,rough)); c=sunCol*nl*(alb+F0*sp*3.);
    // The tether's light from the middle, and the grid's from below.
    vec3 q=vec3(0.,min(P.y+1.5,24.),0.)-P; float d=length(q.xz); vec3 l=normalize(q); float bl=beam*(9./(6.+d)+.12); float bs=pow(max(dot(n,normalize(l+v)),0.),22.); c+=own*bl*(max(0.,dot(n,l))*alb*5.5+bs*F0*7.);
    c+=lc*(alb*1.5+.012)*exp(-S.y*.55)*(1.-max(0.,n.y));
    float fr=pow(1.-max(dot(n,v),0.),4.); vec3 rf=reflect(-v,n); c+=skyCol*(alb*(1.1+.6*n.y)+(F0+fr*.6)*(.6+.8*max(0.,rf.y)))+sunCol*.10*fr*pow(max(0.,dot(rf,sun)*.5+.5),3.);
    // Light from within: tall slits in groups, and here and there a hair-thin band right round.
    if(!roof&&S.x>-10.){ vec2 wc=vec2(w.x/.115,w.y/.95+h1(vec2(floor(w.x/.115),seed))*.8); vec2 wi=floor(wc),wf=fract(wc)-.5; float bay=smoothstep(.50,.62,texture(tN,vec2(w.x*.16+seed,w.y*.045)).x); float on=step(.46,h1(wi+seed*3.))*bay; vec3 wl=mix(lc*1.8,vec3(1.7,1.25,.85),step(.80,h1(wi*1.7+seed)));
      float sh=smoothstep(.20,.20-min(.18,pw*5.),abs(wf.x))*smoothstep(.40,.34,abs(wf.y)); float av=clamp((pw-.03)*11.,0.,1.); float run=.5+.7*pow(.5+.5*sin(w.y*1.3-T*2.6+h1(vec2(wi.x,seed))*6.28),3.);
      c+=wl*(mix(on*sh*1.9,.19*bay,av)*run)*smoothstep(.25,.95,U)*step(.45,real); float bd=abs(fract(w.y/2.3+K.x)-.5)*2.3; c+=lc*exp(-pow(bd/(.012+pw*.8),2.))*min(1.,.02/(.012+pw*.8)+.1)*1.6*step(.5,K.x*7.-floor(K.x*7.)); }
  }
  // The foot of a work still rising is white-hot, and sparks run up its walls.
  float grow=1.-smoothstep(.90,1.,U); c+=mix(own,vec3(1.),.22)*grow*(1.9*exp(-S.y*2.4)+.16*exp(-S.y*.6)+3.*pow(texture(tN,vec2(S.x*.35+K.x,S.y*.10-T*1.1)).x*1.28,9.));
  float far=length(eye-P); c=mix(c,haze,1.-exp(-far*hazeD)); o=vec4(c,1.); }`;
