import * as T from 'three'
import bindings from './bindings.json'
import { facialControls } from './face'

// Joint centres use the same portrait coordinates as scripts/model.mjs.
// Left/right refer to screen sides in the rest pose.
const rest = (x: number, y: number, z: number) => new T.Vector3(x - 208, 1038 - y, z).divideScalar(254)
const skinCache = new WeakMap<T.BufferGeometry, T.BufferGeometry>()

function skin(source: T.Mesh, joints: T.Bone[], seated: boolean) {
  const geometry = source.geometry
  const cached = skinCache.get(geometry)
  if (cached) return cached
  const p = geometry.getAttribute('position')
  const indices = new Uint16Array(4 * p.count)
  const weights = new Float32Array(4 * p.count)
  const joint = (name: string) => joints.findIndex((b) => b.name === name)
  let i = 0
  for (const [part, length] of bindings[source.name as keyof typeof bindings] as [string, number][]) {
    const side = part[0]
    const elbow = joint(side + 'Elbow'),
      arm = joint(side + 'Shoulder')
    const wrist = joint(side + 'Wrist'),
      fingers = joint(side + 'Fingers')
    const hip = joint(side + 'Hip'),
      knee = joint(side + 'Knee'),
      ankle = joint(side + 'Ankle')
    const chest = joint('Chest')
    const stop = i + length
    for (; i < stop; i++) {
      const y = 1038 - p.getY(i) * 254
      let a: number,
        b: number,
        w = 0
      switch (part.slice(1)) {
        case 'Sleeve':
          if (y < 300) {
            a = chest
            b = arm
            w = T.MathUtils.smoothstep(y, 222, 272)
          } else {
            a = arm
            b = elbow
            w = T.MathUtils.smoothstep(y, 349, seated ? 396 : 410)
          }
          break
        case 'Hand':
          a = elbow
          b = wrist
          w = T.MathUtils.smoothstep(y, seated ? 434 : 476, seated ? 453 : 502)
          break
        case 'Fingers':
          a = wrist
          b = fingers
          w = T.MathUtils.smoothstep(y, seated ? 451 : 505, seated ? 475 : 532)
          break
        case 'Leg':
          a = hip
          b = knee
          w = T.MathUtils.smoothstep(y, 685, 779)
          break
        case 'Thigh':
          a = b = hip
          break
        case 'Shin':
          a = b = knee
          break
        case 'Foot':
          a = b = ankle
          break
        default:
          throw new Error('Unknown GLB region ' + part)
      }
      indices[i * 4] = a
      indices[i * 4 + 1] = b
      weights[i * 4] = 1 - w
      weights[i * 4 + 1] = w
    }
  }
  if (i !== p.count) throw new Error('Run node scripts/model.mjs --bindings after changing the miniature')
  const g = geometry.clone()
  g.setAttribute('skinIndex', new T.BufferAttribute(indices, 4))
  g.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
  skinCache.set(geometry, g)
  return g
}

export function articulate(model: T.Group, seated: boolean) {
  const doll = model.clone(true)
  const pose = doll.getObjectByName(seated ? 'Sitting' : 'Standing')!
  doll.getObjectByName(seated ? 'Standing' : 'Sitting')!.removeFromParent()
  pose.scale.setScalar(1)
  const joints: T.Bone[] = []
  function pivot(name: string, parent: T.Object3D, x: number, y: number, z = 0) {
    const bone = new T.Bone()
    bone.name = name
    bone.position.copy(parent.worldToLocal(rest(x, y, z)))
    joints.push(bone)
    parent.add(bone)
    return bone
  }

  const pelvis = pivot('Pelvis', doll, 208, 519)
  const spine = pivot('LowerSpine', pelvis, 208, 487)
  const upper = pivot('UpperSpine', spine, 208, 390)
  const chest = pivot('Chest', upper, 208, 285)
  const neck = pivot('Neck', chest, 208, 198)
  const head = doll.getObjectByName('Head')!
  const suit = doll.getObjectByName('Suit')!
  chest.attach(suit.getObjectByName('Suit_gold')!)
  neck.attach(head)
  const face = facialControls(head)
  const crown = pivot('Crown', head, 208, 176)
  const hair = pivot('HairEnds', crown, 208, 173, -53)

  function limb(side: 'L' | 'R') {
    const right = side === 'R'
    const shoulder = pivot(side + 'Shoulder', chest, right ? 297 : 122, 244)
    const elbow = pivot(side + 'Elbow', shoulder, right ? 311 : 109, 378, 17)
    const wrist = pivot(side + 'Wrist', elbow, right ? 242 : 170, seated ? 442 : 484, seated ? 136 : 103)
    const fingers = pivot(side + 'Fingers', wrist, right ? 212 : 203, seated ? 456 : 511, seated ? 162 : 116)
    const x = right ? 252 : 162
    const hip = pivot(side + 'Hip', pelvis, x, 517, 0)
    const knee = seated
      ? pivot(side + 'Knee', hip, x, 544, 190)
      : pivot(side + 'Knee', hip, right ? 234 : 175, 735, right ? 28 : -16)
    const ankle = seated
      ? pivot(side + 'Ankle', knee, x, 710, 205)
      : pivot(side + 'Ankle', knee, right ? 222 : 186, right ? 950 : 938, right ? 13 : -55)
    return { shoulder, elbow, wrist, fingers, hip, knee, ankle, rest: shoulder.position.clone() }
  }
  const left = limb('L'),
    right = limb('R')
  doll.updateMatrixWorld(true)
  const skeleton = new T.Skeleton(joints)
  // Reuse vertex order, paint the jacket from waist to chest, and let
  // only the bottom of the hair trail the head. Both casts use the skin.
  function secondary(name: string, isHair: boolean) {
    const source = doll.getObjectByName(name) as T.Mesh
    const original = source.geometry
    let geometry = skinCache.get(original)
    if (!geometry) {
      geometry = original.clone()
      if (isHair) geometry.translate(0, head.getWorldPosition(new T.Vector3()).y, 0)
      const p = geometry.getAttribute('position')
      const indices = new Uint16Array(p.count * 4),
        weights = new Float32Array(p.count * 4)
      for (let i = 0; i < p.count; i++) {
        const y = 1038 - p.getY(i) * 254
        const lo = isHair ? crown : y > 383 ? upper : chest
        const hi = isHair ? hair : y > 383 ? spine : upper
        const w = isHair
          ? T.MathUtils.smoothstep(y, 154, 302)
          : y > 383
            ? T.MathUtils.smoothstep(y, 383, 485)
            : T.MathUtils.smoothstep(y, 278, 383)
        indices[4 * i] = joints.indexOf(lo)
        indices[4 * i + 1] = joints.indexOf(hi)
        weights[4 * i] = 1 - w
        weights[4 * i + 1] = w
      }
      geometry.setAttribute('skinIndex', new T.BufferAttribute(indices, 4))
      geometry.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
      skinCache.set(original, geometry)
    }
    const mesh = new T.SkinnedMesh(geometry, source.material)
    mesh.name = name
    mesh.bind(skeleton, new T.Matrix4())
    mesh.frustumCulled = false
    source.removeFromParent()
    doll.add(mesh)
  }
  secondary('Head_hair', true)
  secondary('Suit_wool', false)
  for (const source of [...pose.children] as T.Mesh[]) {
    const mesh = new T.SkinnedMesh(skin(source, joints, seated), source.material)
    mesh.name = source.name
    mesh.bind(skeleton, new T.Matrix4())
    mesh.frustumCulled = false
    pose.remove(source)
    pose.add(mesh)
  }
  doll.traverse((m) => {
    m.castShadow = m.receiveShadow = m instanceof T.Mesh
  })
  return {
    doll,
    pelvis,
    spine,
    upper,
    chest,
    neck,
    head,
    hair,
    left,
    right,
    face,
    joints,
    dispose() {
      skeleton.dispose()
      face.dispose()
    },
  }
}
export type Character = ReturnType<typeof articulate>
