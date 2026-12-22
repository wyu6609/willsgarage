// An original synthesis of a short throttle blip. The speed envelope is
// independent of the audio device and available to the instrument panel.
export const revDuration = 3.1
const idle = 740, peak = 4780
const smooth = (t, a, b) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

export function revRpm(t) {
  if (t < 1.17) return idle + (peak - idle) * smooth(t, 0.17, 1.17)
  const coast = 1 - smooth(t, 1.17, 2.97)
  return idle + (peak - idle) * coast * coast * coast
}

// A tuned, damped body response. The decay sets the width of the resonance.
// Use a recurrence to avoid computing filter coefficients for each sample.
function resonance(rate, hz, decay) {
  const a = Math.exp(-1 / (rate * decay))
  const b = 2 * a * Math.cos(2 * Math.PI * hz / rate)
  const c = a * a
  let prev = 0, last = 0, input = 0
  return x => {
    const out = (1 - a) * (x - input) + b * last - c * prev
    input = x
    prev = last
    last = out
    return out
  }
}

// Distinct pockets of overrun after the throttle closes. Excite the pipe
// briefly with a pressure transient, then let the lower frequencies ring.
function liftOff(samples, rate) {
  let seed = 481
  for (const [start, level, hz] of [
    [1.348, 0.44, 125], [1.397, 0.18, 99], [1.454, 0.29, 161],
    [1.689, 0.43, 112], [1.77, 0.52, 139], [1.852, 0.21, 92],
    [2.01, 0.27, 119], [2.29, 0.12, 131],
  ]) {
    const offset = Math.round(rate * start)
    let breath = 0
    for (let i = 0; i < rate * 0.18; i++) {
      const t = i / rate
      seed = Math.imul(1664525, seed) + 1013904223 | 0
      breath += 0.32 * (seed / 2147483648 - breath)
      const pulse = 2 * Math.PI * hz * t * (1 + 0.6 * Math.exp(-50 * t))
      const thud = Math.sin(pulse) + 0.44 * Math.sin(1.91 * pulse)
      const bark = breath * 3.2 * Math.exp(-48 * t)
      samples[offset + i] += level * (thud + bark) * Math.exp(-41 * t) * Math.min(1, 2400 * t)
    }
  }
}

// Even-fire, four-stroke V6: six pulses per two crank turns (third order).
// Variations between cylinders and the two banks give half-order growl.
// https://www.caranddriver.com/features/a15107374/this-is-why-various-engine-types-sound-so-different-feature/
export function makeRevBuffer(ctx, { quad, burble } = {}) {
  const rate = Math.min(ctx.sampleRate, 24000)
  const frames = Math.round(revDuration * rate)
  const buffer = ctx.createBuffer(2, frames, rate)
  const left = buffer.getChannelData(0)
  const right = buffer.getChannelData(1)
  const chest = resonance(rate, quad ? 102 : 121, 0.009)
  const pipe = resonance(rate, quad ? 253 : 315, 0.004)
  const rasp = resonance(rate, 692, 0.0023)
  const bass = resonance(rate, 77, 0.015)
  const intake = resonance(rate, 1180, 0.0024)
  const cylinderGain = [1.01, 0.77, 1.18, 0.85, 0.89, 1.08]
  const cutoff = hz => 1 - Math.exp(-2 * Math.PI * hz / rate)
  const removeDC = cutoff(31), low = cutoff(440), high = cutoff(3100)
  let seed = 221, phase = 0, cylinder = 0, variation = 0
  let slow = 0, fast = 0, dc = 0, turbulence = 0
  const airBox = cutoff(44)
  for (let i = 0; i < frames; i++) {
    const t = i / rate
    const rpm = revRpm(t)
    const speed = (rpm - idle) / (peak - idle)
    const gas = smooth(t, 0.12, 0.29) * (1 - smooth(t, 1, 1.22))
    seed = Math.imul(1664525, seed) + 1013904223 | 0
    const noise = seed / 2147483648
    slow += low * (noise - slow)
    fast += high * (noise - fast)
    turbulence += airBox * (noise - turbulence)
    phase += rpm * (1 + variation * (0.028 - speed * 0.013)) / (20 * rate)
    if (phase >= 1) {
      phase--
      cylinder = (cylinder + 1) % 6
      variation = noise
    }
    const wave = (phase + cylinder) * 2 * Math.PI
    const bank = Math.sin(0.5 * wave - 0.25)
    const firing = Math.sin(wave)
    const load = (0.21 + 0.41 * gas + speed * 0.27) * (1 + turbulence * 0.97)
    const pressure = (Math.exp(-6.7 * phase) - Math.exp(-59 * phase)) *
      cylinderGain[cylinder] * (1 + variation * 0.18 + slow * 0.65)
    dc += removeDC * (pressure - dc)
    const dry = pressure - dc
    const body = chest(dry) * (quad ? 3.1 : 2.17) + pipe(dry) * 1.71
    const flow = (fast - slow) * (0.031 + 0.109 * gas + pressure * 0.38)
    const rush = intake(dry + flow) + rasp(dry + flow)
    const air = flow + rush * gas * 0.59 + slow * (0.28 + gas * 0.33)
    const core = 0.111 * firing + (quad ? 0.172 : 0.099) * bank
    const rumble = bass(slow + 0.37 * bank) * (quad ? 1.56 : 1.27)
    left[i] = load * (dry * 0.54 + core + body + air + rumble)
  }
  if (burble) liftOff(left, rate)

  // Short, asymmetric reflections localize the exhaust in the garage.
  // Soft saturation leaves headroom even during the strongest overrun.
  const near = Math.round(rate * 0.013), far = Math.round(rate * 0.021)
  for (let i = 0; i < frames; i++) {
    const t = i / rate
    const gain = 0.72 * smooth(t, 0, 0.066) * (1 - smooth(t, 2.66, revDuration - 1 / rate))
    const signal = left[i]
    const l = i >= near ? right[i - near] * 0.18 : 0
    const r = i >= far ? left[i - far] * 0.21 : 0
    left[i] = gain * Math.tanh(signal + l)
    right[i] = gain * Math.tanh(signal + r)
  }
  return buffer
}

export function createRevAudio() {
  let context, active, disposed = false, request = 0
  const buffers = new Map()
  const voices = new Set()
  function disconnect(voice) {
    voice.source.onended = null
    voice.source.disconnect()
    voice.gain.disconnect()
    voices.delete(voice)
    if (active === voice) active = null
  }

  // Start only inside the user's gesture. Browsers can suspend a context
  // while the tab is in the background. Ignore an obsolete resume.
  async function play({ quad = false, burble = false } = {}) {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
    if (disposed || !Audio) return false
    const ticket = ++request
    let next
    try {
      if (!context || context.state === 'closed') context = new Audio()
      if (context.state !== 'running') await context.resume()
      if (disposed || ticket !== request || context.state !== 'running') return false
      const key = (quad ? 1 : 0) + (burble ? 2 : 0)
      if (!buffers.has(key)) buffers.set(key, makeRevBuffer(context, { quad, burble }))
      const source = context.createBufferSource()
      const gain = context.createGain()
      next = { source, gain }
      source.buffer = buffers.get(key)
      source.connect(gain)
      gain.connect(context.destination)
      source.onended = () => disconnect(next)
      // Crossfade instead of layering shots on repeated taps.
      const now = context.currentTime
      if (active) {
        active.gain.gain.setValueAtTime(1, now)
        active.gain.gain.linearRampToValueAtTime(0, now + 0.02)
        active.source.stop(now + 0.021)
      }
      source.start(now)
      active = next
      voices.add(next)
      return true
    } catch {
      // Restricted audio must not interfere with the 3D controls.
      if (next) disconnect(next)
      return false
    }
  }

  function dispose() {
    if (disposed) return
    disposed = true
    buffers.clear()
    for (const voice of voices) {
      disconnect(voice)
      voice.source.stop()
    }
    if (context && context.state !== 'closed') context.close().catch(() => {})
  }

  return { play, dispose }
}
