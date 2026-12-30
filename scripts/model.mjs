/* Build the miniature in animate.png pixel coordinates. Both poses share the
   same upper body and the same texture, with a pivot at the base of the head. */
import * as T from 'three'
import { sculptHead, necklace } from './head.mjs'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const png = await readFile('animate.png')
const width = png.readUInt32BE(16),
  height = png.readUInt32BE(20)
const kirti = new T.Group()
kirti.name = 'Kirti'
// Preserve the painted colors in shadow, with most of the shading coming
// from the scene lights. Only these finishes sample the source illustration.
function painted(roughness, specularIntensity, fill) {
  return new T.MeshPhysicalMaterial({
    color: new T.Color().setScalar(0.94),
    emissive: new T.Color().setScalar(fill),
    roughness,
    specularIntensity,
  })
}
const materials = {
  wool: painted(0.82, 0.22, 0.185),
  skin: painted(0.63, 0.22, 0.18),
  leather: painted(0.41, 0.42, 0.11),
  hair: new T.MeshPhysicalMaterial({
    color: new T.Color(0x393334).multiplyScalar(2),
    roughness: 0.46,
    specularIntensity: 0.36,
  }),
  lashes: new T.MeshPhysicalMaterial({ color: 0x241412, roughness: 0.7, specularIntensity: 0.12 }),
  pearl: new T.MeshPhysicalMaterial({ color: 0xfff0d7, roughness: 0.24, metalness: 0.12 }),
  gold: new T.MeshPhysicalMaterial({ color: 0xe6ab5a, roughness: 0.29, metalness: 0.52 }),
}
const textured = new Set([materials.wool, materials.skin, materials.leather])
for (const [name, mat] of Object.entries(materials)) mat.name = name
const head = [],
  body = [],
  arms = [],
  standing = [],
  sitting = []
// Swatches for the reverse sides, taken from unoccluded parts of the same image.
const jacket = [237, 275, 270, 376],
  pants = [222, 605, 255, 820]
const skin = [192, 197, 222, 220],
  shoe = [203, 1006, 235, 1020]

// Interpolate along the length of each part. At a reversal (e.g. jaw,
// waist or elbow) a zero slope prevents overshoot into transparent pixels.
function subdivide(rows, spacing) {
  const keys = rows.map(([y, l, r, d, z = 0, v = y, u0 = l, u1 = r]) => [y, l, r, d, z, v, u0, u1])
  const slopes = keys.map((row, i) =>
    row.map((value, k) => {
      const prev = keys[i - 1],
        next = keys[i + 1]
      const a = prev && (value - prev[k]) / (row[0] - prev[0])
      const b = next && (next[k] - value) / (next[0] - row[0])
      if (!prev) return b
      if (!next) return a
      return a * b > 0 ? (2 * a * b) / (a + b) : 0
    }),
  )
  const sections = [keys[0]]
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1],
      b = keys[i],
      dy = b[0] - a[0],
      count = Math.ceil(dy / spacing)
    for (let n = 1; n < count; n++) {
      const t = n / count,
        s = 1 - t
      sections.push(
        a.map(
          (value, k) =>
            T.MathUtils.lerp(value, b[k], t * t * (3 - 2 * t)) +
            dy * t * s * (s * slopes[i - 1][k] - t * slopes[i][k]),
        ),
      )
    }
    sections.push(b)
  }
  return sections
}

// Each horizontal section is [y, left, right, depth radius, z]. Optional
// final entries [textureY, textureLeft, textureRight] remap bent/hidden parts.
function loft(part, keys, back, { steps = 16, spacing = 14, profile, material, edgeUV = false } = {}) {
  const rows = subdivide(keys, spacing)
  const seam = []
  const positions = [],
    uv = [],
    indices = []
  for (const rear of [false, true]) {
    let prev = []
    rows.forEach(([y, left, right, depth, z, v, u0, u1], i) => {
      const ring = []
      const pole = left === right
      for (let j = 0; j <= (pole ? 0 : steps); j++) {
        const angle = pole ? Math.PI / 2 : (Math.PI * j) / steps
        const f = (1 - Math.cos(angle)) * 0.5
        const x = T.MathUtils.lerp(left, right, f)
        const dz = Math.sin(angle) * depth
        ring.push(positions.length / 3)
        const offset = profile && !rear && !pole ? profile(x, y) * Math.min(1, Math.sin(angle) * 2) : 0
        positions.push(x, y, z + (rear ? -dz : dz + offset))
        if (!rear && (pole || j === 0 || j === steps)) seam.push(ring[j])
        if (rear) {
          const [a, b, c, d] = back
          uv.push(T.MathUtils.lerp(a, c, f) / width, T.MathUtils.lerp(b, d, i / (rows.length - 1)) / height)
        } else {
          // Fit the outline without moving painted features in the center.
          const u = edgeUV
            ? x + (u0 - left) * (1 - f) ** 4 + (u1 - right) * f ** 4
            : T.MathUtils.lerp(u0, u1, f)
          uv.push(u / width, v / height)
        }
      }
      if (i)
        for (let j = 0; j < steps; j++) {
          const a = prev[j] ?? prev[0],
            b = prev[j + 1],
            c = ring[j] ?? ring[0],
            d = ring[j + 1]
          if (b !== undefined) indices.push(...(rear ? [a, b, c] : [a, c, b]))
          if (d !== undefined) indices.push(...(rear ? [b ?? a, d, c] : [b ?? a, c, d]))
        }
      prev = ring
    })
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.userData.seam = seam
  g.userData.finish = material ?? (back === skin ? 'skin' : back === shoe ? 'leather' : 'wool')
  part.push(g)
  return g
}

sculptHead(head, loft)
// A shallow ridge follows each folded lapel into the waist. The shirt sits
// behind those folds, leaving the original painted buttons and seams in place.
function jacketFront(x, y) {
  const fold = (offset, width) => Math.exp(-((offset / width) ** 2))
  const left = 157 + (y - 242) * 0.18
  const right = 257 - (y - 242) * 0.32
  return (
    (5 * fold(x - left, 12) + 6 * fold(x - right, 14) - 2 * fold(x - 204, 18)) * fold(y - 284, 96) +
    2 * fold(x - 202, 5) * fold(y - 343, 78)
  )
}
const suit = loft(
  body,
  [
    [147, 210, 210, 0, 0, 190],
    [160, 185, 237, 31, 2, 190, 191, 232],
    [182, 184, 237, 31, 2, 192, 189, 235],
    [193, 182, 241, 33, 2, 194, 185, 240],
    [201, 175, 247, 37, 0, 201, 177, 246],
    [215, 131, 294, 49, 0, 215, 159, 279],
    [227, 113, 310, 54, 0, 227, 123, 302],
    [253, 111, 309, 61],
    [279, 115, 304, 67],
    [301, 119, 297, 69],
    [327, 127, 288, 65],
    [355, 135, 282, 58],
    [391, 135, 281, 54, 0, 391, 140, 277],
    [426, 127, 289, 59],
    [467, 111, 305, 66, 0, 451, 132, 284],
    [502, 101, 316, 70, 0, 461, 121, 295],
    [516, 97, 319, 69, 0, 464, 118, 298],
    [523, 104, 313, 65, 0, 465, 120, 296],
    [531, 125, 289, 51, 0, 465, 131, 285],
    [535, 208, 208, 0, 0, 466],
  ],
  jacket,
  { steps: 32, spacing: 8, profile: jacketFront, edgeUV: true },
)
necklace(body, suit)
// Sleeves and clasped hands
loft(
  arms,
  [
    [222, 128, 128, 0, 0, 239],
    [227, 114, 141, 16, 0, 238, 114, 137],
    [238, 104, 143, 24, 0, 248, 108, 137],
    [253, 98, 141, 27, 0, 260, 102, 132],
    [305, 93, 134, 26, 4, 305, 97, 131],
    [357, 86, 133, 26, 9, 357, 91, 129],
    [374, 82, 134, 29, 14, 374, 86, 132],
    [384, 81, 136, 28, 19, 384, 86, 133],
    [398, 83, 143, 30, 29, 398, 87, 143],
    [426, 93, 160, 28, 55, 426, 98, 159],
    [461, 116, 178, 25, 83, 461, 119, 173],
    [474, 127, 183, 24, 91, 469, 130, 176],
    [489, 138, 174, 19, 95, 477, 134, 159],
    [498, 146, 164, 11, 94, 485, 138, 152],
    [504, 153, 153, 0, 94, 489, 146, 146],
  ],
  jacket,
)
loft(
  arms,
  [
    [220, 294, 294, 0, 0, 238],
    [226, 279, 312, 16, 0, 236, 285, 311],
    [237, 276, 322, 24, 0, 245, 282, 317],
    [254, 280, 328, 30, 0, 259, 286, 323],
    [310, 285, 334, 28, 5, 310, 289, 327],
    [359, 286, 335, 26, 11, 359, 291, 331],
    [377, 283, 337, 29, 16, 377, 287, 334],
    [386, 278, 337, 28, 24, 386, 281, 334],
    [399, 271, 335, 31, 37, 399, 271, 331],
    [432, 245, 320, 30, 66, 432, 249, 316],
    [466, 223, 291, 26, 91, 466, 228, 289],
    [474, 221, 283, 25, 97, 468, 227, 282],
    [489, 236, 271, 20, 101, 477, 245, 275],
    [498, 246, 264, 12, 100, 485, 252, 268],
    [504, 255, 255, 0, 99, 489, 259, 259],
  ],
  jacket,
)
// The wrists cross in depth. Keep the back hand tucked under the other
// palm, with the gold bracelet on the exposed part of the wrist.
loft(
  arms,
  [
    [472, 175, 175, 0, 106, 477],
    [478, 164, 187, 12, 106, 479, 166, 186],
    [484, 158, 198, 17, 103, 485, 161, 198],
    [492, 154, 206, 19, 101, 492, 158, 206],
    [505, 164, 220, 19, 99, 505, 167, 220],
    [519, 176, 229, 18, 99],
    [529, 186, 234, 13, 98],
    [537, 193, 222, 8, 97],
    [541, 211, 211, 0, 96],
  ],
  skin,
  { spacing: 4 },
)
loft(
  arms,
  [
    [471, 229, 229, 0, 108, 476],
    [477, 212, 240, 10, 111, 480, 212, 239],
    [483, 199, 246, 16, 114, 485, 199, 244],
    [492, 189, 251, 20, 117, 492, 189, 248],
    [504, 188, 243, 19, 121, 504, 188, 241],
    [514, 193, 236, 16, 124, 514, 193, 234],
    [521, 199, 230, 12, 124],
    [527, 207, 223, 7, 121],
    [530, 216, 216, 0, 118],
  ],
  skin,
  { spacing: 4 },
)
// Each fingertip curves down towards the palm beneath it. Start the
// knuckles inside the palm and follow the painted creases to the tips.
function finger(rows) {
  loft(arms, rows, skin, { steps: 7, spacing: 4 })
}
finger([
  [478, 214, 214, 0, 111],
  [484, 195, 215, 6, 116],
  [492, 185, 199, 8, 120],
  [500, 178, 191, 7, 120],
  [504, 177, 186, 4, 118],
  [506, 181, 181, 0, 116],
])
finger([
  [493, 208, 208, 0, 126],
  [504, 186, 202, 9, 128],
  [514, 176, 193, 9, 124],
  [521, 171, 184, 7, 117],
  [525, 173, 179, 4, 113],
  [526, 176, 176, 0, 111],
])
finger([
  [501, 214, 214, 0, 124],
  [512, 194, 212, 9, 129],
  [522, 181, 201, 9, 124],
  [528, 177, 193, 7, 117],
  [532, 179, 186, 4, 113],
  [533, 182, 182, 0, 111],
])
finger([
  [506, 222, 222, 0, 124],
  [518, 204, 222, 9, 128],
  [528, 192, 210, 9, 123],
  [534, 184, 203, 7, 115],
  [538, 186, 193, 4, 111],
  [539, 189, 189, 0, 109],
])
finger([
  [510, 230, 230, 0, 125],
  [522, 217, 230, 7, 125],
  [532, 204, 219, 7, 119],
  [538, 193, 211, 6, 114],
  [542, 194, 205, 4, 110],
  [544, 199, 199, 0, 107],
])
// Only the ends of the lower fingers emerge from behind the top hand.
for (const [x, y, z] of [
  [241, 547, 94],
  [236, 555, 98],
  [227, 556, 102],
  [215, 552, 105],
]) {
  finger([
    [y - 30, x - 25, x - 25, 0, z],
    [y - 19, x - 24, x - 8, 8, z],
    [y - 8, x - 12, x + 1, 7, z + 1],
    [y - 3, x - 6, x + 2, 5, z + 2],
    [y, x, x, 0, z + 3, y - 2],
  ])
}
// Preserve semantic boundaries through batching. These are counts, not
// duplicate geometry. The runtime can bind the original, unmodified GLB.
const bindings = {}
function label(parts, name) {
  for (const g of parts) g.userData.joint = name
}
for (const [i, arm] of arms.entries()) {
  const side = i === 0 || i === 2 || i >= 9 ? 'L' : 'R'
  label([arm], side + (i < 2 ? 'Sleeve' : i < 4 ? 'Hand' : 'Fingers'))
}
// Bend at the elbows to rest the hands on the lap when seated.
for (const arm of arms) {
  standing.push(arm)
  const bent = arm.clone(),
    p = bent.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      bend = T.MathUtils.clamp((y - 375) / 145, 0, 1)
    p.setY(i, y - 56 * bend)
    p.setZ(i, p.getZ(i) + 41 * bend)
  }
  sitting.push(bent)
}

// The nearer trouser leg overlaps the far ankle in the source portrait.
loft(
  standing,
  [
    [480, 157, 157, 0],
    [510, 109, 210, 49, 0, 572, 117, 207],
    [559, 110, 207, 52, -5, 559, 116, 207],
    [620, 124, 205, 44, -9, 620, 127, 205],
    [697, 141, 201, 35, -12, 697, 144, 201],
    [724, 146, 202, 35, -14, 724, 149, 199],
    [739, 149, 200, 32, -17, 739, 152, 199],
    [751, 149, 201, 33, -22, 751, 153, 199],
    [767, 152, 202, 32, -28, 767, 155, 199],
    [809, 158, 205, 33, -38, 809, 161, 198],
    [865, 165, 210, 28, -45, 865, 169, 196],
    [918, 169, 209, 27, -55, 903, 174, 195],
    [926, 171, 207, 25, -55, 906, 174, 195],
    [930, 190, 190, 0, -55, 907],
  ],
  pants,
)
loft(
  standing,
  [
    [481, 256, 256, 0],
    [506, 201, 306, 54, 0, 572, 203, 297],
    [559, 203, 304, 54, 5, 559, 203, 301],
    [620, 203, 292, 46, 15, 620, 203, 289],
    [702, 199, 273, 38, 24, 702, 200, 270],
    [732, 198, 269, 36, 27, 732, 199, 266],
    [748, 198, 271, 37, 28, 748, 199, 267],
    [765, 200, 268, 35, 24, 765, 201, 265],
    [812, 199, 265, 37, 17, 812, 200, 262],
    [895, 197, 255, 30, 16, 895, 197, 252],
    [942, 197, 250, 28, 13, 938, 199, 245],
    [949, 200, 247, 26, 13, 945, 203, 241],
    [953, 224, 224, 0, 13, 947],
  ],
  pants,
)

label(standing.slice(-2, -1), 'LLeg')
label(standing.slice(-1), 'RLeg')
for (const x of [162, 252]) {
  // In the seated pose the thigh extends out over the lip of the cube.
  loft(
    sitting,
    [
      [479, x, x, 0, 17, 601, 240, 240],
      [490, x - 36, x + 36, 75, 33, 607, 210, 280],
      [506, x - 44, x + 44, 140, 76, 621, 207, 282],
      [531, x - 46, x + 46, 151, 84, 640, 207, 279],
      [560, x - 45, x + 45, 147, 82, 661, 207, 276],
      [583, x - 39, x + 39, 116, 63, 684, 209, 270],
      [595, x, x, 0, 34, 690, 235, 235],
    ],
    pants,
  )
  loft(
    sitting,
    [
      [509, x, x, 0, 190, 674, 235, 235],
      [520, x - 32, x + 32, 35, 190, 690, 207, 269],
      [542, x - 42, x + 42, 46, 190, 715, 203, 266],
      [583, x - 38, x + 38, 39, 190, 754, 203, 264],
      [630, x - 33, x + 33, 35, 194, 818, 203, 260],
      [709, x - 27, x + 27, 29, 205, 935, 201, 245],
      [714, x, x, 0, 205, 938, 225, 225],
    ],
    pants,
  )
  label(sitting.slice(-2, -1), x === 162 ? 'LThigh' : 'RThigh')
  label(sitting.slice(-1), x === 162 ? 'LShin' : 'RShin')
}
// Measure the ankles from the trouser cuff, but build both loafers against
// the same ground plane. The rear foot turns out from the staggered stance.
function foot(part, x, cuff, z, floor, yaw) {
  const start = part.length
  loft(
    part,
    [
      [cuff - 12, x, x, 0, z, 955, 220, 220],
      [cuff - 6, x - 17, x + 17, 19, z, 957, 206, 236],
      [floor - 54, x - 16, x + 16, 18, z + 1, 970, 206, 236],
      [floor - 43, x - 18, x + 18, 24, z + 4, 981, 204, 236],
      [floor - 35, x - 19, x + 19, 33, z + 11, 990, 203, 236],
      [floor - 25, x - 21, x + 21, 38, z + 19, 994, 203, 237],
      [floor - 20, x, x, 0, z + 18, 994, 220, 220],
    ],
    skin,
  )
  loft(
    part,
    [
      [floor - 39, x, x, 0, z, 1001, 219, 219],
      [floor - 36, x - 21, x + 21, 36, z + 10, 1001, 200, 227],
      [floor - 30, x - 24, x + 24, 43, z + 16, 1006, 198, 230],
      [floor - 24, x - 25, x + 25, 54, z + 25, 1011, 196, 235],
      [floor - 18, x - 26, x + 26, 61, z + 32, 1017, 196, 237],
      [floor - 11, x - 27, x + 27, 63, z + 35, 1024, 198, 235],
      [floor - 7, x - 26, x + 26, 61, z + 34, 1028, 200, 231],
      [floor - 5, x, x, 0, z + 34, 1031, 215, 215],
    ],
    shoe,
  )
  // Separate heel and forefoot contact patches leave the arch off the floor.
  for (const [offset, radius, halfWidth] of [
    [0, 25, 19],
    [58, 36, 25],
  ]) {
    const center = z + offset
    loft(
      part,
      [
        [floor - 13, x, x, 0, center, 1025, 216, 216],
        [floor - 9, x - halfWidth, x + halfWidth, radius, center, 1028, 201, 231],
        [floor - 3, x - halfWidth, x + halfWidth, radius, center, 1032, 205, 225],
        [floor - 1, x - halfWidth + 2, x + halfWidth - 2, radius - 2, center, 1034, 207, 221],
        [floor, x, x, 0, center, 1034, 215, 215],
      ],
      shoe,
      { steps: 12 },
    )
  }
  for (const g of part.slice(start)) g.translate(-x, 0, -z).rotateY(yaw).translate(x, 0, z)
  label(part.slice(start), x < 208 ? 'LFoot' : 'RFoot')
}
foot(standing, 186, 924, -55, 1038, -0.34)
foot(standing, 222, 942, 13, 1038, -0.04)
foot(sitting, 162, 708, 205, 785, -0.1)
foot(sitting, 252, 708, 205, 785, 0.1)

function addPart(name, parts, pivotY = 1038) {
  const group = new T.Group()
  group.name = name
  group.position.y = (1038 - pivotY) / 254
  const batches = new Map()
  for (const g of parts) {
    g.translate(-208, -pivotY, 0).scale(1 / 254, -1 / 254, 1 / 254)
    if (!g.attributes.normal) g.computeVertexNormals()
    // Front and back UVs differ, but their lighting should meet seamlessly.
    const normals = g.attributes.normal
    for (const a of g.userData.seam ?? []) {
      const b = a + normals.count / 2
      const n = new T.Vector3()
        .fromBufferAttribute(normals, a)
        .add(new T.Vector3().fromBufferAttribute(normals, b))
        .normalize()
      for (const i of [a, b]) normals.setXYZ(i, n.x, n.y, n.z)
    }
    const finish = g.userData.finish
    if (!batches.has(finish)) batches.set(finish, [])
    batches.get(finish).push(g)
  }
  for (const [finish, geometries] of batches) {
    const batch = mergeGeometries(geometries)
    // Packed UVs retain better than 1/60-pixel precision on this illustration.
    if (textured.has(materials[finish])) {
      const uv = batch.attributes.uv
      batch.setAttribute(
        'uv',
        new T.Uint16BufferAttribute(
          Uint16Array.from(uv.array, (v) => Math.round(v * 65535)),
          2,
          true,
        ),
      )
    } else batch.deleteAttribute('uv')
    const mesh = new T.Mesh(batch, materials[finish])
    mesh.name = name + '_' + finish
    if (geometries[0].userData.joint) {
      bindings[mesh.name] = geometries.map(g => [g.userData.joint, g.attributes.position.count])
    }
    group.add(mesh)
  }
  kirti.add(group)
  return group
}
addPart('Suit', body)
addPart('Head', head, 176)
addPart('Standing', standing)
// Default GLB viewers display the standing pose. The app switches poses.
addPart('Sitting', sitting).scale.setScalar(0.00001)

await writeFile('src/experience/Scene/bindings.json', JSON.stringify(bindings, null, 2) + '\n')
if (process.argv.includes('--bindings')) process.exit(0)

// Embed the source PNG directly so the GLB is self-contained in every view.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = b
      this.onloadend?.()
    })
  }
}
const exporter = new GLTFExporter()
exporter.register((writer) => ({
  async writeMaterialAsync(material, def) {
    if (!textured.has(material)) return
    if (!writer.json.images) {
      const bufferView = await writer.processBufferViewImage(new Blob([png]))
      writer.json.images = [{ name: 'animate.png', mimeType: 'image/png', bufferView }]
      writer.json.textures = [{ source: 0 }]
    }
    def.pbrMetallicRoughness.baseColorTexture = { index: 0 }
    def.emissiveTexture = { index: 0 }
  },
}))
const data = await exporter.parseAsync(kirti, { binary: true })
await mkdir('public/models', { recursive: true })
await writeFile('public/models/kirti.glb', new Uint8Array(data))
console.log('Kirti miniature', data.byteLength, 'bytes')
