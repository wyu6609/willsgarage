import assert from 'node:assert/strict'
import test from 'node:test'
import { carFromLocation, modelUrl, cleanBuild, loadCamry, modIds, stock, presets, showBuild, toggleMod, lampId, lampSets } from './config.js'
import { parseRoute, routePath } from '../routes.js'
import { read, persist } from '../storage.js'

test('Pages routes and shared inspection links preserve the chosen vehicle', () => {
  for (const base of ['/', '/willsgarage/']) for (const route of ['overview', 'exploded', 'maintenance', 'health', 'recall']) {
    for (const vehicle of ['camry', 'rav4']) {
      const url = new URL(modelUrl(routePath(route, base), vehicle), 'https://example.org')
      assert.deepEqual(parseRoute(url), { base, route })
      assert.equal(carFromLocation(url), vehicle)
    }
  }
  assert.equal(carFromLocation({ search: '' }), 'camry')
  assert.equal(carFromLocation({ search: '?car=typo' }, 'rav4'), 'rav4')
})

test('Camry presets and custom paint survive reload, rejecting unknown and malformed settings', () => {
  assert.deepEqual(loadCamry(null), { current: stock, instant: false, builds: [] })
  for (const [, preset] of presets) assert.deepEqual(cleanBuild(preset), preset)
  const saved = loadCamry({ current: { paint: '#ff00cc', bronze: 'false', visors: true, hitch: 'trailer' },
    builds: [null, {}, { name: '  Track ', build: presets[2][1] }] })
  assert.deepEqual(saved.current, { ...stock, paint: '#FF00CC', visors: true })
  assert.deepEqual(saved.builds, [{ name: 'Track', build: presets[2][1] }])
  assert.deepEqual(cleanBuild({ paint: 'none' }), stock)
  for (const id of modIds) assert.equal(cleanBuild({ [id]: true })[id], true)
})

test('the sandbox never writes to the original Pages site storage', t => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const saved = new Map([['pearl-builds-v1', '"original"']])
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value),
  } })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'localStorage', old)
    else delete globalThis.localStorage
  })
  assert.equal(read('builds', null), null)
  for (const key of ['car', 'builds', 'camry', 'hybrid', 'plate', 'odo', 'custom', 'camryOdo', 'camryRecords'])
    assert.ok(persist(key, key))
  assert.equal(saved.get('pearl-builds-v1'), '"original"')
  assert.equal(saved.size, 10)
  assert.equal(read('odo'), 'odo')
  assert.equal(read('custom'), 'custom')
  assert.equal(read('camryOdo'), 'camryOdo')
  assert.equal(read('camryRecords'), 'camryRecords')
  assert.equal(read('builds'), 'builds')
  assert.equal(read('camry'), 'camry')
})

test('alternate lamps replace one pair at a time and cannot resurrect the previous pair', () => {
  for (const [slot, variants] of Object.entries(lampSets)) {
    for (const id of variants) for (const next of variants.filter(v => v !== id)) {
      const first = toggleMod(stock, id)
      const second = toggleMod(first, next)
      assert.deepEqual(second, { ...stock, [next]: true })
      assert.deepEqual(toggleMod(second, next), stock)
      assert.equal(lampId(first, slot), id)
      const saved = loadCamry({ current: second, builds: [{ name: 'A', build: first }] })
      assert.deepEqual(saved.current, second)
      assert.deepEqual(saved.builds[0].build, first)
      const bad = cleanBuild({ ...first, [next]: true })
      assert.equal(variants.filter(key => bad[key]).length, 1)
    }
  }
})

test('Show defaults to triple beams and existing saved amber cars keep their original lamps', () => {
  const { lexusFront, amberFront, clearRear, ...previous } = showBuild
  assert.equal(lexusFront, true)
  const legacy = { ...previous, showFront: true }
  const custom = { ...legacy, paint: '#AA1122' }
  const garage = loadCamry({ current: legacy, builds: [{ name: 'Original', build: legacy }] })
  assert.deepEqual(garage.current, showBuild)
  assert.deepEqual(garage.builds[0].build, toggleMod(showBuild, 'amberFront'))
  assert.deepEqual(loadCamry({ current: custom }).current, { ...garage.builds[0].build, paint: custom.paint })
  assert.deepEqual(loadCamry(garage), garage)
})
