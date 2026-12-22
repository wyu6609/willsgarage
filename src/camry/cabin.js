import * as T from 'three'
import { revRpm } from './audio.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// US-market XV70 TRD. The factory interior package includes a fixed bench,
// red webbing and stitching, paddle shifters, and a 7-inch center display.
// https://www.toyota.com/content/dam/toyota/brochures/pdf/2022/camry_ebrochure.pdf
export const camryDriverEye = [-0.006, 1.116, 0.393]
export const camryDriverTarget = [-0.91, 0.853, 0.192]

const sides = [1, -1]
const tau = 2 * Math.PI
const V = (x, y, z) => new T.Vector3(x, y, z)
function mesh(group, material, geometry, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, material)
  object.position.set(x, y, z)
  group.add(object)
  return object
}
function box(group, m, x, y, z, length, height, width, r = 0, tilt = 0) {
  const shape = r ? new RoundedBoxGeometry(length, height, width, 1, r) : new T.BoxGeometry(length, height, width)
  return mesh(group, m, shape.rotateZ(tilt), x, y, z)
}
function pin(group, m, x, y, z, radius, length, axis = 'x', count = 16) {
  const g = new T.CylinderGeometry(radius, radius, length, count)
  if (axis === 'x') g.rotateZ(Math.PI / 2)
  if (axis === 'z') g.rotateX(Math.PI / 2)
  return mesh(group, m, g, x, y, z)
}
function seam(group, m, points, r, n = 16, closed = false) {
  const path = new T.CatmullRomCurve3(points.map(p => V(...p)), closed)
  return mesh(group, m, new T.TubeGeometry(path, n, r, 5, closed))
}
function frame(group, x, y, z, tilt) {
  const parent = new T.Group()
  parent.position.set(x, y, z)
  parent.rotation.z = tilt
  group.add(parent)
  return parent
}
function ring(group, m, x, y, z, radius, thickness, segments = 32) {
  return mesh(group, m, new T.TorusGeometry(radius, thickness, 6, segments).rotateY(Math.PI / 2), x, y, z)
}
function grid(group, finish, rows, cols, surface) {
  const pos = [], indices = [], uv = []
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= cols; col++) {
      const ix = pos.length / 3
      const u = col / cols, t = row / rows
      pos.push(...surface(u * 2 - 1, t))
      uv.push(u, t)
      if (row && col) indices.push(ix - cols - 2, ix - 1, ix, ix, ix - cols - 1, ix - cols - 2)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  mesh(group, finish, g)
}

// A perforated insert, padded seam shadows and two rows of actual stitches.
// Procedural pixels let both bucket seats and the fixed bench share a map.
function leather() {
  const w = 256, h = 512
  const data = new Uint8Array(w * h * 4)
  for (let i = 0; i < h; i++) {
    const edge = 74 - 8 * Math.sin(i * Math.PI / h)
    for (let j = 0; j < w; j++) {
      const u = Math.abs(j - 127.5)
      const stitch = Math.abs(Math.abs(u - edge) - 2.5) < 0.75 && i % 8 < 6
      const dot = (j + (Math.floor(i / 6) % 2) * 3) % 6 < 2 && i % 6 < 2
      const groove = Math.min(1, Math.abs(i % 128 - 58) / 8)
      const level = Math.round(u < edge
        ? (dot ? 27 : 68) * (0.62 + 0.38 * groove)
        : 44 + Math.min(5, Math.abs(u - edge)))
      const grey = Math.abs(u - edge) < 1 ? 13 : level
      const at = 4 * (i * w + j)
      data[at] = stitch ? 229 : grey
      data[at + 1] = stitch ? 39 : grey + 1
      data[at + 2] = stitch ? 46 : grey + 4
      data[at + 3] = 255
    }
  }
  const map = new T.DataTexture(data, w, h)
  map.colorSpace = T.SRGBColorSpace
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return new T.MeshStandardMaterial({ map, roughness: 0.77, side: T.DoubleSide })
}

// Slanted embroidered letters in the local Y/Z plane, readable from -X.
function embroidery(parent, mat, point, scale) {
  const points = []
  function stroke(y1, z1, y2, z2, width) {
    const dy = y2-y1, dz = z2-z1, h = width / (2 * Math.hypot(dy, dz))
    const pt = (y,z,s) => [0, y + s * dz * h, z - s * dy * h + y * 0.17]
    const a = pt(y1,z1,1), b = pt(y1,z1,-1), c = pt(y2,z2,1), d = pt(y2,z2,-1)
    points.push(...a,...b,...d,...a,...d,...c)
  }
  stroke(4,-18,4,-6,2.4)
  stroke(4,-12,-5,-12,3)
  stroke(5,-4,-5,-4,2.8)
  stroke(4,-4,4,4,2.4)
  stroke(4,4,0,4,2.8)
  stroke(0,-3,0,4,2.2)
  stroke(0,0,-4.5,5,2.7)
  stroke(5,8,-5,8,2.8)
  stroke(4,8,4,15,2.5)
  stroke(4,15,2,17,2.6)
  stroke(2,17,-2,17,2.7)
  stroke(-2,17,-4,15,2.6)
  stroke(-4,15,-4,8,2.5)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.computeVertexNormals()
  return mesh(parent,mat,g.scale(scale,scale,scale),...point)
}

function seats(k, m) {
  const rear = k.group('Fixed rear bench', 'cabin', [0.25, 0.93, 0])
  box(rear, m.trim, 0.82, 0.297, 0, 0.436, 0.084, 1.32, 0.019)
  box(rear, m.interior, 0.82, 0.385, 0, 0.496, 0.151, 1.367, 0.06)
  box(rear, m.interior, 1.081, 0.697, 0, 0.15, 0.552, 1.316, 0.054, -0.332)
  box(rear, m.trim, 1.005, 0.737, 0, 0.062, 0.388, 0.31, 0.027, -0.332)
  box(rear, m.interior, 1.158, 0.988, 0, 0.128, 0.111, 0.245, 0.042)
  for (const s of sides) {
    const seat = k.group(s > 0 ? 'Driver sport seat' : 'Front passenger sport seat', 'cabin', [0.04, 0.56, 0.46 * s])
    const center = s * 0.393
    for (const sign of sides) {
      const z = center + 0.175 * sign
      box(seat, m.metal, -0.118, 0.276, z, 0.48, 0.042, 0.036)
      box(seat, m.trim, -0.113, 0.319, z, 0.352, 0.055, 0.05, 0.009)
    }
    box(seat, m.trim, -0.126, 0.35, center, 0.484, 0.074, 0.472, 0.03)
    box(seat, m.interior, -0.13, 0.388, center, 0.495, 0.095, 0.486, 0.043)
    box(seat, m.interior, 0.126, 0.696, center, 0.128, 0.59, 0.435, 0.054, -0.215)
    pin(seat, m.trim, 0.04, 0.385, s * 0.625, 0.047, 0.031, 'z')
    box(seat, m.metal, -0.194, 0.355, s * 0.633, 0.092, 0.021, 0.017, 0.008)
    for (const back of [false, true]) {
      const target = back ? rear : seat
      const z = back ? s * 0.436 : center
      function face(u,t) {
        const a = Math.abs(u)
        const wing = Math.exp(-(((a - 0.77) / 0.19) ** 2)) * Math.sin(Math.PI * t)
        const inset = Math.abs(2*t-1) ** 8
        const padding = (back ? 0.039 : 0.075) * wing - (back ? 0.022 : 0.038) * a ** 10 - 0.021 * inset
        const x = back ? 0.918 + 0.173*t : -0.012 + 0.128*t
        return [x - padding, 0.404 + (back ? 0.553 : 0.573)*t, z + u * (0.25 - (back ? 0.018 : 0.049)*t**3)]
      }
      function pad(u,t) {
        const a = Math.abs(u)
        const edge = (2*t-1)**8
        const bolster = Math.exp(-(((a-0.77)/0.18)**2)) * Math.sin(Math.PI*t)
        const y = (back ? 0.487 : 0.465) - 0.026*t + 0.054*bolster - 0.038*a**8 - 0.035*edge
        return [(back ? 0.562 : -0.38) + t*0.466, y, z + u * 0.247]
      }
      for (const surface of [face, pad]) {
        grid(target, m.leather, 18, 24, surface)
        // Return the outer edges to the rigid foam shell.
        for (const side of sides) {
          grid(target, m.interior, 18, 1, (v,t) => {
            const p = surface(side,t)
            const d = (1-v)/2
            p[2] -= side * 0.046 * d
            if (surface === face) p[0] += 0.051 * d
            else p[1] -= 0.05 * d
            return p
          })
          grid(target, m.interior, 1, 24, (u,t) => {
            const p = surface(u,(side+1)/2)
            p[2] -= u * 0.046 * t
            if (surface === face) {
              p[0] += 0.051 * t
              p[1] -= side * 0.027 * t * (1 - u*u)
            } else {
              p[0] -= side * 0.04 * t * (1 - u*u)
              p[1] -= 0.05 * t
            }
            return p
          })
        }
      }
      for (const sign of sides) {
        const path = Array.from({length: 9}, (_,i) => {
          const p = face(sign * 0.63, 0.604 + 0.335*i/8)
          p[0] -= 0.0025
          return p
        })
        if (!back) seam(target, m.cream, path, 0.004, 10)
        pin(target, m.chrome, back ? 1.133 : 0.17, back ? 0.967 : 0.993, z + sign * 0.073, 0.0055, 0.071, 'y', 8)
      }
      const rest = frame(target, back ? 1.127 : 0.158, back ? 1.034 : 1.086, z, -0.077)
      box(rest, m.interior, 0, 0, 0, 0.128, back ? 0.125 : 0.185, 0.251, 0.047)
      if (!back) {
        embroidery(rest, m.red, [-0.0648,0.007,0], 0.0028)
        for (const sign of sides) box(rest, m.red, -0.0645, 0, 0.074*sign, 0.001, 0.112, 0.0016)
      }
      box(target, m.black, back ? 0.883 : 0.01, 0.453, z - s*0.237, 0.035, 0.08, 0.043, 0.009, -0.12)
      box(target, m.red, back ? 0.886 : 0.013, 0.494, z - s*0.237, 0.025, 0.005, 0.032)
    }
    const belt = k.group(s > 0 ? 'Left red seat belts' : 'Right red seat belts', 'cabin', [0, 0.18, s * 0.665])
    box(belt, m.trim, 0.205, 1.168, s*0.687, 0.079, 0.061, 0.024, 0.012)
    grid(belt, m.webbing, 9, 1, (u,t) => [0.21 - 0.092*t + 0.0235*u, 1.176 - 0.892*t, s*(0.677 + 0.067*Math.min(1,t*2.55))])
    box(belt, m.metal, 0.16, 0.714, s*0.74, 0.053, 0.04, 0.013, 0.005)
    grid(belt, m.webbing, 14, 1, (u,t) => [1.113 - 0.242*t - 0.02*Math.sin(Math.PI*t), 0.965 - 0.501*t, s*(0.62 + 0.0235*u + 0.026*t)])
  }
}


// Reusable bitmap for the dark gauges and OEM-style home screen. Rendering
// into texture data once keeps all ticks, numerals and legends in two draws.
function screen(w, h, draw) {
  const buffer = new Uint8Array(w*h*4)
  function rect(x, y, width, height, rgb) {
    const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y))
    const x1 = Math.min(w, Math.round(x + width)), y1 = Math.min(h, Math.round(y + height))
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
      const at = 4*((h - 1 - j)*w+i)
      buffer[at] = rgb >> 16
      buffer[at+1] = rgb >> 8
      buffer[at+2] = rgb
      buffer[at+3] = 255
    }
  }
  function line(x, y, x1, y1, weight, rgb) {
    const n = Math.max(1,Math.ceil(Math.hypot(x1-x, y1-y)))
    for (let i = 0; i <= n; i++) {
      rect(x+(x1-x)*i/n - weight/2, y+(y1-y)*i/n - weight/2, weight, weight, rgb)
    }
  }
  const font = {
    0:'75557',1:'26227',2:'71747',3:'71717',4:'55711',5:'74717',6:'74757',7:'71111',8:'75757',9:'75717',
    A:'25755',B:'65656',C:'74447',D:'65556',E:'74647',F:'74644',G:'74557',H:'55755',I:'72227',
    K:'55655',L:'44447',M:'57755',N:'57775',O:'75557',P:'75744',R:'75655',S:'74717',T:'72222',
    U:'55557',V:'55552',W:'55775',Y:'55222',Z:'71247',':':'02020','.':'00002','-':'00700',
  }
  function text(str, x, y, scale = 3, rgb = 0xeef2ff) {
    let xx = Math.round(x - (str.length*4 - 1)*scale/2)
    for (const ch of str) {
      const code = font[ch]
      if (code) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) {
        if (Number(code[j]) & (4 >> i)) rect(xx+scale*i,y+scale*(j-2),scale,scale,rgb)
      }
      xx += 4*scale
    }
  }
  rect(0,0,w,h,0x0d1016)
  draw(rect, line, text)
  const map = new T.DataTexture(buffer, w, h)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return new T.MeshBasicMaterial({ map, toneMapped: false })
}

function meters(rect, line, text) {
  const scarlet = 0xfc2c36
  for (const s of sides) {
    const cx = 450 + 288*s, cy = 151
    function radial(a,r) {return [cx+Math.cos(a)*r,cy+Math.sin(a)*r]}
    function arc(from, to, r, width, color) {
      for (let i = 0; i < 120; i++) {
        const ang = t => from + (to-from)*t/120
        line(...radial(ang(i), r), ...radial(ang(i+1),r), width, color)
      }
    }
    arc(0, tau, 140, 7, 0x666970)
    arc(0, tau, 132, 3, 0x45464b)
    arc(tau * 0.375, tau * 1.125, 125, 5, scarlet)
    arc(tau * 0.375, tau * 1.125, 74, 5, 0x4d2129)
    if (s < 0) arc(tau, tau*1.125, 118, 9, scarlet)
    for (let i = 0; i <= 80; i++) {
      const a = tau * (0.375 + 0.75*i/80)
      const major = i % 10 === 0
      const color = i > 65 && s < 0 ? scarlet : 0xe6eaf2
      line(...radial(a,122),...radial(a,major ? 103 : i % 5 ? 116 : 111), major ? 4 : 2, color)
      if (major) text(String(s > 0 ? 2*i : i/10), ...radial(a,89), 3, color)
    }
    text(s > 0 ? 'MPH' : 'RPM',cx,cy-36,3)
    if (s > 0) line(...radial(tau*0.375,-19),...radial(tau*0.375,116), 5, scarlet)
    arc(0,tau,8,12,0x25282c)
    arc(0,tau,12,2,0x80818a)
    arc(0.6,2.54,106,3,0x9899a6)
    text(s > 0 ? 'E     F' : 'C     H',cx,cy+64,4)
    line(...radial(s > 0 ? 1.08 : 2.4,92),...radial(s > 0 ? 1.08 : 2.4,110), 4, scarlet)
  }
  rect(331,47,238,214,0x111924)
  rect(331,83,238,3,scarlet)
  rect(331,225,238,2,0x727682)
  text('P',356,64,4)
  text('72 F',523,64,3)
  text('0',450,141,13)
  text('MPH',450,195,4)
  text('TRD',450,242,4,scarlet)
}

function multimedia(rect, line, text) {
  const blue = 0x81caff
  rect(0,0,560,315,0x122844)
  rect(0,0,560,47,0x102039)
  rect(0,47,560,3,blue)
  text('HOME',53,22,4)
  text('10:22',285,22,5)
  for (let i=0;i<4;i++) rect(487+10*i,32-i*6,7,5+6*i,0xffffff)
  rect(11,61,294,240,0x152036)
  text('TRIP INFO',144,84,4)
  text('MPG',50,122,3,blue)
  for (let i=0;i<3;i++) rect(28,153+44*i,259,2,0x455467)
  for (let i=0;i<17;i++) {
    const n = Math.round(46 + 45*Math.sin(i*0.61)**2 + 25*Math.sin(i*1.3))
    rect(34+i*15,279-n,12,n,0x5097cf)
    rect(34+i*15,278-n,12,4,blue)
  }
  line(28,222,289,182,2,0xf4b543)
  for (const y of [61,187]) {
    rect(316,y,232,114,0x243e60)
    rect(316,y,232,3,0x71a1d6)
  }
  text('AUDIO',435,94,4,blue)
  text('FM 102.7',435,137,5)
  text('PHONE',435,222,4,blue)
  text('NO DEVICE',435,261,4)
}

// Only the pointer moves. A separate two-triangle mesh avoids uploading
// the 900 x 300 dial texture every animation frame. Its axis and pivot
// are in cluster space so the same rotation works after material batching.
const tachAngle = rpm => tau * (0.375 + 0.75 * rpm / 8000)
const idleAngle = tachAngle(revRpm(0))
function tachometer(pod, dial) {
  dial.updateMatrix()
  const center = V(0.006, -0.0004, 0.1152)
  const material = new T.MeshBasicMaterial({ color: 0xfc2c36, toneMapped: false })
  material.userData.tachNeedle = true
  const needle = new T.PlaneGeometry(0.041, 0.0021)
    .rotateY(Math.PI / 2).translate(0, 0, -0.026).rotateX(-idleAngle)
    .translate(center.x, center.y, center.z).applyMatrix4(dial.matrix)
  mesh(pod, material, needle)
  pod.userData.tach = {
    pivot: center.applyMatrix4(dial.matrix),
    axis: V(1, 0, 0).applyQuaternion(dial.quaternion),
  }
}

export function updateTach(model, rpm) {
  const pod = model.parts.find(part => part.userData.tach)
  if (!pod) return
  const { pivot, axis } = pod.userData.tach
  const needle = pod.children.find(child => child.material?.userData.tachNeedle)
  if (!needle) return
  const angle = tachAngle(Number.isFinite(rpm) ? T.MathUtils.clamp(rpm, 0, 8000) : revRpm(0))
  needle.quaternion.setFromAxisAngle(axis, idleAngle - angle)
  needle.position.copy(pivot).applyQuaternion(needle.quaternion).negate().add(pivot)
}

// The airbag, spokes and paddles share a tilted axis through the column.
function steering(k,m) {
  const parent = k.group('TRD wheel and paddle shifters','cabin',[-0.26,0.46,0.38])
  const wheel = frame(parent, -0.487,0.789,0.393,0.298)
  pin(wheel,m.trim,-0.068,0,0,0.035,0.115)
  ring(wheel,m.black,0,0,0,0.171,0.019,56)
  ring(wheel,m.red,0.0158,0,0,0.161,0.0018,56)
  for (const s of sides) {
    box(wheel,m.trim,-0.002,-0.013,0.101*s,0.046,0.06,0.13,0.017).rotation.x = s*0.115
    box(wheel,m.metal,0.015,-0.033,0.11*s,0.011,0.012,0.089,0.005).rotation.x = s*0.107
    box(wheel,m.trim,0.002,-0.115,0.026*s,0.033,0.112,0.022,0.009).rotation.x = s*0.27
    box(wheel,m.metal,0.017,-0.112,0.035*s,0.008,0.112,0.008,0).rotation.x = s*0.27
    box(wheel,m.black,0.021,-0.007,s*0.104,0.014,0.049,0.058,0.006)
    pin(wheel,m.metal,0.029,-0.005,s*0.105,0.016,0.005)
    pin(wheel,m.black,0.032,-0.005,s*0.105,0.013,0.005)
    for (const sign of sides) {
      box(wheel,m.cream,0.035,0.004,0.105*s+sign*0.004,0.001,0.002,0.003)
      pin(wheel,m.metal,0.029,-0.015*sign-0.007,s*0.128,0.004,0.002,'x',8)
    }
    box(wheel,m.metal,-0.043,0.013,s*0.14,0.012,0.104,0.027,0.006).rotation.x = s*0.26
    box(wheel,m.black,-0.036,0.045,s*0.131,0.002,0.003,0.014)
    if (s < 0) box(wheel,m.black,-0.036,0.045,s*0.131,0.002,0.014,0.003)
    pin(wheel,m.trim,-0.096,0.021,s*0.107,0.009,0.15,'z')
    pin(wheel,m.black,-0.096,0.021,s*0.18,0.014,0.049,'z')
  }
  box(wheel,m.interior,0.01,-0.01,0,0.071,0.142,0.158,0.033)
  pin(wheel,m.gloss,0.047,0.002,0,0.03,0.004).scale.y = 0.698
  for (const [r,y,z] of [[0.028,0.002,0.66],[0.009,0.002,1.81],[0.022,0.009,0.305]]) {
    ring(wheel,m.chrome,0.05,y,0,r,0.0016,22).scale.y = z
  }
}


// Driver-oriented center stack with the XV70's curved metallic return.
function dashboard(k,m) {
  const dash = k.group('Instrument panel and glove box', 'cabin', [-0.48,0.86,0])
  box(dash,m.interior,-0.809,0.756,0,0.315,0.286,1.483,0.065)
  box(dash,m.trim,-0.918,0.503,0,0.067,0.496,1.53,0.023)
  box(dash,m.interior,-0.763,0.581,-0.43,0.238,0.219,0.56,0.045)
  box(dash,m.trim,-0.636,0.617,-0.41,0.035,0.041,0.145,0.017)
  box(dash,m.black,-0.615,0.624,-0.41,0.011,0.012,0.127)
  // Padded crash rail runs out to both demisters under the windshield.
  grid(dash,m.black,1,28,(u,t) => {
    const q = u*u
    return t ? [-1.05 + 0.18*q,0.96 - 0.04*q,0.76*u] : [-1.043 + 0.19*q,0.937 - 0.026*q,0.748*u]
  })
  grid(dash,m.interior,9,28,(u,t) => {
    const x = -1.043 + 0.19*u*u + t*(0.397 - 0.19*u*u)
    return [x,0.937 - 0.026*u*u - 0.014*t*t,0.748*u]
  })
  grid(dash,m.interior,6,28,(u,t) => [-0.646 + 0.013*Math.sin(Math.PI*t),0.923 - 0.026*u*u - 0.189*t,0.748*u])
  for (const s of sides) {
    box(dash,m.interior,-0.815,0.699,s*0.757,0.28,0.393,0.038,0.018)
    const defrost = box(dash,m.black,-0.951,0.932,s*0.207,0.032,0.007,0.34)
    defrost.rotation.y = 0.146*s
    for (let i = 0; i<12;i++)
      box(dash,m.trim,-0.93+0.028*i/6,0.94-0.01*i/12,s*(0.052+0.028*i),0.025,0.002,0.005)
    box(dash,m.metal,-0.633,0.795,s*0.668,0.046,0.102,0.134,0.014)
    box(dash,m.black,-0.610,0.795,s*0.668,0.012,0.088,0.12,0.005)
    for (let i = -2; i<=2;i++) box(dash,m.trim,-0.601,0.794+i*0.015,s*0.668,0.011,0.004,0.117)
    box(dash,m.chrome,-0.594,0.794,0.67*s,0.005,0.009,0.029)
  }
  box(dash,m.trim,-0.631,0.77,-0.377,0.039,0.102,0.462,0.008)
  for (let i=0; i<35; i++)
    box(dash,m.metal,-0.611,0.77,-0.583+0.012*i,0.001,0.071,0.002).rotation.x = 0.37
  seam(dash,m.chrome,[[-0.6,0.73,-0.744],[-0.596,0.721,-0.441],[-0.592,0.691,-0.231],[-0.587,0.645,-0.169],[-0.551,0.472,-0.141]],0.006)
  seam(dash,m.red,[[-0.62,0.854,-0.733],[-0.624,0.854,-0.52],[-0.624,0.862,-0.18]],0.0012)
  // Meter lenses sit under a projecting brow rather than on the dashboard top.
  const pod = k.group('Twin gauges and TRD meter','cabin',[-0.22,1.14,0.42])
  const c = frame(pod,-0.608,0.835,0.393,0.246)
  c.scale.set(1,0.90,0.90)
  box(c,m.black,-0.045,0,0,0.096,0.154,0.379,0.025)
  mesh(c,screen(900,300,meters),new T.PlaneGeometry(0.36,0.12).rotateY(Math.PI/2),0.0045,0,0)
  tachometer(pod,c)
  for (const s of sides) {
    ring(c,m.metal,0.007,0,s*0.1152,0.0578,0.0025)
    box(c,m.trim,0.003,0,s*0.186,0.03,0.135,0.014,0.005)
  }
  box(c,m.trim,0.003,0.074,0,0.074,0.014,0.371,0.006)
  box(c,m.interior,-0.068,0.076,0,0.102,0.025,0.348,0.011)
  // Black tablet bezel, corner knobs and four shortcut keys per side.
  const panel = k.group('Seven-inch touchscreen and climate controls','cabin',[-0.23,0.65,-0.41])
  const center = frame(panel,-0.588,0.843,0,0.205)
  box(center,m.gloss,-0.04,-0.118,0,0.129,0.485,0.306,0.031)
  box(center,m.trim,0.023,0.047,0,0.042,0.178,0.281,0.016)
  box(center,m.gloss,0.045,0.047,0,0.011,0.152,0.263,0.005)
  // 155 x 87 mm active area gives a 7-inch diagonal.
  mesh(center,screen(560,315,multimedia),new T.PlaneGeometry(0.155,0.087).rotateY(Math.PI/2),0.052,0.048,0)
  for (const s of sides) {
    for (let i = 0; i<4;i++) {
      const y = 0.028+i*0.022
      box(center,m.trim,0.053,y,0.102*s,0.005,0.018,0.034)
      box(center,m.cream,0.056,y,0.102*s,0.001,0.0015,0.014+i*0.002)
    }
    pin(center,m.metal,0.056,0.002,0.104*s,0.014,0.017)
    pin(center,m.black,0.064,0.002,0.104*s,0.012,0.01)
    box(center,m.black,0.025,-0.089,s*0.076,0.009,0.061,0.113)
    for(let i=-2;i<=2;i++) box(center,m.trim,0.03,-0.089+i*0.011,s*0.076,0.012,0.003,0.114)
    box(center,m.chrome,0.038,-0.089,s*0.075,0.003,0.006,0.021)
    pin(center,m.metal,0.035,-0.163,s*0.104,0.025,0.029)
    pin(center,m.black,0.045,-0.163,s*0.104,0.022,0.018)
    box(center,m.cream,0.055,-0.147,s*0.104,0.002,0.006,0.0015)
    for (let i=0;i<7;i++) {
      box(center,m.trim,0.026,-0.187+s*0.014,0.021*(i-3),0.009,0.022,0.018)
      box(center,m.cream,0.031,-0.187+s*0.014,0.021*(i-3),0.001,0.002,0.008)
    }
  }
  box(center,m.trim,0.029,-0.089,0,0.019,0.031,0.032,0.006)
  seam(center,m.red,[[0.04,-0.083,0],[0.04,-0.095,0.009],[0.04,-0.095,-0.009]],0.0013,12,true)
  pin(panel,m.chrome,-0.60,0.727,0.199,0.022,0.032)
  pin(panel,m.black,-0.583,0.727,0.199,0.02,0.008)
  box(panel,m.red,-0.578,0.733,0.199,0.001,0.003,0.013)
  seam(panel,m.chrome,[[-0.602,0.849,0.184],[-0.565,0.795,0.17],[-0.53,0.666,0.159],[-0.499,0.538,0.153],[-0.408,0.474,0.121]],0.006)
}

function rearview(k,m) {
  const mirror = k.group('Interior rearview mirror','cabin',[-0.09,1.08,-0.235])
  // Glass mount at 80% of the way up the curved centerline.
  box(mirror,m.black,-0.479,1.293,0,0.131,0.024,0.119,0.01,0.49)
  seam(mirror,m.trim,[[-0.47,1.289,0],[-0.444,1.24,0],[-0.38,1.22,0]],0.012,9)
  const housing = frame(mirror,-0.373,1.223,0,0)
  housing.rotation.y = -0.18
  box(housing,m.black,0,0,0,0.035,0.073,0.241,0.017)
  box(housing,m.mirror,0.016,0,0,0.005,0.059,0.224,0.002)
  box(housing,m.trim,0.01,-0.039,0,0.023,0.008,0.039,0.003)
}

function consoleTrim(k,m) {
  const tunnel = k.group('Gear selector and center console','cabin',[0.06,0.82,-0.29])
  box(tunnel,m.trim,-0.126,0.36,0,0.981,0.21,0.255,0.032)
  box(tunnel,m.black,-0.511,0.485,0,0.19,0.063,0.225,0.03)
  box(tunnel,m.gloss,-0.218,0.451,0,0.625,0.047,0.234,0.022)
  box(tunnel,m.interior,0.19,0.481,0,0.346,0.156,0.245,0.046)
  for (const s of sides) {
    box(tunnel,m.metal,-0.22,0.471,s*0.113,0.512,0.005,0.009)
    box(tunnel,m.red,0.204,0.559,s*0.082,0.228,0.0013,0.0015)
    pin(tunnel,m.metal,-0.173 + 0.062*s,0.477,-0.051,0.048,0.008,'y',24)
    pin(tunnel,m.black,-0.173 + 0.062*s,0.482,-0.051,0.045,0.005,'y',24)
    ring(tunnel,m.trim,-0.173+0.062*s,0.485,-0.051,0.038,0.002,20).rotation.z = Math.PI/2
  }
  box(tunnel,m.trim,-0.238,0.479,0.055,0.149,0.014,0.084,0.006)
  const gaiter = new T.CylinderGeometry(0.012,0.04,0.077,13)
  mesh(tunnel,m.black,gaiter,-0.239,0.519,0.055).scale.x=1.72
  seam(tunnel,m.red,[[-0.17,0.485,0.055],[-0.207,0.527,0.055],[-0.222,0.554,0.055]],0.0015,7)
  pin(tunnel,m.chrome,-0.239,0.556,0.055,0.011,0.042,'y')
  box(tunnel,m.metal,-0.24,0.581,0.055,0.065,0.052,0.05,0.024)
  box(tunnel,m.interior,-0.24,0.596,0.055,0.08,0.041,0.055,0.02)
  embroidery(tunnel,m.red,[-0.24,0.617,0.055],0.00083).rotation.z=-Math.PI/2
  for (let j=0;j<3;j++) {
    box(tunnel,m.trim,-0.054-j*0.018,0.48,0.06,0.015,0.009,0.065)
    box(tunnel,m.cream,-0.054-j*0.018,0.485,0.06,0.005,0.002,0.019)
  }
}

function floor(k,m) {
  const carpet = k.group('Floor and TRD mats','cabin',[0,-0.3,0])
  // Leave a channel beneath the cabin for the resonator and formed shield.
  for (const s of sides) {
    box(carpet,m.trim,0.031,0.238,0.432*s,1.968,0.034,0.674)
  }
  box(carpet,m.trim,0.031,0.250,0,1.968,0.010,0.190)
  // Turn the rear carpet up with the seat pan ahead of the subframe.
  // The exhaust bifurcates beneath this step into the rear silencers.
  box(carpet,m.trim,1.090,0.331,0,0.219,0.010,1.065,0,0.787)
  for (const s of sides) {
    box(carpet,m.trim,0.015,0.256,s*0.799,1.863,0.047,0.116,0.015)
    box(carpet,m.trim,-0.903,0.4,s*0.777,0.104,0.309,0.119,0.029)
    box(carpet,m.trim,1.166,0.578,s*0.65,0.401,0.655,0.044,0.021)
    box(carpet,m.trim,1.166,0.732,s*0.742,0.401,0.025,0.172,0.01)
    box(carpet,m.black,-0.568,0.26,s*0.425,0.545,0.01,0.487,0.004)
    for (const sign of sides) {
      box(carpet,m.red,-0.568,0.266,s*0.425 + sign*0.239,0.538,0.002,0.003)
      box(carpet,m.red,-0.568+sign*0.268,0.266,s*0.425,0.003,0.002,0.481)
    }
    embroidery(carpet,m.red,[-0.422,0.266,0.425*s],0.0026).rotation.z=-Math.PI/2
    box(carpet,m.black,0.402,0.26,s*0.425,0.392,0.01,0.487,0.004)
  }
  const pedals = k.group('Brushed aluminum pedals','cabin',[-0.23,-0.11,0.46])
  for (const [z,h,w] of [[0.272,0.135,0.048],[0.406,0.071,0.107],[0.602,0.156,0.058]]) {
    const f = frame(pedals,-0.77,0.386,z,0.325)
    if (z < 0.6) {
      box(f,m.trim,-0.015,0.064,0,0.019,0.173,0.023)
      box(f,m.trim,-0.078,0.147,0,0.151,0.026,0.023)
    } else {
      box(f,m.trim,-0.073,0,0,0.144,h+0.007,w+0.005,0.007)
    }
    box(f,m.metal,0,0,0,0.013,h,w,0.006)
    const n = Math.floor(h/0.021)
    for (let j=0;j<n;j++)
      box(f,m.black,0.007,0.019*(j-(n-1)/2),0,0.004,0.006,w*0.76)
  }
}

export function addCabin(k) {
  const finish = (color,roughness) => new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide})
  const m = {
    ...k.m, leather: leather(), cream: finish(0xdddcd8,0.55), webbing: finish(0xcc1723,0.89),
  }
  floor(k,m)
  seats(k,m)
  consoleTrim(k,m)
  steering(k,m)
  dashboard(k,m)
  rearview(k,m)
}
