import { Group, MathUtils } from 'three'
import { makeImpactWrench } from '../model/workshopTools.js'
import { halfTrackMm, makeServiceNut } from './wheels.js'

// The compact socket tool handles removal and initial seating only. Final
// torque checks are outside the simulation. Follow the five-lug diagram at
// https://www.tirerack.com/images/pdf/TW_OwnersManual.pdf#page=8
const star = [0, 2, 4, 1, 3]
const points = star.map(index => {
  const angle = Math.PI / 2 + index * 2 * Math.PI / 5
  return [.05715 * Math.cos(angle), .05715 * Math.sin(angle)]
})
const smooth = MathUtils.smoothstep
const lerp = MathUtils.lerp

// Leave the existing suspension clearance path intact between tool passes.
export function wheelPhase(t) {
  const p = Math.min(t, 1 - t)
  const q = p < .1 ? p * 1.6 : p < .3 ? .16 : .16 + (p - .3) * 1.7
  return t < .5 ? q : 1 - q
}

export function createWheelService() {
  const root = new Group()
  const { body, socket } = makeImpactWrench()
  // Narrow socket for the 29 mm recess. Keep the handle outside the rim.
  socket.scale.set(.9, .9, 1.44)
  body.position.z = .022
  const nut = makeServiceNut()
  const corners = []
  for (const x of [-1.4125, 1.4125]) for (const side of [-1, 1]) {
    const hub = new Group(), driver = new Group()
    if (side < 0) hub.rotation.y = Math.PI
    const head = socket.clone()
    driver.add(body.clone(), head)
    const nuts = points.map(([u, v]) => {
      const fastener = nut.clone()
      fastener.position.set(u, v, 0)
      hub.add(fastener)
      return fastener
    })
    hub.add(driver)
    root.add(hub)
    corners.push({ x, z: side * halfTrackMm(x < 0) * .001, hub, driver, head, nuts })
  }
  root.visible = false
  function update(t, rise) {
    const p = Math.min(t, 1 - t)
    root.visible = t > .075 && t < .925 && p < .3
    if (!root.visible) return
    const pass = MathUtils.clamp((p - .1) * 25, 0, 5)
    const index = Math.min(Math.floor(pass), 4), u = pass - index
    const a = points[index], b = points[Math.min(index + 1, 4)]
    const slide = smooth(u, .75, 1)
    const extension = smooth(u, .46, .75)
    const twist = smooth(u, .18, .52)
    const distance = .066 + .013 * twist + .115 * (1 - smooth(u, 0, .18) + extension)
    for (const { x, z, hub, driver, head, nuts } of corners) {
      hub.position.set(x, .335 + rise, z)
      driver.position.set(lerp(a[0], b[0], slide), lerp(a[1], b[1], slide), distance +
        .23 * (1 - smooth(p, .075, .1) + smooth(p, .285, .3)))
      head.rotation.z = twist * Math.PI * 6
      for (let j = 0; j < 5; ++j) {
        const fastener = nuts[j]
        fastener.visible = j > index || (j === index && u < .75)
        fastener.position.z = j === index ? .013 * twist + .115 * extension : 0
        fastener.rotation.z = j === index ? head.rotation.z : 0
      }
    }
  }
  function dispose() {
    for (const mesh of [body, socket, nut]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    root.removeFromParent()
  }
  return { root, update, dispose }
}
