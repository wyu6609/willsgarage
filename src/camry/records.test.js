import test from 'node:test'
import assert from 'node:assert/strict'
import { records, LAST_ODO, LAST_SERVICE, INTERVAL } from '../data.js'
import { CAMRY_ODO, camryReading, camryHistory, camryForecast, intervalForecast } from './records.js'

function service(date, odo, type = 'Maintenance') {
  return { date, odo, type, custom: true }
}

test('Camry starts blank and ignores original RAV4 records, including its verified maintenance', () => {
  assert.deepEqual(CAMRY_ODO, { miles: null, date: '', annual: null })
  assert.deepEqual(camryHistory(records), [])
  assert.deepEqual(camryHistory({ records }), [])
  assert.equal(camryForecast(CAMRY_ODO, []), null)
  assert.equal(camryForecast({ miles: 60000, date: '2026-12-31' }, records), null)
})

test('a first zero-mile reading is real and later readings cannot rewind mileage or dates', () => {
  const zero = camryReading(CAMRY_ODO, service('2022-05-20', 0))
  assert.deepEqual(zero, { miles: 0, annual: null, date: '2022-05-20' })
  const odo = camryReading({ ...zero, annual: 12000 }, service('2024-01-10', 12000, 'Tires'))
  assert.deepEqual(odo, { miles: 12000, date: '2024-01-10', annual: 12000 })
  for (const row of [
    service('2024-01-09', 14500), service('2024-01-11', 9000),
    service('2024-01-10', 12000), service('2024-02-30', 16000),
    service('2024-01-12', null), service('bad', 14000),
  ]) assert.equal(camryReading(odo, row), odo)
  const next = service('2024-01-12', 12000)
  assert.equal(camryForecast(camryReading(odo, next), [next]).used, 0)
})

test('Camry categories keep only valid personal records, ordered without modifying saved data', () => {
  const tire = service('2024-01-11', 10100, 'Tires')
  const recall = service('2024-01-11', null, 'Recall')
  const plan = service('2025-12-31', 18000, 'Plan')
  const input = Object.freeze([recall, tire, ...records, plan, null, service('2025-02-29', 300)])
  assert.deepEqual(camryHistory(input), [plan, tire, recall])
  assert.deepEqual(camryHistory(input, 'Recall'), [recall])
  assert.deepEqual(camryHistory(input, 'Plan'), [plan])
})

test('Camry projection uses latest maintenance with mileage and user-supplied driving estimate', () => {
  const last = service('2023-08-31', 10000)
  const history = [service('2023-08-31', 9900), last, service('2023-09-02', 10100, 'Tires'),
    service('2023-09-04', null), service('2023-08-30', 9700)]
  const odo = { miles: 12500, date: '2023-09-01', annual: null }
  const plan = camryForecast(odo, history)
  assert.deepEqual(plan, {
    last, used: 2500, remaining: 2500, target: 15000, progress: 50,
    checkpoint: 'Feb 29, 2024', estimated: 'Set annual mileage',
  })
  assert.equal(camryForecast({ ...odo, annual: 9125 }, history).estimated, 'Dec 10, 2023')
  assert.equal(camryForecast({ ...odo, miles: 9000 }, history), null)
  assert.equal(camryForecast({ ...odo, date: '2023-08-29' }, history), null)
  assert.equal(camryForecast(odo, [history[2], history[3]]), null)
  const overdue = camryForecast({ ...odo, miles: 16000 }, history)
  assert.equal(overdue.progress, 100)
  assert.equal(overdue.remaining, 0)
})

test('RAV4 interval calculation still accepts the archived service baseline', () => {
  const plan = intervalForecast(
    { miles: LAST_ODO + 1000, date: '2026-11-30', annual: 10000 },
    { odo: LAST_ODO, date: LAST_SERVICE },
  )
  assert.equal(plan.target, LAST_ODO + INTERVAL)
  assert.equal(plan.progress, 20)
  assert.equal(plan.estimated, 'Apr 25, 2027')
})
