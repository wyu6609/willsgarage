import { Group, Mesh } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The non-hinged, permanently fitted components share one translation while
// parked. Merge their opaque surfaces by finish just once. The source meshes
// stay available to picking and the independent exploded and service poses.
const fixed = new Set(['body', 'aero', 'chassis', 'engine', 'cabin', 'lights', 'wiring', 'exhaust'])
export function exteriorBatches(model) {
  const root = new Group()
  const buckets = new Map()
  const originals = []
  for (const part of model.parts) {
    const { pivot, section } = part.userData
    if (pivot || !fixed.has(section)) continue
    for (const mesh of part.children) {
      const { material } = mesh
      if (material.transparent || material.userData.tachNeedle) continue
      if (!buckets.has(material)) buckets.set(material, [])
      buckets.get(material).push(mesh)
    }
  }
  for (const [material, meshes] of buckets) {
    if (meshes.length < 2) continue
    const geometry = mergeGeometries(meshes.map(mesh => mesh.geometry))
    if (!geometry) throw new Error('Cannot combine ' + meshes[0].name)
    root.add(new Mesh(geometry, material))
    originals.push(...meshes)
  }
  root.visible = false
  function update(enabled, lowered) {
    root.position.y = lowered ? -.022 : 0
    if (root.visible === enabled) return
    root.visible = enabled
    for (const mesh of originals) mesh.visible = !enabled
  }
  function dispose() {
    update(false, false)
    for (const mesh of root.children) mesh.geometry.dispose()
    root.removeFromParent()
  }
  return { root, update, dispose }
}
