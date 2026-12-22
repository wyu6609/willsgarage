import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { addHarness } from './harness.js'
import { addNose } from './nose.js'
import { addPowertrain } from './powertrain.js'
import { addShell } from './shell.js'

const root = new T.Group()
const keys = ['paint', 'black', 'gloss', 'trim', 'interior', 'red', 'chrome', 'glass',
  'metal', 'mirror', 'rubber', 'led', 'amber', 'tail']
const m = Object.fromEntries(keys.map(k => [k, new T.MeshStandardMaterial({ side: T.DoubleSide })]))
function group(name, section, offset) {
  const part = new T.Group()
  part.name = name
  part.userData = { section, offset }
  root.add(part)
  return part
}
for (const add of [addHarness, addNose, addShell, addPowertrain]) add({ group, m })
root.updateMatrixWorld(true)
const parts = root.children.filter(p => p.userData.section === 'wiring')
const part = name => root.getObjectByName(name)
const bounds = name => new T.Box3().setFromObject(part(name))

test('independent harness parts are finite with no parking sonar or camera branches', () => {
  assert.equal(parts.length, 9)
  let triangles = 0
  for (const p of parts) {
    assert.doesNotMatch(p.name, /sonar|parking|camera/i)
    assert.ok(p.userData.offset.every(Number.isFinite))
    for (const mesh of p.children) {
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
      assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite))
      triangles += mesh.geometry.index.count / 3
    }
  }
  assert.ok(triangles < 6500)
})

test('only the bumper connector, bracket and radar travel with the fascia', () => {
  assert.deepEqual(parts.filter(p => p.userData.fascia).map(p => p.name).sort(), [
    'Bumper loom and retaining clips', 'Millimeter-wave radar behind emblem',
    'Radar bracket and grille mounting ears',
  ])
  const fixed = bounds('Front crossmember wiring and socket')
  const lead = bounds('Bumper loom and retaining clips')
  assert.ok(fixed.intersectsBox(lead))
  assert.ok(!fixed.intersectsBox(lead.translate(new T.Vector3(-.76, -.048, 0))))
  const radar = bounds('Millimeter-wave radar behind emblem')
  assert.ok(radar.intersectsBox(bounds('Radar bracket and grille mounting ears')))
  assert.ok(radar.min.x > bounds('Blackout radar emblem').max.x)
})

test('power leads continue existing terminal cable endpoints', () => {
  const tubes = part('Battery feed and relay block plugs').children.filter(p => p.geometry.isBufferGeometry &&
    p.geometry.type === 'TubeGeometry')
  for (const [name, end] of [['12 V battery and terminal covers', [-1.467, .559, .455]],
    ['Engine bay fuse and relay block', [-1.778, .506, .38]]]) {
    const spot = new T.Vector3(...end)
    assert.ok(tubes.some(t => t.geometry.parameters.path.getPoint(0).distanceTo(spot) < .00001))
    assert.ok(bounds(name).containsPoint(spot))
  }
})

test('both lamp plugs sit behind the installed housing and the harness clears the hood', () => {
  for (const [side, s] of [['Right', -1], ['Left', 1]]) {
    const harness = bounds(side + ' fender and headlamp harness')
    const ray = new T.Raycaster(new T.Vector3(-1.8, .65, .584 * s), new T.Vector3(-1, 0, 0))
    for (const lamp of [' swept headlight', ' smoked triple projectors', ' smoked quad projectors', ' Lexus triple beams']) {
      const wall = ray.intersectObject(part(side + lamp), true)[0].point.x
      assert.ok(Math.abs(wall - harness.min.x) < .003)
    }
    const down = new T.Raycaster(new T.Vector3(-1.377, 1.4, .697 * s), new T.Vector3(0, -1, 0))
    const lid = down.intersectObject(part('Hood and acoustic liner'), true).at(-1).point.y
    const apron = down.intersectObject(part(side + ' apron and strut tower'), true)[0].point.y
    const wire = down.intersectObject(part(side + ' fender and headlamp harness'), true)[0].point.y
    assert.ok(lid > wire && wire > apron)
  }
})
