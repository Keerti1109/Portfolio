import * as T from 'three'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { ABOUT } from '../../data/projects'
import { mechanics, timed, ease, type Rig } from '../../animations/claw'
import type { Layout } from '../Scene/layout'
import { Cable } from '../Cable'
import { reduced } from '../../hooks/useResponsive'
function ribbon(points: number[][], width: number, depth: number) {
  const shape = new T.Shape(),
    curve = new T.CatmullRomCurve3(points.map(([x, y]) => new T.Vector3(x, y, 0)))
  const path = curve.getPoints(22)
  const edges = path.map((pt, i) => {
    const normal = curve.getTangent(i / 22),
      d = new T.Vector3(-normal.y, normal.x, 0).multiplyScalar(width * 0.5)
    return [pt.clone().add(d), pt.clone().sub(d)]
  })
  const vertices = edges.map((e) => e[0]).concat(edges.reverse().map((e) => e[1]))
  vertices.forEach(({ x, y }, i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  return new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.006,
    bevelThickness: 0.006,
    bevelSegments: 2,
  }).translate(0, 0, -depth / 2)
}
export function Claw({ rig, layout }: { rig: Rig; layout: Layout }) {
  const main = useRef<T.Group>(null!),
    fingers = useRef<T.Group[]>([])
  const size = layout.s / 1.115
  const parts = useMemo(
    () => ({
      metal: new T.MeshStandardMaterial({
        metalness: 1,
        roughness: 0.139,
        color: '#f1f2f6',
        envMapIntensity: 1.73,
      }),
      band: new T.MeshStandardMaterial({
        metalness: 0.94,
        roughness: 0.31,
        color: '#cbc9c4',
        envMapIntensity: 1.65,
      }),
      rubber: new T.MeshStandardMaterial({ metalness: 0.085, roughness: 0.54, color: '#16161a' }),
      arm: ribbon(
        [
          [0, 0],
          [0.204, -0.106],
          [0.296, -0.4],
          [0.32, -0.682],
          [0.29, -0.917],
          [0.18, -1.077],
        ],
        0.019,
        0.058,
      ),
      tip: ribbon(
        [
          [0.311, -0.835],
          [0.279, -0.948],
          [0.14, -1.148],
        ],
        0.029,
        0.079,
      ),
      link: ribbon(
        [
          [-0.267, 0.376],
          [-0.196, 0.168],
          [0, 0],
        ],
        0.047,
        0.051,
      ),
    }),
    [],
  )
  const { metal, band, rubber } = parts
  const tip = useMemo(() => new T.Vector3(), [])
  const inverse = useMemo(() => new T.Quaternion(), [])
  // Stop each hinged rubber pad at the first face of the oriented prize box.
  function contact(finger: T.Group) {
    const halfX = layout.s * (rig.held === ABOUT ? 0.935 : 0.5)
    let lo = -0.064,
      hi = 0.235
    for (let n = 0; n < 8; n++) {
      const a = (lo + hi) / 2,
        c = Math.cos(a),
        d = Math.sin(a)
      tip
        .set(0.39 + 0.14 * c + 1.148 * d, 0.14 * d - 1.148 * c, 0)
        .multiplyScalar(size)
        .applyQuaternion(finger.parent!.quaternion)
        .applyQuaternion(main.current.quaternion)
        .add(main.current.position)
        .sub(rig.hold)
        .applyQuaternion(inverse)
      if (Math.max(Math.abs(tip.x) - halfX, Math.abs(tip.z) - layout.s * 0.5) > mechanics.pad * size) hi = a
      else lo = a
    }
    return hi
  }
  useFrame(({ clock }) => {
    main.current.position.set(rig.x, rig.y, rig.z)
    main.current.rotation.set(
      rig.depthSwing,
      rig.angle + 0.404,
      rig.swing + (reduced() || rig.contact ? 0 : 0.006 * Math.sin(clock.elapsedTime * 2.1)),
      'ZXY',
    )
    if (rig.held >= 0) inverse.copy(rig.rotation).invert()
    for (let i = 0; i < 3; i++) {
      const finger = fingers.current[i]
      let angle = rig.grip
      if (rig.phase === 'GRABBING') {
        const delay = mechanics.lag * i
        const progress = T.MathUtils.clamp((rig.elapsed - delay) / (timed.GRABBING![0] - delay), 0, 1)
        angle = mechanics.open * (1 - ease(progress))
      }
      if (rig.held >= 0 && rig.contact > 0) angle = Math.max(angle, contact(finger))
      finger.rotation.z = angle
    }
  }, -1)
  return (
    <>
      <Cable anchor={main} rig={rig} layout={layout} scale={size} />
      <group ref={main} scale={size}>
        {(
          [
            [0.163, 0.163, 0.645, 0.65, metal],
            [0.2, 0.2, 0.102, 0.625, band],
            [0.182, 0.182, 0.028, 0.695, metal],
            [0.145, 0.17, 0.095, 0.353, metal],
            [0.21, 0.21, 0.061, 0.305, band],
            [0.133, 0.134, 0.064, 0.239, rubber],
            [0.166, 0.166, 0.049, 0.19, metal],
            [0.066, 0.066, 0.22, 0.066, metal],
            [0.215, 0.27, 0.067, -0.02, metal],
            [0.12, 0.12, 0.026, 0.993, band],
            [0.04, 0.04, 0.164, 0.937, metal],
          ] as const
        ).map(([r, t, len, y, m], i) => (
          <mesh key={i} position-y={y} material={m} castShadow>
            <cylinderGeometry args={[r, t, len, 48]} />
          </mesh>
        ))}
        {[0, 1, 2].map((i) => (
          <group key={i} rotation-y={-Math.PI / 6 + (i * 2 * Math.PI) / 3}>
            <mesh position={[0.283, -0.011, 0]} material={band}>
              <boxGeometry args={[0.235, 0.079, 0.093]} />
            </mesh>
            <mesh position={[0.39, 0, 0]} material={metal} geometry={parts.link} />
            <group
              position={[0.39, 0, 0]}
              ref={(g) => {
                if (g) fingers.current[i] = g
              }}
            >
              <mesh geometry={parts.arm} material={metal} castShadow />
              <mesh geometry={parts.tip} material={rubber} />
              <mesh rotation-x={Math.PI / 2} material={band}>
                <cylinderGeometry args={[0.053, 0.053, 0.14, 24]} />
              </mesh>
              <mesh rotation-x={Math.PI / 2} material={metal}>
                <cylinderGeometry args={[0.029, 0.029, 0.155, 12]} />
              </mesh>
            </group>
          </group>
        ))}
      </group>
    </>
  )
}
