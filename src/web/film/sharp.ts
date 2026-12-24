/**
 * The last step of a high-detail film: the finished picture laid out at the screen's own resolution.
 * Drawn with fewer points than the screen has, it is not simply stretched (that looks soft and
 * blocky): each point leans along the edges found round it, so lines stay thin and clean. The film
 * grain is added here, one grain a screen point; stretched grain looked like a badly compressed
 * video. Looks only.
 *
 * `t`: the finished picture (0..1, as shown), `src`: its size, `out0`: the size drawn to, `T`: time.
 */
export const SHARP_FS = `
in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 src,out0; uniform float T;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
vec3 at(ivec2 p){ return texelFetch(t,clamp(p,ivec2(0),ivec2(src)-1),0).rgb; }
void main(){
  vec3 x;
  if(src.x>=out0.x*.98) x=texture(t,uv).rgb;
  else {
    vec2 p=uv*src-.5; ivec2 b=ivec2(floor(p)); vec2 f=p-vec2(b);
    // The twelve points round this one: a 4 x 4 block without its corners.
    vec3 c[12]; float l[12]; const ivec2 at0[12]=ivec2[12](ivec2(0,-1),ivec2(1,-1),ivec2(-1,0),ivec2(0,0),ivec2(1,0),ivec2(2,0),ivec2(-1,1),ivec2(0,1),ivec2(1,1),ivec2(2,1),ivec2(0,2),ivec2(1,2));
    for(int i=0;i<12;i++){ c[i]=at(b+at0[i]); l[i]=lum(c[i]); }
    // Which way the brightness changes here, and how clean an edge it is.
    vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
    vec2 g=w.x*vec2(l[4]-l[2],l[7]-l[0])+w.y*vec2(l[5]-l[3],l[8]-l[1])+w.z*vec2(l[8]-l[6],l[10]-l[3])+w.w*vec2(l[9]-l[7],l[11]-l[4]);
    vec4 flatx=vec4(abs(l[4]-l[3])+abs(l[3]-l[2]),abs(l[5]-l[4])+abs(l[4]-l[3]),abs(l[8]-l[7])+abs(l[7]-l[6]),abs(l[9]-l[8])+abs(l[8]-l[7]));
    vec4 flaty=vec4(abs(l[7]-l[3])+abs(l[3]-l[0]),abs(l[8]-l[4])+abs(l[4]-l[1]),abs(l[10]-l[7])+abs(l[7]-l[3]),abs(l[11]-l[8])+abs(l[8]-l[4]));
    float gl=length(g); float edge=clamp(gl/max(length(vec2(dot(flatx,w),dot(flaty,w))),1e-3),0.,1.); edge*=edge*smoothstep(.004,.03,gl);
    vec2 d=gl>1e-4?g/gl:vec2(1.,0.);
    // Across an edge the kernel is narrow, along it long.
    vec2 size=vec2(1.+.18*edge,1.-.42*edge); float lobe=mix(.30,.21,edge);
    vec3 sum=vec3(0.); float ws=0.;
    for(int i=0;i<12;i++){ vec2 q=vec2(at0[i])-f; q=vec2(dot(q,d),dot(q,vec2(-d.y,d.x)))*size; float r=min(dot(q,q),1./lobe); float a=.4*r-1.; float k=lobe*r-1.; float v=(1.5625*a*a-.5625)*k*k; sum+=c[i]*v; ws+=v; }
    // Never brighter or darker than the four points round it: no halos.
    x=clamp(sum/ws,min(min(c[3],c[4]),min(c[7],c[8])),max(max(c[3],c[4]),max(c[7],c[8])));
  }
  x+=(h1(gl_FragCoord.xy+fract(T*7.13)*311.)-.5)*.022*(1.-x*.7);
  o=vec4(x,1.); }`;
