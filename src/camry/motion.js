import { modIds, mods } from './config.js'

export function transition(build) {
  // Reconcile against the latest requested build at each step. A user can
  // change their mind mid-install, reverse, or skip the whole queue.
  let current = { ...build }
  let active = null
  return (target, seconds, instant = false) => {
    const changed = modIds.filter(k => current[k] !== target[k])
    current.paint = target.paint
    if (instant) {
      current = { ...target }
      active = null
    } else {
      if (!active && changed.length) {
        const key = changed[0]
        active = { key, t: Number(current[key]) }
      }
      if (active) {
        const { key } = active
        const duration = mods[key].seconds * (changed.length > 1 ? .64 : 1)
        const direction = target[key] ? 1 : -1
        active.t += direction * seconds / duration
        if (direction === 1 ? active.t >= 1 : active.t <= 0) {
          current[key] = target[key]
          active = null
        }
      }
    }
    return { current, active, running: !!active || modIds.some(k => current[k] !== target[k]) }
  }
}
export function approach(from, to, fraction, epsilon = .0005) {
  return Math.abs(from - to) < epsilon ? to : from + (to - from) * fraction
}

export const views = {
  front: [.84, .18], rear: [2.38, .18], side: [Math.PI / 2, .1],
  overhead: [Math.PI / 2, 1.535], inspection: [.95, .36],
  cabin: [0, 0],
}

export const limit = (n, a, b) => Math.max(a, Math.min(b, n))
export const nearerAngle = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from))
