import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { addCabin, camryDriverEye, camryDriverTarget, updateTach } from './cabin.js'

const scene = new T.Group()
const m = Object.fromEntries(['trim','mirror','metal','black','chrome','gloss','interior','red'].map(
  name => [name, new T.MeshStandardMaterial({ side: T.DoubleSide })]))
addCabin({
  group(name, section, offset) {
    const part = new T.Group()
    part.name = name
    part.userData = { section, offset }
    scene.add(part)
    return part
  },
  m,
})
scene.updateMatrixWorld(true)

test('front seats and console meet the carpet and clear the door pockets', () => {
  const bounds = name => new T.Box3().setFromObject(scene.getObjectByName(name), true)
  const left = bounds('Driver sport seat')
  const right = bounds('Front passenger sport seat')
  const console = bounds('Gear selector and center console')
  assert.equal(left.min.z, -right.max.z)
  assert.equal(left.max.z, -right.min.z)
  assert.ok(left.max.z < 0.68)
  for (const seat of [left, right]) assert.ok(!console.intersectsBox(seat))
  for (const box of [left, right, console, bounds('Fixed rear bench')])
    assert.ok(Math.abs(box.min.y - 0.255) < 0.001)
})

test('both analog dials, digital speed and 7-inch display have unobstructed sight lines', () => {
  const origin = new T.Vector3(...camryDriverEye)
  const camera = new T.PerspectiveCamera(74, 16 / 9, 0.01, 10)
  camera.position.copy(origin)
  camera.lookAt(...camryDriverTarget)
  camera.updateMatrixWorld()
  const screens = []
  scene.traverse(obj => {
    if (obj.material?.isMeshBasicMaterial && obj.material.map) screens.push(obj)
  })
  assert.equal(screens.length, 2)
  for (const screen of screens) {
    const { width, height } = screen.geometry.parameters
    const tablet = width < 0.2
    if (tablet) assert.ok(Math.abs(Math.hypot(width, height) - 7 * 0.0254) < 0.001)
    for (const z of tablet ? [0, 0.073, -0.073] : [0, 0.1152, -0.1152]) {
      const point = screen.localToWorld(new T.Vector3(0, 0, z))
      const ray = new T.Raycaster(origin, point.clone().sub(origin).normalize())
      const hit = ray.intersectObject(scene, true)[0]
      assert.ok(hit?.object === screen, 'no column, trim or steering wheel across the display')
      assert.ok(point.project(camera).toArray().every(c => Math.abs(c) < 1))
    }
  }
})

test('independently explodable cabin groups have finite geometry and bounded geometry cost', () => {
  let triangles = 0, draws = 0
  const paths = new Set()
  for (const part of scene.children) {
    const { section, offset } = part.userData
    assert.equal(section, 'cabin')
    assert.ok(offset.every(Number.isFinite) && Math.hypot(...offset) > 0)
    assert.ok(!paths.has(offset.join()))
    paths.add(offset.join())
    const finishes = new Set()
    part.traverse(obj => {
      if (!obj.isMesh) return
      const { geometry, material } = obj
      const { position, normal, uv } = geometry.attributes
      assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite))
      if (material.map) assert.equal(uv.count, position.count)
      triangles += (geometry.index || position).count / 3
      finishes.add(material)
    })
    draws += finishes.size
  }
  assert.ok(triangles <= 30000, triangles + ' triangles')
  assert.ok(draws <= 80, draws + ' draw calls after material batching')
})

test('tach needle sweeps about its hub while exploded, then returns to idle without drift', () => {
  const model = { parts: scene.children }
  const pod = model.parts.find(part => part.userData.tach)
  const { pivot } = pod.userData.tach
  const needle = pod.children.find(child => child.material?.userData.tachNeedle)
  const point = new T.Vector3().fromBufferAttribute(needle.geometry.attributes.position, 0)
  const direction = () => needle.localToWorld(point.clone()).sub(pod.localToWorld(pivot.clone()))
  const start = direction()
  pod.position.fromArray(pod.userData.offset)
  for (const rpm of [1200, 4780, 2450, 740]) {
    updateTach(model, rpm)
    const delta = (rpm - 740) * 1.5 * Math.PI / 8000
    assert.ok(Math.abs(start.angleTo(direction()) - delta) < 1e-6)
    assert.ok(Math.abs(start.length() - direction().length()) < 1e-6)
  }
  assert.ok(needle.position.length() < 1e-6)
  pod.position.set(0, 0, 0)
})
