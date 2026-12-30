export const lens = `
float glassLens(vec2 d){
 return 1.-smoothstep(.012,.155,length(d));
}
`
