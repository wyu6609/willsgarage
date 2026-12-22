import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3 } from 'three'
import { createCamry, poseCamry } from './model.js'
import { exteriorBatches } from './batches.js'
import { presets } from './config.js'

function collect(model, combined) {
  const bounds = new Box3()
  const totals = new Map()
  let draws = 0
  for (const root of [model.root, combined.root]) {
    root.updateMatrixWorld(true)
    root.traverseVisible(mesh => {
      if (!mesh.isMesh) return
      ++draws
      const { material, geometry } = mesh
      totals.set(material.uuid, (totals.get(material.uuid) || 0) + geometry.index.count)
      bounds.expandByObject(mesh, true)
    })
  }
  return { bounds, totals, draws }
}

test('exterior batching preserves every finish, triangle, hinge and world bound', t => {
  const model = createCamry()
  const batches = exteriorBatches(model)
  t.after(() => { batches.dispose(); model.dispose() })
  for (const [, build] of presets) for (const hinges of [{}, { hood: 1, trunk: .8, frontLeft: 1 }]) {
    poseCamry(model, build, { hinges })
    const base = collect(model, batches)
    batches.update(true, build.lowered)
    const optimized = collect(model, batches)
    assert.deepEqual(optimized.totals, base.totals)
    assert.deepEqual(optimized.bounds, base.bounds)
    assert.ok(optimized.draws < base.draws * .6, String(optimized.draws))
    batches.update(false, build.lowered)
    assert.deepEqual(collect(model, batches), base)
  }
})
