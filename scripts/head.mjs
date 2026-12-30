import * as T from 'three'

// Landmarks are in the original portrait's coordinates. Work in the tilted
// eye line for symmetric relief without straightening the pose or the smile.
function relief(x, y) {
  const u = x - 202 - 0.11 * (y - 135)
  const v = y + 0.12 * (x - 202)
  const bump = (cx, cy, w, h) => Math.exp(-(((u - cx) / w) ** 2 + ((v - cy) / h) ** 2))
  let z = 0
  for (const side of [-1, 1]) {
    z +=
      2.7 * bump(side * 24, 102, 20, 8) - // brow
      4.6 * bump(side * 24, 117, 18, 12) +
      3.8 * bump(side * 24, 117, 10, 7) +
      5.6 * bump(side * 31, 136, 17, 14) + // cheek
      3.6 * bump(side * 8, 142, 5, 4) -
      2.1 * bump(side * 22, 155, 4, 5)
  }
  return (
    z +
    7.6 * bump(-1, 127, 7.5, 20) + // bridge
    12.4 * bump(-2, 139, 8.3, 6.5) + // tip
    3.4 * bump(0, 157, 22, 12) +
    1.8 * bump(0, 154, 16, 3) +
    2.1 * bump(0, 165, 15, 3.5) +
    4.9 * bump(1, 179, 15, 8)
  )
}

// Pin fine geometry to the projected surface once, at export time.
function surface(geometry) {
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }))
  const ray = new T.Raycaster()
  return (x, y) => {
    ray.set(new T.Vector3(x, y, 250), new T.Vector3(0, 0, -1))
    return ray.intersectObject(mesh)[0].point.z
  }
}
function trim(parts, finish, path, radius) {
  // TubeGeometry expects right-handed coordinates. Mirror the input path
  // first so that the final conversion to world units keeps outward normals.
  const points = path.map(([x, y, z]) => new T.Vector3(x, -y, z))
  const curve = new T.CatmullRomCurve3(points)
  const g = new T.TubeGeometry(curve, points.length * 3, radius, 7, false)
  g.scale(1, -1, 1)
  g.userData.finish = finish
  parts.push(g)
}

function eyes(head, face) {
  const depth = surface(face)
  for (const line of [
    [
      [163, 121],
      [166, 121],
      [170, 116.5],
      [176, 114],
      [181, 114.5],
      [186, 117],
      [189, 121.5],
    ],
    [
      [215.6, 117.7],
      [218, 111],
      [223, 108],
      [230, 107],
      [236, 108.5],
      [240, 112],
      [243, 111],
    ],
  ]) {
    trim(
      head,
      'lashes',
      line.map(([x, y]) => [x, y, depth(x, y) + 0.2]),
      0.68,
    )
  }
  for (const [x, y] of [
    [180.5, 118],
    [227.7, 111.2],
  ]) {
    jewel(head, 'pearl', x, y, depth(x, y) + 0.1, 1.04, 1.05, 0.7)
    jewel(head, 'pearl', x - 4, y + 3, depth(x - 4, y + 3), 0.48, 0.48, 0.48)
  }
}

export function necklace(body, suit) {
  const depth = surface(suit)
  const path = [
    [190, 224],
    [193, 229],
    [199, 232.5],
    [206, 235.1],
    [214, 232.9],
    [220, 229],
    [223, 224],
  ]
  trim(
    body,
    'gold',
    path.map(([x, y]) => [x, y, depth(x, y) + 0.75]),
    0.82,
  )
  jewel(body, 'gold', 206, 238.8, depth(206, 239) + 1, 2.5, 3.4, 1.6)
}

// A continuous layer wrapping from temple to temple. The front tucks behind
// the jaw and shoulders. Vary the direction and height of the waves together
// so the highlights follow the locks as the user turns the model.
function hair() {
  // Height, center X, half width, center Z, half depth, lift at temples
  const rows = [
    [24, 204, 1, -5, 1, 0],
    [29, 201, 31, -5, 30, 4],
    [45, 202, 55, -7, 55, 11],
    [70, 203, 67, -8, 71, 19],
    [94, 204, 73, -9, 76, 25],
    [120, 205, 75, -11, 74, 29],
    [146, 205, 78, -19, 65, 33],
    [175, 209, 79, -37, 53, 44],
    [201, 207, 88, -53, 44, 47],
    [229, 205, 97, -65, 37, 32],
    [251, 198, 96, -73, 29, 20],
    [280, 188, 93, -80, 23, 12],
    [303, 178, 88, -84, 15, 9],
    [314, 177, 86, -84, 5, 7],
    [317, 176, 85, -84, 0, 6],
  ]
  const outline = new T.CatmullRomCurve3(
    rows.map(([y, x, , z]) => new T.Vector3(x, y, z)),
    false,
    'catmullrom',
  )
  const radii = new T.CatmullRomCurve3(
    rows.map(([, , rx, , rz, lift]) => new T.Vector3(rx, rz, lift)),
    false,
    'catmullrom',
  )
  const columns = 152,
    rings = 56,
    positions = [],
    colors = [],
    indices = []
  for (let i = 0; i <= rings; i++) {
    const t = i / rings,
      { x, y, z } = outline.getPoint(t),
      r = radii.getPoint(t)
    const amplitude = T.MathUtils.smoothstep(y, 24, 109)
    const fall = T.MathUtils.smoothstep(y, 130, 290)
    for (let j = 0; j < columns; j++) {
      const angle = (2 * Math.PI * j) / columns
      const sx = Math.sin(angle),
        cz = Math.cos(angle)
      const wave = angle + 0.085 * Math.sin(y * 0.049 + sx * 3.2) + 0.13 * sx * Math.sin(y * 0.026)
      const locks = 16 * wave + 1.25 * Math.sin(5 * wave)
      const strand = 0.7 * Math.cos(locks) + 0.23 * Math.cos(2 * locks + 0.4) + 0.25 * Math.sin(9 * wave)
      const fold = amplitude * (strand * (2.5 + fall * 2.2) + 0.34 * Math.sin(41 * wave))
      const edge = sx ** 4
      const taper = T.MathUtils.smoothstep(y, 230, 317)
      const wind =
        amplitude *
        (1 - 0.75 * taper) *
        (4 * Math.cos(y * 0.052 + sx * 3.4) + 2.5 * Math.sin(y * 0.087 + sx * 2.7))
      positions.push(
        x + (r.x + fold * (1 - taper)) * sx + wind,
        y - taper * (20 + 12 * sx + 10 * Math.sin(7 * sx + 0.7) + 6 * Math.sin(15 * sx) + 14 * edge),
        z - (r.y + fold * (1 - taper)) * cz + edge * r.z + wind * 0.5,
      )
      const shade = 1.12 + 0.36 * strand + 0.16 * Math.sin(43 * wave) + 0.15 * Math.sin(32 * angle)
      const value = Math.round(Math.min(1, shade / 2) * 255)
      colors.push(value, value, value, 255)
      if (i < rings) {
        const a = i * columns + j,
          b = i * columns + ((j + 1) % columns)
        indices.push(a, b, a + columns, b, b + columns, a + columns)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Uint8BufferAttribute(colors, 4, true))
  g.setIndex(indices)
  g.userData.finish = 'hair'
  return g
}

function jewel(head, finish, x, y, z, rx, ry, rz) {
  const gem = new T.SphereGeometry(1, 12, 8)
  // The generator's final transform reverses the Y axis.
  gem.scale(rx, -ry, rz).translate(x, y, z)
  gem.userData.finish = finish
  head.push(gem)
}

export function sculptHead(head, loft) {
  // Use the original features at their painted positions. The outer UVs
  // narrow at the ear, keeping the jewelry off the cheek in a side view.
  const face = loft(
    head,
    [
      [23, 196, 196, 0, 0, 27],
      [25, 185, 213, 14, 0, 30, 183, 215],
      [29, 174, 229, 30, 0, 34],
      [40, 159, 248, 49, 0, 44],
      [57, 146, 260, 64, 0, 60],
      [77, 137, 269, 74, 0, 79],
      [98, 133, 276, 79, 0, 98, 136, 273],
      [114, 134, 277, 79, 0, 114, 136, 275],
      [127, 140, 273, 77, 1, 127, 142, 271],
      [136, 146, 266, 74, 3, 136, 155, 258],
      [142, 149, 261, 71, 5, 142, 160, 253],
      [150, 155, 255, 66, 9, 150, 163, 249],
      [156, 160, 251, 62, 12, 156, 166, 247],
      [166, 166, 244, 54, 18, 166, 171, 241],
      [176, 174, 235, 43, 25, 176, 181, 230],
      [183, 182, 227, 32, 30, 183, 189, 224],
      [188, 190, 220, 21, 36, 186, 191, 219],
      [191, 198, 212, 10, 41, 188, 197, 212],
      [192, 205, 205, 0, 44, 188],
    ],
    [192, 197, 222, 220],
    { profile: relief, steps: 64, spacing: 2.35, edgeUV: true, material: 'skin' },
  )
  // Keep the skull inside the hair volume, even on the side of a wave.
  const p = face.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      x = p.getX(i),
      z = p.getZ(i)
    const inset = (1 - T.MathUtils.smoothstep(y, 111, 146)) * (1 - T.MathUtils.smoothstep(z, 2, 55))
    p.setX(i, T.MathUtils.lerp(x, 204, 0.12 * inset))
    p.setZ(i, z * (1 - 0.2 * inset))
    // At the very top, the seam is visible from above. Continue the crown
    // texture across it instead of sampling the jaw's reverse-side swatch.
    if (i >= p.count / 2 && y < 50) face.attributes.uv.copyAt(i, face.attributes.uv, i - p.count / 2)
  }
  head.push(hair())
  eyes(head, face)
  for (const [x, y, z] of [
    [156, 154, 33],
    [258, 144, 34],
  ]) {
    loft(
      head,
      [
        [y - 27, x, x, 0, z - 12, 194, 207, 207],
        [y - 22, x - 7, x + 7, 8, z - 6, 198, 193, 213],
        [y - 12, x - 8, x + 8, 10, z - 5, 203, 196, 219],
        [y - 2, x - 6, x + 6, 8, z - 3, 207, 200, 220],
        [y + 4, x, x, 0, z - 3, 211, 210, 210],
      ],
      [196, 199, 213, 214],
      { steps: 10, spacing: 4, material: 'skin' },
    )
    jewel(head, 'gold', x, y, z + 2, 4.3, 5.4, 3.8)
    jewel(head, 'pearl', x, y - 1, z + 4, 3.4, 3.8, 3.1)
    jewel(head, 'pearl', x, y + 4.7, z + 3, 1.9, 2.5, 1.9)
  }
}
