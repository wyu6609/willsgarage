import { modIds, mods, lampSlot, lampId, fitLamp } from './config.js'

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
        const slot = lampSlot(key)
        active = slot
          ? { slot, from: lampId(current, slot), to: lampId(target, slot), key, t: 0 }
          : { key, t: Number(current[key]) }
      }
      if (active) {
        const { slot, key } = active
        const choice = slot && lampId(target, slot)
        // One physical swap even when both options are aftermarket. If the
        // user picks a third lens, redirect only the currently hidden end.
        if (slot && choice !== active.from && choice !== active.to) {
          if (active.t < .5) active.to = choice
          else active.from = choice
        }
        const queue = changed.some(id => slot ? lampSlot(id) !== slot : id !== key)
        const duration = mods[key].seconds * (queue ? .64 : 1)
        const forward = slot ? choice === active.to : target[key]
        active.t += (forward ? 1 : -1) * seconds / duration
        if (slot) active.forward = forward
        if (forward ? active.t >= 1 : active.t <= 0) {
          if (slot) fitLamp(current, slot, choice)
          else current[key] = target[key]
          active = null
        }
      }
    }
    return { current, active, running: !!active || modIds.some(k => current[k] !== target[k]) }
  }
}
// Phase boundaries mirror the service poses in model.js. Use elapsed progress
// in the requested direction, so removal describes the same actions in reverse.
const stages = {
  bronze: [[.1, 'Raising the car'], [.3, 'Removing wheel nuts'], [.5, 'Pulling wheels off hubs'],
    [.7, 'Seating wheels on studs'], [.9, 'Starting wheel nuts'], [1, 'Lowering the car']],
  lowered: [[.1, 'Raising the car'], [.3, 'Removing wheel nuts'], [.4, 'Removing wheels'], [.5, 'Freeing suspension'],
    [.6, 'Fitting suspension'], [.7, 'Refitting wheels'], [.9, 'Starting wheel nuts'], [1, 'Settling the suspension']],
  quad: [[.14, 'Raising the car'], [.27, 'Releasing flanges'], [.5, 'Removing mufflers'],
    [.75, 'Fitting mufflers'], [.86, 'Securing flanges'], [1, 'Lowering the car']],
  frontLamps: [[.15, 'Opening hood'], [.28, 'Moving bumper clear'], [.5, 'Removing headlamps'],
    [.72, 'Fitting headlamps'], [.86, 'Refitting bumper'], [1, 'Closing hood']],
  coldAir: [[.18, 'Opening hood'], [.5, 'Removing intake'], [.82, 'Fitting intake'], [1, 'Closing hood']],
  rearLamps: [[.5, 'Removing taillights'], [1, 'Fitting taillights']],
  lip: [[.5, 'Removing spoiler'], [1, 'Fitting spoiler']],
}
export function serviceLabel(active, target, openHood = false) {
  if (!active) return ''
  const { key, t } = active
  const fitting = active.forward ?? target[key]
  const progress = fitting ? t : 1 - t
  const phase = stages[lampSlot(key) || key]?.find(([end]) => progress <= end)?.[1]
  if (phase && !(openHood && phase.endsWith('hood'))) return phase
  if (key === 'burble') return fitting ? 'Burbles on' : 'Burbles off'
  return (fitting ? 'Fitting ' : 'Removing ') + mods[key].name.toLowerCase()
}

export function approach(from, to, fraction, epsilon = .0005) {
  return Math.abs(from - to) < epsilon ? to : from + (to - from) * fraction
}

export const views = {
  front: [.84, .155], nose: [0, .055], rear: [Math.PI, .088], quarter: [2.474, .146], side: [Math.PI / 2, .025],
  overhead: [Math.PI / 2, 1.535], inspection: [.95, .36],
  cabin: [0, 0],
}

export const limit = (n, a, b) => Math.max(a, Math.min(b, n))
export const nearerAngle = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from))
