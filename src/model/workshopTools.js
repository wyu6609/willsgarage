import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const steel = 0x939da9,
  black = 0x22262e,
  red = 0xcf281f,
  amber = 0xffb71a

// Millimetres in the fixture's local frame. A single batch per moving part
// lets the four corners share the same tool and lift geometry.
export function hardware(name, build) {
  const parts = []
  function add(g, color, x, y, z) {
    g.translate(x, y, z)
    const c = new T.Color(color)
    const rgb = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
    for (let i = 0; i < rgb.count; i++) rgb.setXYZ(i, c.r, c.g, c.b)
    g.setAttribute('color', rgb)
    parts.push(g.index ? g.toNonIndexed() : g)
  }
  function box(color, x, y, z, w, h, d, r = 0) {
    add(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), color, x, y, z)
  }
  function pin(color, x, y, z, radius, length, n = 16, upright = false) {
    const g = new T.CylinderGeometry(radius, radius, length, n)
    if (!upright) g.rotateX(Math.PI / 2)
    add(g, color, x, y, z)
  }
  build(box, pin, add)
  const geometry = mergeGeometries(parts).scale(0.001, 0.001, 0.001)
  const finish = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.34,
  })
  const mesh = new T.Mesh(geometry, finish)
  mesh.name = name
  return mesh
}

export function makeImpactWrench() {
  const body = hardware('Cordless impact wrench', (box, pin) => {
    // Rubber boots, alloy hammer case, air slots and a slide-in battery.
    pin(steel, 0, 0, 78, 30, 60)
    pin(black, 0, 0, 52, 29, 10)
    pin(black, 0, 0, 101, 39, 11)
    pin(red, 0, 0, 143, 41, 76)
    pin(black, 0, 0, 183, 39, 14)
    pin(red, 0, 0, 191, 30, 5)
    pin(black, 0, 0, 194, 20, 3)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) box(black, s * 39, 0, 149 + 7 * i, 5, 21, 3, 1)
      box(black, s * 40.5, 0, 124, 4, 24, 29, 2)
      box(steel, s * 43, 3, 124, 2, 3, 18)
      box(steel, s * 43, -3, 122, 2, 2, 14)
    }
    box(red, 0, -48, 139, 57, 77, 59, 12)
    box(black, 0, -97, 142, 43, 103, 51, 10)
    box(black, 0, -58, 106, 33, 26, 21, 4)
    box(red, 0, -139, 132, 67, 35, 81, 8)
    box(black, 0, -166, 124, 81, 47, 111, 7)
    box(red, 0, -161, 124, 82, 21, 104, 4)
    box(black, 0, -159, 71, 47, 15, 6, 2)
    for (let i = 0; i < 3; i++) box(0xa7f367, 11 * (i - 1), -159, 67, 7, 5, 2)
  })
  const socket = hardware('Rotating deep socket', (box, pin) => {
    pin(black, 0, 0, 15, 15, 46)
    pin(steel, 0, 0, 20, 15.4, 17)
    pin(steel, 0, 0, 44, 10, 17, 6)
    box(amber, 0, 15, 12, 4, 2, 36)
  })
  return { body, socket }
}
