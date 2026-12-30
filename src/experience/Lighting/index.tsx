import type { Texture } from 'three'
import { useThree } from '@react-three/fiber'
import { lowPower } from '../../hooks/useResponsive'
export function Lighting({ studio }: { studio: Texture }) {
  const compact = useThree((s) => s.size.width < 600 || s.size.height < 500)
  const res = lowPower() || compact ? 512 : 1024
  return (
    <>
      <primitive object={studio} attach="environment" />
      <ambientLight intensity={0.25} />
      <hemisphereLight color="#fffaf4" groundColor="#d3cceb" intensity={0.27} />
      <directionalLight
        position={[-4, 7, 3]}
        intensity={2.24}
        color="#fffaf4"
        castShadow
        shadow-mapSize-width={res}
        shadow-mapSize-height={res}
        shadow-camera-near={0.5}
        shadow-camera-far={26}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-normalBias={0.007}
        shadow-bias={-0.00019}
        shadow-radius={3}
      />
      <directionalLight position={[3, 3, -5]} intensity={1.49} color="#fffaf4" />
    </>
  )
}
