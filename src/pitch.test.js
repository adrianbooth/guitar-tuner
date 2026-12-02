import test from 'node:test'
import assert from 'node:assert/strict'
import { detectPitch } from './pitch.js'
import { TUNINGS, midiOf, midiToFreq, adviceFor } from './tunings.js'

const sr = 48000
function tone(freq, n = 4096) {
  const b = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const p = (2 * Math.PI * freq * i) / sr
    b[i] = 0.3 * Math.sin(p) + 0.2 * Math.sin(2 * p) + 0.1 * Math.sin(3 * p) // harmonics like a guitar
  }
  return b
}

test('detects every standard string within 1 cent', () => {
  for (const note of TUNINGS[0].notes) {
    const f = midiToFreq(midiOf(note))
    const r = detectPitch(tone(f), sr)
    assert.ok(r, note)
    assert.ok(Math.abs(1200 * Math.log2(r.freq / f)) < 1, `${note}: ${r.freq} vs ${f}`)
  }
})

test('detects slightly flat low E', () => {
  const f = midiToFreq(40) * 2 ** (-20 / 1200)
  const r = detectPitch(tone(f), sr)
  assert.ok(Math.abs(1200 * Math.log2(r.freq / f)) < 1)
})

test('silence gives null', () => assert.equal(detectPitch(new Float32Array(4096), sr), null))

test('advice direction', () => {
  assert.equal(adviceFor(-20).state, 'low')
  assert.equal(adviceFor(20).state, 'high')
  assert.equal(adviceFor(2).state, 'good')
})

test('sensitivity controls the volume threshold', async () => {
  const { rmsForSensitivity } = await import('./pitch.js')
  const quiet = tone(110).map((x) => x * 0.05)
  assert.equal(detectPitch(quiet, sr, { minRms: rmsForSensitivity(1) }), null)
  assert.ok(detectPitch(quiet, sr, { minRms: rmsForSensitivity(10) }))
})
