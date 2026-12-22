import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { addRear } from './rear.js'

const parts = []
const materials = new Proxy({}, {
  get: (cache, name) => cache[name] ??= new T.MeshStandardMaterial({ name, side: T.DoubleSide }),
})
addRear({ m: materials, group(name, section) {
  const g = new T.Group()
  g.name = name
  g.userData.section = section
  parts.push(g)
  return g
} })
parts.forEach(g => g.updateMatrixWorld(true))
function at(part, y, z) {
  const beam = new T.Raycaster(new T.Vector3(2.6, y, z), new T.Vector3(-1, 0, 0))
  return beam.intersectObject(part)[0]
}

test('each exhaust surround shields the muffler but leaves open bores inside the polished tips', () => {
  const tips = parts.filter(g => g.userData.exhaustStep === 'tip')
  assert.equal(tips.length, 4)
  for (const tip of tips) {
    const side = tip.name.startsWith('Left') ? 1 : -1
    const twin = tip.userData.section === 'quad'
    const y = twin ? .226 : .236
    for (const z of twin ? [.542, .636] : [.589]) {
      const bottom = at(tip, y, side * z)
      const lip = at(tip, y + (twin ? .042 : .049), side * z)
      assert.equal(lip.object.material, materials.chrome)
      assert.ok(lip.point.x - bottom.point.x > .08, tip.name)
    }
    for (const z of [.51, .55, .59, .63, .66]) {
      const edge = at(tip, .173, side * z)
      assert.equal(edge.object.material, materials.black)
      assert.ok(edge.point.x > 2.34)
    }
  }
})

test('the four diffuser ribs stand proud of the insert and travel with it', () => {
  const panel = parts.find(g => g.userData.exhaustStep === 'insert')
  for (const side of [-1, 1]) {
    for (const center of [.098, .294]) {
      const ridge = at(panel, .264, center * side)
      const field = at(panel, .264, (center + .026) * side)
      assert.ok(ridge.object.material.userData.diffuserInsert)
      assert.equal(field.object.material, ridge.object.material)
      assert.ok(ridge.point.x - field.point.x > .008)
    }
  }
  for (const g of parts.filter(p => p.userData.section === 'spats')) {
    const trim = g.children.find(child => child.material === materials.red)
    const edge = new T.Box3().setFromObject(trim)
    assert.ok(edge.max.x - edge.min.x > .45)
    assert.ok(edge.max.y - edge.min.y < .05)
  }
})
