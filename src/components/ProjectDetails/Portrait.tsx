import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Shadow } from '@react-three/drei'
import { MathUtils, NeutralToneMapping, type Group } from 'three'
import { Kirti } from '../../experience/Scene/Kirti'
import { projects, ABOUT } from '../../data/projects'
import { maxDpr, useReducedMotion, useHidden } from '../../hooks/useResponsive'
import styles from './projects.module.css'

function FirstFrame({ onReady }: { onReady: () => void }) {
  const rendered = useRef(false)
  useFrame(() => {
    if (rendered.current) onReady()
    rendered.current = true
  })
  return null
}

function Turntable({ close }: { close: boolean }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const reduced = useReducedMotion()
  useLayoutEffect(() => {
    const orbit = controls.current!
    // Refocus the actual camera, keeping the same model and WebGL context.
    orbit.target.set(0, close ? 3.21 : 2, 0)
    orbit.object.position.set(0, close ? 3.62 : 2.62, close ? 3.28 : 7.1)
    orbit.update()
  }, [close])
  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      enableZoom={false}
      autoRotate={!reduced && !close}
      autoRotateSpeed={0.46}
      minPolarAngle={MathUtils.degToRad(69)}
      maxPolarAngle={MathUtils.degToRad(98)}
    />
  )
}

export default function Portrait({ model }: { model?: Group }) {
  const hidden = useHidden()
  const [view, setView] = useState<'figure' | 'close' | 'photo'>('figure')
  const [loaded, setLoaded] = useState(false)
  const close = view === 'close'
  const photo = view === 'photo' || !model
  return (
    <div className={styles.portrait} data-close={close}>
      <img
        style={!photo ? { position: 'absolute', height: '80%', pointerEvents: 'none' } : undefined}
        hidden={!photo && loaded}
        src={projects[ABOUT].images[0]}
        alt="Illustration of Kirti in a navy suit"
      />
      {model && !photo && (
        <Canvas
          frameloop={hidden ? 'never' : 'always'}
          style={{ opacity: loaded ? 1 : 0 }}
          camera={{ position: [0, 2.62, 7.1], fov: 35 }}
          dpr={maxDpr('profile')}
          flat
          gl={{ alpha: true, antialias: true }}
          onCreated={({ gl }) => {
            gl.toneMapping = NeutralToneMapping
            gl.domElement.setAttribute('aria-label', '3D miniature of Kirti. Drag to rotate.')
            gl.domElement.addEventListener('webglcontextlost', () => setView('photo'), { once: true })
          }}
        >
          <hemisphereLight intensity={1.4} color="#fffbf5" groundColor="#e7edff" />
          <directionalLight intensity={2.25} position={[-4, 5, 8]} />
          <directionalLight intensity={0.65} color="#d1e2ff" position={[5, 1, 3]} />
          <directionalLight intensity={2.55} color="#ffe1bc" position={[5, 5, -4]} />
          {!close && (
            <Shadow position={[-0.05, 0, 0.04]} scale={[1.18, 0.82, 1]} opacity={0.32} colorStop={0.12} />
          )}
          <Kirti model={model} preview />
          {!loaded && <FirstFrame onReady={() => setLoaded(true)} />}
          <Turntable close={close} />
        </Canvas>
      )}
      {model && (
        <div className={styles.viewControls}>
          <button aria-pressed={view === 'figure'} onClick={() => setView('figure')}>
            3D model
          </button>
          <button aria-pressed={close} onClick={() => setView('close')}>
            Close-up
          </button>
          <button
            aria-pressed={photo}
            onClick={() => {
              setLoaded(false)
              setView('photo')
            }}
          >
            Portrait
          </button>
          {!photo && <span>Drag to turn ↔</span>}
        </div>
      )}
    </div>
  )
}
