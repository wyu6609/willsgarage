import test from 'node:test'
import assert from 'node:assert/strict'
import { createGarageStore } from './store.js'
import { showBuild, stock, modIds, presets } from './config.js'
import { serviceLabel, transition } from './motion.js'

test('paint and instant changes in an older tab preserve additions and deletions in other tabs', () => {
  let value
  function tab() {
    return createGarageStore((_, fallback) => value ?? fallback, (_, next) => {
      value = structuredClone(next)
      return true
    })
  }
  const a = tab(), b = tab()
  const first = a.open().saved
  const second = b.open().saved
  assert.deepEqual(first.current, showBuild)
  const one = a.save(first, { saveAs: 'Weekend' }).saved
  const two = b.save(second, { current: stock }).saved
  assert.deepEqual(two.builds, [{ name: 'Weekend', build: showBuild }])
  assert.deepEqual(b.save(two, { saveAs: 'weekend' }).saved.builds, two.builds)
  b.save(two, { saveAs: 'Factory blue' })
  a.save(one, { remove: 'Weekend' })
  const after = b.save(two, { instant: true }).saved
  assert.deepEqual(after.builds, [{ name: 'Factory blue', build: stock }])
  assert.equal(after.instant, true)
  assert.deepEqual(a.open().saved, after)
})

test('a failed write keeps the build through model switches and recovers on the next successful write', () => {
  let blocked = true, value
  const garage = createGarageStore((_, fallback) => value ?? fallback, (_, next) => {
    if (blocked) return false
    value = structuredClone(next)
    return true
  })
  const changed = garage.save(garage.open().saved, { current: stock })
  assert.equal(changed.stored, false)
  assert.deepEqual(garage.open(), changed)
  blocked = false
  const next = garage.save(changed.saved, { saveAs: 'TRD' })
  assert.equal(next.stored, true)
  assert.deepEqual(garage.open().saved.builds[0].build, stock)
})

test('service phases follow the actual direction of travel and skip affects only one selection', () => {
  for (const key of modIds) {
    const target = { ...stock, [key]: true }
    for (let index = 0; index <= 100; index++) {
      const t = index / 100
      assert.ok(serviceLabel({ key, t }, target))
      assert.ok(serviceLabel({ key, t }, stock))
    }
  }
  const active = { key: 'quad', t: .32 }
  assert.equal(serviceLabel(active, showBuild), 'Removing mufflers')
  assert.equal(serviceLabel(active, stock), 'Fitting mufflers')
  const advance = transition(stock)
  for (const [, build] of presets.slice(1)) {
    const hardwareChange = modIds.some(id => build[id] !== stock[id])
    const initial = advance(build, .04)
    assert.equal(initial.running, hardwareChange)
    assert.equal(initial.current.paint, build.paint)
    assert.deepEqual(advance(build, 0, true), { current: build, active: null, running: false })
    assert.equal(advance(stock, .04).running, hardwareChange)
    advance(stock, 0, true)
  }
})
