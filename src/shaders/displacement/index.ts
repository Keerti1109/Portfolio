export const vertex = `
varying vec2 uvScreen;
void main(){ uvScreen=uv; gl_Position=vec4(position.xy,0.,1.); }
`
export const displacement = `
vec2 displace(vec2 coord,vec2 delta,float lens){
 return coord+delta*lens*(.28+.013*sin(50.*length(delta)-uTime*3.));
}
`
