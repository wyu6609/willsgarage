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
const optics = ['frontLamps', 'amberFront', 'showFront', 'lexusFront']
const front = key => root.children.filter(({userData: {section}}) => {
  if (section === 'fogPods') return key === 'showFront' || key === 'lexusFront'
  return !optics.includes(section) || section === key
})
function seen(z, y, key) {
  const parts = front(key)
  const ray = new T.Raycaster(new T.Vector3(-3, y, z), new T.Vector3(1, 0, 0))
  return ray.intersectObjects(parts, true).find(hit => !hit.object.material.transparent).object.material
}

test('stock lamps and show lamps have independent optics and power channels', () => {
  for (const s of [-1, 1]) {
    assert.equal(seen(s * .5, .689, 'frontLamps'), m.led)
    assert.equal(seen(s * .85, .714, 'frontLamps'), m.amber)
    const red = seen(s * .46, .664, 'amberFront')
    const amber = seen(s * .45, .624, 'amberFront')
    assert.ok(red.userData.glow > 0 && amber.userData.glow > 0)
    assert.notEqual(red, amber)
    assert.notEqual(amber, m.amber)
    assert.equal(seen(s * .579, .673, 'amberFront'), red)
    assert.equal(seen(s * .677, .685, 'amberFront'), red)
    assert.equal(seen(s * .53, .243, 'amberFront'), amber)
    assert.equal(seen(s * .49, .284, 'amberFront'), amber)
    assert.notEqual(seen(s * .53, .243, 'frontLamps'), amber)
    assert.notEqual(seen(s * .49, .284, 'frontLamps'), amber)
  }
})

test('white quad projectors expose four L guides and three smaller side blades beneath each clear cover', () => {
  const assembled = front('showFront')
  const light = seen(.421, .627, 'showFront')
  assert.ok(light.userData.glow > 0)
  assert.ok(light.emissive.b > light.emissive.g && light.emissive.g > light.emissive.r)
  assert.notEqual(light, m.led)
  for (const s of [-1, 1]) {
    const lamp = root.getObjectByName((s > 0 ? 'Left' : 'Right') + ' smoked quad projectors')
    const bars = lamp.children.filter(o => o.material === light)
    assert.equal(bars.length, 7)
    // Probe each guide on its exposed face at the bottom and on the
    // rising edge. Also check visibility from the garage's oblique angle.
    for (const bar of bars) {
      const p = bar.geometry.attributes.position
      const at = i => new T.Vector3().fromBufferAttribute(p, i)
      const quad = p.count === 28
      for (const indices of quad ? [[8, 9, 15, 16], [11, 12, 18, 19]] : [[3, 5, 6, 8]]) {
        const point = indices.reduce((v, i) => v.add(at(i)), new T.Vector3()).multiplyScalar(.25)
        for (const angle of [0, .84]) {
          const toward = new T.Vector3(Math.cos(angle), -.12, -s * Math.sin(angle)).normalize()
          const ray = new T.Raycaster(point.clone().addScaledVector(toward, -1), toward)
          const hits = ray.intersectObjects(assembled)
          const first = hits.find(hit => !hit.object.material.transparent)
          assert.ok(first.object === bar, 'buried guide at ' + point.toArray())
          assert.ok(hits[0].object.material.transparent && hits[0].distance < first.distance - .001)
        }
      }
    }
    for (const [z,y] of [[.438,.658], [.535,.662], [.632,.672], [.727,.687], [.74,.319]]) {
      assert.equal(seen(z * s, y, 'showFront'), m.gloss)
    }
    assert.ok(!seen(.53 * s, .243, 'showFront').userData.glow)
  }
})

test('Lexus triple beams expose a continuous check, three blue jewels and passive edge markers', () => {
  const assembled = front('lexusFront')
  const white = seen(.52, .624, 'lexusFront')
  assert.ok(white.userData.glow > 1 && white.emissive.r > .7)
  for (const s of [-1, 1]) {
    const lamp = root.getObjectByName((s > 0 ? 'Left' : 'Right') + ' Lexus triple beams')
    const lit = lamp.children.filter(o => o.material.userData.glow && !o.material.transparent)
    const guides = lit.filter(o => o.material === white && o.geometry.attributes.position.count > 10)
    const cores = lit.filter(o => o.material === white && o.geometry.attributes.position.count === 10)
    const rings = lit.filter(o => o.material !== white)
    assert.equal(guides.length, 1)
    assert.equal(cores.length, 3)
    assert.equal(rings.length, 3)
    function exposed(o, indices) {
      const p = o.geometry.attributes.position
      const point = indices.reduce((v, i) => v.add(new T.Vector3().fromBufferAttribute(p, i)),
        new T.Vector3()).divideScalar(indices.length)
      for (const angle of [0, .84, 1.31]) {
        const toward = new T.Vector3(Math.cos(angle), -.12, -s * Math.sin(angle)).normalize()
        const hits = new T.Raycaster(point.clone().addScaledVector(toward, -1), toward).intersectObjects(assembled)
        const first = hits.find(hit => !hit.object.material.transparent)
        assert.ok(first.object === o, 'hidden triple beam at ' + point.toArray())
        assert.ok(hits[0].object.material.transparent && hits[0].distance < first.distance - .001)
      }
    }
    // Probe the middle of each span, including both turns of the DRL.
    const guide = guides[0]
    for (let i = 0; i < guide.geometry.attributes.position.count - 4; i += 4) {
      exposed(guide, [i + 1, i + 2, i + 5, i + 6])
    }
    for (const core of cores) exposed(core, [0])
    for (const ring of rings) {
      assert.ok(ring.material.emissive.b > 4 * ring.material.emissive.g)
      exposed(ring, [10, 11])
    }
    const marker = seen(s * .871, .73, 'lexusFront')
    assert.ok(!marker.userData.glow && marker.color.r > marker.color.g)
    assert.ok(seen(s * .74, .319, 'lexusFront') === m.gloss)
  }
})

test('front projector and fog replacements stay within the draw and geometry budgets', () => {
  const count = parts => parts.flatMap(g => g.children)
    .reduce((n, o) => n + (o.geometry.index || o.geometry.attributes.position).count / 3, 0)
  assert.ok(count(root.children.filter(g => g !== hood)) < 37000)
  for (const [key, maxDraws] of [['showFront', 16], ['amberFront', 16], ['lexusFront', 22]]) {
    const kit = front(key).filter(g => [key, 'fogPods'].includes(g.userData.section))
    assert.ok(count(kit) < 4750)
    assert.ok(kit.reduce((n, g) => n + new Set(g.children.map(o => o.material)).size, 0) <= maxDraws)
  }
  const trim = root.getObjectByName('TRD splitter trim')
  assert.ok(trim.children.every(o => o.material.userData.splitterStripe && o.material !== m.red))
})

test('bumper detachment carries the grille markers or fog pods but leaves headlamps mounted', () => {
  const markers = root.children.filter(g => /grille marker LEDs|corner duct and fog lens/.test(g.name))
  assert.equal(markers.length, 4)
  for (const g of root.children) {
    const lamp = optics.includes(g.userData.section)
    const attached = g !== hood && !g.name.endsWith('front fender crown') && (!lamp || markers.includes(g))
    assert.equal(Boolean(g.userData.fascia), attached, g.name)
  }
})

test('angled views of the lower grille have an opaque backing through both corners', () => {
  const attached = front('frontLamps').filter(g => g.userData.fascia)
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
    assert.equal(seen(.2 * side, .624, 'frontLamps'), m.metal)
    assert.equal(seen(.22 * side, .56, 'frontLamps'), m.paint)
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
  for (const key of optics) {
    const parts = front(key).filter(g => g.userData.section !== 'canards')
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
