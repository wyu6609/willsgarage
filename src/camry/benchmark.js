import { performance } from 'node:perf_hooks'
import { createCamry, poseCamry } from './model.js'
import { exteriorBatches } from './batches.js'
import { presets } from './config.js'

function record(root, batches) {
  let draws = 0, triangles = 0, bytes = 0
  const geometries = new Set()
  for (const group of [root, batches.root]) group.traverseVisible(mesh => {
    if (!mesh.isMesh) return
    draws++
    const g = mesh.geometry
    triangles += g.index.count / 3
    if (!geometries.has(g)) {
      geometries.add(g)
      bytes += g.index.array.byteLength
      for (const attr of Object.values(g.attributes)) bytes += attr.array.byteLength
    }
  })
  return { draws, triangles, bytes }
}

const samples = []
for (let i = 0; i < 8; ++i) {
  const begin = performance.now()
  const model = createCamry()
  const batches = exteriorBatches(model)
  samples.push(performance.now() - begin)
  if (!i) {
    const results = []
    for (const [preset, build] of presets) {
      poseCamry(model, build)
      const detailed = record(model.root, batches)
      batches.update(true, build.lowered)
      const parked = record(model.root, batches)
      batches.update(false, build.lowered)
      results.push({ preset, parts: model.parts.filter(p => p.visible).length,
        triangles: parked.triangles, fullMeshes: detailed.draws, parkedMeshes: parked.draws,
        visibleBufferMB: (parked.bytes / 1e6).toFixed(2) })
    }
    console.table(results)
  }
  batches.dispose()
  model.dispose()
}
const median = samples.slice(1).sort((a, b) => a - b)[3]
console.log('CPU setup including exterior batches, Node ' + process.version)
console.log('First ' + samples[0].toFixed(1) + ' ms, median of seven warm builds ' + median.toFixed(1) + ' ms')
console.log('Visible model geometry only. Excludes studio, textures, shading, GPU upload and frustum culling.')
