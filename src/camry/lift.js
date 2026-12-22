import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// A paired portable frame lift following the QuickJack 5000TL envelope.
// 1,778 x 279 mm rails, 76 mm folded frame, about 512 mm full rise.
// The upper pivots run in guides to keep the car centered on the turntable.
// https://www.quickjack.com/media/wysiwyg/Manuals/QuickJack_-_Rev._B5_-_5900263_-_Nov_2022_-_EN_-_Final.pdf#page=11
const black = 0x202128, grey = 0x45474c, blue = 0x1763ac, chrome = 0xa6a9b2
const rubber = 0x141518, yellow = 0xf6b837
const baseY = .030, pad = .053, armLength = .535, barLength = .64
const leftPivot = -.813, rightPivot = .284, ramAnchor = .134
const clamp = T.MathUtils.clamp

// A single draw call per rigid component. The second frame shares all buffers.
function component(material, name, make) {
  const pieces = []
  function add(hex, geo, x, y, z) {
    geo.translate(x, y, z)
    const color = new T.Color(hex)
    const rgb = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i)
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    geo.deleteAttribute('uv')
    pieces.push(geo)
  }
  const box = (c, x, y, z, w, h, d, tilt = 0) =>
    add(c, new T.BoxGeometry(w, h, d).rotateZ(tilt), x, y, z)
  const pin = (c, x, y, z, radius, d, segments = 10) =>
    add(c, new T.CylinderGeometry(radius, radius, d, segments).rotateX(Math.PI / 2), x, y, z)
  const tube = (c, x, radius, d, y = 0, z = 0) =>
    add(c, new T.CylinderGeometry(radius, radius, d, 14).rotateZ(Math.PI / 2), x, y, z)
  make({ box, pin, tube })
  const mesh = new T.Mesh(mergeGeometries(pieces), material)
  pieces.forEach(piece => piece.dispose())
  mesh.name = name
  return mesh
}

function buildFrame(material) {
  const frame = new T.Group()
  const make = (name, fn) => frame.add(component(material, name, fn))
  make('Ground frame', ({ box, pin, tube }) => {
    for (const s of [-1, 1]) {
      box(black, 0, .018, s * .122, 1.778, .036, .035)
      box(grey, 0, .003, s * .122, 1.766, .006, .037)
      box(black, s * .854, .015, 0, .055, .029, .231)
      pin(rubber, .85, .023, s * .068, .023, .038)
      pin(chrome, .85, .023, s * .068, .009, .041)
      for (const x of [leftPivot, rightPivot]) {
        box(grey, x, .032, s * .122, .055, .038, .035)
        pin(chrome, x, baseY, s * .126, .014, .033, 6)
      }
      // Alignment marks and end stops on the outside of both rails.
      for (const x of [-.721, .676]) for (let i = 0; i < 4; i++)
        box(yellow, x + i * .027, .02, s * .14, .012, .022, .001, -.42)
    }
    box(grey, ramAnchor, .018, 0, .064, .025, .214)
    box(black, .132, .009, -.054, .17, .018, .04)
    for (const x of [.094, .151]) box(grey, x, .021, -.054, .01, .014, .034)
    pin(chrome, ramAnchor, baseY, .032, .012, .069)
    // Low-profile hose coupling and brass swivel.
    tube(blue, .221, .017, .115, .025, .032)
    tube(chrome, .30, .012, .045, .025, .032)
    tube(yellow, .329, .014, .015, .025, .032)
  })
  make('Saddle deck', ({ box, pin }) => {
    for (const s of [-1, 1]) {
      box(black, 0, -.019, s * .12, 1.778, .038, .038)
      box(grey, .135, -.021, s * .14, 1.36, .016, .002)
      for (const x of [-.42, .69]) {
        box(rubber, x, -.021, s * .141, .3, .009, .002)
        for (const dx of [-.153, .153]) pin(chrome, x + dx, -.021, s * .142, .006, .005, 6)
      }
      const x = .70 * s
      box(black, x, -.017, 0, .268, .034, .214)
      for (const dz of [-.081, .081]) box(grey, x, .006, dz, .249, .012, .018)
      box(rubber, x, .024, 0, .153, .048, .129)
      box(grey, x, .050, 0, .153, .006, .021)
      for (let i = -2; i <= 2; i++)
        box(black, x + i * .026, .050, 0, .015, .005, .127)
    }
  })
  const arm = component(material, 'Front links', ({ box, pin }) => {
    for (const s of [-1, 1]) {
      box(black, armLength / 2, 0, s * .088, armLength, .039, .023)
      box(grey, armLength / 2, -.014, s * .1, armLength - .052, .007, .002)
      for (const x of [0, armLength]) pin(grey, x, 0, s * .088, .022, .026)
      pin(chrome, armLength, 0, s * .118, .012, .054, 6)
      box(blue, .23, 0, s * .1, .174, .028, .002)
      for (let i = 0; i < 4; i++) box(0xd9e3e8, .17 + i * .013, 0, s * .102, .008, .019, .002, -.38)
    }
    pin(chrome, armLength * .78, 0, 0, .011, .205)
  })
  const rear = arm.clone()
  rear.name = 'Rear links'
  frame.add(arm, rear)
  make('Hydraulic cylinder', ({ tube }) => {
    tube(blue, .238, .023, .433)
    tube(black, .032, .025, .024)
    tube(grey, .441, .025, .025)
    tube(chrome, .46, .019, .014)
  })
  make('Hydraulic rod', ({ tube, pin }) => {
    tube(chrome, -.201, .01, .385)
    pin(grey, 0, 0, 0, .021, .033)
  })
  make('Safety lock', ({ box, pin }) => {
    box(grey, barLength * .5, 0, 0, barLength, .024, .023)
    pin(black, 0, 0, 0, .016, .029)
    pin(chrome, barLength, 0, 0, .014, .045)
    box(yellow, .054, .006, 0, .067, .019, .026)
  })
  return frame
}

export function createLift() {
  const material = new T.MeshStandardMaterial({ vertexColors: true, metalness: .42, roughness: .44 })
  const root = new T.Group()
  root.name = 'Portable service lift'
  const left = buildFrame(material)
  const right = left.clone()
  const frames = [left, right].map(frame => ({
    frame,
    deck: frame.getObjectByName('Saddle deck'),
    front: frame.getObjectByName('Front links'),
    rear: frame.getObjectByName('Rear links'),
    cylinder: frame.getObjectByName('Hydraulic cylinder'),
    rod: frame.getObjectByName('Hydraulic rod'),
    lock: frame.getObjectByName('Safety lock'),
  }))
  left.name = 'Left frame'
  right.name = 'Right frame'
  root.add(left, right)
  root.visible = false

  function update(height = 0, lowered = 0, presence = 1) {
    const rise = clamp(height, 0, .4)
    const progress = rise > 0 ? 1 : clamp(presence, 0, 1)
    root.visible = progress > 0
    if (!root.visible) return
    const contact = .169 - .022 * clamp(lowered, 0, 1) + rise
    const top = T.MathUtils.lerp(.076, contact - pad, T.MathUtils.smoothstep(progress, .7, 1))
    const z = .758 + .54 * (1 - T.MathUtils.smoothstep(progress, 0, .7))
    const travel = top - .021 - baseY
    const span = Math.sqrt(armLength ** 2 - travel ** 2)
    const tilt = Math.atan2(travel, span)
    const lockSpan = Math.sqrt(barLength ** 2 - travel ** 2)
    const ramX = leftPivot + .78 * span, ramY = baseY + .78 * travel
    const ramAngle = Math.atan2(ramY - baseY, ramX - ramAnchor)
    for (const { frame, deck, front, rear, cylinder, rod, lock } of frames) {
      frame.position.z = frame === left ? z : -z
      deck.position.y = top
      front.position.set(leftPivot, baseY, 0)
      rear.position.set(rightPivot, baseY, 0)
      front.rotation.z = rear.rotation.z = tilt
      cylinder.position.set(ramAnchor, baseY, .032)
      rod.position.set(ramX, ramY, .032)
      cylinder.rotation.z = rod.rotation.z = ramAngle
      lock.position.set(rightPivot + span - lockSpan, baseY, -.054)
      lock.rotation.z = Math.atan2(travel, lockSpan)
    }
  }
  function dispose() {
    new Set(left.children.map(child => child.geometry)).forEach(geo => geo.dispose())
    material.dispose()
    root.removeFromParent()
  }
  return { root, update, dispose }
}
