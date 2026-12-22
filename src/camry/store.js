import { loadCamry, showBuild } from './config.js'
import { read, persist } from '../storage.js'

// Keep the active car local to the tab. Merge named builds at the time of
// each user action, so stale renders do not reintroduce deleted builds.
export function createGarageStore(get = read, put = persist) {
  let pending = null
  function open() {
    const saved = pending || loadCamry(get('camry', { current: showBuild }))
    return { saved, stored: !pending }
  }
  function save(prev, { saveAs, remove, ...changes }) {
    let { builds } = open().saved
    if (saveAs && !builds.some(b => b.name.toLowerCase() === saveAs.toLowerCase()))
      builds = [{ name: saveAs, build: prev.current }, ...builds]
    if (remove) builds = builds.filter(b => b.name !== remove)
    const saved = { ...prev, ...changes, builds }
    const stored = put('camry', saved)
    pending = stored ? null : saved
    return { saved, stored }
  }
  return { open, save }
}

export const camryStore = createGarageStore()
