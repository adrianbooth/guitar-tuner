import { useCallback, useEffect, useRef, useState } from 'react'
import { detectPitch, rms, rmsForSensitivity } from './pitch.js'
import {
  TUNINGS, STRING_NUMBERS, midiOf, midiToFreq, noteLabel, cents, adviceFor, IN_TUNE_CENTS,
} from './tunings.js'

const FFT_SIZE = 4096
const SMOOTHING = 5 // median over the last N readings to stop the needle twitching

const store = {
  get: (k, d) => { try { return localStorage.getItem(k) ?? d } catch { return d } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch { /* ignore */ } },
}

function median(xs) {
  const s = [...xs].sort((a, b) => a - b)
  return s[s.length >> 1]
}

export default function App() {
  const [tuningId, setTuningId] = useState(() => store.get('tuning', 'standard'))
  const [selected, setSelected] = useState(null) // string index, null = auto
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const [devices, setDevices] = useState([])
  const [deviceId, setDeviceId] = useState(() => store.get('device', ''))
  const [reading, setReading] = useState(null) // { freq, idx, cents }
  const [sensitivity, setSensitivity] = useState(() => Number(store.get('sensitivity', '5')))
  const [level, setLevel] = useState(0)

  const tuning = TUNINGS.find((t) => t.id === tuningId) ?? TUNINGS[0]
  const targets = tuning.notes.map((n) => ({ note: n, freq: midiToFreq(midiOf(n)) }))

  const audio = useRef({})
  const live = useRef({})
  useEffect(() => { live.current = { targets, selected, sensitivity } })

  const stop = useCallback(() => {
    const a = audio.current
    cancelAnimationFrame(a.raf)
    a.stream?.getTracks().forEach((t) => t.stop())
    a.ctx?.close()
    audio.current = {}
    setListening(false)
    setReading(null)
    setLevel(0)
  }, [])

  const start = useCallback(async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser cannot access an audio input (HTTPS is required).')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: false, noiseSuppression: false, autoGainControl: false,
        },
      })
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = FFT_SIZE
      ctx.createMediaStreamSource(stream).connect(analyser)
      const buf = new Float32Array(FFT_SIZE)
      const recent = []
      let lastHeard = 0
      audio.current = { stream, ctx }

      const tick = () => {
        analyser.getFloatTimeDomainData(buf)
        const sens = live.current.sensitivity
        const minRms = rmsForSensitivity(sens)
        setLevel(Math.min(1, rms(buf) / (minRms * 4)))
        const r = detectPitch(buf, ctx.sampleRate, { minRms })
        const now = performance.now()
        if (r) {
          recent.push(r.freq)
          if (recent.length > SMOOTHING) recent.shift()
          lastHeard = now
          const freq = median(recent)
          const { targets: ts, selected: sel } = live.current
          let idx = sel
          if (idx == null) {
            idx = 0
            let best = Infinity
            ts.forEach((t, i) => {
              const d = Math.abs(cents(freq, t.freq))
              if (d < best) { best = d; idx = i }
            })
          }
          setReading({ freq, idx, cents: cents(freq, ts[idx].freq) })
        } else if (now - lastHeard > 1200) {
          recent.length = 0
          setReading(null)
        }
        audio.current.raf = requestAnimationFrame(tick)
      }
      setListening(true)
      tick()

      // Device labels are only available once permission has been granted.
      const all = await navigator.mediaDevices.enumerateDevices()
      setDevices(all.filter((d) => d.kind === 'audioinput'))
    } catch (e) {
      setError(
        e.name === 'NotAllowedError' ? 'Microphone permission was denied. Allow it in your browser settings and try again.'
        : e.name === 'NotFoundError' || e.name === 'OverconstrainedError' ? 'That audio input was not found. Pick another one.'
        : `Could not start listening: ${e.message}`,
      )
      stop()
    }
  }, [deviceId, stop])

  useEffect(() => stop, [stop])

  const changeDevice = (id) => {
    setDeviceId(id)
    store.set('device', id)
    if (listening) stop()
  }

  const playReference = (i) => {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'triangle'
    o.frequency.value = targets[i].freq
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 2.1)
    o.onended = () => ctx.close()
  }

  const advice = reading ? adviceFor(reading.cents) : null
  const clamped = reading ? Math.max(-50, Math.min(50, reading.cents)) : 0

  return (
    <main className="app">
      <h1>Guitar Tuner</h1>

      <label className="field">
        Tuning
        <select value={tuningId} onChange={(e) => { setTuningId(e.target.value); store.set('tuning', e.target.value); setSelected(null) }}>
          {TUNINGS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
      <p className="muted">{tuning.description}</p>

      <section className={`meter ${advice?.state ?? 'idle'}`} aria-live="polite">
        <div className="note">{reading ? noteLabel(targets[reading.idx].note) : '–'}</div>
        <div className="gauge" role="img" aria-label={reading ? `${Math.round(reading.cents)} cents` : 'no signal'}>
          <div className="zone" style={{ width: `${(IN_TUNE_CENTS * 2) }%` }} />
          <div className="needle" style={{ left: `${50 + clamped}%`, opacity: reading ? 1 : 0.2 }} />
          <span className="end l">♭ too low</span><span className="end r">too high ♯</span>
        </div>
        <div className="advice">{advice ? advice.text : listening ? 'Play one string…' : 'Press Start, then pluck a string'}</div>
        {advice?.hint && <div className="muted">{advice.hint}</div>}
        <div className="muted small">{reading ? `${reading.freq.toFixed(1)} Hz · ${reading.cents > 0 ? '+' : ''}${reading.cents.toFixed(0)} cents` : ' '}</div>
      </section>

      <button className="start" onClick={listening ? stop : start}>{listening ? 'Stop' : 'Start listening'}</button>
      {error && <p className="error" role="alert">{error}</p>}

      <h2>Strings <span className="muted small">(thickest on the left · tap one to focus on it, or leave on Auto)</span></h2>
      <div className="strings">
        {targets.map((t, i) => (
          <div key={i} className={`string ${selected === i ? 'sel' : ''} ${reading?.idx === i ? 'heard' : ''}`}>
            <button onClick={() => setSelected(selected === i ? null : i)} aria-pressed={selected === i}>
              <span className="num">{STRING_NUMBERS[i]}</span>
              <span className="nm">{noteLabel(t.note)}</span>
            </button>
            <button className="ref" onClick={() => playReference(i)} aria-label={`Play reference note ${noteLabel(t.note)}`}>🔊</button>
          </div>
        ))}
      </div>
      <p className="muted small">{selected == null ? 'Auto: the tuner picks the closest string.' : `Focused on string ${STRING_NUMBERS[selected]}. Tap it again for Auto.`}</p>

      <details>
        <summary>Sensitivity</summary>
        <label className="field">
          Sensitivity: {sensitivity} / 10
          <input type="range" min="1" max="10" step="1" value={sensitivity}
            onChange={(e) => { const v = Number(e.target.value); setSensitivity(v); store.set('sensitivity', String(v)) }} />
        </label>
        <div className="level" aria-hidden="true">
          <div className="fill" style={{ width: `${level * 100}%` }} />
          <div className="mark" />
        </div>
        <p className="muted small">Turn it up if quiet notes are ignored. Turn it down if background noise makes the reading jump around. The bar needs to pass the line for a note to register.</p>
      </details>

      <details>
        <summary>Audio input</summary>
        <label className="field">
          Microphone / input
          <select value={deviceId} onChange={(e) => changeDevice(e.target.value)}>
            <option value="">Default microphone</option>
            {devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Input ${i + 1}`}</option>)}
          </select>
        </label>
        <p className="muted small">Start listening once to see all your inputs, including USB audio interfaces and line-in for electric guitars.</p>
      </details>

      <details>
        <summary>Tips for beginners</summary>
        <ul>
          <li>Pluck one string at a time, fairly firmly, and let it ring.</li>
          <li>Tune <b>up</b> to the note: if you go past it, go below and come back up. It keeps the string stable.</li>
          <li>Turn the tuning peg slowly. Tiny turns make big changes.</li>
          <li>Tune in a quiet room. Re-check all strings at the end, as they pull on each other.</li>
          <li>Tap 🔊 to hear what the string should sound like.</li>
        </ul>
      </details>
    </main>
  )
}
