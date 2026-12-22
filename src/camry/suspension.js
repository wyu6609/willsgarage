import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { halfTrackMm } from './wheels.js'

// XV70 multi-link layout. Hardpoints are in millimeters in the Camry model.
// Toyota 48770/48790 upper, 48730 spring arm, 48710 forward link and trailing arm.
// https://parts.olathetoyota.com/v/2022/toyota/camry/suspension--rear-suspension?assembly=2
// https://toyotaparts.lakelandtoyota.com/v-2022-toyota-camry--trd--3-5l-v6-gas/suspension--suspension-springs-and-related-components?assembly=18
const coating = 0x34363c, edge = 0x53565b, iron = 0x494a50, rubber = 0x16171a
const steel = 0xa0a2a8, zinc = 0x938b73
const axle = 1412.5
const rearHub = halfTrackMm(false)

// Each serviceable part retains one draw call, including nested sleeves and fasteners.
function casting(parent, material, side, draw) {
  const pieces = []
  const point = ([x, y, z]) => new T.Vector3(x, y, z * side)
  function add(hex, g) {
    const color = new T.Color(hex)
    const rgb = new Float32Array(g.attributes.position.count * 3)
    for (let j = 0; j < rgb.length; j += 3) color.toArray(rgb, j)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    g.deleteAttribute('uv')
    pieces.push(g)
  }
  function beam(color, a, b, r, n = 10) {
    const start = point(a), end = point(b)
    const delta = end.clone().sub(start)
    const cylinder = new T.CylinderGeometry(r, r, delta.length(), n)
    cylinder.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()))
    add(color, cylinder.translate(...start.lerp(end, .5).toArray()))
  }
  function pin(color, center, radius, width, axis = 0, segments = 12) {
    const a = [...center], b = [...center]
    a[axis] -= width / 2
    b[axis] += width / 2
    beam(color, a, b, radius, segments)
  }
  function eye(at, radius = 24, axis = 0) {
    pin(edge, at, radius, 44, axis)
    pin(rubber, at, radius * .79, 48, axis)
    pin(steel, at, radius * .41, 52, axis, 8)
  }
  function bolt(at, axis = 0) {
    const offset = d => at.map((v, i) => v + (i === axis ? d : 0))
    pin(steel, at, 7, 81, axis, 8)
    for (const s of [-1, 1]) {
      pin(zinc, offset(s * 28), 15, 4, axis)
      pin(steel, offset(s * 35), 11, 10, axis, 6)
    }
  }
  function arc(color, path, radius, divisions = 12) {
    add(color, new T.TubeGeometry(new T.CatmullRomCurve3(path.map(point)), divisions, radius, 8, false))
  }
  // Stamped steel C-section with folded flanges. Stations follow the crown.
  function channel(rows, alongX = false) {
    const xyz = [], indices = []
    for (const [x, y, z, width, depth] of rows) {
      const w = width / 2
      const section = [[-w-4, 0], [-w, 0], [4-w, 4-depth], [w-4, 4-depth], [w, 0], [w+4, 0],
        [w+4, -4], [w+3, -4], [w, -depth], [-w, -depth], [-w-3, -4], [-w-4, -4]]
      const n = section.length
      const start = xyz.length / 3
      for (const [u, v] of section) xyz.push(x + (alongX ? 0 : u), y + v, side * (z + (alongX ? u : 0)))
      if (start) for (let j = 0; j < n; j++) {
        const a = start + j, b = start + (j + 1) % n
        indices.push(a-n, b-n, a, a, b-n, b)
      }
      if (!start || start + n === rows.length * n) {
        for (let j = 0; j < n / 2 - 1; j++) {
          const a = start + j, b = start + n - 1 - j
          indices.push(a, a+1, b, b, a+1, b-1)
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    add(coating, geo)
  }
  draw({ beam, pin, eye, bolt, arc, channel })
  const mesh = new T.Mesh(mergeGeometries(pieces).scale(.001, .001, .001), material)
  parent.add(mesh)
  pieces.forEach(g => g.dispose())
}

export function addSuspension({ group }) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true, roughness: .43, metalness: .48, side: T.DoubleSide,
  })
  const make = (side, name, offset, draw, frameMounted = false) => {
    const p = group(name, 'suspension', offset)
    p.userData.frameMounted = frameMounted
    casting(p, material, side, draw)
  }
  make(1, 'Rear stabilizer bar', [.61, -.28, 0], ({ arc, pin }) => {
    arc(0x292d31, [[1480, 385, -591], [1562, 390, -515], [1609, 389, -418],
      [1609, 389, -302], [1609, 389, 0], [1609, 389, 302], [1609, 389, 418],
      [1562, 390, 515], [1480, 385, 591]], 11, 36)
    for (const s of [-1, 1]) pin(iron, [1480, 385, s * 591], 17, 13, 2)
  }, true)
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'Left rear ' : 'Right rear '
    const part = (name, dx, dy, dz, draw, frame) =>
      make(s, side + name, [dx, dy, s * dz], draw, frame)
    // Keep the inner bushings and spring seat fixed to the subframe. Reference
    // the outer eyes, upright and their bolts to the hub on the rear axle.
    const upperIn = [1441, 382, 329], upperOut = [axle, 397, rearHub - 114]
    const lowerIn = [axle, 264, 326], lowerOut = [axle, 220, rearHub - 115]
    const toeIn = [1222, 302, 339], toeOut = [1351, 303, rearHub - 118]
    const trailingIn = [995, 231, 678]
    part('upper control arm', -.057, .31, .54, ({ channel, eye, beam }) => {
      // Curve forward of the independent spring and shock.
      channel([[1441, 395, 329, 42, 30], [1377, 426, 387, 52, 36],
        [1328, 452, 446, 45, 35], [1314, 459, 510, 39, 32], [1318, 451, 573, 39, 32],
        [1354, 432, 642, 43, 32], [axle, 414, upperOut[2], 47, 32]])
      eye(upperIn, 25)
      eye(upperOut, 22)
      beam(iron, upperIn, [1391, 404, 374], 13)
    })
    part('spring control arm', .06, -.44, .62, ({ channel, eye, pin, beam }) => {
      channel([[axle, 279, 326, 43, 35], [axle, 257, 393, 71, 49],
        [axle, 244, 455, 144, 46], [axle, 244, 501, 163, 47],
        [axle, 244, 552, 138, 46], [axle, 243, 601, 94, 43], [axle, 237, lowerOut[2], 46, 34]])
      pin(iron, [axle, 224, 500], 71, 35, 1, 22)
      pin(rubber, [axle, 246, 500], 65, 8, 1, 22)
      eye(lowerIn, 26)
      eye(lowerOut, 22)
      beam(iron, [1450, 224, 596], [1480, 249, 591], 13)
    })
    part('toe link', -.34, -.18, .52, ({ eye, beam, pin }) => {
      beam(coating, toeIn, toeOut, 13)
      const adjuster = x => [x, 303, T.MathUtils.mapLinear(x, toeIn[0], toeOut[0], toeIn[2], toeOut[2])]
      beam(edge, adjuster(1266), adjuster(1302), 16, 6)
      for (const x of [1267, 1301]) pin(zinc, adjuster(x), 18, 12, 2, 6)
      eye(toeIn, 23)
      eye(toeOut, 19)
    })
    part('trailing arm', -.41, -.35, .87, ({ channel, eye, beam }) => {
      channel([[995, 249, 678, 53, 42], [1072, 251, 659, 57, 56],
        [1168, 258, 647, 53, 53], [1251, 255, 644, 43, 57],
        [1335, 249, 655, 36, 52], [1392, 240, rearHub - 122, 37, 43]], true)
      eye(trailingIn, 34, 2)
      beam(iron, [1371, 220, rearHub - 130], lowerOut, 15)
    })
    part('knuckle linkage', .25, .089, .558, ({ beam, eye }) => {
      beam(iron, toeOut, [axle, 317, rearHub - 96], 17)
      beam(iron, upperOut, [axle, 382, rearHub - 72], 19)
      eye([axle, 382, rearHub - 72], 20)
    })
    part('stabilizer link', .437, .04, .61, ({ beam, pin }) => {
      beam(edge, [1480, 385, 609], [1480, 249, 609], 7)
      for (const y of [249, 385]) {
        pin(iron, [1480, y, 609], 16, 21, 2)
        pin(rubber, [1480, y, 596], 13, 11, 2)
        pin(zinc, [1480, y, 593], 7, 48, 2, 8)
        pin(steel, [1480, y, 576], 11, 9, 2, 6)
      }
    })
    part('stabilizer bushing and clamp', .62, -.118, .13, ({ pin, arc }) => {
      pin(rubber, [1609, 389, 304], 22, 45, 2)
      arc(steel, [[1580, 378, 304], [1592, 407, 304], [1609, 415, 304],
        [1627, 407, 304], [1638, 378, 304]], 5)
      for (const x of [1580, 1638]) pin(zinc, [x, 380, 304], 9, 16, 1, 6)
    }, true)
    part('inboard pivot brackets', -.08, -.246, .061, ({ beam, pin }) => {
      for (const dir of [-1, 1]) {
        beam(iron, [axle + dir * 28, 323, 326], [axle + dir * 28, 262, 326], 12, 6)
        pin(iron, [axle + dir * 28, 264, 326], 20, 8)
      }
      beam(iron, trailingIn, [981, 203, 690], 20, 8)
    }, true)
    part('control arm pivot bolts', -.27, -.52, .324, ({ bolt }) => {
      for (const p of [upperIn, upperOut, lowerIn, lowerOut, toeIn, toeOut]) bolt(p)
      bolt(trailingIn, 2)
    })
  }
}
