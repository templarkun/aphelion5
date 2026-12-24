/**
 * Star Chart, the high-detail film: its sky. Close by, the gas between the stars; from far off a whole spiral
 * galaxy looked through in depth: arms, dust, the bulge, and the wave of the Company's light running over it.
 * The galaxy's lengths are in its radii, its plane is z = 0. Looks only.
 */

import { BLOCK, STARS } from "../../hd/shaders.js";

/** The soft things of the sky (gas, the galaxy): worked out small, as they are far softer than the picture. a: how much of what is behind comes through. */
export const CHART_SOFT_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform vec3 E,C0,own,own2,glowC; uniform float T,close,gal,wave,core,flash; uniform int steps;
${BLOCK}
float arms(vec2 p,out float r,out float an){ r=length(p); an=atan(p.y,p.x); return cos(3.*(an-4.8*r)); }
void main(){ vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); vec3 c=vec3(0.); float thru=1.;
  if(close>0.){ // Clouds between the stars: two depths, lit from inside, cut by dust.
    vec3 w=vec3(fb(d*1.1+3.),fb(d*1.1+vec3(7.,2.,5.)),fb(d*1.1+vec3(1.,9.,4.)))-.5; float a=fb(d*1.05+w*.35+vec3(T*.003,0.,0.)),b=fb(d*2.0+w*.55+vec3(4.,T*.004,2.)); float e=fb(d*4.6+w*.7+9.);
    float m=smoothstep(.42,.86,a*.66+b*.30+.16*e), m2=smoothstep(.50,.82,b*.7+a*.3); float dust=1.-.85*smoothstep(.50,.66,fb(d*1.6+w*.5+vec3(11.,3.,6.))+.10*(e-.5));
    vec3 g1=mix(own*.55,vec3(.36,.10,.42),smoothstep(.40,.62,fb(d*.9+5.))),g2=mix(own2*.5,glowC*.5,smoothstep(.42,.60,fb(d*.8+vec3(2.,8.,1.))));
    thru=mix(1.,mix(1.,dust,.7),close); c=close*dust*(g1*m*(.05+.52*pow(b,2.)*(.4+1.1*e))+g2*m2*m*.24+vec3(.75,.80,1.)*pow(m*m2,3.)*.22)*(1.+2.5*flash); }
  if(gal>0.&&abs(d.z)>1e-4){ float H=.095; float t0=(H-E.z)/d.z,t1=(-H-E.z)/d.z; if(t0>t1){ float x=t0; t0=t1; t1=x; } t0=max(t0,0.);
    if(t1>t0){ float st=(t1-t0)/float(steps); float t=t0+st*h21(gl_FragCoord.xy*.73+fract(T)*17.); vec3 L=vec3(0.); float tr=1.; float k=st*float(steps)/(2.*H)*2.*H;
      for(int i=0;i<steps;i++,t+=st){ vec3 p=E+d*t; float r=length(p.xy); if(r>1.35) continue; float bu=exp(-length(p*vec3(1.,1.,1.7))*12.5); float thin=.018+.045*exp(-r*5.); float v=exp(-pow(p.z/thin,2.)*.5); if(v<.015&&bu<.01) continue; float an; float ar=arms(p.xy,r,an); float turn=T*.012; mat2 R=mat2(cos(turn),-sin(turn),sin(turn),cos(turn)); vec3 q=vec3(p.xy,p.z);
        float n=fb(q*vec3(2.6,2.6,5.)+vec3(3.,1.,0.)),n2=fb(q*vec3(6.3,6.3,11.)+vec3(.4,n*.6,.2)),n3=texture(tV,q*vec3(27.,27.,40.)).b; float ph=ar+1.5*(n-.5)+.7*(n2-.5);
        float edge=smoothstep(1.12,.55,r+.22*(n-.5)); float arm=pow(clamp(ph*.5+.5,0.,1.),3.2); float disc=exp(-r*2.7);
        float gas=v*edge*(arm*(.16+4.2*pow(n2,2.4)*(.5+n3))*(.35+.9*exp(-r*1.3))+disc*.38); float lane=v*edge*smoothstep(.30,.95,cos(3.*(an-4.8*r)+1.05)*.5+.5+.55*(n2-.5)+.35*(n-.5))*smoothstep(.04,.18,r)*(.6+.8*n3);
        vec3 young=mix(vec3(.30,.46,1.),vec3(.62,.72,1.),n3), old=vec3(1.,.70,.42); vec3 col=mix(young,old,clamp(disc*1.5+bu*2.-.15*arm,0.,1.)); float knot=smoothstep(.60,.74,n2)*smoothstep(.45,.8,n3)*arm*smoothstep(.10,.3,r); col=mix(col,vec3(1.,.36,.50),knot*.6);
        float dc=length(p.xy-C0.xy); float seen=smoothstep(wave+.015,wave-.07,dc); vec3 mine=mix(own,own2,smoothstep(.40,.64,fb(vec3(p.xy*1.15,2.)))); col=mix(col,mine*1.25,seen*(.72-.45*clamp(bu*3.+disc,0.,1.))); float cr=wave>0.?exp(-pow((dc-wave)/.030,2.)):0.; 
        vec3 em=col*(gas*(6.+7.*knot)*(1.+.7*seen)+bu*16.*(1.+2.2*core))+mix(own,vec3(1.),.45)*cr*v*(gas*42.+.9)*edge; float ab=lane*26.+gas*2.; L+=tr*em*st; tr*=exp(-ab*st); }
      c=mix(c,c*mix(1.,tr,.85)+L*1.5,gal); thru*=mix(1.,mix(1.,tr,.85),gal); } }
  o=vec4(max(c,0.),thru); }`;
export const CHART_SKY_FS = `
in vec2 uv; out vec4 o; uniform mat3 cam; uniform vec4 lens; uniform float px,T,close; uniform sampler2D tS;
${BLOCK}
${STARS}
void main(){ vec3 d=cam*normalize(vec3(uv*lens.xy+lens.zw,1.)); vec4 s=texture(tS,uv); o=vec4(max(stars(d)*mix(.55,1.,close)*s.a+s.rgb,0.),1.); }`;
