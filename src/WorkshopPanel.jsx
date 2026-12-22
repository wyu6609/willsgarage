import React, { useEffect, useRef, useState } from 'react'
import { BookmarkPlus, Pause, RotateCw, SkipForward, X } from 'lucide-react'
import { attachTraySwipe } from './buildTray.js'
import './buildPanel.css'

export const buildActions = { rename: 'Rename', duplicate: 'Duplicate', replace: 'Replace', delete: 'Delete' }

function BuildForm({ change, manage, done, cancel }) {
  const { action, target } = change
  const [error, setError] = useState('')
  const label = buildActions[action] ?? 'Save'
  const confirm = action === 'delete' || action === 'replace'
  function submit(event) {
    event.preventDefault()
    const error = manage({ ...change, name: new FormData(event.currentTarget).get('name') })
    if (error) setError(error)
    else done()
  }
  return (
    <form className="build-form" onSubmit={submit} onKeyDown={(e) => {
      if (e.key === 'Escape') { e.stopPropagation(); cancel() }
    }}>
      <strong>{label} {action === 'save' ? 'current build' : '“' + target + '”'}</strong>
      {confirm ? (
        <p>{action === 'delete'
          ? 'Remove this saved copy? Your current setup will stay on the car.'
          : 'Overwrite this saved copy with the current paint and equipment?'}</p>
      ) : (
        <input name="name" type="text" required autoFocus autoComplete="off" maxLength={32}
          defaultValue={action === 'rename' ? target : action === 'duplicate' ? target.slice(0, 27) + ' copy' : ''}
          placeholder="Build name" aria-label="Build name" onChange={() => setError('')} />
      )}
      {error && <p className="danger" role="alert">{error}</p>}
      <div>
        <button type="button" className="secondary" autoFocus={confirm} onClick={cancel}>Cancel</button>
        <button type="submit" className={action === 'delete' ? 'primary remove' : 'primary'}>{label}</button>
      </div>
    </form>
  )
}

export function WorkshopPanel({
  vehicle, model, title, temporary, details, spinning, close, controls, children,
  installing, caption, tools, cargoDoor,
}) {
  const tray = useRef(null)
  useEffect(() => attachTraySwipe(tray.current, close), [close])
  const label = details ? 'Vehicle details' : 'Accessories'
  return (
    <>
      <div className="build-heading">
        <div aria-live="polite">
          <strong>{details ? vehicle : title}</strong>
          <small>{details ? model
            : temporary ? 'Session only · Storage unavailable' : 'Autosave on this device'}</small>
        </div>
        <span className="orbit-keyboard" id="workshop-help">
          Drag to rotate or pinch to zoom.{' '}
          {!details && 'Tap a door, the hood or the ' + cargoDoor + ' to open or close it. '}
          Swipe the tray down on mobile or press Escape to close {label}.
        </span>
        {!details && tools}
        {details && controls && (
          <button type="button" className="icon-btn workshop-rotate"
            aria-label={spinning ? 'Pause rotation' : 'Resume rotation'}
            title={spinning ? 'Pause rotation' : 'Resume rotation'} onClick={controls.toggle}>
            {spinning ? <Pause size={16} aria-hidden="true" /> : <RotateCw size={17} aria-hidden="true" />}
          </button>
        )}
        <button type="button" className="icon-btn workshop-close" aria-label={'Close ' + label}
          title={'Close ' + label + ' (Esc)'} onClick={close} autoFocus={details}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {installing && (
        <div className="workshop-progress">
          <span>{caption}</span>
          <button type="button" className="skip-fitting" aria-label="Skip installation" onClick={controls.skipFitting}>
            <SkipForward size={14} aria-hidden="true" /> Skip
          </button>
        </div>
      )}
      <aside className="build-panel" id={details ? 'vehicle-details' : 'garage-gear'}
        ref={tray} aria-label={details ? label : 'Customize ' + vehicle}>
        <div className="build-grip" aria-hidden="true" />
        {children}
      </aside>
    </>
  )
}

export function WorkshopTabs({ vehicle, current, savedCount, instant, setInstant, previewPaint, manage, children }) {
  const [tab, setTab] = useState('Parts')
  const [change, edit] = useState(null)
  return (
    <>
      {change ? (
        <BuildForm change={change} manage={manage} cancel={() => edit(null)}
          done={() => { edit(null); setTab('My builds') }} />
      ) : (
        <>
          <div className="build-tabs" role="group" aria-label={'Customize ' + vehicle}>
            {['Parts', 'Paint', 'Presets', 'My builds'].map((label) => (
              <button type="button" key={label} aria-pressed={tab === label}
                autoFocus={tab === label} onClick={() => {
                  if (label === 'Paint' && tab !== 'Paint') previewPaint?.()
                  setTab(label)
                }}>
                {label === 'Paint' && <span className="tab-paint" style={{ backgroundColor: current.paint }} aria-hidden="true" />}
                {label}{label === 'My builds' && savedCount > 0 && <b>{savedCount}</b>}
              </button>
            ))}
          </div>
          <div className="build-body" key={tab}>
            {children(tab, edit)}
          </div>
          <div className="build-footer">
            <button type="button" role="switch" className="instant-switch" aria-checked={instant}
              title="Skip installation and removal animations for parts, presets and saved builds"
              onClick={() => setInstant(!instant)}>
              <span aria-hidden="true" /> Instant installs
            </button>
            <button type="button" className="primary" onClick={() => edit({ action: 'save' })}>
              <BookmarkPlus size={16} /> Save build
            </button>
          </div>
        </>
      )}
    </>
  )
}
