import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createLift } from './lift.js'

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `Expected ${a} near ${b}`)
const bounds = node => new T.Box3().setFromObject(node, true)

test('folded frames slide past the dropped side skirts before the pads rise', t => {
  const lift = createLift()
  t.after(() => lift.dispose())
  assert.equal(lift.root.visible, false)
  let last = Infinity
  for (let i = 1; i <= 20; i++) {
    lift.update(0, 1, i / 20)
    const b = bounds(lift.root)
    close(b.min.y, 0)
    close(b.min.z, -b.max.z)
    assert.ok(b.max.z <= last)
    if (i <= 14) assert.ok(b.max.y < .13)
    last = b.max.z
  }
  close(bounds(lift.root).max.y, .147)
  lift.update(0, 0, 0)
  assert.equal(lift.root.visible, false)
})

test('service height maintains rigid arms, aligned hydraulic rods and grounded feet', t => {
  const lift = createLift()
  t.after(() => lift.dispose())
  for (const lowered of [0, .5, 1]) for (let i = 0; i <= 40; i++) {
    const rise = i / 100
    lift.update(rise, lowered, 1)
    lift.root.updateMatrixWorld(true)
    const b = bounds(lift.root)
    close(b.min.y, 0)
    close(b.max.x - b.min.x, 1.778)
    close(b.max.y, .169 + rise - .022 * lowered)
    for (const frame of lift.root.children) {
      close(Math.abs(frame.position.z), .758)
      const front = frame.getObjectByName('Front links')
      const rear = frame.getObjectByName('Rear links')
      const cylinder = frame.getObjectByName('Hydraulic cylinder')
      const rod = frame.getObjectByName('Hydraulic rod')
      const deck = frame.getObjectByName('Saddle deck')
      for (const arm of [front, rear]) {
        const pivot = new T.Vector3(.535, 0, 0).applyMatrix4(arm.matrix)
        close(pivot.y, deck.position.y - .021)
        close(pivot.distanceTo(arm.position), .535)
      }
      const anchor = new T.Vector3(.535 * .78, 0, .032).applyMatrix4(front.matrix)
      close(rod.position.distanceTo(anchor), 0)
      const length = rod.position.distanceTo(cylinder.position)
      assert.ok(length > .467 && length < .852)
      const end = new T.Vector3(length, 0, 0).applyMatrix4(cylinder.matrix)
      close(end.distanceTo(anchor), 0)
    }
  }
})

test('the pads touch all four sill points in actual wheel and exhaust service poses', async t => {
  const { createCamry, poseCamry } = await import('./model.js')
  const { stock } = await import('./config.js')
  const car = createCamry()
  const lift = createLift()
  t.after(() => { car.dispose(); lift.dispose() })
  const ray = new T.Raycaster()
  const rail = car.parts.find(p => p.name.includes('sill rails'))
  for (const lowered of [false, true]) for (const key of ['quad', 'bronze']) {
    poseCamry(car, { ...stock, lowered }, { install: { key, t: .5 } })
    car.root.updateMatrixWorld(true)
    lift.update(key === 'quad' ? .4 : .085, Number(lowered), 1)
    lift.root.updateMatrixWorld(true)
    for (const x of [-.7, .7]) for (const z of [-.758, .758]) {
      ray.set(new T.Vector3(x, 0, z), new T.Vector3(0, 1, 0))
      const contact = ray.intersectObject(rail)[0].point.y
      ray.set(new T.Vector3(x, 1, z), new T.Vector3(0, -1, 0))
      close(ray.intersectObject(lift.root)[0].point.y, contact)
    }
  }
})

test('left and right frames share buffers, dispose once and detach from the scene', () => {
  const lift = createLift()
  const scene = new T.Scene()
  scene.add(lift.root)
  const counts = new Map()
  for (const frame of lift.root.children) for (const part of frame.children) {
    for (const resource of [part.material, part.geometry]) if (!counts.has(resource)) {
      counts.set(resource, 0)
      resource.addEventListener('dispose', () => counts.set(resource, counts.get(resource) + 1))
    }
  }
  assert.ok(counts.size < 10)
  lift.dispose()
  for (const count of counts.values()) assert.equal(count, 1)
  assert.equal(lift.root.parent, null)
})
