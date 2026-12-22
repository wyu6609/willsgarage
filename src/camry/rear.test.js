import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { addRear } from './rear.js'
import { addShell } from './shell.js'
import { family, stock, showBuild } from './config.js'
import { installed, poseCamry } from './model.js'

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
    g.userData = { section, offset, pivot, family: family[section] || section,
      base: g.position.clone(), side: Math.sign(offset[2]) }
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
  for (const build of [stock, showBuild]) {
    const active = parts.filter(g => installed(g.userData.section, build))
    const batches = active.reduce((sum, g) => sum + new Set(g.children.map(o => o.material)).size, 0)
    assert.ok(batches <= 50, batches + ' material batches in active rear assembly')
  }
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

test('the sculpted deck seats the TRD bridge and both pedestals with open space under the blade', () => {
  const [wing] = select('wing')
  const lid = parts.find(g => g.name === 'Trunk lid and hinges')
  wing.updateMatrixWorld(true)
  lid.updateMatrixWorld(true)
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0))
  const heights = (g, x, z) => {
    ray.ray.origin.set(x, 1.2, z)
    return ray.intersectObject(g).map(h => h.point.y)
  }
  for (const z of [-.51, 0, .51]) {
    const foot = heights(wing, 2.24, z).at(-1)
    const deck = heights(lid, 2.24, z)[0]
    assert.ok(foot <= deck && deck - foot < .009)
  }
  for (const side of [-1, 1]) {
    const z = .38 * side
    const blade = heights(wing, 2.28, z)
    assert.ok(blade.at(-1) - heights(lid, 2.28, z)[0] > .05)
    assert.ok(blade[0] - blade.at(-1) < .019)
    assert.ok(heights(wing, 2.40, side * .699)[0] > blade[0] + .017)
  }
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

test('roof spoiler tracks actual heated glass, with room for seals, shark fin and both trunk spoilers', () => {
  const [visor] = select('roofLip')
  assert.equal(visor.userData.pivot, undefined)
  assert.ok(visor.children.every(mesh => mesh.material === m.gloss))
  const shell = {}
  addShell({ m, group(name) { return (shell[name] = new THREE.Group()) } })
  const rear = shell['Heated rear glass']
  const roof = shell['Midnight Black roof']
  const lip = bounds(visor)
  assert.ok(lip.min.x > bounds(roof).max.x - .05)
  assert.ok(lip.max.x < .90 && lip.max.y < 1.35)
  assert.ok(lip.max.z - lip.min.z > 1.16 && lip.max.z - lip.min.z < 1.20)
  for (const g of [...select('wing'), ...select('lip')]) assert.ok(bounds(g).min.x > lip.max.x + 1.2)
  const glass = rear.children.find(mesh => mesh.material === m.glass)
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0))
  let min = Infinity, max = 0, contact = 0
  for (const mesh of visor.children) {
    const p = mesh.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      ray.ray.origin.fromBufferAttribute(p, i)
      const [hit] = ray.intersectObject(glass)
      assert.ok(hit, 'visor extends past the glazing')
      if (hit.distance < .003) contact++
      min = Math.min(min, hit.distance)
      max = Math.max(max, hit.distance)
    }
  }
  assert.ok(min > .0004 && min < .0025, 'bonding tape clearance')
  assert.ok(max > .031 && max < .033, 'trailing edge height')
  assert.ok(contact > 75)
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

test('quad animation keeps mufflers and tips rigid and clears the rear valance as they drop', () => {
  // Evaluate the real animation against a stationary bumper in vehicle space.
  const build = { ...stock, spats: true, lowered: true }
  const model = { m, parts, lamps: [] }
  const obstacles = [...select('aero'), ...select('spats'), ...select('body')]
    .filter(g => bounds(g).min.y < .36)
  const ray = new THREE.Raycaster()
  const surfaces = obstacles.flatMap(g => g.children)
  for (const mesh of surfaces) mesh.geometry.computeBoundingBox()
  const moving = parts.filter(g => ['tip', 'muffler'].includes(g.userData.exhaustStep))
  const sweep = moving.map(g => {
    const points = new Map()
    g.updateMatrixWorld(true)
    for (const mesh of g.children) {
      const p = mesh.geometry.attributes.position
      for (let i = 0; i < p.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld)
        if (v.x > 1.95) points.set(v.toArray().map(n => n.toFixed(5)).join(','), v)
      }
    }
    return { g, points: [...points.values()], previous: null }
  })
  for (let frame = 0; frame <= 50; frame++) {
    poseCamry(model, build, { install: { key: 'quad', t: frame / 50 } })
    for (const step of sweep) {
      const { g, previous, points } = step
      if (!g.visible) continue
      const delta = g.position.clone().sub(obstacles[0].position)
      const paired = moving.find(p => p !== g && p.userData.section === g.userData.section &&
        p.userData.side === g.userData.side)
      assert.ok(paired.visible && paired.position.equals(g.position), g.name)
      step.previous = delta
      if (!previous || previous.equals(delta)) continue
      ray.ray.direction.subVectors(delta, previous)
      ray.far = ray.ray.direction.length()
      ray.ray.direction.normalize()
      for (const point of points) {
        ray.ray.origin.addVectors(point, previous)
        const [hit] = ray.intersectObjects(surfaces, false)
        if (hit) assert.fail(g.name + ' strikes ' + hit.object.parent.name + ' on frame ' + frame)
      }
    }
  }
  poseCamry(model, stock)
})
