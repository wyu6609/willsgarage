import React from 'react'
import {
  Armchair, AudioLines, CarFront, Check, ChevronRight, Disc3, Gauge, Lamp, Layers3,
  Lightbulb, MoveDown, Settings2, Trash2, Volume2, Wind,
} from 'lucide-react'
import { WorkshopPanel, WorkshopTabs } from '../WorkshopPanel.jsx'
import { PaintPanel } from '../PaintPanel.jsx'
import { colors, modIds, mods, presets, toggleMod } from './config.js'
import '../paintPanel.css'
import './camryWorkshop.css'

const palette = colors.map(([name, hex]) => [hex, name])
const options = presets.map(([name, build]) => ({ name, build }))
const matches = (a, b) => a.paint === b.paint && modIds.every(id => a[id] === b[id])
const partIcons = {
  lexusFront: Lamp, showFront: Lamp, amberFront: Lamp, showRear: Lightbulb, clearRear: Lightbulb, tint: Armchair,
  lip: CarFront, roofLip: Wind, spats: Layers3, canards: Wind, visors: Settings2,
  bronze: Disc3, lowered: MoveDown,
  quad: Gauge, coldAir: Wind, burble: AudioLines,
}
// The compact first row keeps all five labels legible in the phone tray.
const labels = {
  bronze: 'Wheels', lowered: 'Coilovers', tint: 'Tint', visors: 'Visors', spats: 'Spats',
  lexusFront: 'Lexus', showFront: 'Quad LED', amberFront: 'Amber', showRear: 'Smoked', clearRear: 'Clear', lip: 'Duckbill', roofLip: 'Roof lip',
  quad: 'Exhaust', coldAir: 'Intake', burble: 'Burbles',
}

function Parts({ current, apply, rev, lights, setLights }) {
  return <div className="parts-grid camry-parts" role="group" aria-label="Vehicle accessories">
    {Object.entries(partIcons).map(([id, Icon]) => {
      const { name, detail } = mods[id]
      return <button type="button" key={id} data-part={id} aria-label={name} aria-pressed={current[id]}
        aria-description={detail} title={name + ' · ' + detail}
        onClick={() => apply(toggleMod(current, id))}>
        <Icon size={20} aria-hidden="true" />{labels[id] ?? name}
        <small>{current[id] ? 'Remove' : 'Install'}</small>
      </button>
    })}
    <button type="button" aria-pressed={lights} onClick={() => setLights(value => !value)}>
      <Lightbulb size={20} aria-hidden="true" /> Lights
      <small>{lights ? 'On' : 'Off'}</small>
    </button>
    <button type="button" aria-label="Preview V6 sound" onClick={rev}>
      <Volume2 size={20} aria-hidden="true" /> V6
      <small>Preview</small>
    </button>
  </div>
}

function CamryProfile({ build }) {
  return <svg width="88" height="42" viewBox="0 0 172 66" aria-hidden="true"
    strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="86" cy="58" rx="81" ry="3" fill="#1a222c" opacity=".12" />
    <g transform={build.lowered ? 'translate(0 3)' : undefined} stroke="#36404a" strokeWidth="1.6">
      <path fill={build.paint}
        d="M5 45L9 35Q16 29 42 26L66 13Q76 8 104 10Q115 11 139 25L162 28L166 40L163 51L7 52Z" />
      <path fill={build.tint ? '#232831' : '#576977'} d="M50 26L69 14Q80 11 102 13L128 25Z" />
      <path fill="#1d242c" d="M87 12L85 25H90L90 12Z" />
      <path d="M8 50L162 49" stroke="#1b2127" strokeWidth="4" />
      <path d="M45 51H125" stroke="#d72634" />
      <path d="M12 35L28 33L21 37H10" fill={build.amberFront ? '#ffaf38' : build.showFront || build.lexusFront ? '#202839' : '#f5fbff'} strokeWidth=".8" />
      {build.lexusFront && <path d="M15 35L11 37L24 35" fill="none" stroke="#cef1ff" strokeWidth="1.5" />}
      {build.showFront && <path d="M11 36h2l1-2m1 2h2l1-2m1 2h2l1-2m1 1h2l1-2" fill="none" stroke="#fff" strokeWidth="1" />}
      <path d="M163 31L147 30L155 35H165" fill={build.clearRear ? '#e2e5ed' : build.showRear ? '#291923' : '#d92a36'} />
      {!build.lip && <path d="M148 26L148 21H164L160 27" fill="none" strokeWidth="3" />}
      {build.roofLip && <path d="M107 11L116 12" strokeWidth="3" />}
      <path fill="none" d="M42 39L136 35M86 28L85 47" opacity=".55" strokeWidth="1" />
    </g>
    {[32, 140].map(x => <g key={x} transform={'translate(' + x + ' 47)'}>
      <circle r="12.8" fill="#171b21" />
      <circle r="9" fill="#2c3139" stroke={build.bronze ? '#d59565' : '#888f9b'} />
      {Array.from({ length: build.bronze ? 6 : 7 }, (_, i) =>
        <path key={i} d={build.bronze ? 'M0 0V8' : 'M0 0L-2 8M0 0L2 8'} fill="none"
          stroke={build.bronze ? '#d59565' : '#727d88'} strokeWidth={build.bronze ? 2.3 : 1}
          transform={'rotate(' + i * 360 / (build.bronze ? 6 : 7) + ')'} />)}
    </g>)}
  </svg>
}

function BuildList({ items, current, apply, remove }) {
  if (!items.length) return <div className="build-empty">
    <CamryProfile build={current} />
    <strong>No saved builds yet</strong>
    <p>Save a copy to keep it while you try other setups.</p>
  </div>
  return items.map(({ name, build }) => {
    const active = matches(current, build)
    const count = modIds.filter(id => build[id]).length
    const paint = colors.find(([, hex]) => hex === build.paint)?.[0] ?? build.paint
    return <div key={name} className="build-row" data-selected={active}>
      <button type="button" className="build-choose" aria-label={name} aria-pressed={active}
        onClick={() => apply(build)}>
        <CamryProfile build={build} />
        <span><strong>{name}</strong><small>
          {count ? count + (count === 1 ? ' mod' : ' mods') : 'Stock trim'} · {paint}
        </small></span>
        {active ? <Check size={18} /> : <ChevronRight size={17} />}
      </button>
      {remove && <button type="button" className="icon-btn build-more" aria-label={'Delete ' + name}
        onClick={() => remove({ action: 'delete', target: name })}><Trash2 size={16} /></button>}
    </div>
  })
}

export function CamryWorkshop({
  drawer, saved, apply, update, close, rev, lights, setLights, spinning, controls, install, children, stored = true,
}) {
  const { current, instant, builds } = saved
  const details = drawer === 'details'
  const active = [...builds, ...options].find(item => matches(current, item.build))
  function manage({ action, name, target }) {
    if (action === 'delete') {
      update({ remove: target })
      return
    }
    const title = name.trim()
    if (!title) return 'Enter a build name.'
    if (builds.some(item => item.name.toLowerCase() === title.toLowerCase()))
      return 'That name is already in use.'
    update({ saveAs: title })
  }
  return <WorkshopPanel vehicle="Camry TRD" model="2022 Toyota Camry TRD" cargoDoor="trunk"
    details={details} title={active?.name ?? 'Custom'} temporary={!stored}
    spinning={spinning} close={close} controls={controls} installing={!!install} caption={install}>
    {details ? children :
      <WorkshopTabs vehicle="Camry TRD" current={current} savedCount={builds.length}
        instant={instant} setInstant={value => update({ instant: value })} manage={manage}>
        {(tab, edit) => tab === 'Parts' ? (
          <Parts current={current} apply={apply} rev={rev} lights={lights} setLights={setLights} />
        ) : tab === 'Paint' ? (
          <PaintPanel paint={current.paint} palette={palette} controls={{
            setPaint: hex => update({ current: { ...current, paint: hex.toUpperCase() } }),
          }} />
        ) : (
          <BuildList items={tab === 'My builds' ? builds : options}
            current={current} apply={apply} remove={tab === 'My builds' ? edit : null} />
        )}
      </WorkshopTabs>}
  </WorkshopPanel>
}
