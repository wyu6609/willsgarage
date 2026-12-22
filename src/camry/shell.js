import * as T from 'three'
import { addHoodTip } from './nose.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// XV70 TRD. All four closures use the same profile as the fixed panels.
// https://www.toyota.com/content/dam/toyota/brochures/pdf/2022/camry_ebrochure.pdf
const lerp = T.MathUtils.lerp
const ramp = T.MathUtils.smoothstep
const samples = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n))
const mix = (a, b, t) => a.map((p, i) => lerp(p, b[i], t))
function at(x, rows) {
  for (let i = 1; i < rows.length; i++) {
    const [x1, a] = rows[i - 1], [x2, b] = rows[i]
    if (x <= x2) return lerp(a, b, Math.max(0, (x - x1) / (x2 - x1)))
  }
  return rows.at(-1)[1]
}

function mesh(g, mat, geometry) {
  const object = new T.Mesh(geometry, mat)
  g.add(object)
  return object
}

function surface(g, mat, rows) {
  // Reuse adjacent vertices where a panel tapers to a point. In particular,
  // the convex mirror and the quarter-light seal both end in a fan.
  const vertices = [], index = []
  const previous = []
  for (const row of rows) {
    let aboveLeft, left
    for (let i = 0; i < row.length; i++) {
      const [x, y, z] = row[i]
      const above = previous[i]
      let id = vertices.length / 3
      if (i && x === vertices[3 * left] && y === vertices[3 * left + 1] && z === vertices[3 * left + 2]) {
        id = left
      } else vertices.push(x, y, z)
      if (i && above !== undefined) {
        if (aboveLeft !== above) index.push(aboveLeft, above, left)
        if (left !== id) index.push(left, above, id)
      }
      previous[i] = left = id
      aboveLeft = above
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return mesh(g, mat, geo)
}

// Keep every crease sample on its design station. Sampling by arc length
// rounds over door corners and can make the pinstripe sink into the panel.
function line(g, mat, pts, radius = .003, sides = radius < .006 ? 4 : 6) {
  const path = []
  for (const p of pts) {
    const v = new T.Vector3(...p)
    if (!path.length || v.distanceToSquared(path.at(-1)) > 1e-10) path.push(v)
  }
  const closed = path[0].distanceToSquared(path.at(-1)) < 1e-9
  const normal = new T.Vector3()
  const binormal = new T.Vector3()
  const rings = path.map((p, i) => {
    const next = path[i + 1] ?? (closed ? path[1] : p)
    const prev = path[i - 1] ?? (closed ? path.at(-2) : p)
    const tangent = next.clone().sub(prev).normalize()
    if (!i) normal.set(Math.abs(tangent.y) > .9 ? 1 : 0, 1, 0)
    binormal.crossVectors(tangent, normal).normalize()
    normal.crossVectors(binormal, tangent).normalize()
    return samples(sides, u => p.clone()
      .addScaledVector(normal, radius * Math.cos(u * 2 * Math.PI))
      .addScaledVector(binormal, radius * Math.sin(u * 2 * Math.PI)).toArray())
  })
  if (closed) rings[rings.length - 1] = rings[0]
  surface(g, mat, rings)
}

function box(g, mat, pos, size, radius = .004, pitch = 0) {
  const geo = radius ? new RoundedBoxGeometry(...size, 1, radius) : new T.BoxGeometry(...size)
  mesh(g, mat, geo.rotateZ(pitch).translate(...pos))
}

const axle = 1.4125, r = .371
const half = y => y < .335 ? r + .019 * ((.335 - y) / .17) ** 2 :
  Math.sqrt(Math.max(0, r ** 2 - (y - .335) ** 2))
const belt = x => at(x, [[-1.94, .815], [-1.46, .876], [-.87, .92], [-.55, .905],
  [.17, .918], [1.05, .95], [1.245, .955], [1.575, .982], [1.803, .994], [1.94, .991]])
const upper = x => at(x, [[-1.94, .895], [-1.51, .856], [-.87, .81], [0, .805], [1.1, .82], [1.6, .816], [1.94, .8]])
const joinWidth = (x, y) => at(y, [[.165, .88], [.27, .903], [.55, .917], [.72, .912], [.815, .895], [x > 0 ? .991 : .945, .8]])
// The shoulder rises out of the front wheel flare and carries both
// handles. Use the same datum for the press tool, seams and hardware.
const shoulderAt = x => Math.min(.831 + .035 * x + .016 * ramp(x, 1.08, 1.73), belt(x) - .055)
const lowerAt = x => .515 + .127 * x + .014 * x * x
const gripX = front => front ? .055 : 1.041
function width(x, y) {
  const end = ramp(Math.abs(x), 1.62, 1.94)
  const flank = joinWidth(x, y) + (upper(x) - joinWidth(x, belt(x))) * ramp(y, .742, belt(x))
  const arch = Math.exp(-(((Math.abs(x) - axle) / .495) ** 4))
  const shoulder = shoulderAt(x)
  const crown = at(y, [[.165, .854], [.21, .865], [.26, .869], [.37, .878],
    [.5, .887], [.65, .896], [.75, .899], [.825, .878], [.96, .839]])
  // Below the beltline the sheet twists from a shallow negative swage
  // into the rising return ahead of the rear arch. Keep the sill flush.
  const scallop = y - lowerAt(x)
  const fold = -.023 * ramp(scallop, -.324, -.102) + .018 * ramp(scallop, -.102, .01)
    + .013 * ramp(scallop, -.024, .024) - .008 * ramp(scallop, .013, .149)
  const pressing = ramp(x, -1.04, -.64) * (1 - ramp(x, .76, 1.15)) * ramp(y, .284, .382)
  const fall = y - shoulder
  const crease = at(fall, [[-.105, 0], [-.056, -.006], [-.034, -.012], [-.024, -.011],
    [-.008, .009], [.003, .014], [.019, .012], [.046, 0]])
  const cupX = (x - gripX(x < .55)) / .081
  const pocket = .021 * (1 - ramp(cupX ** 2 + (fall / .05) ** 2, .035, 1))
  const z = crown + arch * at(y, [[.165, .049], [.36, .041], [.55, .035], [.73, .021], [.86, 0]]) +
    fold * pressing + crease * ramp(x, -1.64, -1.246) - pocket
  const top = lerp(z, upper(x), ramp(y, Math.min(shoulder - .022, belt(x) - .057), belt(x)) ** 1.18)
  return lerp(top, flank, end)
}
const heights = [.165, .193, .228, .244, .255, .27, .305, .335,
  ...samples(23, u => .335 + r * Math.sin(u * Math.PI / 2)).slice(1)]
const frontGap = y => at(y, [[.165, -.88], [.245, -.895], [.34, -.936], [.477, -.955],
  [.64, -.958], [.783, -.948], [.92, -.87]])
const centerGap = y => at(y, [[.165, .23], [.34, .222], [.55, .198], [.72, .209], [.91, .228]])
const backGap = y => at(y, [[.165, .89], [.245, .902], [.26, .945], [.29, .963], [.42, .994], [.5, 1.023],
  [.59, 1.076], [.66, 1.142], [.7, 1.195], [.745, 1.247], [.795, 1.282], [.852, 1.286], [.91, 1.274], [.955, 1.245]])
const edge = (x, y, s) => [x, y, width(x, y) * s]
const bounds = x => [x, belt(x), upper(x)]
const shoulderRows = [.706, .72, .741, .759, .779, .796, .81, .827, .844, .859, .882, .893, .906, .92, .94, .953, .967, .975]

// Return the stamped perimeter so the open door retains a hem and the
// aperture stays closed along its cut line at every door angle.
function skin(g, m, s, first, last, levels, n, hem = false) {
  const rows = levels.map(level => samples(n, u => {
    let y = level
    // Intersect sloped shoulder and door cut curves on the shared skin.
    if (level > .706) for (let i = 0; i < 4; i++) {
      const x = lerp(first(y), last(y), u)
      const crease = shoulderAt(x)
      y = level < .844 ? lerp(.706, crease, (level - .706) / .138)
        : lerp(crease, belt(x), (level - .844) / .131)
    }
    // Align a vertex row with the sweeping lower break across both
    // doors. The edge blend ends before the door crosses the wheel lip.
    if (hem && level > .335 && level < .706) {
      for (let i = 0; i < 3; i++) {
        const x = lerp(first(y), last(y), u)
        const bend = lowerAt(x)
        const adjusted = level < .506 ? lerp(.335, bend, (level - .335) / .171)
          : lerp(bend, .706, (level - .506) / .2)
        y = lerp(level, adjusted, ramp(x, -.95, -.72) * (1 - ramp(x, .82, 1.046)))
      }
    }
    const x = lerp(first(y), last(y), u)
    return edge(x, y, s)
  }))
  const skinMesh = surface(g, m.paint, rows)
  const normal = skinMesh.geometry.attributes.normal
  // Derivatives of the common panel skin keep reflections continuous
  // across the fender cuts and both independently hinged doors.
  const d = .007
  rows.flat().forEach(([x, y], i) => {
    const dx = (width(x + d, y) - width(x - d, y)) / (2 * d)
    const dy = (width(x, y + d) - width(x, y - d)) / (2 * d)
    const length = Math.hypot(dx, dy, 1)
    normal.setXYZ(i, -s * dx / length, -s * dy / length, 1 / length)
  })
  if (hem) {
    const boundary = [...rows[0], ...rows.slice(1).map(row => row.at(-1)), ...rows.at(-1).slice(0, -1).reverse(),
      ...rows.slice(0, -1).reverse().map(row => row[0])]
    const inset = boundary.map(([x, y, z]) => [x, y, z - s * .05])
    // Stop the painted return at the beltline. A black inner window
    // sweep covers the door cap, including the fixed quarter glass.
    const start = n + rows.length - 1, end = start + n
    surface(g, m.paint, [boundary.slice(0, start + 1), inset.slice(0, start + 1)])
    surface(g, m.paint, [boundary.slice(end), inset.slice(end)])
    const sill = boundary.slice(start, end + 1)
    surface(g, m.black, [
      sill,
      sill.map(([x, y, z]) => [x, y + .005, z - s * .015]),
      sill.map(([x, y, z]) => [x, y + .002, z - s * .048]),
      inset.slice(start, end + 1),
    ])
    line(g, m.rubber, boundary, .0021)
    line(g, m.rubber, inset, .005)
    const inner = rows.filter((_, j) => j % 3 === 0 || j === rows.length - 1)
      .map(row => row.filter((_, i) => i % 3 === 0 || i === n).map(([x, y, z]) => [x, y, z - s * .051]))
    surface(g, m.interior, inner)
  }
}

function archLip(g, m, s, center) {
  const stations = [...heights.slice(0, -1).map(y => [-1, y]), ...heights.slice().reverse().map(y => [1, y])]
  const rim = (dr, dz) => stations.map(([dir, y]) => {
    const v = Math.max(0, (y - .335) / r)
    const x = center + dir * half(y) * (1 + dr / r)
    return [x, y + dr * v, s * (width(x, y + dr * v) + dz)]
  })
  surface(g, m.paint, [rim(.038, .001), rim(.032, .003), rim(.01, .006), rim(.001, .005), rim(0, -.002), rim(0, -.031)])
  line(g, m.black, rim(0, -.024), .004)
}

function sides(g, m, s) {
  for (const x of [-axle, axle]) archLip(g, m, s, x)
  const beyond = (sign, side) => y => sign * axle + side * half(y)
  skin(g, m, s, () => -1.94, beyond(-1, -1), heights, 8)
  skin(g, m, s, beyond(-1, 1), frontGap, heights, 8)
  skin(g, m, s, backGap, beyond(1, -1), heights, 9)
  skin(g, m, s, beyond(1, 1), () => 1.94, heights, 9)
  skin(g, m, s, () => -1.94, frontGap, shoulderRows, 24)
  skin(g, m, s, backGap, () => 1.94, shoulderRows, 23)
  skin(g, m, s, frontGap, backGap, heights.filter(y => y <= .244), 30)
}

// Upper sections. Parametric windshield and backlight share their edges
// with the cowl, black roof, deck lid and both pillars.
const cowl = u => [-1.05 + .18 * u * u, .96 - .04 * u * u, .76 * u]
const frontRoof = u => [-.345 + .064 * u * u, 1.394 - .049 * u * u, .615 * u]
const rearRoof = u => [.819 + .047 * u * u, 1.345 - .049 * u * u, .615 * u]
// Calibrated against the wheel centers in the 2022 side elevation.
const glassBase = 1.803
const back = u => [glassBase, 1.062 - .038 * u * u, .603 * u]
const arch = t => 4 * t * (1 - t)
function crown(u, t) {
  const p = mix(frontRoof(u), rearRoof(u), t)
  p[1] += (.057 + .012 * (.5 - t)) * arch(t)
  p[2] += .011 * u * arch(t)
  return p
}

function windshield(u, t) {
  const p = mix(cowl(u), frontRoof(u), t)
  p[1] += .017 * arch(t)
  p[2] += .014 * arch(t) * u
  return p
}

export function rearWindow(u, t) {
  const p = mix(rearRoof(u), back(u), t)
  p[1] += .022 * arch(t)
  p[2] += .036 * u * arch(t)
  return p
}

function upperBody(k) {
  const { group, m } = k
  const roof = group('Midnight Black roof', 'body', [0, 1.32, 0])
  const front = group('Laminated windshield', 'glass', [-.73, 1.04, 0])
  const rear = group('Heated rear glass', 'glass', [.69, 1.11, 0])
  for (const [g, mat, fn] of [[roof, m.gloss, crown], [front, m.glass, windshield], [rear, m.glass, rearWindow]]) {
    surface(g, mat, samples(12, t => samples(24, u => fn(2 * u - 1, t))))
    for (const sign of [-1, 1]) {
      line(g, m.black, samples(14, t => fn(sign, t)), .008)
      line(g, m.black, samples(20, u => fn(2 * u - 1, (sign + 1) / 2)), .005)
    }
  }
  for (let j = 0; j < 10; j++) {
    const points = samples(10, u => rearWindow(1.94 * u - .97, .11 + j * .087))
    for (const p of points) p[1] -= .001
    line(rear, m.trim, points, .0008, 3)
  }
  // Glazed satellite antenna fairing.
  box(roof, m.gloss, [.67, 1.376, 0], [.163, .023, .083], .011, -.19)
  surface(roof, m.gloss, samples(12, t => samples(18, v => {
    const q = 2 * Math.PI * v
    return [
      .67 + .045 * t + .08 * (1 - t * .94) * Math.cos(q),
      1.378 - .017 * Math.cos(q) * (1 - t) + .05 * t,
      .04 * (1 - t * .95) * Math.sin(q),
    ]
  })))
  const shell = samples(8, t => samples(14, v => {
    const [x, y, z] = crown(2 * v - 1, t)
    return [x, y - .024, z]
  }))
  surface(roof, m.interior, shell)
  for (const i of [0, -1]) {
    surface(roof, m.black, [shell.at(i), samples(14, v => crown(2 * v - 1, i === 0 ? 0 : 1))])
  }
  // Overhead map lights between the stowed sun shades.
  box(roof, m.black, [-.195, 1.358, 0], [.187, .028, .184], .012, .128)
  for (const s of [-1, 1]) {
    box(roof, m.trim, [-.201, 1.349, s * .041], [.07, .012, .054], 0, .128)
    box(roof, m.interior, [-.207, 1.329, s * .363], [.173, .025, .386], .012, .117)
  }
  const shelf = group('Rear parcel shelf', 'cabin', [.51, .54, 0])
  box(shelf, m.interior, [1.439, .938, 0], [.707, .054, 1.369], .021)
  box(shelf, m.black, [1.312, .67, 0], [.065, .535, 1.31], .01, -.12)
  box(shelf, m.black, [1.488, .977, 0], [.092, .043, .33], .01)
  box(shelf, m.tail, [1.534, .976, 0], [.008, .019, .277])
  for (const s of [-1, 1]) {
    const speaker = new T.CylinderGeometry(.081, .081, .01, 22).scale(1, 1, .79)
    mesh(shelf, m.black, speaker.translate(1.324, .966, s * .445))
  }
}

const hoodPivot = { id: 'hood', point: [-.953, .943, 0], axis: 'z', angle: -.996 }

// The leading edge is generated with the nose. Average normals only
// across its coincident, upward-facing seam, keeping the folded hems sharp.
function smoothHoodJoin(bonnet, paint) {
  const pairs = new Map()
  for (const part of bonnet.children) {
    if (part.material !== paint) continue
    const { position, normal } = part.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(position.getX(i) + 1.94) > .00001 || normal.getY(i) < .8) continue
      const key = Math.round(position.getZ(i) * 100000)
      const previous = pairs.get(key)
      if (!previous) {
        pairs.set(key, { normal, i })
        continue
      }
      const n = new T.Vector3().fromBufferAttribute(normal, i)
      n.add(new T.Vector3().fromBufferAttribute(previous.normal, previous.i)).normalize()
      normal.setXYZ(i, n.x, n.y, n.z)
      previous.normal.setXYZ(previous.i, n.x, n.y, n.z)
    }
  }
}

function hood(k) {
  const { group, m } = k
  const bonnet = group('Hood and acoustic liner', 'body', [-.75, .98, 0], hoodPivot)
  const panel = group('Wiper cowl and blade arms', 'body', [-.34, .61, 0])
  const span = t => lerp(.687, .731, t)
  const hoodAt = (u, t) => {
    const z = span(t) * u, h = .845 - .03 * u * u * (.687 / .80) ** 2
    const tip = cowl(u * .731 / .76)
    // Swept asymmetric ridges turn out toward the A-pillars. Their
    // troughs fade before the shut lines and leave both ends untouched.
    const a = Math.abs(u)
    const station = a - (.671 + .172 * t - .044 * t * t)
    const rise = (.024 * Math.exp(-((station / (station > 0 ? .045 : .127)) ** 2))
      - .009 * Math.exp(-(((station - .063) / .052) ** 2))
      + .011 * Math.exp(-(((a - .952) / .049) ** 2))) * (1 - ramp(a, .956, 1))
    return [lerp(-1.94, tip[0] - .066, t), lerp(h, tip[1] - .009, t) + (.012 + rise * (.58 + .42 * ramp(t, 0, .23))) * arch(t), z]
  }
  // Follow the ridges with longitudinal rows rather than diagonal
  // triangles. The 54 upper-edge stations meet the hood tip exactly.
  const top = samples(20, t => samples(54, v => {
    const u = 2 * v - 1
    const ridge = 18 / 27
    const sweep = .172 * t - .044 * t * t
    const spread = Math.abs(u) < ridge ? Math.abs(u) / ridge : (1 - Math.abs(u)) / (1 - ridge)
    return hoodAt(u + Math.sign(u) * spread * sweep, t)
  }))
  surface(bonnet, m.paint, top)
  const liner = samples(8, t => samples(20, u => {
    const [x, y, z] = hoodAt((2 * u - 1) * .945, .045 + t * .91)
    return [x, y - .014, z]
  }))
  surface(bonnet, m.black, liner)
  const seal = row => {
    surface(bonnet, m.paint, [row, row.map(([x, y, z]) => [x, y - .011, z])])
    line(bonnet, m.black, row.map(([x, y, z]) => [x, y - .001, z]), .0029)
  }
  addHoodTip(bonnet, m)
  smoothHoodJoin(bonnet, m.paint)
  seal(top.at(-1))
  const atCowl = u => cowl(u * .731 / .76)
  surface(panel, m.black, samples(4, t => samples(26, v => {
    const u = 2 * v - 1
    return mix(hoodAt(u, 1), atCowl(u), t)
  })))
  for (const s of [-1, 1]) {
    const fender = group((s > 0 ? 'Left' : 'Right') + ' front fender crown', 'body', [-.26, .27, s * .603])
    const sideEdge = t => bounds(-1.94 + t * 1.07).map((a, i) => i === 2 ? a * s : a)
    const inner = t => t <= .92 ? hoodAt(s, t / .92) : mix(hoodAt(s, 1), cowl(s), (t - .92) / .08)
    seal(top.map(row => s === 1 ? row.at(-1) : row[0]))
    surface(fender, m.paint, samples(25, t => samples(10, u => {
      const p = mix(inner(t), sideEdge(t), u)
      const dy = .845 - .03 * Math.min(1, Math.abs(p[2]) / .8) ** 2
      p[1] += (.021 * arch(t) + .002 * t) * arch(u) + (1 - t) ** 4 * (dy - lerp(.845 - .03 * (.687 / .8) ** 2, .815, u))
      return p
    })))
    const wipers = group((s > 0 ? 'Driver' : 'Passenger') + ' wiper blade', 'body', [-.29, .75, s * .129])
    const start = s > 0 ? -.11 : -.91
    const blade = samples(14, t => {
      const p = windshield(start + .859 * t, .04 + .032 * t)
      p[1] += .007
      return p
    })
    line(wipers, m.black, blade, .009)
    line(wipers, m.trim, [windshield(start + .794, .022), blade[8], blade[6]], .008)
  }
}

const glassTop = x => at(x, [[-.87, .92], [-.772, .979], [-.632, 1.052], [-.464, 1.14], [-.31, 1.217],
  [-.216, 1.26], [-.12, 1.294], [.025, 1.326], [.203, 1.344], [.347, 1.345], [.527, 1.337], [.671, 1.319],
  [.828, 1.281], [.916, 1.248], [1.034, 1.187], [1.15, 1.112], [1.22, 1.055], [1.245, 1.018]])
function windowPoint(s, x, t, d = 0) {
  const a = belt(x), b = Math.max(a, glassTop(x))
  const y = lerp(a, b, t)
  // Follow a continuous longitudinal curve so the side reflection passes
  // straight through the quarter light, the door glass and the mirror base.
  return [x, y, s * (upper(x) - .288 * (y - a) - .241 * (y - a) ** 2 + d)]
}

function pillars(k, s, side) {
  const { group, m } = k
  const a = group(side + ' A-pillar and roof rail', 'body', [-.031, .817, s * .418])
  const rail = x => windowPoint(s, x, 1)
  const top = t => t < .36 ? windshield(s, t / .36) : crown(s, (t - .36) / .64)
  surface(a, m.gloss, samples(50, t => samples(6, u => {
    const outer = rail(lerp(-.87, .856, t))
    const p = mix(top(t), outer, u)
    p[1] += .012 * arch(u) * ramp(t, 0, .165)
    return p
  })))
  line(a, m.trim, samples(36, t => rail(lerp(-.87, .856, t))), .011)
  const b = group(side + ' centre pillar', 'body', [0, .17, s * .976])
  surface(b, m.black, [[.205, .253, .762], [.194, .72, .769], [.218, .911, .756], [.245, 1.34, .628]]
    .map(([x, y, z]) => [[x - .038, y, z], [x + .038, y, z], [x + .038, y, z - .036], [x - .038, y, z - .036], [x - .038, y, z]]
      .map(([u, v, w]) => [u, v, s * w])))
  // The weatherseal runs along the inboard side of the aperture and
  // remains on the chassis as the painted door swings clear.
  const innerRail = samples(32, t => {
    const [x, y, z] = rail(lerp(-.87, .856, t))
    return [x, y - .014, z - s * .024]
  })
  const header = samples(32, t => {
    const [x, y, z] = top(t)
    return [x, y - .021, z]
  })
  surface(a, m.interior, [header, innerRail])
  line(a, m.rubber, innerRail, .013)
  const c = group(side + ' C-pillar and deck return', 'body', [.47, .331, s * .673])
  // The black cap continues aft of the backlight's leading edge. Its
  // trailing edge forms a distinct angled Camry two-tone sail.
  const quarterRail = t => {
    if (t <= .5) return rail(lerp(.856, 1.245, t * 2))
    if (t < .65) return windowPoint(s, 1.245, (.65 - t) / .15)
    const x = lerp(1.245, glassBase, (t - .65) / .35)
    return edge(x, belt(x), s)
  }
  function surfacePoint(t, u) {
    const p = mix(rearWindow(s, t), quarterRail(t), u)
    p[1] += .012 * arch(u) * (1 - t)
    p[2] += s * .008 * arch(u) * (1 - t)
    return p
  }
  for (const [start, end, mat] of [[0, .235, m.gloss], [.235, 1, m.paint]]) {
    surface(c, mat, samples(30, t => samples(8, u => surfacePoint(lerp(start, end, t), u))))
  }
  const rearTrim = samples(18, t => samples(4, u => {
    const [x, y, z] = surfacePoint(t, u)
    return [x, y - .019, z - s * .029 * u]
  }))
  surface(c, m.interior, rearTrim)
  line(c, m.rubber, rearTrim.map(row => row.at(-1)), .012)
  const rim = t => lerp(back(1)[1], 1.022 - .031 * (.603 / .8) ** 2, t)
  surface(c, m.paint, samples(12, t => samples(10, u => {
    const x = lerp(glassBase, 1.94, t), z = lerp(.603, upper(x), u)
    const y = lerp(rim(t), belt(x), u) - .004 * t * arch(u)
    return [x, y, s * z]
  })))
}

function glassPanel(g, m, s, left, right, front, fixed = false) {
  const border = (isLeft, t) => {
    if (fixed && !isLeft) return 1.245 - .037 * (1 - t) ** 2
    if (front && isLeft) return -.862 + .007 * t
    return lerp(isLeft ? left : right, isLeft ? left + (fixed ? .027 : .058) : right + (front ? .058 : .027), t)
  }
  const panel = (u, t) => windowPoint(s, lerp(border(true, t), border(false, t), u), t)
  surface(g, m.glass, samples(8, t => samples(25, u => panel(u, t))))
  for (const n of [0, 1]) {
    line(g, m.gloss, samples(20, u => panel(u, n)), n ? .013 : .009)
    line(g, m.black, samples(12, t => panel(n, t)), .01)
  }
  // Deep gloss window channels frame the sliding glass.
  const trim = (isLeft, amount) => surface(g, m.gloss, samples(9, t => samples(3, u => {
    const p = panel(isLeft ? 0 : 1, t)
    const x = p[0] + (isLeft ? 1 : -1) * u * amount
    return windowPoint(s, x, t, .004)
  })))
  if (front) trim(false, .059)
  else if (!fixed) {
    trim(true, .047)
    trim(false, .014)
  }
  if (fixed) {
    const apex = t => windowPoint(s, 1.245, t)
    surface(g, m.black, samples(9, t => [panel(1, t), apex(t)]))
    line(g, m.gloss, samples(6, t => apex(t)), .008)
  }
}

function visor(k, s, side, front, pivot) {
  // Wellvisors black-trim 3-847TY055 style deflector. The lower edge
  // curls out over the glass while the upper strip follows the frame.
  const g = k.group(side + (front ? ' front' : ' rear') + ' smoke visor', 'visors',
    [front ? -.48 : .45, .49, s * 1.61], pivot)
  const from = front ? -.749 : .294, end = front ? .278 : 1.217
  const web = (t, v) => {
    const x = lerp(from, end, t)
    const depth = .018 + .045 * ramp(t, 0, .12) * (1 - ramp(t, .93, 1))
    const ratio = 1 - depth * v / Math.max(.1, glassTop(x) - belt(x))
    return windowPoint(s, x, ratio, .014 + .029 * Math.sin(v * 1.88))
  }
  surface(g, k.m.gloss, samples(26, t => samples(5, v => web(t, v))))
  line(g, k.m.trim, samples(26, t => web(t, .083)), .004)
  line(g, k.m.black, samples(26, t => web(t, 1)), .002)
}

function grip(g, m, s, front) {
  const x = gripX(front)
  const y = shoulderAt(x)
  const z = (width(x - .094, y - .003) + width(x + .094, y + .003)) / 2
  // Body-colour pull and separate key cap sweep outward over the finger
  // pocket, with a thin rubber gasket and a recessed touch sensor.
  const stations = [
    [-.129, .001, .003, .002], [-.117, .008, .015, .016], [-.096, .014, .02, .021],
    [-.076, .026, .021, .017], [-.046, .036, .02, .014], [.012, .039, .019, .013],
    [.055, .036, .02, .014], [.081, .025, .022, .021],
    [.102, .016, .021, .024], [.12, .012, .016, .018], [.128, .004, .003, .005],
  ]
  const ring = ([dx, dz, h, w]) => samples(14, t => {
    const angle = t * 2 * Math.PI
    return [x + dx, y + .035 * dx + h * Math.cos(angle), s * (z + dz + w * Math.sin(angle))]
  })
  const rows = stations.map(ring)
  surface(g, m.paint, rows.slice(0, 8))
  surface(g, m.paint, rows.slice(7))
  line(g, m.black, rows[7], .0018)
  const cup = samples(38, t => {
    const u = x + .072 * Math.cos(t * 2 * Math.PI)
    const v = shoulderAt(u) + .045 * Math.sin(t * 2 * Math.PI)
    return [u, v, s * (width(u, v) + .002)]
  })
  line(g, m.trim, cup.slice(0, 20), .0014)
  line(g, m.paint, cup.slice(19), .0018)
  if (front) {
    box(g, m.trim, [x - .047, y - .002, s * (z + .05)], [.022, .004, .002], 0)
    if (s > 0) {
      const key = new T.CylinderGeometry(.006, .006, .004, 12).rotateX(Math.PI / 2)
      mesh(g, m.metal, key.translate(x + .101, y + .0035, s * (z + .04)))
      box(g, m.black, [x + .101, y + .0035, s * (z + .043)], [.008, .002, .001], 0)
    }
  }
}

function liner(g, m, s, front) {
  const x = front ? -.354 : .598, width = front ? .922 : .682
  box(g, m.interior, [x, .586, s * .788], [width, .496, .057], .033)
  box(g, m.black, [x, .817, s * .783], [width, .083, .073], .018)
  box(g, m.black, [x, .564, s * .749], [width * .728, .086, .109], .026, .042)
  box(g, m.trim, [x - .083, .604, s * .738], [.134, .024, .043], .007)
  for (let i = 0; i < (front && s > 0 ? 4 : 1); i++) {
    box(g, m.black, [x - .13 + .027 * i, .616, s * .738], [.02, .009, .031], 0)
  }
  box(g, m.gloss, [x - .135, .758, s * .755], [.17, .061, .021], .017, .05)
  box(g, m.metal, [x - .142, .766, s * .74], [.117, .021, .012], .007, .05)
  line(g, m.red, [[x - width * .43, .666, s * .758], [x - .166, .679, s * .758],
    [x + .194, .691, s * .758], [x + width * .46, .738, s * .758]], .0016)
  const speaker = new T.CylinderGeometry(.076, .076, .018, 26).rotateX(Math.PI / 2)
  mesh(g, m.black, speaker.translate(x - width * .329, .423, s * .753))
  box(g, m.black, [x + .059, .424, s * .762], [width * .45, .103, .042], .018)
}

function mirror(g, m, s) {
  // Door-mounted pedestal and a subtly convex glass, inset within
  // a swept shell. Glazing edge is a rounded trapezoid, not an ellipse.
  line(g, m.black, [[-.637, .878, s * .861], [-.636, .864, s * .914], [-.636, .923, s * .954]], .034, 10)
  box(g, m.black, [-.63, .867, s * .859], [.108, .065, .047], .019)
  const ring = (t, d, scale = 1) => {
    const v = Math.PI * 2 * t, profile = a => Math.sign(a) * Math.abs(a) ** .68
    const z = profile(Math.cos(v)) * scale, y = profile(Math.sin(v)) * scale
    return [-.59 - .031 * z - d, .953 + .061 * y + .008 * z + .011 * y * z, s * (.983 + .109 * z - .008 * y)]
  }
  const shell = [[.132, 0], [.127, .41], [.112, .72], [.088, .891], [.051, 1], [.015, 1.01], [0, .991], [-.006, .903]]
  surface(g, m.gloss, shell.map(([d, r]) => samples(36, t => ring(t, d, r))))
  surface(g, m.black, [[-.006, .903], [.005, .89]].map(([d, r]) => samples(36, t => ring(t, d, r))))
  surface(g, m.mirror, [[.005, .89], [.002, .56], [.001, 0]].map(([d, r]) => samples(36, t => ring(t, d, r))))
  // Trace the turn lens along the same stations as the cap, wrapping
  // around its outboard corner at the parting line.
  const turn = shell.slice(0, 6).map(([d, r]) => ring(.996, d + .002, r * 1.018))
  const start = ring(.5, .125, .45)
  const lens = [start, ...turn]
  const border = sign => lens.map(([x, y, z], i) => [x, y + sign * [.001, .003, .004, .005, .006, .006, .004][i], z])
  surface(g, m.metal, [border(-1), border(1)])
  line(g, m.black, border(-1), .002)
  line(g, m.black, border(1), .002)
}

function door(k, s, side, front) {
  const { group, m } = k
  const id = (front ? 'front' : 'rear') + side
  const pivot = { id, point: [front ? -.929 : .218, .67, s * .866], axis: 'y', angle: -s * (front ? 1.155 : 1.092) }
  const g = group(side + (front ? ' front' : ' rear') + ' door', 'doors',
    [front ? -.297 : .205, .141, s * (front ? 1.39 : 1.28)], pivot)
  const gap = .002
  const from = front ? frontGap : centerGap, to = front ? centerGap : backGap
  const rows = [...heights.filter(y => y >= .244), ...shoulderRows.slice(1)]
  skin(g, m, s, y => from(y) + gap, y => to(y) - gap, rows, front ? 34 : 30, true)
  grip(g, m, s, front)
  liner(g, m, s, front)
  const left = front ? -.87 : .232, right = front ? .222 : .988
  glassPanel(g, m, s, left, right, front)
  if (front) mirror(g, m, s)
  // Toyota 68123-06260 / 68124-06260 are fixed in the rear *door*,
  // so each quarter light follows its frame when the occupant exits.
  else glassPanel(g, m, s, .999, 1.245, false, true)
  visor(k, s, side, front, pivot)
}

function jambs(g, m, s) {
  const levels = [.251, .285, .375, .432, .505, .585, .65, .746, .804, .847, .895, .92]
  for (const front of [true, false]) {
    const seam = front ? frontGap : backGap
    const rim = levels.map(y => edge(seam(y), y, s))
    if (!front) rim.push(edge(1.245, belt(1.245), s))
    const joint = rim.map(([x, y, z]) => [x, y, z - s * .065])
    const gasket = rim.map(([x, y, z]) => [x + (front ? .033 : -.03), y, s * Math.min(.786, Math.abs(z) - .072)])
    surface(g, m.paint, [rim, joint, gasket])
    line(g, m.black, gasket, .012)
    const shoulder = gasket.map(([x, y]) => [x, y, s * .737])
    surface(g, m.interior, [gasket, shoulder])
    if (!front) {
      const bulkhead = shoulder.map(([, y]) => [1.3, y, s * .634])
      // Keep the inner trim inboard of the wheel tubs below the shelf.
      surface(g, m.black, [shoulder, bulkhead])
    }
    const x = front ? -.916 : .222
    for (const y of [.419, .735]) {
      box(g, m.trim, [x, y, s * .795], [.058, .049, .04], 0)
      const pin = new T.CylinderGeometry(.009, .009, .062, 8)
      mesh(g, m.metal, pin.translate(x + .013, y, s * .813))
    }
    const catchX = front ? .194 : backGap(.644) - .022
    line(g, m.metal, [[catchX, .621, s * .777], [catchX, .621, s * .804],
      [catchX, .66, s * .804], [catchX, .66, s * .777]], .005)
  }
}

function skirt(k, s, side) {
  const { group, m } = k
  const g = group(side + ' TRD side skirt', 'aero', [0, -.35, s * .58])
  const stations = [[-1.018, .23], [-.89, .218], [-.82, .216], [-.748, .195], [-.68, .174], [-.61, .171],
    [0, .17], [.823, .17], [.878, .184], [.905, .214], [.936, .226], [1.016, .226]]
  const row = ([x, y], dz, h) => [x, h ?? y, s * (dz + .0048 * x * x)]
  const curve = (dz, h) => stations.map(st => row(st, dz, h))
  const top = stations.map(([x, h]) => row([x, h], .903))
  surface(g, m.paint, [curve(.848, .24), curve(.882, .224), curve(.88, .173), curve(.857, .163)])
  surface(g, m.gloss, [curve(.857, .158), curve(.875, .156), curve(.902, .156),
    curve(.921, .163), curve(.92, .171), top, curve(.873)])
  surface(g, m.red, [curve(.917, .152), curve(.923, .155), curve(.923, .161), curve(.92, .163)])
  line(g, m.black, top, .0035)
}

function filler(g, m, s) {
  const seam = []
  for (let i = 0; i <= 72; i++) {
    const angle = i * Math.PI / 36
    const p = n => Math.sign(n) * Math.abs(n) ** .55
    const x = 1.566 + .111 * p(Math.cos(angle)), y = .877 + .075 * p(Math.sin(angle))
    seam.push([x, y, s * (width(x, y) + .0018)])
  }
  line(g, m.trim, seam, .002)
}
export function addShell(k) {
  hood(k)
  upperBody(k)
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'Left' : 'Right'
    const g = k.group(side + ' quarter panel and front wing', 'body', [.04, .03, s * .87])
    sides(g, k.m, s)
    jambs(g, k.m, s)
    if (s > 0) filler(g, k.m, s)
    pillars(k, s, side)
    door(k, s, side, true)
    door(k, s, side, false)
    skirt(k, s, side)
  }
}
