import React, { useState } from 'react'
import { ChevronDown, ChevronRight, Layers3, Lightbulb, Minus, Plus, RotateCcw, Volume2, X } from 'lucide-react'
import { Disclosure, Facts, fmt } from '../ui'
import { AssemblyStrip } from '../AssemblyStrip.jsx'
import { colors, modIds, mods, sections } from './config.js'

export function CamryDetails({ build, preset, odo }) {
  const paint = colors.find(([, color]) => color === build.paint)?.[0] ?? build.paint
  const active = modIds.filter(id => build[id])
  return <section className="vehicle-specs" tabIndex={0} aria-label="Specifications">
    <h2>Vehicle details</h2>
    <details className="spec-build disclosure">
      <summary>
        <span className="paint-finish" style={{ '--paint': build.paint }} aria-hidden="true" />
        <span className="disclosure-title">
          <strong>Current build · {preset}</strong>
          <small>{paint} · {build.bronze ? 'Bronze' : 'TRD'} 19″ wheels</small>
        </span>
        <ChevronRight className="caret" size={18} aria-hidden="true" />
      </summary>
      <Facts items={[['Gloss paint', paint], ['Ride height', build.lowered ? '22 mm lower' : 'Factory'],
        ...active.map(id => [mods[id].name, id === 'quad' && build.clearRear
          ? 'Polished tips · gloss black diffuser' : mods[id].detail])]} />
    </details>
    <dl className="spec-readings">
      <div><dt>Odometer</dt><dd>{odo.miles == null ? 'Unset' : <>{fmt(odo.miles)} <span>mi</span></>}</dd></div>
      <div><dt>Factory output</dt><dd>301 <span>hp</span></dd></div>
    </dl>
    <div className="spec-groups">
      <Disclosure title="Body and assembly" subtitle="XV70 · 4 doors · 5 seats">
        <Facts items={[['Vehicle', '2022 Toyota Camry TRD'], ['Body', 'Sedan · unibody'],
          ['Length', '4,944 mm'], ['Body width', '1,856 mm'], ['Height', '1,430 mm'],
          ['Wheelbase', '2,825 mm'], ['Front / rear track', '1,590 / 1,595 mm']]} />
      </Disclosure>
      <Disclosure title="Powertrain" subtitle="3.5 L V6 · 8-speed automatic · FWD">
        <Facts items={[['Engine', '2GR-FKS'], ['Layout', 'Transverse V6'], ['Valvetrain', 'DOHC · 24 valves'],
          ['Transmission', '8-speed automatic'], ['Drive', 'Front-wheel drive'],
          ['Exhaust', build.quad ? 'Quad tips' : 'TRD dual outlets']]} />
      </Disclosure>
      <Disclosure title="Chassis and suspension" subtitle="TRD bracing · Four-wheel independent suspension">
        <Facts items={[['Front', 'MacPherson struts'], ['Rear', 'Multi-link'],
          ['Reinforcement', 'Underbody and rear-seat V-braces'], ['Factory wheels', '19 × 8.5 in'],
          ['Tires', '235/40R19'], ['Front brakes', '12.9″ vented discs']]} />
      </Disclosure>
    </div>
    <p className="muted">Dimensions describe the stock TRD. The 3D surfaces and installation paths are approximate.</p>
  </section>
}

export const views = { front: 'Exterior', nose: 'Front', side: 'Side', rear: 'Rear', quarter: 'Rear ¾', overhead: 'Overhead', cabin: 'Cabin' }
export const panels = { hood: 'Hood', trunk: 'Trunk', frontLeft: 'Driver', frontRight: 'Passenger',
  rearLeft: 'Rear left', rearRight: 'Rear right' }

export function CamryViews({ current, shot, open, toggle }) {
  const [doors, setDoors] = useState(false)
  return <div className="view-selector garage-popover camry-views" id="garage-views" role="group" aria-label="Explore Camry TRD">
    {Object.entries(views).map(([name, label]) =>
      <button key={name} aria-pressed={!doors && name === current} onClick={() => shot(name)}>{label}</button>)}
    <button aria-expanded={doors} aria-pressed={doors} onClick={() => setDoors(!doors)}>
      Doors <ChevronDown size={14} />
    </button>
    {doors && <div className="camry-doors">
      {Object.entries(panels).map(([key, label]) =>
        <button key={key} aria-pressed={open[key]} onClick={() => toggle(key)}>{label}</button>)}
    </div>}
  </div>
}

export function CamryControls({ lights, setLights, rev, sound, open, setAll, scene, reset }) {
  const allOpen = Object.values(open).every(Boolean)
  return <div className="controls-inner">
    <div className="control-row">
      <div className="hybrid-tools" role="group" aria-label="Simulated vehicle controls">
        <button className="beam-switch" aria-pressed={lights} onClick={() => setLights(v => !v)}>
          <Lightbulb size={17} /> Lights</button>
        <button className="sound-switch" aria-pressed={!!sound} onClick={rev}><Volume2 size={17} /> Rev V6</button>
      </div>
      <div className="orbit-tools" role="group" aria-label="3D view controls">
        <button className="panel-master" onClick={() => setAll(!allOpen)}>{allOpen ? 'Close all' : 'Open all'}</button>
        <div className="orbit-zoom">
          <button className="icon-btn" aria-label="Zoom out" onClick={() => scene.current?.scale(.85)}><Minus size={18} /></button>
          <button className="icon-btn" aria-label="Zoom in" onClick={() => scene.current?.scale(1.18)}><Plus size={18} /></button>
        </div>
        <button className="secondary" onClick={reset}><RotateCcw size={16} /> Reset</button>
      </div>
    </div>
    <p className="orbit-instructions">Drag up or down to tilt · Pinch or scroll to zoom</p>
  </div>
}

export function CamryInspection({ focus, change, amount, setAmount, catalog, selected, select,
  isolate, setIsolate, scene, exitInspection }) {
  return <div className="exploded-tools camry-inspection">
    <div className="assembly-head">
      <h2><Layers3 size={21} aria-hidden="true" /> Exploded view</h2>
      <div className="assembly-tabs" role="group" aria-label="Vehicle systems">
        {Object.entries(sections).map(([id, label]) =>
          <button key={id} aria-pressed={focus === id} onClick={e => {
            change(id)
            e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          }}>{label}</button>)}
      </div>
      <button className="assembly-done" type="button" onClick={exitInspection}><X size={17} /> Done</button>
    </div>
    <div className="assembly-detail">
      <label className="assembly-picker">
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
    <div className="assembly-foot">
      <div role="status" id="part-help" className={selected ? 'part-label' : ''}>
        {selected ? <><i />{selected}</> : 'Drag to rotate · Tap a part to trace it'}
      </div>
      <AssemblyStrip level={Math.round(amount * 100)} target={amount > 0}
        separate={setAmount} fit={() => scene.current?.view('inspection')}
        zoomIn={() => scene.current?.scale(1.18)} zoomOut={() => scene.current?.scale(.85)} />
    </div>
  </div>
}
