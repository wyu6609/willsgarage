import * as T from 'three'
import { studioMap, studioGrid, groundShadow } from '../studio.js'
import { exteriorBatches } from './batches.js'
import { createWheelService } from './wheelService.js'
import { createLift } from './lift.js'
import { createCamry, inSection, installed, poseCamry, smooth } from './model.js'
import { mods } from './config.js'
import { revDuration, revRpm } from './audio.js'
import { camryDriverEye, camryDriverTarget, updateTach } from './cabin.js'
import { createGuide } from './guide.js'
import { createFrame } from './framing.js'
import { approach, limit, nearerAngle, transition, views, serviceLabel } from './motion.js'

export function mountCamry(canvas, initial, events) {
  const model = createCamry()
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = .89
  const scene = new T.Scene()
  model.lift = createLift()
  const batches = exteriorBatches(model)
  model.tool = createWheelService()
  scene.add(model.lift.root, model.tool.root, batches.root)
  const camera = new T.PerspectiveCamera(19, 1, .025, 160)
  camera.layers.enable(1)
  const env = studioMap()
  const pmrem = new T.PMREMGenerator(renderer)
  const illumination = pmrem.fromEquirectangular(env)
  scene.environment = illumination.texture
  scene.environmentIntensity = .81
  env.dispose()
  pmrem.dispose()
  scene.add(model.root, new T.HemisphereLight(0xf4f6ff, 0xd5d1cb, .51))
  for (const s of [-1, 1]) {
    const key = new T.DirectionalLight(0xfffcf8, .89)
    key.position.set(-4 * s, 4.35, 9 * s)
    scene.add(key)
  }
  const grid = studioGrid(1), shadow = groundShadow(false, false, false, 1.4125)
  scene.add(grid, shadow)
  const ray = new T.Raycaster(), pointer = new T.Vector2()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const advance = transition(initial.build)
  const frameCar = createFrame()
  const guide = createGuide()
  scene.add(guide.root)
  let highlighted = null
  const center = new T.Vector3(), detail = new T.Vector3()
  const target = new T.Vector3(), eye = new T.Vector3(...camryDriverEye)
  const cabinTarget = new T.Vector3(...camryDriverTarget)
  const ctrl = new AbortController()
  const listen = (el, key, fn, opts) => el.addEventListener(key, fn, { signal: ctrl.signal, ...opts })
  const hinges = {}, fingers = new Map()
  let state = initial, frame = 0, last = 0, first = true, alive = true
  let [angle, elevation] = views[state.inspecting ? 'inspection' : 'front']
  let wantAngle = angle, wantElevation = elevation, zoom = 1, wantZoom = 1
  let amount = 0, lights = +state.lights, radius = 0
  let revStart = null, listFor = null
  const angles = {
    engine: [-1.25, .31], suspension: [2.04, .45], exhaust: [1.91, .69],
    chassis: [2.08, -.58], wiring: [.69, 1.12], bay: [.54, .84], wheels: [.69, .29],
  }
  let manual = false, skipRequested = false, label = ''
  let working = '', dragged = false, selection = '', highlights = []
  const wake = () => {
    if (!frame && alive && !state.covered && !document.hidden) frame = requestAnimationFrame(paint)
  }
  function view(name) {
    manual = true
    const [a, e] = (name === 'inspection' && angles[state.focus]) || views[name]
    wantAngle = nearerAngle(angle, a)
    wantElevation = e
    wantZoom = 1
    wake()
  }
  function highlight(name) {
    if (name === selection) return
    for (const [mesh, original] of highlights) {
      mesh.material.dispose()
      mesh.material = original
    }
    highlights = []
    selection = name
    highlighted = name ? model.parts.find(p => p.name === name) : null
    if (highlighted) for (const mesh of highlighted.children) {
      highlights.push([mesh, mesh.material])
      mesh.material = mesh.material.clone()
      if (mesh.material.emissive) {
        mesh.material.emissive.set(0xd81223)
        mesh.material.emissiveIntensity = .52
      } else if (mesh.material.color) mesh.material.color.set(0xe40920)
    }
  }
  function size() {
    const w = Math.max(canvas.clientWidth, 1), h = Math.max(canvas.clientHeight, 1)
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2600000 / (w * h)))
    renderer.setPixelRatio(dpr)
    grid.material.uniforms.pixelRatio.value = dpr
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    first = true
    wake()
  }
  function paint(now) {
    frame = 0
    if (state.covered || !alive) return
    const dt = Math.max(.001, Math.min((now - last) * .001, .067))
    last = now
    const { build, instant, inspecting, focus, selected, spin, cabin } = state
    const step = motion.matches ? 1 : 1 - Math.exp(-dt * 10)
    const { current, active, running } = advance(build, dt, skipRequested || instant || inspecting || motion.matches)
    skipRequested = false
    const phase = serviceLabel(active, build, state.open.hood)
    // Keep Skip mounted between consecutive steps in a preset.
    if (phase !== label && (phase || !running)) {
      label = phase
      events.install(phase)
    }
    const task = active?.key || ''
    if (task !== working) {
      manual = false
      working = task
      if (task && !cabin) {
        wantAngle = nearerAngle(angle, mods[task].angle)
        wantElevation = task === 'coldAir' ? .72 : task === 'quad' ? .08 : .18
        wantZoom = 1
      }
    }
    if (spin && !cabin && !working && !fingers.size) wantAngle += dt * (state.cinematic ? .112 : .185)
    angle = approach(angle, wantAngle, step)
    elevation = approach(elevation, wantElevation, step)
    zoom = approach(zoom, wantZoom, step)
    const exp = inspecting ? state.amount : 0
    amount = approach(amount, exp, step)
    lights = approach(lights, +state.lights, step)
    let moving = false
    for (const name in state.open) {
      const end = inspecting ? 0 : +state.open[name]
      hinges[name] = approach(hinges[name] || 0, end, step * (motion.matches ? 1 : .78))
      if (hinges[name] !== end) moving = true
    }
    if (inspecting && (listFor?.focus !== focus || listFor.build !== build)) {
      const parts = model.parts.filter(p => inSection(p, focus) && installed(p.userData.section, build))
      events.catalog(parts.map(p => p.name).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })))
      listFor = { focus, build }
    }
    highlight(state.isolate ? '' : selected)
    poseCamry(model, current, { explosion: amount, focus: inspecting ? focus : 'all',
      hinges, lights, install: active, selected, isolate: inspecting && state.isolate })
    batches.update(!inspecting && !active && !amount && !selected, current.lowered)
    if (revStart !== null && !selected) {
      const seconds = (now - revStart) / 1000
      updateTach(model, revRpm(Math.min(revDuration, seconds)))
      if (seconds >= revDuration) revStart = null
      else if (cabin) moving = true
    }
    grid.material.uniforms.strength.value = .62 * (1 - amount)
    grid.visible = !cabin && amount < 1
    shadow.visible = !cabin && (!inspecting || (focus === 'all' && !state.isolate))
    shadow.material.opacity = (1 - amount) * (task === 'quad' ? .53 : 1)
    if (cabin) {
      camera.fov = (camera.aspect < 1 ? 90 : 74) / zoom
      camera.position.copy(eye)
      camera.position.y -= build.lowered ? .022 : 0
      cabinTarget.z = camera.aspect < 1 ? .34 : camryDriverTarget[2]
      target.copy(cabinTarget).sub(eye)
      target.applyAxisAngle(new T.Vector3(0, 0, 1), -elevation)
      target.applyAxisAngle(new T.Vector3(0, 1, 0), angle)
      camera.lookAt(target.add(camera.position))
    } else {
      camera.fov = inspecting ? 19 : 16.5
      const margin = state.isolate ? 1.32 : camera.aspect < 1 ? 1.065 : inspecting ? 1.085 : 1.13
      let fit = frameCar(model, center, angle, elevation, camera, margin)
      const closeup = !manual && active && mods[task].detailView
      if (closeup) {
        const [x, y, z, magnify] = closeup
        const blend = smooth(active.t, 0, .23) * (1 - smooth(active.t, .77, 1))
        center.lerp(detail.set(x, y, z), blend)
        fit /= 1 + (magnify - 1) * blend
      }
      const goal = fit / zoom
      radius = first ? goal : approach(radius, goal, step, .005)
      target.lerp(center, first ? 1 : step)
      if (target.distanceToSquared(center) < .000001) target.copy(center)
      if (target.distanceToSquared(center) > 0 || radius !== goal) moving = true
      camera.position.set(-Math.cos(angle) * Math.cos(elevation), Math.sin(elevation),
        Math.sin(angle) * Math.cos(elevation)).multiplyScalar(radius).add(target)
      camera.lookAt(target)
    }
    camera.updateProjectionMatrix()
    guide.update(inspecting ? highlighted : null, amount,
      2 * radius * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, canvas.clientHeight))
    renderer.render(scene, camera)
    if (first) events.ready()
    first = false
    if (moving || running || spin || angle !== wantAngle || elevation !== wantElevation ||
      zoom !== wantZoom || lights !== +state.lights || exp !== amount) wake()
  }
  function pick(e) {
    const r = canvas.getBoundingClientRect()
    pointer.set((e.clientX - r.left) * 2 / r.width - 1, 1 - (e.clientY - r.top) * 2 / r.height)
    ray.setFromCamera(pointer, camera)
    const hits = ray.intersectObjects(model.parts.filter(p => p.visible), true)
    const part = hits[0]?.object.parent
    if (state.inspecting) events.select(part?.name && !state.isolate ? part.name : '')
    else if (part?.userData.pivot) events.toggle(part.userData.pivot.id)
  }
  function turn(dx, dy) {
    manual = true
    const rate = Math.PI * 1.15 / Math.max(340, canvas.clientWidth)
    wantAngle -= dx * rate
    wantElevation = limit(wantElevation + dy * rate, state.cabin ? -.82 : state.inspecting ? -1.45 : .025, 1.54)
    wake()
  }
  function scale(factor) {
    manual = true
    wantZoom = limit(wantZoom * factor, state.cabin ? .82 : .6, state.cabin ? 1.75 : 4.5)
    wake()
  }
  const span = () => {
    const [a, b] = fingers.values()
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  listen(canvas, 'pointerdown', e => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    dragged = fingers.size > 1
    if (state.spin) events.stop()
  })
  listen(canvas, 'pointermove', e => {
    const prev = fingers.get(e.pointerId)
    if (!prev) return
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y
    if (!dragged && Math.hypot(dx, dy) < 4) return
    dragged = true
    const old = fingers.size === 2 ? span() : 0
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (old) scale(span() / old)
    else turn(dx, dy)
  })
  listen(canvas, 'pointerup', e => {
    if (fingers.delete(e.pointerId) && !dragged) pick(e)
  })
  listen(canvas, 'lostpointercapture', e => fingers.delete(e.pointerId))
  listen(canvas, 'wheel', e => {
    e.preventDefault()
    scale(Math.exp(-e.deltaY * .0012))
  }, { passive: false })
  listen(canvas, 'keydown', e => {
    const dir = { ArrowLeft: [-36, 0], ArrowRight: [36, 0], ArrowDown: [0, -36], ArrowUp: [0, 36] }
    if (e.key === 'Home') view(state.inspecting ? 'inspection' : state.cabin ? 'cabin' : 'front')
    else if (dir[e.key]) turn(...dir[e.key])
    else if (e.key === '+' || e.key === '=') scale(1.15)
    else if (e.key === '-') scale(1 / 1.15)
    else return
    e.preventDefault()
  })
  listen(document, 'visibilitychange', wake)
  listen(canvas, 'webglcontextlost', e => {
    e.preventDefault()
    alive = false
    cancelAnimationFrame(frame)
    observer.disconnect()
    events.error()
  })
  const observer = new ResizeObserver(size)
  observer.observe(canvas)
  size()
  return {
    view, scale,
    renderStill() {
      renderer.render(scene, camera)
      return canvas
    },
    skip() { skipRequested = true; wake() },
    rev() { revStart = performance.now(); wake() },
    update(next) {
      if (next.cabin !== state.cabin || next.inspecting !== state.inspecting) {
        view(next.cabin ? 'cabin' : next.inspecting ? 'inspection' : 'front')
        // Never carry an underside inspection angle into the studio floor.
        if (next.cabin || state.cabin || (state.inspecting && elevation < 0)) {
          angle = wantAngle
          elevation = wantElevation
          zoom = 1
          first = true
        }
      } else if (next.focus !== state.focus) {
        const [a, e] = angles[next.focus] || views.inspection
        wantAngle = nearerAngle(angle, a)
        wantElevation = e
        wantZoom = 1
      }
      if (next.isolate !== state.isolate || (next.isolate && next.selected !== state.selected)) {
        zoom = wantZoom = 1
        first = true
      }
      state = next
      wake()
    },
    dispose() {
      alive = false
      ctrl.abort()
      cancelAnimationFrame(frame)
      observer.disconnect()
      highlight('')
      guide.dispose()
      batches.dispose()
      model.lift.dispose()
      model.tool.dispose()
      model.dispose()
      for (const mesh of [shadow, grid]) {
        mesh.geometry.dispose()
        mesh.material.map?.dispose()
        mesh.material.dispose()
      }
      illumination.dispose()
      renderer.dispose()
      if (!canvas.isConnected) renderer.forceContextLoss()
    },
  }
}
