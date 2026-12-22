import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { addExhaust } from './exhaust.js'
import { addRear } from './rear.js'

const parts = []
function group(name, section, offset) {
  const part = new T.Group()
  part.name = name
  part.userData = { section, offset }
  parts.push(part)
  return part
}
addExhaust({ group })
const hardware = parts.slice()
const bounds = part => new T.Box3().setFromObject(part, true)
const paired = suffix => hardware.filter(p => p.name.endsWith(suffix))
const read = name => hardware.find(p => p.name === name)

test('each exhaust subassembly batches into one selectable part with its own exploded position', () => {
  assert.equal(new Set(hardware.map(g => g.name)).size, hardware.length)
  assert.equal(new Set(hardware.map(g => g.userData.offset.join(','))).size, hardware.length)
  let triangles = 0
  for (const g of hardware) {
    assert.equal(g.userData.section, 'exhaust')
    assert.equal(new Set(g.children.map(m => m.material)).size, 1)
    assert.ok(g.userData.offset.every(Number.isFinite))
    for (const { geometry, material } of g.children) {
      assert.ok(material.vertexColors)
      const { attributes, index } = geometry
      for (const key of ['position', 'normal', 'color']) {
        assert.ok(attributes[key].array.every(Number.isFinite))
        assert.equal(attributes[key].count, attributes.position.count)
      }
      triangles += (index || attributes.position).count / 3
    }
  }
  assert.ok(triangles < 7500)
  assert.ok(hardware.length <= 14)
})

test('each 2GR-FKS collector has a seal and a heated exhaust sensor below the converter', () => {
  const seals = paired('collector flange and seal')
  const sensors = paired('heated oxygen sensor and lead')
  assert.equal(seals.length, 2)
  assert.equal(sensors.length, 2)
  for (const x of [-1.678, -1.246]) {
    assert.equal(seals.filter(p => bounds(p).containsPoint(new T.Vector3(x, .324, -.158))).length, 1)
    const sensor = sensors.find(p => Math.abs(bounds(p).min.x - x) < .05)
    assert.ok(bounds(sensor).min.y < .30 && bounds(sensor).max.y > .45)
    if (x === -1.678) {
      const crossTube = new T.Box3(new T.Vector3(-1.727, .2405, -.428),
        new T.Vector3(-1.663, .2975, .428))
      for (const {geometry} of sensor.children) {
        const p = geometry.attributes.position
        for (let i = 0; i < p.count; i++) {
          assert.ok(!crossTube.containsPoint(new T.Vector3().fromBufferAttribute(p, i)))
        }
      }
    }
  }
})

test('center tunnel shield clears the resonator, fits around the two supports and stays off the rails', () => {
  assert.equal(paired('band clamp').length, 2)
  assert.equal(paired('pipe hanger and isolator').length, 2)
  const shield = read('Formed center tunnel heat shield')
  const box = bounds(shield)
  assert.ok(box.min.z > -.094 && box.max.z < .094)
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 1, 0))
  for (let x = -.54; x < -.148; x += .025) {
    for (const z of [-.04, -.02, 0, .02, .04]) {
      ray.ray.origin.set(x, .184 + Math.sqrt(.042 ** 2 - z ** 2), z)
      const [hit] = ray.intersectObject(shield)
      assert.ok(hit && hit.distance > .005)
    }
  }
  for (const hanger of paired('pipe hanger and isolator')) {
    const p = bounds(hanger).getCenter(new T.Vector3())
    ray.ray.origin.set(p.x, .154, Math.sign(p.z) * .07)
    assert.equal(ray.intersectObject(shield).length, 0)
  }
})

test('the fixed left and right muffler shields clear both interchangeable axle-back assemblies', () => {
  const material = new T.MeshStandardMaterial({ side: T.DoubleSide })
  const m = Object.fromEntries(['paint', 'gloss', 'interior', 'metal', 'chrome', 'black',
    'rubber', 'red', 'tail', 'trim'].map(k => [k, material]))
  addRear({ group, m })
  const shields = paired('rear muffler heat shield')
  const cans = parts.filter(g => g.userData.exhaustStep === 'muffler')
  assert.equal(shields.length, 2)
  assert.equal(cans.length, 4)
  for (const can of cans) {
    const side = Math.sign(can.userData.offset[2])
    const shield = shields.find(p => Math.sign(p.userData.offset[2]) === side)
    const metal = bounds(shield)
    assert.ok(metal.min.x > 1.77 && metal.max.x < 2.3)
    assert.ok(metal.min.y > bounds(can).max.y)
    assert.ok(metal.max.y <= .40101)
    assert.ok(metal.containsPoint(new T.Vector3(2.0, .355, side * .538)))
  }
})
