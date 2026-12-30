import * as T from 'three'
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { read, free } from '../../store/experienceStore'
import { entry, step } from '../../animations/loader'
import { createBed, pitMotion } from '../../animations/pit'
import { ABOUT } from '../../data/projects'
import type { Rig } from '../../animations/claw'
import { fx } from '../../hooks/useAudio'
import type { Layout } from '../Scene/layout'
import { reduced } from '../../hooks/useResponsive'

function Duck() {
  const yellow = '#ffcb0d'
  return (
    <group rotation={[0.1, -0.74, 0]}>
      {(
        [
          [0, 0.05, 0, 0.45, 0.327, 0.54, yellow],
          [0, 0.394, 0.216, 0.311, 0.307, 0.31, yellow],
          [0.373, 0.108, 0.02, 0.122, 0.178, 0.319, yellow],
          [-0.373, 0.108, 0.02, 0.122, 0.178, 0.319, yellow],
          [0, 0.328, 0.497, 0.151, 0.062, 0.152, '#ff5511'],
          [0, 0.294, 0.499, 0.132, 0.048, 0.13, '#f3410a'],
          [0.16, 0.446, 0.466, 0.033, 0.056, 0.03, '#1a1116'],
          [-0.16, 0.446, 0.466, 0.033, 0.056, 0.03, '#1a1116'],
        ] as const
      ).map(([x, y, z, w, h, d, color], i) => (
        <mesh
          key={i}
          position={[x, y, z]}
          scale={[w, h, d]}
          castShadow
          receiveShadow
          rotation-x={i === 2 || i === 3 ? 0.38 : 0}
        >
          <sphereGeometry args={[1, 28, 20]} />
          <meshStandardMaterial color={color} roughness={0.425} envMapIntensity={0.57} />
        </mesh>
      ))}
      <mesh position={[0, 0.243, -0.421]} rotation-x={-0.46} castShadow>
        <coneGeometry args={[0.15, 0.34, 24]} />
        <meshStandardMaterial color={yellow} roughness={0.29} />
      </mesh>
    </group>
  )
}
function Flower() {
  return (
    <group rotation={[0, -0.24, 0.35]}>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh
          position={[0.297 * Math.cos(i * 0.8976), 0.297 * Math.sin(i * 0.8976), 0]}
          key={i}
          scale={[0.164, 0.164, 0.146]}
          castShadow
        >
          <sphereGeometry args={[1, 20, 16]} />
          <meshStandardMaterial color="#ffeaf4" roughness={0.25} />
        </mesh>
      ))}
      <mesh scale={[0.226, 0.226, 0.164]} position-z={0.04}>
        <sphereGeometry />
        <meshStandardMaterial color="#ffb816" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.056, 0.035, 0.194]} scale={[0.018, 0.039, 0.014]}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial color="#20171c" />
        </mesh>
      ))}
    </group>
  )
}
export function Pit({ layout, rig }: { layout: Layout; rig: Rig }) {
  const { span: width, offset, s, compact } = layout
  const mesh = useRef<T.InstancedMesh>(null!),
    group = useRef<T.Group>(null!)
  const flower = useRef<T.Group>(null!)
  const rings = useRef<T.Mesh[]>([])
  const matrix = useMemo(() => new T.Matrix4(), [])
  const pop = useRef(4),
    petal = useRef(4)
  const moving = useRef(false)
  const ripple = (duck: boolean) => {
    const age = duck ? pop : petal
    if (!read().ready || read().panel || !free(read().phase) || age.current < 1.7 || reduced()) return
    age.current = 0
    rig.propAge = 0
    fx(duck ? 'squeak' : 'pop')
  }
  const balls = useMemo(() => {
    let state = 907
    const random = () => (state = (state * 16807) % 2147483647) / 2147483647
    const colors = ['#ed286c', '#ed5490', '#f0e9d7', '#ebe9e5', '#bcd65a', '#a88be6', '#af93ee', '#d7bff6']
    const result = []
    for (let j = 0; j < 17; j++) {
      const z = (j - 6) * 0.481 * s
      for (let i = -Math.ceil(width / s); i <= Math.ceil(width / s); i++) {
        const x = offset + (i + 0.48 * (j % 2) + (random() - 0.5) * 0.44) * 0.528 * s
        const front = compact && j > 8
        const radius = (0.219 + random() * 0.117) * s * (front ? 1.32 : 1)
        const y =
          (random() * 0.244 +
            (j < 5 ? -0.09 : j < 10 ? -0.17 : -0.135) +
            (front
              ? (1 + random() * 0.36) * Math.max(0, Math.min(1, (-x + offset - width * 0.166) / (s * 1.45)))
              : 0)) *
          s
        const depth = z + random() * 0.29
        let nearest = Infinity,
          prize = -1,
          dx = 0,
          dz = 0
        for (let slot = 0; slot < layout.slots.length; slot++) {
          const c = layout.slots[slot],
            a = c.x - x,
            b = c.z - depth
          const rx = Math.abs(a * Math.cos(c.yaw) - b * Math.sin(c.yaw)) - (slot === ABOUT ? 0.935 : 0.5) * s
          const rz = Math.abs(a * Math.sin(c.yaw) + b * Math.cos(c.yaw)) - 0.5 * s
          const distance = Math.max(rx, rz)
          if (distance < nearest) {
            nearest = distance
            prize = slot
            dx = a
            dz = b
          }
        }
        const reach = 1 - T.MathUtils.smoothstep(nearest, 0, 0.72 * s)
        const base = layout.slots[prize].base
        const bed = Math.min(y, base - radius + 0.022 + Math.max(0, nearest) * 1.22)
        const contact = Math.hypot(x - layout.slots[ABOUT].x, depth - layout.slots[ABOUT].z)
        result.push({
          x,
          y: bed,
          z: depth,
          prize,
          dx,
          dz,
          reach,
          contact,
          fill: Math.max(0, y - bed) + radius * 0.22,
          phase: Math.sin(i * 3.73 + j * 1.81),
          tint: 1 - 0.165 * reach,
          radius,
          color: colors[Math.floor(random() * colors.length)],
        })
      }
    }
    return result
  }, [layout, width, s])
  // Local, bounded displacement around the active collider. Keep the rest
  // of the bed asleep and shared in a single instanced draw call.
  const bed = useMemo(() => createBed(balls, s), [balls, s])
  const update = (initial = false) => {
    const instant = initial || reduced()
    const t = instant ? 4 : Math.max(0, rig.shakeAge - 0.18)
    const arriving = read().entering && !instant
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i],
        v = bed.motion[i]
      const u = Math.max(0, t - (i % 11) * 0.012)
      const bounce = Math.max(0, u * (0.56 - u) * 3.95) + Math.max(0, (u - 0.56) * (0.89 - u) * 3.3)
      const fall = arriving
        ? step(entry.time, entry.prizes - 0.12, entry.prizes + 0.12) *
          (1 - step(entry.time, entry.prizes + 0.16, entry.prizes + 0.45 + (i % 9) * 0.037))
        : 0
      const fill = instant || b.prize !== rig.held ? 0 : b.reach * T.MathUtils.smoothstep(rig.lift, 0, 0.46)
      const age = instant ? 4 : rig.seatAge - b.contact * 0.075
      const land =
        age > 0 && age < 0.55
          ? Math.sin(14 * age) * Math.exp(-7 * age) * Math.max(0, 1 - b.contact / (s * 3))
          : 0
      matrix.makeScale(b.radius, b.radius, b.radius)
      matrix.setPosition(
        b.x + v.x + b.phase * s * (bounce * 0.25 + land * 0.085) + b.dx * fill * 0.24,
        b.y +
          v.y +
          s * (fall * (0.32 + 0.16 * b.phase) + bounce * (0.49 + 0.47 * b.phase ** 2) + 0.21 * land) +
          b.fill * fill,
        b.z + v.z + b.dz * fill * 0.22 + b.phase * s * bounce * 0.13,
      )
      mesh.current.setMatrixAt(i, matrix)
      if (initial) mesh.current.setColorAt(i, new T.Color(b.color).multiplyScalar(b.tint))
    }
    mesh.current.instanceMatrix.needsUpdate = true
    if (initial && mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
  }
  useLayoutEffect(() => {
    update(true)
  }, [balls])
  const proximity = (obj: T.Object3D) =>
    reduced()
      ? 0
      : (1 - step(Math.hypot(obj.position.x - rig.x, obj.position.z - rig.z), 0.9 * s, 2.4 * s)) *
        (1 - step(rig.y, 1.2 * s, 3.4 * s))
  useFrame(({ clock }, dt) => {
    const instant = reduced()
    const active =
      !instant &&
      (read().entering ||
        rig.shakeAge < 1.36 ||
        rig.seatAge < 1.3 ||
        (rig.held >= 0 && rig.lift > 0 && rig.lift < 1))
    const interactive = bed.advance(rig, dt, instant)
    if (active || moving.current || interactive) update()
    if (interactive && bed.impact > pitMotion.contactSpeed) fx('pop')
    moving.current = active
    const t = clock.elapsedTime
    rig.propAge += dt
    pop.current += dt
    petal.current += dt
    const arrival = read().entering ? Math.max(0, entry.time - entry.prizes - 0.21) : 5
    const age = Math.min(pop.current, Math.max(0, rig.shakeAge - pitMotion.shakeDelay), arrival)
    const near = proximity(group.current)
    if (rig.shakeAge >= 0.33 && rig.shakeAge - dt < 0.33) fx('squeak')
    const hop = age < 0.66 ? Math.sin((Math.PI * age) / 0.66) * Math.exp(-age * 1.7) : 0
    const wave = instant ? 0 : Math.exp(-4.8 * age) * Math.sin(age * 16)
    const fl = Math.min(petal.current, Math.max(0, rig.shakeAge - 0.18), arrival * 0.86)
    group.current.rotation.z = instant ? 0 : Math.sin(t * 1.33) * 0.014 + wave * 0.58 + near * 0.19
    group.current.rotation.x = instant ? 0 : hop * 0.38 - wave * 0.14
    group.current.position.y = s * (0.149 + 0.21 * wave + 0.32 * hop + 0.075 * near)
    flower.current.rotation.z = instant
      ? 0
      : Math.sin(t * 0.89) * 0.014 +
        Math.exp(-3.9 * fl) * Math.sin(fl * 17) * 0.49 -
        proximity(flower.current) * 0.16
    flower.current.position.y = s * (0.42 + 0.18 * hop + 0.044 * proximity(flower.current))
    for (let i = 0; i < rings.current.length; i++) {
      const ring = rings.current[i]
      const flex = hop * (i === 1 ? 0.29 : 0.64)
      ring.rotation.z = (i % 2 === 0 ? -1 : 1) * (flex + wave * 0.18 + proximity(ring) * 0.13)
      ring.position.y = ring.userData.bed + s * (0.3 * flex + 0.05 * wave)
    }
  })
  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, balls.length]} castShadow receiveShadow>
        <sphereGeometry args={[1, 20, 14]} />
        <meshStandardMaterial
          roughness={0.32}
          envMapIntensity={0.45}
          metalness={0.025}
          onBeforeCompile={(shader) => {
            shader.vertexShader =
              'varying float ambientOcclusion, gloss;\n' +
              shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
        #include <begin_vertex>
        gloss=fract(instanceMatrix[0][0]*37.);
        ambientOcclusion = .135+.83*smoothstep(-.36,.91,normal.y);
      `,
              )
            shader.fragmentShader =
              'varying float ambientOcclusion, gloss;\n' +
              shader.fragmentShader
                .replace(
                  '#include <roughnessmap_fragment>',
                  '#include <roughnessmap_fragment>\nroughnessFactor+=.114*(gloss-.55);',
                )
                .replace(
                  '#include <opaque_fragment>',
                  `
        outgoingLight *= ambientOcclusion;
        #include <opaque_fragment>
      `,
                )
          }}
        />
      </instancedMesh>
      <group
        position={[offset + width * 0.213, 0.149 * s, 2.06 * s]}
        scale={s * 0.78}
        ref={group}
        onPointerEnter={() => ripple(true)}
      >
        <Duck />
      </group>
      <group
        position={[offset - width * 0.012, 0.42 * s, 1.74 * s]}
        scale={s * 0.68}
        ref={flower}
        onPointerEnter={() => ripple(false)}
      >
        <Flower />
      </group>
      {[
        [0.388, 0.15, 1.65, '#eee5fa'],
        [-0.27, 0.47, 1.7, '#db8817'],
        [-0.09, 0.206, 2.2, '#ffafde'],
        [-0.109, 0.27, -1.7, '#ffbbea'],
      ].map(([x, y, z, color], i) => (
        <mesh
          key={i}
          ref={(ring) => {
            if (ring) rings.current[i] = ring
          }}
          userData={{ bed: Number(y) * s }}
          position={[offset + Number(x) * width, Number(y) * s, Number(z) * s]}
          rotation={[0.35 + i * 0.44, i * 0.48, 0]}
          castShadow
          receiveShadow
        >
          <torusGeometry args={[0.264 * s, 0.108 * s, 16, 36]} />
          <meshStandardMaterial color={String(color)} roughness={0.235} metalness={i === 1 ? 0.89 : 0.16} />
        </mesh>
      ))}
      <mesh position={[offset, -0.19, 1.2 * s]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[width * 1.7, s * 8.55]} />
        <meshStandardMaterial color="#5e4963" />
      </mesh>
    </>
  )
}
