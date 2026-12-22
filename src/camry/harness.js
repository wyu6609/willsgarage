import * as T from 'three'

// GSV70 engine-room wire and clamp diagram, 2022 Camry NAP.
// https://www.toyotapartsdeal.com/parts-list/2022-toyota-camry-nap/electrical/wiring_clamp.html
// The lead endpoints follow the modeled 2GR-FKS bay in powertrain.js.
// Dimensions are illustrative millimetres, not an electrical pinout.
const point = v => new T.Vector3(...v).multiplyScalar(.001)
const axis = new T.Vector3(0, 1, 0)

function tools({ group, m }) {
  let part
  function section(name, offset, fascia = false) {
    part = group(name, 'wiring', offset)
    if (fascia) part.userData.fascia = true
  }
  function put(mat, shape, position) {
    const mesh = new T.Mesh(shape, mat)
    if (position) mesh.position.copy(point(position))
    part.add(mesh)
    return mesh
  }
  function box(mat, at, size) {
    return put(mat, new T.BoxGeometry(...size.map(n => n / 1000)), at)
  }
  function ferrule(mat, a, b, radius, sides = 8) {
    const v = point(b).sub(point(a))
    const ring = put(mat, new T.CylinderGeometry(radius / 1000, radius / 1000, v.length(), sides))
    ring.position.copy(point(a)).addScaledVector(v, .5)
    ring.quaternion.setFromUnitVectors(axis, v.normalize())
  }
  function loom(path, radius, mat = m.rubber) {
    const curve = new T.CatmullRomCurve3(path.map(point))
    put(mat, new T.TubeGeometry(curve, 3 * (path.length - 1), radius / 1000, 7, false))
  }
  // Short strain relief with raised ribs at the cabin pass-throughs and
  // both sealed headlamp plugs. The duct runs in the car's X direction.
  function boot(x, y, z, radius) {
    ferrule(m.rubber, [x - 11, y, z], [x + 11, y, z], radius)
    for (const a of [-8, 0, 8]) {
      ferrule(m.black, [x + a - 1.5, y, z], [x + a + 1.5, y, z], radius + 1.5)
    }
  }
  // Saddle with a locking strap, foot and push stud. Mount on the axis
  // of the straight portion of conduit running through the clip.
  function clip([x, y, z], radius, across = false) {
    const d = radius + 2
    const a = across ? [x, y, z - 6] : [x - 6, y, z]
    const b = across ? [x, y, z + 6] : [x + 6, y, z]
    ferrule(m.trim, a, b, d)
    box(m.black, [x, y - d, z], across ? [28, 5, 12] : [12, 5, 28])
    ferrule(m.black, [x, y - d, z], [x, y - d - 9, z], 4, 6)
  }
  function plug([x, y, z], size = 1) {
    box(m.black, [x, y, z], [28, 24, 36].map(n => n * size))
    box(m.trim, [x - 11 * size, y, z], [7, 27, 40].map(n => n * size))
    box(m.metal, [x + 1, y + 13 * size, z], [13, 3, 9].map(n => n * size))
  }
  function earth([x, y, z]) {
    ferrule(m.metal, [x, y, z], [x, y + 3, z], 11, 10)
    ferrule(m.chrome, [x, y + 3, z], [x, y + 9, z], 7, 6)
    box(m.metal, [x, y + 2, z - Math.sign(z) * 13], [11, 4, 19])
  }
  return { section, box, ferrule, loom, clip, plug, earth, boot, m }
}

function engineRoom({ section, loom, ferrule, clip, plug, box, earth, boot, m }) {
  section('Cowl loom and firewall grommets', [.57, 1.11, -.12])
  loom([[-1071, 722, -559], [-1101, 735, -486], [-1096, 742, -259],
    [-1096, 742, 42], [-1091, 742, 216], [-1090, 767, 278],
    [-1090, 767, 461], [-1096, 752, 535]], 11)
  for (const z of [-361, -144, 91]) {
    clip([-1096, 742, z], 11, true)
    box(m.black, [-1075, 728, z], [47, 6, 14])
  }
  for (const s of [-1, 1]) {
    const y = s > 0 ? 752 : 722
    const z = s > 0 ? 535 : -559
    ferrule(m.black, [-1051, y, z], [-1068, y, z], 26, 12)
    ferrule(m.trim, [-1068, y, z], [-1078, y, z], 17, 10)
    boot(-1086, y, z, 11)
  }

  section('Battery feed and relay block plugs', [-.03, 1.14, .89])
  // Continue the existing lug cable and fuse-box drop at their free ends.
  loom([[-1467, 559, 455], [-1490, 571, 486], [-1513, 647, 514],
    [-1528, 711, 524], [-1554, 719, 543], [-1570, 719, 569]], 8)
  ferrule(m.red, [-1554, 719, 543], [-1566, 719, 562], 10)
  box(m.black, [-1570, 718, 568], [32, 30, 16])
  box(m.red, [-1570, 729, 558], [20, 8, 10])
  loom([[-1778, 506, 380], [-1790, 490, 409], [-1808, 492, 469],
    [-1811, 546, 518], [-1805, 643, 521], [-1805, 696, 564], [-1773, 698, 604]], 10)
  plug([-1781, 698, 603])
  box(m.trim, [-1512, 727, 626], [19, 33, 51])
  box(m.black, [-1519, 746, 626], [25, 9, 21])

  section('Apron earth straps and ring terminals', [.27, 1.4, -.39])
  for (const s of [-1, 1]) {
    const z = 651 * s
    earth([-1813, 716, z])
    loom([[-1813, 719, 631 * s], [-1834, 720, 598 * s], [-1858, 697, 555 * s],
      [-1841, 667, 515 * s], [-1815, 656, 508 * s]], 5)
    ferrule(m.black, [-1825, 720, 612 * s], [-1815, 719, 628 * s], 6)
    box(m.black, [-1815, 656, 508 * s], [23, 20, 26])
  }
  // Existing negative terminal and main chassis bolt stay on the battery.
  box(m.metal, [-1246, 778, 681], [22, 3, 32])
  ferrule(m.black, [-1231, 775, 649], [-1244, 777, 671], 9)

  for (const s of [-1, 1]) {
    const left = s > 0
    section((left ? 'Left' : 'Right') + ' fender and headlamp harness', [-.19, .68, 1.49 * s])
    const start = left ? [-1096, 752, 535] : [-1096, 722, -559]
    loom([start, [-1134, 733, 589 * s], [-1195, 732, 647 * s],
      [-1290, 822, 688 * s], [-1377, 818, 697 * s], [-1476, 808, 692 * s],
      [-1521, 798, 682 * s], [-1610, 784, 679 * s], [-1719, 779, 680 * s],
      [-1796, 778, 683 * s], [-1865, 731, 654 * s], [-1885, 695, 596 * s],
      [-1886, 672, 517 * s], [-1815, 656, 508 * s]], 9)
    for (const [x, y, z] of [[-1195, 732, 647], [-1377, 818, 697],
      [-1476, 808, 692], [-1610, 784, 679], [-1796, 778, 683]]) clip([x, y, s * z], 9)
    if (left) {
      loom([[-1476, 808, 692], [-1491, 784, 665], [-1497, 736, 626], [-1510, 728, 626]], 8)
    }
    loom([[-1886, 672, 517 * s], [-1940, 653, 524 * s], [-2010, 643, 555 * s],
      [-2085, 641, 585 * s], [-2192, 650, 584 * s]], 7)
    plug([-2195, 650, 584 * s])
    boot(-2171, 649, 584 * s, 10)
  }
}

function bumper({ section, loom, ferrule, clip, plug, box, m }) {
  // Chassis socket and bumper plug separate with the service animation.
  // TRD uses the central radar. No optional parking transducers or camera.
  section('Front crossmember wiring and socket', [-.92, .31, .67])
  loom([[-1886, 672, 517], [-1961, 629, 489], [-2055, 588, 460],
    [-2158, 574, 456], [-2238, 574, 456]], 7)
  clip([-2158, 574, 456], 7)
  plug([-2238, 574, 456], 1.1)
  box(m.trim, [-2201, 553, 456], [112, 9, 30])
  box(m.black, [-2147, 635, 456], [8, 166, 24])
  box(m.trim, [-2133, 715, 456], [35, 7, 26])

  section('Bumper loom and retaining clips', [-1.17, -.15, .12], true)
  plug([-2268, 574, 456])
  loom([[-2277, 574, 456], [-2311, 568, 432], [-2338, 568, 357],
    [-2358, 572, 262], [-2360, 572, 168], [-2358, 589, 116]], 6)
  for (const [x, y, z] of [[-2338, 568, 357], [-2358, 572, 262], [-2360, 572, 168]]) {
    clip([x, y, z], 6, true)
    const reach = (z > 300 ? 2421 : 2427) + x
    box(m.black, [x - reach / 2, y - 10, z], [reach, 6, 16])
  }
  for (const dz of [-4, 4]) {
    loom([[-2358, 589, 116 + dz], [-2351, 599, 105 + dz], [-2347, 609, 88 + dz]], 2.1, dz > 0 ? m.red : m.trim)
  }
  box(m.black, [-2346, 615, 78], [28, 23, 31])
  box(m.trim, [-2345, 628, 80], [17, 5, 12])

  section('Radar bracket and grille mounting ears', [-1.15, .46, -.23], true)
  box(m.trim, [-2359, 619, 0], [8, 110, 152])
  for (const s of [-1, 1]) {
    box(m.black, [-2382, 622, s * 79], [53, 89, 9])
    for (const y of [578, 661]) {
      box(m.trim, [-2406, y, s * 90], [19, 14, 31])
      ferrule(m.metal, [-2364, y, s * 68], [-2348, y, s * 68], 6, 6)
    }
  }
  section('Millimeter-wave radar behind emblem', [-1.36, .36, .18], true)
  box(m.black, [-2380, 619, 0], [35, 86, 123])
  box(m.rubber, [-2400, 619, 0], [7, 80, 116])
  box(m.black, [-2348, 619, 0], [16, 69, 104])
  box(m.metal, [-2339, 619, -9], [3, 25, 46])
  box(m.trim, [-2345, 616, 57], [22, 25, 19])
}

export function addHarness(k) {
  const api = tools(k)
  engineRoom(api)
  bumper(api)
}
