import React from 'react'
import { Layers3, Minus, Plus, RotateCcw, Scan } from 'lucide-react'

export function AssemblyStrip({ level, target, separate, fit, zoomIn, zoomOut }) {
  return (
    <div className="assembly-strip">
      <button
        type="button"
        className="assembly-action"
        onClick={() => separate(target ? 0 : 1, true)}
      >
        {target ? <RotateCcw size={16} /> : <Layers3 size={16} />}
        {target ? 'Assemble' : 'Explode'}
      </button>
      <label>
        <input
          aria-label="Part separation"
          type="range"
          min="0"
          max="100"
          step="1"
          value={level}
          onChange={(e) => separate(Number(e.target.value) / 100, false)}
        />
        <span>{level}%</span>
      </label>
      <div className="assembly-zoom">
        <button type="button" aria-label="Zoom out" onClick={() => zoomOut()}>
          <Minus size={17} />
        </button>
        <button
          type="button"
          aria-label="Fit to view"
          title="Fit to view"
          onClick={() => fit()}
        >
          <Scan size={17} />
        </button>
        <button type="button" aria-label="Zoom in" onClick={() => zoomIn()}>
          <Plus size={17} />
        </button>
      </div>
    </div>
  )
}
