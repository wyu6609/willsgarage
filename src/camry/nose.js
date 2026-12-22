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
  const ridge = 4.5 * Math.exp(-(((width - 467) / 23) ** 2)) +
    3 * Math.exp(-(((width - 671) / 16) ** 2))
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

const mouth = [[207, 702], [223, 692], [274, 628], [385, 494], [457, 405], [485, 371], [505, 351]]

// Y stations and left/right boundaries of the bumper insert pockets.
// The shoulder and the inboard side share vertices where each opening ends.
const curtainSlot = [[255, 712, 712], [262, 683, 745], [275, 666, 765],
  [346, 582, 797], [419, 523, 811], [457, 500, 809], [481, 484, 796],
  [487, 493, 763], [491, 567, 675], [494, 608, 608]]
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
  const pitch = 19.8
  function junction(row, z) {
    const key = row * 2048 + z
    if (junctions.has(key)) return junctions.get(key)
    const index = cells.length
    const y = 207 + pitch * row
    const at = (dy, d) => face(z, y + dy, grilleRelief(y) + d)
    cells.push(at(-4.4, -5), at(-.6, 2), at(3, 2), at(5.4, -5))
    junctions.set(key, index)
    return index
  }
  for (let i = 0; i < 15; i++) {
    const y = 207 + pitch * i
    const zMax = sample(mouth, y)
    for (let j = -17; j < 18; j++) {
      const z = (j + (i % 2) / 2) * 44
      for (const dir of [-1, 1]) {
        const end = z + dir * 22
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
    const flank = [[185, 684, 758], [209, 668, 754], [233, 646, 720],
      [285, 581, 647], [341, 516, 578], [389, 460, 523],
      [433, 410, 467], [480, 357, 422], [503, 337, 398], [516, 327, 389],
      [525, 319, 380], [532, 331, 368], [536, 342, 354]]
    loft(grille, m.gloss, s, flank.map(([h,l,r]) => [l,h,18,r,h,30]), 6)
    loft(grille, m.trim, s, flank.map(([h,l]) => [l-8,h,9,l+2,h,19]), 2)
    loft(grille, m.gloss, s, flank.map(([h,,r]) => [r,h,30,r+11,h,3]), 2)
  }
  loft(grille, m.gloss, 1, [
    [-690, 185, 9, 690, 185, 9], [-691, 202, 19, 691, 202, 19], [-669, 211, 17, 669, 211, 17],
    [-659, 217, 9, 659, 217, 9],
  ], 48)
  loft(grille, m.gloss, 1, [[-356, 494, 12, 356, 494, 12], [-358, 503, 23, 358, 503, 23],
    [-363, 512, 25, 363, 512, 25], [-373, 524, 6, 373, 524, 6]])
  // Sculpt the descending black wings around the radar lens. The upper
  // brow sits well back from the rolled leading edge of the gloss-black V.
  const blade = [[0, 524, 671, 22, 10], [60, 534, 673, 22, 10], [103, 544, 675, 27, 12],
    [164, 559, 680, 30, 12], [233, 581, 687, 33, 12], [302, 605, 692, 35, 11],
    [336, 620, 694, 32, 10], [380, 670, 695, 22, 9], [421, 691, 696, 16, 6]]
  for (const s of [-1, 1]) {
    ribbon(grille, m.gloss, s, blade)
    ribbon(grille, m.black, s, [[91, 578, 648, 25], [156, 597, 653, 28],
      [231, 620, 659, 31], [304, 643, 663, 30], [345, 661, 666, 26]])
    // Metallic insert sweeps up from the radar surround towards each
    // headlamp. A separate lower bevel catches a line of reflected light.
    ribbon(grille, m.metal, s, [[88, 582, 599, 31], [156, 603, 619, 33],
      [231, 627, 642, 34], [304, 650, 661, 33], [346, 664, 670, 29], [374, 677, 678, 24]])
    ribbon(grille, m.chrome, s, [[88, 582, 586, 32], [156, 603, 607, 34],
      [231, 627, 631, 35], [304, 650, 653, 34], [348, 664, 666, 30]])
    ribbon(grille, m.gloss, s, blade.map(([z, y,, d]) => [z, y - 5, y + 10, d - 12, d + 2]))
    line(grille, m.gloss, blade.map(([z, y,, d]) => face(z * s, y + 7, d + 2)), 3.5)
    // Painted spear between the dark upper grille and the trapezoidal
    // inlet. Pull its shoulder forward and turn it back into the V.
    const wedge = [[42, 522, 525, 19, 9], [105, 523, 539, 25, 13],
      [167, 525, 554, 27, 14], [235, 530, 574, 30, 13], [291, 534, 594, 29, 11],
      [325, 538, 606, 28, 10], [355, 546, 606, 27, 8], [379, 559, 603, 22, 5],
      [407, 575, 600, 15, 2], [455, 592, 597, 3, 1]]
    ribbon(grille, m.paint, s, wedge)
    ribbon(grille, m.paint, s, wedge.map(([z, y,, d]) => [z, y - 8, y + 1, 5, d]))
  }
}

function badge({ group, m }) {
  const mark = group('Blackout radar emblem', 'body', [-0.99, 0.17, 0])
  const center = [-2.439, 0.619, 0]
  const disc = mesh(mark, m.black, new T.SphereGeometry(1, 24, 10))
  disc.scale.set(0.022, 0.074, 0.105)
  disc.position.set(...center)
  const ellipse = (mat, w, h, y, d, r) => {
    const ring = steps(26, u => {
      const a = Math.PI * 2 * u
      return [center[0] - d / 1000, center[1] + (y + h * Math.sin(a)) / 1000, w * Math.cos(a) / 1000]
    })
    line(mark, mat, ring, r, 6)
  }
  ellipse(m.gloss, 104, 73, 0, 1, 4)
  ellipse(m.trim, 97, 69, 0, 9, 2)
  ellipse(m.metal, 83, 54, 0, 19, 4.2)
  ellipse(m.metal, 22, 51, 0, 23, 4.8)
  ellipse(m.metal, 64, 18, 25, 22, 4.4)
}

function outlets({ group, m }, s, side) {
  const vent = group(side + ' bumper air curtain', 'body', [-0.74, 0, 0.19 * s])
  // Deep outboard scoops taper back above the side of the lip.
  const opening = [[243, 686, 738], [255, 670, 753], [273, 645, 772], [346, 566, 802],
    [419, 505, 816], [457, 484, 817], [481, 470, 803], [491, 471, 788],
    [494, 489, 721], [498, 585, 614]]
  const inset = opening.map(([h, l, r]) => [l, h, 5, r, h, 5])
  loft(vent, m.black, s, inset, 24)
  loft(vent, m.gloss, s, opening.map(([h,l]) => [l-8,h,7,l+16,h,16]), 4)
  loft(vent, m.trim, s, opening.map(([h,l]) => [l+14,h,15,l+24,h,5]), 4)
  loft(vent, m.gloss, s, opening.map(([h,,r]) => [r-35,h,12,r+4,h,21]), 5)
  loft(vent, m.trim, s, opening.map(([h,,r]) => [r+4,h,21,r+12,h,1]), 2)
  // Tapered fins descend towards the points of the outer apertures.
  // Each has a leading bevel and a dark underside with a deeper outer end.
  for (const [a, b, y] of [[625, 754, 304], [581, 771, 350], [541, 779, 398], [498, 785, 451]]) {
    loft(vent, m.gloss, s, [[a, y - 4, 7, b, y - 36, 8], [a - 3, y + 1, 14, b, y - 20, 19],
      [a - 8, y + 8, 18, b, y - 11, 20], [a - 11, y + 14, 5, b, y + 3, 6]], 12)
    loft(vent, m.trim, s, [[a + 8, y + 4, 18, b - 7, y - 17, 21],
      [a + 4, y + 8, 18, b - 7, y - 10, 21]], 12)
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
  const wing = [[325,624,630],[346,615,655],[380,609,683],[441,605,696],
    [520,606,704],[597,611,711],[681,621,723],[748,634,734],
    [803,652,746],[842,675,761],[871,706,771],[890,735,775],[902,766,776],[906,778,779]]
  const shape = (dz, lower, upper, depth) => wing.map(([z, y, h]) => {
    const trim = Math.min((h - y) * 0.4, lower)
    return [z + dz, y + trim, h - Math.min(upper, trim), depth]
  })
  // The dark molded casing has a deep inboard end and a shallow swept
  // tip so the complete lamp lifts out of its pocket during a swap.
  const edge = (z, h, t) => {
    const [x, y, w] = face(s * z, h, 9)
    const depth = Math.min(-1.96 - x, .14) * t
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

function headlamp({ group, m }, s, side) {
  const lamp = group(side + ' swept headlight', 'frontLamps', [-0.51, 0.19, 0.37 * s])
  const wing = housing(lamp, m, s)
  // Continuous polished return below the light and the upper DRL brow.
  const lower = wing.slice(0,-3).map(([z,y]) => face(s*z,y+7,15))
  line(lamp, m.chrome, lower, 2)
  const brow = [[343,632,638,22],[366,655,664,23],[389,665,679,23],[447,678,690,24],
    [514,686,696,25],[607,695,704,24],[699,709,717,23],
    [761,721,728,20],[800,733,739,17],[831,746,748,14]]
  ribbon(lamp, m.led, s, brow)
  ribbon(lamp, m.metal, s, [[340,625,634,22],[372,626,656,23],[399,627,663,25],
    [433,638,672,26],[469,649,675,27],[501,661,676,25],[524,672,679,24]])
  // Ridged high beam reflector, including the dark baffles separating
  // each polished facet.
  for (let i = 0; i < 7; i++) {
    const z = 383 + 15 * i
    ribbon(lamp, m.trim, s, [[z,630+(i*3),656+i*2,29], [z+11,632+i*3,658+i*2,27]])
  }
  line(lamp, m.led, [[355,624],[398,620],[460,620],[520,623],[606,626],
    [667,635],[718,649],[756,681]].map(([z,y]) => face(s*z,y,23)), 3.4)
  // Circular lens, barrel, adjustment rings and glass highlights.
  const pupil = group(side + ' bi-LED projector', 'frontLamps', [-0.73, 0.24, 0.39 * s])
  const pos = new T.Vector3(...face(s*604,662,18))
  const direction = new T.Vector3(-1, 0.09, 0.15*s).normalize()
  function eye(mat, g, d) {
    const lens = mesh(pupil, mat, g)
    lens.position.copy(pos).addScaledVector(direction, d/1000)
    lens.quaternion.setFromUnitVectors(new T.Vector3(0,0,1), direction)
    return lens
  }
  eye(m.black, new T.CylinderGeometry(0.043,0.043,0.036,24).rotateX(Math.PI/2), 4)
  for (const [material, r, d, t] of [[m.metal,42,23,3], [m.chrome,36,25,2],
    [m.gloss,32,25,3], [m.trim,27,27,3], [m.led,21,28,2]]) {
    eye(material, new T.TorusGeometry(r/1000,t/1000,5,24), d)
  }
  eye(m.mirror, new T.SphereGeometry(0.024,16,8), 20).scale.z = 0.55
  eye(m.led, new T.SphereGeometry(0.013,14,8), 29).scale.z = 0.45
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
  }
}

function showHeadlamp({ group, m }, s, side, light) {
  const lamp = group(side + ' smoked triple projectors', 'showFront', [-0.51, 0.19, 0.37 * s])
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
  const bars = group(side + ' grille marker LEDs', 'showFront', [-0.95, -0.09, 0.08 * s])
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

function spoiler({ group, m }) {
  const lip = group('TRD front splitter', 'aero', [-0.7, -0.37, 0])
  const stripe = group('Red splitter pinstripe', 'aero', [-0.86, -0.43, 0])
  // Camry TRD stepped black split lip. The inboard bridge sits higher
  // than the two end pads. A thin red bead runs around each return.
  for (const s of [-1, 1]) {
    const path = [[0,163,48], [205,163,48],[277,163,48],[349,158,47],[415,148,47],
      [506,140,48],[603,138,55],[694,138,63],[738,139,66],
      [792,143,65],[834,149,63],[862,156,47],[880,163,37],
      [897,169,28],[909,171,16],[916,170,10],[920,165,5]]
    function edge(z,h,d) {
      const [x,,w]=face(s*z,210,0)
      const a = z / 920
      return [x-d/1000 * Math.sqrt(Math.max(0, 1 - a ** 5)), h/1000, w+s*d/1000 * a ** 2]
    }
    const loop = [[-36,0],[-14,-4],[-4,-2],[0,0],[0,9],[-3,14],[-27,29],[-56,34],[-75,33]]
    surface(lip, m.gloss, loop.map(([d,y]) => path.map(([z,h,u]) =>
      edge(z,h+y,u+d))), s<0)
    surface(lip, m.trim, [path.map(([z,h,u]) => edge(z,h,u-36)),
      path.map(([z,h,u]) => edge(z,h+33,u-75))], s>0)
    ribbon(lip, m.gloss, s, [[325,173,184,24],[493,157,191,26],
      [644,155,195,24],[720,155,245,23],[778,160,264,28],[835,169,310,30],
      [865,177,304,18],[877,186,265,14],[897,186,216,10],[915,175,179,3]])
    line(stripe, m.red, path.map(([z,h,u]) => edge(z,h+8,u+0.5)), 3.3, 8)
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
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'Right' : 'Left'
    outlets(nose, s, side)
    headlamp(k, s, side)
    showHeadlamp(k, s, side, light)
    canards(nose, s, side)
  }
}
