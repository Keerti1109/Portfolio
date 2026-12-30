import { useEffect, useRef } from 'react'
import { Canvas, useThree, useFrame } from '@react-three/fiber'
import { gsap } from 'gsap'
import { NeutralToneMapping, MathUtils, type Group } from 'three'
import { Glass } from '../../experience/Environment'
import { Kirti } from '../../experience/Scene/Kirti'
import { update, useExperience } from '../../store/experienceStore'
import { entry, step } from '../../animations/loader'
import { maxDpr, reduced, useHidden } from '../../hooks/useResponsive'
import styles from './loader.module.css'
export function Loader({ model }: { model?: Group }) {
  const hidden = useHidden()
  useEffect(() => {
    timeline.current?.paused(hidden)
  }, [hidden])
  const value = useExperience((s) => s.progress),
    cover = useRef<HTMLDivElement>(null)
  const timeline = useRef<gsap.core.Timeline | null>(null)
  const dissolve = useRef({ value: 0 })
  useEffect(
    () => () => {
      timeline.current?.kill()
    },
    [],
  )
  function enter() {
    if (timeline.current) return
    const el = cover.current!
    const instant = reduced()
    entry.time = 0
    update({ entering: true })
    timeline.current = gsap
      .timeline({
        onComplete: () => {
          update({ ready: true, entering: false })
        },
      })
      .to(entry, { time: entry.end, duration: instant ? 0.05 : entry.end, ease: 'none' }, 0)
      .to(
        el.querySelector('section'),
        {
          opacity: 0,
          y: instant ? 0 : 10,
          duration: instant ? 0 : 0.24,
          ease: 'power2.in',
        },
        0,
      )
      .to(
        dissolve.current,
        { value: 1, duration: instant ? 0 : 0.61, ease: 'power1.inOut' },
        instant ? 0 : entry.dissolve,
      )
      .to(
        el,
        { opacity: 0, duration: instant ? 0.05 : 0.055, ease: 'power1.out' },
        instant ? 0 : entry.handoff,
      )
  }
  return (
    <div ref={cover} className={styles.cover} data-testid="loader">
      <Canvas
        frameloop={hidden ? 'never' : 'always'}
        orthographic
        dpr={maxDpr('loader')}
        flat
        onCreated={({ gl }) => {
          gl.toneMapping = NeutralToneMapping
        }}
        camera={{ zoom: 1, position: [0, 0, 10], near: 0.1, far: 1000 }}
        gl={{ alpha: true, antialias: true }}
      >
        <Glass loader reveal={dissolve.current} />
        <hemisphereLight intensity={1.4} color="#fffbf8" groundColor="#edeaff" />
        <directionalLight position={[-4, 6, 8]} intensity={2.5} />
        <directionalLight position={[4, 3, -5]} color="#ffe3c9" intensity={2.2} />
        {model && <LoaderModel model={model} />}
      </Canvas>
      <section className={value === 100 ? styles.ready : undefined}>
        <div className={styles.title}>Get ready for action</div>
        {value === 100 ? (
          <button data-testid="enter" onClick={enter}>
            <span>Drop me in</span>
          </button>
        ) : (
          <>
            <div
              role="progressbar"
              aria-label="Loading portfolio"
              aria-valuenow={value}
              className={styles.progress}
            >
              {Array.from({ length: 20 }, (_, i) => (
                <i key={i} style={{ visibility: value >= 5 * (i + 1) ? 'visible' : 'hidden' }} />
              ))}
            </div>
            <output>{value}%</output>
          </>
        )}
      </section>
    </div>
  )
}
function LoaderModel({ model }: { model: Group }) {
  const { width, height } = useThree((s) => s.size)
  const landscape = height <= 500 && width / height >= 1.7
  const unit = Math.min(width / 56.25, height / (landscape ? 25 : 35.15625))
  const floor = landscape ? -0.31 * unit : Math.min(height * 0.23, 80 - unit * 0.82)
  // Keep her feet on the same mark, with enough room to read her face on a phone.
  const size = Math.min(height * 0.46 - floor, Math.max(unit * 7.74, Math.min(138, height * 0.18)))
  const actor = useRef<Group>(null!),
    shadow = useRef<Group>(null!)
  const elapsed = useRef(0)
  useFrame((_, dt) => {
    elapsed.current += Math.min(0.06, dt)
    const instant = reduced()
    const t = instant ? 0 : entry.time
    const arriving = instant ? 0 : 1 - step(elapsed.current, 0, 0.42)
    const travel = step(t, entry.bend, entry.handoff)
    const fall = Math.max(0, (t - entry.apex) / (entry.handoff - entry.apex))
    const jump = step(t, entry.bend, entry.apex) * Math.min(62, size * 0.27)
    const scale = MathUtils.lerp(size / 4, entry.pixels || size / 4, travel)
    const seatY = entry.seat.y * height * 0.5 + 0.52 * scale
    const fromY = floor + (1.744 * size) / 4
    actor.current.position.set(
      entry.seat.x * width * 0.5 * travel,
      MathUtils.lerp(fromY + jump, seatY, Math.min(1, fall * fall)) - 1.744 * scale + arriving * size * 0.57,
      -400,
    )
    actor.current.scale.setScalar(scale)
    actor.current.rotation.set(
      0.13,
      -0.15 * arriving - 0.16 * Math.sin(travel * Math.PI),
      0.045 * Math.sin(travel * Math.PI),
    )
    actor.current.visible = t < entry.handoff + 0.055
    shadow.current.visible = t < entry.apex
    shadow.current.scale.setScalar((size / 4) * (1 - 0.6 * step(t, entry.bend, entry.apex)))
  })
  return (
    <>
      <group ref={shadow} position={[0, floor, -400]} rotation-x={0.13}>
        <mesh position={[-0.44, 0.22, -1.2]} scale={[0.64, 0.185, 1]} rotation-z={-0.32}>
          <circleGeometry args={[1, 32]} />
          <meshBasicMaterial transparent opacity={0.21} color="#363412" depthWrite={false} />
        </mesh>
      </group>
      <group ref={actor}>
        <Kirti model={model} />
      </group>
    </>
  )
}
