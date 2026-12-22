import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createCamry, poseCamry } from './model.js'
import { stock } from './config.js'

const model = createCamry()
const group = name => model.parts.find(p => p.name === name)
const intakes = model.parts.filter(p => ['intake', 'coldAir'].includes(p.userData.section))
const near = (a, b) => Math.abs(a - b) < 0.00001
const eachPoint = (part, visit) => {
  const point = new T.Vector3()
  for (const obj of part.children) {
    const pos = obj.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) visit(point.fromBufferAttribute(pos, i))
  }
}
test.after(() => model.dispose())

test('2GR-FKS block, pistons and four cams follow the 60-degree twin-bank layout', () => {
  poseCamry(model, stock)
  const block = group('2GR-FKS V6 cylinder block')
  const core = model.parts.filter(p => p.userData.engineCore)
  for (const [name, count] of [['piston and rings', 6], ['connecting rod', 6], ['camshaft', 4],
    ['valves and springs', 4], ['valve cover', 2], ['cylinder head', 2], ['intake runners', 2]]) {
    assert.equal(core.filter(g => g.name.includes(name)).length, count, name)
  }
  const bankZ = []
  for (const s of [1, -1]) {
    const axis = new T.Vector3(s * .5, Math.cos(Math.PI / 6), 0)
    const station = []
    for (const i of [0, 1, 2]) {
      const n = 2 * i + (s === 1 ? 1 : 2)
      const piston = group('Cylinder ' + n + ' piston and rings')
      const rod = group('Cylinder ' + n + ' connecting rod')
      const z = piston.userData.bounds.getCenter(new T.Vector3()).z
      station.push(z)
      assert.ok(near(rod.userData.bounds.getCenter(new T.Vector3()).z, z))
      const origin = new T.Vector3(-1.462, .391, z)
      const deck = origin.clone().addScaledVector(axis, .22)
      const ray = new T.Raycaster(deck, axis.clone().negate(), 0, .10)
      assert.equal(ray.intersectObject(block).length, 0, 'Open bore ' + n)
      ray.ray.origin.z += .049
      assert.ok(ray.intersectObject(block).length > 0, 'Deck rim ' + n)
      let radial = 0
      eachPoint(piston, p => {
        const q = p.sub(origin)
        radial = Math.max(radial, q.addScaledVector(axis, -axis.dot(q)).length())
      })
      assert.ok(radial > .0469 && radial <= .0471, '94 mm bore ' + n)
    }
    assert.ok(near(station[1] - station[0], .1055))
    assert.ok(near(station[2] - station[1], .1055))
    bankZ.push(station[0])
  }
  assert.ok(near(bankZ[1] - bankZ[0], .0366))
})

test('fully separated V6 components have disjoint bounds with either intake', () => {
  for (const coldAir of [false, true]) {
    poseCamry(model, { ...stock, coldAir }, { explosion: 1 })
    const active = model.parts.filter(g => g.visible && g.userData.engineCore)
    const boxes = active.map(g => new T.Box3().setFromObject(g))
    assert.ok(active.length >= 40)
    for (let i = 0; i < active.length; i++) for (let j = 0; j < i; j++) {
      assert.ok(!boxes[i].intersectsBox(boxes[j]), active[i].name + ' overlaps ' + active[j].name)
    }
  }
})

test('intake components stay below the moving hood throughout the reversible swap', () => {
  const hood = model.parts.find(g => g.userData.pivot?.id === 'hood')
  // Form conservative 5 cm strips from the lowest point across each
  // section of the actual hood liner in hinge-local space.
  const bin = x => Math.floor(-x / .05)
  const liner = new Map()
  eachPoint(hood, p => {
    for (let j = bin(p.x) - 1; j <= bin(p.x) + 1; j++)
      liner.set(j, Math.min(liner.get(j) ?? Infinity, p.y))
  })
  const relative = new T.Matrix4()
  const seen = new Set()
  for (let i = 0; i <= 100; i++) {
    poseCamry(model, stock, { install: { key: 'coldAir', t: i / 100 } })
    hood.updateMatrix()
    for (const part of intakes.filter(p => p.visible)) {
      part.updateMatrix()
      relative.copy(hood.matrix).invert().multiply(part.matrix)
      let min = Infinity
      eachPoint(part, p => {
        p.applyMatrix4(relative)
        const height = liner.get(bin(p.x))
        if (height == null || Math.abs(p.z) > .734) return
        min = Math.min(min, height - p.y)
      })
      assert.ok(min > .003, part.name + ' clearance at ' + i + '% = ' + min)
      if (Number.isFinite(min)) seen.add(part)
    }
  }
  assert.equal(seen.size, intakes.length)
})

test('factory and 21-827C assemblies share the snorkel and throttle connection', () => {
  for (const active of [false, true]) {
    poseCamry(model, { ...stock, coldAir: active })
    const fitted = intakes.filter(p => p.visible)
    assert.ok(fitted.every(p => p.userData.section === (active ? 'coldAir' : 'intake')))
    assert.equal(fitted.filter(p => p.name.includes('snorkel')).length, 1)
    assert.ok(fitted.some(p => p.name.includes('airflow sensor')))
    assert.ok(fitted.every(p => p.userData.intakeStep >= 0 && p.userData.intakeStep <= 1))
    const duct = fitted.find(p => p.name.includes(active ? 'gunmetal' : 'induction duct'))
    const ring = new Set()
    eachPoint(duct, p => {
      if (near(p.z, .096) && near(Math.hypot(p.x + 1.24, p.y - .703), .046))
        ring.add([p.x, p.y].join(','))
    })
    assert.ok(ring.size >= 20)
    assert.equal(fitted.some(p => p.name.includes('Dryflow')), active)
  }
  assert.ok(group('Wide-mouth fresh air snorkel').userData.bounds.equals(
    group('Refitted fresh air snorkel').userData.bounds))
})

test('both rear outlets match the 64 mm flanges and only the front hubs receive half-shafts', () => {
  const yPipe = group('Rear exhaust Y-pipe')
  assert.ok(near(yPipe.userData.bounds.max.x, 1.653))
  for (const side of [-1, 1]) {
    let count = 0
    eachPoint(yPipe, p => {
      if (near(p.x, 1.653) && near(Math.hypot(p.y - .229, p.z - side * .412), .032)) count++
    })
    assert.ok(count >= 14)
  }
  const shafts = model.parts.filter(p => p.name.includes('CV half-shaft'))
  assert.equal(shafts.length, 2)
  assert.ok(shafts.every(p => p.userData.bounds.max.x < -1.3))
})

test('four wheel liners clear both ride heights and lift contacts meet the sill rails', () => {
  const liners = model.parts.filter(p => p.name.includes('wheelhouse liner'))
  assert.equal(liners.length, 4)
  for (const lowered of [false, true]) {
    poseCamry(model, { ...stock, lowered })
    for (const liner of liners) {
      const ax = Math.sign(liner.userData.bounds.min.x) * 1.4125
      let min = Infinity
      eachPoint(liner, p => {
        if (Math.abs(p.z) < .69) return
        min = Math.min(min, Math.hypot(p.x - ax, p.y + liner.position.y - .335))
      })
      assert.ok(min > .345, liner.name)
    }
  }
  poseCamry(model, stock)
  const rails = group('Underfloor shields and sill rails')
  rails.updateMatrixWorld()
  for (const x of [-.7, .7]) for (const z of [-.758, .758]) {
    const ray = new T.Raycaster(new T.Vector3(x, 0, z), new T.Vector3(0, 1, 0))
    assert.ok(near(ray.intersectObject(rails)[0].point.y, .169))
  }
})
