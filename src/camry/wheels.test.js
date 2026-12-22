import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { addWheels } from './wheels.js'

const parts = []
addWheels({
  group(name, section, offset) {
    const g = new T.Group()
    g.name = name
    g.userData = { section, offset }
    parts.push(g)
    return g
  },
})
const close = (value, target, delta = 1e-5) => assert.ok(Math.abs(value - target) < delta,
  `Expected ${value} to be within ${delta} of ${target}`)
const bounds = part => new T.Box3().setFromObject(part, true)
const select = section => parts.filter(p => p.userData.section === section)

test('factory and bronze tires clear a lowered arch and meet the floor on both axles', () => {
  for (const section of ['wheels', 'bronze']) {
    const wheels = select(section)
    assert.equal(wheels.length, 4)
    const centers = new Set()
    for (const wheel of wheels) {
      const box = bounds(wheel)
      const center = box.getCenter(new T.Vector3())
      close(Math.abs(center.x), 1.4125)
      close(Math.abs(center.z), section === 'bronze' ? .817 : .807, .0005)
      close(box.max.z - box.min.z, .235, .0005) // includes raised sidewall lettering
      close(box.min.y, 0, .0005)
      close(box.max.y, .670, .0005)
      assert.ok(center.y + .371 - .022 - box.max.y > .013)
      centers.add(Math.sign(center.x) + ',' + Math.sign(center.z))
    }
    assert.equal(centers.size, 4)
  }
})

test('brake rotors and suspension separate outboard of the chassis and inboard of the wheels', () => {
  assert.equal(new Set(parts.map(p => p.name)).size, parts.length)
  const rotors = select('brakes').filter(p => p.name.endsWith('rotor'))
  assert.equal(rotors.length, 4)
  for (const rotor of rotors) {
    const box = bounds(rotor)
    close(box.max.y - box.min.y, box.min.x < 0 ? 12.9 * .0254 : .281)
  }
  for (const part of parts) {
    const side = Math.sign(bounds(part).min.z)
    const travel = side * part.userData.offset[2]
    assert.ok(travel > 0)
    if (part.userData.lugs) assert.ok(travel > 1.3)
    else if (part.userData.section === 'brakes' || part.userData.damper) assert.ok(travel < 1)
    else assert.ok(travel > 1)
  }
})

test('both assembled wheel sets stay within the mobile mesh budget and contain finite attributes', () => {
  for (const active of ['wheels', 'bronze']) for (const springs of ['struts', 'coilovers']) {
    let triangles = 0, meshes = 0
    for (const group of [...select(active), ...select('brakes'), ...select(springs)]) {
      for (const { geometry, material } of group.children) {
        assert.ok(material.vertexColors)
        for (const key of ['position', 'color', 'normal']) {
          assert.ok(geometry.attributes[key].array.every(Number.isFinite))
        }
        meshes++
        triangles += geometry.index.count / 3
      }
    }
    assert.ok(meshes <= 30, `${meshes} wheel draw calls`)
    assert.ok(triangles <= 65000, `${triangles} wheel triangles`)
  }
})

test('both offsets align all five stud holes and preserve the hub face', () => {
  // Shoot a ray through every stud, from outside the car. It should clear
  // the rim counterbore but intersect the matching nut and rotor stud.
  for (const part of parts) part.updateMatrixWorld(true)
  for (const wheel of [...select('wheels'), ...select('bronze')]) {
    const origin = bounds(wheel).getCenter(new T.Vector3())
    const side = Math.sign(origin.z)
    const corner = parts.filter(part => {
      const at = bounds(part).getCenter(new T.Vector3())
      return Math.sign(origin.x) === Math.sign(at.x) && Math.sign(at.z) === side
    })
    const nuts = corner.find(p => p.userData.lugs)
    const rotor = corner.find(p => p.name.endsWith('rotor'))
    const ray = new T.Raycaster()
    for (let i = 0; i < 5; i++) {
      const angle = Math.PI / 2 + i * (2 * Math.PI / 5)
      ray.set(new T.Vector3(
        origin.x + .05715 * Math.cos(angle), .335 + .05715 * Math.sin(angle), side
      ), new T.Vector3(0, 0, -side))
      assert.equal(ray.intersectObject(wheel).length, 0)
      close(ray.intersectObject(nuts)[0].point.z * side, .8845)
      close(ray.intersectObject(rotor)[0].point.z * side, .870)
      ray.ray.origin.x += .01
      close(ray.intersectObject(wheel)[0].point.z * side, .861)
    }
  }
})

test('each rear shock has a separate spring and all dampers clear the tire through compression', () => {
  for (const variant of ['struts', 'coilovers']) {
    const dampers = select(variant)
    assert.equal(dampers.length, 6)
    assert.equal(dampers.filter(g => g.userData.damper.spring).length, 2)
    for (const g of dampers) {
      const { lower, travel, spring } = g.userData.damper
      if (spring) assert.ok(bounds(g).min.x > 0)
      const point = new T.Vector3()
      for (const mesh of g.children) {
        const positions = mesh.geometry.getAttribute('position')
        for (let i = 0; i < positions.count; i++) {
          point.fromBufferAttribute(positions, i)
          for (const stroke of [-.022, 0, .045]) {
            const y = point.y + (point.y + .335 - lower) * stroke / travel
            const radius = Math.hypot(point.x, y)
            if (radius > .227 && radius <= .335) {
              assert.ok(point.z < -.1175, `${g.name} intersects the inboard tire shoulder`)
            }
          }
        }
      }
    }
  }
})

test('coilover swap clears both rotors, fender arches and the ground along the removal path', async t => {
  const { createCamry, poseCamry } = await import('./model.js')
  const { stock } = await import('./config.js')
  const car = createCamry()
  t.after(() => car.dispose())
  const suspension = car.parts.filter(p => p.userData.damper)
  const v = new T.Vector3()
  let ground = Infinity, arch = Infinity, rotor = Infinity
  for (let step = 0; step <= 100; step++) {
    poseCamry(car, stock, { install: { key: 'lowered', t: step / 100 } })
    for (const p of suspension) {
      if (!p.visible) continue
      const front = p.userData.bounds.min.x < 0
      const tireCenter = front ? -1.4125 : 1.4125
      p.updateMatrixWorld(true)
      for (const mesh of p.children) {
        const positions = mesh.geometry.getAttribute('position')
        for (let i = 0; i < positions.count; i++) {
          v.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
          const x = v.x - tireCenter
          const z = Math.abs(v.z)
          // During removal the body is lifted by 85 mm and wheels by 40 mm.
          if (z > .88 && z < .922)
            arch = Math.min(arch, .371 - Math.hypot(x, Math.max(0, v.y - .42)))
          if (z > .791 && z < .823)
            rotor = Math.min(rotor, Math.hypot(x, v.y - .375) - (front ? .16383 : .1405))
          ground = Math.min(ground, v.y)
        }
      }
    }
  }
  for (const clearance of [ground, arch, rotor]) assert.ok(clearance > 0 && Number.isFinite(clearance))
})
