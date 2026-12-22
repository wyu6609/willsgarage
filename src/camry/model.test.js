import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createCamry, installed, inSection, poseCamry, replacements } from './model.js'
import { modIds, stock, presets, showBuild, sections, mods, lampSlot, lampSets, toggleMod } from './config.js'
import { createGuide } from './guide.js'
import { createFrame } from './framing.js'
import { transition } from './motion.js'

const model = createCamry()
const part = section => model.parts.find(p => p.userData.section === section)
const shape = () => model.parts.filter(p => p.visible).map(p => {
  p.updateMatrix()
  return [p.name, ...p.matrix.elements.map(x => Math.round(x * 1e6))]
})
test.after(() => model.dispose())

test('factory mesh matches the 2022 TRD envelope and axles in millimetres', () => {
  // Owner's Manual p. 574, FWD notes 5 and 7. Measure the assembled geometry,
  // including the splitter and skirts, without the mirrors on the front doors.
  poseCamry(model, stock)
  model.root.updateMatrixWorld(true)
  const bounds = new T.Box3()
  const centers = new Map()
  for (const p of model.parts) {
    if (!p.visible || p.name.endsWith(' front door')) continue
    const box = new T.Box3().setFromObject(p, true)
    bounds.union(box)
    if (p.name.endsWith(' TRD alloy and tire')) {
      centers.set(p.name.split(' TRD')[0], box.getCenter(new T.Vector3()))
    }
  }
  const mm = m => Math.round(m * 1000)
  const size = bounds.getSize(new T.Vector3())
  assert.deepEqual([size.x, size.z, size.y].map(mm), [4944, 1856, 1430])
  for (const side of ['left', 'right']) {
    assert.equal(mm(centers.get('Rear ' + side).x - centers.get('Front ' + side).x), 2825)
  }
  for (const [axle, track] of [['Front', 1590], ['Rear', 1595]]) {
    assert.equal(mm(centers.get(axle + ' left').z - centers.get(axle + ' right').z), track)
  }
})

test('Camry assemblies are independently selectable, finite and correctly categorized', () => {
  assert.ok(model.parts.length >= 125)
  assert.equal(new Set(model.parts.map(p => p.name)).size, model.parts.length)
  for (const p of model.parts) {
    assert.ok(p.userData.family in sections, p.name)
    assert.ok(p.children.length > 0)
    for (const mesh of p.children) {
      const { geometry, material } = mesh
      assert.ok(material?.isMaterial && geometry.index.count > 0, p.name)
      assert.ok(geometry.index.count % 3 === 0)
      for (const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite), p.name)
    }
  }
})

test('presets and custom builds only expose installed components during inspection', () => {
  for (const build of [...presets.map(([, b]) => b), { ...stock, coldAir: true, lowered: true, bronze: true }]) {
    for (const focus of Object.keys(sections)) {
      poseCamry(model, build, { focus, explosion: 1 })
      assert.ok(model.parts.some(p => p.visible))
      for (const p of model.parts) {
        const { section } = p.userData
        assert.equal(p.visible, installed(section, build) && inSection(p, focus), p.name)
      }
    }
    poseCamry(model, build)
    for (const [base, key] of Object.entries(replacements)) {
      assert.equal(part(base).visible, !build[key])
      assert.equal(part(key === 'lowered' ? 'coilovers' : key).visible, build[key])
    }
  }
})

test('every reversible install meets its exact start and finish poses', () => {
  for (const key of modIds) {
    const end = { ...stock, [key]: true }
    for (const [t, expected] of [[0, stock], [1, end]]) {
      poseCamry(model, expected)
      const final = shape()
      poseCamry(model, stock, { install: { key, t } })
      assert.deepEqual(shape(), final, key + ' at ' + t)
      poseCamry(model, end, { install: { key, t } })
      assert.deepEqual(shape(), final, key + ' in reverse')
    }
  }
})

test('queue handles reversal, new targets during a preset, skip and returning to factory', () => {
  const tick = transition(stock)
  const bronze = { ...stock, bronze: true }
  let state = tick(bronze, .3)
  assert.equal(state.active.key, 'bronze')
  const progress = state.active.t
  state = tick(stock, .15)
  assert.ok(state.active.t < progress)
  assert.deepEqual(tick(stock, .3).current, stock)
  for (let i = 0; i < 50; i++) state = tick(showBuild, .016)
  assert.ok(state.running)
  assert.deepEqual(tick(bronze, 0, true), { current: bronze, active: null, running: false })
  for (const [, target] of presets) {
    for (let i = 0; i < 2600; i++) {
      state = tick(target, .016)
      if (!state.running) break
    }
    assert.equal(state.running, false)
    assert.deepEqual(state.current, target)
  }
})

test('hinged parts, lighting, ride height and intake all reset deterministically', () => {
  poseCamry(model, showBuild, { lights: 0 })
  const closed = shape()
  assert.ok(model.lamps.length >= 4 && model.lamps.every(m => !m.emissiveIntensity))
  const hinges = Object.fromEntries(['hood', 'trunk', 'frontLeft', 'frontRight', 'rearLeft', 'rearRight'].map(k => [k, 1]))
  poseCamry(model, showBuild, { hinges })
  assert.ok(model.lamps.every(m => m.emissiveIntensity > 0))
  for (const key in hinges) {
    const opened = model.parts.filter(p => p.visible && p.userData.pivot?.id === key)
    assert.ok(opened.length)
    assert.ok(opened.every(p => Math.abs(p.rotation[p.userData.pivot.axis]) > .9))
  }
  poseCamry(model, showBuild, { install: { key: 'coldAir', t: .44 } })
  assert.ok(model.parts.some(p => p.userData.pivot?.id === 'hood' && p.rotation.z < -.9))
  poseCamry(model, showBuild)
  assert.deepEqual(shape(), closed)
  assert.equal(part('wheels').position.y, 0)
  for (const p of model.parts.filter(p => p.visible && p.userData.section === 'body'))
    assert.ok(Math.abs(p.position.y - p.userData.base.y + .022) < 1e-8, p.name)
})

test('inspection inventories follow actual hardware and isolation restores the whole section', () => {
  for (const build of [stock, showBuild, { ...showBuild, coldAir: true }]) {
    for (const [focus, size] of Object.entries({
      engine: build.coldAir ? 42 : 40, suspension: 33, exhaust: build.quad ? 26 : 25, wiring: 12,
    })) {
      poseCamry(model, build, { focus, explosion: 1 })
      const names = model.parts.filter(p => p.visible).map(p => p.name)
      assert.equal(names.length, size)
      if (focus === 'engine') assert.equal(names.filter(name => name.endsWith('piston and rings')).length, 6)
      if (focus === 'wiring') assert.ok(names.includes('Bumper loom and retaining clips'))
      if (focus === 'exhaust') assert.equal(names.filter(n => n.includes('oxygen sensor')).length, 2)
      if (focus === 'suspension') assert.ok(names.includes('Right rear trailing arm'))
      const selected = names.at(-1)
      poseCamry(model, build, { focus, selected, isolate: true, explosion: 1 })
      assert.deepEqual(model.parts.filter(p => p.visible).map(p => p.name), [selected])
      poseCamry(model, build, { focus, selected })
      assert.deepEqual(model.parts.filter(p => p.visible).map(p => p.name), names)
    }
  }
})

test('guides connect the current part to its assembled pose at either ride height', t => {
  const guide = createGuide()
  t.after(() => guide.dispose())
  for (const build of [stock, showBuild]) {
    poseCamry(model, build)
    const centers = model.parts.map(p => {
      p.updateMatrix()
      return p.userData.bounds.getCenter(new T.Vector3()).applyMatrix4(p.matrix)
    })
    for (const explosion of [.27, .79, 1]) {
      poseCamry(model, build, { explosion })
      for (const [i, p] of model.parts.entries()) {
        guide.update(p, explosion, .01)
        assert.equal(guide.root.visible, p.visible)
        if (!p.visible) continue
        const [line, dot] = guide.root.children
        assert.ok(dot.position.distanceTo(centers[i]) < 1e-6, p.name)
        const tip = new T.Vector3().fromBufferAttribute(line.geometry.attributes.position, 1)
        assert.ok(tip.distanceTo(p.userData.bounds.getCenter(new T.Vector3()).applyMatrix4(p.matrix)) < 1e-6)
      }
    }
  }
  guide.update(model.parts[0], 0, .01)
  assert.equal(guide.root.visible, false)
})

test('part framing keeps all visible bounds in view on phones, split panels and wide screens', () => {
  const frame = createFrame(), center = new T.Vector3()
  const camera = new T.PerspectiveCamera(19, 1, .025, 160)
  for (const [explosion, focus] of [[0, 'all'], [1, 'all'], [1, 'engine'], [.72, 'lights'], [1, 'wheels']]) {
    poseCamry(model, showBuild, { explosion, focus })
    for (const aspect of [.46, .96, 1.77, 3.1]) for (const az of [.21, .85, 1.57, 2.42]) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      const el = .27
      const d = frame(model, center, az, el, camera, aspect < 1 ? 1.065 : 1.085)
      camera.position.set(-Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el))
        .multiplyScalar(d).add(center)
      camera.lookAt(center)
      camera.updateMatrixWorld()
      for (const part of model.parts.filter(p => p.visible)) {
        const { min, max } = part.userData.bounds
        for (let n = 0; n < 8; n++) {
          const p = new T.Vector3(n & 1 ? min.x : max.x, n & 2 ? min.y : max.y, n & 4 ? min.z : max.z)
          p.applyMatrix4(part.matrix).project(camera)
          assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) <= 1, part.name)
        }
      }
    }
  }
})

test('every headlight and taillight replacement takes one service cycle with no factory flash', () => {
  for (const [slot, variants] of Object.entries(lampSets)) {
    for (const from of variants) for (const to of variants.filter(id => id !== from)) {
      const start = toggleMod(stock, from), target = toggleMod(start, to)
      const advance = transition(start)
      const duration = mods[from].seconds
      for (let i = 0; i <= 20; i++) {
        const { active, current } = advance(target, i ? duration / 20 : 0)
        poseCamry(model, current, { install: active })
        const shown = new Set(model.parts.filter(p => p.visible && lampSlot(p.userData.section) === slot)
          .map(p => p.userData.section))
        assert.deepEqual([...shown], i === 10 ? [] : [i < 10 ? from : to])
        const front = slot === 'frontLamps'
        const pods = front && (i < 10 ? from : to) !== 'amberFront'
        if (i !== 10) assert.equal(part('fogPods').visible, pods)
        if (front && ![from, to].includes('amberFront')) assert.ok(part('fogPods').visible)
      }
      assert.deepEqual(advance(target, .001), { current: target, active: null, running: false })
    }
  }
})

test('a third choice redirects the hidden lamps on either half of the install and skip restores the right trim', () => {
  for (const t of [.26, .74]) {
    const advance = transition(showBuild)
    const quad = toggleMod(showBuild, 'showFront')
    const amber = toggleMod(showBuild, 'amberFront')
    const duration = mods.lexusFront.seconds
    advance(quad, duration * t)
    const state = advance(amber, 0)
    poseCamry(model, state.current, { install: state.active })
    assert.equal(part('lexusFront').visible, t < .5)
    assert.equal(part('showFront').visible, t > .5)
    assert.equal(part('amberFront').visible, false)
    assert.equal(part('frontLamps').visible, false)
    const next = advance(amber, .5 * duration)
    poseCamry(model, next.current, { install: next.active })
    assert.equal(part('amberFront').visible, true)
    assert.equal(part('lexusFront').visible || part('showFront').visible, false)
    assert.equal(part('fogPods').visible, false)
    assert.ok(model.trim.color.equals(model.m.red.color))
    const crystal = toggleMod(quad, 'clearRear')
    poseCamry(model, advance(crystal, 0, true).current)
    assert.ok(model.trim.color.equals(model.m.gloss.color))
    assert.ok(model.insert.color.equals(model.m.gloss.color))
    poseCamry(model, advance(showBuild, 0, true).current)
    assert.ok(model.insert.color.equals(model.silver))
    assert.equal(part('lexusFront').visible, true)
    assert.equal(part('fogPods').visible, true)
  }
})

test('both triple-beam covers share one fitted emission mask and dim with the lamp switch', () => {
  const shells = model.parts.filter(p => p.userData.section === 'lexusFront')
    .map(g => g.children.find(m => m.material.transparent))
  assert.equal(shells.length, 2)
  const cover = shells[0].material
  assert.equal(shells[1].material, cover)
  assert.ok(cover.emissiveMap?.isDataTexture)
  const { data, width } = cover.emissiveMap.image
  assert.ok(data[4 * (17 * width + 54)] > 200)
  assert.ok(data[0] < 4)
  for (const { geometry } of shells) {
    const { uv, position } = geometry.attributes
    assert.equal(uv.count, position.count)
    assert.ok(uv.array.every(v => v >= 0 && v <= 1))
  }
  for (const lights of [0, .5, 1]) {
    poseCamry(model, showBuild, { lights })
    assert.equal(cover.emissiveIntensity, lights * cover.userData.glow)
  }
})
