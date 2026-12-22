import React, { useState, useRef, useEffect } from 'react'
import {
  ArrowLeft, RotateCcw, Orbit, X, Check, Plus, Minus, Trash2, ChevronDown,
  Layers3, SlidersHorizontal, Armchair, Lightbulb, Volume2, DoorOpen, CarFront,
  Paintbrush, Settings2, Bookmark, Wind, Disc3, MoveDown, Gauge, Lamp, AudioLines,
} from 'lucide-react'
import { camryStore } from './store.js'
import { colors, mods, presets, sections, modIds } from './config.js'
import { createRevAudio, revDuration } from './audio.js'

const closed = { hood: false, trunk: false, frontLeft: false, frontRight: false, rearLeft: false, rearRight: false }
const panels = { hood: 'Hood', trunk: 'Trunk', frontLeft: 'Driver', frontRight: 'Passenger',
  rearLeft: 'Rear left', rearRight: 'Rear right' }
const accessoryGroups = [
  ['Lighting', [['showFront', Lamp], ['showRear', Lightbulb]]],
  ['Wheels & suspension', [['bronze', Disc3], ['lowered', MoveDown]]],
  ['Performance & sound', [['quad', Gauge], ['burble', AudioLines], ['coldAir', Wind]]],
  ['Exterior', [['lip', CarFront], ['roofLip', Wind], ['spats', Layers3], ['canards', Wind], ['visors', Settings2], ['tint', Armchair]]],
]
const paintName = hex => colors.find(([, code]) => code === hex)?.[0] || hex
const count = build => modIds.filter(id => build[id]).length
const matches = (a, b) => a.paint === b.paint && modIds.every(id => a[id] === b[id])

function Paint({ build, change }) {
  return <div className="wg-paint">
    {colors.map(([label, hex]) => <button key={hex} title={label} aria-label={label}
      style={{ '--swatch': hex }} onClick={() => change(hex)} aria-pressed={build.paint === hex} />)}
    <label title="Custom RGB paint"><Paintbrush size={16} />
      <input type="color" aria-label="Custom RGB paint" value={build.paint}
        onChange={e => change(e.target.value.toUpperCase())} />
    </label>
  </div>
}

function Builds({ saved, apply, update }) {
  const [name, setName] = useState('')
  const [remove, setRemove] = useState(null)
  const duplicate = saved.builds.some(item => item.name.toLowerCase() === name.trim().toLowerCase())
  function row(label, build) {
    return <button className="wg-load" onClick={() => apply(build)} aria-pressed={matches(saved.current, build)}>
      <i style={{ backgroundColor: build.paint }} />
      <span>{label}<small>{count(build) ? count(build) + ' mods' : 'Stock trim'} · {paintName(build.paint)}</small></span>
      {matches(saved.current, build) && <Check size={18} />}
    </button>
  }
  return <>
    <h3>Presets</h3>
    {presets.map(([label, build]) => <div className="wg-row" key={label}>{row(label, build)}</div>)}
    <h3>My builds</h3>
    <form className="wg-save" onSubmit={e => {
      e.preventDefault()
      if (!name.trim() || duplicate) return
      update({ saveAs: name.trim() })
      setName('')
    }}>
      <input value={name} aria-label="Build name" maxLength={32} placeholder="Name this build"
        onChange={e => setName(e.target.value)} />
      <button disabled={!name.trim() || duplicate} className="primary">Save</button>
    </form>
    {duplicate && <p>Choose a different build name.</p>}
    {saved.builds.map(({ name, build }) => <div className="wg-row" key={name}>
      {remove === name ? <div className="wg-confirm">Delete build?
        <button onClick={() => setRemove(null)}>Cancel</button>
        <button className="danger" onClick={() => {
          update({ remove: name })
          setRemove(null)
        }}>Delete</button></div> : <>
        {row(name, build)}
        <button className="icon-btn" aria-label={'Delete ' + name} onClick={() => setRemove(name)}>
          <Trash2 size={16} /></button>
      </>}
    </div>)}
  </>
}

function Drawer({ saved, apply, update, close, tab, setTab, rev }) {
  const { current: build } = saved
  const handle = useRef(null)
  const list = useRef(null)
  const start = useRef(null)
  useEffect(() => { list.current.scrollTop = 0 }, [tab])
  return <aside className="wg-drawer" aria-label="Accessories">
    <div className="wg-pull" ref={handle}
      onPointerDown={e => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerUp={e => { if (start.current !== null && e.clientY - start.current > 38) close(); start.current = null }}>
      <i />
    </div>
    <div className="wg-drawer-head">
      <h2>Accessories</h2>
      <button className="icon-btn" aria-label="Close accessories" onClick={close}><X size={21} /></button>
    </div>
    <div className="wg-tabs" role="group" aria-label="Customization">
      {['Parts', 'Paint', 'Builds'].map(id =>
        <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{id}</button>)}
    </div>
    <div className="wg-list" ref={list}>
      {tab === 'Parts' && accessoryGroups.map(([name, items]) => <React.Fragment key={name}>
        <h3>{name}</h3>
        {items.map(([id, Icon]) => <button key={id} className="wg-part" aria-pressed={build[id]}
          onClick={() => apply({ ...build, [id]: !build[id] })}>
          <Icon size={19} /><span>{mods[id].name}<small>{mods[id].detail}</small></span>
          <i>{build[id] ? <Check size={14} /> : <Plus size={15} />}</i>
        </button>)}
        {name === 'Performance & sound' && <button className="wg-preview" onClick={rev}>
          <Volume2 size={16} /> Preview V6 sound</button>}
      </React.Fragment>)}
      {tab === 'Paint' && <>
        <h3>Gloss paint</h3>
        <div className="wg-sample" style={{ backgroundColor: build.paint }} />
        <Paint build={build} change={paint => update({ current: { ...build, paint } })} />
        <div className="wg-color-name"><b>{paintName(build.paint)}</b>
          {paintName(build.paint) !== build.paint && <span>{build.paint}</span>}</div>
        <h3>Custom RGB</h3>
        <div className="wg-rgb">
          {['R', 'G', 'B'].map((channel, i) => {
            const offset = 1 + i * 2
            const value = parseInt(build.paint.slice(offset, offset + 2), 16)
            return <label key={channel}>{channel}
              <input type="range" min="0" max="255" value={value} aria-label={channel}
                onChange={e => update({ current: { ...build, paint: build.paint.slice(0, offset) +
                  Number(e.target.value).toString(16).padStart(2, '0').toUpperCase() + build.paint.slice(offset + 2) } })} />
              <span>{value}</span></label>
          })}
        </div>
      </>}
      {tab === 'Builds' && <Builds saved={saved} apply={apply} update={update} />}
    </div>
    <button className="wg-instant" role="switch" aria-checked={saved.instant}
      onClick={() => update({ instant: !saved.instant })}>
      Instant installs<i />
    </button>
  </aside>
}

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

export function CamryViewer({ inspecting, enterInspection, exitInspection }) {
  const [{ saved, stored }, setGarage] = useState(camryStore.open)
  const [drawer, setDrawer] = useState(false)
  const [tab, setTab] = useState('Parts')
  const [spin, setSpin] = useState(false)
  const [lights, setLights] = useState(true)
  const [cabin, setCabin] = useState(false)
  const [open, setOpen] = useState(closed)
  const [menu, setMenu] = useState(false)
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
    build, instant: saved.instant, inspecting, focus, amount, selected, spin,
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
  useEffect(() => {
    stop()
    setDrawer(false)
    setMenu(false)
    setCabin(false)
    select('')
    setFocus('all')
    setAmount(1)
  }, [inspecting])
  useEffect(() => () => { clearTimeout(timer.current); audio.current?.dispose() }, [])
  useEffect(() => {
    function escape(e) {
      if (e.key !== 'Escape') return
      if (menu) setMenu(false)
      else if (drawer) setDrawer(false)
      else if (cabin) setCabin(false)
      else if (isolate) setIsolate(false)
      else if (selected) select('')
      else if (inspecting) exitInspection()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [menu, drawer, cabin, inspecting, exitInspection, selected, isolate])
  const update = delta => setGarage(camryStore.save(saved, delta))
  function apply(current) {
    // Keep the user's panel positions unless the lift or moving parts need clearance.
    if (['quad', 'bronze', 'lowered'].some(id => build[id] !== current[id])) setOpen(closed)
    else if (['lip', 'showRear', 'roofLip'].some(id => build[id] !== current[id]))
      setOpen(old => ({ ...old, trunk: false }))
    setCabin(false)
    stop()
    update({ current })
  }
  function customize(id) {
    setMenu(false)
    setCabin(false)
    setTab(id)
    setDrawer(true)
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
    setMenu(false)
    setCabin(false)
    requestAnimationFrame(() => scene.current?.view(name))
  }
  const preset = presets.find(([, data]) => matches(data, build))?.[0] || 'Custom'
  return <div className={'wg-studio' + (drawer ? ' with-drawer' : '') + (cabin ? ' in-cabin' : '') + (inspecting ? ' in-inspection' : '')}>
    <div className="wg-stage">
      <div className="wg-title">
        <div>
          <div className="wg-eyebrow">{inspecting ? 'Exploded view' : '2022 Toyota'}</div>
          <h1>Camry <em>TRD</em></h1>
          <p>{inspecting ? 'Select a part on the model or in the list' : '3.5L V6'}{!inspecting && <> <i /> 301 hp <i /> {preset}</>}</p>
        </div>
        {inspecting ? <button className="secondary" onClick={exitInspection}><ArrowLeft size={16} /> Garage</button> :
          <div className="wg-finishes">
            <Paint build={build} change={paint => update({ current: { ...build, paint } })} />
            <button onClick={() => customize('Paint')}>{paintName(build.paint)} <ChevronDown size={14} /></button>
          </div>}
      </div>
      <div className="wg-surface">
        <canvas key={attempt} tabIndex="0" ref={canvas}
          aria-label="Camry 3D viewer. Drag or use arrow keys to rotate, pinch or use plus and minus to zoom." />
        {status !== 'ready' && <div className="wg-loading" role="status">
          {status === 'loading' ? 'Preparing Camry…' : <>3D view unavailable <button className="secondary" onClick={retry}>Retry</button></>}
        </div>}
        <div className="wg-tools">
          <button title="Zoom in" aria-label="Zoom in" onClick={() => scene.current?.scale(1.18)}><Plus size={18} /></button>
          <button title="Zoom out" aria-label="Zoom out" onClick={() => scene.current?.scale(.85)}><Minus size={18} /></button>
          <button title="Reset view" aria-label="Reset view" onClick={() => shot(inspecting ? 'inspection' : 'front')}><RotateCcw size={16} /></button>
        </div>
        {menu && <div className="wg-panels">
          {Object.entries(panels).map(([id, label]) => <button key={id} aria-pressed={open[id]}
            onClick={() => toggle(id)}>{label}</button>)}
          <button onClick={() => { setOpen(closed); setMenu(false) }}>Close all</button>
        </div>}
        {install && !inspecting && status === 'ready' ?
          <div className="wg-live wg-service">
            <span>{install}</span>
            <button onClick={() => scene.current?.skip()} title="Finish this build">Skip</button>
          </div> :
          <div className="wg-live" role="status">
            {(!inspecting && sound) || (!stored && 'Unsaved changes will reset on reload')}
          </div>}
      </div>
      {inspecting ? <div className="wg-inspector">
        <div className="wg-picker">
          <label className="wg-choose">
            <select aria-label="Select an assembly" value={selected} onChange={e => select(e.target.value)}>
              <option value="">{sections[focus]} · {catalog.length || '…'} assemblies</option>
              {catalog.map(name => <option key={name} value={name}>{name}</option>)}
            </select>
            <ChevronDown size={15} />
          </label>
          <button disabled={!selected} aria-pressed={isolate} onClick={() => setIsolate(v => !v)}>
            {isolate ? 'Show all' : 'Isolate'}
          </button>
        </div>
        <div className="wg-sections" role="group" aria-label="Inspection section">
          {Object.entries(sections).map(([id, label]) =>
            <button key={id} aria-pressed={focus === id} onClick={e => {
              select('')
              if (id !== focus) setCatalog([])
              setFocus(id)
              e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
            }}>{label}</button>)}
        </div>
        <div className="wg-range">
          <button onClick={() => setAmount(0)}>Assembled</button>
          <input type="range" aria-label="Exploded separation" min="0" max="100" value={Math.round(amount * 100)}
            onChange={e => setAmount(e.target.value / 100)} />
          <button onClick={() => setAmount(1)}>Exploded</button>
        </div>
      </div> : <>
        <div className="wg-shots">
          {['Front', 'Side', 'Rear', 'Overhead'].map(name =>
            <button key={name} onClick={() => shot(name.toLowerCase())}>{name}</button>)}
        </div>
        <div className="wg-toolbar">
          <button className="wg-mods" aria-pressed={drawer} onClick={() => drawer ? setDrawer(false) : customize('Parts')}>
            <SlidersHorizontal />Accessories</button>
          <button onClick={enterInspection}><Layers3 />Exploded<span> view</span></button>
          <button aria-pressed={spin} onClick={() => { setCabin(false); setSpin(s => !s) }}><Orbit />Spin</button>
          <button aria-pressed={cabin} onClick={() => { setCabin(c => !c); stop(); setMenu(false) }}><Armchair />Cabin</button>
          <button aria-pressed={lights} onClick={() => setLights(v => !v)}><Lightbulb />Lights</button>
          <button aria-expanded={menu} onClick={() => setMenu(v => !v)}><DoorOpen />Doors</button>
          <button aria-pressed={!!sound} onClick={rev}><Volume2 />Rev</button>
          {!drawer && <button onClick={() => customize('Builds')}><Bookmark />Builds</button>}
        </div>
      </>}
    </div>
    {drawer && !inspecting && <Drawer saved={saved} apply={apply} update={update}
      tab={tab} setTab={setTab} close={() => setDrawer(false)} rev={rev} />}
  </div>
}
