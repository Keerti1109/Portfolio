import { noise } from '../noise'
import { vertex, displacement } from '../displacement'
import { lens } from '../liquidLens'
import { pixelation } from '../pixelation'
export { vertex }
export const fragment = `
uniform vec2 uSize;
uniform vec2 uPointer;
uniform float uTime;
uniform float uLoader;
uniform float uReveal;
uniform float uDim;
varying vec2 uvScreen;
${noise}
${displacement}
${lens}
${pixelation}
void main(){
 vec2 aspect=vec2(uSize.x/uSize.y,1.);
 vec2 uv=uvScreen;
 vec2 d=(uv-uPointer)*aspect;
 float l=glassLens(d);
 vec2 p=displace(uv,d/aspect,l);
 vec2 px=p*uSize;
 float grain=hash(gl_FragCoord.xy)-.5;
 float cell=hash(floor(px/7.));

 if(uLoader>.5){
   vec2 m=floor(px/7.)*7./uSize;
   // Keep the drifting squares at the same CSS pitch in portrait and landscape.
   vec2 q=(m-.5)*aspect;
   float field=sin(7.*q.x+.52*uTime)+cos(q.y*8.+sin(uTime*.43+q.x*9.))+sin(q.x*7.-q.y*9.+.27*uTime);
   float mask=smoothstep(.92,2.45,field+1.25*cell+l);
   vec3 lime=vec3(216.,243.,141.)/255.;
   if(uReveal>0. && uReveal*1.42>cell*.42+uv.x*.34+(1.-uv.y)*.65) discard;
   gl_FragColor=vec4(mix(lime,vec3(1.),mask*grid(px/7.,.16)*.49),1.);
 }else{
   // Diagonal softbox reflected across brushed silver. Its falloff follows
   // the physical aspect of the glass rather than stretching with the UVs.
   float y=1.-p.y;
   float a=aspect.x;
   float left=mix(.026+.586*y, .033+.48*y/(a+.1), smoothstep(.48,1.24,a));
   float right=.147+(.244+.996*y)/a;
   float strip=exp(-abs(p.x-right+.021)*26.*a);
   float spread=mix(.298,.126,smoothstep(.46,1.4,a));
   float beam=smoothstep(left-spread,left+spread,p.x)
      * (1.-smoothstep(right-.285/a,right+.285/a,p.x));
   float center=1.-smoothstep(.08,.73,length(p-vec2(.34,.55)));
   float glow=.643+.036*center+.013*sin(y*3.1) - .033*(1.-smoothstep(.025,.245,p.x));
   vec3 steel=mix(vec3(glow), vec3(.947,.941,.923)+.023*center,beam);
   float g=grid(px/7.,.16);
   steel+=.022*strip-.011*strip*(1.-beam)+.046*g+.011*grid(px/35.,.053)+grain*.093+.011*cell;
   steel+=vec3(grid(px/7.+.24,.2),0.,grid(px/7.-.24,.2))*l*.045;
   float speck=hash(floor((px-vec2(uTime*2.,uTime*3.))/2.));
   steel+=.23*step(.99986,speck);
   gl_FragColor=vec4(steel*(1.-.16*uDim),1.);
 }
}
`
