import React, { useState, useRef, useEffect, useCallback } from 'react'
import { Rotate3D, AudioLines } from 'lucide-react'
import { GarageDock, VehicleHeading } from '../GarageDock.jsx'
import { CinemaControls } from '../CinemaControls.jsx'
import { CamryWorkshop } from './CamryWorkshop.jsx'
import { CamryDetails, CamryViews, CamryControls, CamryInspection, panels, views } from './CamryPanels.jsx'
import { camryStore } from './store.js'
import { presets, modIds, stock } from './config.js'
import { createRevAudio, revDuration } from './audio.js'

const allPanels = open => Object.fromEntries(Object.keys(panels).map(key => [key, open]))
const closed = allPanels(false)
const matches = (a, b) => a.paint === b.paint && modIds.every(id => a[id] === b[id])

function useShowroom(state, events, canvas) {
  const scene = useRef(null)
  const latest = useRef(state)
  const [status, setStatus] = useState('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    import('./scene.js').then(({ mountCamry }) => {
      if (cancelled) return
      scene.current = mountCamry(canvas.current, latest.current, { ...events,
        ready: () => setStatus('ready'), error: () => { events.install(''); setStatus('failed') } })
    }).catch(err => {
      console.error(err)
      if (!cancelled) setStatus('failed')
    })
    return () => {
      cancelled = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [attempt])
  useEffect(() => {
    latest.current = state
    scene.current?.update(state)
  })
  return { scene, status, attempt, retry: () => setAttempt(a => a + 1) }
}

export function CamryViewer({ intro, odo, covered, inspecting, enterInspection, exitInspection }) {
  const [{ saved, stored }, setGarage] = useState(camryStore.open)
  const [drawer, setDrawer] = useState(null)
  const [spin, setSpin] = useState(false)
  const [lights, setLights] = useState(true)
  const [view, setView] = useState('front')
  const [cinematic, setCinema] = useState(false)
  const [open, setOpen] = useState(closed)
  const stage = useRef(null), dock = useRef(null), infoButton = useRef(null)
  const gearButton = useRef(null), viewButton = useRef(null), controlsButton = useRef(null)
  const cinemaButton = useRef(null), explodeButton = useRef(null)
  const controls = useRef(null)
  const workshop = drawer === 'gear' || drawer === 'details'
  const cabin = view === 'cabin'
  const [focus, setFocus] = useState('all')
  const [amount, setAmount] = useState(1)
  const [selected, setSelected] = useState('')
  const [catalog, setCatalog] = useState([])
  const [isolate, setIsolate] = useState(false)
  function select(name) {
    setSelected(name)
    if (!name) setIsolate(false)
  }
  const [install, setInstall] = useState('')
  const [sound, setSound] = useState('')
  const canvas = useRef(null)
  const audio = useRef(null)
  const timer = useRef(0)
  const build = saved.current
  const toggle = key => setOpen(old => ({ ...old, [key]: !old[key] }))
  const stop = () => setSpin(false)
  const { scene, status, attempt, retry } = useShowroom({
    build, instant: saved.instant, inspecting, focus, amount, selected, spin, cinematic, covered,
    cabin: !inspecting && cabin, lights, open, isolate: inspecting && isolate && !!selected,
  }, { install: setInstall, toggle, select, catalog: setCatalog, stop }, canvas)
  useEffect(() => {
    function syncBuilds() {
      const { builds } = camryStore.open().saved
      setGarage(prev => ({ ...prev, saved: { ...prev.saved, builds } }))
    }
    window.addEventListener('storage', syncBuilds)
    return () => window.removeEventListener('storage', syncBuilds)
  }, [])
  const ready = status === 'ready'
  const closeDrawer = useCallback(() => {
    setDrawer(null)
    const trigger = { views: viewButton, gear: gearButton, details: infoButton, controls: controlsButton }[drawer]
    if (drawer === 'details') stop()
    requestAnimationFrame(() => trigger?.current?.focus({ preventScroll: true }))
  }, [drawer])
  function toggleDrawer(name) {
    if (drawer === name) return closeDrawer()
    if (name === 'gear' || name === 'details') {
      if (cabin || name === 'details') shot('front')
      setSpin(name === 'details' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    }
    setDrawer(name)
  }
  useEffect(() => {
    if (!drawer || workshop) return
    const outside = e => { if (!dock.current?.contains(e.target)) setDrawer(null) }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside)
    }
  }, [drawer, workshop])
  useEffect(() => {
    stop()
    setDrawer(null)
    setCinema(false)
    setView('front')
    select('')
    setFocus('all')
    setAmount(1)
  }, [inspecting])
  useEffect(() => () => { clearTimeout(timer.current); audio.current?.dispose() }, [])
  useEffect(() => {
    function escape(e) {
      if (e.key !== 'Escape') return
      if (cinematic || covered) return
      if (drawer) closeDrawer()
      else if (cabin) shot('front')
      else if (isolate) setIsolate(false)
      else if (selected) select('')
      else if (inspecting) exitInspection()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [drawer, closeDrawer, cabin, inspecting, exitInspection, selected, isolate, covered, cinematic])
  const update = delta => setGarage(camryStore.save(saved, delta))
  function apply(current) {
    // Keep the user's panel positions unless the lift or moving parts need clearance.
    if (['quad', 'bronze', 'lowered'].some(id => build[id] !== current[id])) setOpen(closed)
    else if (['lip', 'showRear', 'clearRear', 'roofLip'].some(id => build[id] !== current[id]))
      setOpen(old => ({ ...old, trunk: false }))
    setView('front')
    stop()
    update({ current })
  }
  async function rev() {
    clearTimeout(timer.current)
    let ok = false
    try {
      audio.current ??= createRevAudio()
      ok = await audio.current.play(build)
    } catch (err) { console.warn('Audio unavailable', err) }
    if (ok) scene.current?.rev()
    setSound(ok ? '3.5L V6' + (build.burble ? ' · Burbles' : '') : 'Sound unavailable')
    timer.current = setTimeout(() => setSound(''), revDuration * 1000)
  }
  function shot(name) {
    stop()
    setDrawer(null)
    setView(name)
    requestAnimationFrame(() => scene.current?.view(name))
  }
  function enterCinema() {
    shot('front')
    setCinema(true)
    setSpin(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    if (document.fullscreenEnabled) stage.current.requestFullscreen?.().catch(() => {})
  }
  controls.current = {
    toggle() {
      if (cabin) setView('front')
      setSpin(s => !s)
    },
    renderStill: () => scene.current?.renderStill(),
    skipFitting: () => scene.current?.skip(),
    setCinematic(value) { setCinema(value); stop() },
  }
  useEffect(() => {
    if (status === 'failed') {
      setDrawer(null)
      setCinema(false)
      stop()
    }
  }, [status])
  const preset = presets.find(([, data]) => matches(data, build))?.[0] || 'Custom'
  return <section className="pearl-viewer camry-viewer" aria-label="Interactive 3D view"
    data-expanded={drawer === 'controls'} data-workshop={workshop ? drawer : undefined}
    data-cinematic={cinematic} data-exploded={inspecting} data-driving={false} data-free={false}>
    <VehicleHeading name="Camry TRD" model="2022 Toyota Camry TRD V6" caption="301 hp · 3.5 L V6 · Front-wheel drive"
      infoButton={infoButton} details={drawer === 'details'} toggleDrawer={toggleDrawer} ready={ready}
      cinemaButton={cinemaButton} enterCinema={enterCinema} />
    {ready && !cinematic && <div className="drive-entry">
      <button type="button" onClick={rev} aria-pressed={!!sound} title="Preview V6 sound">
        <AudioLines size={18} /> Rev V6
      </button>
    </div>}
    <div ref={stage} className="orbit-stage" data-view={cabin ? 'cabin' : 'exterior'}>
      <canvas key={attempt} tabIndex={ready ? 0 : -1} role="application" ref={canvas}
        aria-label="2022 Toyota Camry TRD in 3D" aria-describedby={inspecting ? 'part-help' : cinematic ? 'cinema-help'
          : workshop ? 'workshop-help' : ready ? 'orbit-help' : undefined} />
      {status !== 'ready' && <div className="camry-loading" role="status">
        {status === 'loading' ? 'Loading 3D view…' : <>3D view unavailable <button className="secondary" onClick={retry}>Retry</button></>}
      </div>}
      {cinematic && <CinemaControls stage={stage} controls={controls} trigger={cinemaButton} spinning={spin} />}
      {inspecting && <CamryInspection focus={focus} change={id => {
        select('')
        if (id !== focus) setCatalog([])
        setFocus(id)
      }} amount={amount} setAmount={setAmount} catalog={catalog} selected={selected} select={select}
        isolate={isolate} setIsolate={setIsolate} scene={scene} exitInspection={exitInspection} />}
    </div>
    {workshop && <CamryWorkshop drawer={drawer} saved={saved} stored={stored} apply={apply} update={update}
      close={closeDrawer} rev={rev} lights={lights} setLights={setLights}
      spinning={spin} controls={controls.current} install={install}>
      <CamryDetails build={build} preset={preset} odo={odo} />
    </CamryWorkshop>}
    <GarageDock vehicle="camry-trd" dock={dock} controls={controls} spinning={spin} drawer={drawer}
      setDrawer={setDrawer} toggleDrawer={toggleDrawer} activeView={views[view]} gearButton={gearButton}
      viewButton={viewButton} controlsButton={controlsButton} explodeButton={explodeButton}
      intro={intro || covered} installing={!!install} equipped={!matches(stock, build)}
      enterInspection={enterInspection}
      views={<CamryViews current={view} shot={shot} open={open} toggle={toggle} />}
      guide={<><Rotate3D size={17} aria-hidden="true" />
        {install || sound || (!stored && 'Unsaved changes will reset on reload') || (cabin
          ? 'Drag to look around · Tap a door'
          : <><span className="orbit-mouse">Drag to rotate · Click a door, hood or trunk</span>
            <span className="orbit-touch">Swipe to rotate · Tap a door, hood or trunk</span></>)}</>}
      keys="Arrow keys rotate and tilt. Plus and minus zoom. Home resets the view.">
      <CamryControls lights={lights} setLights={setLights} rev={rev} sound={sound} open={open}
        setAll={state => setOpen(allPanels(state))} scene={scene} reset={() => { setOpen(closed); shot('front') }} />
    </GarageDock>
  </section>
}
