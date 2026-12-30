import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import type { RefObject } from 'react'
import { reduced } from '../../hooks/useResponsive'
import { mechanics, type Rig } from '../../animations/claw'
import type { Layout } from '../Scene/layout'

const segments = 284,
  sides = 7
// Retessellate the same tube as the winch unwinds. The coil is perpendicular
// to the tangent of its hanging arc, so the wire gauge remains constant.
function spring() {
  const points = Array.from({ length: segments + 1 }, () => new T.Vector3())
  const radial = new T.Vector3(),
    normal = new T.Vector3(),
    binormal = new T.Vector3(),
    tangent = new T.Vector3()
  const g = new T.BufferGeometry(),
    count = (segments + 1) * sides
  const position = new T.BufferAttribute(new Float32Array(3 * count), 3).setUsage(T.DynamicDrawUsage)
  const normals = new T.BufferAttribute(new Float32Array(3 * count), 3).setUsage(T.DynamicDrawUsage)
  const indices = []
  for (let i = 0; i < segments; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides)
      indices.push(a, b, a + sides, b, b + sides, a + sides)
    }
  g.setAttribute('position', position)
  g.setAttribute('normal', normals)
  g.setIndex(indices)
  const circle = Array.from(
    { length: sides },
    (_, j) => new T.Vector2(Math.cos((j * 2 * Math.PI) / sides), Math.sin((j * 2 * Math.PI) / sides)),
  )
  let span = 0,
    velocity = 0
  let lastY = 0,
    lastX = 0
  const update = (target: number, h: number, dt: number) => {
    if (!lastY || reduced()) {
      span = target
      velocity = 0
    }
    const steps = Math.max(1, Math.ceil(Math.min(dt, 0.08) * 120))
    const delta = Math.min(dt, 0.08) / steps,
      k = mechanics.winch
    for (let i = 0; i < steps; i++) {
      velocity += delta * (k * k * (target - span) - 2 * k * mechanics.coilDamping * velocity)
      span += velocity * delta
    }
    const w = span
    if (Math.abs(h - lastY) + Math.abs(w - lastX) < 0.002) return
    lastX = w
    lastY = h
    // Feed additional turns from the carriage while keeping the lower end fixed.
    const turns = 14.5 + Math.max(0, h - 1.4) * 2.15
    const sag = T.MathUtils.clamp(Math.abs(w) / h, 0.14, 0.9)
    for (let i = 0; i <= segments; i++) {
      const u = i / segments,
        angle = u * 2 * Math.PI * turns,
        r = 0.065 * Math.min(1, u * 25, (1 - u) * 25)
      const dx = w * (1.36 - 0.72 * u),
        dy = h * (1 - sag + 2 * sag * u)
      const a = (Math.sin(angle) * r) / Math.hypot(dx, dy)
      points[i].set(
        w * u * (1.36 - 0.36 * u) - a * dy,
        h * u * (1 - sag + sag * u) + a * dx,
        r * Math.cos(angle),
      )
    }
    normal.set(1, 0, 0)
    for (let i = 0; i <= segments; i++) {
      tangent.subVectors(points[Math.min(i + 1, segments)], points[Math.max(i - 1, 0)]).normalize()
      binormal.crossVectors(tangent, normal).normalize()
      normal.crossVectors(binormal, tangent)
      const p = points[i]
      for (let j = 0; j < sides; j++) {
        const k = i * sides + j
        radial.copy(normal).multiplyScalar(circle[j].x).addScaledVector(binormal, circle[j].y)
        position.setXYZ(k, p.x + 0.018 * radial.x, p.y + 0.018 * radial.y, p.z + 0.018 * radial.z)
        normals.setXYZ(k, radial.x, radial.y, radial.z)
      }
    }
    position.needsUpdate = true
    normals.needsUpdate = true
  }
  return { g, update }
}
export function Cable({
  layout,
  rig,
  scale,
  anchor,
}: {
  anchor: RefObject<T.Group>
  layout: Layout
  rig: Rig
  scale: number
}) {
  const coil = useRef<T.Mesh>(null!),
    rod = useRef<T.Mesh>(null!)
  const wire = useMemo(spring, [])
  const up = useMemo(() => new T.Vector3(0, 1, 0), [])
  const pin = useMemo(() => new T.Vector3(), [])
  useFrame((_, dt) => {
    const { x, y, z } = pin
      .copy(up)
      .multiplyScalar(0.993 * scale)
      .applyQuaternion(anchor.current.quaternion)
      .add(anchor.current.position)
    const length = Math.max(0.45, layout.height * 0.966 - y)
    rod.current.rotation.set(rig.depthSwing * 0.56, 0, rig.swing * 0.56)
    rod.current.scale.y = length + 0.05
    rod.current.position
      .copy(up)
      .multiplyScalar(length * 0.5)
      .applyQuaternion(rod.current.quaternion)
      .add(pin)
    coil.current.position
      .set(0.103 * scale, 0, 0)
      .applyQuaternion(anchor.current.quaternion)
      .add(pin)
    const extension = Math.max(0, (layout.rest - rig.y) / layout.s)
    wire.update(
      (layout.compact ? Math.min(1.91, (layout.width * 0.215) / scale) : 1.44) / (1 + extension * 1.55) -
        rig.swing * 1.35 -
        rig.weight * 0.09,
      length / scale,
      dt,
    )
  })
  return (
    <>
      <mesh ref={rod}>
        <cylinderGeometry args={[0.025 * scale, 0.025 * scale, 1, 16]} />
        <meshStandardMaterial color="#e0dfe3" roughness={0.19} metalness={0.98} envMapIntensity={1.5} />
      </mesh>
      <mesh ref={coil} geometry={wire.g} scale={scale} frustumCulled={false}>
        <meshStandardMaterial color="#16161c" metalness={0.58} roughness={0.2} />
      </mesh>
      <mesh position={[0, layout.height * 0.968, 0]}>
        <boxGeometry args={[layout.width * 1.4, 0.095, 0.18]} />
        <meshStandardMaterial metalness={1} roughness={0.32} />
      </mesh>
    </>
  )
}
