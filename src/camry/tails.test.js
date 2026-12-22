import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { stock } from './config.js'
import { createCamry, poseCamry } from './model.js'

const car = createCamry()
after(() => car.dispose())
const select = section => car.parts.filter(p => p.userData.section === section)
const variants = ['showRear', 'clearRear']
const beams = p => p.children.filter(m => m.material.userData.glow > 0)

test('off-state rear optics stay smoked or clear and energize together on both sides', () => {
  for (const variant of variants) {
    const build = { ...stock, [variant]: true }
    const clusters = select(variant)
    assert.equal(clusters.length, 3)
    const guides = clusters.flatMap(beams)
    assert.equal(guides.length, 3)
    for (const power of [0, .5, 1, 0]) {
      poseCamry(car, build, { lights: power })
      assert.ok(clusters.every(p => p.visible))
      for (const { material: m } of guides) {
        assert.equal(m.emissiveIntensity, power * m.userData.glow)
        assert.ok(m.emissive.r > .88 && m.emissive.g < .01 && m.emissive.b < .01)
        const [r, g, b] = m.color.toArray()
        assert.ok(variant === 'showRear' ? Math.max(r, g, b) < .015 : Math.min(r, g, b) > .10)
      }
    }
    for (const p of clusters) {
      assert.equal(p.children.some(m => m.material === car.m.chrome), variant === 'clearRear')
    }
  }
})

test('a rear sightline resolves two deck bars, three blades and a connected base on each side', () => {
  poseCamry(car, { ...stock, showRear: true })
  car.root.updateMatrixWorld(true)
  const lamps = select('showRear')
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(-1, 0, 0))
  for (const side of [1, -1]) {
    function lit(y, z) {
      ray.ray.origin.set(2.9, y, z * side)
      return !!ray.intersectObjects(lamps)[0]?.object.material.userData.glow
    }
    function count(samples) {
      const spans = []
      let running = false
      for (const [y, z] of samples) {
        const on = lit(y, z)
        if (on && !running) spans.push(0)
        if (on) spans[spans.length - 1]++
        running = on
      }
      return spans
    }
    const inner = count(Array.from({ length: 85 }, (_, i) => [.71 + i * .002, .46]))
    assert.equal(inner.length, 2)
    assert.ok(inner.every(width => width >= 8))
    const blades = count(Array.from({ length: 130 }, (_, i) => [.83, .61 + i * .002]))
    assert.equal(blades.length, 3)
    assert.ok(blades.every(width => width >= 13))
    for (let z = .60; z < .74; z += .002) assert.ok(lit(.762, z), 'base at ' + z)
  }
})
