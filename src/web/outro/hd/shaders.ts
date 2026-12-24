/**
 * What the skies and finishes of the high-detail outros share: soft noise filling space (`tV`, made by
 * kit.ts's noiseBlock), the finish. Looks only.
 */

/** `h21`: a number for a place; `fb`: soft noise with detail, about 0..1. */
export const BLOCK = `uniform sampler3D tV;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float fb(vec3 p){ return texture(tV,p).r*.52+texture(tV,p*2.13+.31).g*.28+texture(tV,p*4.7+.17).b*.14+texture(tV,p*9.7).a*.06; }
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
