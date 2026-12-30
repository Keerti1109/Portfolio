import { Mesh, Vector4, type MeshStandardMaterial, type Object3D } from 'three'

// The eyelids and pupils are painted into animate.png. Sample within the
// original eye sockets, including the emissive pass, so a blink preserves
// the shading, tilted eye line and identity in both lighting setups.
const expression = `
uniform vec4 expression;
vec2 portrait(vec2 uv) {
  vec2 size = vec2(textureSize(map, 0));
  vec2 px = uv * size;
  vec2 centre = px.x < 202. ? vec2(178.4,120.) : vec2(226.9,113.6);
  vec2 d = px - centre;
  d.y += d.x * .117;
  float socket = 1. - smoothstep(.78, 1.17, length(d / vec2(17.,10.)));
  float blink = expression.z * socket;
  float pupil = 1. - smoothstep(.55,1.,length(d / vec2(11.,7.)));
  px -= expression.xy * pupil * (1. - blink);
  // Compress the visible eye towards the lower lid, then reveal surrounding skin.
  float edge = d.y - 3.;
  px.y += blink * clamp(edge / max(.12, 1.-blink), -12., 6.);
  vec2 mouth = (px - vec2(205.,158.)) / vec2(30.,14.);
  px.y += expression.w * 2.1 * abs(mouth.x) * (1.-smoothstep(.64,1.1,length(mouth)));
  return px / size;
}
`

export function facialControls(head: Object3D) {
  const face = head.getObjectByName('Head_skin') as Mesh
  const base = face.material as MeshStandardMaterial
  const surface = base.clone()
  const value = new Vector4()
  surface.customProgramCacheKey = () => 'kirti-portrait'
  surface.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer)
    shader.uniforms.expression = { value }
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', expression + '\nvoid main() {')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= texture2D(emissiveMap, portrait(vEmissiveMapUv)).rgb;')
      .replaceAll('map, vMapUv,', 'map, portrait(vMapUv),')
  }
  face.material = surface

  // Only move the four catchlights, leaving the earring pearls in place.
  const glints = head.getObjectByName('Head_pearl') as Mesh
  const lashes = head.getObjectByName('Head_lashes') as Mesh
  const fixed = glints.geometry.getAttribute('position')
  glints.geometry = glints.geometry.clone()
  const p = glints.geometry.getAttribute('position')
  let lastX = 0, lastY = 0, lastBlink = 0
  return {
    value,
    apply() {
      const {x,y,z} = value
      if (Math.abs(x-lastX)+Math.abs(y-lastY)+Math.abs(z-lastBlink) < .012) return
      lastX=x; lastY=y; lastBlink=z
      lashes.position.y = -z * .031
      lashes.position.z = z * .005
      for (let i=0;i<p.count;i++) {
        if(fixed.getY(i)<.185) continue
        p.setXYZ(i, fixed.getX(i)+x/254, fixed.getY(i)-y/254, fixed.getZ(i)-.035*z)
      }
      p.needsUpdate = true
    },
    dispose() {
      surface.dispose()
      glints.geometry.dispose()
    }
  }
}
