/**
 * What the skies and finishes of the high-detail outros share: soft noise filling space (`tV`, made by
 * kit.ts's noiseBlock), the finish. Looks only.
 */

/** `h21`: a number for a place; `fb`: soft noise with detail, about 0..1. */
export const BLOCK = `uniform sampler3D tV;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float fb(vec3 p){ return texture(tV,p).r*.52+texture(tV,p*2.13+.31).g*.28+texture(tV,p*4.7+.17).b*.14+texture(tV,p*9.7).a*.06; }
`;

/** Stars and a far band of them, cut by dust (needs `px`, `T` and BLOCK). */
export const STARS = `vec3 stars(vec3 d){ vec3 s=vec3(0.);
  for(int k=0;k<3;k++){ float g=k==0?95.:k==1?210.:420.; vec3 a=abs(d); vec2 q=a.x>a.y&&a.x>a.z?d.yz/d.x:a.y>a.z?d.xz/d.y:d.xy/d.z; q=q*g+float(k)*37.; vec2 i=floor(q); float r=h21(i+3.1);
    if(r>(k==2?.978:.962)){ vec2 c=vec2(h21(i+7.),h21(i+17.))*.6+.2; float w=max(px*g*.85,.045); float l=length(fract(q)-c); float m=pow(h21(i+29.),9.)*(k==0?14.:5.)+(k==2?.025:.05); float tw=.85+.15*sin(T*(1.+3.*r)+r*90.);
      s+=mix(vec3(.66,.80,1.),vec3(1.,.80,.58),step(.70,h21(i+41.)))*m*tw*(exp(-l*l/(w*w))+(m>2.5?.05*exp(-l*l/(w*w*22.)):0.)); } }
  float f1=fb(d*.55+4.),f2=fb(d*1.3+11.); float band=exp(-pow(dot(d,normalize(vec3(.30,.62,.72)))+.12*(f1-.5),2.)*12.);
  s+=band*(vec3(.020,.032,.070)*(.3+2.4*f1)+vec3(.075,.040,.040)*pow(f2,2.)*1.6)*(1.-.85*smoothstep(.50,.66,fb(d*.9+vec3(0.,7.,2.))+.10*(f2-.5)))+vec3(.0022,.0032,.0070)*(.5+1.4*f1);
  return s; }
`;
/** A world's city lights (needs BLOCK). */
export const LAMPS = `// City lights: points on a grid that thins out where nobody lives, at two sizes, and the roads between.
float lamps(vec2 p,float K,float fw,float dens){ vec2 q=p*K; float f=fw*K; vec2 i=floor(q); float s=0.; float w=max(.16,f*.8);
  if(f<1.4) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); float r=h21(c+K); if(r<dens){ vec2 at=c+.15+.7*vec2(h21(c+7.1),h21(c+13.7)); vec2 e=q-at; s+=(.35+2.2*pow(h21(c+23.),4.))*exp(-dot(e,e)/(w*w)); } }
  return mix(s*min(1.,.03/(w*w)+.15),dens*.10,smoothstep(.5,1.4,f)); }
`;

/** The finished picture: spill, rays of light past the ship, the wave bending the picture, film tone, grain. */
export const FINAL_FS = `
in vec2 uv; out vec4 o; uniform sampler2D t,b1,b2; uniform vec2 res,eyeUV; uniform vec3 rayCol,flashCol; uniform float T,rays,flash,shake,open,ripple,rippleK,vig,desat;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 film(vec3 x){ x*=.82; const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
void main(){
  vec2 as=vec2(res.x/res.y,1.); vec2 p=uv; vec2 q=(uv-eyeUV)*as; float ql=length(q*vec2(1.,1.25));
  if(rippleK>0.){ float x=(ql-ripple)/(.05+.12*ripple); p-=q/as/max(ql,.01)*x*exp(-x*x)*.045*rippleK; }
  vec2 c=uv-.5; float r2=dot(c,c); vec2 ab=c*r2*(.0045+.022*shake)+(rippleK>0.?(uv-p)*.18:vec2(0.));
  vec3 x=vec3(texture(t,p-ab).r,texture(t,p).g,texture(t,p+ab).b);
  x+=texture(b1,p).rgb*.17;
  vec3 st=vec3(0.); for(int i=-10;i<=10;i++){ float f=float(i); st+=texture(b2,p+vec2(f*.019,0.)).rgb*exp(-abs(f)*.24); } x+=st*mix(vec3(.45,.72,1.),rayCol,.5)*.009;
  if(rays>0.){ vec2 d=(eyeUV-uv)/22.; float j=h1(gl_FragCoord.xy+T); vec3 g=vec3(0.); vec2 w=uv+d*j; for(int i=0;i<18;i++){ g+=min(texture(b2,w).rgb,vec3(9.))*exp(-float(i)*.02); w+=d; } x+=g*rayCol*rays*.018*exp(-length(q)*1.3); }
  x*=1.-vig*smoothstep(.12,.62,r2);
  x+=flashCol*flash*(.045+1.6*exp(-ql*3.0)+1.4*flash*flash);
  x=mix(x,vec3(dot(x,vec3(.3,.55,.15))),desat);
  x=film(x*open); x=pow(x,vec3(1./2.2)); x+=(h1(gl_FragCoord.xy+fract(T*7.13)*311.)-.5)*.024*(1.-x*.7);
  o=vec4(x,1.); }`;
