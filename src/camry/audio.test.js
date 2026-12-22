import test from 'node:test'
import assert from 'node:assert/strict'
import { createRevAudio, makeRevBuffer, revDuration, revRpm } from './audio.js'

const device = {
  sampleRate: 48000,
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length))
    return { data, sampleRate, duration: length / sampleRate, getChannelData: i => data[i] }
  },
}

function rms(buffer, start, end) {
  const samples = buffer.data[0].slice(start * buffer.sampleRate, end * buffer.sampleRate)
  return Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length)
}

test('throttle blip rises from idle, peaks once, then coasts back down', () => {
  assert.equal(revRpm(0), 740)
  assert.equal(revRpm(revDuration), 740)
  assert.equal(revRpm(1.17), 4780)
  for (let i = 1; i <= revDuration * 100; i++) {
    const delta = revRpm(i / 100) - revRpm((i - 1) / 100)
    assert.ok(i <= 117 ? delta >= 0 : delta <= 0)
  }
})

test('finite stereo V6 preview fades to silence and the burble setting affects only overrun', () => {
  const stock = makeRevBuffer(device)
  const quad = makeRevBuffer(device, { quad: true })
  const burble = makeRevBuffer(device, { burble: true })
  const both = makeRevBuffer(device, { quad: true, burble: true })
  for (const clip of [stock, quad, burble, both]) {
    assert.equal(clip.duration, revDuration)
    for (const track of clip.data) {
      assert.equal(Math.abs(track[0]), 0)
      assert.equal(Math.abs(track.at(-1)), 0)
      assert.ok(track.every(x => Math.abs(x) <= 0.73))
    }
    assert.ok(clip.data[0].some((x, i) => Math.abs(x - clip.data[1][i]) > 0.01))
    assert.ok(rms(clip, 0.55, 1.13) > rms(clip, 0, 0.18) * 2)
    assert.ok(rms(clip, 2.9, 3.1) < rms(clip, 0, 0.18))
  }
  for (const [a, b] of [[stock, burble], [quad, both]]) {
    const end = a.sampleRate * 1.32
    assert.ok(a.data[0].subarray(0, end).every((x, i) => b.data[0][i] === x))
    assert.ok(rms(b, 1.34, 1.86) > rms(a, 1.34, 1.86))
  }
  assert.ok(rms(quad, 0.15, 1.3) > rms(stock, 0.15, 1.3))
})

function browser(t, resume) {
  const sources = []
  const contexts = []
  const original = globalThis.AudioContext
  t.after(() => {
    if (original) globalThis.AudioContext = original
    else delete globalThis.AudioContext
  })
  globalThis.AudioContext = class {
    constructor() { contexts.push(this) }
    currentTime = 2
    state = 'suspended'
    sampleRate = 44100
    destination = {}
    createBuffer = device.createBuffer
    async resume() {
      await resume?.()
      if (this.state !== 'closed') this.state = 'running'
    }
    async close() { this.state = 'closed' }
    createGain() {
      return {
        connect() {},
        disconnect() {},
        gain: { setValueAtTime() {}, linearRampToValueAtTime() {} },
      }
    }
    createBufferSource() {
      const source = {
        connect() {},
        disconnect() { this.dead = true },
        start(now) { this.started = now },
        stop(now = 0) { this.stopped = now },
      }
      sources.push(source)
      return source
    }
  }
  return { sources, contexts }
}

test('a repeated tap reuses the clip, stops the previous shot and disconnects on disposal', async t => {
  const { sources, contexts } = browser(t)
  const engine = createRevAudio()
  assert.equal(contexts.length, 0)
  assert.ok(await engine.play())
  assert.ok(await engine.play())
  assert.equal(sources.length, 2)
  assert.equal(sources[0].buffer, sources[1].buffer)
  assert.ok(sources[0].stopped <= sources[1].started + 0.022)
  sources[0].onended()
  assert.ok(sources[0].dead)
  assert.ok(await engine.play({ quad: true }))
  assert.notEqual(sources[1].buffer, sources[2].buffer)
  engine.dispose()
  engine.dispose()
  assert.equal(contexts.length, 1)
  assert.equal(contexts[0].state, 'closed')
  assert.ok(sources.every(source => source.dead))
  assert.equal(await engine.play(), false)
})

test('leaving the model cancels a pending unlock', async t => {
  let unlock
  const { sources } = browser(t, () => new Promise(resolve => { unlock = resolve }))
  const engine = createRevAudio()
  const pending = engine.play()
  engine.dispose()
  unlock()
  assert.equal(await pending, false)
  assert.equal(sources.length, 0)
})

test('when the browser denies playback, controls get a soft failure', async t => {
  const { sources } = browser(t, () => { throw new Error('Playback denied') })
  const engine = createRevAudio()
  assert.equal(await engine.play(), false)
  assert.equal(sources.length, 0)
  engine.dispose()
})
