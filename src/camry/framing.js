import { Box3, Vector3 } from 'three'

// Work in camera axes so widely separated parts do not leave the empty
// corners of a world-axis bounding box on screen. Reuse vectors each frame.
export function createFrame() {
  const local = new Box3(), point = new Vector3()
  const right = new Vector3(), up = new Vector3(), normal = new Vector3()
  const visible = new Box3()
  const projected = new Box3()
  const origin = new Vector3()
  const points = []
  let count = 0
  function project(box, matrix) {
    const lo = box.min, hi = box.max
    for (let index = 0; index < 8; ++index) {
      point.set(index & 4 ? hi.x : lo.x, index & 2 ? hi.y : lo.y, index & 1 ? hi.z : lo.z)
      if (matrix) point.applyMatrix4(matrix)
      const p = points[count] ??= new Vector3()
      p.set(point.dot(right), point.dot(up), point.dot(normal))
      projected.expandByPoint(p)
      count++
    }
  }
  return (model, center, angle, elevation, camera, margin) => {
    const s = Math.sin(angle), c = Math.cos(angle)
    normal.set(-c * Math.cos(elevation), Math.sin(elevation), s * Math.cos(elevation))
    right.set(s, 0, c)
    up.crossVectors(normal, right)
    count = 0
    projected.makeEmpty()
    for (const part of model.parts) if (part.visible) {
      part.updateMatrix()
      project(part.userData.bounds, part.matrix)
    }
    if (model.lift?.root.visible) project(local.setFromObject(model.lift.root))
    if (!count) {
      center.set(0, .7, 0)
      return 12
    }
    const tangent = Math.tan(camera.fov * Math.PI / 360)
    projected.getCenter(origin)
    let d = 0
    for (let i = 0; i < count; ++i) {
      const p = points[i]
      const x = Math.abs(p.x - origin.x) / camera.aspect
      const y = Math.abs(p.y - origin.y)
      d = Math.max(d, Math.max(x, y) * margin / tangent + p.z - origin.z)
    }
    // Recenter once in perspective to remove the shift toward the near corner.
    visible.makeEmpty()
    for (let i = 0; i < count; ++i) {
      const p = points[i]
      const k = d / (d - p.z + origin.z)
      visible.expandByPoint(point.set((p.x - origin.x) * k, (p.y - origin.y) * k, 0))
    }
    origin.add(visible.getCenter(point))
    center.copy(right).multiplyScalar(origin.x).addScaledVector(up, origin.y).addScaledVector(normal, origin.z)
    return d
  }
}
