import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { addHoodTip, addNose } from './nose.js'

const root = new T.Group()
const m = Object.fromEntries(['paint', 'gloss', 'black', 'rubber', 'chrome', 'metal',
  'trim', 'mirror', 'led', 'amber', 'red'].map(name => [name, new T.MeshStandardMaterial({ side: T.DoubleSide })]))
function group(name, section, offset) {
  const part = new T.Group()
  part.name = name
  part.userData = { section, offset }
  root.add(part)
  return part
}
addNose({ group, m })
const hood = group('Hood', 'body', [-.75, .98, 0])
addHoodTip(hood, m)
root.updateMatrixWorld(true)

test('front assembly fits XV70 body and matches both fender seams', () => {
  const bounds = new T.Box3().setFromObject(root)
  assert.ok(Math.abs(bounds.min.x + 2.472) < .00035)
  assert.ok(bounds.min.y >= .13)
  assert.ok(Math.abs(bounds.min.z + bounds.max.z) < .0001)
  const panels = root.children.filter(g => g.name === 'Sculpted front bumper cover' ||
    g.name.endsWith('front fender crown'))
  const vertices = panels.flatMap(g => g.children).flatMap(mesh => {
    const edge = mesh.geometry.attributes.position
    return Array.from({ length: edge.count }, (_, i) => new T.Vector3().fromBufferAttribute(edge, i))
  })
  for (const s of [-1, 1]) {
    for (const [y, z] of [[.165, .880], [.27, .903], [.55, .917], [.72, .912]]) {
      const seam = new T.Vector3(-1.94, y, z * s)
      assert.ok(vertices.some(p => p.distanceTo(seam) < .0001))
    }
  }
  const lip = hood.children[0].geometry.attributes.position
  let matches = 0
  for (let i = 0; i < lip.count; i++) {
    const { x, y, z } = new T.Vector3().fromBufferAttribute(lip, i)
    if (Math.abs(x + 1.94) > .0001) continue
    const expected = .845 - .03 * (z / .8) ** 2
    assert.ok(Math.abs(y - expected) < .0001)
    matches++
  }
  assert.ok(matches > 10)
})

test('one-piece bumper leaves a through-opening for the lower grille, lamps and air curtains', () => {
  const cover = root.getObjectByName('Sculpted front bumper cover')
  const duct = root.getObjectByName('Lower grille air duct')
  const ray = (y, z = 0) => new T.Raycaster(new T.Vector3(-3, y, z), new T.Vector3(1, 0, 0))
  assert.ok(ray(.185).intersectObject(cover, true).length)
  assert.equal(ray(.35).intersectObject(cover, true).length, 0)
  assert.ok(ray(.35).intersectObject(duct, true).length)
  assert.ok(ray(.57).intersectObject(cover, true).length)
  for (const s of [-1, 1]) {
    assert.equal(ray(.66, s * .52).intersectObject(cover, true).length, 0)
    assert.equal(ray(.4, s * .6).intersectObject(cover, true).length, 0)
  }
})

// Check the first visible surface, catching lights accidentally buried inside
// a contour change. All probes are in the car's local coordinates.
function seen(z, y, show) {
  const skip = show ? 'frontLamps' : 'showFront'
  const parts = root.children.filter(g => g.userData.section !== skip)
  const ray = new T.Raycaster(new T.Vector3(-3, y, z), new T.Vector3(1, 0, 0))
  return ray.intersectObjects(parts, true).find(hit => !hit.object.material.transparent).object.material
}

test('stock lamps and show lamps have independent optics and power channels', () => {
  for (const s of [-1, 1]) {
    assert.equal(seen(s * .5, .689, false), m.led)
    assert.equal(seen(s * .85, .714, false), m.amber)
    const red = seen(s * .46, .664, true)
    const amber = seen(s * .45, .624, true)
    assert.ok(red.userData.glow > 0 && amber.userData.glow > 0)
    assert.notEqual(red, amber)
    assert.notEqual(amber, m.amber)
    assert.equal(seen(s * .579, .673, true), red)
    assert.equal(seen(s * .677, .685, true), red)
    assert.equal(seen(s * .53, .243, true), amber)
    assert.equal(seen(s * .49, .284, true), amber)
    assert.notEqual(seen(s * .53, .243, false), amber)
    assert.notEqual(seen(s * .49, .284, false), amber)
  }
})

test('bumper detachment carries the grille markers but leaves headlamps mounted', () => {
  const markers = root.children.filter(g => g.name.endsWith('grille marker LEDs'))
  assert.equal(markers.length, 2)
  for (const g of root.children) {
    const lamp = ['frontLamps', 'showFront'].includes(g.userData.section)
    const attached = g !== hood && !g.name.endsWith('front fender crown') && (!lamp || markers.includes(g))
    assert.equal(Boolean(g.userData.fascia), attached, g.name)
  }
})

test('angled views of the lower grille have an opaque backing through both corners', () => {
  const attached = root.children.filter(g => g.userData.fascia && g.userData.section !== 'showFront')
  for (const side of [-1, 1]) {
    const offset = new T.Vector3(-1, .46, 1.73 * side).normalize()
    for (const z of [-.65, -.58, -.3, 0, .3, .58, .65]) {
      const x = -1.94 - .49 * Math.sqrt(1 - (Math.abs(z) / .906) ** 3.55)
      const origin = new T.Vector3(x, .222, z).addScaledVector(offset, 2)
      const ray = new T.Raycaster(origin, offset.clone().negate())
      const hits = ray.intersectObjects(attached, true)
      assert.ok(hits.some(hit => !hit.object.material.transparent), 'gap at ' + z)
    }
  }
})

test('both metal wings sit above the painted return and the grille stays dark', () => {
  for (const side of [-1, 1]) {
    assert.equal(seen(.2 * side, .624, false), m.metal)
    assert.equal(seen(.22 * side, .56, false), m.paint)
  }
  const duct = root.getObjectByName('Lower grille air duct')
  for (const mesh of duct.children) {
    assert.ok(mesh.material.isMeshBasicMaterial)
    assert.ok(mesh.material.color.getHex() <= 0x101010)
    assert.equal(mesh.material.opacity, 1)
  }
})

test('factory clear covers sit in front of the reflectors, projectors and side markers', () => {
  const stock = root.children.filter(g => g.userData.section === 'frontLamps')
  for (const s of [-1, 1]) {
    for (const [z, y] of [[.46, .65], [.59, .663], [.74, .683], [.85, .714]]) {
      const ray = new T.Raycaster(new T.Vector3(-3, y, s * z), new T.Vector3(1, 0, 0))
      const hits = ray.intersectObjects(stock, true)
      const surface = hits[0]
      const optic = hits.find(hit => !hit.object.material.transparent)
      assert.ok(surface.object.material.transparent)
      assert.ok(optic.distance - surface.distance > .001)
    }
  }
})

test('assembled front has continuous opaque coverage across the hood, lamp and fender joins', () => {
  for (const skip of ['showFront', 'frontLamps']) {
    const parts = root.children.filter(g => ![skip, 'canards'].includes(g.userData.section))
    for (const side of [-1, 1]) {
      for (const y of [.64, .673, .702, .728, .739, .762, .781]) {
        for (const z of [.311, .336, .437, .512, .581, .672, .75, .803, .871]) {
          const ray = new T.Raycaster(new T.Vector3(-3, y, side * z), new T.Vector3(1, 0, 0))
          const hits = ray.intersectObjects(parts, true)
          assert.ok(hits.some(hit => !hit.object.material.transparent), 'gap at ' + y + ',' + side * z)
        }
      }
    }
  }
})
