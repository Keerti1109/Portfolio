import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Vector2, type ShaderMaterial } from 'three'
import { fragment, vertex } from '../../shaders/dissolve'
import { reduced } from '../../hooks/useResponsive'
import type { Rig } from '../../animations/claw'
export function Glass({ loader = false, reveal,rig }: { loader?: boolean; reveal?: { value: number };rig?:Rig }) {
  const material=useRef<ShaderMaterial>(null!)
  const uniforms = useMemo(
    () => ({
      uSize: { value: new Vector2() },
      uTime: { value: 0 },
      uPointer: { value: new Vector2(-1, -1) },
      uLoader: { value: +loader },
      uDim:{value:0},
      uReveal: reveal || { value: 0 },
    }),
    [loader, reveal],
  )
  useFrame(({ pointer, size, clock }) => {
    const live=material.current.uniforms
    if (reveal) live.uReveal.value=reveal.value
    live.uDim.value=rig?rig.focus:0
    uniforms.uSize.value.set(size.width, size.height)
    if (!reduced()) {
      live.uTime.value = clock.elapsedTime
      if (pointer.lengthSq() > 0) uniforms.uPointer.value.set(pointer.x * 0.5 + 0.5, pointer.y * 0.5 + 0.5)
    }
  })
  return (
    <mesh renderOrder={-100} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial ref={material}
        depthWrite={false}
        depthTest={false}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
      />
    </mesh>
  )
}
