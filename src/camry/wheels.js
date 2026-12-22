import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Coordinates are millimeters from each axle center, local +Z faces out.
// Toyota's 2022 Camry press kit specifies a 19x8.5 rim, 235/40R19 tire and
// 12.9-inch front discs. The TE37 Ultra M-Spec F1 has 10 mm less offset.
// 2WD owner's manual p. 574, tread footnote 5 (TRD with 235/40R19).
// https://www.manuals.co.uk/toyota/camry-2022/manual?p=575
export const halfTrackMm = front => (front ? 1590 : 1595) / 2
const factoryET = 45, bronzeET = 35
const tau = Math.PI * 2
const polar = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z]
const boltCircle = 114.3 / 2
const lug = i => polar(boltCircle, Math.PI / 2 + i * tau / 5, 0)
const lathe = (profile, segments = 48) =>
  new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), segments).rotateX(Math.PI / 2)
const round = (r, d, n = 16) => new T.CylinderGeometry(r, r, d, n).rotateX(Math.PI / 2)
const iron = 0x3b3b40, graphite = 0x212128, shadow = 0x0d0e11, steel = 0x99989b, red = 0xcf1525

// One geometry per finish, shared between corners. Keep colors in the
// vertex stream so the nuts, grooves and badges add no extra draw calls.
function casting(material, build) {
  const parts = []
  function add(hex, g, x = 0, y = 0, z = 0) {
    g.translate(x, y, z)
    const c = new T.Color(hex)
    const colors = new Uint16Array(g.attributes.position.count * 3)
    const r = Math.round(c.r * 65535), green = Math.round(c.g * 65535), b = Math.round(c.b * 65535)
    for (let j = 0; j < colors.length; j += 3) {
      colors[j] = r
      colors[j + 1] = green
      colors[j + 2] = b
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3, true))
    g.deleteAttribute('uv')
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
    parts.push(g)
  }
  build(add)
  const geometry = mergeGeometries(parts).scale(0.001, 0.001, 0.001)
  // Keep positions in full precision for mount alignment. WebGL normalizes
  // packed 16-bit normals and colors directly on the GPU.
  const values = geometry.attributes.normal.array
  const packed = new Int16Array(values.length)
  for (let i = 0; i < packed.length; i++) packed[i] = Math.round(values[i] * 32767)
  geometry.setAttribute('normal', new T.BufferAttribute(packed, 3, true))
  for (const g of parts) g.dispose()
  return new T.Mesh(geometry, material)
}

function facets(build) {
  const xyz = [], indices = []
  build((a, b, c, d) => {
    const j = xyz.length / 3
    xyz.push(...a, ...b, ...c, ...d)
    indices.push(j, j + 1, j + 2, j, j + 2, j + 3)
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function tire(add) {
  // Four water channels and staggered diagonal cuts across both shoulders.
  const profile = [
    [240, -108], [261, -115], [294, -117.5], [319, -109], [333, -88],
  ]
  for (const z of [-60, -21, 21, 60])
    profile.push([334.7, z - 4], [327, z - 3], [327, z + 3], [334.7, z + 4])
  profile.push([333, 88], [319, 109], [307, 115], [300, 115.5], [297, 117.5],
    [269, 117.5], [263, 115.5], [257, 117], [248, 115], [240, 108])
  const casing = lathe(profile, 56)
  add(0x25262c, casing)
  const { position, color } = casing.attributes
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(position.getZ(i)) < 65 && Math.hypot(position.getX(i), position.getY(i)) < 330)
      color.setXYZ(i, 0.002, 0.003, 0.004)
  }
  add(0x090a0d, facets(quad => {
    for (let i = 0; i < 56; i++) {
      for (const s of [-1, 1]) {
        const a = tau * (i + 0.24 * s) / 56
        const start = polar(335, a, s * 65)
        const mid = polar(333.8, a + 0.047, s * 88)
        const end = polar(319.9, a + 0.067, s * 109)
        const startB = polar(335, a + 0.008, s * 65)
        const midB = polar(333.8, a + 0.06, s * 88)
        const endB = polar(319.9, a + 0.083, s * 109)
        quad(start, startB, midB, mid)
        quad(mid, midB, endB, end)
        const edge = a + 0.05 * s
        quad(polar(335, a, 26 * s), polar(335, a + 0.007, 26 * s),
          polar(335, edge + 0.007, 55 * s), polar(335, edge, 55 * s))
      }
    }
  }))
  add(0x363840, facets(quad => {
    const label = (text, angle, scale) => lettering(quad, text, (x, y) =>
      polar(283 + y * scale, angle - x * scale / 283, 117.8))
    label('POTENZA', Math.PI / 2, 3.3)
    label('235/40R19', -Math.PI / 2, 2.4)
  }))
}

// Embossed sidewall lettering and precision-etched markings on the forged alloy.
function lettering(quad, text, point) {
  const letters = {
    P: '0600404303', O: '0040460600', T: '0040 2026', E: '40000646 0333',
    N: '06004640', Z: '00400646', A: '06103046 1333',
    2: '004043030646', 3: '00404606 0343', 5: '400003434606', 4: '000343 4046',
    0: '0040460600', 1: '102026 1636', 9: '460600404303', R: '0600404303 1346',
    '/': '0640', F: '060040 0333', G: '400006464323', D: '06003041453606',
    V: '002640', L: '000646', K: '0600 400346', I: '0040 2026 0646', C: '40000646',
  }
  let offset = -(text.length * 6 - 2) / 2
  for (const c of text) {
    if (c !== ' ') for (const stroke of letters[c].split(' ')) {
      for (let i = 2; i < stroke.length; i += 2) {
        const x = offset + Number(stroke[i - 2]), y = 3 - Number(stroke[i - 1])
        const u = offset + Number(stroke[i]), v = 3 - Number(stroke[i + 1])
        const f = 0.55 / Math.hypot(x - u, y - v)
        const dx = (v - y) * f, dy = (x - u) * f
        quad(point(x + dx, y + dy), point(u + dx, v + dy), point(u - dx, v - dy), point(x - dx, y - dy))
      }
    }
    offset += 6
  }
}

// Cross-sections follow a fork out from the lug bowl. Bevels along both
// edges catch the studio lights independently as the camera orbits.
function spokes(bronze) {
  const xyz = [], indices = []
  const blades = bronze ? 6 : 7
  // radial station, distance from blade centerline, face width, depth, face Z
  const stations = bronze ? [
    [84, 0, 76, 26, 79], [86, 0, 64, 34, 88], [98, 0, 52, 35, 91],
    [180, 0, 46, 34, 105], [204, 0, 47, 35, 106], [224, 0, 56, 38, 104],
    [232, 0, 69, 41, 97],
  ] : [
    [72, 8, 16, 19, 70], [77, 8, 16, 23, 80], [84, 9, 16, 27, 84],
    [90, 15, 15, 30, 88], [115, 35, 13, 36, 97], [124, 39, 11, 38, 99],
    [139, 40, 10, 39, 101], [200, 48, 8, 42, 107], [230, 52, 8, 45, 112],
    [246, 55, 10, 46, 115],
  ]
  for (let i = 0; i < blades; i++) {
    const a = (tau * i) / blades - (bronze ? 0 : Math.PI / 2)
    for (const s of bronze ? [1] : [1, -1]) {
      const begin = xyz.length / 3
      for (const [r, center, w, depth, z] of stations) {
        const h = w / 2, lip = bronze ? 2.5 : 1.5
        const face = [
          [-h - 4, -depth], [-h, -lip], [-h + lip, 0],
          [h - lip, 0], [h, -lip], [h + 5, -depth],
        ]
        const j = xyz.length / 3
        for (const [t, d] of face) xyz.push(...polar(r, a + Math.asin((s * center + t) / r), z + d))
        if (j === begin) continue
        const n = face.length
        for (let u = 0; u < n; u++) {
          const a = j + u, b = j + ((u + 1) % n)
          indices.push(a - n, a, b, a - n, b, b - n)
        }
      }
      const j = xyz.length / 3 - 6
      indices.push(j, j + 5, j + 4, j, j + 4, j + 1, j + 1, j + 4, j + 3, j + 1, j + 3, j + 2)
    }
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  return shape
}

function trdBadge(add) {
  // Angular cut-outs in the molded center cap.
  const paths = [
    [[-23, 6], [-7, 6], [-7, 3], [-13, 3], [-13, -5], [-16, -5], [-16, 3], [-23, 3]],
    [[-5, -5], [-5, 6], [7, 6], [9, 4], [9, 0], [7, -1], [3, -1],
      [11, -8], [6, -8], [-2, 0], [6, 1], [6, 3], [-2, 3], [-2, -5]],
    [[11, 6], [21, 6], [24, 4], [24, -3], [22, -5], [14, -5], [11, -2]],
  ]
  for (const [i, path] of paths.entries()) {
    const shape = new T.Shape(path.map(([x, y]) => new T.Vector2(x, y)))
    if (i === 2) shape.holes.push(new T.Path([
      new T.Vector2(14, 3), new T.Vector2(21, 3), new T.Vector2(21, -2), new T.Vector2(14, -2),
    ]))
    add(0xf0232a, new T.ShapeGeometry(shape), 0, 0, 85.3)
  }
}

function rim(add, bronze) {
  const color = bronze ? 0xaf7c52 : 0x24252b
  const offset = bronze ? bronzeET : factoryET
  add(color, lathe([
    [232, -111], [245, -112], [248, -108], [242, -102],
    [242, 105], [249, 111], [246, 115], [232, 115], [226, 110],
    [224, 96], [224, 30], [219, 16], [219, -14], [229, -29], [232, -111],
  ], 56))
  add(bronze ? 0x8d5a38 : 0x181a20, lathe([[235, 115.2], [236.6, 115.2]], 56))
  add(color, spokes(bronze))
  const bore = bronze ? 36.55 : 30.05
  const hub = new T.Shape(Array.from({ length: 32 }, (_, i) => {
    const [x, y] = polar(78, i * tau / 32, 0)
    return new T.Vector2(x, y)
  }))
  hub.holes.push(new T.Path().absarc(0, 0, bore, 0, tau, true))
  for (let i = 0; i < 5; i++) {
    const [x, y] = lug(i)
    hub.holes.push(new T.Path().absarc(x, y, 14.5, 0, tau, true))
    add(shadow, lathe([[6.5, 0], [14.5, 0], [14.5, 9], [6.5, 9], [6.5, 0]], 12), x, y, offset)
  }
  add(color, new T.ExtrudeGeometry(hub, {
    bevelEnabled: false, depth: 70 - offset, curveSegments: 6,
  }), 0, 0, offset)
  if (bronze) {
    // A centering ring matches the bronze 73.1 mm bore to the 60.1 mm hub.
    add(steel, lathe([[30.05, 35], [36.55, 35], [36.55, 51], [30.05, 51], [30.05, 35]], 24))
    add(color, lathe([[77, 60], [87, 67], [91, 86], [83, 89], [77, 85], [76, 69]], 36))
    add(graphite, round(37, 17, 24), 0, 0, 77)
    add(0xd2a779, lathe([[29, 85.8], [31, 85.8]], 24))
    add(0xc4b69a, facets(quad => {
      lettering(quad, 'VOLK RACING', (x, y) => [141 + x * 1.08, y * 1.31, 99 + x * 1.08 * 14 / 82])
      lettering(quad, 'FORGED', (x, y) => polar(240 + y, 1.01 - x / 240, 115.45))
    }))
  } else {
    add(color, lathe([[72, 54], [82, 54], [82, 69], [76, 73], [72, 68]], 36))
    add(color, lathe([[35, 68], [36, 79], [33, 84], [30, 84], [29, 80], [29, 68]], 32))
    add(0x17171b, round(29, 16, 28), 0, 0, 77)
    trdBadge(add)
  }
  add(iron, round(4, 13, 8), ...polar(221, -1.04, 99))
  add(shadow, round(5, 7, 8), ...polar(221, -1.04, 108))
}

function singleNut(add, x = 0, y = 0) {
  add(iron, round(13.6, 3, 12), x, y, 55.5)
  add(0x303137, round(12.1, 18, 6), x, y, 66)
  add(0x46474f, round(9.5, 3, 10), x, y, 76)
}

export function makeServiceNut() {
  return casting(new T.MeshStandardMaterial({
    vertexColors: true, metalness: .57, roughness: .39, side: T.DoubleSide,
  }), singleNut)
}

function fasteners(add) {
  for (let i = 0; i < 5; i++) singleNut(add, ...lug(i))
}

function disc(add, front) {
  const r = front ? 12.9 * 25.4 / 2 : 281 / 2
  const ring = (center, h) => {
    add(steel, lathe([[89, center - h], [r - 2, center - h],
      [r, center - h + 1], [r, center + h - 1], [r - 2, center + h], [89, center + h]], 48))
  }
  if (front) {
    // Open air gap with radial vanes between the two wearing surfaces.
    ring(-11, 4)
    ring(11, 4)
    for (let i = 0; i < 40; i++) {
      const a = tau * i / 40
      add(iron, new T.BoxGeometry(58, 4, 15).rotateZ(a - 0.18), ...polar(130, a, 0))
    }
  } else ring(-3, 5)
  const face = front ? 15.15 : 2.15
  for (const radius of [104, r - 7]) add(0x747578, lathe([[radius, face], [radius + 1.3, face]]))
  add(iron, lathe([
    [35, -23], [85, -23], [92, -17], [92, face], [90, 36],
    [85, 45], [32, 45], [32, -24],
  ], 32))
  add(0x6a6867, round(29.9, 22, 24), 0, 0, 43)
  add(steel, round(18, 12, 6), 0, 0, 55)
  for (let i = 0; i < 5; i++) {
    const [x, y] = lug(i)
    add(steel, round(6, 24, 8), x, y, 51)
    add(iron, round(9, 7, 8), x, y, 41.5)
  }
}

function caliper(add, front, side) {
  // Front caliper leads the hub, rear trails it. The inside casting has
  // two piston cylinders at the front and one smaller carrier at the rear.
  const theta = (front === (side > 0) ? Math.PI : 0) + (front ? -0.13 : 0.21) * side
  const scale = front ? 1 : 0.85
  const part = (hex, geo, z = 0) => add(hex, geo.scale(scale, scale, scale).rotateZ(theta), 0, 0, z)
  const cast = (hex, outline, z, depth) => {
    const shape = new T.Shape(outline.map(p => new T.Vector2(...p)))
    part(hex, new T.ExtrudeGeometry(shape, {
      depth, bevelThickness: 1.7, bevelSize: 2, bevelSegments: 1,
    }), z)
  }
  // Pads, outer bridge, carrier ears and retaining clips.
  const pad = [[100, -64], [122, -78], [151, -50], [159, 0], [151, 50], [122, 78], [100, 64],
    [114, 26], [116, 0], [114, -26]]
  const outer = front ? 18 : 5, inner = front ? -20 : -12
  cast(iron, pad, outer, 4)
  cast(iron, pad, inner - 4, 4)
  cast(red, [[110, -60], [138, -71], [168, -52], [177, 0], [168, 52], [138, 71],
    [110, 60], [113, 43], [133, 28], [135, -28], [113, -43]], outer + 7, 14)
  cast(red, [[112, -62], [147, -62], [167, 0], [147, 62], [112, 62]], inner - 25, 17)
  for (const s of [-1, 1]) {
    cast(red, [[153, 70], [165, 27], [177, 25], [173, 53], [165, 77]]
      .map(([x, y]) => [x, s * y]), inner - 15, outer - inner + 30)
    part(steel, new T.BoxGeometry(12, 21, 4).translate(122, s * 64, 0), outer + 6)
    part(steel, round(7.8, 11, 6).translate(135, s * 48, 0), inner - 32)
    part(red, round(11, 23, 10).translate(112, s * 65, 0), inner - 18)
    part(red, round(13, 9, 12).translate(131, s * 52, 0), outer + 19)
  }
  for (const y of front ? [-31, 31] : [0]) {
    part(red, round(25, 42, 12).translate(132, y, 0), inner - 27)
    part(iron, round(17, 5, 12).translate(132, y, 0), inner - 49)
  }
}

function beam(add, color, from, to, width, sides = 10) {
  const a = new T.Vector3(...from), b = new T.Vector3(...to)
  const mid = a.clone().lerp(b, 0.5)
  const g = new T.CylinderGeometry(width, width, a.distanceTo(b), sides)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()))
  add(color, g, ...mid.toArray())
}

function upright(add) {
  add(iron, round(48, 72, 18), 0, 0, -57)
  add(graphite, round(30, 19, 12), 0, 0, -96)
  beam(add, iron, [0, -115, -115], [0, 69, -69], 25)
  add(iron, new T.SphereGeometry(20, 8, 6), 0, -115, -115)
  add(steel, round(12, 66, 6).rotateY(Math.PI / 2), 0, 52, -75)
  beam(add, iron, [0, 41, -80], [0, 52, -157], 21)
}

// Axial profiles keep all seats square to the inclined damper. Each profile
// contains a radius and a fraction of the distance from the lower mounting eye.
function suspension(add, start, end) {
  const lower = new T.Vector3(...start)
  const axis = new T.Vector3(...end).sub(lower)
  const length = axis.length()
  const align = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), axis.normalize())
  const shape = (color, g) => add(color, g.applyQuaternion(align), ...start)
  const profile = (color, points, n = 16) =>
    shape(color, lathe(points.map(([r, t]) => [r, t * length]), n))
  function spring(color, from, to, radius, turns) {
    const points = Array.from({ length: 73 }, (_, i) => {
      const t = i / 72
      // Tighter end turns flatten into the spring seats.
      const v = .55 * t + .45 * T.MathUtils.smoothstep(t, 0, 1)
      return new T.Vector3(...polar(radius, t * turns * tau, length * T.MathUtils.lerp(from, to, v)))
    })
    shape(color, new T.TubeGeometry(new T.CatmullRomCurve3(points), 72, 6.5, 6, false))
  }
  function perch(t, radius) {
    profile(gold, [[22, t], [radius, t], [radius, t + .019], [22, t + .019]])
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8
      shape(shadow, new T.BoxGeometry(2.5, 6, length * .02).rotateZ(a)
        .translate(...polar(radius - .4, a, (t + .009) * length)))
    }
  }
  function threads(from, to, radius) {
    const pairs = [[radius, from]]
    for (let i = 0; i < 7; i++) {
      const t = T.MathUtils.lerp(from, to, (i + 1) / 7)
      pairs.push([radius + 1.5, t - .008], [radius, t])
    }
    profile(0x62636a, pairs, 12)
  }
  return { shape, profile, perch, spring, threads, length }
}

const gold = 0xe0a847
function strut(add, front, side, sport) {
  // Camry XV70. MacPherson front end and separate rear spring and shock.
  // BR-style height collars, black threaded body and adjustable front plate.
  // The lower eye moves with the knuckle. The tower stays on its chassis mount.
  const tower = front ? 595 : 607
  const start = [0, 47, -165]
  const end = [front ? 42.5 * side : 0, front ? 450 : 419, tower - halfTrackMm(front)]
  const { shape, profile, perch, spring, threads, length } = suspension(add, start, end)
  profile(graphite, [[1, 0], [26, 0], [26, .25], [22, .25], [22, .56], [1, .56]])
  profile(steel, [[11, .55], [11, .97]])
  const boot = [[19, .545]]
  for (let i = 0; i < 6; i++) boot.push([24, .56 + i * .03], [19, .575 + i * .03])
  profile(shadow, boot, 12)
  if (sport) {
    threads(.25, .39, 22)
    perch(.228, 31)
    if (front) {
      perch(.382, 35)
      perch(.407, 46)
    }
  } else profile(iron, [[26, .15], [28, .15], [28, .17], [26, .17]])
  const plate = front ? 62 : 43
  profile(sport && front ? gold : iron, [
    [1, .928], [plate, .928], [plate, .967], [plate - 4, .99], [17, .99], [17, 1], [1, 1],
  ])
  profile(shadow, [[1, .905], [plate - 4, .905], [plate - 4, .928], [1, .928]])
  for (let i = 0; i < 3; i++) {
    const a = i * tau / 3
    shape(steel, round(7, 21, 6).translate(...polar(plate - 12, a, length * .982)))
  }
  shape(sport ? gold : steel, round(10, 14, 8).translate(0, 0, length))
  if (front) {
    if (!sport) profile(graphite, [[24, .396], [60, .416], [61, .437], [22, .437]])
    spring(sport ? 0x24252b : 0x44474f, sport ? .434 : .447, .898, sport ? 39 : 50, sport ? 6.5 : 5.5)
    for (const s of [-1, 1]) {
      add(iron, new T.BoxGeometry(7, 110, 62), s * 24, 63, -137)
      add(steel, round(10, 64, 6).rotateY(Math.PI / 2), 0, 63 + s * 40, -120)
    }
  } else {
    add(iron, round(26, 46, 14).rotateY(Math.PI / 2), ...start)
    add(shadow, round(18, 51, 12).rotateY(Math.PI / 2), ...start)
    add(steel, round(10, 61, 6).rotateY(Math.PI / 2), ...start)
  }
}

function rearSpring(add, sport) {
  // Rear springs sit on the independent arm's 500 mm saddle.
  const z = 500 - halfTrackMm(false)
  const start = [0, -85, z], end = [0, 195, z]
  const { profile, perch, spring, threads } = suspension(add, start, end)
  profile(iron, [[1, 0], [63, 0], [63, .03], [30, .03], [30, .072], [1, .072]])
  profile(shadow, [[1, .95], [60, .95], [60, 1], [1, 1]])
  if (sport) {
    profile(graphite, [[28, .03], [28, .235], [1, .235]])
    threads(.03, .166, 28)
    perch(.144, 41)
    perch(.172, 54)
  }
  spring(sport ? graphite : 0x44474f, sport ? .202 : .049, .937, sport ? 46 : 53, sport ? 6.5 : 5.5)
}

export function addWheels(k) {
  const material = (metalness, roughness) => new T.MeshStandardMaterial({
    vertexColors: true, metalness, roughness, side: T.DoubleSide,
  })
  const alloy = material(0.57, 0.39), cast = material(0.43, 0.41)
  const rubber = casting(material(0, 0.89), tire)
  const trd = casting(alloy, add => rim(add, false))
  const forged = casting(material(0.64, 0.34), add => rim(add, true))
  const nuts = casting(alloy, fasteners)
  const hub = casting(cast, upright)
  const rearKits = [false, true].map(sport => ({
    shock: casting(cast, add => strut(add, false, 1, sport)),
    spring: casting(cast, add => rearSpring(add, sport)),
  }))
  for (const front of [true, false]) {
    const rotor = casting(cast, add => disc(add, front))
    for (const side of [1, -1]) {
      const x = front ? -1.4125 : 1.4125
      const label = (front ? 'Front ' : 'Rear ') + (side > 0 ? 'left ' : 'right ')
      const group = (name, section, z, y = 0, dx = 0) =>
        k.group(label + name, section, [dx, y, z * side])
      const mount = (target, source, outsetMm = 0) => {
        const mesh = source.clone()
        mesh.position.set(x, 0.335, side * (halfTrackMm(front) + outsetMm) * .001)
        if (side < 0) mesh.rotation.y = Math.PI
        target.add(mesh)
      }
      const factory = group('TRD alloy and tire', 'wheels', 1.13)
      const bronze = group('bronze alloy and tire', 'bronze', 1.13)
      const lugs = group('wheel nuts', 'brakes', 1.39)
      lugs.userData.lugs = true
      mount(lugs, nuts)
      mount(factory, trd)
      mount(factory, rubber)
      mount(bronze, forged, factoryET - bronzeET)
      mount(bronze, rubber, factoryET - bronzeET)
      mount(group(front ? 'vented brake rotor' : 'solid brake rotor', 'brakes', 0.69), rotor)
      mount(group(front ? 'dual-piston caliper' : 'single-piston caliper', 'brakes', 0.64, 0.14, front ? -0.31 : 0.31),
        casting(cast, add => caliper(add, front, side)))
      mount(group('hub and knuckle', 'brakes', 0.34), hub)
      for (const sport of [false, true]) {
        const section = sport ? 'coilovers' : 'struts'
        const variant = sport ? 'adjustable ' : 'TRD '
        const damper = group(variant + (front ? 'strut' : 'shock'), section, .26, .48)
        damper.userData.damper = { lower: .382, travel: front ? .403 : .372 }
        const rear = rearKits[Number(sport)]
        mount(damper, front ? casting(cast, add => strut(add, true, side, sport)) : rear.shock)
        if (!front) {
          const spring = group(variant + 'spring', section, .18, .26, .28)
          spring.userData.damper = { lower: .25, travel: .28, spring: true }
          mount(spring, rear.spring)
        }
      }
    }
  }
}
