import {
  BufferGeometry, Float32BufferAttribute, Group, Line, LineDashedMaterial,
  Mesh, MeshBasicMaterial, SphereGeometry, Vector3,
} from 'three'

// Anchor at the assembled part's bounds center. The installation pose (including
// ride height) is preserved when reversing the exploded translation.
export function createGuide() {
  const root = new Group()
  const lineGeometry = new BufferGeometry()
  const positions = new Float32BufferAttribute(new Float32Array(6), 3)
  const distances = new Float32BufferAttribute(new Float32Array(2), 1)
  lineGeometry.setAttribute('position', positions)
  lineGeometry.setAttribute('lineDistance', distances)
  const line = new Line(lineGeometry, new LineDashedMaterial({
    color: 0xd70b2b, dashSize: .042, gapSize: .023, depthTest: false, depthWrite: false,
    transparent: true, opacity: .93, toneMapped: false,
  }))
  line.frustumCulled = false
  line.renderOrder = 5
  const dot = new Mesh(new SphereGeometry(1, 12, 8), new MeshBasicMaterial({
    color: 0xd70b2b, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  }))
  dot.renderOrder = 6
  root.add(line, dot)
  root.visible = false
  const end = new Vector3(), travel = new Vector3()
  function update(part, amount, unitPerPixel) {
    root.visible = !!part?.visible && amount > .015
    if (!root.visible) return
    part.updateMatrix()
    part.userData.bounds.getCenter(end).applyMatrix4(part.matrix)
    travel.fromArray(part.userData.offset).multiplyScalar(amount)
    dot.position.copy(end).sub(travel)
    dot.scale.setScalar(unitPerPixel * 3.5)
    line.material.dashSize = unitPerPixel * 6
    line.material.gapSize = unitPerPixel * 4
    positions.setXYZ(0, ...dot.position)
    positions.setXYZ(1, ...end)
    distances.setX(1, travel.length())
    positions.needsUpdate = distances.needsUpdate = true
  }
  function dispose() {
    for (const item of [line, dot]) {
      item.geometry.dispose()
      item.material.dispose()
    }
    root.removeFromParent()
  }
  return { root, update, dispose }
}
