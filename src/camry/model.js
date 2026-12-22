import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { addShell } from './shell.js'
import { addNose } from './nose.js'
import { addRear } from './rear.js'
import { addWheels } from './wheels.js'
import { addCabin } from './cabin.js'
import { addPowertrain } from './powertrain.js'
import { addExhaust } from './exhaust.js'
import { addHarness } from './harness.js'
import { addSuspension } from './suspension.js'
import { wheelPhase } from './wheelService.js'
import { family, stock, lampId, lampSlot } from './config.js'

const standard = (color, roughness, metalness = 0, rest = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide, ...rest })
function lamp(color, emissive, strength) {
  const m = standard(color, .18, .28, { emissive, emissiveIntensity: 0 })
  m.userData.glow = strength
  return m
}
function finishes() {
  return {
    paint: new T.MeshPhysicalMaterial({ color: stock.paint, roughness: .285, metalness: .35,
      clearcoat: 1, clearcoatRoughness: .12, side: T.DoubleSide }),
    gloss: standard(0x111318, .16, .42), black: standard(0x15171b, .48, .11),
    trim: standard(0x303237, .36, .36), chrome: standard(0xd1d5da, .16, .91),
    rubber: standard(0x17181a, .84), mirror: standard(0xb7c7d4, .09, .88),
    glass: standard(0x1c2a36, .09, .36, { transparent: true, opacity: .5, depthWrite: false }),
    red: standard(0xde1020, .24, .32), metal: standard(0xa2a6a9, .42, .68),
    led: lamp(0xf4f6ff, 0xdeefff, 2.6), amber: lamp(0xff8d13, 0xff6800, 1.5),
    tail: lamp(0xb40619, 0xf80009, .85), interior: standard(0x26272b, .72),
  }
}

// Keep a draw call per finish per movable part. Flatten nested transforms before
// rebasing the geometry on its hinge so mirrored parts and cut lines still meet.
function batch(part, materials, sourceGeometry) {
  const { pivot } = part.userData
  const byMaterial = new Map()
  part.updateMatrixWorld(true)
  part.traverse(obj => {
    if (!obj.isMesh) return
    const mat = obj.material
    materials.add(mat)
    sourceGeometry.add(obj.geometry)
    const geo = obj.geometry.clone()
    geo.applyMatrix4(obj.matrixWorld)
    if (!geo.attributes.normal) geo.computeVertexNormals()
    for (const key in geo.attributes) {
      if (key === 'position' || key === 'normal' || ((mat.map || mat.emissiveMap) && key === 'uv') ||
          (mat.vertexColors && key === 'color')) continue
      geo.deleteAttribute(key)
    }
    if (!geo.index) {
      const indices = new T.Uint32BufferAttribute(new Uint32Array(geo.attributes.position.count), 1)
      for (let i = 0; i < indices.count; i++) indices.setX(i, i)
      geo.setIndex(indices)
    }
    if (!byMaterial.has(mat)) byMaterial.set(mat, [])
    byMaterial.get(mat).push(geo)
  })
  part.clear()
  if (pivot) part.position.fromArray(pivot.point)
  const bounds = new T.Box3()
  for (const [mat, pieces] of byMaterial) {
    const geo = pieces.length === 1 ? pieces[0] : mergeGeometries(pieces)
    if (!geo) throw new Error('Incompatible geometry in ' + part.name)
    if (pieces.length > 1) pieces.forEach(g => g.dispose())
    if (pivot) geo.translate(...pivot.point.map(n => -n))
    geo.computeBoundingBox()
    bounds.union(geo.boundingBox)
    const mesh = new T.Mesh(geo, mat)
    mesh.name = part.name
    if (mat.transparent) mat.forceSinglePass = true
    part.add(mesh)
  }
  part.userData.bounds = bounds
  part.userData.base = part.position.clone()
  part.userData.side = Math.sign(part.userData.offset[2])
}

export const replacements = { struts: 'lowered', wheels: 'bronze', intake: 'coldAir', wing: 'lip', pipes: 'quad' }
// The two white lamp kits share the same bumper inserts.
const hasPods = lamp => lamp === 'showFront' || lamp === 'lexusFront'
export function installed(section, build) {
  if (section === 'fogPods') return hasPods(lampId(build, 'frontLamps'))
  const slot = lampSlot(section)
  if (slot) return section === lampId(build, slot)
  if (section in replacements) return !build[replacements[section]]
  if (section === 'coilovers') return build.lowered
  return !(section in stock) || build[section]
}
// A component may be useful in more than one inspection. Its parent,
// installation state and physical animation stay independent of the filter.
export function inSection(part, focus) {
  const { family, engineCore, exhaustStep, damper } = part.userData
  if (focus === 'engine') return !!engineCore
  if (focus === 'bay') return family === 'engine' || family === 'wiring'
  if (focus === 'all' || family === focus) return true
  if (focus === 'suspension') return !!damper ||
    /hub and knuckle|subframe|front control arm/.test(part.name)
  if (focus === 'wiring') return /battery and terminal|fuse and relay|harness and fuel rails/.test(part.name)
  if (focus === 'exhaust') return !!exhaustStep ||
    /bank exhaust and converter|Cat-back midpipe|Rear exhaust Y-pipe|silencer supports/.test(part.name)
  return false
}

export function createCamry() {
  const root = new T.Group()
  const m = finishes()
  const materials = new Set(Object.values(m))
  const sources = new Set()
  function group(name, section, offset, pivot) {
    const existing = root.getObjectByName(name)
    if (existing && existing.userData.section === section) return existing
    const g = new T.Group()
    g.name = name
    g.userData = { section, family: family[section] || section, offset, pivot }
    root.add(g)
    return g
  }
  for (const add of [addShell, addNose, addRear, addWheels, addCabin, addPowertrain,
    addSuspension, addHarness, addExhaust]) add({ group, m })
  for (const part of root.children) batch(part, materials, sources)
  sources.forEach(geo => geo.dispose())
  const lamps = [...materials].filter(mat => mat.userData.glow)
  const parts = root.children
  function dispose() {
    const textures = new Set()
    root.traverse(obj => obj.geometry?.dispose())
    materials.forEach(mat => {
      for (const value of Object.values(mat)) if (value?.isTexture) textures.add(value)
      mat.dispose()
    })
    textures.forEach(t => t.dispose())
  }
  const trim = [...materials].find(mat => mat.userData.splitterStripe)
  const insert = [...materials].find(mat => mat.userData.diffuserInsert)
  const model = { root, m, parts, lamps, dispose, trim, insert, silver: insert?.color.clone() }
  poseCamry(model, stock)
  return model
}

export const clamp01 = t => Math.min(1, Math.max(t, 0))
export function smooth(t, start = 0, end = 1) {
  const v = clamp01((t - start) / (end - start))
  return v * v * (3 - 2 * v)
}
const arch = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d))

// A single canonical timeline plays forwards to equip, backwards to undo.
// Opposite variants leave the mounting face before the new piece approaches.
export function poseCamry(model, build, { explosion = 0, focus = 'all', hinges = {}, lights = 1,
  install, selected = null, isolate = false } = {}) {
  const { parts, m, lamps } = model
  const key = install?.key
  const wheelWork = key === 'bronze' || key === 'lowered'
  const progress = install?.t ?? 0
  const t = wheelWork && model.tool ? wheelPhase(progress) : progress
  const value = id => key === id ? smooth(t) : Number(build[id])
  const lift = wheelWork ? arch(t, .055, .18, .84, .945) : 0
  const rearLift = key === 'quad' ? arch(t, .055, .16, .84, .945) : 0
  const drop = key === 'lowered' ? smooth(t, .78, .98) : value('lowered')
  const slot = lampSlot(key)
  const from = install?.from || slot
  const to = install?.to || key
  const headlamps = slot === 'frontLamps'
  const hoodLift = headlamps || key === 'coldAir' ? arch(t, 0, .16, .84, 1) : 0
  const fascia = headlamps ? arch(t, .12, .28, .72, .88) : 0
  const service = wheelWork || key === 'quad'
  model.tool?.update(wheelWork ? progress : 0, .04 * lift)
  model.lift?.update(.085 * lift + .4 * rearLift, drop, service ? arch(t, 0, .055, .945, 1) : 0)
  m.paint.color.set(build.paint)
  // Pearl retains highlight detail under the strip lights. A metal-rich
  // silver base carries a much longer reflection across the door swage.
  m.paint.metalness = build.paint === '#979BA0' ? .59 : .35
  m.paint.roughness = build.paint === '#979BA0' ? .34 : .285
  m.glass.opacity = .54 + value('tint') * .29
  const choice = slot && (t < .5 ? from : to)
  if (model.trim) {
    const white = hasPods(headlamps ? choice : lampId(build, 'frontLamps'))
    model.trim.color.copy(white ? m.gloss.color : m.red.color)
  }
  if (model.insert) {
    const clear = slot === 'rearLamps' ? choice === 'clearRear' : build.clearRear
    model.insert.color.copy(clear ? m.gloss.color : model.silver)
  }
  lamps.forEach(mat => { mat.emissiveIntensity = mat.userData.glow * lights })
  for (const part of parts) {
    const { section, family: category, offset, pivot, base, side, intakeStep = .5 } = part.userData
    const pods = headlamps && section === 'fogPods'
    const outgoing = pods ? hasPods(from) && !hasPods(to)
      : slot ? section === from : key && replacements[section] === key
    const incoming = pods ? !hasPods(from) && hasPods(to)
      : slot ? section === to : key && (section === key || (section === 'coilovers' && key === 'lowered'))
    // During a redirected swap the parked configuration can still point at
    // a third, now detached pair. Only animate the two live endpoints.
    part.visible = (!slot || lampSlot(section) !== slot) &&
      inSection(part, focus) && (pods ? hasPods(choice) : installed(section, build)) &&
      (!isolate || !selected || selected === part.name)
    let gap = 0
    if (outgoing || incoming) {
      const step = key === 'coldAir' ? (.5 - intakeStep) * .14 : 0
      const swap = key === 'lowered' ? .31 : headlamps ? .275 : key === 'coldAir' ? .22 : key === 'bronze' ? .17 : .04
      const time = outgoing ? t : 1 - t
      const solo = !slot && !Object.values(replacements).includes(key)
      gap = solo ? 1 - smooth(t, .06, .96) : smooth(time, swap + step, .49 + step)
      if (headlamps && part.userData.fascia) gap = smooth(time, .31, .49)
      if (key === 'quad') {
        // Free flange hardware first. Stagger the two sides, keeping muffler
        // and tips rigid until the rubber isolators are clear of the hangers.
        const hardware = part.userData.exhaustStep === 'hardware'
        const at = hardware ? .115 : part.userData.exhaustStep === 'insert' ? .27 : .195
        gap = smooth(time, at + (side > 0 ? .05 : 0), hardware ? .32 : .485)
      }
      part.visible = inSection(part, focus) &&
        (solo ? t > 0 : gap < 1)
    }
    if (model.tool && wheelWork && part.userData.lugs && progress > .075 && progress < .925)
      part.visible = false
    if (!part.visible) continue
    part.position.copy(base)
    part.rotation.set(0, 0, 0)
    if (pivot) {
      const fraction = Math.max(hinges[pivot.id] || 0, pivot.id === 'hood' ? hoodLift : 0)
      part.rotation[pivot.axis] = pivot.angle * fraction * (1 - explosion)
    }
    if (part.userData.fascia) {
      part.position.x -= .76 * fascia
      part.position.y -= .048 * fascia
    }
    const unsprung = category === 'wheels' || (category === 'suspension' && !part.userData.frameMounted)
    if (!unsprung) part.position.y -= drop * .022
    part.position.y += lift * (unsprung ? .04 : .085)
    part.position.y += .4 * rearLift
    if (key === 'lowered' && (section === 'wheels' || section === 'bronze')) {
      part.position.z += side * .85 * arch(t, .16, .35, .65, .84)
    }
    if (key === 'lowered' && (section === 'wheels' || section === 'bronze' || part.userData.lugs)) {
      part.position.x += Math.sign(part.userData.bounds.min.x) * .48 * arch(t, .22, .33, .67, .78)
    }
    if (!model.tool && wheelWork && part.userData.lugs) {
      part.position.z += side * 1.04 * arch(t, .08, .31, .69, .92)
    }
    const damper = part.userData.damper
    if (damper) {
      part.scale.y = 1 + (.045 * lift - .022 * drop) / damper.travel
      part.position.y += damper.lower * (1 - part.scale.y)
    }
    if (gap > 0) {
      const pos = part.position
      switch (key) {
        case 'quad':
          if (part.userData.exhaustStep === 'insert') {
            pos.x += .46 * smooth(gap, 0, .65)
            pos.y -= .16 * smooth(gap, .55, 1)
          } else if (part.userData.exhaustStep === 'hardware') {
            pos.x -= .1 * smooth(gap, 0, .43)
            pos.y -= .26 * smooth(gap, .4, 1)
          } else {
            pos.x += .06 * smooth(gap, 0, .2) + .53 * smooth(gap, .55, 1)
            pos.y -= .255 * smooth(gap, .2, .65)
          }
          break
        case 'lowered':
          pos.y -= (damper.spring ? .18 : .29) * smooth(gap, 0, .37)
          pos.x += (part.userData.bounds.min.x < 0 ? .205 : -.205) * smooth(gap, .1, .47)
          pos.z += side * .54 * smooth(gap, .45, 1)
          break
        case 'bronze': pos.z += side * .66 * gap; break
        case 'coldAir': pos.x -= .56 * gap; pos.y += .83 * gap; pos.z += .52 * gap * gap; break
        case 'visors': pos.z += .52 * gap * side; pos.y += .14 * gap; break
        case 'roofLip': pos.y += .34 * gap; pos.x += .1 * gap; break
        case 'lip': pos.y += .54 * gap; pos.x += .25 * gap * gap; break
        case 'spats': case 'canards':
          pos.y -= Math.min(.07, .17 * gap)
          pos.z += side * .42 * gap * gap
          pos.x += (key === 'spats' ? .48 : -.48) * gap
          break
        case 'lexusFront': case 'amberFront': case 'showFront':
          pos.x -= (part.userData.fascia ? .25 : .34) * gap
          pos.z += side * .33 * gap * gap
          if (!part.userData.fascia) pos.y += .15 * gap * gap
          break
        default: pos.x += .63 * gap; pos.z += .15 * side * gap
      }
      // Move the component out of the working area at the end of travel.
      if (gap > .84) pos.y += (wheelWork || key === 'quad' ? 0 : .26) * smooth(gap, .84, 1)
    }
    part.position.x += offset[0] * explosion
    part.position.y += offset[1] * explosion
    part.position.z += offset[2] * explosion
  }
}
