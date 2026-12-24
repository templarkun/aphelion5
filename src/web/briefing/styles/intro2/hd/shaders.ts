/**
 * Style "intro2", the high-detail film: the programs the graphics card runs. The planet's ground
 * and cloud are painted once (GROUND_FS) and looked up each frame; the hull's plating is worked
 * out per point; the drives' flames are glowing gas looked through step by step.
 * Lengths of the planet are in planet radii, of the ship in ship units. Looks only.
 */

const NOISE = `
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z)*2.-1.; }
const mat3 ROT=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fbm(vec3 p,int o){ float v=0.,a=.5; for(int i=0;i<o;i++){ v+=a*n3(p); p=ROT*p*2.03+1.7; a*=.5; } return v; }
`;

export const QUAD_VS = `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

/** The piece of the globe that is painted: along the track (LON) and across it (LAT), degrees. */
export const LON0 = -8;
export const LON1 = 40;
export const LAT0 = -34;
export const LAT1 = 34;

/** Two pictures at once: the ground's colour + lava; cloud, height, night glow. */
export const GROUND_FS = `
in vec2 uv; layout(location=0) out vec4 A; layout(location=1) out vec4 B;
${NOISE}
vec3 globe(vec2 ll){ ll=radians(ll); return vec3(cos(ll.y)*cos(ll.x),sin(ll.y),cos(ll.y)*sin(ll.x)); }
vec3 whirl(vec3 p,vec2 at,float s,float k){ vec3 c=globe(at); float d=length(p-c); float a=k*exp(-d*d/(s*s)); float ca=cos(a),sa=sin(a); return p*ca+cross(c,p)*sa+c*dot(c,p)*(1.-ca); }
void main(){
  vec3 p=globe(vec2(mix(${LON0}.,${LON1}.,uv.x),mix(${LAT0}.,${LAT1}.,uv.y)));
  // Land: basins, plains, ranges.
  vec3 w=p+.05*vec3(fbm(p*7.+3.,3),fbm(p*7.+19.,3),fbm(p*7.+41.,3));
  float h=fbm(w*6.+11.3,8);
  float ridge=1.-abs(n3(w*21.+5.)); ridge*=ridge; float ridge2=1.-abs(n3(w*47.+9.)); 
  float hills=smoothstep(-.05,.3,h);
  h+=hills*(.13*ridge+.07*ridge2*ridge2)-.05;
  vec3 c=mix(vec3(.030,.036,.055),vec3(.075,.070,.080),smoothstep(-.4,-.08,h));
  c=mix(c,vec3(.36,.215,.115),smoothstep(-.08,.0,h));
  c=mix(c,vec3(.30,.125,.060),smoothstep(.02,.14,h));
  c=mix(c,vec3(.145,.065,.050),smoothstep(.14,.27,h));
  c=mix(c,vec3(.42,.36,.33),smoothstep(.30,.46,h));
  c*=.78+.5*(fbm(p*90.,4)+.3);
  // Rifts of lava: thin branching cracks in a few regions, on the low ground.
  float region=smoothstep(-.10,.16,fbm(p*4.2+vec3(7.3,1.9,4.4),3));
  vec3 q=p+.012*vec3(fbm(p*38.,3),fbm(p*38.+9.,3),fbm(p*38.+21.,3));
  float r1=1.-abs(n3(q*19.+31.5)), r2=1.-abs(n3(q*44.+3.5)), r3=1.-abs(n3(q*96.+13.5));
  float crack=pow(r1,60.)+.55*pow(r2,44.)*smoothstep(.55,.95,r1)+.35*pow(r3,30.)*smoothstep(.75,.98,r1);
  float halo=pow(r1,9.)*.10;
  float lava=region*clamp(crack+halo,0.,1.);
  // Cloud: pulled along the wind, curled round a few storms.
  vec3 s=whirl(p,vec2(17.,11.),.07,1.5); s=whirl(s,vec2(25.,-9.),.075,-1.3); s=whirl(s,vec2(8.,-15.),.06,1.4); s=whirl(s,vec2(29.,19.),.06,1.2);
  float sw=n3(s*5.+20.);
  vec3 cp=vec3(s.x*7.,s.y*15.,s.z*7.)+vec3(sw*.9,sw*.5,0.);
  float base=fbm(cp+9.,5); vec3 cw=s*30.+2.2*vec3(fbm(s*24.,3),fbm(s*24.+7.,3),0.);
  float cl=smoothstep(.02,.36,base+.44*fbm(vec3(cw.x,cw.y*1.7,cw.z),6)+.03);
  float wisps=smoothstep(.05,.5,fbm(vec3(s.x*16.,s.y*46.,s.z*16.)+31.,5))*.35;
  cl=clamp(cl+wisps*(1.-cl),0.,1.);
  A=vec4(sqrt(clamp(c,0.,1.)),sqrt(lava));
  B=vec4(cl,clamp(h*.9+.5,0.,1.),region*pow(r1,3.)*.5,1.);
}`;

/** Space, sun, planet and its air, for every point of the picture. */
export const SKY_FS = `
in vec2 uv; out vec4 o;
uniform sampler2D tA,tB,tN; uniform mat3 cam; uniform vec4 lens; // lens: x,y scale and shift of the picture
uniform vec3 Pc,sunD,dayD,e1,e2,e3; uniform float T,drift,px,cosA; uniform int lite; // lite: a slow graphics card, fewer steps where it hardly shows
${NOISE}
vec3 airCol(float day,float high,out float lit){
  float warm=smoothstep(-.2,-.02,day), white=smoothstep(-.02,.26,day);
  vec3 c=mix(mix(vec3(.10,.11,.42),vec3(1.,.40,.10),warm),vec3(.62,.80,1.),white);
  c=mix(c,vec3(.10,.36,1.),high); lit=smoothstep(-.17,.10,day); return c; }
vec3 stars(vec3 d){
  vec3 s=vec3(0.);
  for(int k=0;k<2;k++){ float g=k==0?150.:330.; vec3 a=abs(d); vec2 q=a.x>a.y&&a.x>a.z?d.yz/d.x:a.y>a.z?d.xz/d.y:d.xy/d.z; q=q*g+float(k)*37.; vec2 i=floor(q); float r=h21(i+3.1);
    if(r>.955){ vec2 c=vec2(h21(i+7.),h21(i+17.))*.6+.2; float w=max(px*g*.9,.05); float l=length(fract(q)-c); float m=pow(h21(i+29.),6.)*4.+.12; float tw=.8+.2*sin(T*(1.+3.*r)+r*90.);
      s+=mix(vec3(.72,.84,1.),vec3(1.,.86,.68),step(.72,h21(i+41.)))*m*tw*exp(-l*l/(w*w))*(k==0?1.:.5); } }
  float band=exp(-pow(dot(d,normalize(vec3(.42,-.55,.72))),2.)*9.); float f=fbm(d*3.2+4.,lite>0?2:5); float f2=fbm(d*7.+11.,lite>0?2:4);
  s+=band*(vec3(.014,.030,.075)*(1.+1.9*f)+vec3(.030,.012,.045)*max(0.,f2+.15)); return s; }
void main(){
  vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.));
  float dist2=dot(Pc,Pc); float b=dot(d,Pc); float disc=b*b-(dist2-1.);
  float hgt=sqrt(max(0.,dist2-b*b))-1.; if(b<0.) hgt=9.;
  float toSun=max(0.,dot(d,sunD));
  vec3 sky=vec3(0.),land=vec3(0.);
  float edge=clamp(hgt/(px*1.4)+.5,0.,1.); if(b<0.) edge=1.;
  if(edge>0.){
    float hh=max(0.,hgt); vec3 q=normalize(d*b-Pc); float day=dot(q,dayD),lit; vec3 c=airCol(day,smoothstep(.001,.026,hh),lit);
    c=mix(c,vec3(1.,.66,.34),.9*pow(toSun,60.));
    float fwd=1.+2.2*pow(toSun,40.);
    float thin=.95*exp(-hh/.0030)+.24*exp(-hh/.0095)+.03*exp(-hh/.04);
    float haze=.05*exp(-pow((hh-.0125)/.0022,2.)); // a thin high layer of the air
    sky+=c*lit*fwd*(thin+haze)*1.15+vec3(.012,.055,.085)*exp(-hh/.007);
    float dim=1.-.9*clamp(lit*thin*1.6,0.,1.);
    sky+=stars(d)*dim*(1.-.8*pow(toSun,6.));
    // The sun: a hard white disc, its corona, and a wide soft glow.
    float a=acos(min(1.,dot(d,sunD)));
    float cut=smoothstep(-.002,.004,hgt);
    sky+=cut*(vec3(1.,.90,.74)*60.*smoothstep(.0148,.0128,a)+vec3(1.,.62,.28)*(.9*exp(-a/.018)+.20*exp(-a/.075)+.028*exp(-a/.3)));
  }
  if(edge<1.){
    float t=b-sqrt(max(0.,disc)); vec3 n=normalize(d*t-Pc); float mu=clamp(-dot(d,n),0.,1.); float day=dot(n,dayD);
    float lat=degrees(asin(clamp(dot(n,e1),-1.,1.))), lon=degrees(atan(dot(n,e3),dot(n,e2)))+drift*T;
    vec2 g=vec2((lon-(${LON0}.))/${LON1 - LON0}.,(lat-(${LAT0}.))/${LAT1 - LAT0}.);
    // Which way the sun lies over the ground there, in the picture's own measure.
    vec3 eo=normalize(cross(e1,n)); eo*=sign(dot(eo,e3)+1e-5); vec3 ea=cross(n,eo); ea*=sign(dot(ea,e1)+1e-5);
    vec2 sd=vec2(dot(dayD,eo)/${LON1 - LON0}.,dot(dayD,ea)/${LAT1 - LAT0}.); 
    vec2 dx=dFdx(g),dy=dFdy(g);
    vec4 a=textureGrad(tA,g,dx,dy),m=textureGrad(tB,g,dx,dy);
    vec2 nq=vec2(lon,lat)*2.3; float near=clamp(1.-length(vec4(dFdx(nq),dFdy(nq)))*5.,0.,1.);
    vec4 fine=texture(tN,nq*.21); vec4 fine2=texture(tN,nq*.93+.3); float fd=((fine.x-.5)*.7+(fine2.y-.5)*.5)*near;
    float cloud=clamp(m.x+fd*1.1*smoothstep(.02,.4,m.x)*(1.3-m.x),0.,1.);
    float low=1.-smoothstep(.1,.45,day); // long shadows when the sun is low
    float shade=0.; int m3=lite>0?2:3; for(int i=1;i<=m3;i++) shade+=textureLod(tB,g+sd*(.35+.35*low)*float(i)*3./float(m3),1.).x; shade/=float(m3);
    float relief=textureGrad(tB,g+sd*.12,dx,dy).y-m.y;
    float bump=textureGrad(tB,g+sd*.30,dx,dy).x-m.x;
    vec3 alb=a.rgb*a.rgb*(1.+fd*1.4);
    float sl=smoothstep(-.05,.30,day); float hi=smoothstep(.0,.34,day);
    vec3 light=sl*vec3(2.3,mix(.72,2.1,hi),mix(.26,1.95,hi));
    vec3 star=vec3(.018,.027,.050);
    vec3 grd=alb*(light*clamp(1.-relief*7.,.15,2.2)*(1.-.75*shade)+star*2.2);
    vec3 top=vec3(.86,.85,.86)*(light*clamp(.80-bump*1.5,.16,1.7)+star*.85);
    top*=mix(1.,.72,smoothstep(.55,1.,m.x)*(.5+fine.y));
    land=mix(grd,top,smoothstep(.02,.95,cloud));
    float night=1.-smoothstep(-.12,.06,day);
    float lv=a.a*a.a*(.75+.5*fine2.x); float pulse=.8+.2*sin(T*1.3+lon*3.+lat*5.);
    vec3 glow=vec3(3.4,.62,.07)*lv*1.5+vec3(4.,2.0,.5)*lv*lv*lv*2.2+vec3(.13,.022,.004)*m.z;
    land+=glow*pulse*night*(1.-.86*cloud);
    // Far lightning inside the night clouds.
    vec2 cell=floor(vec2(lon,lat)/3.); float beat=floor(T*2.2+h21(cell)*9.); float hit=step(.975,h21(cell+beat*1.7)); vec2 at=(cell+.3+.4*vec2(h21(cell+beat),h21(cell-beat)))*3.;
    land+=vec3(.45,.6,1.)*hit*night*cloud*exp(-dot(vec2(lon,lat)-at,vec2(lon,lat)-at)*2.2)*.9*fract(-T*2.2-h21(cell)*9.+100.);
    float ed=pow(1.-mu,4.6),lit; vec3 c=airCol(day,.5*(1.-ed),lit); float fwd=1.+2.2*pow(toSun,40.);
    c=mix(c,vec3(1.,.66,.34),.9*pow(toSun,60.));
    float veil=lit*(.02+.88*ed);
    land=land*(1.-.72*veil)+c*veil*fwd*1.1+vec3(.010,.045,.075)*pow(1.-mu,5.);
  }
  o=vec4(mix(land,sky,edge),1.);
}`;

export const HULL_ATTRIBS = ["pos", "nrm", "suv", "ssz", "col", "ms"];
export const HULL_VS = `
in vec3 pos,nrm; in vec2 suv,ssz; in vec3 col; in vec2 ms;
uniform mat4 VP,M,SM; uniform vec4 spin; // spin: x, z, cos, sin
out vec3 P,N,W,C; out vec2 S; flat out vec2 Z; flat out vec2 K; out vec4 L; out float far;
void main(){ vec3 p=pos,n=nrm;
  if(spin.w!=0.||spin.z!=1.){ vec2 q=p.xz-spin.xy; p.x=spin.x+q.x*spin.z+q.y*spin.w; p.z=spin.y-q.x*spin.w+q.y*spin.z; n=vec3(n.x*spin.z+n.z*spin.w,n.y,-n.x*spin.w+n.z*spin.z); }
  P=p; N=n; C=col; S=suv; Z=ssz; K=ms; vec4 w=M*vec4(p,1.); W=w.xyz; L=SM*vec4(p,1.); gl_Position=VP*w; far=gl_Position.w; }`;
export const SHADOW_VS = `in vec3 pos; uniform mat4 SM; void main(){ gl_Position=SM*vec4(pos,1.); }`;
export const SHADOW_FS = `void main(){}`;

/** What a plate mirrors in the intro: space and the planet. */
const SPACE_PLANET = `vec3 space(vec3 d,float rough){ // what a plate mirrors: dark space, the lit edge of the planet, the dark ground
  float up=-dot(d,down); float band=exp(-pow((up+.10)/(.10+.35*rough),2.)); float s=max(0.,dot(d,horizon)*.5+.5);
  return mix(vec3(.004,.008,.018),vec3(.05,.028,.022),smoothstep(.1,-.5,up))+band*mix(vec3(.03,.10,.22),vec3(1.25,.62,.32),pow(s,3.))*(1.-.55*rough); }
`;
/**
 * The hull: everything is worked out in the ship's own frame (P, N; the sun and the eye brought into it).
 * `space` says what lies round the ship (a function `vec3 space(vec3 d,float rough)`), `more` adds light
 * of its own, `grime` is how strongly dirt darkens the plates: the outros put her in other places
 * (outro/hd/kit.ts).
 */
export const hullFs = (space: string, more = "", grime = ".42") => `
in vec3 P,N,W,C; in vec2 S; flat in vec2 Z; flat in vec2 K; in vec4 L; in float far; out vec4 o;
uniform vec3 eye,sun,sunCol,horizon,down,fill,fillCol; uniform vec4 noz[6]; uniform float power,T,ao1,fade; uniform int lite; uniform vec3 haze;
uniform highp sampler3D vox; uniform highp sampler2DShadow shad; uniform sampler2D tN,tM; uniform vec3 vmin,vsize;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// Plates laid in courses: distance to the nearest join, a number for the plate, and which way the join lies.
vec4 plates(vec2 p,vec2 c,float seed){ float row=floor(p.y/c.y); float r=h1(vec2(row,seed*91.)); float w=c.x*(.7+.9*r); float x=p.x/w+r*7.; float i=floor(x);
  float split=.3+.4*h1(vec2(i,row+seed*13.)); float f=fract(x); bool two=h1(vec2(i+3.,row-seed*7.))>.5; float a=0.,b=1.; if(two){ if(f<split) b=split; else { a=split; i+=.5; } }
  float dx=min(f-a,b-f)*w, sx=f-a<b-f?1.:-1.; float fy=fract(p.y/c.y); float dy=min(fy,1.-fy)*c.y, sy=fy<.5?1.:-1.;
  float id=h1(vec2(i*1.7+row*3.1,row+seed*57.)); return dx<dy?vec4(dx,id,sx,0.):vec4(dy,id,0.,sy); }
float occ(vec3 p,float l){ vec3 q=(p-vmin)/vsize; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 0.; return textureLod(vox,q,l).r; }
float open(vec3 p,vec3 d){ float a=1.; a*=1.-.75*occ(p+d*.17,.6); a*=1.-.75*occ(p+d*.36,1.4); a*=1.-.8*occ(p+d*.75,2.3); a*=1.-.85*occ(p+d*1.5,3.2); return a; }
${space}void main(){
  int mat=int(K.x+.5); vec3 n=normalize(N); vec3 V=normalize(eye-P);
  if(mat==1){ float mu=1.; if(max(Z.x,Z.y)>.45){ float al=Z.x>Z.y?S.x:S.y,ac=Z.x>Z.y?S.y/Z.y:S.x/Z.x; float f=abs(fract(al/.135)-.5); mu=mix(1.,smoothstep(.47,.42,f)*(.55+.6*h1(vec2(floor(al/.135),K.y*50.)))*(.45+.9*ac),clamp(.06/max(fwidth(al),1e-5)*.2,0.,1.)); } o=vec4(C*mu*fade,1.); return; }
  if(mat==5){ float m=texture(tM,S).a; float worn=texture(tN,P.xy*.9).x; if(m*smoothstep(.25,.5,worn+.12)<.5) discard; }
  if(dot(n,V)<0.) n=-n;
  vec3 alb=C; float rough=.5,metal=.55,cav=1.; float pxw=max(fwidth(P.x)+fwidth(P.y)+fwidth(P.z),1e-5)*.6;
  // Directions along the side, from how S runs over the picture.
  vec3 dpx=dFdx(P),dpy=dFdy(P); vec2 dsx=dFdx(S),dsy=dFdy(S); float det=dsx.x*dsy.y-dsx.y*dsy.x; vec3 Tn=vec3(1.,0.,0.),Bn=vec3(0.,0.,1.);
  if(abs(det)>1e-12){ Tn=normalize((dpx*dsy.y-dpy*dsx.y)/det+1e-9); Bn=normalize((dpy*dsx.x-dpx*dsy.x)/det+1e-9); }
  vec4 gr=texture(tN,S*.35+K.y*3.), gr2=texture(tN,vec2(S.x*.12,S.y*1.7)+K.y);
  if(mat==0||mat==6){
    vec2 tilt=vec2(0.);
    if(mat==0){
      float lw=.0052; vec4 a=plates(S,vec2(.42,.23),K.y); float vis=clamp(lw*2.2/pxw,0.,1.);
      float j=1.-smoothstep(lw*.5,lw*.5+max(pxw,lw*.6),a.x); cav*=1.-.62*j*vis; tilt+=a.zw*-.30*(smoothstep(lw*3.,lw,a.x))*vis;
      alb*=.72+.52*a.y; rough+=.26*(h1(vec2(a.y,3.))-.5); 
      if(h1(vec2(a.y,9.))>.45){ vec4 b=plates(S+a.y*3.,vec2(.13,.078),a.y); float v2=clamp(lw*1.3/pxw,0.,1.); float j2=1.-smoothstep(lw*.25,lw*.25+max(pxw,lw*.4),b.x); cav*=1.-.40*j2*v2; tilt+=b.zw*-.18*smoothstep(lw*2.,lw*.6,b.x)*v2; alb*=mix(1.,.86+.28*b.y,v2); rough+=.16*(b.y-.5)*v2; }
      // Worn, brighter metal along the edges of the side.
      if(Z.x>0.){ vec2 e=min(S,Z-S); float ed=min(e.x,e.y); float bev=smoothstep(.022,.0,ed)*clamp(.03/pxw,0.,1.); tilt+=(e.x<e.y?vec2(S.x<e.x+1e-4?-1.:1.,0.):vec2(0.,S.y<e.y+1e-4?-1.:1.))*bev*.8; alb=mix(alb,vec3(.34,.34,.35),bev*.5*smoothstep(.35,.7,gr.y)); }
    }
    float dirt=smoothstep(.35,.8,gr2.x*.6+gr.y*.5); alb*=1.-${grime}*dirt; rough=clamp(rough+.18*(gr.x-.5)+.1*dirt,.24,.85);
    n=normalize(n+Tn*tilt.x+Bn*tilt.y);
  } else if(mat==2){ metal=.95; rough=.34+.2*(gr.x-.5); float burnt=smoothstep(-8.6,-9.1,P.x); alb=mix(alb,mix(vec3(.16,.09,.07),vec3(.07,.09,.17),smoothstep(.3,.8,fract(S.x*2.))),.7*burnt); }
  else if(mat==4){ metal=.2; rough=.75; float ribs=smoothstep(.35,.6,abs(fract(S.x*14.)-.5)*2.); alb*=mix(1.,.45+1.2*ribs,clamp(.03/pxw,0.,1.)); }
  else if(mat==5){ alb=C*.8; metal=0.; rough=.6; }
  if(mat==3){ // inside a drive
    float k=C.x; float ringy=.93+.07*smoothstep(.1,.4,abs(fract(k*17.)-.5)); float vane=C.y>0.?.65+.35*step(.32,abs(fract(S.y*.5)-.5)*2.):1.;
    vec3 hot=mix(vec3(.05,.35,1.),vec3(.75,1.,1.15),smoothstep(.2,1.,k*min(1.3,power)));
    vec3 idle=vec3(1.,.20,.025)*(.03+pow(k,5.)*(C.y>0.?2.2*(1.1-C.y):1.))*.9*(1.-min(1.,power));
    float pp=power*power/(power+.25);
    o=vec4((hot*pp*(.12+4.2*pow(k,2.2))*ringy*vane+idle*vane*ringy+vec3(.010,.012,.016)*(1.-k))*fade,1.); return; }
  float ao=1.; if(ao1>0.&&lite>0){ vec3 q=P+n*.05; ao=.46*open(q,n)+.27*(open(q,normalize(n+Bn*.9))+open(q,normalize(n-Bn*.9))); } else if(ao1>0.){ vec3 q=P+n*.05; ao=.40*open(q,n)+.15*(open(q,normalize(n+Tn*.9))+open(q,normalize(n-Tn*.9))+open(q,normalize(n+Bn*.9))+open(q,normalize(n-Bn*.9))); ao=mix(1.,ao,ao1); }
  // The sun, with soft-edged shadows.
  float sh=1.; if(ao1>0.){ vec3 l=L.xyz*.5+.5; float r=6.28*h1(gl_FragCoord.xy); vec2 rr=vec2(cos(r),sin(r))/2048.*1.7; float bias=.0012; sh=0.; vec2 k[4]=vec2[4](rr,-rr,rr.yx*vec2(-1.,1.)*.6,rr.yx*vec2(1.,-1.)*.6); for(int i=0;i<4;i++) sh+=texture(shad,vec3(l.xy+k[i],l.z-bias)); sh*=.25; }
  vec3 F0=mix(vec3(.04),alb*1.6+.05,metal); vec3 dif=alb*(1.-.6*metal); float al=rough*rough;
  float nv=max(dot(n,V),.05); vec3 c=vec3(0.);
  float nl=max(dot(n,sun),0.); vec3 H=normalize(sun+V); float nh=max(dot(n,H),0.),vh=max(dot(V,H),0.); float dd=nh*nh*(al*al-1.)+1.; float D=al*al/(3.14159*dd*dd); float G=.25/mix(nl*nv*2.+.02,nl+nv,al); vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
  c+=sunCol*sh*nl*(dif+min(D*G*4.,3.5)*F);
  // The planet and space all round, and a faint cool light from the camera's side.
  vec3 rf=reflect(-V,n); vec3 Fe=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
  c+=dif*space(n,1.)*ao*1.15+Fe*space(rf,rough)*mix(ao,1.,.15)*1.5;
  c+=fillCol*dif*max(0.,dot(n,fill))*ao;
  // The drives light the stern, the fins and everything that looks their way.
  for(int i=0;i<6;i++){ vec3 q=noz[i].xyz-vec3(noz[i].w*2.2,0.,0.)-P; float d2=dot(q,q); vec3 l=q/sqrt(d2); float r=noz[i].w; float nd=max(0.,dot(n,l)*.85+.15); vec3 h2=normalize(l+V); float sp=pow(max(dot(n,h2),0.),mix(90.,14.,rough));
    c+=vec3(.10,.46,1.)*power*r*r*(nd*(dif*22.+.10)+sp*F0*20.)*ao/(d2+.35*r); }
${more}  c*=cav; c=mix(c,haze,clamp((far-14.)/70.,0.,.16));
  o=vec4(c*fade,1.);
}`;
export const HULL_FS = hullFs(SPACE_PLANET);

/** One drive's flame: a card along its axis, looked through step by step. */
export const FLAME_VS = `
uniform mat4 VP,M; uniform vec4 nz; uniform vec3 eye; uniform float len; out vec3 P;
void main(){ vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); float r=nz.w; vec3 a=nz.xyz+vec3(r*1.2,0.,0.),b=nz.xyz-vec3(len*r+r,0.,0.); vec3 m=mix(a,b,c.x); vec3 ax=vec3(-1.,0.,0.);
  vec3 v=normalize(eye-m); vec3 s=normalize(cross(ax,v)); vec3 k=normalize(cross(s,v)); // k: along the axis as the eye sees it
  m+=s*(c.y*2.-1.)*r*3.4+k*(c.x*2.-1.)*r*2.*sign(dot(k,ax)); P=m; gl_Position=VP*(M*vec4(m,1.)); }`;
export const FLAME_FS = `
in vec3 P; out vec4 o; uniform vec4 nz; uniform vec3 eye; uniform float len,power,T,fade; uniform int lite; uniform sampler2D tN;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec3 e=(eye-nz.xyz)/nz.w, d=normalize((P-eye)/nz.w); e.x=-e.x; d.x=-d.x; // x now runs astern from the mouth, in mouth radii
  float R=3.; float A=dot(d.yz,d.yz),B=dot(e.yz,d.yz),Cc=dot(e.yz,e.yz)-R*R; float D=B*B-A*Cc; if(D<=0.) discard; D=sqrt(D);
  float t0=(-B-D)/A,t1=(-B+D)/A; float xa=(0.-e.x)/d.x,xb=(len-e.x)/d.x; t0=max(max(t0,min(xa,xb)),0.); t1=min(t1,max(xa,xb)); if(t1<=t0) discard;
  t1=min(t1,t0+16.);
  int N=lite>0?11:18; float st=(t1-t0)/float(N); float t=t0+st*h1(gl_FragCoord.xy+fract(T)*61.); vec3 c=vec3(0.); float pw=power;
  for(int i=0;i<N;i++){ vec3 p=e+d*t; float x=p.x,r=length(p.yz); float k=x/len; float an=atan(p.z,p.y);
    vec2 q=vec2(x*.10-T*1.9,an*.159*2.); float n1=texture(tN,q*vec2(.6,1.)+nz.y).x,n2=texture(tN,vec2(x*.22-T*3.1,an*.318+.37)).y; float tur=(n1-.5)*.9+(n2-.5)*.6;
    float wob=1.+tur*smoothstep(.0,.35,k)*1.1;
    float rc=(.50*(1.-.72*smoothstep(0.,.6,k))+.02)*wob; float beat=x*(1.55/(.55+.45*min(pw,2.)))-.9; float dia=pow(.5+.5*cos(beat*2.),5.)*exp(-x*.20);
    float pinch=1.-.34*(.5+.5*cos(beat*2.+3.14))*exp(-x*.16);
    float core=exp(-pow(r/(rc*pinch),2.)*1.6)*exp(-k*2.7)*smoothstep(1.,.6,k);
    float rs=(.93+.95*k)*wob; float sheath=exp(-pow(r/rs,2.)*2.2)*exp(-k*2.3)*smoothstep(1.,.4,k)*(.45+1.5*max(0.,tur+.30));
    float shell=exp(-pow((r-rs*.72)/.16,2.))*exp(-k*4.2)*(.5+tur);
    c+=(vec3(.22,.74,1.15)*core*(1.25+1.1*dia*smoothstep(.4,2.2,x))*2.2+vec3(.012,.25,1.10)*sheath*1.05+vec3(.10,.10,.62)*max(0.,shell)*.42+vec3(.24,.08,.7)*sheath*smoothstep(.15,.8,k)*.5)*st; t+=st; }
  o=vec4(c*pw*fade*.62,1.); }`;

/** Points of light: running lights and sparks. */
export const POINT_VS = `
in vec4 a; in vec4 b; uniform mat4 VP,M; uniform float T,H,isSpark,power,go; out vec4 c;
void main(){ vec3 p=a.xyz; float sz; vec3 col;
  if(isSpark<.5){ sz=a.w; float ph=b.w; float per=floor(ph); float on=1.; if(per>0.){ float f=mod(T+fract(ph)*10.,per/10.); on=f<.12?1.:f<.32?1.-(f-.12)/.2:0.; } col=b.rgb*on*6.; vec4 w=VP*(M*vec4(p,1.)); gl_Position=w; gl_Position.z-=.0006*w.w; gl_PointSize=clamp(sz*9.*H/w.w,2.,90.); if(on<=0.) gl_Position=vec4(2.,2.,2.,1.); c=vec4(col,0.); }
  else { float life=b.x; float age=mod(T+b.y*life,life); float k=age/life; float an=a.w; float wide=b.z*(.12+.9*k); p.x-=age*b.w*(1.-.28*k)*min(1.4,.35+power); p.y+=cos(an+k*2.)*wide+.25*b.z*sin(an*7.+T)*k; p.z+=sin(an+k*2.)*wide;
    vec4 w=VP*(M*vec4(p,1.)); gl_Position=w; gl_PointSize=clamp(.028*H/w.w,1.3,9.); float f=smoothstep(0.,.06,k)*pow(1.-k,1.6); c=vec4(mix(vec3(1.4,2.2,2.6),vec3(.15,.5,1.8),k)*f*min(1.5,power)*1.3*smoothstep(.6,2.5,w.w),1.); }
}`;
export const POINT_FS = `in vec4 c; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float g=c.a>.5?exp(-r*4.):exp(-r*70.)*2.+.10*pow(1.-sqrt(r),3.); o=vec4(c.rgb*g,1.); }`;

/** The light that spills over: brighter than white is taken out, made smaller, softened, added up. */
export const DOWN_FS = `in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float first;
vec3 s(vec2 d){ vec3 c=min(texture(t,uv+d*px).rgb,vec3(40.)); if(first>.5){ float m=max(c.r,max(c.g,c.b)); c*=max(0.,m-.85)/max(m,1e-4); c/=1.+.12*m; } return c; }
void main(){ vec3 c=s(vec2(0.))*.25; c+=(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125; c+=(s(vec2(1.,0.))+s(vec2(-1.,0.))+s(vec2(0.,1.))+s(vec2(0.,-1.)))*.0625; o=vec4(c,1.); }`;
export const UP_FS = `in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float k;
void main(){ vec3 c=texture(t,uv).rgb*.25; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; c+=texture(t,uv+d*px).rgb*.125; c+=texture(t,uv+(i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.))*px).rgb*.0625; } o=vec4(c*k,1.); }`;

/** The wide soft light of the finish, worked out small (it is far softer than this): lens streaks, sun rays past the ship. */
export const GLOW_FS = `
in vec2 uv; out vec4 o; uniform sampler2D b2; uniform vec2 sunUV,res; uniform float rays;
void main(){ vec3 x=vec3(0.);
  vec3 st=vec3(0.); for(int i=-10;i<=10;i++){ float f=float(i); st+=texture(b2,uv+vec2(f*.017,0.)).rgb*exp(-abs(f)*.26); } x+=st*vec3(.45,.72,1.)*.0085;
  if(rays>0.){ vec2 d=(sunUV-uv)*18./22./45.; vec3 g=vec3(0.); vec2 q=uv+d*.5; for(int i=0;i<45;i++){ g+=texture(b2,q).rgb*exp(-float(i)*.008); q+=d; } float a=length((uv-sunUV)*vec2(res.x/res.y,1.)); x+=g*.4*vec3(1.,.78,.52)*rays*.018*exp(-a*1.5); }
  o=vec4(x,1.); }`;
/** The finished picture: spill, streaks and rays (GLOW_FS), film tone. SHARP_FS (film/sharp.ts) lays it on the screen. */
export const FINAL_FS = `
in vec2 uv; out vec4 o; uniform sampler2D t,b1,gw; uniform vec2 sunUV,res,hotUV; uniform float T,rays,flash,shake,open;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 film(vec3 x){ x*=.82; const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
void main(){
  vec2 c=uv-.5; float r2=dot(c,c); vec2 ab=c*r2*.0045*(1.+3.*shake);
  vec3 x=vec3(texture(t,uv-ab).r,texture(t,uv).g,texture(t,uv+ab).b);
  x+=texture(b1,uv).rgb*.17+texture(gw,uv).rgb;
  if(rays>0.){ vec2 gh=vec2(.5)-sunUV; for(int i=0;i<4;i++){ float k=i==0?.55:i==1?1.3:i==2?1.62:2.15; float s=i==0?.022:i==1?.05:i==2?.018:.095; float l=length((uv-sunUV-gh*k)*vec2(res.x/res.y,1.)); x+=rays*(i%2==0?vec3(.5,.30,.13):vec3(.10,.22,.42))*(smoothstep(s,s*.9,l)*.030+.05*exp(-pow((l-s)/.004,2.))*step(l,s*1.15)); } }
  x*=1.-1.05*smoothstep(.12,.62,r2);
  float hd=length((uv-hotUV)*vec2(res.x/res.y,1.)); x=mix(x,vec3(.60,1.3,1.7),clamp(flash*(.25+1.6*exp(-hd*hd*5.)+flash),0.,1.));
  x=film(x*open); x=pow(x,vec3(1./2.2));
  // A trace of noise, so that slow changes of tone show no steps.
  x+=(h1(gl_FragCoord.xy)-.5)/255.;
  o=vec4(x,1.); }`;
export const COPY_FS = `in vec2 uv; out vec4 o; uniform sampler2D t; void main(){ o=texture(t,uv); }`;
