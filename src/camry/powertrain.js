import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Nominal millimetres for the transverse 2GR-FKS. The radiator faces -X,
// the transaxle and the air cleaner sit together on the driver's side.
// https://pressroom.toyota.com/athletic-style-for-any-road-camry-adds-hybrid-nightshade-new-colors-for-2022/
const sides = [-1, 1]
const up = new T.Vector3(0, 1, 0)
const half = Math.PI / 2
// Preserve powder coat, grain and metal reflections while letting the
// assembler combine labels, fasteners and trim into the same draw calls.
function finishes(m) {
  const finish = (roughness, metalness) => {
    const surface = new T.MeshStandardMaterial({ roughness, metalness, side: T.DoubleSide, vertexColors: true })
    return color => ({ surface, rgb: new T.Color(color).toArray().map(v => Math.round(v * 65535)) })
  }
  const matte = finish(0.66, 0.04), satin = finish(0.36, 0.21), metal = finish(0.33, 0.64)
  return {
    paint: m.paint, gloss: m.gloss,
    rubber: matte(m.rubber.color), resin: matte(0x34373d), label: matte(0xeee8d4),
    filter: matte(0xa62234), pleat: matte(0xed5263),
    black: satin(m.black.color), trim: satin(m.trim.color), coating: satin(0x24272d),
    red: satin(m.red.color), caution: satin(0xffb021), blue: satin(0x2071e1),
    metal: metal(m.metal.color), cast: metal(0x8f9397), steel: metal(0xb9bec2),
    inox: metal(0xb4aba0), hot: metal(0x987753), gunmetal: metal(0x4d5257),
  }
}

function tools({ group, m }) {
  let parent
  function part(name, section, offset, step) {
    parent = group(name, section, offset)
    if (step != null) parent.userData.intakeStep = step
    return parent
  }
  function add(mat, g, x = 0, y = 0, z = 0) {
    if (mat.rgb) {
      const color = new Uint16Array(g.attributes.position.count * 3)
      for (let i = 0; i < color.length; i += 3) color.set(mat.rgb, i)
      g.setAttribute('color', new T.BufferAttribute(color, 3, true))
    }
    parent.add(new T.Mesh(g.translate(x, y, z).scale(0.001, 0.001, 0.001), mat.surface || mat))
  }
  function box(mat, x, y, z, w, h, d, r = 0, tilt = 0) {
    const geo = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)
    add(mat, tilt ? geo.rotateZ(tilt) : geo, x, y, z)
  }
  function bar(mat, a, b, r, facets = 12, end = r) {
    const v = new T.Vector3(...a)
    const w = new T.Vector3(...b)
    const axis = w.clone().sub(v)
    const geo = new T.CylinderGeometry(end, r, axis.length(), facets)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()))
    add(mat, geo, ...v.lerp(w, 0.5).toArray())
  }
  function pipe(mat, points, r, slices = 8, n = points.length * 3) {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
    add(mat, new T.TubeGeometry(path, n, r, slices, false))
  }
  function vertical(mat, x, y, z, r, h, n = 12, end = r) {
    add(mat, new T.CylinderGeometry(end, r, h, n), x, y, z)
  }
  function flange(mat, coords, y, h, fillet = 0) {
    const shape = new T.Shape(coords.map(([x, z]) => new T.Vector2(x, -z)))
    const g = new T.ExtrudeGeometry(shape, {
      depth: h, bevelEnabled: !!fillet, bevelSize: fillet, bevelThickness: fillet, bevelSegments: 2,
    }).rotateX(-half)
    add(mat, g, 0, y)
  }
  return { part, add, box, bar, pipe, vertical, flange, m: finishes(m) }
}

// 2GR-FKS geometry. X/Y form the crank plane, Z runs from the chain
// drive to the gearbox. Published bore/stroke 94 x 83 mm, 105.5 mm pitch
// and 36.6 mm bank stagger. Rod length, deck and ports are illustrative.
// https://techinfo.toyota.com/t3Portal/document/om-s/OM06167U/pdf/OM06167U.pdf#page=385
// https://www.australiancar.reviews/2gr-fks-toyota-engine/
const cx = -1462, cy = 391, cz = -159
const pitch = 105.5, stagger = 36.6, bankAngle = Math.PI / 6
const stations = [-1, 0, 1]
const boreZ = (s, i) => cz + pitch * i - s * stagger / 2
const along = (s, h, z, dx = 0) => [
  cx + s * (h / 2 + dx * Math.cos(bankAngle)), cy + h * Math.cos(bankAngle) - dx / 2, z,
]

function rotatingAssembly({ m, part, bar, add }) {
  const crankPins = []
  part('2GR-FKS four-journal crankshaft', 'engine', [0, -.21, -.42])
  for (const i of [-1.5, -0.5, 0.5, 1.5]) {
    const z = cz + i * pitch
    bar(m.steel, [cx, cy, z - 13], [cx, cy, z + 13], 30.5)
  }
  bar(m.steel, [cx, cy, -410], [cx, cy, -330], 18)
  bar(m.cast, [cx, cy, -4], [cx, cy, 41], 44, 14)
  for (const i of stations) {
    for (const s of sides) {
      const n = 2 * (i + 1) + (s > 0 ? 1 : 2)
      const phase = (n - 1) * Math.PI * 2 / 3
      const angle = s * bankAngle + phase
      const z = boreZ(s, i)
      const x = cx + 41.5 * Math.sin(angle), y = cy + 41.5 * Math.cos(angle)
      crankPins.push({ x, y, z, phase, s, n, i })
      bar(m.steel, [x, y, z - 14], [x, y, z + 14], 26.5, 12)
      bar(m.gunmetal, [cx, cy, z - s * 18], [x, y, z - s * 18], 28, 8)
      if (n !== 3) {
        const weight = new T.CylinderGeometry(68, 68, 11, 8, 1, false, Math.PI - .79, 1.58)
        add(m.cast, weight.rotateX(-half).rotateZ(-angle), cx, cy, z - s * 18)
      }
      bar(m.cast, [x, y, z + s * 13], [cx, cy, z + s * 18], 18, 8)
    }
  }
  for (const { x, y, z, phase, s, n, i } of crankPins) {
    const pin = [x, y, z]
    // Solve the wrist-pin location from the throw projected onto the
    // cylinder axis. The rod length stays constant even off dead centre.
    const h = 41.5 * Math.cos(phase) + Math.sqrt(139 ** 2 - (41.5 * Math.sin(phase)) ** 2)
    const wrist = along(s, h, z)
    part('Cylinder ' + n + ' connecting rod', 'engine', [s * .178, .313, -.42 + i * .05])
    bar(m.gunmetal, pin, wrist, 15, 6, 11)
    bar(m.cast, [x, y, z - 10], [x, y, z + 10], 34, 10)
    bar(m.gunmetal, [x, y, z - 11], [x, y, z + 11], 26.5, 10)
    bar(m.cast, along(s, h, z - 17), along(s, h, z + 17), 17, 10)
    part('Cylinder ' + n + ' piston and rings', 'engine', [s * .225, .455, -.42 + i * .05])
    const profile = [[0, -26], [46.96, -26], [46.96, 21], [43, 23], [32, 23], [25, 19], [0, 19]]
    const piston = new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), 16)
    add(m.steel, piston.rotateZ(-s * bankAngle), ...wrist)
    for (const step of [5, 11, 17]) {
      const band = new T.CylinderGeometry(47, 47, 2, 16, 1, true)
      add(m.gunmetal, band.rotateZ(-s * bankAngle), ...along(s, h + step, z))
    }
    bar(m.gunmetal, along(s, h, z - 45), along(s, h, z + 45), 10, 8)
  }
}

function crankcase({ m, part, add, box, bar }) {
  part('2GR-FKS V6 cylinder block', 'engine', [0, .026, -.42])
  for (const z of [-345, 27]) box(m.cast, cx, 390, z, 182, 162, 12)
  for (const s of sides) {
    box(m.cast, cx + s * 91, 389, cz, 18, 156, 390)
    // Open bores extend through each deck rather than using painted circles.
    const edge = new T.Shape()
    edge.moveTo(-61, -173).lineTo(61, -173).lineTo(61, 173).lineTo(-61, 173).closePath()
    for (const i of stations) {
      const hole = new T.Path()
      hole.absarc(0, -pitch * i, 47, 0, Math.PI * 2, true)
      edge.holes.push(hole)
    }
    const base = boreZ(s, 0)
    const deck = new T.ExtrudeGeometry(edge, { depth: 106, bevelEnabled: false, curveSegments: 8 })
    add(m.cast, deck.rotateX(-half).rotateZ(-s * bankAngle), ...along(s, 99, base))
    for (const i of stations) {
      const z = boreZ(s, i)
      const ring = new T.RingGeometry(47, 50, 16)
      add(m.gunmetal, ring.rotateX(-half).rotateZ(-s * bankAngle), ...along(s, 205.3, z))
      for (const dir of sides) bar(m.steel,
        along(s, 99, z + dir * 40, 58), along(s, 203, z + dir * 40, 58), 8, 6)
    }
  }
  part('Lower oil pan and sump flange', 'engine', [0, -.31, -.42])
  box(m.coating, -1470, 266, -158, 262, 67, 374, 18)
  box(m.cast, -1470, 303, -158, 286, 13, 401, 4)
  for (let z = -310; z <= 0; z += 62) box(m.cast, -1470, 251, z, 252, 53, 7)
}


function valveTrain({ m, part, add, bar, box }, s) {
  const label = s > 0 ? 'Rear bank 1' : 'Front bank 2'
  const center = boreZ(s, 0)
  const tilt = -s * bankAngle
  part(label + ' cylinder head', 'engine', [s * .278, .525, -.42])
  box(m.cast, ...along(s, 227, center), 154, 44, 348, 6, tilt)
  box(m.gunmetal, ...along(s, 206, center), 150, 2, 346, 0, tilt)
  for (const i of stations) {
    const z = boreZ(s, i)
    bar(m.gunmetal, along(s, 204, z), along(s, 206, z), 45, 14)
    for (const side of sides) bar(m.gunmetal, along(s, 229, z, 68 * side), along(s, 229, z, 81 * side), 20, 9)
  }
  for (const d of sides) {
    const name = label + (d < 0 ? ' intake' : ' exhaust')
    part(name + ' valves and springs', 'engine', [s * (.336 + d * .046), .634 - d * .026, -.42])
    for (const i of stations) for (const side of sides) {
      const z = boreZ(s, i) + side * 19
      const stem = h => along(s, h, z, d * (19 + (h - 205) * .28))
      bar(m.steel, stem(204), stem(210), d < 0 ? 16 : 14, 9, 8)
      bar(m.cast, stem(208), stem(266), 3.5, 6)
      // Compact concentric ribs keep the two dozen return springs light.
      for (const h of [235, 241, 247, 253, 259]) {
        const spring = new T.CylinderGeometry(10, 10, 3, 7, 1, true)
        add(m.gunmetal, spring.rotateZ(-s * (bankAngle + d * .27)), ...stem(h))
      }
      bar(m.steel, stem(261), stem(265), 11, 8)
    }
    part(name + (d < 0 ? ' camshaft VVT-iW' : ' camshaft VVT-i'), 'engine',
      [s * (.401 + d * .05), .779 - d * .029, -.42])
    const cam = z => along(s, 280, z, d * 39)
    bar(m.steel, cam(-360), cam(20), 11, 10)
    bar(m.gunmetal, cam(-361), cam(-334), 33, 14)
    bar(m.steel, cam(-366), cam(-360), 27, 14)
    bar(m.cast, cam(-369), cam(-365), 9, 6)
    for (const i of stations) for (const side of sides) {
      const z = boreZ(s, i) + side * 19
      const dx = d * 39 + 4 * Math.sin(i * 2.094)
      const h = 280 + 4 * Math.cos(i * 2.094)
      bar(m.gunmetal, along(s, h, z - 7, dx), along(s, h, z + 7, dx), 15, 9)
    }
  }
  part(label + ' valve cover', 'engine', [s * .49, .934, -.42])
  box(m.trim, ...along(s, 305, center), 163, 16, 354, 6, tilt)
  for (const d of sides) box(m.coating, ...along(s, 276, center, 77 * d), 9, 57, 352, 0, tilt)
  part(label + ' ignition coils and plugs', 'engine', [s * .561, 1.096, -.42])
  for (const i of stations) {
    const z = boreZ(s, i)
    bar(m.steel, along(s, 206, z), along(s, 241, z), 8, 6)
    bar(m.rubber, along(s, 240, z), along(s, 315, z), 12, 8)
    box(m.coating, ...along(s, 325, z), 55, 24, 42, 0, tilt)
    bar(m.steel, along(s, 337, z), along(s, 342, z), 6, 6)
  }
}

function manifold({ part, m, box, bar, pipe }) {
  part('D-4S induction plenum', 'engine', [0, .954, -.42])
  box(m.black, -1449, 663, -159, 115, 76, 366, 23)
  pipe(m.resin, [[-1447, 670, -49], [-1374, 698, -28], [-1287, 703, -21], [-1240, 703, 19]], 38, 12)
  for (const s of sides) {
    part((s > 0 ? 'Rear' : 'Front') + ' intake runners', 'engine', [s * .127, .815, -.42])
    for (const i of stations) {
      const z = boreZ(s, i)
      pipe(m.gloss, [[cx + 12, 661, z], [cx + 38 * s, 640, z], [cx + 27 * s, 617, z],
        along(s, 229, z, -77)], 19, 9, 9)
      bar(m.trim, along(s, 229, z, -85), along(s, 229, z, -76), 24, 10)
    }
  }
  part('Electronic throttle body and actuator', 'engine', [.228, 1.031, -.093])
  bar(m.cast, [-1240, 703, 14], [-1240, 703, 111], 54, 18)
  for (const z of [47, 91]) bar(m.steel, [-1240, 703, z], [-1240, 703, z + 7], 61, 18)
  box(m.cast, -1289, 682, 69, 52, 64, 65, 7)
  bar(m.gunmetal, [-1240, 703, 110], [-1240, 703, 112], 43, 18)
  bar(m.hot, [-1240, 703, 112], [-1240, 703, 113], 39, 18)
  bar(m.steel, [-1281, 703, 114], [-1199, 703, 114], 3, 6)
}

function timing({ part, m, bar, add }) {
  // One crank-to-intake chain, with an intake-to-exhaust loop on each bank.
  part('Primary and secondary timing chains', 'engine', [0, .225, -.726])
  function loop(points) {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), true)
    add(m.gunmetal, new T.TubeGeometry(path, 42, 5.2, 5, true))
  }
  const arc = (center, r, angle) =>
    [center[0] + r * Math.cos(angle), center[1] + r * Math.sin(angle), center[2]]
  const primary = []
  for (const s of sides) {
    const center = along(s, 280, -376, -39)
    bar(m.steel, center, along(s, 280, -360, -39), 31, 14)
    for (const a of [0, .9, 1.9, 2.8]) {
      const phi = s < 0 ? Math.PI + .68 - a : 2.12 - a
      primary.push(arc(center, 34, phi))
    }
    const inner = along(s, 280, -349, -39), outer = along(s, 280, -349, 39)
    const halfLoop = (origin, start) => [0, .78, 1.57, 2.36, Math.PI]
      .map(a => arc(origin, 35, -s * bankAngle + start + s * a))
    loop([...halfLoop(inner, half), ...halfLoop(outer, -half)])
  }
  bar(m.steel, [cx, cy, -384], [cx, cy, -366], 17, 12)
  for (const angle of [0, -.78, -1.57, -2.36, -Math.PI]) primary.push(arc([cx, cy, -376], 19, angle))
  loop(primary)
}

function engine(kit) {
  const { part, m, box, bar, pipe } = kit
  crankcase(kit)
  rotatingAssembly(kit)
  timing(kit)
  manifold(kit)
  for (const s of sides) {
    valveTrain(kit, s)
    const head = s === 1 ? 'Rear' : 'Front'
    const x = -1462 + s * 145
    part(head + ' bank exhaust and converter', 'engine', [s * 0.42, 0.09, -0.76])
    for (const z of [-285, -160, -35]) {
      pipe(m.hot, [[x, 588, z], [x + 65 * s, 566, z], [x + 79 * s, 491, -158]], 21)
    }
    bar(m.inox, [x + 75 * s, 490, -158], [x + 71 * s, 336, -158], 61, 16, 53)
    box(m.cast, x + 102 * s, 517, -158, 62, 127, 273, 27)
    const out = -1462 + 216 * s
    pipe(m.hot, [[out, 344, -158], [out, 245, -158], [out + 48, 182, -117], [-1034, 184, 0]], 24)
  }
  part('Direct Shift eight-speed transaxle', 'engine', [0, 0.08, 0.535])
  bar(m.cast, [-1468, 415, 44], [-1468, 415, 373], 149, 20, 95)
  box(m.cast, -1423, 405, 264, 242, 178, 261, 24)
  for (let z = 64; z < 330; z += 43) {
    bar(m.cast, [-1468, 415, z], [-1468, 415, z + 7], 156 - (z - 44) * 0.16, 16)
  }
  for (const s of sides) {
    const z = s * 594
    part((s > 0 ? 'Left' : 'Right') + ' CV half-shaft', 'chassis', [-0.164, -0.46, s * 0.521])
    const start = s > 0 ? 339 : -82
    bar(m.cast, [-1326, 357, start], [-1412.5, 335, z], 16)
    bar(m.steel, [-1412.5, 335, z], [-1412.5, 335, s * 706], 24)
    for (let i = 0; i < 7; i++) bar(m.rubber,
      [-1412.5, 335, z + s * 11 * i], [-1412.5, 335, z + s * (11 * i + 12)], 27 + i * 4, 12, 20 + i * 4)
  }
  part('Accessory belt, pulleys and alternator', 'engine', [-0.1, 0.18, -0.99])
  const loop = [[-1620, 553], [-1314, 553], [-1462, 391]]
  for (const [i, [x, y]] of loop.entries()) {
    const r = i === 2 ? 71 : 48
    bar(m.cast, [x, y, -355], [x, y, -422], r + 8, 18)
    bar(m.rubber, [x, y, -411], [x, y, -437], r, 20)
    bar(m.steel, [x, y, -421], [x, y, -440], r * 0.71, 16)
    bar(m.coating, [x, y, -439], [x, y, -446], 14, 6)
  }
  for (const [x, y, w, a] of [[-1466, 600, 304, 0], [-1577, 435, 226, -0.91], [-1353, 435, 226, 0.91]]) {
    box(m.rubber, x, y, -423, w, 7, 22, 0, a)
  }
}

// Raised lettering and the badge follow the original cover's tapered centre
// insert, with separate satin and grain finishes. No bitmap labels or fonts.
function cover({ part, box, flange, vertical, bar, pipe, m }) {
  part('V6 acoustic cover and oil cap', 'engine', [-0.16, 1.35, -0.52])
  const left = [[-1248, -89], [-1279, -9], [-1287, 42], [-1370, 68], [-1600, 81], [-1650, 62],
    [-1661, 11], [-1667, -166], [-1661, -367], [-1650, -404], [-1623, -420], [-1337, -402],
    [-1294, -383], [-1280, -303], [-1248, -251]]
  flange(m.resin, left, 714, 39, 12)
  const shield = [[-1246, -178], [-1284, -79], [-1364, -79], [-1458, -97], [-1534, -124],
    [-1571, -155], [-1579, -177], [-1570, -199], [-1533, -227], [-1462, -252], [-1364, -272], [-1284, -272]]
  flange(m.coating, shield, 764, 9, 6)
  vertical(m.black, -1610, 764, -340, 46, 5, 24)
  vertical(m.trim, -1610, 771, -340, 31, 15, 22)
  box(m.black, -1610, 782, -340, 14, 9, 58, 3)
  const font = {
    D: [[0, 0], [0, 1], [0.46, 1], [0.68, 0.79], [0.68, 0.21], [0.46, 0], [0, 0]],
    4: [[0.55, 0], [0.55, 1], [0, 0.33], [0.71, 0.33]],
    '-': [[0.03, 0.46], [0.5, 0.46]],
    S: [[0.65, 1], [0, 1], [0, 0.52], [0.65, 0.52], [0.65, 0], [0, 0]],
    V: [[0, 1], [0.34, 0], [0.69, 1]],
    6: [[0.63, 1], [0, 1], [0, 0], [0.65, 0], [0.65, 0.48], [0, 0.48]],
  }
  function stamp(text, x, size) {
    for (const [i, letter] of [...text].entries()) {
      let from
      for (const [dx, dy] of font[letter]) {
        const to = [x + size * dy, 780, -177 + size * (i - text.length / 2 + dx + 0.14)]
        if (from) bar(m.cast, from, to, 1.45, 6)
        from = to
      }
    }
  }
  stamp('D-4S', -1358, 20)
  stamp('V6', -1402, 31)
  function oval(x, a, b, r) {
    const points = Array.from({ length: 17 }, (_, j) => {
      const v = j * Math.PI / 8
      return [x + a * Math.sin(v), 781, -177 + b * Math.cos(v)]
    })
    pipe(m.steel, points, r, 6, 32)
  }
  oval(-1471, 31, 38, 2.35)
  oval(-1471, 27, 10, 2.1)
  oval(-1456, 11, 27, 2.1)
  pipe(m.cast, [[-1586, 624, -175], [-1647, 620, -170], [-1711, 652, -156]], 4)
  vertical(m.caution, -1711, 661, -156, 8, 18)
  box(m.caution, -1711, 675, -156, 16, 8, 35, 4)
}

// Factory airbox and the 21-827C assembly share the throttle body center.
// The MAF sits in the box lid on the stock unit and moves onto the bent
// aluminum tube on the replacement. The steps also run backward on removal.
// https://www.aemintakes.com/21-827c-aem-cold-air-intake-system
// https://media.knfilters.com/prod/media/instructions/AEM-21-827_inst.pdf
function induction({ part, box, pipe, bar, vertical, flange, m }) {
  const path = [[-1240, 703, 99], [-1240, 703, 153], [-1256, 703, 193], [-1300, 703, 211],
    [-1512, 703, 211], [-1579, 703, 223], [-1610, 703, 263], [-1611, 703, 318]]
  function coupling(x, z, length, radius = 46) {
    bar(m.rubber, [x, 703, z], [x, 703, z + length], radius, 20)
    for (const c of [z + 9, z + length - 9]) {
      bar(m.steel, [x, 703, c - 4], [x, 703, c + 4], radius + 2, 20)
      box(m.cast, x, 703 + radius + 1, c, 24, 10, 11, 2)
    }
  }
  function sensor(x, y, z) {
    box(m.black, x, y, z, 49, 16, 38, 4)
    box(m.coating, x + 4, y + 9, z, 26, 12, 26, 2)
    box(m.trim, x + 24, y + 7, z, 28, 13, 15)
    for (const side of sides) vertical(m.steel, x - side * 17, y + 10, z + side * 12, 3, 5, 6)
    pipe(m.rubber, [[x + 35, y + 8, z], [x + 68, y + 8, z + 5], [-1451, 709, 266], [-1414, 630, 262]], 6)
  }

  part('Factory air cleaner and panel filter', 'intake', [-0.59, 0.655, 0.8], 0)
  box(m.resin, -1658, 603, 434, 248, 158, 218, 16)
  for (let i = 0; i < 8; i++) box(m.coating, -1770, 600, 346 + 24 * i, 40, 144, 5)
  box(m.coating, -1658, 672, 434, 262, 18, 232, 5)
  box(m.resin, -1658, 714, 434, 251, 77, 216, 12)
  flange(m.resin, [[-1773, 343], [-1709, 358], [-1664, 386], [-1644, 413], [-1544, 427], [-1554, 525], [-1773, 526]], 744, 13, 6)
  for (const x of [-1578, -1730]) box(m.cast, x, 669, 321, 29, 43, 8)
  part('Flexible induction duct and airflow sensor', 'intake', [0.07, 0.975, 0.695], 0.43)
  pipe(m.coating, path, 44, 18)
  for (let i = 0; i < 8; i++) {
    const x = -1350 - i * 12
    bar(m.resin, [x, 703, 211], [x - 7, 703, 211], 48, 18)
  }
  coupling(-1240, 96, 46)
  coupling(-1611, 286, 55)
  sensor(-1600, 751, 348)
  // The replacement reuses the fresh air duct (step 13). Keep a single
  // transform path and profile for removal and refitting in either build.
  for (const factory of [true, false]) {
    part(factory ? 'Wide-mouth fresh air snorkel' : 'Refitted fresh air snorkel',
      factory ? 'intake' : 'coldAir', [-0.862, 0.86, 0.51], factory ? 0.9 : 0.39)
    pipe(m.black, [[-1751, 597, 397], [-1794, 597, 394], [-1803, 633, 291], [-1816, 702, 258]], 46, 12)
    box(m.resin, -1813, 721, 262, 58, 66, 172, 11)
    box(m.label, -1813, 755, 251, 30, 3, 83)
    for (const z of [190, 330]) vertical(m.steel, -1817, 756, z, 6, 8, 6)
  }

  part('Edge-trimmed intake heat shield', 'coldAir', [-0.506, 0.568, 0.946], 0)
  box(m.coating, -1636, 541, 433, 288, 7, 245)
  box(m.coating, -1495, 657, 433, 6, 227, 245)
  box(m.coating, -1636, 585, 313, 285, 91, 5)
  for (const side of sides) {
    const x = -1611 + side * 99
    box(m.coating, x, 701, 313, side === 1 ? 35 : 118, 155, 5)
    vertical(m.cast, -1660, 553, 428 + 86 * side, 9, 16, 6)
  }
  pipe(m.black, [[-1770, 777, 313], [-1681, 777, 313], [-1675, 776, 313],
    [-1661, 653, 313], [-1611, 642, 313], [-1555, 655, 313], [-1547, 772, 313],
    [-1521, 777, 313], [-1495, 777, 313], [-1495, 777, 342], [-1495, 777, 554]], 6, 6, 46)
  part('Dryflow pleated filter and flange', 'coldAir', [-0.71, 0.88, 1.07], 0)
  bar(m.filter, [-1611, 703, 345], [-1611, 703, 541], 80, 40, 56)
  for (let i = 0; i < 44; i++) {
    const u = Math.cos(i * Math.PI / 22), v = Math.sin(i * Math.PI / 22)
    bar(m.pleat, [-1611 + u * 80, 703 + v * 80, 345], [-1611 + u * 56, 703 + v * 56, 541], 2.9, 4)
  }
  for (const [z, r] of [[339, 84], [530, 61]]) {
    bar(m.rubber, [-1611, 703, z], [-1611, 703, z + 15], r, 36)
  }
  bar(m.steel, [-1611, 703, 311], [-1611, 703, 342], 49, 28)
  part('AEM gunmetal intake tube and couplers', 'coldAir', [0.03, 0.917, 0.504], 0.57)
  pipe(m.gunmetal, path, 41.275, 20)
  coupling(-1240, 96, 51)
  coupling(-1611, 277, 64, 49)
  box(m.black, -1489, 744, 211, 57, 6, 34, 2)
  box(m.red, -1489, 748, 202, 49, 2, 11)
  box(m.label, -1489, 748, 217, 49, 2, 6)
  part('Relocated mass airflow sensor and breather', 'coldAir', [0.104, 1.187, 0.598], 0.97)
  sensor(-1390, 749, 211)
  pipe(m.rubber, [[-1319, 729, 207], [-1320, 746, 157], [-1382, 738, 117], [-1410, 661, 106]], 8)
  bar(m.steel, [-1320, 744, 143], [-1321, 744, 158], 10)
}

function bay({ part, box, bar, pipe, vertical, m }) {
  part('Cowl insulation and upper bulkhead', 'engine', [0.71, 0.41, 0])
  box(m.black, -1039, 557, 0, 29, 583, 1316, 9)
  box(m.trim, -1061, 831, 0, 53, 27, 1365, 7)
  pipe(m.rubber, [[-1040, 772, -560], [-1072, 785, -297], [-1089, 778, 371], [-1064, 729, 519]], 16, 10)
  for (const s of sides) {
    part((s > 0 ? 'Left' : 'Right') + ' apron and strut tower', 'engine', [0.085, 0.297, s * 1.05])
    box(m.paint, -1464, 674, s * 629, 822, 85, 193, 24)
    box(m.paint, -1430, 756, s * 710, 924, 86, 64, 19, 0.079)
    box(m.paint, -1471, 532, s * 543, 744, 384, 17)
    vertical(m.paint, -1370, 741, s * 595, 132, 83, 20, 111)
    vertical(m.paint, -1370, 785, s * 595, 111, 18, 20, 99)
    vertical(m.coating, -1370, 794, s * 595, 47, 13, 20)
    vertical(m.cast, -1370, 802, s * 595, 22, 8)
    vertical(m.steel, -1370, 808, s * 595, 11, 11, 6)
    for (let i = 0; i < 3; i++) {
      const x = -1370 + 75 * Math.cos(i * Math.PI * 2 / 3)
      const z = s * (595 + 75 * Math.sin(i * Math.PI * 2 / 3))
      vertical(m.cast, x, 796, z, 16, 5, 12)
      vertical(m.steel, x, 802, z, 9.2, 11, 6)
    }
    for (let i = 0; i < 5; i++) vertical(m.cast, -1828 + i * 170, 765 + 13.5 * i, s * 707, 9, 7, 6)
    box(m.black, -1370, 408, s * 474, 914, 102, 86, 11)
  }
  part('12 V battery and terminal covers', 'engine', [0.42, 0.729, 0.824])
  box(m.coating, -1301, 621, 374, 254, 203, 161, 7)
  box(m.black, -1301, 725, 374, 261, 21, 166, 5)
  for (const s of sides) {
    const x = -1301 + s * 92
    vertical(m.steel, x, 745, 336, 13, 20)
    box(m.cast, x, 750, 345, 27, 8, 49)
  }
  box(m.red, -1394, 752, 330, 45, 41, 51, 5)
  box(m.red, -1420, 742, 320, 25, 58, 32, 4)
  for (const [a, b] of [[4, 18], [18, 4]]) box(m.red, -1394, 774, 330, a, 3, b)
  box(m.label, -1302, 737, 403, 210, 4, 46)
  box(m.black, -1322, 741, 375, 18, 7, 174)
  for (let i = 0; i < 8; i++) box(i === 2 ? m.blue : m.coating, -1295 + 10 * i, 740, 410, 4, 2, 23)
  for (let i = 0; i < 3; i++) vertical(i === 0 ? m.caution : m.red, -1385 + 20 * i, 741, 403, 7, 2)
  pipe(m.rubber, [[-1427, 721, 315], [-1454, 684, 303], [-1458, 627, 349], [-1467, 559, 455]], 8)
  pipe(m.black, [[-1212, 750, 335], [-1159, 754, 342], [-1160, 752, 530], [-1246, 777, 675], [-1246, 756, 691]], 7)
  vertical(m.cast, -1246, 784, 682, 13, 12, 6)
  part('Engine bay fuse and relay block', 'engine', [-0.407, 0.86, 1.198])
  box(m.black, -1644, 707, 621, 261, 96, 103, 8)
  box(m.resin, -1644, 754, 621, 267, 24, 110, 9)
  for (const x of [-1550, -1700]) box(m.coating, x, 737, 566, 21, 33, 10)
  pipe(m.rubber, [[-1749, 693, 590], [-1755, 677, 559], [-1770, 551, 543], [-1778, 506, 380]], 11)
  part('Brake master cylinder and fluid reservoir', 'engine', [0.697, 0.95, 0.566])
  bar(m.black, [-1041, 636, 364], [-1115, 636, 364], 117, 24)
  bar(m.cast, [-1092, 659, 364], [-1193, 659, 364], 34)
  box(m.label, -1136, 748, 382, 82, 94, 104, 13)
  vertical(m.black, -1143, 800, 392, 27, 17)
  part('Expansion tank and washer neck', 'engine', [-0.379, 0.879, -1.03])
  box(m.label, -1663, 625, -576, 191, 152, 102, 14)
  box(m.label, -1724, 692, -615, 68, 74, 63, 8)
  vertical(m.blue, -1722, 736, -615, 28, 12)
  box(m.label, -1582, 677, -493, 183, 93, 73, 12)
  vertical(m.black, -1587, 731, -488, 25, 16)
  pipe(m.rubber, [[-1594, 713, -472], [-1728, 683, -480], [-1737, 695, -191], [-1752, 706, 67], [-1703, 698, 144]], 7)
  pipe(m.rubber, [[-1884, 668, 127], [-1795, 665, 142], [-1703, 671, 144], [-1651, 609, 69], [-1581, 530, 32]], 26)
  vertical(m.cast, -1703, 693, 144, 20, 36)
  vertical(m.steel, -1703, 716, 144, 25, 12)
  vertical(m.label, -1703, 723, 144, 20, 3)
  vertical(m.red, -1703, 725, 144, 13, 2)
  box(m.caution, -1703, 727, 144, 16, 2, 6)
  pipe(m.steel, [[-1900, 591, -462], [-1820, 585, -463], [-1553, 747, -545], [-1438, 751, -541],
    [-1330, 751, -467], [-1160, 705, -426], [-1046, 638, -422]], 11)
  pipe(m.black, [[-1043, 710, -571], [-1120, 739, -572], [-1304, 784, -480], [-1482, 737, -586],
    [-1633, 724, -648], [-1656, 702, -675]], 7)
  for (const [x, y, z] of [[-1242, 738, -445], [-1472, 750, -546], [-1541, 747, -545]]) {
    bar(m.trim, [x - 6, y, z], [x + 6, y, z], 15)
    box(m.coating, x, y - 17, z, 14, 36, 12)
  }
  part('Engine harness and fuel rails', 'engine', [0.422, 0.741, -0.904])
  for (const s of sides) {
    const x = -1462 + s * 160
    bar(m.cast, [x, 656, -345], [x, 656, 23], 12)
    for (const z of [-284, -159, -34]) bar(m.cast, [x, 656, z], [x - s * 51, 590, z], 9)
  }
  pipe(m.rubber, [[-1831, 648, -535], [-1790, 746, -469], [-1712, 742, -435],
    [-1589, 705, -430], [-1374, 700, -440], [-1200, 747, -366], [-1180, 747, -81],
    [-1192, 730, 40], [-1176, 669, 154], [-1182, 630, 355]], 14, 10)
  for (const z of [-311, -178, -43]) {
    pipe(m.black, [[-1180, 744, z], [-1211, 741, z], [-1250, 679, z], [-1304, 664, z]], 8)
    box(m.trim, -1186, 747, z, 32, 31, 19, 4)
  }
}

function cooling({ part, m, box, bar, pipe, vertical, flange, add }) {
  part('Radiator, A/C condenser and fan module', 'engine', [-0.874, 0.153, 0])
  box(m.coating, -1891, 470, 0, 62, 440, 950, 8)
  for (const s of sides) {
    box(m.resin, -1895, 470, s * 476, 77, 464, 30, 7)
    bar(m.trim, [-1871, 469, s * 220], [-1840, 469, s * 220], 193, 24)
    bar(m.black, [-1837, 469, s * 220], [-1821, 469, s * 220], 54, 16)
    for (let i = 0; i < 7; i++) {
      const phi = 2 * Math.PI * i / 7
      const spoke = (r, v) => [-1831, 469 + r * Math.sin(phi + v), s * 220 + r * Math.cos(phi + v)]
      bar(m.black, spoke(44, 0), spoke(168, 0.42), 17, 8, 34)
    }
  }
  for (let i = 0; i < 26; i++) box(m.trim, -1925, 260 + 16 * i, 0, 8, 5, 932)
  for (let i = -4; i <= 4; i++) box(m.black, -1932, 467, i * 110, 12, 422, 8)
  pipe(m.rubber, [[-1893, 667, -407], [-1806, 684, -410], [-1725, 678, -352], [-1598, 528, -326]], 16)
  pipe(m.rubber, [[-1903, 289, 279], [-1752, 289, 285], [-1681, 364, 91], [-1634, 402, -119]], 17)
  part('Upper radiator tie bar and hood release', 'engine', [-1.074, 0.551, -0.113])
  // Tuck the section below the leading edge of the opening hood and
  // terminate at the upper grille. The bumper can slide off horizontally.
  for (const s of sides) {
    const grille = [[-2350, 704, 0], [-2335, 704, 270], [-2290, 700, 470], [-2210, 692, 672], [-2148, 693, 755]]
    const brace = [[-2149, 744], [-2137, 744], [-2110, 744], [-2047, 739], [-1960, 731]]
    const tray = new T.BufferGeometry()
    const points = [], faces = []
    for (let i = 0; i < grille.length; i++) {
      const [x, y, z] = grille[i], [bx, by] = brace[i]
      points.push(x, y, z * s, x + 39, y - 10, z * s, bx, by, z * s)
      if (i) for (const j of [3 * i, 3 * i + 1]) faces.push(j - 3, j, j - 2, j, j + 1, j - 2)
    }
    tray.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    tray.setIndex(faces)
    tray.computeVertexNormals()
    add(m.black, tray)
    for (const z of [95, 125, 155, 226, 254, 282, 310, 338, 366]) {
      box(m.coating, -2200 + z / 10, 716, s * z, 57, 6, 15, 0, 0.26)
    }
  }
  box(m.paint, -1917, 711, 0, 101, 47, 1335, 7)
  flange(m.resin, [[-2168, 0], [-2147, 403], [-2115, 550], [-2058, 706], [-1870, 706],
    [-1858, 495], [-1860, 335], [-1916, 174], [-1854, -49], [-1879, -706], [-2058, -706],
    [-2115, -550], [-2147, -403]], 733, 27, 6)
  for (const z of [-629, -409, -213, -84, 84, 213, 409, 629]) {
    vertical(m.black, -1977, 767, z, 10, 6)
    vertical(m.coating, -1977, 771, z, 6, 5, 6)
  }
  box(m.black, -2013, 767, 0, 89, 7, 112, 3)
  box(m.cast, -2013, 773, 0, 34, 10, 72)
  bar(m.steel, [-2013, 781, 16], [-2089, 781, 54], 6, 8)
  box(m.caution, -2062, 767, -386, 31, 4, 113)
  for (let i = 0; i < 4; i++) box(m.black, -2071 + i * 5, 769, -388, 2, 2, 89)
  pipe(m.rubber, [[-1946, 742, -693], [-1946, 766, -670], [-1997, 767, -368], [-2023, 766, -51]], 5)
  box(m.black, -1950, 765, 237, 86, 7, 182, 3)
  box(m.coating, -1950, 769, 237, 69, 4, 167)
  box(m.trim, -1971, 772, 237, 6, 4, 155)
  box(m.black, -1950, 773, 237, 46, 5, 155, 2)
  box(m.resin, -1950, 766, -191, 101, 6, 172, 3)
  box(m.trim, -1950, 770, -191, 90, 4, 157)
  for (const z of [-39, -22, -5, 12]) vertical(m.steel, -2013, 778, z, 5, 4)
}

// The tyre radius is 335 mm. Match shell.js's 371 mm opening and
// flare at the sill, allowing 22 mm of lowering without tyre contact.
function liners({ part, m, add, box, vertical }) {
  for (const s of sides) {
    for (const front of [true, false]) {
      const ax = front ? -1412.5 : 1412.5
      const where = (s > 0 ? 'Left' : 'Right') + (front ? ' front' : ' rear')
      part(where + ' wheelhouse liner', 'chassis', [front ? -0.17 : 0.172, 0.112, s * 0.875])
      const byHeight = (y, side) => [ax + side * (371 + 19 * ((335 - y) / 170) ** 2), y]
      const rim = [[165, 193, 228, 255, 305].map(y => byHeight(y, -1)),
        Array.from({ length: 47 }, (_, j) => {
          const a = j * Math.PI / 46
          return [ax - 371 * Math.cos(a), 335 + 371 * Math.sin(a)]
        }), [305, 255, 228, 193, 165].map(y => byHeight(y, 1))].flat()
      const v = [], idx = []
      for (const [i, [x, y]] of rim.entries()) {
        const outer = 897 - Math.max(0, y - 535) * 0.039
        v.push(x, y, s * 641, x, y, s * outer)
        if (i) idx.push(i * 2 - 2, i * 2, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2 - 1)
      }
      const arch = new T.BufferGeometry()
      arch.setAttribute('position', new T.Float32BufferAttribute(v, 3))
      arch.setIndex(idx)
      arch.computeVertexNormals()
      add(m.rubber, arch)
      for (const sign of sides) {
        box(m.rubber, ax + 260 * sign, 345, 631 * s, 254, 355, 22)
        box(m.rubber, ax + 157 * sign, 551, 631 * s, 105, 212, 22)
      }
      box(m.rubber, ax, 479, 558 * s, 250, 160, 10)
      if (!front) {
        vertical(m.trim, ax, 552, 500 * s, 88, 44)
        vertical(m.trim, ax, 710, 607 * s, 72, 90)
        box(m.coating, ax, 612, 541 * s, 138, 117, 122, 14)
      }
    }
  }
}

// Toyota's TRD grade has heavier underbody bracing, a fixed rear seat
// with a V-brace, front struts and a multi-link rear suspension.
// https://www.toyota.com/content/dam/toyota/brochures/pdf/2022/camry_ebrochure.pdf
function chassis({ part, box, bar, pipe, vertical, m }) {
  part('Underfloor shields and sill rails', 'chassis', [0, -0.312, 0])
  for (const s of sides) {
    box(m.black, 11, 207, 419 * s, 2038, 27, 649, 7)
    box(m.trim, 0, 199, 793 * s, 2025, 47, 153, 9)
    box(m.black, 0, 176, 758 * s, 1956, 14, 8)
    for (let z = 184; z < 740; z += 97) box(m.black, 12, 193, s * z, 1834, 13, 19)
    for (const ax of [-782, 0, 782]) vertical(m.metal, ax, 188, 679 * s, 10, 13, 6)
  }
  box(m.trim, -1539, 149, 0, 875, 10, 1098, 4)
  for (const s of sides) {
    box(m.trim, -1496, 183, 576 * s, 965, 79, 68, 14)
    box(m.trim, 900, 212, s * 474, 256, 57, 282, 6)
  }

  part('TRD lower reinforcement braces', 'chassis', [0, -0.72, 0])
  for (const x of [-787, 156, 785]) {
    box(m.coating, x, 145, 0, 67, 14, 1170, 6)
    for (const s of sides) {
      box(m.coating, x, 166, s * 534, 93, 44, 98, 10)
      for (const z of [504, 554]) vertical(m.steel, x, 139, s * z, 10, 10, 6)
    }
  }
  part('Fixed rear seat V-brace', 'chassis', [0.5, 0.391, 0])
  for (const s of sides) {
    bar(m.coating, [1330, 409, 20 * s], [1542, 879, 539 * s], 23, 8)
    box(m.coating, 1542, 879, 539 * s, 45, 48, 119, 5)
  }
  box(m.coating, 1330, 403, 0, 75, 51, 149, 7)

  part('Front subframe and stabilizer', 'chassis', [-0.283, -0.54, 0])
  for (const x of [-1138, -1695]) box(m.black, x, 269, 0, 64, 57, 855, 14)
  for (const s of sides) box(m.black, -1408, 269, 397 * s, 648, 72, 77, 18)
  pipe(m.trim, [[-1404, 284, -618], [-1183, 300, -490], [-1174, 309, 0],
    [-1183, 300, 490], [-1404, 284, 618]], 13)
  part('Rear subframe', 'chassis', [0.39, -0.506, 0])
  for (const x of [1214, 1594]) box(m.black, x, 340, 0, 58, 84, 695, 16)
  for (const s of sides) box(m.black, 1406, 335, 324 * s, 456, 100, 83, 19)
  for (const s of sides) {
    const side = s > 0 ? 'Left' : 'Right'
    part(side + ' front control arm', 'chassis', [-0.14, -0.541, s * 0.804])
    partArm(-1412.5, s, -1510, -1180, 408)
  }
  function partArm(ax, s, front, back, z) {
    for (const x of [front, back]) {
      bar(m.coating, [x, 262, s * z], [ax, 220, s * 692], 31, 10, 20)
      vertical(m.rubber, x, 262, s * z, 41, 64)
      vertical(m.steel, x, 226, s * z, 15, 11, 6)
    }
    vertical(m.coating, ax, 226, s * 692, 28, 55)
    vertical(m.steel, ax, 192, s * 692, 12, 15, 6)
  }
}

// Rear.js owns the matching 12 mm flange at X=1653, both sets of
// axle-back silencers and their rubber mounts. These pipes stay on the car.
function exhaust({ part, bar, pipe, m }) {
  part('Cat-back midpipe and center resonator', 'chassis', [-0.185, -0.979, 0])
  bar(m.inox, [-1034, 184, 0], [1125, 184, 0], 30, 16)
  for (const x of [-1034, -560, -144, 1096]) bar(m.steel, [x, 184, 0], [x + 13, 184, 0], 40, 14)
  bar(m.inox, [-541, 184, 0], [-149, 184, 0], 42, 16)
  for (let i = 0; i < 10; i++) bar(m.cast, [-954 + 12 * i, 184, 0], [-947 + 12 * i, 184, 0], 36, 14)
  part('Rear exhaust Y-pipe', 'chassis', [0.255, -0.875, 0])
  for (const s of sides) {
    pipe(m.inox, [[1125, 184, 0], [1198, 184, s * 47], [1348, 186, s * 199],
      [1500, 214, s * 389], [1570, 229, s * 412], [1615, 229, s * 412]], 32, 14, 22)
    bar(m.inox, [1615, 229, s * 412], [1653, 229, s * 412], 32, 14)
  }
}

export function addPowertrain(k) {
  const kit = tools(k)
  const core = { ...kit, part(name, section, offset, step) {
    const g = kit.part(name, section, offset, step)
    if (section !== 'chassis' && !name.includes('exhaust and converter')) g.userData.engineCore = true
  } }
  engine(core)
  cover(core)
  induction(core)
  bay(kit)
  liners(kit)
  chassis(kit)
  exhaust(kit)
  cooling(kit)
}
