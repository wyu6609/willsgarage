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

test('TRD tread is 1590 mm front and 1595 rear, with only the forged wheels moving outward', () => {
  // Use the tire axis, since the raised lettering adds width on just one face.
  for (const [axle, track] of [['Front', 1.590], ['Rear', 1.595]]) {
    const axleParts = parts.filter(p => p.name.startsWith(axle))
    for (const part of axleParts) {
      const side = part.name.includes('left') ? 1 : -1
      const z = track / 2 + (part.userData.section === 'bronze' ? .010 : 0)
      for (const child of part.children) close(child.position.z, side * z, 1e-7)
    }
  }
})

test('both suspension kits meet fixed upper towers after the front and rear tracks diverge', () => {
  const v = new T.Vector3()
  for (const damper of parts.filter(g => g.userData.damper && !g.userData.damper.spring)) {
    const front = damper.name.startsWith('Front')
    const s = damper.name.includes('left') ? 1 : -1
    const lower = new T.Vector3(front ? -1.4125 : 1.4125, .382, (front ? .630 : .6325) * s)
    const tower = new T.Vector3(front ? -1.37 : 1.4125, front ? .785 : .754, (front ? .595 : .607) * s)
    // Both ends of the 14 mm top fastener lie along the damper axis.
    const axis = tower.clone().sub(lower).normalize()
    const mesh = damper.children[0]
    mesh.updateWorldMatrix(true, false)
    const points = mesh.geometry.attributes.position
    for (const distance of [-.007, .007]) {
      const cap = tower.clone().addScaledVector(axis, distance)
      let error = Infinity
      for (let i = 0; i < points.count; i++) {
        v.fromBufferAttribute(points, i).applyMatrix4(mesh.matrixWorld)
        error = Math.min(error, v.distanceTo(cap))
      }
      assert.ok(error < 1e-6, damper.name)
    }
  }
})

test('factory and bronze tires clear a lowered arch and meet the floor on both axles', () => {
  for (const section of ['wheels', 'bronze']) {
    const wheels = select(section)
    assert.equal(wheels.length, 4)
    const centers = new Set()
    for (const wheel of wheels) {
      const box = bounds(wheel)
      const center = box.getCenter(new T.Vector3())
      close(Math.abs(center.x), 1.4125)
      const halfTrack = center.x < 0 ? .795 : .7975
      close(Math.abs(center.z), halfTrack + (section === 'bronze' ? .010 : 0), .0005)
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
    const halfTrack = origin.x < 0 ? .795 : .7975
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
      close(ray.intersectObject(nuts)[0].point.z * side, halfTrack + .0775)
      close(ray.intersectObject(rotor)[0].point.z * side, halfTrack + .063)
      ray.ray.origin.x += .01
      close(ray.intersectObject(wheel)[0].point.z * side, halfTrack + .054)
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
          if (Math.abs(z - (front ? .795 : .7975)) < .016)
            rotor = Math.min(rotor, Math.hypot(x, v.y - .375) - (front ? .16383 : .1405))
          ground = Math.min(ground, v.y)
        }
      }
    }
  }
  for (const clearance of [ground, arch, rotor]) assert.ok(clearance > 0 && Number.isFinite(clearance))
})
