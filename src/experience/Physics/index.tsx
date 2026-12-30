import { CuboidCollider, RigidBody } from '@react-three/rapier'
import type { Layout } from '../Scene/layout'
export function Enclosure({ layout }: { layout: Layout }) {
  const { span, offset, slots, s } = layout
  return (
    <RigidBody type="fixed" colliders={false} friction={0.82}>
      <CuboidCollider args={[span, 0.1, 6]} position={[offset, -0.1, 0]} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <CuboidCollider args={[0.1, 3, 5]} position={[offset + side * (span * 0.51 + 0.1), 2.5, 0]} />
          <CuboidCollider args={[span, 3, 0.1]} position={[offset, 2.5, side * 2.33 * s]} />
        </group>
      ))}
      {slots.map(
        ({ x, base, z }, i) =>
          base > 0 && (
            <CuboidCollider key={i} args={[s * 0.56, base / 2, s * 0.58]} position={[x, base / 2, z]} />
          ),
      )}
    </RigidBody>
  )
}
