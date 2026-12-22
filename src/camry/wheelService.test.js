import assert from 'node:assert/strict'
import test from 'node:test'
import { createWheelService, wheelPhase } from './wheelService.js'
import { createCamry, poseCamry } from './model.js'
import { stock } from './config.js'

test('all four sockets follow the stud circle in a five-point star, with the wheels seated', t => {
  const car = createCamry()
  const tool = car.tool = createWheelService()
  t.after(() => { tool.dispose(); car.dispose() })
  const lugs = car.parts.filter(p => p.userData.lugs)
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7)
  for (const key of ['lowered', 'bronze']) for (const reverse of [false, true]) {
    for (const [i, j] of [0, 2, 4, 1, 3].entries()) {
      const u = .1 + (i + .29) * .04
      poseCamry(car, stock, { install: { key, t: reverse ? 1 - u : u } })
      assert.ok(tool.root.visible && lugs.every(g => !g.visible))
      for (const hub of tool.root.children) {
        close(Math.abs(hub.position.z), hub.position.x < 0 ? .795 : .7975)
        const driver = hub.getObjectByName('Cordless impact wrench').parent
        const angle = Math.PI / 2 + j * Math.PI * 2 / 5
        close(driver.position.x, .05715 * Math.cos(angle))
        close(driver.position.y, .05715 * Math.sin(angle))
        const nuts = hub.children.filter(m => m.isMesh && m.visible)
        assert.equal(nuts.length, 5 - i)
        close(nuts[0].position.x, driver.position.x)
        close(nuts[0].position.y, driver.position.y)
        close(nuts[0].position.z + .066, driver.position.z)
      }
    }
    for (const phase of [0, .5, 1]) {
      poseCamry(car, stock, { install: { key, t: phase } })
      assert.equal(tool.root.visible, false)
      assert.equal(lugs.filter(g => g.visible).length, phase === .5 ? 0 : 4)
    }
  }
})

test('fastener passes preserve forward and reverse service paths', () => {
  let last = 0
  for (let i = 0; i <= 1000; i++) {
    const t = i / 1000, phase = wheelPhase(t)
    assert.ok(phase >= last && phase <= 1)
    assert.ok(Math.abs(phase + wheelPhase(1 - t) - 1) < .000001)
    last = phase
  }
})
