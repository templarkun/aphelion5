/**
 * What the graphics card does for the high-detail kills (stage.ts). Looks only.
 *
 *   solids: the board's tiles (their tops are the game's own picture of them), the Omega and its
 *           fragments, props; each piece placed by a table (tB: four rows of numbers a piece)
 *   volumes: fire, smoke, mist and plasma as gas filling space, looked through step by step
 *   panels: flat things made of energy lying or standing in space (rings, walls, reticles, frost)
 *   ribbons, dots, smoke puffs: as in the outros' kit, softened where they meet something solid
 */

const COMMON = `
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// Glowing by heat: dark, then the tint's deep shade, then the tint, then white.
vec3 hot(float h,vec3 tint){ h=max(h,0.); return pow(tint,vec3(2.6*(1.-min(h,1.))+.25))*h*h*(1.+5.*h*h); }
`;

/** Space all round, painted once into a picture (x: round, y: up): deep blue-black, far violet and teal clouds. */
export const ENV_FS = `in vec2 uv; out vec4 o; uniform sampler3D tV; ${COMMON}
float fb(vec3 p){ return texture(tV,p).r*.52+texture(tV,p*2.13+.31).g*.28+texture(tV,p*4.7+.17).b*.14+texture(tV,p*9.7).a*.06; }
void main(){ float a=(uv.x-.5)*6.2831853,b=(uv.y-.5)*3.14159265; vec3 d=vec3(sin(a)*cos(b),sin(b),-cos(a)*cos(b));
  float f1=fb(d*.42+3.),f2=fb(d*.95+9.),f3=fb(d*2.2+1.7);
  float cl=smoothstep(.42,.80,f1*.65+f2*.35); float dust=smoothstep(.50,.72,fb(d*.8+vec3(5.,1.,2.)));
  vec3 c=vec3(.0030,.0042,.0100)*(.5+f1);
  c+=vec3(.060,.018,.120)*cl*cl*(.35+1.3*f3)+vec3(.010,.050,.075)*pow(smoothstep(.45,.85,f2),2.)*(.3+f3);
  c+=vec3(.16,.07,.20)*pow(smoothstep(.62,.95,f1*.5+f3*.5),2.);
  c*=1.-.8*dust; c*=.55+.6*smoothstep(-.7,.5,d.y);
  o=vec4(c,1.); }`;
export const SKY_FS = `in vec2 uv; out vec4 o; uniform sampler2D tE; uniform vec3 cr,cd,cf; uniform vec4 lens; uniform float T,k; ${COMMON}
void main(){ vec3 d=normalize(cf+cr*(uv.x*lens.x+lens.y)+cd*((1.-uv.y)*lens.z+lens.w));
  vec2 e=vec2(atan(d.x,-d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5); vec3 c=textureLod(tE,e,0.).rgb;
  for(int i=0;i<2;i++){ float g=i==0?70.:150.; vec3 a=abs(d); vec2 q=a.x>a.y&&a.x>a.z?d.yz/d.x:a.y>a.z?d.xz/d.y:d.xy/d.z; q=q*g+float(i)*37.; vec2 n=floor(q); float r=h21(n+3.1);
    if(r>(i==0?.985:.975)){ vec2 s=vec2(h21(n+7.),h21(n+17.))*.6+.2; float w=max(fwidth(q.x)*.9,.05); float l=length(fract(q)-s); float m=pow(h21(n+29.),7.)*(i==0?4.:1.6)+.04; c+=mix(vec3(.66,.80,1.),vec3(1.,.80,.62),step(.7,h21(n+41.)))*m*exp(-l*l/(w*w))*(.85+.15*sin(T*3.+r*90.)); } }
  o=vec4(c*k,900.); }`;

export const SOLID_ATTRIBS = ["pos", "nrm", "emb"];
const PLACE = `uniform sampler2D tB;
vec3 turnBy(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec3 placed(vec3 p,int id,out vec4 q,out vec4 b3){ vec4 a=texelFetch(tB,ivec2(0,id),0); q=texelFetch(tB,ivec2(1,id),0); vec4 d=texelFetch(tB,ivec2(2,id),0); b3=texelFetch(tB,ivec2(3,id),0);
  return turnBy(q,(p-a.xyz)*a.w*vec3(1.,d.w,1.))+a.xyz+d.xyz; }
`;
export const SOLID_VS = `in vec3 pos,nrm; in vec3 emb; uniform mat4 VP; uniform vec3 eye,cf; out vec3 W,N,L; out float E,D; flat out vec2 W0; flat out int M; flat out vec4 Q; ${PLACE}
void main(){ vec4 q; int id=int(emb.z+.5); W=placed(pos,id,q,Q); N=turnBy(q,nrm); L=pos; W0=texelFetch(tB,ivec2(0,id),0).xz; E=emb.x; M=int(emb.y+.5); D=dot(W-eye,cf); gl_Position=VP*vec4(W,1.); }`;
export const SHADOW_VS = `in vec3 pos,nrm; in vec3 emb; uniform mat4 SM; out vec3 W,L; flat out int M; flat out vec4 Q; ${PLACE} void main(){ vec4 q; W=placed(pos,int(emb.z+.5),q,Q); L=pos; M=int(emb.y+.5); gl_Position=SM*vec4(W,1.); }`;
/** Parts of a body that are not there (yet, or any more). */
const GONE = `uniform vec4 scan; uniform float scanOn,emerge; uniform sampler2D tN;
float grainAt(vec3 l){ return texture(tN,l.xy*.9+l.z*.37).x*.6+texture(tN,l.zy*2.3+l.x*.5).y*.4; }
bool gone(vec3 w,vec3 l,int m,float dis){ if(m<2||m==9||m==11) return false; if(emerge>0.&&w.y<0.) return true; if(scanOn>0.&&dot(l,scan.xyz)+(grainAt(l)-.5)*.10>scan.w) return true; return dis>0.&&dis<7.5&&grainAt(l*1.6)<dis*1.08-.04; }
`;
export const SHADOW_FS = `in vec3 W,L; flat in int M; flat in vec4 Q; ${GONE} void main(){ if(M==5||M==7||M==9||M==11||gone(W,L,M,Q.y)) discard; }`;

export const SOLID_FS = `in vec3 W,N,L; in float E,D; flat in vec2 W0; flat in int M; flat in vec4 Q; out vec4 o;
uniform vec3 eye,key,keyCol,veinCol,heatCol,scanCol,envTint; uniform sampler2D tE,tTop,tPre; uniform sampler2DShadow tS; uniform mat4 SM;
uniform float T,real,envK,veins,crack,pre,rimK,frostG; uniform vec4 uvT,uvP,blob,scorch; uniform vec4 lampP[5]; uniform vec3 lampC[5]; uniform int preId,lite; uniform vec3 edgeA,edgeB;
${COMMON}${GONE}
vec3 envAt(vec3 d,float rough){ vec2 e=vec2(atan(d.x,-d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5); vec3 c=textureLod(tE,e,1.5+rough*6.).rgb*2.2;
  // Two long soft lights that only show as reflections, so that dark glass has a shape.
  float s=mix(.05,.55,rough); float a=exp(-pow((d.y-.42-.25*d.x)/s,2.))*smoothstep(.1,-.8,d.z)*.75; float b=exp(-pow((d.x+.72)/s,2.))*smoothstep(-.5,.4,d.y)*.32;
  return (c+(vec3(.50,.62,1.)*a+vec3(.85,.45,1.)*b)*mix(1.,.35,rough)*.6)*envTint*envK; }
float shade(vec3 w,vec3 n){ vec4 s=SM*vec4(w+n*.02,1.); vec3 p=s.xyz*.5+.5; if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.)))) return 1.; p.z-=.0016; float r=0.,px=1.4/1536.;
  if(lite>0) return texture(tS,p); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) r+=texture(tS,vec3(p.xy+vec2(x,y)*px,p.z)); return r/9.; }
void main(){
  if(gone(W,L,M,Q.y)) discard;
  if(M==7){ o=vec4(0.,0.,0.,D); return; }
  vec3 n=normalize(N),V=normalize(eye-W); if(dot(n,V)<0.) n=-n;
  float heat=Q.x,frost=Q.z,glow=Q.w; vec3 alb,F0=vec3(.045); float rough=.4; vec3 em=vec3(0.); float metal=0.;
  float g1=texture(tN,L.xz*.55+L.y*.31).x,g2=texture(tN,L.zy*2.1+L.x*.7).y,g3=texture(tN,L.xy*6.3+L.z*3.1).z;
  if(M<=1){
    vec2 at=L.xz; vec3 top=pow(texture(tTop,at*uvT.xy+uvT.zw).rgb,vec3(2.2));
    int id=int(Q.w+.5); if(id==preId&&pre>0.){ vec3 p=pow(texture(tPre,at*uvP.xy+uvP.zw).rgb,vec3(2.2)); top=mix(top,p,pre); }
    bool sd=M==1||L.y<-.04,un=L.y<-.455; vec2 cu=L.xz-W0; float hu=max(abs(cu.x),abs(cu.x)*.5+abs(cu.y)*.8660254);
    if(un){ // Underneath: machined plates in rings, ribbed.
      alb=vec3(.050,.056,.078)*(.7+.6*g2)*(1.-.75*step(abs(hu-.262),.012)); F0=vec3(.20,.21,.26); rough=.42+.2*g3; metal=.75; }
    else if(sd){ alb=mix(vec3(.030,.034,.050),top*.35,.35); rough=.38; metal=.6; float ln=exp(-pow((L.y+.085)/.010,2.)); alb*=.8+.4*step(.5,fract(L.y*11.)); em+=(top*1.3+vec3(.02,.03,.05))*ln*real*.85; }
    else { float t1=texture(tN,at*.31).x,t2=texture(tN,at*1.9).y,t3=texture(tN,at*4.3).z; rough=mix(.27,.42,t1)+.03*(t3-.5);
      // The film's light: the printed colours go deeper, a machined frame runs round the edge.
      vec3 deep=top/(1.+.95*max(top.r,max(top.g,top.b)))*(.62+.5*t1)*(1.-.25*smoothstep(.5,.8,t2)*t3);
      vec2 ce=at-W0; float hx=max(abs(ce.x),abs(ce.x)*.5+abs(ce.y)*.8660254); float fr=smoothstep(.722,.728,hx); float gv=smoothstep(.010,.004,abs(hx-.722));
      rough=mix(rough,.44+.2*t2,fr); deep=mix(deep,vec3(.085,.092,.115)+top*.06,fr)*(1.-.8*gv); metal=fr*.8; F0=mix(F0,vec3(.34,.36,.42),fr); alb=mix(top,deep,real); }
    if(scorch.w>0.&&M==0){ float r=length(at-scorch.xy)/scorch.z; float b=smoothstep(1.15,.25,r+(g1-.5)*.9+(g3-.5)*.25)*scorch.w; alb*=1.-.90*b; rough=mix(rough,.85,b); float cr=1.-smoothstep(.0,.07,abs(g2-.5)); em+=hot(scorch.w*smoothstep(1.,.05,r+(g1-.5)*.6)*(.35+.65*cr)*heat*1.1,heatCol); }
    else em+=hot(heat*.5,heatCol);
    if(frostG>0.){ frost=max(frost,smoothstep(.0,.35,frostG-length(W.xz)*.42-(g1-.5)*.8-(g3-.5)*.2)); }
    // The sector's edge alight (Q.y - 8: how much, + 4 x how golden in fifteenths).
    if(Q.y>7.5){ float go=floor(Q.y*.25-2.),k=Q.y-8.-go*4.; vec3 ec=mix(edgeA,edgeB,go/15.); vec2 ce=L.xz-W0; float hx=max(abs(ce.x),abs(ce.x)*.5+abs(ce.y)*.8660254);
      float ln=un?exp(-pow((hx-.262)/.010,2.))*1.2+.02:sd?exp(-pow((L.y+.085)/.020,2.))*1.4+exp(-pow((L.y+.298)/.010,2.))*.8+.014:exp(-pow((hx-.722)/.008,2.))*1.6+exp(-abs(hx-.722)*26.)*.24+smoothstep(.45,.73,hx)*.035; em+=(ec+vec3(.25)*min(k,1.)*step(.9,ln))*ln*k*1.5*real; }
    glow=0.;
  } else if(M==9){ // Lamps let into a tile: they shine with its edge.
    alb=vec3(.02); float go=max(0.,floor(Q.y*.25-2.)),k=max(0.,Q.y-8.-go*4.); em+=mix(edgeA,edgeB,go/15.)*(.12+k*2.2);
  } else if(M==10){ // Liquid metal: a ball about its piece's middle, smooth whatever its sides.
    n=normalize(L+vec3(.05,.03,.04)*sin(L.zxy*9.+T*7.)); if(dot(n,V)<0.) n=normalize(n-V*dot(n,V)); alb=vec3(.02,.03,.04); F0=vec3(.62,.70,.78); rough=.10; metal=1.; float ri=1.-max(dot(n,V),0.); em+=mix(edgeA,vec3(.5,.2,1.),.5+.5*n.y)*(pow(ri,2.5)*1.3+.03);
  } else if(M==11){ // A small star: boiling grains, darker lanes, brighter in the middle (its light: veinCol).
    vec3 sn=normalize(L); if(dot(sn,V)<0.) sn=-sn; float gr=texture(tN,sn.xy*.9+vec2(T*.05,sn.z*.6)).x*.5+texture(tN,sn.zy*2.6+vec2(-T*.09,sn.x)).y*.35+texture(tN,sn.xz*6.1+vec2(T*.13,sn.y)).z*.15; float li=max(dot(sn,V),0.); alb=vec3(.02); em+=mix(vec3(1.,.22,.03),vec3(1.,.86,.55),smoothstep(.30,.66,gr))*(.35+2.6*pow(gr,2.)*2.2)*(.35+.75*li)*glow;
  } else if(M==8){
    // Ship's plating (E: its grey): plates in courses, a seam between them, no two the same shade.
    vec3 an=abs(normalize(N)); vec2 q=an.x>an.y&&an.x>an.z?L.zy:an.y>an.z?L.xz:L.xy; q*=vec2(9.,13.); q.x+=floor(q.y)*.37; vec2 ce=floor(q),fr=fract(q); float r1=h21(ce+7.); float sm=1.-smoothstep(.0,.05,min(min(fr.x,1.-fr.x)*1.0,min(fr.y,1.-fr.y)*.8));
    alb=vec3(.92,.96,1.06)*E*(.62+.5*r1)*(.75+.5*g1)*(1.-.6*sm); F0=vec3(.20,.21,.24); rough=.34+.3*g2+.1*r1; metal=.45; em+=hot(heat,heatCol); if(E>1.5){ alb=vec3(.02); em+=(E>2.5?vec3(.35,.75,1.):vec3(1.,.72,.42))*fract(E)*4.; }
  } else if(M==2||M==6){
    // The Omega: black glass-ceramic plates, veined with light.
    float pl=smoothstep(.35,.65,g1); alb=mix(vec3(.013,.012,.022),vec3(.034,.028,.050),pl)*(.75+.5*g3); rough=mix(.16,.38,pl)+.12*g2; F0=vec3(.09,.08,.12);
    if(M==6){ alb=vec3(.20,.17,.27); F0=vec3(.42,.38,.55); rough=.26+.2*g2; metal=.7; }
    float v1=abs(texture(tN,L.xy*.42+vec2(L.z*.42,.1)).y-.5+(g2-.5)*.10); float vein=exp(-v1*95.)+.22*exp(-v1*16.); float run=.55+.45*sin(L.y*9.-T*5.+g1*9.);
    if(M==2) em+=veinCol*vein*veins*run*1.6;
    float ck=exp(-E*42.)*1.8+exp(-E*13.)*.16; em+=mix(veinCol,vec3(1.),.35)*ck*crack*2.4;
    em+=hot(heat*(.62+.75*g1+.25*(g3-.5)),heatCol)*1.6;
  } else if(M==3){
    alb=vec3(.030,.022,.045)*(.6+g3); rough=.55; float ed=.5+g1; em+=hot(clamp(heat+crack*.35,0.,1.4)*(.45+.9*g2)*ed,heatCol)*1.5+veinCol*crack*.35*g2; 
  } else if(M==4){
    alb=mix(vec3(.15,.16,.19),vec3(.075,.08,.095),smoothstep(.45,.6,g1))*(.7+.5*g3); F0=vec3(.46,.48,.53); rough=.30+.28*g2; metal=.85; em+=hot(heat,heatCol);
  } else { alb=vec3(.02); em+=veinCol*glow*4.; }
  if(emerge>0.&&M>=2) em+=mix(veinCol,vec3(1.),.4)*exp(-max(W.y,0.)*13.)*emerge*4.;
  if(scanOn>0.&&M>=2) em+=scanCol*exp(-max(scan.w-dot(L,scan.xyz),0.)*16.)*scanOn*3.5;
  if(Q.y>0.&&Q.y<7.5&&M>=2) em+=mix(heatCol,vec3(1.),.3)*smoothstep(.16,.0,grainAt(L*1.6)-(Q.y*1.08-.04))*3.;
  if(frost>0.){ float cr=texture(tN,L.xz*1.7+L.y).z*.5+texture(tN,L.xz*4.3+L.y*3.7).x*.5; float k=clamp(frost*1.5-(1.-cr)*.6,0.,1.); float on=M<=1?.62:.9; k*=on; alb=mix(alb,(M<=1?vec3(.22,.40,.56):vec3(.09,.22,.36))*(.35+1.3*cr*cr),k); F0=mix(F0,vec3(.10),k); rough=mix(rough,.18+.5*cr*cr,k); em*=1.-.8*k; em+=vec3(.03,.17,.36)*k*((M<=1?.10:.25)+pow(1.-abs(dot(n,V)),2.)*1.5)*(.4+cr); metal*=1.-k; }
  float nv=max(dot(n,V),.02); vec3 fr=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
  vec3 dif=alb*(1.-metal*.7); vec3 c=vec3(0.);
  float ao=1.; if(M<=1){ vec2 q=W.xz-blob.xy; ao=1.-blob.w*exp(-dot(q,q)/(blob.z*blob.z)); if(n.y<.5) ao*=.45+.55*smoothstep(-.35,.0,L.y); }
  vec3 up=envAt(vec3(0.,1.,0.),1.)*(.5+.5*n.y)+envAt(n,1.)*.6; c+=dif*up*ao*1.3; c+=envAt(reflect(-V,n),rough)*fr*ao;
  float nl=dot(n,key); if(nl>0.&&real>0.){ float s=shade(W,n); vec3 h=normalize(key+V); float a=rough*rough,a2=a*a; float nh=max(dot(n,h),0.); float dd=nh*nh*(a2-1.)+1.; float sp=a2/(3.14*dd*dd)*.25/max(.1,mix(nl*nv,1.,.35)); c+=keyCol*s*nl*(dif*.9+fr*min(sp,7.)); }
  for(int i=0;i<5;i++){ if(lampP[i].w<=0.) continue; vec3 q=lampP[i].xyz-W; float d2=dot(q,q); vec3 l=q/sqrt(d2+1e-5); float k=max(0.,dot(n,l)*.88+.12); vec3 h=normalize(l+V); float sp=pow(max(dot(n,h),0.),mix(160.,8.,rough))*mix(3.,.4,rough); c+=lampC[i]*(dif*k+fr*sp*step(0.,dot(n,l)))/(d2+lampP[i].w); }
  c+=veinCol*rimK*pow(1.-nv,4.)*(M>=2&&M!=11?1.:0.);
  c+=em;
  // At the first and last moment the board is exactly the game's own picture.
  if(M==0&&real<1.) c=mix(alb,c,real);
  o=vec4(min(c,vec3(60.)),D); }`;

/** Gas in space: up to three balls of it, drawn small and looked through step by step. */
export const VOL_FS = `in vec2 uv; out vec4 o; uniform sampler3D tV; uniform sampler2D tD; uniform vec3 eye,cr,cd,cf,key,keyCol; uniform vec4 lens; uniform float T; uniform int nv,steps;
uniform vec4 vC[3],vA[3],vS[3]; uniform vec3 vT[3],vG[3]; ${COMMON}
// vC: centre, size; vA: how eaten away (0..1), heat, thickness, kind (0 fire, 1 mist lying low, 2 whirl); vS: stretch x y z, how it drifts up; vT: its glow; vG: its smoke.
void main(){ vec3 d=cf+cr*(uv.x*lens.x+lens.y)+cd*((1.-uv.y)*lens.z+lens.w); float dl=length(d); d/=dl; float far=texture(tD,uv).a*dl; vec3 sum=vec3(0.); float tr=1.; float jit=h21(gl_FragCoord.xy+fract(T*13.7)*97.);
  for(int i=0;i<nv;i++){ vec3 S=vS[i].xyz*vC[i].w; vec3 a=(eye-vC[i].xyz)/S,b=d/S; float A=dot(b,b),B=dot(a,b),C=dot(a,a)-1.; float q=B*B-A*C; if(q<=0.) continue; q=sqrt(q); float t0=max((-B-q)/A,0.),t1=min((-B+q)/A,far); if(t1<=t0) continue;
    float st=(t1-t0)/float(steps); float kind=vA[i].w; float seed=float(i)*.37+vS[i].w*.0;
    for(int k=0;k<steps;k++){ if(tr<.02) break; float t=t0+(float(k)+jit)*st; vec3 p=a+b*t; float r=length(p); vec3 w=p*S; vec3 np=w*.21;
      if(kind>1.5){ float an=2.2/(.25+r)+T*1.6; np.xz=mat2(cos(an),sin(an),-sin(an),cos(an))*np.xz; }
      np-=vec3(0.,vS[i].w,0.); np+=seed; float n=texture(tV,np).r*.55+texture(tV,np*2.6+.3).g*.30+texture(tV,np*6.1+.6).b*.15;
      float body; if(kind<.5) body=1.05-r-vA[i].x*.95+(n-.5)*(1.5+vA[i].x*.9); else if(kind<1.5) body=(1.-r)*.9-abs(p.y)*.9+(n-.52)*1.7-vA[i].x; else body=(1.-r)-abs(p.y)*(1.6)+(n-.5)*1.3-vA[i].x;
      float de=smoothstep(.0,.42,body)*smoothstep(1.,.78,r)*vA[i].z*(1.-smoothstep(.65,1.,vA[i].x)); if(de<.004) continue;
      float n2=texture(tV,np+key*.045).r*.55+texture(tV,(np+key*.045)*2.6+.3).g*.3+.075; float lit=clamp(.5+(n-n2)*4.5,.05,1.4);
      float h=clamp(vA[i].y*(.35+body*.9+(n-.5)*1.2),0.,1.5); vec3 e=hot(h,vT[i])*3.2+vG[i]*(keyCol*lit*.35+vec3(.02,.022,.035));
      float al=1.-exp(-de*st*6.); sum+=tr*al*e; tr*=1.-al; } }
  o=vec4(sum,1.-tr); }`;
/** The solids' picture with the gas laid over it; its depth stays for what comes after. */
export const MERGE_FS = `in vec2 uv; out vec4 o; uniform sampler2D t,v; void main(){ vec3 c=texture(t,uv).rgb; vec4 g=texture(v,uv); o=vec4(c*(1.-g.a)+g.rgb,1.); }`;

const SOFTLY = `uniform sampler2D tD; float near(float d,float soft){ return clamp((texelFetch(tD,ivec2(gl_FragCoord.xy),0).a-d)/soft,0.,1.); }`;
export const RIBBON_VS = `in vec3 pos; in vec4 st; in vec3 col; uniform mat4 VP; out vec4 S; out vec3 C; void main(){ S=st; C=col; gl_Position=VP*vec4(pos,1.); }`;
/** st: along, across (-1..1), kind, a number of its own. Kinds: 0 streak, 1 braided thread, 2 great beam, 3 arc, 4 cable of light. */
export const RIBBON_FS = `in vec4 S; in vec3 C; out vec4 o; uniform sampler2D tN; uniform float T; ${SOFTLY}
void main(){ float u=S.x,v=S.y; int k=int(S.z+.5); float e=max(0.,1.-v*v); vec3 c;
  if(k==0) c=C*(exp(-v*v*5.)*.5+exp(-v*v*40.)*1.2)*e;
  else if(k==1){ float n=texture(tN,vec2(u*.35-T*.45,S.w)).x; float w=.34*sin(u*5.3+T*4.6+S.w*40.); float s=exp(-pow((v-w)/.10,2.))+exp(-pow((v+w)/.10,2.)); float run=pow(.5+.5*sin(u*3.9-T*11.+S.w*60.),10.); c=C*(s*(.5+1.2*n)+exp(-v*v*90.)*(.6+3.*run)+exp(-v*v*6.)*.16*(.5+n))*e; }
  else if(k==2){ float n=texture(tN,vec2(u*.11-T*3.4,v*.16+.2)).x,n2=texture(tN,vec2(u*.26-T*6.1,v*.33+.6)).y; float a=abs(v); float core=exp(-pow(a/.10,2.)); float body=exp(-pow(a/(.20+.14*n),2.)); float sheath=exp(-pow(a/.46,2.)*1.5)*(.12+1.7*pow(n2,2.2));
    float s=0.; for(int i=0;i<3;i++){ float w=.52*sin(u*1.7-T*17.+float(i)*2.094)*(.7+.5*n); s+=exp(-pow((v-w)/.045,2.)); } c=(vec3(min(1.,max(C.r,max(C.g,C.b))*1.5))*core*6.+C*(body*3.+sheath*1.5+s*.9*(.4+n2)))*e; }
  else if(k==3) c=C*(exp(-v*v*120.)*4.+exp(-v*v*7.)*.30)*e;
  else { float n=texture(tN,vec2(u*.5-T*2.,.3+S.w)).x; c=C*(exp(-v*v*30.)*(.6+1.6*n)+exp(-v*v*4.)*.2)*e; }
  o=vec4(c*near(1./gl_FragCoord.w,.12),1.); }`;
export const DOT_VS = `in vec4 a; in vec4 b; uniform mat4 VP; uniform float H; out vec4 C; void main(){ C=b; gl_Position=VP*vec4(a.xyz,1.); float w=gl_Position.w; float s=a.w*2.*H/max(w,.01); gl_PointSize=clamp(s,1.5,460.); C.rgb*=min(1.,s*s/2.25)*smoothstep(.15,.8,w); }`;
export const DOT_FS = `in vec4 C; out vec4 o; ${SOFTLY} void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float e=1.-r; float g=mix(e*e*.6,exp(-r*22.)*2.2+exp(-r*5.)*.34*e,C.a); o=vec4(C.rgb*g*near(1./gl_FragCoord.w,mix(.35,.05,C.a)),1.); }`;
export const SMOKE_VS = `in vec4 a; in vec4 b; uniform mat4 VP; uniform float H; out vec3 C; flat out vec2 K; void main(){ C=b.rgb; K=vec2(floor(b.w),fract(b.w)); gl_Position=VP*vec4(a.xyz,1.); float w=gl_Position.w; gl_PointSize=clamp(a.w*2.*H/max(w,.01),1.,700.); K.y*=smoothstep(.4,1.6,w); }`;
export const SMOKE_FS = `in vec3 C; flat in vec2 K; out vec4 o; uniform sampler2D tN; ${SOFTLY}
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.) discard; float an=K.x*2.399; mat2 R=mat2(cos(an),sin(an),-sin(an),cos(an)); vec2 p=R*q; vec2 at=p*.17+vec2(fract(K.x*.618),fract(K.x*.377));
  float n=texture(tN,at).x*.6+texture(tN,at*2.9).y*.4, n2=texture(tN,at+vec2(-.03,.035)).x*.6+texture(tN,at*2.9+vec2(-.04,.05)).y*.4; float d=smoothstep(.0,.75,(1.-r)*1.25+(n-.52)*1.5-.05)*smoothstep(1.,.62,r)*K.y*near(1./gl_FragCoord.w,.3);
  float sh=clamp(.55+(n-n2)*3.2-q.y*.30,.12,1.5); float ho=max(C.r,max(C.g,C.b)); vec3 c=C*mix(sh,.55+1.1*n,clamp(ho*1.2,0.,1.)); o=vec4(c*d,d); }`;

export const PANEL_VS = `in vec3 pos; in vec4 st; in vec4 par; in vec3 col; uniform mat4 VP; out vec4 S; flat out vec4 P; out vec3 C; void main(){ S=st; P=par; C=col; gl_Position=VP*vec4(pos,1.); }`;
/**
 * S.xy: -1..1 over the panel. P: kind, two numbers, a seed. Kinds: 0 a ring (its radius, its width), 1 a
 * hexagonal lock (how closed, its turn), 2 a soft pool of light, 3 a wall of energy (how far built, its
 * strain), 4 a machine's ring of light (its width, how it runs), 5 a web of cracks (how far), 6 a sheet
 * of scanning light (its height of detail), 7 a whirling disc (inner edge, speed), 8 a cell of a shield (how
 * hard hit, how cracked).
 */
export const PANEL_FS = `in vec4 S; flat in vec4 P; in vec3 C; out vec4 o; uniform sampler2D tN; uniform float T; ${COMMON}${SOFTLY}
float hexd(vec2 p){ p=abs(p); return max(p.x,p.x*.5+p.y*.8660254); }
void main(){ vec2 q=S.xy; int k=int(P.x+.5); float r=length(q),a=atan(q.y,q.x); float g=0.; vec3 w=vec3(0.);
  if(k==0){ float n=texture(tN,vec2(a*.95493,r*.35-T*.2+P.w)).x,n2=texture(tN,vec2(a*3.8197+T*.1,r*1.3+P.w)).y; float x=(r-P.y)/P.z; float f=x>0.?exp(-x*x*6.):exp(-x*x*.55)*(.25+.9*n*n2*2.); g=f*(.45+.9*n2)+exp(-pow((r-P.y-.02*(n-.5))/(P.z*.16),2.))*1.6; g*=smoothstep(1.,.93,r); w=vec3(g*g*.15); }
  else if(k==1){ float c=cos(P.z),s=sin(P.z); q=mat2(c,s,-s,c)*q; float h=hexd(q); float R=mix(.98,.66,P.y); float seg=abs(fract(a*.95493+P.z*.95493+.0)-.5); float ln=exp(-pow((h-R)/.012,2.))*smoothstep(.10,.16,seg)*1.5; float tick=exp(-pow((h-R-.055)/.02,2.))*step(.42,seg); float in1=exp(-pow((h-R*.86)/.005,2.))*.5*step(.5,fract(a*7.6394+T*.8)); float gl=exp(-pow((h-R)/.06,2.))*.22; g=ln+tick*1.3+in1+gl; w=vec3(ln*.35); }
  else if(k==2){ g=pow(max(0.,1.-r),2.)*(.6+.4*P.y); }
  else if(k==3){ float n=texture(tN,vec2(q.x*.5+P.w,q.y*.5-T*.55)).x,n2=texture(tN,vec2(q.x*1.3-T*.2,q.y*1.1-T*.9+P.w)).y; float y=q.y*.5+.5; float fr=smoothstep(P.y+.02,P.y-.05,y+(n-.5)*.18); float ed=exp(-pow((y-P.y)/.035,2.)); vec2 e=1.-abs(q); float rim=exp(-e.x*26.)+exp(-e.y*26.)*.7; vec2 hx=vec2(q.x*5.,q.y*6.); vec2 hi=abs(fract(hx+vec2(0.,step(1.,mod(floor(hx.x),2.))*.5))-.5); float cell=smoothstep(.40,.5,max(hi.x,hi.y));
    g=fr*(.10+.55*pow(n,2.)*(.4+n2)+rim*1.1+cell*.28*(.4+n2)+P.z*n2*1.2)+ed*1.6*step(P.y,.99); w=vec3(rim*fr*.4+ed*.3); }
  else if(k==4){ float n=texture(tN,vec2(a*.95493*2.+P.z,.3+P.w)).x; float x=(r-.80)/P.y; g=exp(-x*x)*(.5+1.6*n)+exp(-pow(x*4.,2.))*1.6+exp(-pow((r-.64)/.012,2.))*.5*step(.35,fract(a*3.8197+P.z*2.)); g*=smoothstep(1.,.95,r); w=vec3(exp(-pow(x*4.,2.))*.5); }
  else if(k==5){ float n=texture(tN,q*.33+P.w).y,n2=texture(tN,q*.95+P.w*2.).x; float an=abs(fract(a*1.1141+(n-.5)*1.1)-.5); float ln=exp(-an*r*80.)+.8*exp(-abs(n2-.5)*90.)*smoothstep(.05,.3,r); g=ln*smoothstep(P.y,P.y-.35,r+(n-.5)*.3)*(1.2-r*.6); w=vec3(g*.2); }
  else if(k==6){ float n=texture(tN,vec2(q.x*.8+P.w,T*.35)).x; float e=exp(-pow(q.y*3.2,2.)); vec2 gq=abs(fract(q*vec2(11.,11.))-.5); float gr=smoothstep(.44,.5,max(gq.x,gq.y)); float d=smoothstep(1.,.86,hexd(q)); float bd=exp(-pow((hexd(q)-.93)/.018,2.)); g=d*(.10+gr*.35+.25*n)+bd*1.6; w=vec3(bd*.4); }
  else if(k==8){ float h=hexd(q); float n=texture(tN,q*.21+vec2(P.w,T*.13)).x,n2=texture(tN,q*.6+vec2(-T*.21,P.w)).y; float rim=exp(-pow((h-.86)/.045,2.)); float d=smoothstep(.93,.87,h); g=d*(.03+.16*pow(h,4.)+.30*n*n2)+rim*(.35+.5*n)+P.y*d*(.5+1.5*exp(-r*r*3.)+n2)+P.z*exp(-pow(abs(fract(a*.95493+n*.6)-.5)*r/.03,2.))*d; w=vec3(P.y*d*.35); }
  else if(k==9){ // A curtain of aurora: q.y up, P.y how far along it (it goes on from panel to panel), P.z its half length.
    float u=P.y+q.x*P.z; float y=q.y*.5+.5; float n=texture(tN,vec2(u*.055+T*.012,.13+P.w)).x,n2=texture(tN,vec2(u*.31-T*.05,.41+P.w)).y,n3=texture(tN,vec2(u*1.35+T*.09,y*.05+P.w)).z; float ray=pow(n2,2.2)*1.9+pow(n3,3.)*1.6; float top=.35+.65*n; float up=smoothstep(0.,.045,y)*pow(max(0.,1.-y/(top+.15)),1.55); float foot=exp(-pow((y-.05)/.035,2.));
    g=1.; w=vec3(0.); vec3 lo=vec3(.10,.95,.80),mi=vec3(.16,.36,1.),hi=vec3(.62,.12,.85); vec3 col=mix(mix(lo,mi,smoothstep(.02,.42,y)),hi,smoothstep(.35,.85,y)); float wr=clamp((C.r/max(C.g,.01)-1.)*.5,0.,1.); col=mix(col,mix(vec3(1.05,.62,.20),vec3(1.,.30,.16),smoothstep(.05,.8,y)),wr); o=vec4(col*C.g*(up*(.22+ray)*(.4+n)+foot*(.5+1.6*n3)*.8)*near(1./gl_FragCoord.w,.3),1.); return; }
  else { float sp=T*P.z; float an=a+3.4/(r+.12)-sp; float n=texture(tN,vec2(an*.15915*2.,r*1.1)).x,n2=texture(tN,vec2(an*.15915*6.,r*3.1+.4)).y; float b=smoothstep(P.y,P.y+.06,r)*smoothstep(1.,.45,r); g=b*(.12+1.6*pow(n,2.)*(.5+n2))*(.25+pow(P.y/max(r,.01),1.8)*2.2)*(1.+.65*sin(a+.6)); w=vec3(pow(P.y/max(r,.01),4.)*b*(n+.2)*1.2); }
  o=vec4((C*g+w*dot(C,vec3(.34)))*near(1./gl_FragCoord.w,.06),1.); }`;

/** The finished picture: spill, streaks and rays, the wave and the black hole bending it, film tone. `real` 0: the game's own colours. */
export const FINAL_FS = `
in vec2 uv; out vec4 o; uniform sampler2D t,b1,gw; uniform vec2 res,eyeUV; uniform vec3 flashCol,tint; uniform vec4 hole; uniform float flash,shake,open,ripple,rippleK,vig,real,cold;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 film(vec3 x){ x*=.82; const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
void main(){
  vec2 as=vec2(res.x/res.y,1.); vec2 p=uv; vec2 q=(uv-eyeUV)*as; float ql=length(q);
  if(rippleK>0.){ float x=(ql-ripple)/(.05+.12*ripple); p-=q/as/max(ql,.01)*x*exp(-x*x)*.05*rippleK; }
  float ph=0.; if(hole.z>0.){ vec2 h=(uv-hole.xy)*as; float l=length(h); if(l>hole.z){ p-=h/l*(hole.z*hole.z*1.5/l)*hole.w*smoothstep(hole.z*9.,hole.z*2.,l)/as; ph=exp(-pow((l-hole.z*1.06)/(hole.z*.045),2.))*hole.w; } }
  vec2 c=uv-.5; float r2=dot(c,c); vec2 ab=(c*r2*(.0045+.03*shake)+(rippleK>0.?(uv-p)*.18:vec2(0.)))*real;
  vec3 x0=texture(t,uv).rgb; vec3 x=vec3(texture(t,p-ab).r,texture(t,p).g,texture(t,p+ab).b);
  x+=texture(b1,p).rgb*.17+texture(gw,p).rgb; x+=ph*tint*5.;
  x*=1.-vig*smoothstep(.10,.62,r2);
  x+=flashCol*flash*(.02+1.7*exp(-ql*3.2)+1.2*flash*flash*exp(-ql*1.4));
  x=mix(x,dot(x,vec3(.3,.55,.15))*vec3(.86,.98,1.12),cold);
  x=film(x*open); x=mix(clamp(x0,0.,1.),x,real); x=pow(x,vec3(1./2.2));
  x+=(h1(gl_FragCoord.xy)-.5)/255.;
  o=vec4(x,1.); }`;
