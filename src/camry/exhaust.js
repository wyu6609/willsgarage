import * as T from 'three'

// 2GR-FKS exhaust hardware. The main pipe runs and converter bodies live in
// powertrain.js. The tail gaskets, rear isolators and both axle-back variants
// live in rear.js. This module uses the same millimetre layout as powertrain.
// Toyota repair manual RM1000000014ZZ9 (pipe assemblies), RM1000000014UCD (O2).
// https://estimate.mymitchell.com/t3Portal/document/rm/RM3390U/xhtml/RM1000000014ZZ9.html
// https://estimate.mymitchell.com/t3Portal/document/rm/RM3390U/xhtml/RM1000000014UCD.html
// https://parts.olathetoyota.com/v-2022-toyota-camry--trd--3-5l-v6-gas/exhaust--exhaust-components

const sides = [-1, 1]
const up = new T.Vector3(0, 1, 0)
const v = p => new T.Vector3(...p)
const steel = 0xada9a2
const galvanized = 0xc2c7cb
const graphite = 0x383b42
const oxide = 0x8f7259

// Vertex colours let a clamp, its fasteners and its insulator batch into
// one draw call while staying independently selectable from the pipe.
function tooling(group) {
  const surface = new T.MeshStandardMaterial({
    roughness: .42, metalness: .53, vertexColors: true, side: T.DoubleSide,
  })
  let part
  function pick(name, offset) {
    part = group(name, 'exhaust', offset)
  }
  function add(rgb, geometry, center = [0, 0, 0]) {
    const color = new T.Color(rgb)
    const values = new Float32Array(geometry.attributes.position.count * 3)
    for (let i = 0; i < values.length; i += 3) color.toArray(values, i)
    geometry.setAttribute('color', new T.BufferAttribute(values, 3))
    geometry.translate(...center).scale(.001, .001, .001)
    part.add(new T.Mesh(geometry, surface))
  }
  function block(rgb, center, size) {
    add(rgb, new T.BoxGeometry(...size), center)
  }
  function rod(rgb, a, b, radius, count = 10) {
    const dir = v(b).sub(v(a))
    const g = new T.CylinderGeometry(radius, radius, dir.length(), count)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, dir.normalize()))
    add(rgb, g, v(a).lerp(v(b), .5).toArray())
  }
  function bent(rgb, points, radius) {
    const path = new T.CatmullRomCurve3(points.map(v))
    add(rgb, new T.TubeGeometry(path, points.length * 2, radius, 6))
  }
  function annulus(rgb, p, bore, outer, thickness, axis = 'x') {
    const path = [[bore, 0], [outer, 0], [outer, thickness], [bore, thickness], [bore, 0]]
    const profile = path.map(([r, h]) => new T.Vector2(r, h - thickness / 2))
    const g = new T.LatheGeometry(profile, 20)
    if (axis === 'x') g.rotateZ(Math.PI / 2)
    add(rgb, g, p)
  }
  return { pick, add, block, rod, bent, annulus }
}

function frontHardware({ pick, block, bent, rod, annulus }) {
  for (const s of sides) {
    const name = s === 1 ? 'Rear bank' : 'Front bank'
    const x = -1462 + 216 * s
    // Each outlet transitions from the converter cone to its 48 mm primary.
    pick(name + ' collector flange and seal', [s * .47, -.19, -.59])
    annulus(steel, [x, 331, -158], 24, 44, 10, 'y')
    annulus(graphite, [x, 324, -158], 24, 38, 4, 'y')
    annulus(oxide, [x, 318, -158], 24, 42, 8, 'y')
    for (const d of sides) {
      const z = -158 + d * 51
      for (const y of [318, 331]) block(steel, [x, y, z - d * 4], [28, 8, 29])
      rod(steel, [x, 302, z], [x, 345, z], 4, 8)
      rod(oxide, [x, 305, z], [x, 314, z], 8.5, 6)
      rod(steel, [x, 335, z], [x, 341, z], 8.5, 6)
    }
    // The downstream sensors are in the front pipes, ahead of their merge.
    // Keep both pigtails on the passenger side, away from the transaxle.
    pick(name + ' heated oxygen sensor and lead', [s * .59, -.29, -.94])
    // Aim the front-bank probe toward the pan, clear of the crossmember.
    const point = t => s < 0 ? [x + .48 * t + 14, 279 + .08 * t, -158 - .80 * t] :
      [x - .28 * t, 279 + .2 * t, -158 - t]
    rod(oxide, point(17), point(29), s < 0 ? 8 : 14, 12)
    rod(steel, point(29), point(42), s < 0 ? 10 : 12, 6)
    rod(galvanized, point(42), point(73), 8)
    rod(graphite, point(71), point(85), 6)
    for (const t of [48, 56, 64]) rod(steel, point(t), point(t + 2), 9)
    const leadX = x - s * 28
    bent(graphite, [point(84), [leadX, 321, -266], [leadX, 337, -304],
      [leadX, 386, -318], [leadX, 423, -310]], 3.7)
    block(steel, [leadX, 380, -318], [16, 11, 13])
    block(graphite, [leadX, 436, -310], [23, 31, 20])
    block(0x75858c, [leadX, 454, -310], [26, 9, 23])
    block(steel, [leadX, 441, -322], [9, 17, 5])
  }
}

function centerHardware({ pick, block, rod, bent, annulus }) {
  // The upstream side of the first union is already on the midpipe.
  pick('Front pipe union gasket', [-.56, -.64, .11])
  annulus(graphite, [-1036, 184, 0], 30, 39, 4)
  pick('Front pipe coupling and studs', [-.48, -.43, .37])
  annulus(steel, [-1042, 184, 0], 30, 40, 8)
  for (const d of sides) {
    const z = d * 51
    for (const x of [-1042, -1028]) block(steel, [x, 184, d * 44], [8, 28, 34])
    rod(oxide, [-1059, 184, z], [-1009, 184, z], 5, 8)
    rod(steel, [-1054, 184, z], [-1046, 184, z], 9, 6)
    rod(steel, [-1024, 184, z], [-1014, 184, z], 9, 6)
  }

  // Two rubber supports tie the centre section to the tunnel. The raised
  // rods end in widened stops which retain the isolators under load.
  for (const [x, s, name] of [[-652, -1, 'Front'], [905, 1, 'Rear']]) {
    pick(name + ' center pipe hanger and isolator', [s * .17, -.53, s * .38])
    const z = s * 70
    bent(steel, [[x, 183, s * 25], [x, 178, s * 50], [x, 178, z], [x + 37, 178, z]], 5)
    block(graphite, [x + 19, 194, z], [21, 49, 29])
    rod(steel, [x - 6, 209, z], [x + 40, 209, z], 5)
    for (const y of [178, 209]) rod(oxide, [x + 32, y, z], [x + 38, y, z], 7)
    block(steel, [x - 4, 215, z], [9, 17, 14])
    block(steel, [x - 4, 220, z], [44, 4, 25])
    for (const dx of [-16, 8]) {
      rod(steel, [x + dx, 212, z], [x + dx, 220, z], 5.5, 6)
    }
  }
  // Supplement the existing collars with removable bands on the straight
  // inlet tube and on the Y-pipe throat. Both are clear of the TRD braces.
  for (const [x, name, s] of [[-580, 'Resonator inlet', -1], [1077, 'Y-pipe inlet', 1]]) {
    pick(name + ' band clamp', [s * .22, -1.18, -.31])
    annulus(steel, [x, 184, 0], 30, 33, 23)
    for (const dy of [-8, 8]) block(steel, [x, 184 + dy, -38], [22, 5, 21])
    rod(oxide, [x, 166, -41], [x, 204, -41], 4)
    rod(galvanized, [x, 167, -41], [x, 174, -41], 7, 6)
    rod(steel, [x, 195, -41], [x, 200, -41], 7, 6)
  }
}

// Corrugated stampings follow the bell of the resonator and the oval
// silencers. The stock oval is the larger of the two rear-can envelopes.
function shields({ pick, add, rod }) {
  function pressing(rows, profile) {
    const vertices = [], faces = []
    const stride = profile.length
    for (const [x, y, z, width, rib] of rows) {
      for (const [t, drop] of profile) {
        const i = vertices.length / 3
        vertices.push(x, y - drop + rib * (1 - t ** 4), z + t * width)
        if (i >= stride && i % stride) {
          faces.push(i - stride - 1, i - 1, i, i, i - stride, i - stride - 1)
        }
      }
    }
    const sheet = new T.BufferGeometry()
    sheet.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    sheet.setIndex(faces)
    sheet.computeVertexNormals()
    add(galvanized, sheet)
  }
  function fastener(x, y, z) {
    rod(steel, [x, y - 3, z], [x, y + 2, z], 10, 12)
    rod(graphite, [x, y - 8, z], [x, y - 3, z], 6, 6)
  }
  pick('Formed center tunnel heat shield', [-.12, -.42, .13])
  const tunnel = [[-849, 227, 0, 72, 0], [-770, 227, 0, 91, 0],
    [-705, 228, 0, 90, 0], [-676, 229, 0, 54, 0], [-603, 230, 0, 54, 0]]
  for (const x of [-512, -411, -310, -210, -109, 7, 136, 265, 394, 523, 652, 781]) {
    const height = x < -90 ? 237 : 224
    for (const d of [-12, 0, 12]) tunnel.push([x + d, height, 0, 92, d ? 0 : 4])
  }
  tunnel.push([842, 224, 0, 89, 0], [875, 224, 0, 50, 0], [954, 224, 0, 50, 0],
    [989, 226, 0, 87, 0], [1090, 231, 0, 80, 0])
  pressing(tunnel, [[-1, 19], [-.96, 23], [-.84, 23], [-.54, 6],
    [-.35, 2], [0, 0], [.35, 2], [.54, 6], [.84, 23], [.96, 23], [1, 19]])
  for (const s of sides) {
    for (const [x, y] of [[-770, 204], [-411, 214], [265, 201], [781, 201], [989, 203]]) {
      fastener(x, y, s * 81)
    }
  }
  for (const s of sides) {
    const label = s > 0 ? 'Left' : 'Right'
    pick(label + ' rear muffler heat shield', [.46, -.11, .53 * s])
    const shield = [[1783, 369, 502 * s, 72, 0], [1831, 374, 533 * s, 107, 0]]
    for (const x of [1861, 1932, 2003, 2074, 2145, 2216]) {
      for (const d of [-10, 0, 10]) shield.push([x + d, 373, 538 * s, 111, d ? 0 : 6])
    }
    shield.push([2260, 362, s * 558, 89, 0], [2282, 360, s * 567, 74, 0])
    pressing(shield, [[-1, 24], [-.96, 28], [-.87, 27], [-.7, 10], [-.43, 3],
      [0, 0], [.43, 3], [.7, 10], [.87, 27], [.96, 28], [1, 24]])
    for (const x of [1851, 2206]) {
      for (const d of sides) {
        const z = s * 538 + d * 99
        fastener(x, 346, z)
        rod(steel, [x, 347, z], [x, 401, z], 5, 8)
      }
    }
  }
}

export function addExhaust({ group }) {
  const kit = tooling(group)
  frontHardware(kit)
  centerHardware(kit)
  shields(kit)
}
