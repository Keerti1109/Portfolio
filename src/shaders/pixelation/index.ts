export const pixelation = `
float grid(vec2 p,float width) {
 vec2 d=abs(fract(p)-.5);
 return smoothstep(.5-width,.5,max(d.x,d.y));
}
`
