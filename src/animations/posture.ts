import { MathUtils, Quaternion, Vector3, type SkinnedMesh } from 'three'
import type { Character } from '../experience/Scene/rigging'
import { step } from './loader'

export const rhythm = {
  glance: [4, 9],
  posture: [12, 23],
  legs: [5, 11],
  gesture: [21, 36],
  armBlend: 5.6,
  stride: 0.17,
  shoulderDrop: 0.094,
  supportX: 0.54,
  seatY: 1.744,
}
const { randFloat, damp, clamp } = MathUtils
const poses = [
  // left and right support, forward pitch, hip bias, crossed ankles
  [0, 0, 0.024, 0.018, 0],
  [1, 0, 0.042, 0.048, 0],
  [0, 0, 0.083, -0.035, 1],
  [1, 1, -0.052, 0.012, 0],
  [0, 1, 0.058, -0.046, 0],
  [0, 0, -0.035, 0.038, 0],
]
export const between = (range: number[]) => randFloat(range[0], range[1])

// In the seated GLB the two hands have different silhouettes. Measure the
// lowest point in the planted orientation from their actual skinned regions.
function support(c: Character, side: number) {
  const arm = side < 0 ? c.left : c.right
  const { shoulder, elbow, wrist } = arm
  const target = new Vector3(),
    bend = new Vector3(),
    fore = new Vector3(),
    along = new Vector3()
  const inverse = new Quaternion(),
    q1 = new Quaternion(),
    q2 = new Quaternion(),
    q3 = new Quaternion()
  const upperAxis = elbow.position.clone().normalize(),
    foreAxis = wrist.position.clone().normalize()
  const a = elbow.position.length(),
    b = wrist.position.length()
  const palm = arm.fingers.position.clone().normalize()
  const plant = new Quaternion().setFromUnitVectors(palm, new Vector3(-0.24 * side, -0.62, 0.75).normalize())
  const mesh = c.doll.getObjectByName('Sitting_skin') as SkinnedMesh
  const { position, skinIndex } = mesh.geometry.attributes
  const wristId = c.joints.indexOf(wrist),
    origin = wrist.getWorldPosition(new Vector3())
  let drop = 0
  for (let i = 0; i < position.count; i++) {
    if (skinIndex.getX(i) !== wristId && skinIndex.getY(i) !== wristId) continue
    drop = Math.max(drop, -target.fromBufferAttribute(position, i).sub(origin).applyQuaternion(plant).y)
  }
  let blend = 0
  return (dt: number, weight: number, quick: boolean, seatOffset: number) => {
    blend = damp(blend, weight, quick ? 17 : rhythm.armBlend, dt)
    if (blend < 0.001) return 0
    // Work in the chest frame. Neither perspective nor a tilted seat
    // changes the local support plane. A bent elbow is the outward pole.
    const parent = c.chest
    inverse
      .copy(c.pelvis.quaternion)
      .multiply(c.spine.quaternion)
      .multiply(c.upper.quaternion)
      .multiply(c.chest.quaternion)
      .invert()
    target.set(side * rhythm.supportX - clamp(seatOffset, -0.11, 0.11), rhythm.seatY + drop - 0.009, 0.18)
    target.sub(c.doll.position)
    target.x += seatOffset
    target
      .sub(c.pelvis.position)
      .applyQuaternion(q1.copy(c.pelvis.quaternion).invert())
      .sub(c.spine.position)
      .applyQuaternion(q1.copy(c.spine.quaternion).invert())
      .sub(c.upper.position)
      .applyQuaternion(q1.copy(c.upper.quaternion).invert())
      .sub(parent.position)
      .applyQuaternion(q1.copy(parent.quaternion).invert())
      .sub(arm.rest)
    const depression = clamp(target.length() - a - b + 0.013, 0.045, rhythm.shoulderDrop + 0.045)
    shoulder.position.y -= depression * blend
    target.y += depression
    const length = clamp(target.length(), Math.abs(a - b) + 0.001, a + b - 0.003)
    along.copy(target).normalize()
    const projection = (a * a - b * b + length * length) / (2 * length)
    bend.set(side * 0.84, 0, -0.57)
    bend
      .addScaledVector(along, -bend.dot(along))
      .setLength(Math.sqrt(Math.max(0, a * a - projection * projection)))
      .addScaledVector(along, projection)
    fore.copy(along).multiplyScalar(length).sub(bend)
    q1.setFromUnitVectors(upperAxis, bend.normalize())
    q2.setFromUnitVectors(foreAxis, fore.normalize())
    q3.copy(q2).invert().multiply(inverse).multiply(plant)
    shoulder.quaternion.slerp(q1, blend)
    elbow.quaternion.slerp(q1.invert().multiply(q2), blend)
    wrist.quaternion.slerp(q3, blend)
    arm.fingers.rotation.x *= 1 - blend
    return blend
  }
}

export function createPosture(c: Character, seated: boolean) {
  const left = seated ? support(c, -1) : null,
    right = seated ? support(c, 1) : null
  let choice = 1,
    change = between(rhythm.posture),
    shift = 0,
    pitch = 0,
    cross = 0
  let leftKick = 0,
    rightKick = 0,
    legStart = 1.8,
    nextLeg = between(rhythm.legs),
    rate = 2.44,
    foot = 1
  let previousYaw = 0,
    previousPitch = 0,
    hairX = 0,
    hairZ = 0
  const plan = {
    left: 0,
    right: 0,
    tilt: 0,
    bias: 0,
    advance(t: number, dt: number, free: boolean) {
      if (!seated) return
      if (free && t >= change) {
        choice = (choice + 1 + Math.floor(Math.random() * 2)) % poses.length
        change = t + between(rhythm.posture)
      }
      if (free && t >= nextLeg) {
        legStart = t
        nextLeg = t + between(rhythm.legs)
        rate = randFloat(2, 3.1)
        foot *= -1
      }
      const pose = poses[choice]
      const age = t - legStart
      const weight = free ? step(age, 0, 0.75) * (1 - step(age, 2.5, 4.5)) : 0
      const amplitude = weight * rhythm.stride * (1 - cross)
      leftKick = damp(leftKick, amplitude * Math.sin(age * rate) * (foot === 1 ? 0.4 : 1), 9, dt)
      rightKick = damp(
        rightKick,
        amplitude * Math.sin(age * rate * 1.06 + 1.8) * (foot === 1 ? 1 : 0.35),
        8,
        dt,
      )
      shift = damp(shift, free ? pose[3] : 0, 3, dt)
      pitch = damp(pitch, free ? pose[2] : 0, 3, dt)
      // Pass one foot forward before crossing the shins.
      cross = damp(cross, free ? pose[4] : 0, 2.25, dt)
      plan.tilt = pitch
      plan.bias = shift
      plan.left = free ? pose[0] : 0
      plan.right = free ? pose[1] : 0
    },
    legs(dt: number, side: number, impulse: number) {
      const leg = side < 0 ? c.left : c.right
      const lift = side > 0 ? step(cross, 0, 0.52) * 0.39 : 0
      const rotation = side < 0 ? leftKick : rightKick
      leg.knee.rotation.x = -Math.max(0.012, 0.096 + rotation + lift + impulse)
      leg.knee.rotation.z = -side * 0.25 * step(cross, 0.26, 1)
      leg.ankle.rotation.x = damp(leg.ankle.rotation.x, rotation * 0.48 + impulse * 0.43, 6, dt)
      leg.ankle.rotation.y = damp(leg.ankle.rotation.y, side * (0.06 + 0.14 * cross + 0.25 * rotation), 4, dt)
    },
    place(dt: number, l: number, r: number, quick: boolean, x: number) {
      plan.left = left?.(dt, l, quick, x) ?? 0
      plan.right = right?.(dt, r, quick, x) ?? 0
    },
    hair(dt: number, balance: number) {
      const yaw = c.head.rotation.y,
        tilt = c.head.rotation.x
      const speed = 1 / Math.max(dt, 0.008)
      hairZ = damp(hairZ, clamp((yaw - previousYaw) * speed * 0.033 + balance * 0.14, -0.09, 0.09), 8, dt)
      hairX = damp(hairX, clamp((tilt - previousPitch) * speed * 0.024, -0.065, 0.065), 7, dt)
      c.hair.rotation.set(hairX, 0, hairZ)
      previousYaw = yaw
      previousPitch = tilt
    },
  }
  return plan
}
