// Camry TRD (XV70), modelled from the Toyota press photos and stock-body
// side and front elevations. The first coordinate in a drawing station is
// half-span, the second height and the third the relief off the cover (mm).
import * as T from 'three'

function sample(rows, x) {
  for (let i = 1; i < rows.length; i++) {
    const [x1, y1] = rows[i], [x0, y0] = rows[i - 1]
    if (x <= x1) return y0 + (y1 - y0) * Math.max(0, (x - x0) / (x1 - x0))
  }
  return rows.at(-1)[1]
}
const widths = [[165, 880], [270, 903], [550, 917], [720, 912], [815, 895]]
const depth = [[165, 2385], [188, 2411], [202, 2419], [220, 2422], [258, 2428],
  [388, 2430], [473, 2429], [509, 2431], [526, 2434], [548, 2432], [574, 2428],
  [624, 2418], [691, 2390], [711, 2374], [727, 2352], [747, 2317],
  [777, 2247], [805, 2156], [829, 2052], [845, 1940]]
const clamp = T.MathUtils.clamp
// Wrap the entire face around the bumper return. Relief blends from forward
// displacement to outboard displacement as the panel turns the corner.
function face(z, h, d = 0) {
  const a = Math.abs(z) / 920
  const edge = Math.min(a, 1)
  const f = Math.sqrt(Math.max(0, 1 - edge ** 3.55))
  const w = sample(widths, h)
  const blend = clamp((h - 725) / 120, 0, 1)
  const width = edge * (w - 3 * (1 - f) * f)
  const crown = 30 * Math.min(1, width / 800) ** 2
  // Hood spines run from the inner lamp corners to the matching creases
  // on the main stamping. Ease out at both ends to preserve the shut lines.
  const spine = width - (322 + 139 * blend)
  const ridge = 11 * Math.exp(-((spine / (spine < 0 ? 68 : 29)) ** 2)) -
    4 * Math.exp(-(((spine - 44) / 26) ** 2)) +
    5 * Math.exp(-(((width - 526 - 128 * blend) / 25) ** 2))
  const y = h - blend * crown + ridge * Math.sin(Math.PI * blend)
  const low = Math.min(1, 0.87 * edge ** 3)
  return [
    (-1940 - (sample(depth, h) - 1940) * f - d * Math.sqrt(1 - low * low)) * 0.001,
    y / 1000,
    Math.sign(z) * (sample(widths, y) * edge + d * low) * 0.001,
  ]
}

function mesh(group, material, geometry) {
  const obj = new T.Mesh(geometry, material)
  group.add(obj)
  return obj
}
function surface(group, mat, rows, flip = false) {
  const n = rows[0].length
  const g = new T.BufferGeometry()
  const vertices = new Float32Array(rows.flat(2))
  const indices = []
  for (let i = 1; i < rows.length; i++) for (let j = 1; j < n; j++) {
    const b = n * i + j
    indices.push(b - n - 1, b - n, b, b - n - 1, b, b - 1)
  }
  if (flip) indices.reverse()
  g.setAttribute('position', new T.BufferAttribute(vertices, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return mesh(group, mat, g)
}
const steps = (n, at) => Array.from({ length: n + 1 }, (_, i) => at(i / n))
function line(group, mat, points, radius, sides = 6) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
  const g = new T.TubeGeometry(path, Math.max(2, points.length - 1), radius * 0.001, sides)
  return mesh(group, mat, g)
}
// Horizontal ribs, blades and lens bands conform to the same curved skin.
// Rows are [z0, y0, d0, z1, y1, d1], either edge can sweep independently.
function loft(group, mat, s, rows, slices = 24) {
  return surface(group, mat, rows.map(([l, y, d, r, v, e]) =>
    steps(slices, t => face(s * (l + (r - l) * t), y + (v - y) * t, d + (e - d) * t))), s < 0)
}
function ribbon(group, mat, s, rows) {
  // Vertical stations [span, bottom, top, bottom relief, top relief].
  const path = (t, extra) => rows.map(([z, y, h, d, e = d]) =>
    face(s * z, y + (h - y) * t, d + (e - d) * t + extra))
  return surface(group, mat, [path(0, 0), path(0.49, 0.9), path(1, 0)], s < 0)
}

const hoodStations = [[727, 566], [747, 619], [777, 660], [805, 683], [815, 690],
  [829, 698], [845, 687 * 920 / 895]]
const centerRow = (h, w) => steps(54, t => face(w * (2 * t - 1), h))

// The entire leading edge opens with the hood. The shoulders either side
// remain on the fenders. Each uses the same vertices at the shut lines.
export function addHoodTip(bonnet, m) {
  const top = hoodStations.map(([h, w]) => centerRow(h, w))
  const lip = points => surface(bonnet, m.paint, [points, points.map(([x, y, z]) => [x, y - .011, z])])
  surface(bonnet, m.paint, top)
  surface(bonnet, m.black, top.map(row => row.map(([x, y, z]) => [x, y - .011, z])), true)
  lip(top[0])
  line(bonnet, m.rubber, top[0], 1.75)
  for (const i of [0, -1]) {
    const side = top.map(row => row.at(i))
    lip(side)
    line(bonnet, m.rubber, side, 1.65)
  }
}

const mouth = [[207, 712], [223, 718], [274, 660], [385, 530], [457, 443], [485, 408], [505, 370]]

// Y stations and left/right boundaries of the bumper insert pockets.
// The shoulder and the inboard side share vertices where each opening ends.
const curtainSlot = [[255, 742, 742], [262, 719, 754], [275, 705, 767],
  [346, 626, 801], [419, 554, 829], [457, 518, 840], [481, 501, 825],
  [487, 522, 780], [491, 609, 752], [494, 704, 704]]
const lampSlot = [[607, 462, 462], [611, 414, 556], [615, 385, 602],
  [620, 353, 641], [628, 340, 695], [642, 345, 749], [655, 357, 792],
  [669, 370, 824], [680, 384, 836], [694, 457, 847], [702, 537, 853],
  [712, 620, 863], [721, 697, 870], [735, 757, 880], [745, 805, 885],
  [759, 853, 888], [767, 879, 891], [771, 888, 888]]

function cover({ group, m }, shell) {
  // Molded cover (TRD 52119-0X952) with a through-opening for insert
  // 53102-06550. The upper and lower rails stay on the same part.
  const fascia = group('Sculpted front bumper cover', 'body', [-0.51, 0, 0])
  const levels = new Set([165, 270, 550, 720])
  for (const stations of [depth, mouth, hoodStations, curtainSlot, lampSlot]) {
    for (const [h] of stations) levels.add(h)
  }
  const ordered = [...levels].sort((a, b) => a - b)
  const rows = (lo, hi) => ordered.filter(h => h >= lo && h <= hi)
  const slot = [...curtainSlot, [510, 591, 591], [568, 490, 490], ...lampSlot]
  const right = slot.map(([h,, r]) => [h, r])
  for (const s of [-1, 1]) {
    // The headlamp sits between the detachable bumper and the wing.
    // Reuse the shell group so this extension stays with its fender when
    // the bumper drops away and when parts separate for inspection.
    const side = s > 0 ? 'Left' : 'Right'
    const fender = shell.group(side + ' front fender crown', 'body', [-.26, .27, s * .603])
    const wall = (part, from, to, inside, n) => {
      const panel = rows(from, to).map(h => {
        const a = inside(h), b = sample(slot, h)
        return steps(n, t => face(s * T.MathUtils.lerp(a, b, t), h))
      })
      surface(part, m.paint, panel, s < 0)
    }
    wall(fascia, 165, 207, () => 0, 14)
    wall(fascia, 207, 505, h => sample(mouth, h), 5)
    wall(fascia, 505, 727, () => 0, 18)
    wall(fender, 727, 845, h => sample(hoodStations, h), 8)
    // Inward bumper return beneath the shut line. Lap the radiator shroud
    // over the return just behind the hood latch, sealing the engine bay.
    const lip = steps(18, t => face(s * sample(slot, 727) * t, 727))
    const back = lip.map(([, , z]) => {
      const x = sample([[0, 2336], [270, 2324], [470, 2280], [672, 2196]], Math.abs(z) * 1000)
      return [-x / 1000, .697, z]
    })
    surface(fascia, m.black, [lip, back], s < 0)
    const shoulder = ordered.map(h => steps(10, t => {
      const z = T.MathUtils.lerp(sample(right, h), 920, Math.sin(Math.PI * t / 2))
      return face(s * z, h)
    }))
    const cut = ordered.indexOf(642)
    surface(fascia, m.paint, shoulder.slice(0, cut + 1), s < 0)
    surface(fender, m.paint, shoulder.slice(cut), s < 0)
    line(fender, m.rubber, shoulder[cut], 1.25)
    // Black flanges return behind the visible edges, including the two
    // headlamp mounting pockets and both outboard air curtains.
    function flange(part, edge, lo, hi) {
      const points = rows(lo, hi)
      surface(part, m.black, [0, -19].map(d => points.map(h => face(s * sample(edge, h), h, d))))
    }
    flange(fascia, mouth, 207, 505)
    flange(fascia, slot, 255, 494)
    flange(fascia, right, 255, 494)
    flange(fascia, slot, 607, 727)
    flange(fascia, right, 607, 642)
    flange(fender, slot, 727, 771)
    flange(fender, right, 642, 771)
  }
}

// A tapered intake behind the mesh.
// Side and lower returns converge on the radiator inlet in the engine bay.
function airDuct(throat) {
  // In a real intake both the radiator and the returns are occluded from
  // direct light. Keep studio reflections on the ribs, off this deep recess.
  const recess = new T.MeshBasicMaterial({ color: 0x06070a, side: T.DoubleSide })
  const inlet = (z, y, t) => {
    const [x, h, w] = face(z, y, 5)
    return [T.MathUtils.lerp(x, -2.247, t), h + (.36 - h) * .09 * t, w * (1 - .23 * t)]
  }
  // A dark recessed liner keeps the lattice legible over the bumper beam
  // when the camera skims the lip, including in bright studio lighting.
  loft(throat, recess, 1, mouth.map(([h, z]) => [-z, h, -10, z, h, -10]), 32)
  const sections = mouth.map(([h, z]) => steps(32, t => inlet(z * (2 * t - 1), h, 1)))
  surface(throat, recess, sections)
  for (const s of [-1, 1]) {
    surface(throat, recess, [0, 1].map(t => mouth.map(([h, z]) => inlet(s * z, h, t))), s < 0)
  }
  for (const i of [0, -1]) {
    const [h, z] = mouth.at(i)
    surface(throat, recess, [steps(32, t => inlet(z * (2 * t - 1), h, 0)), sections.at(i)], i === 0)
  }
}

const grilleRelief = y => sample([[204, 12], [250, 13], [433, 14], [504, 12]], y)
function grille({ group, m }) {
  const grille = group('TRD sport mesh grille', 'body', [-0.82, 0, 0])
  const throat = group('Lower grille air duct', 'body', [-0.66, -0.08, 0])
  airDuct(throat)
  // Alternating raked openings. Welded diagonal webs catch the light on
  // the upper return of every diamond. Batch the whole matrix in one mesh.
  const cells = [], web = [], junctions = new Map()
  const pitch = 16.5
  function junction(row, z) {
    const key = row * 2048 + z
    if (junctions.has(key)) return junctions.get(key)
    const index = cells.length
    const y = 207 + pitch * row
    const at = (dy, d) => face(z, y + dy, grilleRelief(y) + d)
    cells.push(at(-3.4, -6), at(-.8, 2), at(2.7, 2), at(4.5, -6))
    junctions.set(key, index)
    return index
  }
  for (let i = 0; i < 18; i++) {
    const y = 207 + pitch * i
    const zMax = sample(mouth, y)
    for (let j = -18; j < 19; j++) {
      const z = (j + (i % 2) / 2) * 42
      for (const dir of [-1, 1]) {
        const end = z + dir * 21
        if (Math.abs(z) + 3 > zMax || Math.abs(end) > sample(mouth, y + pitch)) continue
        const from = junction(i, z), to = junction(i + 1, end)
        for (let k = 0; k < 3; k++) {
          const a = from + k, b = to + k
          const edge = [a, b, b + 1, a, b + 1, a + 1]
          web.push(...(dir < 0 ? edge.reverse() : edge))
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(cells.flat(), 3))
  g.setIndex(web)
  g.computeVertexNormals()
  // Semi-gloss inner ribs keep the recessed grille dark under studio strips.
  mesh(grille, new T.MeshStandardMaterial({
    color: 0x17191d, roughness: .31, metalness: .42, envMapIntensity: .45, side: T.DoubleSide,
  }), g)
  for (const s of [-1, 1]) {
    // Gloss black diagonal cheek and its chamfered outside return.
    const flank = [[183, 664, 756], [201, 681, 765], [218, 695, 764], [235, 690, 752],
      [274, 642, 699], [341, 561, 621], [385, 511, 563], [433, 452, 506],
      [480, 396, 454], [497, 376, 431], [508, 354, 412], [517, 326, 392], [524, 338, 371]]
    loft(grille, m.gloss, s, flank.map(([h, l, r]) => [l, h, 14, r, h, 32]), 5)
    loft(grille, m.trim, s, flank.map(([h, l]) => [l - 9, h, 6, l + 2, h, 15]), 2)
    loft(grille, m.gloss, s, flank.map(([h,, r]) => [r, h, 32, r + 8, h, 2]), 2)
    // The painted diagonal shoulder tapers down to the splitter. Its
    // outward-facing return catches a continuous highlight beside the mesh.
    const cheek = [[238, 745, 749], [268, 711, 715], [341, 626, 630], [385, 572, 577],
      [433, 514, 525], [480, 461, 480], [508, 418, 482], [534, 385, 479], [552, 365, 462]]
    loft(grille, m.paint, s, cheek.map(([h, a, b]) => [a, h, 21, b, h, 2]), 5)
    loft(grille, m.paint, s, cheek.map(([h, a]) => [a - 3, h, 5, a, h, 21]), 2)
  }
  loft(grille, m.gloss, 1, [
    [-705, 178, 8, 705, 178, 8], [-712, 196, 17, 712, 196, 17],
    [-705, 206, 23, 705, 206, 23], [-688, 215, 16, 688, 215, 16],
  ], 48)
  loft(grille, m.gloss, 1, [[-379, 494, 10, 379, 494, 10], [-385, 503, 24, 385, 503, 24],
    [-393, 515, 26, 393, 515, 26], [-371, 524, 6, 371, 524, 6]])
  // Sculpt the descending black wings around the radar lens. The upper
  // brow sits well back from the rolled leading edge of the gloss-black V.
  const blade = [[0, 531, 674, 22, 17], [49, 541, 671, 26, 19], [77, 558, 670, 29, 19],
    [102, 574, 670, 31, 19], [164, 591, 673, 32, 15], [233, 607, 679, 33, 14],
    [302, 625, 692, 34, 12], [337, 637, 696, 31, 11], [377, 673, 698, 22, 9],
    [425, 694, 699, 14, 6]]
  for (const s of [-1, 1]) {
    ribbon(grille, m.gloss, s, blade)
    ribbon(grille, m.black, s, [[91, 578, 648, 25], [156, 597, 653, 28],
      [231, 620, 659, 31], [304, 643, 663, 30], [345, 661, 666, 26]])
    for (const rise of [0, 12]) {
      ribbon(grille, m.gloss, s, [[94, 619 + rise, 624 + rise, 29],
        [153, 625 + rise, 630 + rise, 32], [219, 640 + rise, 644 + rise, 34],
        [284, 653 + rise, 655 + rise, 30]])
    }
    // Metallic insert sweeps up from the radar surround towards each
    // headlamp. A separate lower bevel catches a line of reflected light.
    ribbon(grille, m.metal, s, [[83, 579, 596, 31], [156, 603, 619, 33],
      [231, 627, 642, 34], [304, 650, 661, 33], [346, 664, 670, 29], [374, 677, 678, 24]])
    ribbon(grille, m.chrome, s, [[83, 579, 583, 32], [156, 603, 607, 34],
      [231, 627, 631, 35], [304, 650, 653, 34], [348, 664, 666, 30]])
    ribbon(grille, m.gloss, s, blade.map(([z, y,, d]) => [z, y - 5, y + 10, d - 12, d + 2]))
    line(grille, m.gloss, blade.map(([z, y,, d]) => face(z * s, y + 7, d + 2)), 3.5)
    // Painted spear between the dark upper grille and the trapezoidal
    // inlet. Pull its shoulder forward and turn it back into the V.
    const wedge = [[0, 520, 529, 23, 10], [51, 521, 537, 25, 14], [79, 521, 553, 26, 14],
      [104, 522, 570, 28, 17], [164, 522, 587, 30, 19], [233, 523, 603, 31, 20],
      [302, 524, 620, 30, 20], [338, 527, 627, 29, 15], [370, 534, 610, 28, 11],
      [414, 550, 603, 22, 8], [470, 569, 598, 10, 3], [513, 577, 592, 4, 1],
      [558, 585, 586, 0, 0]]
    ribbon(grille, m.paint, s, wedge)
    ribbon(grille, m.paint, s, wedge.map(([z, y,, d]) => [z, y - 8, y + 1, 5, d]))
  }
}

function badge({ group, m }) {
  const mark = group('Blackout radar emblem', 'body', [-0.99, 0.17, 0])
  const center = [-2.442, .612, 0]
  const backing = mesh(mark, m.gloss, new T.SphereGeometry(1, 32, 12))
  backing.scale.set(.015, .067, .096)
  backing.position.set(...center)
  // The Toyota ovals aren't lengths of round wire. Form a tapered relief
  // between inner and outer ellipses over the same shallow convex dome.
  const dome = (z, y) => 16 - 6 * ((z / 96) ** 2 + (y / 67) ** 2)
  function band(mat, outer, inner, lift = 0) {
    function section(t, bevel) {
      const [w, h, dy] = outer.map((x, i) => T.MathUtils.lerp(x, inner[i], t))
      return steps(36, u => {
        const a = Math.PI * 2 * u
        const z = w * Math.cos(a), y = h * Math.sin(a) + dy
        return [center[0] - (dome(z, y) + lift + bevel) / 1000,
          center[1] + y / 1000, z / 1000]
      })
    }
    surface(mark, mat, [section(0, 0), section(.18, 2), section(.68, 2.4), section(1, .2)])
  }
  band(m.trim, [96, 67, 0], [92, 63, 0])
  band(m.chrome, [85, 56.5, 0], [78, 50.5, .7])
  band(m.chrome, [61, 24.5, 28], [51.5, 17.2, 31], .7)
  band(m.chrome, [22.5, 51.5, 0], [12.3, 42.4, -2], 1.4)
}

function outlets({ group, m }, s, side) {
  const vent = group(side + ' bumper air curtain', 'body', [-0.74, 0, 0.19 * s])
  // Deep outboard scoops taper back above the side of the lip.
  const opening = [[240, 733, 746], [256, 712, 759], [279, 685, 782], [342, 615, 812],
    [410, 549, 839], [453, 509, 855], [483, 480, 860], [500, 470, 847],
    [511, 557, 830], [519, 716, 807], [524, 769, 781]]
  // Sculpt a real recessed cavity: its outer return wraps aft towards the
  // wheel. The perimeter and vanes meet on a common curved section.
  loft(vent, m.black, s, opening.map(([h, l, r]) => [l, h, 2, r, h, 2]), 20)
  loft(vent, m.gloss, s, opening.map(([h, l]) => [l - 6, h, 4, l + 12, h, 21]), 3)
  loft(vent, m.trim, s, opening.map(([h, l]) => [l + 12, h, 21, l + 20, h, 3]), 2)
  loft(vent, m.gloss, s, opening.map(([h,, r]) => [r - 18, h, 5, r + 1, h, 19]), 3)
  loft(vent, m.gloss, s, opening.map(([h,, r]) => [r + 1, h, 19, r + 11, h, 1]), 2)
  for (const [a, b, y] of [[676, 764, 303], [635, 786, 345], [594, 802, 388],
    [551, 820, 432], [504, 837, 475]]) {
    loft(vent, m.gloss, s, [[a, y - 3, 4, b, y - 30, 4], [a - 4, y + 1, 14, b, y - 15, 16],
      [a - 8, y + 7, 18, b, y - 8, 18], [a - 12, y + 12, 4, b, y + 1, 4]], 10)
    loft(vent, m.trim, s, [[a, y + 4, 18, b - 3, y - 11, 19],
      [a - 6, y + 7, 18, b - 3, y - 8, 19]], 10)
  }
  // The surrounding character line runs to the wheel arch.
  ribbon(vent, m.gloss, s, [[470,480,506,23], [507,492,507,22],
    [608,486,516,24], [713,481,522,25], [785,470,526,24], [827,472,527,19], [865,519,529,5]])
  ribbon(vent, m.trim, s, [[500,502,506,24], [636,509,513,26],
    [760,512,518,26], [805,511,517,22], [852,519,525,11]])
  loft(vent, m.paint, s, [[453, 523, 0, 837, 544, 0], [434, 541, 13, 869, 560, 11],
    [426, 548, 17, 881, 569, 14], [410, 569, 1, 912, 600, 0]])
}

function housing(lamp, m, s) {
  // Span, lower edge, brow. The upper tip sweeps onto the fender.
  const wing = [[324, 621, 628], [344, 610, 655], [380, 602, 687], [441, 599, 700],
    [520, 598, 712], [597, 602, 722], [681, 611, 735], [748, 624, 747],
    [803, 643, 759], [842, 667, 770], [871, 700, 777], [890, 730, 781],
    [902, 760, 782], [906, 778, 783]]
  const shape = (dz, lower, upper, depth) => wing.map(([z, y, h]) => {
    const trim = Math.min((h - y) * 0.4, lower)
    return [z + dz, y + trim, h - Math.min(upper, trim), depth]
  })
  // The dark molded casing has a deep inboard end and a shallow swept
  // tip so the complete lamp lifts out of its pocket during a swap.
  const edge = (z, h, t) => {
    const [x, y, w] = face(s * z, h, 9)
    const depth = Math.min(-1.96 - x, .1346) * t
    return [x + depth, y + (.66 - y) * .1 * t, w * (1 - .05 * t)]
  }
  for (const i of [1, 2]) {
    const rim = t => wing.map(p => edge(p[0], p[i], t))
    surface(lamp, m.black, [rim(0), rim(1)], (s < 0) !== (i === 1))
  }
  const casing = [1, 2].map(i => wing.map(p => edge(p[0], p[i], 1)))
  surface(lamp, m.black, casing, s > 0)
  for (const i of [0, -1]) {
    const [z, y, h] = wing.at(i)
    surface(lamp, m.black, [0, 1].map(t => [edge(z, y, t), edge(z, h, t)]))
  }
  ribbon(lamp, m.black, s, shape(0, 0, 0, 9))
  ribbon(lamp, m.trim, s, shape(0, 6, 7, 14))
  ribbon(lamp, m.black, s, shape(-1, 14, 13, 17))
  return wing
}

// Wrap a clear outer polycarbonate cover over the projector and reflectors.
// The center bows out from the black gasket, with a narrow rolled perimeter.
function clearLens(lamp, lens, s, wing) {
  const row = v => wing.map(([z, bottom, top]) => {
    const bow = Math.sin(Math.PI * v) ** .72
    const depth = sample([[324, 2], [380, 20], [481, 29], [596, 53],
      [672, 40], [766, 24], [853, 19], [906, 3]], z)
    return face(s * z, T.MathUtils.lerp(bottom, top, v), 11 + depth * bow)
  })
  surface(lamp, lens, [0, .045, .15, .32, .50, .68, .85, .955, 1].map(row), s < 0)
}

function headlamp({ group, m }, s, side, lens) {
  const lamp = group(side + ' swept headlight', 'frontLamps', [-0.51, 0.19, 0.37 * s])
  const wing = housing(lamp, m, s)
  clearLens(lamp, lens, s, wing)
  // Continuous polished return below the light and the upper DRL brow.
  const lower = wing.slice(0,-3).map(([z,y]) => face(s*z,y+7,15))
  line(lamp, m.chrome, lower, 2)
  const brow = [[343, 633, 638, 22], [366, 655, 665, 23], [389, 665, 679, 23],
    [447, 677, 690, 24], [514, 685, 698, 25], [607, 696, 707, 24], [699, 710, 720, 23],
    [761, 723, 731, 20], [800, 734, 740, 17], [831, 746, 748, 14]]
  ribbon(lamp, m.chrome, s, brow.map(([z, y, h, d]) => [z, y - 4, h + 5, d - 3]))
  ribbon(lamp, m.led, s, brow)
  // An asymmetric stepped high-beam reflector beside the main barrel.
  // Adjacent flutes share their edges but have different facet normals.
  const flutes = [[350, 621, 635], [365, 619, 646], [386, 617, 657], [411, 615, 665],
    [435, 614, 667], [461, 614, 670], [484, 615, 673], [505, 615, 676], [526, 617, 676]]
  ribbon(lamp, m.trim, s, flutes.map(([z, y, h]) => [z, y, h, 22]))
  for (let i = 1; i < flutes.length; i++) {
    const [a, b, c] = flutes[i - 1], [z, y, h] = flutes[i]
    const cut = y + (h - y) * (.5 + .11 * Math.sin(i * .8))
    ribbon(lamp, m.metal, s, [[a + 1, b + 5, c - 5, 24, 29],
      [z - 8, y + 5, h - 5, 26, 30], [z - 5, y + 5, h - 5, 29, 25]])
    ribbon(lamp, m.gloss, s, [[z - 5, y + 3, h - 3, 30], [z, y + 5, h - 5, 25]])
    ribbon(lamp, m.chrome, s, [[a, b + 7, cut + 3, 26, 28],
      [z - 10, y + 8, cut, 30, 31], [z - 5, y + 8, cut - 5, 31, 30]])
  }
  const returnLine = [[355, 619], [398, 610], [460, 609], [520, 610], [606, 616],
    [667, 625], [718, 641], [756, 671]]
  ribbon(lamp, m.chrome, s, returnLine.map(([z, y]) => [z, y - 2, y + 8, 24, 28]))
  line(lamp, m.led, returnLine.map(([z, y]) => face(s * z, y + 3, 29)), 2.8)
  // The cast projector bezel extends down into the polished lower sweep.
  ribbon(lamp, m.trim, s, [[501, 619, 624, 28], [526, 620, 650, 29],
    [543, 621, 671, 30], [564, 623, 686, 27], [601, 625, 691, 22], [655, 635, 680, 23],
    [691, 646, 654, 26]])
  // Circular lens, barrel, adjustment rings and glass highlights.
  const pupil = group(side + ' bi-LED projector', 'frontLamps', [-0.73, 0.24, 0.39 * s])
  const pos = new T.Vector3(...face(s * 597, 663, 14))
  const direction = new T.Vector3(-1, .085, .30 * s).normalize()
  function eye(mat, g, d) {
    const lens = mesh(pupil, mat, g)
    lens.position.copy(pos).addScaledVector(direction, d/1000)
    lens.quaternion.setFromUnitVectors(new T.Vector3(0,0,1), direction)
    return lens
  }
  eye(m.gloss, new T.CylinderGeometry(.041, .047, .033, 28).rotateX(Math.PI / 2), 1)
  const rings = [[m.metal, 41, 17, 2.2], [m.gloss, 36, 21, 3.7],
    [m.chrome, 30, 22, 1.6], [m.trim, 26, 23, 2.4]]
  for (const [material, radius, depth, wall] of rings) {
    eye(material, new T.TorusGeometry(radius / 1000, wall / 1000, 5, 28), depth)
  }
  eye(m.mirror, new T.SphereGeometry(.024, 20, 10), 20).scale.z = .54
  eye(m.led, new T.SphereGeometry(.016, 18, 8), 29).scale.z = .38
  ribbon(lamp, m.chrome, s, [[666,646,686,21],[699,651,689,23],[733,665,697,24],
    [765,683,706,23],[797,701,714,24],[817,716,719,19]])
  ribbon(lamp, m.black, s, [[676,650,683,24],[700,658,687,26],[734,671,694,27],[769,696,703,26]])
  for (let i=0; i<5; i++) {
    const z = 680 + 12*i
    ribbon(lamp, m.metal, s, [[z,655+i*4,682+i*2,29], [z+6,656+i*4,683+i*2,28]])
  }
  // Swept amber reflector inside a polished chamfer, with five prisms.
  const reflector = [[781, 661, 664, 22], [807, 672, 694, 23], [829, 684, 718, 24],
    [847, 700, 734, 21], [865, 719, 746, 18], [880, 742, 758, 15], [888, 756, 759, 13]]
  ribbon(lamp, m.chrome, s, reflector.map(([z, y, h, d]) => [z, y - 3, h + 3, d - 2]))
  ribbon(lamp, m.amber, s, reflector)
  for (const z of [828,837,846,855,864]) {
    const y = 689 + 1.03 * (z - 828)
    const relief = 25 - (z - 828) * .14
    line(lamp, m.amber, [face(z*s,y,relief), face((z+4)*s,y+24,relief)], 1.8)
  }
}

// Smoked three-projector housings follow the same XV70 mounting contour.
// Keep show lighting separate from both the factory LEDs and the taillights.
function showFinishes() {
  function light(color, emissive, strength) {
    const material = new T.MeshStandardMaterial({
      color, emissive, emissiveIntensity: 0, roughness: 0.31, metalness: 0.14,
      toneMapped: false, side: T.DoubleSide,
    })
    material.userData.glow = strength
    return material
  }
  return {
    red: light(0x60030a, 0xff0011, 1.2),
    halo: light(0x2c090f, 0xff0711, 0.5),
    amber: light(0x8c3c03, 0xff7702, 1.35),
    white: light(0x505962, 0xbbecff, 1.12),
    porcelain: light(0x606578, 0xe6eeff, 1.45),
    ice: light(0x101c49, 0x4273ff, 1.24),
    reflector: new T.MeshStandardMaterial({ color: 0xb76818, roughness: .33, side: T.DoubleSide }),
  }
}

function amberHeadlamp({ group, m }, s, side, light) {
  const lamp = group(side + ' smoked triple projectors', 'amberFront', [-0.51, 0.19, 0.37 * s])
  housing(lamp, m, s)
  // The lower light pipe turns up at the inner corner, fading to a point
  // over the fender. A narrow shell around it is visible with lights off.
  const drl = [[340,631,635,31], [356,622,645,31], [377,616,666,30],
    [389,614,675,29], [390,614,651,30], [399,613,640,30], [411,613,633,30],
    [462,613,632,29], [520,614,634,28], [592,620,639,27], [670,629,648,26],
    [734,640,659,25], [786,654,675,23], [827,674,694,22],
    [854,698,717,20], [871,722,735,18], [883,744,750,16], [890,758,760,14]]
  ribbon(lamp, m.gloss, s, drl.map(([z, y, h, d]) => [z, y - 4, h + 4, d - 3]))
  ribbon(lamp, light.amber, s, drl)
  // Contoured black barrels, red lens rings and a convex illuminated core.
  for (const [z, y] of [[473, 664], [576, 673], [676, 685]]) {
    const center = new T.Vector3(...face(s * z, y, 17))
    const aim = new T.Vector3(-1, 0.11, s * (z - 380) / 800).normalize()
    function add(material, geometry, offset) {
      const part = mesh(lamp, material, geometry)
      part.position.copy(center).addScaledVector(aim, offset / 1000)
      part.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), aim)
      return part
    }
    add(m.gloss, new T.CylinderGeometry(.032, .035, .031, 20).rotateX(Math.PI / 2), -2)
    add(m.trim, new T.TorusGeometry(.029, .0023, 4, 20), 14)
    add(light.halo, new T.TorusGeometry(.024, .0027, 4, 20), 15)
    add(light.red, new T.SphereGeometry(.020, 16, 8), 14).scale.z = .45
  }
  // Paired amber grille inserts recessed between the lower mesh surround.
  const bars = group(side + ' grille marker LEDs', 'amberFront', [-0.95, -0.09, 0.08 * s])
  // A curved diffuser sits proud of the lattice. Its amber return remains
  // visible in the three-quarter view even as the optical face foreshortens.
  bars.userData.fascia = true
  for (const [z, y] of [[485, 243], [433, 284]]) {
    const bar = [[z, y - 4, y + 4, 28], [z + 6, y - 11, y + 11, 30],
      [z + 53, y - 11, y + 11, 31], [z + 98, y - 11, y + 11, 31],
      [z + 122, y - 11, y + 11, 30], [z + 129, y - 4, y + 4, 28]]
    ribbon(bars, m.gloss, s, bar.map(([a, b, c]) => [a, b - 6, c + 6, 21]))
    ribbon(bars, light.amber, s, bar)
    const outer = [...bar, ...bar.slice().reverse(), bar[0]]
    surface(bars, light.amber, [0, 1].map(t => outer.map(([a, b, c, d], i) =>
      face(s * a, i < bar.length || i === outer.length - 1 ? b : c, t ? d : 21))))
  }
}

// Close the small convex pupil without triangulating a zero-radius ring.
function pupil(group, mat, rim, center) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([center, ...rim].flat(), 3))
  g.setIndex(Array.from({ length: rim.length - 1 }, (_, i) => [0, i + 1, i + 2]).flat())
  g.computeVertexNormals()
  mesh(group, mat, g)
}

function aftermarketCover(lamp, m, lens, s) {
  const wing = housing(lamp, m, s)
  // A rolled rim leaves the perimeter gasket visible. The new cover has
  // a flatter optical face than the original single-projector dome.
  return surface(lamp, lens, [[0, 10], [.035, 19], [.14, 34], [.25, 38], [.52, 42],
    [.73, 39], [.9, 34], [.97, 22], [1, 10]].map(([v, d]) => wing.map(([z, lo, hi]) =>
    face(s * z, T.MathUtils.lerp(lo, hi, v), 10 + (d - 10) * Math.min(1, (hi - lo) / 66)))), s < 0)
}

// XV70 quad-beam units. Four separate hooked light guides sit under the
// projector bezels. The three thin outboard blades turn onto the fender.
// https://www.kravenmotorsports.com/products/2018-2024-camry-8-lens-quad-beam-led-headlights
function quadHeadlamp({ group, m }, s, side, light, lens) {
  const lamp = group(side + ' smoked quad projectors', 'showFront', [-.51, .19, s * .37])
  aftermarketCover(lamp, m, lens, s)
  // Projector sockets follow the swept section. The physical lens, trim
  // and dished bezel stay dark while only the polycarbonate guides light.
  for (const [start, h, rise, width] of [[408, 621, 51, 58], [502, 625, 54, 60],
    [596, 635, 55, 59], [689, 650, 55, 58]]) {
    const center = start + 30
    const socket = (scale, depth) => steps(16, t => {
      const a = 2 * Math.PI * t
      const curve = u => Math.sign(u) * Math.abs(u) ** .72
      const z = curve(Math.cos(a)), y = curve(Math.sin(a))
      return face(s * (center + (z * 27 + y * 5) * scale), h + 37 + y * 21 * scale, depth)
    })
    surface(lamp, m.trim, [socket(1.14, 18), socket(1, 24), socket(.81, 24), socket(.76, 19)])
    surface(lamp, m.gloss, [socket(.76, 19), socket(.69, 23), socket(.48, 26), socket(.22, 27.6)])
    pupil(lamp, m.gloss, socket(.22, 27.6), face(s * center, h + 37, 28))
    const end = start + width
    // Explicit inner and outer edges keep the knee sharp and the channel
    // a consistent thickness as it turns up around the lens.
    const profile = [[start, h + 2, start + 2, h + 11],
      [start + 5, h, start + 6, h + 13], [end - 9, h + 1, end - 10, h + 14],
      [end + 2, h + 2, end - 6, h + 15], [end + 6, h + 6, end - 5, h + 17],
      [end + 20, h + rise, end + 8, h + rise + 1],
      [end + 18, h + rise + 3, end + 10, h + rise + 4]]
    const strip = (t, d) => profile.map(([a, b, c, e]) =>
      face(s * T.MathUtils.lerp(a, c, t), T.MathUtils.lerp(b, e, t), d))
    surface(lamp, m.gloss, [strip(-.25, 17), strip(-.23, 25), strip(1.23, 25), strip(1.25, 17)])
    surface(lamp, light.white, [strip(0, 25), strip(.1, 29), strip(.9, 29), strip(1, 25)])
  }
  for (const [z, y, top] of [[782, 667, 732], [806, 676, 740], [830, 693, 751]]) {
    const slash = [[z, y, 24, z + 6, y + 3, 24], [z + 2, y + 4, 27, z + 10, y + 7, 27],
      [z + 24, top - 4, 27, z + 32, top - 2, 27], [z + 27, top, 24, z + 31, top, 24]]
    loft(lamp, light.white, s, slash, 2)
  }
}

const tripleCenters = [[470, 659], [574, 668], [678, 681]]

// Light scattered by the molded outer lens. A small shared emission mask
// keeps the soft blue reflection inside the clear shell, including when
// either housing is removed. No fullscreen effect or extra draw calls.
function tripleCover(lens) {
  const w = 128, h = 48
  const data = new Uint8Array(w * h * 4)
  for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) {
    const u = 320 + (col + .5) * 600 / w
    const v = 590 + (row + .5) * 200 / h
    let glow = 0
    for (const [z, y] of tripleCenters) {
      const r = ((u - z) / 47) ** 2 + ((v - y) / 27) ** 2
      glow += .73 * Math.exp(-r) + .29 * Math.exp(-r * .29)
    }
    const i = (row * w + col) * 4
    data[i] = data[i + 1] = data[i + 2] = Math.round(255 * Math.min(glow, 1))
    data[i + 3] = 255
  }
  const cover = lens.clone()
  cover.emissiveMap = new T.DataTexture(data, w, h)
  cover.emissiveMap.minFilter = cover.emissiveMap.magFilter = T.LinearFilter
  cover.emissiveMap.needsUpdate = true
  cover.emissive.set(0x2676ff)
  cover.toneMapped = false
  cover.userData.glow = 5.5
  return cover
}

// Lexus-style XV70 triple beam. The lower guide doubles back at the
// grille to form a single pointed check and a tapered brow.
// https://hwlmps.com/products/hwlmps-for-2018-2022-camry-full-led-trible-beam-headlights-lexus-style
function lexusHeadlamp({ group, m }, s, side, light, lens) {
  const lamp = group(side + ' Lexus triple beams', 'lexusFront', [-.51, .19, s * .37])
  const cover = aftermarketCover(lamp, m, lens, s)
  const coords = cover.geometry.attributes.position
  const uv = new T.BufferAttribute(new Float32Array(coords.count * 2), 2)
  for (let i = 0; i < coords.count; i++) {
    uv.setXY(i, (Math.abs(coords.getZ(i)) - .32) / .60, (coords.getY(i) - .59) / .20)
  }
  cover.geometry.setAttribute('uv', uv)
  // Follow both edges of the diffuser around the knee to avoid a rounded
  // tube joint or two intersecting strips at the sharp inner corner.
  const guide = [
    [835, 687, 23, 836, 689, 23], [805, 665, 25, 811, 676, 25],
    [748, 644, 26, 748, 660, 26], [680, 630, 26, 680, 649, 26],
    [596, 619, 26, 596, 639, 26], [520, 614, 26, 520, 635, 26],
    [442, 614, 26, 445, 635, 26], [379, 618, 26, 422, 635, 26],
    [334, 621, 19, 402, 636, 26], [358, 648, 23, 398, 641, 26],
    [385, 676, 23, 393, 663, 25], [442, 689, 24, 442, 676, 25],
    [520, 700, 24, 520, 688, 25], [597, 710, 24, 597, 698, 25],
    [681, 722, 23, 681, 711, 25], [748, 734, 23, 748, 724, 24],
    [803, 745, 22, 803, 737, 24], [840, 754, 22, 840, 748, 22],
    [869, 761, 18, 869, 759, 18],
  ]
  loft(lamp, light.porcelain, s, guide, 3)

  // Nested octagonal rims, a recessed blue lens and a convex white core.
  const facets = [[-1,-.63], [-.8,-1], [.8,-1], [1,-.63], [1,.7],
    [.81,1], [-.81,1], [-1,.7], [-1,-.63]]
  for (const [z,h] of tripleCenters) {
    const ring = (r, d) => facets.map(([x,y]) =>
      face(s * (z + (39*x + 6*y)*r), h + (21*y + 3*x)*r, d))
    surface(lamp, m.gloss, [ring(1.24, 17), ring(1.12, 26), ring(.75, 26)])
    surface(lamp, m.chrome, [ring(1.05, 27), ring(.91, 30), ring(.76, 21)])
    surface(lamp, light.ice, [ring(.76, 21), ring(.61, 27), ring(.45, 29)])
    pupil(lamp, light.porcelain, ring(.45, 29), face(s * z, h, 31))
    ribbon(lamp, light.porcelain, s, [[z - 28, h + 8, h + 9, 31],
      [z - 21, h + 13, h + 17, 31], [z - 7, h + 17, h + 18, 31]])
  }
  // Smoked outboard reflector with a passive amber edge.
  ribbon(lamp, m.trim, s, [[737,668,671,22], [779,673,710,24],
    [820,688,733,24], [847,705,741,22], [874,738,750,20], [881,749,752,18]])
  for (const [z, y, h] of [[780,678,702], [798,684,716], [816,691,725], [834,701,732]]) {
    ribbon(lamp, m.gloss, s, [[z, y, h, 27], [z + 8, y + 4, h + 5, 27]])
  }
  ribbon(lamp, light.reflector, s, [[852,711,716,26], [862,723,740,25],
    [875,741,748,21], [881,750,751,19]])
}

function fogInsert({ group, m }, s, side) {
  const pod = group(side + ' corner duct and fog lens', 'fogPods', [-.95, -.09, s * .25])
  pod.userData.fascia = true
  // Louvered gloss insert wraps back to the outboard lip. The small
  // circular fog lens is recessed in its own dark, beveled lower pod.
  const rim = [[641, 347, 351], [689, 294, 370], [718, 264, 369],
    [744, 255, 367], [776, 277, 361], [800, 315, 352], [813, 342, 345]]
  ribbon(pod, m.gloss, s, rim.map(([z, y, h]) => [z, y, h, 24, 22]))
  for (const edge of [1, 2]) {
    surface(pod, m.black, [3, edge === 1 ? 24 : 22].map(d => rim.map(p => face(s * p[0], p[edge], d))))
  }
  const bezel = (radius, d) => steps(20, u => {
    const a = Math.PI * 2 * u
    return face(s * (737 + Math.cos(a) * radius), 319 + Math.sin(a) * radius, d)
  })
  surface(pod, m.trim, [bezel(39, 23), bezel(34, 33), bezel(30, 32), bezel(28, 26)])
  surface(pod, m.gloss, [bezel(28, 26), bezel(22, 29), bezel(12, 31)])
  pupil(pod, m.gloss, bezel(12, 31), face(s * 737, 319, 32))
  line(pod, m.trim, [face(s * 723, 331, 31), face(s * 737, 337, 31), face(s * 749, 333, 31)], 1.75)
}

function spoiler({ group, m }) {
  const lip = group('TRD front splitter', 'aero', [-0.7, -0.37, 0])
  const finish = m.red.clone()
  finish.userData.splitterStripe = true
  const stripe = group('TRD splitter trim', 'aero', [-0.86, -0.43, 0])
  // Camry TRD stepped black split lip. The inboard bridge sits higher
  // than the two end pads. A thin red bead runs around each return.
  for (const s of [-1, 1]) {
    const path = [[0,163,47.07], [205,163,47],[277,163,47],[349,158,46],[415,148,47],
      [506,140,48],[603,138,55],[694,138,63],[738,139,66],
      [792,143,65],[834,149,63],[862,156,47],[880,163,37],
      [897,169,28],[909,171,16],[916,170,10],[920,165,5]]
    function edge(z,h,d) {
      const [x,,w]=face(s*z,210,0)
      const a = z / 920
      return [x-d/1000 * Math.sqrt(Math.max(0, 1 - a ** 5)), h/1000, w+s*d/1000 * a ** 2]
    }
    const loop = [[-36,0],[-14,-4],[-4,-2],[0,0],[0,9],[-3,19],[-25,35],[-56,40],[-75,36]]
    surface(lip, m.gloss, loop.map(([d,y]) => path.map(([z,h,u]) =>
      edge(z,h+y,u+d))), s<0)
    surface(lip, m.trim, [path.map(([z,h,u]) => edge(z,h,u-36)),
      path.map(([z,h,u]) => edge(z,h+36,u-75))], s>0)
    ribbon(lip, m.gloss, s, [[325,173,184,24],[493,157,191,26],
      [644,150,198,24],[720,151,242,23],[778,155,254,28],[835,164,268,30],
      [865,168,275,18],[877,173,256,14],[897,176,209,10],[915,171,180,3]])
    line(stripe, finish, path.map(([z,h,u]) => edge(z,h+10,u+0.5)), 4.1, 8)
  }
}

function canards({ group, m }, s, side) {
  const fins = group(side + ' gloss black canards', 'canards', [-0.63,-0.18,s*0.57])
  // Two curved blades seated on the bumper cheeks, with an outer lip.
  for (const [start,y,height,span] of [[760,295,80,149],[826,394,66,85]]) {
    const path = (u, dz = 0) => steps(20, t => {
      const z = s * (start + span * t)
      const sweep = Math.sin(Math.PI * t) ** 0.74
      return face(z,y + height * t ** 1.6 + u * 16 * t + dz,
        1 + u * (sweep * 71 + 7) + (1 - u) * (12 * (1 - t)))
    })
    surface(fins, m.gloss, [path(0),path(0.5,3),path(1,7),path(1,1),path(0,-6)], s<0)
    surface(fins, m.gloss, [path(0,-10),path(0,13)], s<0)
    for(const t of [0.18,0.84]) {
      const [x,h,z] = face(s*(start+span*t),y+height*t**1.6 + 7, 4+(1-t)*12)
      mesh(fins,m.trim,new T.SphereGeometry(0.0045,8,6)).position.set(x,h,z)
    }
  }
}

// Reference vehicles: Toyota's 2022 Camry press kit and the factory
// Wind Chill Pearl TRD shown in Autotrader's 2022 trim comparison.
export function addNose(k) {
  // One removable nose assembly for the light swap. The lamps themselves
  // stay on the chassis until the bumper has been unseated.
  const nose = {
    m: k.m,
    group(name, section, offset) {
      const part = k.group(name, section, offset)
      part.userData.fascia = true
      return part
    },
  }
  cover(nose, k)
  grille(nose)
  badge(nose)
  spoiler(nose)
  const light = showFinishes()
  const lens = new T.MeshStandardMaterial({
    color: 0x334551, metalness: .22, roughness: .08, side: T.DoubleSide,
    transparent: true, opacity: .145, depthWrite: false, envMapIntensity: 1.65,
  })
  const tripleLens = tripleCover(lens)
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'Right' : 'Left'
    outlets(nose, s, side)
    headlamp(k, s, side, lens)
    amberHeadlamp(k, s, side, light)
    quadHeadlamp(k, s, side, light, lens)
    lexusHeadlamp(k, s, side, light, tripleLens)
    fogInsert(k, s, side)
    canards(nose, s, side)
  }
}
