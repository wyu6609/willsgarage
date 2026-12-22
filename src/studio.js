import * as THREE from 'three'

// A neutral cyclorama with broad strip lights. Reflections travel across the
// paint and glazing as the camera moves. The small HDR map is generated once.
export function studioMap() {
  const w = 512,
    h = w / 2
  const data = new Float32Array(w * h * 4)
  const soft = (x, a, b) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  for (let j = 0; j < h; j++) {
    const y = Math.sin(Math.PI * ((j + 0.5) / h - 0.5))
    const sky = soft(y, -0.04, 0.66)
    const wall = 0.16 + 0.18 * sky + 0.42 * soft(-y, 0.18, 0.98)
    for (let i = 0; i < w; i++) {
      const theta = 2 * Math.PI * ((i + 0.5) / w - 0.5)
      const x = Math.cos(theta),
        z = Math.sin(theta)
      const panel = (distance, start, end) => 1 - soft(Math.abs(distance), start, end)
      const side =
        panel(y - 0.36 + 0.12 * x, 0.06, 0.235) * (0.2 + 2.95 * panel(x + 0.12, 0.42, 0.81))
      const back = panel(y - 0.64 + 0.15 * z, 0.12, 0.29) * panel(z - 0.12, 0.32, 0.82) * 2.4
      const top = soft(y, 0.73, 0.97) * 1.45
      const rim = panel(y - 0.047, 0.021, 0.062) * (0.2 + 0.5 * panel(z, 0.4, 0.95))
      const floor = panel(y + 0.29, 0.09, 0.24) * panel(x, 0.36, 0.76) * 0.52
      const n = (j * w + i) * 4
      const strip = panel(y - 0.19 - 0.09 * z, 0.009, 0.066) * (1.75 + 1.6 * panel(x, 0.56, 0.91))
      const long = panel(y - 0.58 + 0.15 * x, 0.04, 0.21) * panel(x - 0.38, 0.39, 0.78) * 1.44
      const screen = panel(y - 0.875 + 0.055 * z, 0.031, 0.08) * panel(x - 0.19, 0.2, 0.77) * 1.63
      const power =
        wall + side * 0.61 + back * 0.87 + top * 0.55 + rim + floor + strip + long + screen
      data[n] = power * (1.01 - 0.045 * sky)
      data[n + 1] = power
      data[n + 2] = power * (0.995 + 0.04 * sky)
      data[n + 3] = 1
    }
  }
  const map = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType)
  map.mapping = THREE.EquirectangularReflectionMapping
  map.needsUpdate = true
  return map
}

// Half-meter floor grid in world space. Filter the lines in screen pixels
// and let them disappear near the horizon before they become subpixel noise.
export function studioGrid(pixelRatio) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      pixelRatio: { value: pixelRatio },
      strength: { value: 1 },
      phase: { value: new THREE.Vector2() },
      travel: { value: 0 },
      speed: { value: 0 },
    },
    vertexShader: `
      varying vec2 tile;
      void main() {
        tile = position.xy * 2.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float pixelRatio, strength, travel, speed;
      uniform vec2 phase;
      varying vec2 tile;
      void main() {
        vec2 uv = tile * mix(1.,6.,travel) + phase;
        vec2 pixel = max(fwidth(uv), vec2(.00001)) * pixelRatio;
        vec2 dist = abs(fract(uv + .5) - .5) / pixel;
        vec2 line = (1. - smoothstep(vec2(.04), vec2(.91), dist))
                  * (1. - smoothstep(vec2(.065), vec2(.2), pixel));
        float fade = 1. - smoothstep(6., 21., length(tile));
        // Fade only the grid at the controls, never the tires or paint.
        fade *= smoothstep(0., 42. * pixelRatio, gl_FragCoord.y);
        float ink = .128 * max(line.x, line.y);
        if (travel > 0.) {
          // A 4 m grid remains readable when fine lines approach the horizon.
          vec2 spacing = abs(fract(uv / 8. + .5) - .5)*8./pixel;
          vec2 major = (1.-smoothstep(vec2(.28),vec2(1.24),spacing)) *
                        (1.-smoothstep(vec2(.7),vec2(1.4),pixel));
          float crosshair = 1.-smoothstep(1.4,2.4,length(spacing));
          ink = ink*(1.-.65*smoothstep(7.,18.,speed)) +
                .19*max(major.x,major.y) + .22*crosshair;
        }
        gl_FragColor = vec4(.21, .25, .29, strength * fade * ink);
      }`,
  })
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), material)
  grid.rotation.x = -Math.PI / 2
  grid.renderOrder = -1
  grid.layers.set(1) // Exclude from mirror captures and panel picking.
  return grid
}

// A few soft contact shadows keep the wheels planted without a shadow pass.
export function groundShadow(carrier = false, foot = false, trailer = false, halfWheelbase = 1.345) {
  const surface = document.createElement('canvas')
  surface.width = 512
  surface.height = 256
  const ctx = surface.getContext('2d')
  ctx.scale(512 / 7, 256 / 3.5)
  ctx.translate(3.5, 1.75)
  function spot(x, z, w, h, alpha) {
    ctx.save()
    ctx.translate(x, z)
    ctx.scale(w, h)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, 'rgba(10,11,13,' + alpha + ')')
    g.addColorStop(0.57, 'rgba(15,15,17,' + alpha * 0.72 + ')')
    g.addColorStop(1, 'rgba(21,21,23,0)')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  if (trailer) {
    spot(0, 0, 1.96, 1.21, 0.66)
    spot(-1.65, 0, 0.99, 0.4, 0.22)
    for (const z of [-0.884, 0.884]) {
      spot(0.16, z, 0.46, 0.26, 0.88)
      spot(0.16, z, 0.29, 0.19, 0.98)
    }
  } else if (foot) {
    spot(0, 0, 2.85, 1.42, 0.39)
    spot(0, 0, 1.85, 0.78, 0.63)
  } else if (carrier) {
    spot(-0.21, 0, 0.54, 0.31, 0.47)
    spot(0.04, 0, 0.57, 1.14, 0.31)
    for (const z of [-0.5, 0.5]) spot(0.065, z, 0.45, 0.44, 0.27)
  } else {
    spot(0, 0, 2.78, 1.33, 0.66)
    for (const s of [-1, 1]) {
      spot(s * 0.95, 0, 1.69, 1.13, 0.85)
      for (const z of [-0.805, 0.805]) {
        spot(halfWheelbase * s, z, 0.56, 0.369, 0.87)
        spot(halfWheelbase * s, z, 0.31, 0.214, 0.99)
      }
    }
  }
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 3.5),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(surface),
      transparent: true,
      depthWrite: false,
    }),
  )
  // Soften the cut at the very bottom of a wide, shallow viewport.
  plane.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'diffuseColor.a *= smoothstep(0., 29., gl_FragCoord.y);\n#include <opaque_fragment>',
    )
  }
  plane.rotation.x = -Math.PI / 2
  return plane
}
