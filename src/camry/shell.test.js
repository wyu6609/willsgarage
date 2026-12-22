import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { addShell } from './shell.js'

const groups = []
const m = Object.fromEntries([
  'paint', 'gloss', 'black', 'trim', 'chrome', 'rubber', 'glass', 'mirror',
  'red', 'led', 'amber', 'tail', 'metal', 'interior',
].map(name => [name, new T.MeshStandardMaterial({ name, side: T.DoubleSide })]))
addShell({
  m,
  group(name, section, offset, pivot) {
    const g = new T.Group()
    g.name = name
    g.userData = { section, offset, pivot }
    groups.push(g)
    return g
  },
})

const section = id => groups.filter(g => g.userData.section === id)
const box = g => new T.Box3().setFromObject(g)

test('four independent doors carry matching rain guards and glazing through their entire arc', () => {
  assert.equal(section('visors').length, 4)
  const ids = new Set()
  for (const g of section('doors')) {
    const { pivot } = g.userData
    const visor = section('visors').find(v => v.userData.pivot.id === pivot.id)
    assert.deepEqual(visor.userData.pivot, pivot)
    assert.equal(pivot.axis, 'y')
    const panes = g.children.filter(mesh => mesh.material === m.glass)
    assert.equal(panes.length, pivot.id.startsWith('front') ? 1 : 2)
    assert.equal(g.children.some(mesh => mesh.material === m.mirror), pivot.id.startsWith('front'))
    const farEdge = box(g).max.x - pivot.point[0]
    assert.ok(farEdge > .95)
    assert.ok(-Math.sign(pivot.point[2]) * farEdge * Math.sin(pivot.angle) > .85)
    ids.add(pivot.id)
  }
  assert.deepEqual(ids, new Set(['frontLeft', 'frontRight', 'rearLeft', 'rearRight']))
})

test('inner beltline is trimmed and the interior sill stays behind the door skin', () => {
  for (const g of section('doors')) {
    const { id, point } = g.userData.pivot
    const side = Math.sign(point[2])
    const x = id.startsWith('front') ? -.56 : .52
    const ray = new T.Raycaster()
    g.updateMatrixWorld()
    ray.set(new T.Vector3(x, .955, side * .777), new T.Vector3(0, -1, 0))
    const [cap] = ray.intersectObject(g)
    assert.equal(cap.object.material.name, m.black.name, id)
    ray.set(new T.Vector3(x, .26, side), new T.Vector3(0, 0, -side))
    const [body] = ray.intersectObject(g)
    assert.equal(body.object.material.name, m.paint.name, id)
    assert.ok(Math.abs(body.point.z) > .857, id)
  }
})

test('hood leading edge and cowl end are one movable panel', () => {
  const hoods = groups.filter(g => g.userData.pivot?.id === 'hood')
  assert.equal(hoods.length, 1)
  const { pivot } = hoods[0].userData
  const bounds = box(hoods[0])
  assert.ok(bounds.min.x < -2.25)
  assert.ok(bounds.max.x > -.98)
  assert.equal(pivot.axis, 'z')
  assert.ok((bounds.min.x - pivot.point[0]) * Math.sin(pivot.angle) > 1)
})

test('TRD body clears both wheel envelopes at stock height and 22 mm drop', () => {
  const p = new T.Vector3()
  let top = 0
  const clearance = [Infinity, Infinity]
  for (const group of groups) {
    for (const mesh of group.children) {
      const { position, normal } = mesh.geometry.attributes
      assert.ok(position.array.every(Number.isFinite), group.name)
      assert.ok(normal.array.every(Number.isFinite), group.name)
      for (let i = 0; i < position.count; i++) {
        const { x, y, z } = p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrix)
        top = Math.max(top, y)
        if (Math.abs(z) < .689) continue
        const dx = Math.abs(x) - 1.4125
        for (const j of [0, 1]) {
          const dy = y - .335 - j * .022
          clearance[j] = Math.min(clearance[j], Math.hypot(dx, dy) - .335)
        }
      }
    }
  }
  assert.ok(Math.abs(top - 1.430) < .0005, 'roof height ' + top)
  assert.ok(clearance[0] > .03)
  assert.ok(clearance[1] > .009)
})

test('door handles clear their pockets and the two body creases remain stamped on each door', () => {
  for (const g of section('doors')) {
    const { id, point } = g.userData.pivot
    const front = id.startsWith('front')
    const side = Math.sign(point[2])
    const paintAt = (x, y) => {
      const ray = new T.Raycaster(new T.Vector3(x, y, side * 1.1), new T.Vector3(0, 0, -side))
      return ray.intersectObject(g).filter(hit => hit.object.material === m.paint)
        .map(hit => Math.abs(hit.point.z))
    }
    g.updateMatrixWorld()
    const handle = front ? .055 : 1.041
    const [outer, inner, cup] = paintAt(handle, .831 + .035 * handle)
    assert.ok(outer - inner > .02, id + ' grip thickness')
    assert.ok(inner - cup > .035, id + ' finger clearance')
    const x = front ? -.32 : .67
    const shoulder = .831 + .035 * x
    assert.ok(paintAt(x, shoulder)[0] - paintAt(x, shoulder - .035)[0] > .005, id + ' shoulder')
    const lower = .515 + .127 * x
    assert.ok(paintAt(x, lower + .04)[0] - paintAt(x, lower - .09)[0] > .028, id + ' lower fold')
  }
})

test('swept hood creases flank the central crown symmetrically', () => {
  const hood = groups.find(g => g.userData.pivot?.id === 'hood')
  hood.updateMatrixWorld()
  const height = z => {
    const ray = new T.Raycaster(new T.Vector3(-1.41, 1.5, z), new T.Vector3(0, -1, 0))
    return ray.intersectObject(hood)[0].point.y
  }
  assert.ok(Math.abs(height(.51) - height(-.51)) < .001)
  for (const side of [-1, 1]) {
    assert.ok(height(.51 * side) - height(.6 * side) > .022)
  }
})
