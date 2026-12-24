/**
 * Homecoming, the high-detail film: its sky. Stars, and the Company's home world below: day under us,
 * dusk across the middle, then night with the lights of its cities as far as the edge, and its air.
 * Lengths of the planet are in its radii. Looks only.
 */

import { BLOCK } from "../../hd/shaders.js";

export const HOME_SKY_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 Pc,dayD,own,own2,glowC,moonD; uniform float px,T,fest,flashK; uniform vec3 flashC;
${BLOCK}
vec3 stars(vec3 d){ vec3 s=vec3(0.);
  for(int k=0;k<3;k++){ float g=k==0?95.:k==1?210.:420.; vec3 a=abs(d); vec2 q=a.x>a.y&&a.x>a.z?d.yz/d.x:a.y>a.z?d.xz/d.y:d.xy/d.z; q=q*g+float(k)*37.; vec2 i=floor(q); float r=h21(i+3.1);
    if(r>(k==2?.978:.962)){ vec2 c=vec2(h21(i+7.),h21(i+17.))*.6+.2; float w=max(px*g*.85,.045); float l=length(fract(q)-c); float m=pow(h21(i+29.),9.)*(k==0?14.:5.)+(k==2?.025:.05); float tw=.85+.15*sin(T*(1.+3.*r)+r*90.);
      s+=mix(vec3(.66,.80,1.),vec3(1.,.80,.58),step(.70,h21(i+41.)))*m*tw*(exp(-l*l/(w*w))+(m>2.5?.05*exp(-l*l/(w*w*22.)):0.)); } }
  float f1=fb(d*.55+4.),f2=fb(d*1.3+11.); float band=exp(-pow(dot(d,normalize(vec3(.30,.62,.72)))+.12*(f1-.5),2.)*12.);
  s+=band*(vec3(.020,.032,.070)*(.3+2.4*f1)+vec3(.075,.040,.040)*pow(f2,2.)*1.6)*(1.-.85*smoothstep(.50,.66,fb(d*.9+vec3(0.,7.,2.))+.10*(f2-.5)))+vec3(.0022,.0032,.0070)*(.5+1.4*f1);
  return s; }
// City lights: points on a grid that thins out where nobody lives, at two sizes, and the roads between.
float lamps(vec2 p,float K,float fw,float dens){ vec2 q=p*K; float f=fw*K; vec2 i=floor(q); float s=0.; float w=max(.16,f*.8);
  if(f<1.4) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); float r=h21(c+K); if(r<dens){ vec2 at=c+.15+.7*vec2(h21(c+7.1),h21(c+13.7)); vec2 e=q-at; s+=(.35+2.2*pow(h21(c+23.),4.))*exp(-dot(e,e)/(w*w)); } }
  return mix(s*min(1.,.03/(w*w)+.15),dens*.10,smoothstep(.5,1.4,f)); }
vec3 airCol(float day){ return mix(mix(vec3(.05,.07,.26),vec3(1.,.42,.14),smoothstep(-.10,-.005,day)),vec3(.32,.58,1.),smoothstep(.0,.12,day)); }
void main(){
  vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); float CC=dot(Pc,Pc),b=dot(d,Pc),disc=b*b-(CC-1.); float hgt=b<0.?9.:sqrt(max(0.,CC-b*b))-1.; float edge=clamp(hgt/(px*1.4)+.5,0.,1.);
  vec3 sky=vec3(0.),land=vec3(0.);
  if(edge>0.){ sky=stars(d); float hh=max(hgt,0.); vec3 q=normalize(d*b-Pc); float day=dot(q,dayD); float lit=smoothstep(-.12,.10,day);
    float thin=exp(-hh/.0026),mid=exp(-hh/.0085),high=exp(-pow((hh-.0125)/.0016,2.));
    sky*=1.-.85*thin; sky+=airCol(day)*lit*(thin*.9+mid*.22)*1.5+mix(glowC,vec3(.15,.45,.60),.35)*(thin*.42+mid*.10)+vec3(.10,.42,.22)*high*.10*(.6+.8*texture(tV,vec3(q.xz*3.,T*.01)).r);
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
    land+=flashC*flashK*(.05+.12*cloud+.05*L)*exp(-pow((1.-mu)*1.2,2.)*2.);
    float ed=pow(1.-mu,3.6); float lit=smoothstep(-.14,.10,day); float veil=.05+.90*ed; land=land*(1.-.80*veil*(.35+.65*lit)*ed)+airCol(day)*lit*veil*.62+mix(glowC,vec3(.15,.45,.60),.35)*pow(1.-mu,5.)*.42; }
  o=vec4(max(mix(land,sky,edge),0.),1.); }`;
