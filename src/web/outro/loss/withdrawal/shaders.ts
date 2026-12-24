/**
 * Withdrawal, the high-detail film: the lost world (its sky program), and the wounds of the ship's hull
 * (code added to the hull's program). Lengths of the planet are in its radii. Looks only.
 */

import { BLOCK, LAMPS, STARS } from "../../hd/shaders.js";

export const LOST_SKY_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 Pc,town1,town2; uniform float px,T,reach,burn,flashK;
${BLOCK}
${STARS}${LAMPS}
void main(){
  vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); float CC=dot(Pc,Pc),b=dot(d,Pc),disc=b*b-(CC-1.); float hgt=b<0.?9.:sqrt(max(0.,CC-b*b))-1.; float edge=clamp(hgt/(px*1.4)+.5,0.,1.);
  vec3 sky=vec3(0.),land=vec3(0.); vec3 ember=vec3(1.,.20,.035),crim=vec3(.85,.022,.030);
  if(edge>0.){ sky=stars(d)*.75; float hh=max(hgt,0.); vec3 q=normalize(d*b-Pc); float spot=.35+1.3*pow(texture(tV,vec3(q.xz*2.6,T*.012)).r,2.)*2.; float thin=exp(-hh/.0026),mid=exp(-hh/.0095),wide=exp(-hh/.035);
    sky*=1.-.85*thin; sky+=(.10+burn)*spot*(ember*thin*.75+mix(ember,crim,.55)*mid*.30+crim*wide*.055)+vec3(.02,.03,.06)*thin*(1.-burn); }
  if(edge<1.){ float t=b-sqrt(max(0.,disc)); vec3 n=normalize(d*t-Pc); float mu=clamp(-dot(d,n),0.,1.); vec3 g=n; float fw=t*px/max(mu,.05); vec2 pq=g.xz;
    vec3 w=texture(tV,g*3.1).rgb-.5; float h=fb(g*2.2+w*.05+vec3(.71,.4,.22)); float fine=texture(tV,g*34.).r-.5, fine2=texture(tV,g*91.).g-.5; float hd=h+.045*fine+.02*fine2; float L=smoothstep(.475,.490,hd);
    // How long ago the enemy came over this place: a ragged front from three landings.
    float dl=min(min(length(pq-vec2(-.105,-.150)),length(pq-vec2(.120,-.185))*1.08),length(pq-vec2(.02,-.055))*1.15); dl+=.045*w.x*2.+.018*(texture(tV,g*21.).b-.5)*2.; float on=reach-dl; float lost=smoothstep(-.004,.010,on); float edgeF=exp(-pow(on/.0075,2.));
    // Its veins: branching channels of heat, thick ones first, light running outwards along them.
    float r1=1.-abs(texture(tV,g*7.3+w*.20).g*2.-1.),r2=1.-abs(texture(tV,g*17.+w*.35+.3).r*2.-1.),r3=1.-abs(texture(tV,g*43.+.6).b*2.-1.),r4=1.-abs(texture(tV,g*97.+.2).a*2.-1.);
    float vein=pow(r1,34.)*1.5+pow(r2,26.)*smoothstep(.45,.95,r1)*1.2+pow(r3,18.)*smoothstep(.55,.95,r2)*.9+pow(r4,12.)*smoothstep(.6,.95,r3)*.5; float bed=pow(r1,7.)*.35+pow(r2,6.)*.18;
    float run=.55+.9*pow(.5+.5*sin(dl*210.-T*5.5+r2*4.),3.); float fresh=1.+2.2*exp(-max(on,0.)*26.);
    vec3 heat=(mix(crim,ember,clamp(vein*.9,0.,1.))*vein*2.6+vec3(1.6,.95,.45)*pow(vein,3.)*1.2)*run*fresh+crim*bed*.24; 
    // Fires where the cities were.
    float big=smoothstep(.58,.78,texture(tV,g*15.+.7).g+.12*exp(-pow((hd-.515)/.030,2.)))*L; float town=pow(smoothstep(.50,.80,texture(tV,g*47.+.4).g+.22*big),1.5)*L; float dn=clamp(big*.30+town*.55+.05*L,0.,.95);
    float li=lamps(pq,760.,fw,dn*.30)*1.4+lamps(pq+.37,1900.,fw,dn)*1.1+lamps(pq+.71,4300.,fw,dn)*.8+town*.08+big*.03;
    float stut=mix(1.,step(.5,h21(floor(pq*160.)+floor(T*15.))),smoothstep(-.030,-.004,on)); 
    vec3 col=mix(vec3(.0035,.0050,.0090),vec3(.0100,.0085,.0085)*(1.+1.2*fine),L);
    col+=mix(town1,town2,smoothstep(.5,.7,texture(tV,g*23.+.1).r))*li*1.5*(1.-lost)*stut; col+=lost*heat*.60+edgeF*(ember*2.2+vec3(1.,.6,.3)*.6)*(.25+1.4*pow(r3,3.));
    float fl=.6+.4*sin(T*9.+h21(floor(pq*420.))*60.); col+=lost*li*vec3(1.5,.34,.05)*.85*fl;
    // Ash over it all, lit red from under; bursts deep inside it.
    vec3 cw=texture(tV,g*5.+vec3(T*.0008,0.,0.)).rgb-.5; float cd=fb(vec3(g.x*5.2,g.y*5.2,g.z*8.)+cw*.20+vec3(T*.0016,0.,1.3))+.075*(texture(tV,g*41.+cw).g-.5)+.04*(texture(tV,g*103.).b-.5); float ash=smoothstep(.42,.62,cd)*(.35+.65*lost);
    vec3 under=(crim*.10+mix(ember,crim,.4)*(bed*.5+smoothstep(.2,1.,vein)*.35))*lost*fresh; float rim=smoothstep(.0,.10,cd-.50)*smoothstep(.22,.06,cd-.50);
    col=mix(col,vec3(.0050,.0045,.0060)+under*(.42+1.1*rim),ash*.93);
    vec2 cell=floor(pq*26.); float beat=floor(T*1.6+h21(cell)*7.); float hit=step(.86,h21(cell+beat*1.7))*lost; vec2 at=(cell+.25+.5*vec2(h21(cell+beat),h21(cell-beat)))/26.; float ph=fract(T*1.6+h21(cell)*7.); float dd=dot(pq-at,pq-at);
    col+=hit*(vec3(1.7,.55,.16)*exp(-dd*26000.)*(1.-ph)*(1.-ph)*2.2+vec3(1.,.9,.7)*exp(-dd*90000.)*exp(-ph*9.)*5.)*(.5+cd);
    col+=flashK*vec3(.9,.45,.25)*(.02+.05*ash);
    float ed=pow(1.-mu,3.4); land=col*.80*(1.-.65*ed)+(.12+burn)*(mix(ember,crim,.45)*ed*.55+ember*pow(1.-mu,7.)*.55)+vec3(.010,.014,.026)*ed; }
  o=vec4(max(mix(land,sky,edge),0.),1.); }`;

/** The wounds: place and radius in the ship's own frame, age in seconds (below 0: not yet). */
export const WOUNDS = 16;
export const WOUND_HEAD = `uniform vec4 hurt[${WOUNDS}]; uniform float hurtAge[${WOUNDS}];
`;
export const WOUND_MORE = `  if(ao1>0.){ float nA=texture(tN,P.xy*.43+P.zz*.31).x,nB=texture(tN,P.xy*1.31+P.zz*1.07).y,nC=texture(tN,P.xy*3.3+P.zz*2.7).z;
    for(int i=0;i<${WOUNDS};i++){ float a=hurtAge[i]; if(a<0.) continue; float d0=length(P-hurt[i].xyz)/hurt[i].w; if(d0>3.4) continue;
      float grow=1.-exp(-a*11.); float d=(d0+(nA-.5)*1.1+(nB-.5)*.75+(nC-.5)*.30)/max(grow,.05); float hot=.26+.74*exp(-a*.42); float fl=.82+.18*sin(T*15.+float(i)*2.7+nB*9.);
      c*=1.-.93*smoothstep(2.7,.75,d)*(.55+.45*nB+.2); 
      float hole=smoothstep(.80,.70,d); float deck=smoothstep(.30,.44,abs(fract(P.y*4.6+P.z*.7)-.5))+.6*smoothstep(.40,.47,abs(fract(P.x*2.7)-.5));
      vec3 inside=vec3(2.6,.52,.07)*pow(nB*.5+nA*.6,2.2)*(1.-.85*min(deck,1.))*2.2+vec3(.010,.006,.006); c=mix(c,inside*hot*fl,hole);
      c+=vec3(7.,1.35,.16)*exp(-pow((d-.80)/.10,2.))*(.15+1.5*nC*nC)*hot*fl;
      float cr=pow(1.-abs(texture(tN,P.xy*.62+P.zz*.5+float(i)*.37).w*2.-1.),24.)*smoothstep(2.5,1.0,d)*(1.-hole); c+=vec3(4.2,.62,.06)*cr*hot*fl; } }
`;
