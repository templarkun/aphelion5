/**
 * Homecoming, the high-detail film: its sky. Stars, and the Company's home world below: day under us,
 * dusk across the middle, then night with the lights of its cities as far as the edge, and its air.
 * Lengths of the planet are in its radii. Then the two things made of hard light: the crystals (one per
 * mission won) and the shell of energy cells that closes round the station. Looks only.
 */

import { BLOCK, LAMPS, STARS } from "../../hd/shaders.js";

export const HOME_SKY_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 Pc,dayD,own,own2,glowC,moonD; uniform float px,T,fest,wave; uniform vec3 waveN; uniform vec4 foot[12];
${BLOCK}
${STARS}${LAMPS}vec3 airCol(float day){ return mix(mix(vec3(.05,.07,.26),vec3(1.,.42,.14),smoothstep(-.10,-.005,day)),vec3(.32,.58,1.),smoothstep(.0,.12,day)); }
void main(){
  vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); float CC=dot(Pc,Pc),b=dot(d,Pc),disc=b*b-(CC-1.); float hgt=b<0.?9.:sqrt(max(0.,CC-b*b))-1.; float edge=clamp(hgt/(px*1.4)+.5,0.,1.);
  vec3 sky=vec3(0.),land=vec3(0.);
  if(edge>0.){ sky=stars(d); float hh=max(hgt,0.); vec3 q=normalize(d*b-Pc); float day=dot(q,dayD); float lit=smoothstep(-.12,.10,day);
    float fades=smoothstep(.0300,.0170,hh); float thin=exp(-hh/.0026)*fades,mid=exp(-hh/.0085)*fades,high=exp(-pow((hh-.0125)/.0016,2.))*fades;
    sky*=1.-.85*thin; sky+=airCol(day)*lit*(thin*.9+mid*.22)*1.5+mix(glowC,vec3(.15,.45,.60),.35)*(thin*.42+mid*.10)+vec3(.10,.42,.22)*high*.10*(.6+.8*texture(tV,vec3(q.xz*3.,T*.01)).r);
    // Aurora once the wave has passed: curtains with rays, standing on the air.
    if(wave>0.){ float a=length(q-waveN); float on=smoothstep(wave*1.05+.01,wave*1.05-.06,a); float az=atan(d.z,d.x); float fold=texture(tV,vec3(az*.55,.3,T*.012)).r*.65+texture(tV,vec3(az*1.7,.7,T*.02)).g*.35; float ray=.25+2.6*pow(texture(tV,vec3(az*9.+fold*1.5,.5,T*.05)).g,2.)+1.2*pow(texture(tV,vec3(az*26.,.2,T*.08)).b,3.); float lift=max(0.,hh-.0035-.007*(fold-.5)); sky+=on*mix(own,own2,smoothstep(.002,.022,lift+.012*(fold-.5)))*ray*smoothstep(0.,.0025,lift)*exp(-lift/(.004+.011*fold*ray))*smoothstep(.36,.60,fold)*smoothstep(.0295,.010,hh)*.95; }
    // A moon, half lit.
    float md=dot(d,moonD); float mr=.030; float ma=acos(clamp(md,-1.,1.)); if(ma<mr*1.05){ vec3 mn=normalize(d-moonD*md); float k=clamp(ma/mr,0.,1.); vec3 n=normalize(mn*k-moonD*sqrt(1.-k*k)); float cr=fb(n*.55+2.); float cr2=texture(tV,n*2.7).g; float l=max(0.,dot(n,normalize(vec3(-.35,.35,.70)))+.10*(cr2-.5)); vec3 mc=vec3(.62,.60,.58)*(.35+.9*cr)*(l*1.5+.012); sky=mix(sky,mc,smoothstep(mr,mr-px*1.5,ma)); } }
  if(edge<1.){ float t=b-sqrt(max(0.,disc)); vec3 n=normalize(d*t-Pc); float mu=clamp(-dot(d,n),0.,1.); vec3 g=n+vec3(T*.00055,0.,0.); float fw=t*px/max(mu,.05); float day=dot(n,dayD);
    vec3 w=texture(tV,g*3.1).rgb-.5; float h=fb(g*2.2+w*.05+vec3(.13,.4,.62)); float fine=texture(tV,g*34.).r-.5, fine2=texture(tV,g*91.).g-.5; float hd=h+.045*fine+.02*fine2;
    float L=smoothstep(.495,.505,hd); float hi=smoothstep(.52,.68,hd+.06*fine);
    vec3 alb=mix(vec3(.006,.020,.045),mix(mix(vec3(.050,.070,.030),vec3(.130,.095,.055),smoothstep(.40,.62,texture(tV,g*6.).b)),vec3(.24,.21,.19),hi*.7),L)*(1.+.9*fine+.5*fine2);
    vec3 cw=texture(tV,g*5.+vec3(T*.0006,0.,0.)).rgb-.5; float cn=fb(vec3(g.x*4.2,g.y*4.2,g.z*6.5)+cw*.16+vec3(T*.0010,0.,3.3)); float cd=cn+.075*(texture(tV,g*41.+cw).g-.5)+.04*(texture(tV,g*103.).b-.5)+.022*(texture(tV,g*233.).r-.5); float cloud=smoothstep(.50,.70,cd);
    float csh=smoothstep(.50,.70,fb(vec3(g.x*4.2,g.y*4.2,g.z*6.5)+cw*.16+vec3(T*.0010,0.,3.3)+dayD*.012*4.2));
    float sl=smoothstep(-.035,.10,day); vec3 sun=mix(vec3(1.35,.36,.11),vec3(1.7,1.55,1.38),smoothstep(.0,.16,day))*sl; vec3 star=vec3(.010,.016,.032);
    vec3 grd=alb*(sun*(1.-.6*csh)*1.3+star*3.); vec3 hv=normalize(dayD-d); float gl=pow(max(dot(n,hv),0.),220.); grd+=(1.-L)*sun*gl*1.1*(1.-cloud);
    vec3 top=vec3(.78,.80,.84)*(sun*clamp(.62+(cloud-csh)*1.1,.18,1.2)*.62+star*1.3);
    float night=1.-smoothstep(-.050,.018,day);
    // Where people live: coasts and plains, thickest in a few great cities.
    float coast=exp(-pow((hd-.515)/.030,2.)); float live=L*clamp(smoothstep(.42,.66,texture(tV,g*8.5+.3).r)*.8+coast*.75,0.,1.); float big=smoothstep(.60,.78,texture(tV,g*15.+.7).g+.12*coast)*L; float town=pow(smoothstep(.50,.80,texture(tV,g*47.+.4).g+.22*big),1.5)*L; float dn=clamp(live*.13+big*.30+town*.55,0.,.95);
    vec2 pq=g.xz; float li=lamps(pq,760.,fw,dn*.30)*1.5+lamps(pq+.37,1900.,fw,dn)*1.25+lamps(pq+.71,4300.,fw,dn)*.8; float road=pow(1.-abs(texture(tV,g*11.+.2).b*2.-1.),46.)+.6*pow(1.-abs(texture(tV,g*31.+.5).a*2.-1.),30.); li+=road*(live+big)*.20; li+=town*.10+big*.035+live*.006;
    vec3 lc=mix(vec3(1.7,.86,.34),mix(own,vec3(1.),.45)*.85,.85*smoothstep(.58,.80,texture(tV,g*23.+.1).r*.7+town*.45)); 
    land=mix(grd,top,cloud*.94)+lc*li*night*(1.-.82*cloud)*(.75+.9*fest)*1.5+lc*big*cloud*night*.10;
    // The world answers: round each place a stream leaves from, rings of light close in along its streets.
    float soft=.35+.65*fine2+.35*cloud; for(int i=0;i<12;i++){ float k=foot[i].w; if(k<=0.) continue; float a=length(n-foot[i].xyz); vec3 c=(i&1)==1?own2:own; float r=fract(T*1.1+a*60.+.15*fine); land+=c*k*(exp(-a*a/.000022)*1.4+exp(-a*a/.00016)*.10*soft+exp(-a*a/.0012)*(li*(.25+pow(r,6.)*2.6)+pow(r,9.)*.05*soft))*(1.-.5*cloud); }
    // The wave: a front of light runs over it, and behind it every city burns in the Company's colours.
    if(wave>0.){ float a=length(n-waveN)+.012*(h-.5)+.004*fine; float f=wave*1.05; float behind=smoothstep(f+.004,f-.03,a); float front=exp(-pow((a-f)/.012,2.)); float wake=behind*exp(-(f-a)*5.); float fade=1.-smoothstep(.75,1.,wave);
      land+=(mix(own,vec3(1.),.10)*(li*1.5+big*.06+town*.10)*behind*(.55+1.3*wake)+own2*coast*L*behind*.10+own*(front*(.30+.8*max(0.,soft)+4.*li)+wake*.06*(1.+cloud))*fade)*mix(.35,1.,night); }
    float ed=pow(1.-mu,3.6); float lit=smoothstep(-.14,.10,day); float veil=.05+.90*ed; land=land*(1.-.80*veil*(.35+.65*lit)*ed)+airCol(day)*lit*veil*.62+mix(glowC,vec3(.15,.45,.60),.35)*pow(1.-mu,5.)*.42; }
  o=vec4(max(mix(land,sky,edge),0.),1.); }`;

/** The crystals: hexagonal prisms of hard light. `grow` 0..1: how far this one has hardened, `heat`: how hot it still is. */
export const CRYSTAL_VS = `in vec3 pos,nor; in vec2 st; uniform mat4 VP; uniform vec3 at,ax,ay,az; uniform float size; out vec3 P,N; out vec2 S; out float Y;
void main(){ P=at+size*(ax*pos.x+ay*pos.y+az*pos.z); N=ax*nor.x+ay*nor.y+az*nor.z; S=st; Y=pos.y; gl_Position=VP*vec4(P,1.); }`;
export const CRYSTAL_FS = `in vec3 P,N; in vec2 S; in float Y; out vec4 o; uniform vec3 eye,col,sunD; uniform float grow,heat,T,seed; uniform sampler2D tN;
void main(){ float top=mix(-1.7,1.7,grow); if(Y>top) discard; vec3 v=normalize(eye-P),n=normalize(N); float nv=abs(dot(n,v)); float fr=pow(1.-nv,2.2);
  float w=fwidth(S.x)*1.2+.012; float line=smoothstep(w*2.2,0.,S.x);
  float in1=texture(tN,vec2(Y*.09-T*.10+seed,S.y*.35+dot(v,n)*.12)).x, in2=texture(tN,vec2(Y*.31+T*.07,S.y*.9+seed)).y; float vein=pow(in1*1.25,5.)+.5*pow(in2*1.2,7.);
  float cut=exp(-(top-Y)*9.)*step(grow,.999); float gl=pow(max(dot(reflect(-v,n),sunD),0.),24.);
  float face=.25+.75*pow(max(0.,dot(n,normalize(vec3(-.35,.55,.5)))),1.5); vec3 c=col*(.05+.30*fr+.8*vein+.10*line)*face*1.5+mix(col,vec3(1.),.35)*(line*.34*(.4+.8*in1)+gl*1.1+heat*(.10+.9*fr))+mix(col,vec3(1.),.7)*cut*4.; o=vec4(c,1.); }`;
/** The shell round the station: cells of energy, their edges made of running grains. `shut` 0..1: closing from the berth outwards. */
export const SHELL_VS = `in vec3 pos,nor; in vec2 st,zz; uniform mat4 VP; uniform vec3 at; uniform float size; out vec3 P,N; out float E; flat out vec2 K; out float A;
void main(){ N=nor; E=st.x; A=st.y; K=zz; P=at+pos*size; gl_Position=VP*vec4(P,1.); }`;
export const SHELL_FS = `in vec3 P,N; in float E; in float A; flat in vec2 K; out vec4 o; uniform vec3 eye,own,own2; uniform float shut,beat,T,dim; uniform sampler2D tN;
void main(){ float at=shut*1.32-K.x-.14*K.y; if(at<=0.) discard; vec3 v=normalize(eye-P); float nv=abs(dot(normalize(N),v)); float fr=pow(1.-nv,2.4);
  float on=smoothstep(0.,.10,at), hot=exp(-at*16.)*step(shut,.9999)+.0;
  float w=fwidth(E); float line=exp(-pow(E/(.045+w*.7),2.)); float soft=exp(-E*7.);
  float g1=texture(tN,vec2(A*1.7+T*(.10+.12*K.y)*(K.y>.5?1.:-1.),K.y*7.3)).x; float grain=smoothstep(.50,.80,g1)*1.9+.18; float haze=texture(tN,N.xy*.9+N.z*.4+vec2(T*.013,0.)).x; float mote=smoothstep(.80,.93,texture(tN,N.zy*7.+vec2(T*.02,-T*.03)+K.y).y);
  vec3 c0=mix(own,own2,smoothstep(.35,.75,haze*.8+.35*K.y)); float seen=.16+1.25*fr;
  vec3 c=c0*(line*grain*1.25+soft*.16+.05*haze+mote*.35*haze)*seen+c0*fr*.10; c+=mix(c0,vec3(1.),.55)*hot*(line*3.+soft*.7+.12); c*=1.+beat*(1.4+2.*line);
  o=vec4(c*on*dim*smoothstep(4.,16.,length(eye-P)),1.); }`;
