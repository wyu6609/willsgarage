import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createCamry, poseCamry } from './model.js'
import { stock } from './config.js'

const car = createCamry()
const members = car.parts.filter(p => p.userData.underbody)
const find = name => car.parts.find(p => p.name === name)
const bounds = p => new T.Box3().setFromObject(p)
const reset = (pose = {}, build = stock) => {
  poseCamry(car, build, pose)
  car.root.updateMatrixWorld(true)
}
test.after(() => car.dispose())

test('underbody stampings have separate inspection volumes and share one parked finish', () => {
  reset({ focus: 'chassis', explosion: 1 })
  const finishes = new Set(), expanded = []
  let triangles = 0
  for (const p of members) {
    assert.ok(p.visible, p.name)
    assert.equal(p.children.length, 1)
    const mesh = p.children[0]
    finishes.add(mesh.material)
    triangles += mesh.geometry.index.count / 3
    assert.ok(p.userData.bounds.min.y > .1449, p.name)
    const box = bounds(p)
    for (const [other, name] of expanded) assert.ok(!box.intersectsBox(other), p.name + ' / ' + name)
    expanded.push([box, p.name])
  }
  assert.equal(finishes.size, 1)
  assert.ok(members.length >= 16)
  assert.ok(triangles < 15000, triangles + ' underbody triangles')
})

test('three TRD tunnel braces bridge the midpipe, with end flanges on the floor rails', () => {
  const braces = members.filter(p => p.name.endsWith('floor brace'))
  assert.equal(braces.length, 3)
  const pan = find('Stamped floor pan and transmission tunnel')
  const midpipe = find('Cat-back midpipe and center resonator')
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 1, 0))
  for (const lowered of [false, true]) {
    reset({}, { ...stock, lowered })
    for (const brace of braces) {
      const center = bounds(brace).getCenter(new T.Vector3())
      ray.ray.origin.set(center.x, 0, 0)
      const braceTop = ray.intersectObject(brace).at(-1).point.y
      const pipeBottom = ray.intersectObject(midpipe)[0].point.y
      assert.ok(pipeBottom - braceTop > .003, brace.name)
      for (const z of [-.15, .15]) {
        ray.ray.origin.z = z
        const mount = ray.intersectObject(brace).at(-1).point.y
        assert.ok(Math.abs(mount - ray.intersectObject(pan)[0].point.y) < .0001)
      }
    }
  }
})

// Trace the triangle edges against the actual opposing meshes. A bounding
// box check alone would incorrectly report the pipes inside the tunnel.
function verifySeparation(source, target) {
  if (!source.userData.bounds.intersectsBox(target.userData.bounds)) return
  const ray = new T.Raycaster()
  const a = new T.Vector3(), b = new T.Vector3()
  ray.near = .00001
  for (const obj of source.children) {
    const { index, attributes: { position } } = obj.geometry
    for (let i = 0; i < index.count; i++) {
      a.fromBufferAttribute(position, index.getX(i))
      b.fromBufferAttribute(position, index.getX(i % 3 === 2 ? i - 2 : i + 1))
      ray.far = a.distanceTo(b) - ray.near
      if (ray.far <= ray.near) continue
      ray.set(a, b.sub(a).normalize())
      if (!ray.ray.intersectsBox(target.userData.bounds)) continue
      if (ray.intersectObject(target).length) assert.fail(source.name + ' strikes ' + target.name)
    }
  }
}

test('primary pipes, resonator, Y-pipe and both muffler options clear the floor and undertray', () => {
  const floor = [...members, find('Floor and TRD mats')]
  const pipes = car.parts.filter(p => /bank exhaust and converter|Cat-back midpipe|Rear exhaust Y-pipe/.test(p.name)
    || p.userData.exhaustStep === 'muffler')
  assert.equal(pipes.length, 8)
  reset()
  for (const pipe of pipes) for (const piece of floor) {
    verifySeparation(pipe, piece)
    verifySeparation(piece, pipe)
  }
})

test('oil access panel can be removed without detaching the surrounding shield', () => {
  reset()
  const panel = find('Oil service access panel')
  const shield = find('Engine splash shield and air deflectors')
  const ray = new T.Raycaster(new T.Vector3(-1.47, 0, -.32), new T.Vector3(0, 1, 0))
  assert.ok(ray.intersectObject(panel).length)
  assert.equal(ray.intersectObject(shield).length, 0)
  assert.ok(ray.intersectObject(find('Lower oil pan and sump flange')).length)
  reset({ focus: 'chassis', explosion: 1, isolate: true, selected: panel.name })
  assert.deepEqual(car.parts.filter(p => p.visible).map(p => p.name), [panel.name])
})
