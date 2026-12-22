import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { rearWindow } from './shell.js'

// Local coordinates are in metres. u increases towards the driver's side.
// Above the bumper the centre of the skin belongs to the moving decklid.
const seam = .603
const glassEdge = rearWindow(0, 1)
const hinge = { id: 'trunk', point: [glassEdge[0], glassEdge[1] - .001, 0], axis: 'z', angle: 1.34 }
const sides = [-1, 1]
const mix = THREE.MathUtils.lerp
const clamp = x => Math.max(0, Math.min(1, x))
const samples = (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n))
const crown = z => 1.022 - .031 * (z / .8) ** 2

function mesh(g, mat, geo, pos) {
  const part = new THREE.Mesh(geo, mat)
  if (pos) part.position.set(...pos)
  g.add(part)
  return part
}

function block(g, mat, pos, size, r = 0) {
  const geo = r ? new RoundedBoxGeometry(...size, 1, r) : new THREE.BoxGeometry(...size)
  return mesh(g, mat, geo, pos)
}

// Indexed patches keep adjoining rows tangent while separate patches define creases.
function patch(g, mat, columns, rows, point) {
  const coords = [], faces = [], n = columns.length
  for (const v of rows) {
    for (const u of columns) {
      const i = coords.length / 3
      coords.push(...point(u, v))
      if (i >= n && i % n) faces.push(i - n - 1, i - n, i, i, i - 1, i - n - 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return mesh(g, mat, geo)
}

function line(g, mat, points, radius, closed = false) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed)
  mesh(g, mat, new THREE.TubeGeometry(path, Math.max(4, points.length), radius, 6, closed))
}

// Cross sections are [height, centre depth, depth lost at lid edge].
// Anchor points on the quarter panels match the side shell at x=1.94.
const rings = [
  [.165, 2.326, .052], [.270, 2.398, .064],
  [.310, 2.421, .068], [.365, 2.445, .071],
  [.477, 2.472, .073], [.493, 2.466, .073],
  [.506, 2.427, .057], [.521, 2.419, .058],
  [.550, 2.410, .059], [.640, 2.395, .055],
  [.700, 2.392, .049], [.720, 2.418, .047],
  [.743, 2.439, .045], [.777, 2.444, .043],
  [.815, 2.434, .044], [.848, 2.412, .043],
  [.864, 2.398, .043], [.905, 2.393, .045],
  [.934, 2.385, .047], [.945, 2.369, .047],
]
const widths = [[.165,.88],[.27,.903],[.55,.917],[.72,.912],[.815,.895],[.991,.8]]

// Rear elevation calibrated from the 2022 TRD rear photograph, using the
// plate and known exhaust centres for scale. Keep the lamp and lid cut lines
// in one drawing space so stock and smoked clusters always register.
// https://www.fontanamotorsdirect.com/pre-owned-cars/detail/2022-Toyota-Camry/1373393
const levels = [[.165,.165],[.319,.319],[.365,.375],[.477,.552],[.506,.58],
  [.54,.614],[.72,.806],[.815,.901],[.945,.991]]
const elevation = y => section(y, levels)[1]

function section(y, profile = rings) {
  for (let i = 1; i < profile.length; i++) {
    const b = profile[i], a = profile[i - 1]
    if (y <= b[0]) return a.map((v, j) => mix(v, b[j], clamp((y - a[0]) / (b[0] - a[0]))))
  }
  return profile.at(-1)
}

// |u| <= seam follows a crowned rear face. Beyond the seam the parameter
// sweeps around the corner, reaching the body splice at |u| = 1.
function skin(u, y, relief = 0) {
  const [, x, drop] = section(y)
  const h = elevation(y)
  const width = section(h, widths)[1]
  const z = Math.abs(u)
  const theta = Math.max(0, z - seam) / (1 - seam) * Math.PI / 2
  const s = Math.sin(theta), c = Math.cos(theta)
  const edge = Math.min(z, seam) + (width - seam) * s
  // Broaden the quarter through the lens then pull the metal in beneath
  // the lamp. The forward end of each return is fixed at the wheelhouse.
  const waist = Math.exp(-(((y - .568) / .091) ** 2))
  const shoulder = Math.exp(-(((y - .791) / .067) ** 2))
  const transition = Math.sin(2 * theta) ** 2
  const fold = (.024 * shoulder - .017 * waist) * transition
  // Roll the bumper under the lamps, then taper it into both reflectors.
  // Fade the sculpting before the body splice and before the trunk shut line.
  const lower = 1 - THREE.MathUtils.smoothstep(y, .47, .506)
  const corner = (.045 + .074 * lower) * s + .015 * s * c * (1 - shoulder)
  const cheek = Math.exp(-(((y - .405) / .053) ** 2)) * lower
  const reliefBand = Math.exp(-(((y - .368) / .021) ** 2)) * lower
  const wrap = THREE.MathUtils.smoothstep(z, .39, .69) * c
  const point = 1.94 + (x - 1.94 - drop * (Math.min(1, z / seam) ** 2) - corner) * c
  return [point + relief * c + fold + wrap * (.013 * cheek - .012 * reliefBand), h,
    Math.sign(u) * (edge + relief * s + fold * .43 + (.012 * cheek - .016 * lower) * transition)]
}

const lidCut = [[.506,.414],[.521,.460],[.55,.492],[.64,.554],
  [.70,.581],[.743,.597],[.777,.603],[.945,.603]]
const lidWidth = y => section(y, lidCut)[1]
const bevelWidth = y => .263 + .82 * clamp((y - .545) / .187) * .187
const inset = (z, y) => {
  // Stamped number plate pocket with chamfered shoulders.
  const width = bevelWidth(y)
  return -.051 * clamp((width - Math.abs(z)) / .055) *
    clamp((y - .542) / .021) * clamp((.732 - y) / .022)
}
const lidSkin = (z, y, relief = 0) => skin(z, y, relief + inset(z, y))

// The centre panel hollows slightly before the rolled upper edge. Two
// stamped shoulders converge towards the badge. Both spoilers sit on this
// same support surface, including with custom paint and the trunk open.
function deckHeight(z, t) {
  const base = mix(crown(z), .991, t ** 2)
  const shoulder = Math.exp(-(((Math.abs(z) - (.489 - .056 * t)) / .058) ** 2))
  const roll = Math.exp(-(((t - .909) / .13) ** 2))
  const edge = 1 - (z / seam) ** 4
  return base + edge * (.014 * roll * clamp((1 - t) / .08)
    + (.011 * shoulder - .007) * Math.sin(Math.PI * t))
}

function deck(group, m) {
  const lid = group('Trunk lid and hinges', 'body', [.50, .72, 0], hinge)
  const shoulders = group('Rear quarter returns', 'body', [.21, .12, 0])
  const zs = samples(28, -seam, seam)
  const deckPoint = (z, t) => {
    const [x] = skin(z, .945)
    if (t < 0) return rearWindow(z / seam, 1)
    return [mix(1.94, x, t), deckHeight(z, t), z]
  }
  const rows = [-1, 0, .34, .66, .83, .92, .975, 1]
  patch(lid, m.paint, zs, rows, deckPoint)
  patch(lid, m.interior, samples(12, -seam, seam), rows, (z, t) => {
    const [x, y] = deckPoint(z, t)
    return [x - (t === 1 ? .052 : 0), y - .028, z]
  })
  patch(lid, m.paint, zs, [0, -.028], (z, dy) => [glassEdge[0], deckPoint(z, -1)[1] + dy, z])
  // Keep the two quarter-panel width changes explicit in the triangulation.
  const knees = [.72, .815].map(h => section(h, levels.map(([y, height]) => [height, y]))[1])
  const heights = rings.slice(6).map(r => r[0]).concat(knees).sort((a, b) => a - b)
  const lidHeights = heights.concat([.541, .562, .710, .731]).sort((a, b) => a - b)
  // Explicitly follow the bevel of the number-plate pocket instead of
  // quantising its diagonal folds to the horizontal tessellation.
  patch(lid, m.paint, samples(32, -16, 16), lidHeights, (t, y) => {
    const a = Math.abs(t)
    const bevel = bevelWidth(y)
    const z = a <= 10 ? (bevel - .055) * a / 10 : a < 12 ? bevel - .055 * (12 - a) / 2 :
      mix(bevel, lidWidth(y), (a - 12) / 4)
    return lidSkin(Math.sign(t) * z, y)
  })
  patch(lid, m.interior, samples(12, -1, 1), heights, (t, y) => skin(t * lidWidth(y), y, -.065))
  patch(lid, m.interior, zs, [0, -.065], (z, r) => skin(z * lidWidth(.506) / seam, .506, r))
  line(lid, m.black, zs.map(z => skin(z * lidWidth(.506) / seam, .506, .001)), .003)
  for (const side of sides) {
    const Z = seam * side
    patch(lid, m.paint, [0, -.028], rows, (dy, t) => {
      const [x, y] = deckPoint(Z, t)
      return [x, y + dy, Z]
    })
    line(lid, m.black, rows.map(t => deckPoint(Z, t)), .0022)
    patch(lid, m.paint, [0, -.065], heights, (r, y) => skin(side * lidWidth(y), y, r))
    line(lid, m.black, heights.map(y => skin(side * lidWidth(y), y, .0015)), .003)
    const arc = samples(16)
    patch(shoulders, m.paint, arc, heights, (t, y) => skin(side * mix(lidWidth(y), 1, t), y))
    patch(shoulders, m.paint, arc, rows.slice(1), (t, f) => {
      const z = mix(seam, .8, t)
      const [x, , end] = skin(side * mix(seam, 1, t), .945)
      const edge = mix(crown(seam), .991, t) - .016 * t * (1 - t)
      return [mix(1.94, x, f), mix(edge, .991, f ** 2), mix(side * z, end, f)]
    })
    // Body-side seal, boxed gutter and hinge arms stay visible with the lid raised.
    patch(shoulders, m.rubber, [0, -.102], heights, (r, y) => skin(side * lidWidth(y), y, r))
    line(shoulders, m.rubber, heights.map(y => skin(side * (lidWidth(y) - .009), y, -.075)), .009)
    block(shoulders, m.rubber, [2.049, .954, .59 * side], [.49, .065, .048])
    block(shoulders, m.rubber, [1.816, 1.01, side * .477], [.065, .037, .047], .01)
    line(lid, m.chrome, [[1.806, 1.016, side * .477], [1.824, .966, side * .477], [1.869, .899, side * .477],
      [1.952, .962, side * .477], [2.051, .979, side * .477]], .014)
  }
  block(lid, m.interior, [2.306, .935, 0], [.058, .068, .942], .018)
  block(lid, m.chrome, [2.349, .584, 0], [.049, .037, .089], .008)
  block(lid, m.black, [2.363, .576, 0], [.031, .024, .038])
  const release = new THREE.MeshStandardMaterial({
    color: 0xd0e3be, emissive: 0x334223, roughness: .51,
  })
  block(lid, m.black, [2.323, .62, 0], [.039, .050, .063])
  block(lid, release, [2.280, .635, 0], [.017, .034, .009])
  block(lid, release, [2.280, .623, 0], [.018, .011, .050])
  block(lid, m.black, [2.303, .648, 0], [.043, .018, .034])
  for (const x of [1.873, 2.035, 2.247]) {
    for (const z of [-.388, 0, .388]) {
      const height = x < 1.94 ? mix(deckPoint(z, -1)[1], crown(z), (x - glassEdge[0]) / (1.94 - glassEdge[0])) :
        deckPoint(z, (x - 1.94) / (skin(z, .945)[0] - 1.94))[1]
      mesh(lid, m.black, new THREE.CylinderGeometry(.009, .01, .009, 10), [x, height - .033, z])
    }
  }
  block(lid, m.interior, [2.20, .957, 0], [.094, .039, .218], .013)
  block(lid, m.black, [2.20, .936, 0], [.047, .018, .155], .008)
  const bay = group('Carpeted luggage compartment', 'body', [.28, -.37, 0])
  block(bay, m.interior, [1.855, .418, 0], [.980, .034, 1.22])
  block(bay, m.interior, [1.555, .681, 0], [.097, .552, 1.20])
  block(bay, m.black, [1.606, .89, 0], [.026, .043, .142], .01)
  const lamp = new THREE.MeshStandardMaterial({color: 0xf3e7c2, emissive: 0xf5c591, emissiveIntensity: .8})
  block(bay, lamp, [1.619, .89, 0], [.007, .024, .106])
  block(bay, m.black, [2.315, .5, 0], [.094, .151, 1.092], .008)
  block(bay, m.interior, [2.352, .568, 0], [.067, .02, .812], .006)
  for (const side of sides) {
    block(bay, m.interior, [1.889, .693, side * .601], [.799, .54, .062], .018)
    block(bay, m.interior, [1.61, .659, side * .208], [.012, .361, .317])
    block(bay, m.black, [1.617, .657, side * .208], [.006, .346, .301])
    line(bay, m.black, [[1.57, .438, side*.389], [1.83, .438, side*.397],
      [2.056, .438, side*.49], [2.13, .438, side*.45], [2.281, .438, side*.442]], .004)
    block(bay, m.interior, [1.625, .515, side * .525], [.45, .195, .136], .05)
    block(bay, m.interior, [2.223, .661, side * .572], [.174, .47, .192], .044)
  }
  for (const z of samples(16, -.374, .374)) block(bay, m.black, [2.355, .58, z], [.046, .003, .008])
  block(bay, m.black, [2.187, .437, 0], [.059, .007, .131], .003)
  block(bay, m.interior, [2.183, .44, 0], [.019, .007, .085])
  return lid
}

// Four-piece aftermarket sets share the factory cut lines and moving lid.
// https://tt-abc.com/products/2018-2022-toyota-camry-led-tail-lights-lexus-style
// https://invokeconcepts.com/shop/headlights-lighting/tail-lights/2018-24-toyota-camry-clear-led-tail-lights/
function lights(group, m, smoked, clear = false) {
  const set = smoked ? 'showRear' : clear ? 'clearRear' : 'rearLamps'
  const name = smoked ? 'Smoked double L deck lamps' : clear ? 'Clear chrome deck lamps' : 'Decklid combination lamps'
  const inner = group(name, set, [.82, .62, 0], hinge)
  // Keep the unlit light guides neutral. The shared lighting control only
  // changes emissive intensity, leaving the chrome and tint in place.
  const guide = smoked || clear ? new THREE.MeshStandardMaterial({
    color: smoked ? 0x17121b : 0x666b73, roughness: .26, metalness: smoked ? .18 : .51,
    emissive: 0xff0003, emissiveIntensity: 0, side: THREE.DoubleSide,
  }) : m.tail
  if (guide !== m.tail) guide.userData.glow = smoked ? .92 : 1.05
  const reflector = clear ? m.chrome : !smoked && new THREE.MeshStandardMaterial({
    color: 0x700615, roughness: .19, metalness: .24, side: THREE.DoubleSide,
  })
  for (const side of sides) {
    const outer = group((side > 0 ? 'Left' : 'Right') +
      (smoked ? ' three-bar LED lamp' : clear ? ' clear chrome quarter lamp' : ' quarter lamp'),
      set, [.65, .12, side * .48])
    // Coordinates follow the stamped body contour and the opening lid cut.
    // The nested strips form independent lens, reflector and light-guide layers.
    function lamp(u, y, r) {
      const z = u + lidWidth(y)
      const dx = Math.max(0, (2.447 - .151 * Math.abs(y - .762)) - section(y)[1])
      const taper = 1 - clamp((z - seam) / .28)
      return skin(z * side, y, r + dx * taper)
    }
    function lens(g, mat, r, edge, base = false) {
      const point = ([u, lo, hi], f) => lamp(u, mix(lo, hi, f), r)
      patch(g, mat, edge, samples(base || mat === reflector || mat === m.gloss ? 5 : 3), point)
      if (!base) return
      const border = edge.map(([u, lo]) => [u, lo]).concat(
        [...edge].reverse().map(([u, , hi]) => [u, hi]),
        [[edge[0][0], edge[0][1]]])
      patch(g, m.black, border, [0, 1], ([u, y], f) => f
        ? lamp(u, y, r)
        : skin((u + lidWidth(y)) * side, y, -.004))
    }
    lens(inner, m.black, .003, [
      [-.304, .740, .745], [-.264, .710, .773], [-.218, .663, .783],
      [-.177, .646, .787], [-.109, .646, .791], [-.001, .644, .799],
    ], true)
    lens(outer, m.black, .003, [
      [.001, .644, .799], [.047, .644, .804], [.094, .644, .809],
      [.123, .642, .813], [.143, .644, .815], [.165, .657, .817],
      [.192, .671, .817], [.232, .696, .812], [.255, .717, .807],
      [.285, .736, .795], [.32, .757, .787], [.351, .774, .781],
    ], true)
    if (smoked) {
      // The moving lights turn up near the lid cut. Keep the inner ends
      // staggered and follow the sheet metal around the outer tip.
      lens(inner, m.gloss, .007, [
        [-.294, .739, .746], [-.25, .700, .768], [-.194, .657, .781],
        [-.16, .652, .784], [-.092, .651, .787], [-.008, .650, .793],
      ])
      lens(outer, m.gloss, .007, [
        [.008, .650, .793], [.05, .650, .798], [.097, .65, .804],
        [.132, .65, .807], [.146, .654, .809], [.166, .665, .811],
        [.191, .681, .810], [.225, .706, .805], [.253, .725, .799],
        [.278, .742, .789], [.31, .759, .781], [.342, .774, .78],
      ])
      // Paired edge stations give each bent LED guide a mitred corner
      // without overlapping quads or intersecting the moving panel.
      const ribbon = (part, edge) => patch(part, guide, edge, [0, .5, 1],
        ([u0, y0, u1, y1], f) => lamp(mix(u0, u1, f), mix(y0, y1, f), .015 + .001 * Math.sin(f * Math.PI)))
      ribbon(inner, [
        [-.207, .670, -.230, .693], [-.162, .669, -.168, .692],
        [-.102, .667, -.108, .691], [-.054, .666, -.060, .690],
        [-.023, .666, -.042, .690], [-.015, .669, -.038, .693],
        [-.013, .677, -.037, .697], [-.013, .722, -.037, .722],
        [-.017, .766, -.041, .766],
      ])
      ribbon(inner, [
        [-.251, .712, -.272, .732], [-.207, .711, -.213, .731],
        [-.145, .710, -.150, .73], [-.092, .709, -.095, .729],
        [-.063, .709, -.078, .729], [-.056, .713, -.075, .732],
        [-.054, .72, -.074, .736], [-.056, .751, -.076, .751],
        [-.059, .767, -.079, .767],
      ])
      // Three stout blades rise from a continuous light pipe. The lamp
      // surface already sweeps outward with height above the bumper.
      ribbon(outer, [
        [.011, .666, .011, .694], [.043, .666, .043, .694],
        [.082, .665, .082, .693], [.114, .665, .114, .693],
        [.133, .667, .133, .696], [.14, .673, .142, .696],
      ])
      for (const [u, top] of [[.022, .766], [.068, .772], [.114, .778]]) {
        ribbon(outer, [
          [u, .69, u + .028, .69], [u + .001, .719, u + .029, .719],
          [u + .001, .744, u + .029, .744], [u, top, u + .028, top + .003],
        ])
      }
      // A dark side marker sits behind the smoked lens, past the blades.
      lens(outer, m.black, .012, [
        [.168, .692, .743], [.208, .715, .761], [.249, .74, .772], [.305, .767, .775],
      ])
      for (const y of [.748, .767]) {
        lens(outer, m.gloss, .015, [
          [.176, y - .037, y - .032], [.202, y - .022, y - .017],
          [.231, y - .011, y - .006], [.26, y, y + .004],
        ])
      }
      continue
    }
    lens(inner, reflector, .007, [
      [-.295, .740, .745], [-.245, .698, .772], [-.184, .654, .781],
      [-.092, .652, .788], [-.009, .651, .793],
    ])
    lens(inner, guide, .011, [
      [-.285, .74, .744], [-.242, .700, .727], [-.187, .664, .693],
      [-.164, .660, .688], [-.081, .659, .687], [-.012, .658, .686],
    ])
    lens(inner, m.chrome, .015, [
      [-.211, .74, .744], [-.174, .72, .751], [-.111, .716, .754],
      [-.061, .715, .755], [-.012, .714, .757],
    ])
    lens(outer, reflector, .007, [
      [.009, .651, .794], [.049, .652, .799], [.089, .651, .803],
      [.128, .648, .807], [.143, .652, .809], [.165, .664, .810],
      [.194, .681, .810], [.225, .706, .805], [.253, .725, .799],
      [.278, .742, .789], [.31, .759, .781], [.342, .774, .78],
    ])
    lens(outer, guide, .011, [
      [.013, .658, .686], [.047, .658, .687], [.072, .658, .686],
      [.098, .658, .680], [.11, .658, .667],
    ])
    lens(outer, m.black, .009, [
      [.128, .660, .763], [.157, .665, .762], [.191, .684, .765],
      [.233, .711, .769], [.27, .740, .774], [.302, .757, .775],
    ])
    lens(outer, m.chrome, .015, [
      [.010, .714, .757], [.044, .710, .760], [.072, .704, .764],
      [.094, .702, .755], [.119, .678, .749], [.142, .667, .725], [.160, .676, .69],
    ])
    lens(outer, guide, .012, [
      [.155, .703, .722], [.174, .711, .738], [.197, .722, .744],
      [.225, .736, .755], [.245, .747, .76], [.293, .761, .765],
    ])
    if (clear) {
      // Polished return around each reverse-light pocket. The silver
      // optic is carried on a dark gasket under the clear outer lens.
      lens(inner, m.black, .010, [
        [-.235, .742, .746], [-.179, .714, .757], [-.103, .708, .76], [-.011, .706, .764],
      ])
      lens(outer, m.black, .010, [
        [.01, .706, .764], [.051, .704, .766], [.075, .699, .768],
        [.09, .694, .766], [.113, .671, .764], [.144, .658, .746], [.172, .676, .691],
      ])
      for (const y of [.708, .719, .753]) {
        lens(outer, reflector, .015, [
          [.169, y, y + .004], [.19, y + .008, y + .012],
          [.228, y + .017, y + .021], [.263, y * .5 + .392, y * .5 + .396],
        ])
      }
    }
    // Faceted prism ribs are narrow lens folds, not freestanding chrome rods.
    for (const u of samples(22, -.17, .096)) {
      if (Math.abs(u) < .016) continue
      const holder = u < 0 ? inner : outer
      const y = u < 0 ? .733 : .729
      patch(holder, m.chrome, [[0, .015], [.003, .02], [.006, .015]], [0, 1],
        ([du, r], t) => lamp(u + du + .004 * t, mix(y - .009, .752, t), r))
    }
  }
}

// Stroked letter outlines keep the badging sharp without fonts, canvases or textures.
const alphabet = {
  C: [[[1, .87], [.87, 1], [.15, 1], [0, .85], [0, .15], [.15, 0], [.87, 0], [1, .13]]],
  A: [[[0, 0], [.42, 1], [.58, 1], [1, 0]], [[.19, .38], [.81, .38]]],
  M: [[[0, 0], [0, 1], [.5, .41], [1, 1], [1, 0]]],
  R: [[[0, 0], [0, 1], [.84, 1], [1, .85], [1, .6], [.84, .45], [0, .45]], [[.53, .45], [1, 0]]],
  Y: [[[0, 1], [.5, .46], [1, 1]], [[.5, .46], [.5, 0]]],
  T: [[[0, 1], [1, 1]], [[.5, 1], [.5, 0]]],
  D: [[[0, 0], [0, 1], [.76, 1], [1, .77], [1, .23], [.76, 0], [0, 0]]],
}

function script(g, mat, text, place, width, height, step, weight) {
  for (const [index, letter] of [...text].entries()) {
    const offset = (index - (text.length - 1) / 2) * step
    for (const stroke of alphabet[letter]) {
      const path = stroke.map(([u, v]) => new THREE.Vector3(...place(
        offset + (u - .5) * width, (v - .5) * height)))
      for (let j = 1; j < path.length; j++) {
        const a = path[j - 1], b = path[j]
        const center = a.clone().lerp(b, .5)
        const part = block(g, mat, center.toArray(), [weight, weight, a.distanceTo(b) + weight * .79])
        part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize())
      }
    }
  }
}

function trim(lid, m) {
  // The TRD's deck garnish has spaced black letters and a black oval emblem.
  // The painted garnish rolls under the lettering into a slim shadow
  // line that connects the two inner points of the taillights.
  const band = samples(24, -.302, .302)
  patch(lid, m.paint, band, [[.737, 0], [.741, .009], [.745, .01], [.762, .007], [.776, 0]],
    (z, [y, depth]) => skin(z, y + .003 * (z / .302) ** 2, depth))
  patch(lid, m.gloss, band, [.735, .741],
    (z, y) => skin(z, y + .003 * (z / .302) ** 2, .009))
  script(lid, m.gloss, 'CAMRY', (u, v) => skin(-u, .758 + v, .013), .038, .016, .084, .005)
  script(lid, m.red, 'TRD', (u, v) => lidSkin(-.431 - u, .588 + v, .006), .031, .021, .037, .0055)
  const oval = (w, h, y, r) => {
    const pts = samples(22, 0, Math.PI * 2).slice(1).map(a =>
      skin(w * Math.cos(a), y + h * Math.sin(a), .007))
    line(lid, m.gloss, pts, r, true)
  }
  oval(.059, .037, .832, .0055)
  oval(.017, .032, .829, .004)
  oval(.046, .013, .847, .004)
  // US-sized plate, a satin-black frame, polished return and four fasteners.
  const plateY = elevation(.632)
  block(lid, m.black, [2.363, plateY, 0], [.032, .167, .323], .012)
  block(lid, m.chrome, [2.380, plateY, 0], [.006, .154, .306], .003)
  block(lid, m.interior, [2.384, plateY, 0], [.005, .147, .298], .002)
  // Slanted TRD display plate. Keep the deck lettering distinct from the plate.
  script(lid, m.chrome, 'TRD', (u, v) => [2.389, plateY + v, -.028 - u - .27 * v], .039, .035, .048, .007)
  for (const z of [.062, .082, .102]) {
    patch(lid, m.red, [0, .015], [-.021, .021], (u, v) => [2.389, plateY + v, z - u - .33 * v])
  }
  for (const s of sides) {
    for (const y of [.574, .690]) {
      mesh(lid, m.chrome, new THREE.CylinderGeometry(.005, .005, .006, 6),
        [2.389, plateY + y - .632, s * .090]).rotation.z = Math.PI / 2
    }
    block(lid, m.chrome, [2.39, elevation(.72), s * .102], [.022, .008, .032])
  }
  block(lid, m.black, [2.409, elevation(.723), 0], [.024, .022, .036], .005)
  mesh(lid, m.gloss, new THREE.SphereGeometry(.009, 12, 6), [2.421, elevation(.724), 0])
}

// Extrude a flat silhouette along a Cartesian axis. Useful for the diffuser's
// vertical strakes, wing uprights and powder-coated aluminium extensions.
function plate(g, mat, vertices, depth, start, normal = 'z') {
  const shape = new THREE.Shape(vertices.map(p => new THREE.Vector2(...p)))
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  if (normal === 'y') geo.rotateX(Math.PI / 2)
  return mesh(g, mat, geo, start)
}

function wing(group, m) {
  const spoiler = group('TRD pedestal rear spoiler', 'wing', [.38, 1.16, 0], hinge)
  // A sunken centre bridge transitions into two raised sections. The chord
  // sweeps forward a little towards each endplate.
  const stations = [
    [0, 1.021], [.179, 1.021], [.19, 1.023], [.207, 1.031], [.231, 1.05],
    [.248, 1.057], [.265, 1.059], [.397, 1.062], [.551, 1.057], [.632, 1.054],
  ]
  const chord = [
    [0, .004], [.047, .010], [.152, .012], [.639, .015], [.977, .022],
    [1, .020], [.981, .010], [.78, .003], [.262, -.004], [.05, -.003], [0, .004],
  ]
  for (const side of sides) {
    // The wing sweeps up and thickens towards the trailing corners. Loft
    // the tips from the same airfoil so the upper and lower faces meet.
    const tip = [[.65, 1.053], [.668, 1.052], [.688, 1.051], [.704, 1.051], [.712, 1.052]]
    const wingPoint = ([f, dy], [z, y]) => {
      const curl = THREE.MathUtils.smoothstep(z, .632, .713)
      const height = .042 * f ** 2 + .005 * (1 - f)
      return [2.226 + f * .209 - .062 * (z / .698) ** 2 + curl * (.082 * f - .031),
        y + dy + curl * (height + .925 * (dy - .014)), z * side]
    }
    patch(spoiler, m.gloss, chord, [...stations, ...tip], wingPoint)
    const end = tip.at(-1)
    patch(spoiler, m.gloss, chord, [0, .6, 1], ([f, dy], t) =>
      wingPoint([mix(f, .5, t), mix(dy, .009, t)], [end[0] + .004 * t, end[1]]))
    const z = side * .510
    const base = deckHeight(z, (2.233 - 1.94) / (skin(z, .945)[0] - 1.94))
    block(spoiler, m.gloss, [2.233, base + .002, z], [.121, .014, .042], .005)
    plate(spoiler, m.gloss, [
      [2.176, base + .004], [2.242, 1.057], [2.304, 1.059],
      [2.251, 1.023], [2.285, base + .004],
    ], .024, [0, 0, z - .012])
  }
  // A tapered saddle follows the deck's rising return under the low bridge.
  const saddle = [[-.191, 0], [-.177, 1], [.177, 1], [.191, 0], [-.191, 0]]
  patch(spoiler, m.gloss, saddle, [2.233, 2.287, 2.325], ([z, f], x) => {
    const base = deckHeight(z, (x - 1.94) / (skin(z, .945)[0] - 1.94))
    return [x, mix(base - .003, 1.025, f), z]
  })
  for (const x of [2.233, 2.325]) {
    patch(spoiler, m.gloss, [-1, 1], [0, 1], (side, f) => {
      const z = side * mix(.191, .177, f)
      const base = deckHeight(z, (x - 1.94) / (skin(z, .945)[0] - 1.94))
      return [x, mix(base - .003, 1.025, f), z]
    })
  }
  const lip = group('Painted duckbill spoiler', 'lip', [.38, 1.16, 0], hinge)
  const profile = [
    [-.133, .002], [-.120, .013], [-.059, .023], [.026, .048],
    [.049, .054], [.058, .051], [.054, .043], [.018, .006],
    [.003, -.001], [-.075, -.002], [-.133, .002],
  ]
  const contour = ([dx, dy], z) => {
    const x = skin(z, .945)[0]
    const end = THREE.MathUtils.smoothstep(Math.abs(z), .459, seam)
    const taper = 1 - .84 * end
    const offset = dx * (1 - .59 * end) - .032 * end
    const base = deckHeight(z, clamp(1 + offset / (x - 1.94)))
    return [x + offset, base + dy * taper, z]
  }
  patch(lip, m.paint, profile, samples(34, -.598, .598), contour)
  for (const side of sides) {
    patch(lip, m.paint, profile, [0, 1], (p, fade) =>
      contour(p.map((n, j) => mix(n, j ? .012 : -.034, .99 * fade)), side * (.598 + .004 * fade)))
  }
}

// Independent upper-glass lip. The contact patch follows the heated glass
// inside its rubber seal. The 66.7 mm chord arches to a 31.75 mm trailing edge.
// https://spoilerking.com/products/toyota-camry-2018-present-rear-window-roof-spoiler-284r
// https://hirevsports.com/products/camry-roof-spoiler-v2
function roofLip(group, m) {
  const visor = group('Gloss black rear window spoiler', 'roofLip', [.79, 1.49, 0])
  const span = samples(26, -.947, .947)
  const profile = [
    [0, .002], [.023, .006], [.065, .009], [.18, .0125], [.40, .018],
    [.71, .026], [.934, .03175], [.994, .03125], [1, .028], [.969, .025],
    [.788, .020], [.636, .012], [.558, .004], [.51, .0015],
    [.30, .0015], [.065, .0015], [0, .002],
  ]
  function point([f, h], u) {
    const end = clamp((Math.abs(u) - .868) / .079)
    const notch = 1 - clamp((Math.abs(u) - .14) / .21)
    const base = .013 + .013 * end ** 2
    const chord = .066675 * (1 - .30 * end ** 2 - .078 * notch)
    const a = new THREE.Vector3(...rearWindow(u, base))
    const tangent = new THREE.Vector3(...rearWindow(u, base + .001)).sub(a).multiplyScalar(1000)
    const p = rearWindow(u, base + f * chord / tangent.length())
    p[1] += h * (1 - .46 * end ** 2 - .16 * notch)
    return p
  }
  patch(visor, m.gloss, profile, span, point)
  for (const side of sides) {
    patch(visor, m.gloss, profile, [0, .85, 1], ([f, h], t) =>
      point([mix(f, .3, .995 * t), mix(h, .012, .995 * t)], side * (.947 + .011 * t)))
  }
}

function bumper(group, m) {
  const bumper = group('Rear bumper cover', 'body', [.70, -.09, 0])
  const lower = group('TRD rear diffuser', 'aero', [.71, -.44, 0])
  // Extra stations at the corner return trace a facet rising from the
  // reflector to the vertical garnish. Fade before the wheelhouse splice.
  const shoulder = [.603, .628, .655, .686, .715, .736, .76, .784, .802, .818,
    .835, .85, .874, .899, .925, .953, .975, 1]
  const us = [...shoulder.map(u => -u).reverse().slice(0, -1), ...samples(30, -seam, seam),
    ...shoulder.slice(1)]
  const lowerEdge = u => .309 + .02 * (1 - clamp((Math.abs(u) - .38) / .056))
    - .119 * clamp((Math.abs(u) - .665) / .335)
  const flankKnee = (.27 - lowerEdge(1)) / (.477 - lowerEdge(1))
  const cover = (u, y, relief = 0) => {
    const z = Math.abs(u)
    const rise = THREE.MathUtils.smoothstep(y, .30, .37) * (1 - THREE.MathUtils.smoothstep(y, .435, .477))
    const edge = .82 - .48 * (y - .36)
    const bevel = clamp(1 - Math.abs(z - edge) / .055) - .78 * clamp(1 - Math.abs(z - edge - .065) / .087)
    return skin(u, y, relief + .021 * rise * bevel)
  }
  patch(bumper, m.paint, us, [-1, 0, .14, flankKnee, .32, .37, .51, .59, .73, .88, .96, 1], (u, t) =>
    t < 0 ? cover(u, mix(lowerEdge(u) - .01, .165, clamp((Math.abs(u) - .8) / .2))) :
    cover(u, mix(lowerEdge(u), .477, t)))
  patch(bumper, m.paint, us, [.477, .486, .493, .498, .506], (u, y) => skin(u, y))
  patch(bumper, m.black, us, [.506, .483], (u, y) => skin(u, y, y === .506 ? -.005 : -.107))
  patch(bumper, m.black, samples(16, -1, 1), [0, .5, 1], (f, t) =>
    skin(f * mix(.383, .411, t), mix(.502, .505, t), .0025))
  // OEM gloss surround and the recessed, near-vertical bumper trim.
  for (const side of sides) {
    const vent = [[.496, .774, .008], [.504, .772, .019], [.516, .768, .024],
      [.54, .758, .023], [.569, .746, .022], [.614, .729, .021], [.65, .713, .022]]
    patch(bumper, m.black, [[0, .007], [.15, .013], [.26, .009], [.84, .009],
      [.92, .013], [1, .005]], vent, ([f, r], [y, u, w]) => skin((u + f * w) * side, y, r))
    for (const [y, u, w] of vent.slice(2, -1)) {
      line(bumper, m.black, [skin(u * side, y, .013), skin((u + w) * side, y, .013)], .0028)
    }
    // Slim trapezoids sit in a black return with a raised ruby lens.
    const reflector = [[.565, .35, .352], [.584, .341, .356], [.6, .339, .357],
      [.631, .339, .358], [.661, .338, .359], [.695, .337, .357], [.709, .337, .351], [.721, .341, .342]]
    for (const bezel of [true, false]) {
      patch(bumper, bezel ? m.black : m.red, reflector, [0, .2, .78, 1], ([u, lo, hi], f) => {
        const center = .646
        const s = bezel ? center + (u - center) * 1.06 : u
        return cover(side * s, mix(lo, hi, f) + (bezel ? .003 * (2 * f - 1) : 0),
          bezel ? .003 : .005 + .004 * Math.sin(Math.PI * f))
      })
    }
    // The molded lower garnish sweeps back around the wheel arch. Its
    // bright red lip is part of the stock TRD package.
    const rake = [
      [.406, .332, .275], [.446, .324, .232], [.478, .32, .189], [.488, .317, .186],
      [.489, .318, .239], [.497, .318, .27], [.522, .318, .291], [.552, .318, .296],
      [.589, .318, .297], [.635, .318, .29], [.663, .318, .277], [.683, .318, .253],
      [.69, .316, .217], [.705, .305, .205], [.732, .298, .193], [.756, .274, .192],
      [.805, .223, .185], [.826, .219, .181], [.895, .219, .169], [.957, .251, .158], [1, .252, .158],
    ]
    const lip = ([u, high, low], f) => {
      const y = mix(low, high, f)
      const taper = clamp((.89 - u) / .112)
      const [x, , z] = skin(side * u, y, .015 * taper + .004 * clamp((1 - u) / .04))
      return [mix(x, 2.441 - .066 * u, clamp((.762 - u) / .077) * (1 - f * .4)), y, z]
    }
    patch(lower, m.gloss, rake, [0, .24, .68, .91, 1], lip)
    patch(lower, m.gloss, rake, [0, 1], (p, f) => {
      const [x, y, z] = lip(p, 1)
      return [x - .046 * f, y + .003 * f, z - side * .013 * f]
    })
    patch(lower, m.black, rake, [0, 1], (p, depth) => {
      const [x, y, z] = lip(p, 0)
      return [Math.max(1.94, x - (.068 + .051 * THREE.MathUtils.smoothstep(p[0], .73, .93)) * depth), y + .016 * depth, z - side * .003 * depth]
    })
    line(lower, m.red, rake.slice(12).map(p => lip(p, .032)), .004)
    // Optional bolt-on rear spats, separate hardware from the factory trim.
    const spat = group((side > 0 ? 'Left' : 'Right') + ' diffuser spat',
      'spats', [.53, -.58, side * .59])
    const plan = [[1.947, .80], [1.947, .913], [2.138, .926], [2.253, .909],
      [2.328, .867], [2.378, .812], [2.404, .755], [2.413, .706], [2.305, .704]]
    const deckY = x => .156 + (x - 1.947) * .077
    const extension = plate(spat, m.gloss, plan.map(([x, z]) => [x, z * side]),
      .008, [0, 0, 0], 'y')
    const vertices = extension.geometry.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      vertices.setY(i, vertices.getY(i) + deckY(vertices.getX(i)))
    }
    extension.geometry.computeVertexNormals()
    const blade = plan.slice(1, -1)
    const edge = ([x, z], dy, dz = 0) => [x, deckY(x) + dy, side * Math.max(.698, z + dz)]
    // The upturned endplate follows the chamfer of the alloy extension.
    // Return the red edge protection under the blade around both corners.
    // Sweep the inboard return behind the lower valance. The join leaves
    // the bevel exposed without showing daylight through the fasteners.
    const fin = [.078, .066, .061, .055, .047, .038, .027]
    patch(spat, m.gloss, blade.map((p, i) => [...p, fin[i]]), [0, 1], ([x, z, rise], t) =>
      [x - .057 * t, deckY(x) + rise * (.8 + .28 * t), side * Math.max(.697, z - .019 - .061 * t)])
    patch(spat, m.gloss, blade.map((p, i) => [...p, fin[i]]), [0, 1, 2, 3],
      (p, i) => edge(p, i === 1 || i === 2 ? p[2] : 0, [-.002, -.018, -.024, -.009][i]))
    patch(spat, m.red, blade, [-.009, -.001], (p, y) => edge(p, y, .001))
    for (const [x, z] of [[2.024, .851], [2.198, .821], [2.32, .75]]) {
      mesh(spat, m.gloss, new THREE.CylinderGeometry(.009, .009, .004, 6),
        [x, .149 + (x - 1.947) * .075, z * side])
      mesh(spat, m.gloss, new THREE.CylinderGeometry(.012, .012, .032, 8),
        [x, .165 + (x - 1.947) * .075, z * side])
    }
  }
  // A gloss frame and inset satin throat sit between the two tailpipes.
  // The aftermarket plate covers the stock channels, leaving a black rim.
  const outline = [[-.487, .18], [-.457, .252], [-.416, .318], [-.39, .337],
    [-.349, .341], [0, .344], [.349, .341], [.39, .337],
    [.416, .318], [.457, .252], [.487, .18]]
  const ridge = ([z, y], x) => [x - .088 * z ** 2, y, z]
  patch(lower, m.gloss, outline, [2.375, 2.456], ridge)
  patch(lower, m.black, outline, [0, .72, .89, 1], ([z, y], f) =>
    [2.366 + .078 * f - .088 * z ** 2, mix(.18 + .008 * (z / .487) ** 2, y, f), z])
  line(lower, m.gloss, outline.map(p => ridge(p, 2.456)), .009)
  const accent = group('Ribbed diffuser insert', 'quad', [.86, -.51, 0])
  accent.userData.exhaustStep = 'insert'
  const silver = new THREE.MeshStandardMaterial({
    color: 0xd8dbe0, roughness: .38, metalness: .46, side: THREE.DoubleSide,
  })
  silver.userData.diffuserInsert = true
  const insert = (u, f, relief = 0) => {
    const z = u * mix(.43, .388, f)
    const y = mix(.211, .317 - .012 * u ** 8, f)
    return [2.449 - .088 * z ** 2 + f * .004 + relief, y, z]
  }
  const rim = samples(16, -1, 1)
  patch(accent, silver, rim, [0, .07, .91, 1], (u, f) => insert(u, f, f === 0 || f === 1 ? -.004 : 0))
  for (const side of sides) {
    patch(accent, silver, [-.004, -.017], rim, (r, u) => insert(u, side > 0 ? 1 : 0, r))
    patch(accent, silver, [-.004, -.017], [0, 1], (r, f) => insert(side, f, r))
  }
  const ribs = [-.72, -.24, .24, .72]
  for (const u of ribs) {
    patch(accent, silver, [[-.024, -.002], [-.011, .014], [.011, .014], [.024, -.002]],
      [0, .13, .83, 1], ([du, r], f) => insert(u + du, f, r * (f === 0 || f === 1 ? 0 : 1) - .002))
  }
  for (const z of samples(4, -.3, .3)) {
    plate(lower, m.gloss, [[2.105, .163], [2.411, .164], [2.443, .194],
      [2.422, .292], [2.17, .178]], .012, [0, 0, z - .006])
  }
}

// Rear axle-back assembly. The two rubber isolators per side remain on the
// vehicle as the hangers leave with the cans. See Borla A-36105, pages 3-4.
// https://www.borla.com/media/installation_instructions/A-36105.pdf
function mufflers(group, m, x, y, z) {
  function shaft(g, mat, point, length, r, count = 12) {
    return mesh(g, mat, new THREE.CylinderGeometry(r, r, length, count), point).rotateZ(Math.PI / 2)
  }
  for (const side of sides) {
    const label = side > 0 ? 'Left' : 'Right'
    const taps = [[1.89, .397], [2.107, .688]]
    const cradle = group(label + ' silencer supports', 'chassis', [.19, -.31, side * .35])
    for (const [ax, az] of taps) {
      block(cradle, m.rubber, [ax, .32, side * az], [.023, .090, .056], .01)
      block(cradle, m.metal, [ax, .375, side * az], [.078, .055, .036])
      for (const dy of [.299, .345]) {
        shaft(cradle, m.rubber, [ax, dy, side * az], .025, .012, 12)
      }
      shaft(cradle, m.metal, [ax, .345, side * az], .064, .008)
    }
    shaft(cradle, m.metal, [x - .006, y, side * z], .012, .051)
    block(cradle, m.metal, [x - .006, y, side * z], [.012, .043, .147])
    for (const section of ['pipes', 'quad']) {
      const quad = section === 'quad'
      const name = label + (quad ? ' performance' : ' TRD')
      const can = group(name + ' muffler', section, [.54, -.58, side * .467])
      can.userData.exhaustStep = 'muffler'
      const hardware = group(name + ' flange bolts', section, [.37, -.69, side * .74])
      hardware.userData.exhaustStep = 'hardware'
      const finish = quad ? m.chrome : m.metal
      shaft(can, m.black, [x + .0015, y, side * z], .003, .047)
      shaft(can, finish, [x + .009, y, side * z], .012, .051)
      block(can, finish, [x + .009, y, side * z], [.012, .043, .147])
      for (const dz of [-.056, .056]) {
        const out = side * z + dz
        shaft(hardware, m.metal, [x, y, out], .068, .005, 8)
        shaft(hardware, m.metal, [x + .021, y, out], .013, .011, 6)
        shaft(hardware, m.metal, [x - .019, y, out], .015, .011, 6)
        shaft(hardware, m.metal, [x - .014, y, out], .003, .014, 10)
      }
      const center = quad ? 2.052 : 2.038
      const length = quad ? .319 : .365
      const width = quad ? .095 : .127
      const height = quad ? .077 : .085
      const lift = .242
      const cz = side * .538
      const start = center - length / 2
      const end = center + length / 2
      line(can, finish, [[x + .015, y, side * z], [x + .064, y, side * z],
        [start - .039, lift, cz], [start, lift, cz]], .032)
      shaft(can, m.black, [center, lift, cz], length, height, 20).scale.z = width / height
      for (const station of [start + .009, end - .009]) {
        shaft(can, m.black, [station, lift, cz], .012, height + .003, 20).scale.z = width / height
      }
      for (const [ax, az] of taps) {
        line(can, finish, [[ax + .064, lift, cz], [ax + .057, .286, side * az],
          [ax + .023, .299, side * az], [ax - .032, .299, side * az]], .007)
        shaft(can, finish, [ax - .036, .299, side * az], .009, .01)
      }
      line(can, finish, [[end - .01, lift, cz], [end + .016, lift, cz],
        [2.275, .236, side * .589], [2.304, .236, side * .589]], .032)
      shaft(can, finish, [2.291, .236, side * .589], .012, .034)
    }
  }
}

function exhaust(group, m) {
  for (const side of sides) {
    const label = side > 0 ? 'Left' : 'Right'
    const tip = group(label + ' TRD exhaust tip', 'pipes', [.85, -.29, side * .38])
    const twins = group(label + ' twin polished tips', 'quad', [.85, -.29, side * .38])
    tip.userData.exhaustStep = twins.userData.exhaustStep = 'tip'
    const z = .589 * side
    // A dark, removable heat shield surrounds the outlets. Keep the two
    // 89 mm openings separate and leave the rolled lip of each tip exposed.
    const shroud = (g, outlets, radius, x) => {
      const outline = [[.492, .158], [.492, .247], [.499, .267], [.512, .28],
        [.534, .288], [.561, .292], [.589, .294], [.614, .29], [.647, .284],
        [.672, .269], [.686, .249], [.689, .211], [.688, .18], [.666, .162], [.646, .158]]
      const panel = new THREE.Shape(outline.map(([u, y]) => new THREE.Vector2(-side * u, y)))
      for (const [u, y] of outlets) {
        const hole = new THREE.Path()
        hole.absarc(-side * u, y, radius, 0, Math.PI * 2, true)
        panel.holes.push(hole)
      }
      const backing = new THREE.ShapeGeometry(panel, 16).rotateY(Math.PI / 2)
      mesh(g, m.black, backing, [x, 0, 0])
      patch(g, m.black, [...outline, outline[0]], [0, .052], ([u, y], depth) => [x - depth, y, side * u])
    }
    shroud(tip, [[.589, .236]], .052, 2.363)
    shroud(twins, [[.542, .226], [.636, .226]], .0458, 2.369)
    const barrel = ([x, radius], a) => [x, .236 + Math.sin(a) * radius, z + Math.cos(a) * radius]
    const circle = samples(24, 0, 2 * Math.PI)
    patch(tip, m.chrome, [[2.304, .032], [2.328, .050], [2.445, .051],
      [2.452, .05], [2.453, .047], [2.447, .046]], circle, barrel)
    patch(tip, m.black, [[2.447, .046], [2.352, .045], [2.314, .027]], circle, barrel)
    mesh(tip, m.black, new THREE.CircleGeometry(.028, 24), [2.314, .236, z]).rotation.y = Math.PI / 2
    // Split each stock outlet at the back of the silencer. A short Y-section
    // feeds two 89 mm bevel-cut tips with a 5 mm gap between rolled edges.
    for (const shift of sides) {
      const center = z + .047 * shift
      const bevel = ([x, r], a) => [
        x + .007 * Math.sin(a) * clamp((x - 2.4) / .04),
        mix(.236, .226, clamp((x - 2.304) / .06)) + r * Math.sin(a),
        mix(z, center, clamp((x - 2.304) / .06)) + r * Math.cos(a),
      ]
      patch(twins, m.chrome, [[2.304, .032], [2.368, .0445], [2.447, .0445],
        [2.456, .043], [2.456, .040], [2.451, .039]], circle, bevel)
      patch(twins, m.black, [[2.451, .039], [2.382, .038], [2.37, .032]], circle, bevel)
      mesh(twins, m.black, new THREE.CircleGeometry(.033, 24), [2.37, .226, center]).rotation.y = Math.PI / 2
    }
  }
}

// Reference photos and package details in Toyota's 2022 Camry brochure.
// https://www.toyota.com/content/dam/toyota/brochures/pdf/2022/camry_ebrochure.pdf
// https://www.toyotacamryparts.com/products/toyota-camry-2020-2024-trd-edition-rear-diffuser-outer-spats-v1
// https://topspeedpro1.com/products/top-speed-pro1-toyota-camry-2-5l-3-5l-fwd-18-23-axle-back-exhaust
// https://www.toyota.com/content/dam/toyota/brochures/pdf/accessories/MY22_Camry_Accessory_Ebrochure.pdf
// https://tt-abc.com/products/new-accessories-for-2018-2021-toyota-camry-8th-gen-led-tail-light-assembly-se-xse-le-lexus-style
export function addRear({group, m}) {
  const lid = deck(group, m)
  trim(lid, m)
  lights(group, m, false)
  lights(group, m, true)
  lights(group, m, false, true)
  wing(group, m)
  roofLip(group, m)
  bumper(group, m)
  mufflers(group, m, 1.665, .229, .412)
  exhaust(group, m)
}
