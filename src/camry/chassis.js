import * as T from 'three'

// GSV70 FWD floor, 57523 / 57533 tunnel reinforcements, rear 57609 member.
// Dimensions here are visual estimates in mm from the XV70 parts illustrations.
// https://www.toyotapartsdeal.com/parts-list/2022-toyota-camry-nap/body/floor_pan_lower_back_panel.html
// https://parts.olathetoyota.com/v-2022-toyota-camry--trd--3-5l-v6-gas/body--rear-floor-and-rails
// https://parts.americantoyota.com/v/2022/toyota/camry/suspension--suspension-mounting
// https://www.toyota.com/content/dam/toyota/brochures/pdf/2022/camry_ebrochure.pdf
const sides = [-1, 1]
const shell = 0x72777d, seam = 0x4e545b, rubber = 0x17181b, resin = 0x292c30
const steel = 0xaeb4b9, zinc = 0x938c7e, coat = 0x383c42, edge = 0x52555d
const up = new T.Vector3(0, 1, 0)

// Single opaque finish, with per-vertex color, lets all permanent pieces
// share one parked draw call. Each assembly is still individually pickable.
function tooling(group) {
  const surface = new T.MeshStandardMaterial({
    roughness: .50, metalness: .36, vertexColors: true, side: T.DoubleSide,
  })
  let part
  function select(name, offset) {
    part = group(name, 'chassis', offset)
    part.userData.underbody = true
  }
  function add(hex, g) {
    const c = new T.Color(hex)
    const rgb = new Uint16Array(g.attributes.position.count * 3)
    const color = c.toArray().map(v => Math.round(v * 65535))
    for (let i = 0; i < rgb.length; i += 3) rgb.set(color, i)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3, true))
    g.scale(.001, .001, .001)
    part.add(new T.Mesh(g, surface))
  }
  function pin(color, [x, y, z], r, h, segments = 10, open = false) {
    add(color, new T.CylinderGeometry(r, r, h, segments, 1, open).translate(x, y, z))
  }
  function rod(color, a, b, r, n = 8) {
    const p = new T.Vector3(...a), q = new T.Vector3(...b)
    const axis = q.clone().sub(p)
    const g = new T.CylinderGeometry(r, r, axis.length(), n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()))
    add(color, g.translate(...p.lerp(q, .5).toArray()))
  }
  function bolt(x, y, z, r = 10) {
    pin(zinc, [x, y - 1.5, z], r * 1.45, 3, 8)
    pin(steel, [x, y - 6, z], r, 7, 6)
  }
  function sheet(color, rows) {
    const n = rows[0].length, index = []
    for (let i = n; i < n * rows.length; i++) {
      if (i % n) index.push(i - n - 1, i - 1, i, i, i - n, i - n - 1)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(rows.flat(2), 3))
    g.setIndex(index)
    g.computeVertexNormals()
    add(color, g)
  }
  // Folded box rails follow the rise of the floor. Each row defines a
  // centreline point at the lower face, width across the rail and depth.
  function rail(color, rows, transverse = false) {
    const sections = rows.map(([x, y, z, w, h]) => {
      const r = Math.min(6, w * .12, h * .25), a = w / 2
      return [[-a + r, 0], [a - r, 0], [a, r], [a, h - r], [a + 5, h - r], [a + 5, h],
        [-a - 5, h], [-a - 5, h - r], [-a, h - r], [-a, r], [-a + r, 0]]
        .map(([u, v]) => [x + (transverse ? u : 0), y + v, z + (transverse ? 0 : u)])
    })
    sheet(color, sections)
    for (const cap of [sections[0], sections.at(-1)]) sheet(color, [cap.slice(0, 5), cap.slice(5, 10).reverse()])
  }
  return { select, add, pin, rod, bolt, sheet, rail }
}

// Retain the 169 mm pinch-weld contact on the two pairs of service pads.
// Channels follow the rockers, then curve inward at both wheel openings.
function floor({ select, rail, sheet, pin, bolt }) {
  select('Underfloor shields and sill rails', [0, -.228, 0])
  for (const s of sides) {
    rail(coat, [[-1021, 198, 751, 91, 23], [-944, 180, 791, 132, 41],
      [-702, 179, 794, 134, 42], [705, 179, 794, 134, 42], [929, 180, 789, 133, 41],
      [1007, 192, 771, 108, 29]].map(([x, y, z, w, h]) => [x, y, z * s, w, h]))
    rail(seam, [[-907, 173, 758 * s, 9, 8], [-813, 169, 758 * s, 9, 12],
      [814, 169, 758 * s, 9, 12], [916, 173, 758 * s, 9, 8]])
    for (const x of [-700, 700]) for (const d of sides) {
      pin(steel, [x + d * 77, 179, s * 775], 5, 2, 6)
    }
  }
  select('Stamped floor pan and transmission tunnel', [0, -.126, 0])
  for (const s of sides) {
    const shape = [[0, 243], [70, 243], [93, 242], [100, 221], [121, 218], [134, 218],
      [144, 212], [162, 212], [172, 218], [290, 218], [297, 213], [318, 213],
      [325, 218], [458, 218], [468, 211], [493, 211], [506, 218], [661, 218],
      [672, 214], [688, 214], [697, 218], [730, 218]]
    sheet(shell, [[-1040, 51], [-978, 10], [-944, 0], [-390, 0], [110, 0], [610, 0],
      [923, 0], [1012, 0]].map(([x, dy]) => shape.map(([z, y]) => [x, y + dy, z * s])))
    for (const x of [-340, 99]) {
      rail(seam, [[x, 196, 156 * s, 56, 18], [x, 191, 293 * s, 61, 22],
        [x + 3, 189, 523 * s, 69, 24], [x + 6, 194, 724 * s, 77, 23]], true)
    }
    // Lower attachment pads for the reinforced crossmembers sit outboard
    // of the tunnel heat shield and the rubber midpipe isolators.
    rail(seam, [[-953, 181, 153 * s, 89, 32], [-812, 173, 149 * s, 80, 39],
      [0, 173, 149 * s, 80, 39], [831, 173, 149 * s, 80, 39], [1011, 180, 149 * s, 80, 32]])
    const mount = s < 0 ? -656 : 901
    rail(seam, [[mount, 223.5, 71 * s, 47, 19], [mount, 223.5, 99 * s, 48, 15],
      [mount, 208, 115 * s, 51, 10]], true)
  }
  for (const s of sides) {
    select((s > 0 ? 'Left' : 'Right') + ' floor pan splash shield', [.025, -.445, s * .575])
    const profile = [[0, 179], [.036, 176], [.079, 171], [.23, 171], [.25, 176], [.29, 176],
      [.31, 171], [.61, 171], [.63, 176], [.67, 176], [.69, 171], [.925, 171], [.97, 177], [1, 180]]
    sheet(resin, [[-997, 293, 660], [-900, 204, 705], [-781, 194, 718], [-521, 194, 718],
      [307, 194, 718], [815, 194, 718], [919, 204, 651], [958, 294, 604]]
      .map(([x, inner, outer]) => profile.map(([t, y]) => [x, y, s * (inner + t * (outer - inner))])))
    for (const x of [-850, -400, 33, 391, 845]) for (const z of [237, 635]) {
      pin(rubber, [x, 171, s * z], 13, 6, 8)
      pin(edge, [x, 168, s * z], 7, 3, 6)
      pin(resin, [x, 195, s * z], 7, 46, 6, true)
    }
  }
  for (const [x, name, zShift] of [[-757, 'front', -.35], [159, 'center', 0], [743, 'rear', .35]]) {
    select('TRD ' + name + ' floor brace', [x / 4600, -.67, zShift])
    const profile = [[-180, 169, 73], [-121, 169, 76], [-87, 152, 68], [-53, 146, 61],
      [53, 146, 61], [87, 152, 68], [121, 169, 76], [180, 169, 73]]
    rail(coat, profile.map(([z, y, w]) => [x, y, z, w, 4]), true)
    for (const s of sides) {
      for (const z of [132, 163]) bolt(x, 169, z * s, 8)
      sheet(edge, profile.map(([z, y]) => [[x + 13 * s, y, z], [x + 16 * s, y - 1, z],
        [x + 21 * s, y - 1, z], [x + 24 * s, y, z]]))
    }
  }
}

// Undertray wraps the exhaust primaries on the right and the transmission
// on the left. The service flap fits a genuine cutout below the oil pan.
function apron({ select, add, pin, sheet, rail }) {
  select('Engine splash shield and air deflectors', [-.60, -.79, 0])
  const outline = [[-2250, -510], [-2230, -632], [-2103, -704], [-1870, -704],
    [-1817, -662], [-1775, -582], [-1525, -538], [-1298, -538], [-1080, -552],
    [-1055, -471], [-1055, -230], [-1094, -199], [-1190, -216], [-1250, -239],
    [-1378, -178], [-1590, -201], [-1655, -240], [-1728, -240], [-1754, -191],
    [-1741, -93], [-1651, -50], [-1365, 12], [-1196, 53], [-1055, 104],
    [-1055, 470], [-1091, 552], [-1299, 538], [-1525, 538], [-1775, 582],
    [-1817, 662], [-1870, 704], [-2103, 704], [-2230, 632], [-2250, 510]]
  const flap = [[-1614, -375], [-1600, -395], [-1359, -395], [-1333, -370],
    [-1333, -273], [-1359, -249], [-1585, -249], [-1614, -271]]
  const planar = pts => pts.map(([x, z]) => new T.Vector2(x, -z))
  const shape = new T.Shape(planar(outline))
  shape.holes.push(new T.Path(planar(flap)))
  function panel(profile, height, thickness) {
    const g = new T.ExtrudeGeometry(profile, { depth: thickness, bevelEnabled: false })
    add(resin, g.rotateX(-Math.PI / 2).translate(0, height, 0))
  }
  panel(shape, 159, 4)
  for (const s of sides) {
    for (const x of [-2160, -1930, -1737, -1190]) {
      for (const z of [376, 493]) pin(rubber, [x, 158, s * z], 10, 7, 8)
    }
    for (const z of [452, 478, 504]) {
      rail(coat, [[-1819, 152, z * s, 12, 7], [-1590, 149, (z - 20) * s, 16, 10],
        [-1291, 150, (z - 12) * s, 13, 9], [-1166, 154, (z - 18) * s, 11, 5]])
    }
    for (const z of [47, 124, 281, 429]) pin(coat, [-2211, 157, z * s], 10, 5)
    sheet(resin, [[-2098, 650], [-1920, 664], [-1805, 608]].map(([x, z]) =>
      [[x, 160, z * s], [x, 145, (z - 11) * s], [x, 145, (z - 36) * s], [x, 161, (z - 39) * s]]))
    for (const z of [86, 145, 204, 263]) {
      sheet(coat, [[-2189, 159], [-2129, 147], [-2121, 148], [-2092, 159]]
        .map(([x, y]) => [[x, 159, (z - 21) * s], [x, y, (z - 16) * s],
          [x, y, (z + 16) * s], [x, 159, (z + 21) * s]]))
    }
  }
  select('Oil service access panel', [-.61, -1.004, -.38])
  const inset = flap.map(([x, z]) => [-1474 + .98 * (x + 1474), -322 + .96 * (z + 322)])
  panel(new T.Shape(planar(inset)), 155, 8)
  for (const x of [-1581, -1369]) for (const z of [-276, -366]) pin(zinc, [x, 153, z], 8, 6, 6)
  for (const z of [-309, -335]) rail(edge, [[-1581, 149, z, 9, 7], [-1369, 149, z, 9, 7]])
}

// GSV70 front engine cradle 51100-06290. Put the forward tie in front
// of the converter flanges and the aft arch above the exhaust union.
function front({ select, rail, rod, pin, bolt, add }) {
  select('Front subframe and stabilizer', [-.321, -.52, 0])
  rail(coat, [[-1714, 227, -412, 79, 57], [-1785, 221, -330, 61, 49],
    [-1810, 214, -232, 62, 45], [-1810, 208, 0, 64, 46], [-1810, 214, 232, 62, 45],
    [-1785, 221, 330, 61, 49], [-1714, 227, 412, 79, 57]], true)
  rail(coat, [[-1167, 232, -428, 88, 61], [-1106, 233, -301, 97, 57], [-1093, 245, -149, 86, 54],
    [-1098, 249, 0, 81, 51], [-1093, 245, 149, 86, 54], [-1106, 233, 301, 97, 57],
    [-1167, 232, 428, 88, 61]], true)
  const sway = [[-1404, 284, -618], [-1183, 300, -490], [-1130, 313, -328], [-1133, 315, 0],
    [-1130, 313, 328], [-1183, 300, 490], [-1404, 284, 618]]
  add(resin, new T.TubeGeometry(new T.CatmullRomCurve3(sway.map(q => new T.Vector3(...q))), 21, 13, 8))
  for (const s of sides) {
    rail(coat, [[-1737, 227, 417, 84, 56], [-1620, 219, 429, 63, 63], [-1510, 219, 438, 87, 59],
      [-1431, 225, 435, 74, 49], [-1321, 221, 431, 80, 50], [-1160, 221, 405, 103, 63],
      [-1029, 226, 446, 62, 56]].map(([x, y, z, w, h]) => [x, y, z * s, w, h]))
    for (const [x, z] of [[-1719, 424], [-1048, 440]]) {
      pin(edge, [x, 253, s * z], 43, 68, 12)
      pin(rubber, [x, 269, s * z], 34, 108, 12)
      pin(steel, [x, 282, s * z], 12, 147)
      bolt(x, 209, s * z, 13)
    }
    rod(rubber, [-1132, 313, s * 287], [-1132, 313, s * 329], 20)
    for (const x of [-1696, -1460, -1135]) pin(coat, [x, 199, s * 487], 8, 76, 8, true)
    rail(seam, [[-1742, 229, s * 414, 40, 23], [-1696, 223, s * 487, 36, 21]])
    for (const x of [-1460, -1135]) rail(seam, [[x, 231, s * 417, 45, 23], [x, 224, s * 487, 38, 20]], true)
  }
  for (const s of sides) {
    select((s > 0 ? 'Left' : 'Right') + ' front control arm', [-.14, -.541, s * .804])
    const hub = -1412.5
    for (const x of [-1510, -1180]) {
      const bend = x > hub ? -1259 : -1490
      rail(coat, [[x, 241, s * 408, 65, 38], [bend, 223, s * 513, 74, 37],
        [-1420 + (x - hub) * .25, 206, s * 622, 71, 34], [hub, 203, s * 680, 49, 35]], true)
      pin(edge, [x, 262, s * 408], 41, 64)
      pin(rubber, [x, 262, s * 408], 33, 69)
      bolt(x, 228, s * 408, 14)
    }
    pin(coat, [hub, 226, s * 680], 28, 55)
    bolt(hub, 199, s * 680, 12)
  }
}

// The front-wheel-drive rear floor steps up behind the fixed bench,
// preserving space above the Y-pipe, independent links and crossmember.
function rear({ select, rail, pin, rod, bolt, sheet, add }) {
  select('Raised rear floor and spare wheel well', [.27, -.184, 0])
  for (const s of sides) {
    const pans = [[1012, 218, 609], [1085, 298, 577], [1172, 391, 558],
      [1261, 398, 555], [1338, 398, 547], [1429, 398, 587],
      [1535, 398, 594], [1672, 398, 631], [1817, 398, 668],
      [2184, 398, 667], [2340, 398, 543]]
    sheet(shell, pans.map(([x, y, outer]) => {
      const bump = x === 1012 ? 25 : 0
      return [[0, y + bump], [102, y + bump], [119, y],
        [outer * .43, y], [outer * .56, y], [outer * .62, y - 6],
        [outer * .77, y - 6], [outer * .80, y], [outer, y]].map(([z, h]) => [x, h, z * s])
    }))
    rail(seam, [[913, 190, 546, 88, 28], [997, 183, 555, 106, 35],
      [1085, 261, 524, 92, 51], [1191, 336, 476, 97, 54], [1275, 354, 454, 81, 44],
      [1371, 366, 420, 79, 32], [1547, 346, 423, 65, 52], [1705, 349, 402, 79, 49],
      [1791, 356, 345, 54, 42], [1982, 351, 340, 53, 47], [2313, 369, 387, 67, 29]]
      .map(([x, y, z, w, h]) => [x, y, z * s, w, h]))
  }
  const well = [[0, 273], [70, 273], [77, 266], [218, 266], [248, 272], [267, 295],
    [291, 372], [310, 394], [317, 398]]
  add(seam, new T.LatheGeometry(well.map(p => new T.Vector2(...p)), 28).translate(1977, 0, 0))
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    const point = r => [1977 + r * Math.cos(a), 266, r * Math.sin(a)]
    rod(shell, point(93), point(210), 5, 6)
  }
  pin(rubber, [1977, 271, 0], 36, 9, 16)
  bolt(1977, 267, 0)

  select('TRD rear floor crossmember No. 5', [.58, -.374, 0])
  rail(seam, [[2307, 352, -452, 52, 44], [2321, 334, -341, 55, 62],
    [2324, 302, -179, 49, 72], [2324, 301, 0, 49, 72],
    [2324, 302, 179, 49, 72], [2321, 334, 341, 55, 62], [2307, 352, 452, 52, 44]], true)
  for (const s of sides) for (const z of [139, 377]) bolt(2320, z > 300 ? 344 : 302, s * z)

  select('Rear subframe', [.37, -.596, 0])
  for (const s of sides) {
    rail(coat, [[1184, 273, 389, 101, 61], [1228, 279, 340, 101, 66],
      [1321, 280, 311, 86, 69], [1408, 305, 319, 84, 55], [1465, 317, 333, 71, 57],
      [1554, 309, 346, 69, 56], [1621, 313, 389, 80, 57]]
      .map(([x, y, z, w, h]) => [x, y, s * z, w, h]))
    for (const [x, z, y] of [[1184, 414, 274], [1611, 398, 299]]) {
      pin(edge, [x, y + 34, z * s], 44, 65)
      pin(rubber, [x, y + 34, z * s], 36, 78)
      pin(steel, [x, y + 34, z * s], 16, 86)
      bolt(x, y - 9, z * s, 12)
    }
    for (const dx of [-30, 30]) {
      const x = 1441 + dx
      rod(coat, [x, 340, s * 329], [x, 381, s * 329], 15, 7)
      rod(seam, [x - 6, 382, s * 329], [x + 6, 382, s * 329], 23, 10)
    }
  }
  rail(coat, [[1218, 270, -340, 78, 65], [1238, 267, -248, 76, 69],
    [1251, 250, -108, 96, 77], [1251, 250, 108, 96, 77],
    [1238, 267, 248, 76, 69], [1218, 270, 340, 78, 65]], true)
  rail(coat, [[1604, 303, -371, 84, 69], [1610, 302, -298, 81, 74],
    [1574, 291, -171, 84, 61], [1567, 285, 0, 80, 63],
    [1574, 291, 171, 84, 61], [1610, 302, 298, 81, 74], [1604, 303, 371, 84, 69]], true)

  select('Fixed rear seat V-brace', [.5, .391, 0])
  for (const s of sides) {
    const v = [[1301, 420, 17], [1312, 455, 78], [1440, 822, 481], [1470, 887, 541]]
    sheet(coat, v.map(([x, y, z]) => [[-16, 0], [-14, 5], [-14, 19], [14, 19],
      [14, 5], [16, 0], [16, -5], [0, -5], [-16, -5], [-16, 0]]
      .map(([u, h]) => [x + h, y + u, (z - u) * s])))
    rail(seam, [[1478, 866, s * 479, 56, 42], [1478, 866, s * 591, 56, 42]], true)
    for (const z of [505, 574]) rod(zinc, [1442, 886, s * z], [1451, 886, s * z], 10, 6)
  }
  rail(seam, [[1301, 397, -78, 59, 52], [1301, 397, 78, 59, 52]], true)
}

export function addChassis({ group }) {
  const kit = tooling(group)
  floor(kit)
  apron(kit)
  front(kit)
  rear(kit)
}
