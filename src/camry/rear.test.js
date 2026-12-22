import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { addRear } from './rear.js'

const parts = []
const finishes = ['paint', 'gloss', 'black', 'trim', 'chrome', 'rubber', 'glass',
  'mirror', 'red', 'led', 'amber', 'tail', 'metal', 'interior']
const m = Object.fromEntries(finishes.map(name => [name, new THREE.MeshStandardMaterial({
  name, side: THREE.DoubleSide,
})]))
addRear({
  m,
  group(name, section, offset, pivot) {
    const g = new THREE.Group()
    g.name = name
    g.userData = { section, offset, pivot }
    parts.push(g)
    return g
  },
})
const select = section => parts.filter(g => g.userData.section === section)
const bounds = g => new THREE.Box3().setFromObject(g, true)
const near = (a, b) => Math.abs(a - b) < 1e-5

test('rear sections have finite geometry, distinct part IDs and restrained mesh complexity', () => {
  let triangles = 0
  assert.equal(new Set(parts.map(g => g.name)).size, parts.length)
  for (const g of parts) {
    assert.ok(g.userData.offset[0] > 0)
    assert.ok(g.children.length)
    for (const mesh of g.children) {
      const { attributes, index } = mesh.geometry
      for (const key of ['position', 'normal']) assert.ok(attributes[key].array.every(Number.isFinite))
      triangles += (index || attributes.position).count / 3
    }
    const box = bounds(g)
    assert.ok(box.max.x < 2.473, g.name)
    assert.ok(box.min.y > .135, g.name)
  }
  assert.ok(triangles < 26000, triangles + ' rear triangles, including all alternatives')
})

test('decklid, wing options and inner lights move together and leave a usable trunk opening', () => {
  const lid = parts.find(g => g.name === 'Trunk lid and hinges')
  const pivot = lid.userData.pivot
  assert.equal(pivot.id, 'trunk')
  assert.equal(pivot.axis, 'z')
  const offset = new THREE.Vector3(...pivot.point)
  const rotation = new THREE.Matrix4().makeRotationZ(pivot.angle)
  const raised = new THREE.Box3()
  const point = new THREE.Vector3()
  lid.updateMatrixWorld(true)
  for (const mesh of lid.children) {
    const p = mesh.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld)
      raised.expandByPoint(point.sub(offset).applyMatrix4(rotation).add(offset))
    }
  }
  assert.ok(raised.min.y > .95 && raised.max.y > 1.64)
  assert.ok(near(bounds(lid).max.y, 1))
  for (const section of ['wing', 'lip']) assert.deepEqual(select(section)[0].userData.pivot, pivot)
  for (const section of ['rearLamps', 'showRear']) {
    const clusters = select(section)
    assert.equal(clusters.length, 3)
    assert.equal(clusters.filter(g => g.userData.pivot === pivot).length, 1)
    for (const lamp of clusters) {
      assert.ok(lamp.children.some(obj => obj.material === m.tail))
      if (lamp.userData.pivot) assert.ok(bounds(lamp).max.z < .603)
      else assert.ok(Math.abs(bounds(lamp).getCenter(new THREE.Vector3()).z) > .603)
    }
  }
  const bay = parts.find(g => g.name === 'Carpeted luggage compartment')
  assert.ok(near(bounds(bay).min.y, .401))
  const sight = new THREE.Raycaster(new THREE.Vector3(2.9, .735, 0), new THREE.Vector3(-1, 0, 0))
  const fixed = parts.filter(g => !g.userData.pivot)
  assert.ok(sight.intersectObjects(fixed)[0].point.x < 1.65)
  assert.ok(sight.intersectObject(lid)[0].point.x > 2.3)
})

test('stock pipes and quad splitters both meet the chassis at 64 mm diameter', () => {
  assert.equal(select('quad').filter(g => g.userData.exhaustStep === 'insert').length, 1)
  for (const kind of ['pipes', 'quad']) {
    const sets = select(kind).filter(g => g.userData.exhaustStep === 'tip')
    assert.equal(sets.length, 2)
    for (const g of sets) {
      const side = Math.sign(g.userData.offset[2])
      const outlets = g.children.filter(mesh => mesh.material === m.chrome)
      assert.equal(outlets.length, kind === 'pipes' ? 1 : 2)
      for (const mesh of outlets) {
        const p = mesh.geometry.attributes.position
        let n = 0
        for (let i = 0; i < p.count; i++) {
          if (!near(p.getX(i), 2.304)) continue
          n++
          assert.ok(near(Math.hypot(p.getY(i) - .236, p.getZ(i) - side * .589), .032))
        }
        assert.ok(n >= 24)
      }
    }
  }
})

test('each axle-back has a matching pair of removable mufflers and flange hardware', () => {
  for (const section of ['pipes', 'quad']) {
    for (const side of [-1, 1]) {
      const lane = select(section).filter(g => Math.sign(g.userData.offset[2]) === side)
      const stages = Object.fromEntries(lane.map(part => [part.userData.exhaustStep, bounds(part)]))
      assert.deepEqual(Object.keys(stages).sort(), ['hardware', 'muffler', 'tip'])
      assert.ok(near(stages.muffler.max.x, stages.tip.min.x))
      assert.ok(stages.muffler.intersectsBox(stages.hardware))
      assert.ok(stages.muffler.max.y < .401)
    }
  }
})

test('both exhaust options clear the bumper, diffuser and spats through the insertion path', () => {
  const fixed = [...select('aero'), ...select('body'), ...select('spats')]
  const insert = select('quad').find(g => g.userData.exhaustStep === 'insert')
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(-1, 0, 0), 0, .180)
  // Sample the full tip diameter plus 3 mm radial clearance over both sides.
  for (const [z, y, r] of [[.589, .236, .051], [.542, .226, .0445], [.636, .226, .0445]]) {
    const obstacles = r === .051 ? fixed : [...fixed, insert]
    obstacles.forEach(g => g.updateMatrixWorld(true))
    for (const side of [-1, 1]) {
      for (let j = 0; j < 48; j++) {
        const a = j * Math.PI / 24
        ray.ray.origin.set(2.47, y + (r + .003) * Math.sin(a), z * side + (r + .003) * Math.cos(a))
        const hits = ray.intersectObjects(obstacles)
        assert.equal(hits.length, 0, hits[0]?.object.parent.name)
      }
    }
  }
})
