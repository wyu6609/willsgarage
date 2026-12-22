import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { addSuspension } from './suspension.js'
import { addWheels } from './wheels.js'

function assembly(build) {
  const parts = []
  build({
    group(name, section, offset) {
      const g = new T.Group()
      g.name = name
      g.userData = { section, offset }
      parts.push(g)
      return g
    },
  })
  return parts
}
const suspension = assembly(addSuspension)
const wheels = assembly(addWheels)
const bounds = group => new T.Box3().setFromObject(group, true)
const close = (a, b) => assert.ok(Math.abs(a - b) < .00001, `${a} must equal ${b}`)

test('rear multi-link assembly is symmetric, serviceable and within its render budget', () => {
  const names = new Set()
  let triangles = 0, meshes = 0
  for (const p of suspension) {
    assert.equal(p.userData.section, 'suspension')
    assert.ok(!names.has(p.name))
    names.add(p.name)
    assert.ok(p.userData.offset.every(Number.isFinite))
    for (const mesh of p.children) {
      triangles += mesh.geometry.index.count / 3
      meshes++
      for (const a of Object.values(mesh.geometry.attributes)) assert.ok(a.array.every(Number.isFinite))
    }
    if (!p.name.startsWith('Left rear ')) continue
    const right = suspension.find(other => other.name === p.name.replace('Left', 'Right'))
    const a = bounds(p), b = bounds(right)
    close(a.min.z, -b.max.z)
    close(a.max.z, -b.min.z)
    close(a.max.x, b.max.x)
    close(a.min.y, b.min.y)
    assert.ok(p.userData.offset[2] > 0 && right.userData.offset[2] < 0)
  }
  assert.ok(meshes <= 22)
  assert.ok(triangles <= 10000)
})

test('every spring saddle supports both stock and adjustable coils at full contact', () => {
  for (const side of [-1, 1]) {
    const arm = suspension.find(p => p.name === (side > 0 ? 'Left' : 'Right') + ' rear spring control arm')
    const springs = wheels.filter(p => p.userData.damper?.spring && Math.sign(bounds(p).min.z) === side)
    assert.equal(springs.length, 2)
    for (const spring of springs) {
      const b = bounds(spring)
      const point = b.getCenter(new T.Vector3())
      point.y = 1
      const ray = new T.Raycaster(point, new T.Vector3(0, -1, 0))
      const top = ray.intersectObject(arm)[0].point
      close(top.x, 1.4125)
      close(top.y, b.min.y)
      close(top.z, .5 * side)
    }
  }
})

test('rear links meet the knuckle and avoid the full tire envelope on each side', () => {
  for (const prefix of ['Left', 'Right']) {
    const hub = wheels.find(p => p.name === 'Rear ' + prefix.toLowerCase() + ' hub and knuckle')
    const arms = suspension.filter(p => p.name.startsWith(prefix))
    for (const arm of arms) {
      if (arm.name.endsWith('control arm') || arm.name.endsWith('knuckle linkage'))
        assert.ok(bounds(arm).intersectsBox(bounds(hub)), arm.name)
      for (const m of arm.children) {
        const pos = m.geometry.attributes.position
        for (let i = 0; i < pos.count; i++) {
          const radial = Math.hypot(pos.getX(i) - 1.4125, pos.getY(i) - .335)
          if (radial >= .235 && radial <= .335)
            assert.ok(Math.abs(pos.getZ(i)) < .7975 - .1175, arm.name)
        }
      }
    }
  }
})

test('fully exploded rear suspension pieces occupy distinct inspection volumes', () => {
  const expanded = suspension.map(p => bounds(p).translate(new T.Vector3(...p.userData.offset)))
  expanded.forEach((box, i) => {
    for (let j = 0; j < i; j++) {
      assert.ok(!box.intersectsBox(expanded[j]), suspension[i].name + ' overlaps ' + suspension[j].name)
    }
  })
})
