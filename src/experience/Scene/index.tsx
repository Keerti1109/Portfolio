import { memo, Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Physics, type RapierRigidBody } from '@react-three/rapier'
import { AdaptiveDpr } from '@react-three/drei'
import * as T from 'three'
import { layout, type Layout } from './layout'
import type { Assets } from './assets'
import { maxDpr, lowPower, useHidden } from '../../hooks/useResponsive'
import { useMouse } from '../../hooks/useMouse'
import { usePhysics } from '../../hooks/usePhysics'
import { read, update, useExperience } from '../../store/experienceStore'
import { rig } from '../../animations/claw'
import { Camera } from '../Camera'
import { Enclosure } from '../Physics'
import { Claw } from '../Claw'
import { Glass } from '../Environment'
import { FrontGlass } from '../Environment/FrontGlass'
import { Lighting } from '../Lighting'
import { Pit } from '../ClawMachine/Pit'
import { Cubes } from '../ProjectCube'

function Machine({ assets, layout: l }: { assets: Assets; layout: Layout }) {
  const r = useMemo(rig, [])
  const bodies = useMemo<(RapierRigidBody | null)[]>(() => [], [])
  useMouse(l, r, bodies)
  usePhysics(l, r, bodies)
  const frames = useRef(0),
    slow = useRef(0)
  useFrame(({ performance }, dt) => {
    if (frames.current === 0 && read().progress < 93) update({ progress: 93 })
    if (++frames.current === 3 && read().progress < 100) update({ progress: 100 })
    if (frames.current > 25) {
      slow.current = dt > 0.032 ? slow.current + 1 : Math.max(0, slow.current - 1)
      if (slow.current >= 10) {
        performance.regress()
        slow.current = 0
      }
    }
  })
  useEffect(
    () => () => {
      if (!read().panel) update({ phase: 'IDLE', target: -1, missed: false, picking: false })
    },
    [],
  )
  return (
    <>
      <Camera layout={l} rig={r} />
      <Glass rig={r} />
      <Lighting studio={assets.studio} />
      <Claw layout={l} rig={r} />
      <Enclosure layout={l} />
      <Pit layout={l} rig={r} />
      <Cubes bodies={bodies} assets={assets} layout={l} rig={r} />
      <FrontGlass rig={r} />
    </>
  )
}
function Level({ assets }: { assets: Assets }) {
  const { size, gl } = useThree()
  const l = useMemo(() => layout(size.width, size.height), [size.width, size.height])
  useEffect(() => {
    const lost = (e: Event) => {
      e.preventDefault()
      read().bypass()
    }
    gl.domElement.addEventListener('webglcontextlost', lost)
    return () => gl.domElement.removeEventListener('webglcontextlost', lost)
  }, [gl])
  return (
    <Physics gravity={[0, -16, 0]} timeStep={1 / 60} interpolate colliders={false}>
      <Machine key={size.width + '-' + size.height} layout={l} assets={assets} />
    </Physics>
  )
}
function Scene({ assets }: { assets: Assets }) {
  const hidden = useHidden()
  const paused = useExperience((s) => s.panel === 'detail' || s.panel === 'index')
  const waiting = useExperience((s) => !s.ready && !s.entering && s.progress === 100)
  return (
    <Canvas
      resize={{ offsetSize: true }}
      frameloop={hidden || paused ? 'never' : waiting ? 'demand' : 'always'}
      shadows={{ type: T.PCFSoftShadowMap }}
      flat
      dpr={maxDpr()}
      performance={{ min: Math.min(1, Math.max(0.76, 1 / maxDpr())), debounce: 3200 }}
      gl={{ antialias: !lowPower(), alpha: false, powerPreference: 'high-performance' }}
      camera={{ position: [0, 6, 14], near: 0.2, far: 140, fov: 27 }}
      onCreated={({ gl }) => {
        gl.toneMapping = T.NeutralToneMapping
        gl.toneMappingExposure = 0.87
        gl.domElement.setAttribute(
          'aria-label',
          'Kirti’s claw machine. Use arrow keys to aim and Space to grab.',
        )
        gl.domElement.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown Space Escape')
        gl.domElement.tabIndex = 0
      }}
    >
      <color attach="background" args={['#d8f38d']} />
      <AdaptiveDpr />
      <Suspense fallback={null}>
        <Level assets={assets} />
      </Suspense>
    </Canvas>
  )
}
export default memo(Scene)
