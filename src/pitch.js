// YIN pitch detection (de Cheveigné & Kawahara, 2002).
// Returns { freq, clarity } or null if no confident pitch is found.
export function rms(buf) {
  let sum = 0
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i]
  return Math.sqrt(sum / buf.length)
}

// Sensitivity 1..10 -> minimum RMS volume. Higher sensitivity accepts quieter sound (log scale, 0.02 .. 0.0015).
export const rmsForSensitivity = (s) => 0.02 * (0.0015 / 0.02) ** ((s - 1) / 9)

export function detectPitch(buf, sampleRate, { minFreq = 60, maxFreq = 1000, threshold = 0.15, minRms = 0.008 } = {}) {
  const n = buf.length
  const half = n >> 1
  const maxLag = Math.min(half, Math.floor(sampleRate / minFreq))
  const minLag = Math.max(2, Math.floor(sampleRate / maxFreq))

  // Too quiet to be a plucked string.
  if (rms(buf) < minRms) return null

  // Difference function + cumulative mean normalisation.
  const d = new Float32Array(maxLag + 1)
  for (let tau = 1; tau <= maxLag; tau++) {
    let s = 0
    for (let i = 0; i < half; i++) {
      const diff = buf[i] - buf[i + tau]
      s += diff * diff
    }
    d[tau] = s
  }
  const cmnd = new Float32Array(maxLag + 1)
  cmnd[0] = 1
  let running = 0
  for (let tau = 1; tau <= maxLag; tau++) {
    running += d[tau]
    cmnd[tau] = running === 0 ? 1 : (d[tau] * tau) / running
  }

  // First dip below the threshold, descending to its local minimum.
  let tau = -1
  for (let t = minLag; t < maxLag; t++) {
    if (cmnd[t] < threshold) {
      while (t + 1 < maxLag && cmnd[t + 1] < cmnd[t]) t++
      tau = t
      break
    }
  }
  if (tau === -1) return null

  // Parabolic interpolation for sub-sample accuracy.
  const a = cmnd[tau - 1], b = cmnd[tau], c = cmnd[tau + 1]
  const denom = a - 2 * b + c
  const shift = denom === 0 ? 0 : (a - c) / (2 * denom)
  return { freq: sampleRate / (tau + shift), clarity: 1 - b }
}
