import React, { useState, useEffect } from 'react'
import { Camera, SkipForward, RotateCw, Luggage, ChevronDown, Layers3, SlidersHorizontal, Info, Maximize } from 'lucide-react'

// The WebGL canvas is transparent. Recreate the studio behind its pixels,
// including the heading offset and the inset around detail views.
function studioPng(canvas) {
  const image = document.createElement('canvas')
  image.width = canvas.width
  image.height = canvas.height
  const context = image.getContext('2d', { alpha: false })
  const stage = canvas.parentElement
  const css = getComputedStyle(stage)
  const scale = image.height / stage.getBoundingClientRect().height
  const top = -stage.offsetTop * scale
  const height = image.height + parseFloat(css.marginBottom) * scale
  const background = context.createLinearGradient(0, top, 0, top + height)
  background.addColorStop(0, css.getPropertyValue('--studio-top'))
  background.addColorStop(0.42, css.getPropertyValue('--studio-mid'))
  background.addColorStop(1, css.getPropertyValue('--studio-base'))
  context.fillStyle = background
  context.fillRect(0, 0, image.width, image.height)
  context.drawImage(canvas, 0, 0)
  return new Promise((resolve, reject) => {
    image.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))),
      'image/png',
    )
  })
}

function CameraButton({ controls, onCapture, vehicle }) {
  const [status, setStatus] = useState('idle')
  useEffect(() => {
    if (status !== 'error') return
    const timer = setTimeout(() => setStatus('idle'), 5000)
    return () => clearTimeout(timer)
  }, [status])
  async function download() {
    if (!controls.current || status === 'saving') return
    onCapture()
    setStatus('saving')
    try {
      const blob = await studioPng(controls.current.renderStill())
      const link = document.createElement('a')
      link.download = vehicle + '-' + Date.now() + '.png'
      link.href = URL.createObjectURL(blob)
      document.body.append(link)
      try {
        link.click()
      } finally {
        link.remove()
        setTimeout(() => URL.revokeObjectURL(link.href), 10000)
      }
      setStatus('idle')
    } catch {
      setStatus('error')
    }
  }
  return (
    <>
      <button
        type="button"
        className="camera-button"
        aria-label="Download current view as PNG"
        title="Download current view as PNG"
        aria-busy={status === 'saving'}
        onClick={download}
      >
        <Camera size={18} aria-hidden="true" />
      </button>
      {status === 'error' && (
        <span className="camera-error" role="alert">
          Couldn’t save the image. Try again.
        </span>
      )}
    </>
  )
}

// Both cars keep the same control order, labels, focus targets and breakpoints.
export function GarageDock({ dock, controls, spinning, drawer, setDrawer, toggleDrawer, activeView,
  gearButton, viewButton, controlsButton, explodeButton, intro, enterInspection,
  vehicle, equipped, views, guide, keys, installing, children }) {
  const expanded = drawer === 'controls'
  return (
    <div
      className="orbit-dock"
      ref={dock}
      data-drawer={drawer === 'drive' ? '' : (drawer ?? '')}
    >
      <p id="orbit-help" className="orbit-status" aria-live="polite">
        <span className="orbit-guide">{guide}</span>
        {installing && (
          <button className="skip-fitting" type="button" onClick={() => controls.current.skipFitting()}
            aria-label="Skip installation">
            <SkipForward size={14} aria-hidden="true" /> Skip
          </button>
        )}
        <span className="orbit-keyboard">{keys}</span>
      </p>
      <div className="orbit-media" role="group" aria-label="View tools and accessories">
        <button
          type="button"
          className="spin-button"
          data-spinning={spinning}
          onClick={() => {
            setDrawer(null)
            controls.current?.toggle()
          }}
          aria-label={spinning ? 'Pause 360° auto-spin' : 'Start 360° auto-spin'}
          title={spinning ? 'Pause 360° auto-spin' : 'Start 360° auto-spin'}
        >
          <RotateCw size={18} aria-hidden="true" />
        </button>
        <CameraButton vehicle={vehicle} controls={controls} onCapture={() => setDrawer(null)} />
        <button
          type="button"
          className="garage-gear"
          ref={gearButton}
          aria-label="Accessories and builds"
          aria-expanded={drawer === 'gear'}
          aria-controls={drawer === 'gear' ? 'garage-gear' : undefined}
          title="Accessories, presets and saved builds"
          data-equipped={equipped}
          onClick={() => toggleDrawer('gear')}
        >
          <Luggage size={18} aria-hidden="true" />
          <span className="gear-long">Accessories</span>
          <span className="gear-short">Build</span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        className="garage-views"
        ref={viewButton}
        aria-label={'Views, ' + activeView}
        aria-expanded={drawer === 'views'}
        aria-controls={drawer === 'views' ? 'garage-views' : undefined}
        onClick={() => toggleDrawer('views')}
      >
        {activeView} <ChevronDown size={15} aria-hidden="true" />
      </button>
      {drawer === 'views' && views}
      <div className="orbit-actions">
        <button
          type="button"
          ref={explodeButton}
          className="explode-button"
          data-pulse={!intro && !expanded}
          aria-label="Exploded view"
          title="Exploded view"
          onClick={enterInspection}
        >
          <Layers3 size={18} aria-hidden="true" /> <span>Explode</span>
        </button>
        <button
          type="button"
          className="expand-controls"
          aria-label="Controls"
          ref={controlsButton}
          aria-expanded={expanded}
          aria-controls="viewer-controls"
          onClick={() => toggleDrawer('controls')}
        >
          <SlidersHorizontal size={17} /> Controls
        </button>
      </div>
      <div id="viewer-controls" className="viewer-controls garage-popover" hidden={!expanded}>
        {children}
      </div>
    </div>
  )
}

export function VehicleHeading({ name, model, caption, infoButton, details, toggleDrawer, ready, cinemaButton, enterCinema }) {
  return (
    <>
      <div className="vehicle-heading">
        <span className="current-model" aria-hidden="true">{name === 'Pearl' ? 'RAV4 Hybrid' : name}</span>
        <div className="vehicle-copy">
          <h1>{name}</h1>
          <p className="vehicle-model">{model}</p>
          <p className="pearl-quote">
            <q>{caption}</q>
          </p>
        </div>
        <button
          type="button"
          className="vehicle-info icon-btn"
          ref={infoButton}
          aria-label="Vehicle details"
          aria-expanded={details}
          aria-controls={details ? 'vehicle-details' : undefined}
          onClick={() => toggleDrawer('details')}
        >
          <Info size={19} />
        </button>
      </div>
      {ready && (
        <button
          type="button"
          ref={cinemaButton}
          className="icon-btn cinema-entry"
          title="Cinematic mode"
          aria-label="Cinematic mode"
          onClick={enterCinema}
        >
          <Maximize size={18} />
        </button>
      )}
    </>
  )
}
