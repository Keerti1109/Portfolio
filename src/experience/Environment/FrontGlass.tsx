import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { lowPower, reduced } from '../../hooks/useResponsive'
import { vertex } from '../../shaders/displacement'
import type { Rig } from '../../animations/claw'
import { noise } from '../../shaders/noise'

const matchMediaCoarse = matchMedia('(pointer: coarse)')
// A small, cursor-sized copy of the front buffer is enough for a real
// refractive spot on the glass. No second scene render or full-screen FBO.
const windowShader = `
uniform sampler2D beneath;
uniform vec2 uViewport;
uniform vec2 uOrigin;
uniform vec2 uFocus;
uniform float uRadius;
uniform float uStrength;
uniform float uGlide;
varying vec2 uvScreen;
${noise}
void main(){
 vec2 pixel=gl_FragCoord.xy;
 vec2 delta=pixel-uFocus;
 float radius=length(delta)/uRadius;
 float lens=(1.-smoothstep(.25,1.,radius))*uStrength;
 vec2 distanceToEdge=min(pixel,uViewport-pixel);
 float rim=1.-smoothstep(0.,8.,min(distanceToEdge.x,distanceToEdge.y));
 float highlight=exp(-pow(abs(uvScreen.x+.23*uvScreen.y-.265-uGlide),2.)*440.);
 float glint=hash(pixel);
 float haze=.004+.035*highlight+.16*rim+.12*pow(1.-uvScreen.y,22.);
 vec3 col=vec3(.98,.985,1.);
 float alpha=haze+.071*glint*glint;
 if(lens>.001){
   vec2 offset=delta*(1.-.094*lens);
   vec2 coordinate=(uFocus+offset-uOrigin)/192.;
   vec2 shift=delta/192.*.022*lens;
   vec3 base=texture2D(beneath,coordinate).rgb;
   base.r=texture2D(beneath,coordinate+shift).r;
   base.b=texture2D(beneath,coordinate-shift).b;
   col=mix(base,col,haze);
   alpha=smoothstep(0.,.15,lens);
 }
 gl_FragColor=vec4(col,alpha);
}
`
export function FrontGlass({ rig }: { rig: Rig }) {
  const pane = useRef<T.ShaderMaterial>(null!)
  const uniforms = useMemo(() => {
    const texture = new T.FramebufferTexture(192, 192)
    texture.magFilter = texture.minFilter = T.LinearFilter
    return {
      beneath: { value: texture },
      uViewport: { value: new T.Vector2() },
      uFocus: { value: new T.Vector2(-100, -100) },
      uOrigin: { value: new T.Vector2() },
      uRadius: { value: 70 },
      uStrength: { value: 0 },
      uGlide: { value: 0 },
    }
  }, [])
  const previous = useRef(new T.Vector2())
  useEffect(() => () => uniforms.beneath.value.dispose(), [uniforms])
  useFrame(({ gl, pointer }, dt) => {
    const size = gl.getDrawingBufferSize(uniforms.uViewport.value)
    const focus = uniforms.uFocus.value.set(((pointer.x + 1) * size.x) / 2, ((pointer.y + 1) * size.y) / 2)
    const moving = pointer.distanceToSquared(previous.current) > 1e-7
    previous.current.copy(pointer)
    const enabled = !lowPower() && !matchMediaCoarse.matches && !reduced() && Math.min(size.x, size.y) >= 192
    uniforms.uStrength.value = T.MathUtils.damp(
      uniforms.uStrength.value,
      enabled && moving ? 1 : 0,
      moving ? 23 : 5,
      dt,
    )
    if (!enabled || uniforms.uStrength.value < 0.007) uniforms.uStrength.value = 0
    pane.current.uniforms.uStrength.value = uniforms.uStrength.value
    pane.current.uniforms.uGlide.value = reduced() ? 0 : rig.x * 0.005 + rig.swing * 0.034
    pane.current.uniforms.uRadius.value = Math.min(92, 68 * gl.getPixelRatio())
    uniforms.uOrigin.value.set(
      T.MathUtils.clamp(Math.round(focus.x) - 96, 0, size.x - 192),
      T.MathUtils.clamp(Math.round(focus.y) - 96, 0, size.y - 192),
    )
  })
  return (
    <mesh
      renderOrder={1000}
      frustumCulled={false}
      onBeforeRender={(gl) => {
        if (uniforms.uStrength.value > 0)
          gl.copyFramebufferToTexture(uniforms.beneath.value, uniforms.uOrigin.value)
      }}
    >
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={pane}
        vertexShader={vertex}
        fragmentShader={windowShader}
        transparent
        depthWrite={false}
        depthTest={false}
        uniforms={uniforms}
      />
    </mesh>
  )
}
