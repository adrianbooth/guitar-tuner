// Note names, frequencies and tunings. Strings are listed low (6th) to high (1st).
export const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']

const NOTE_INDEX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }

export function midiOf(note) {
  const m = /^([A-G]#?)(-?\d)$/.exec(note)
  return NOTE_INDEX[m[1]] + (Number(m[2]) + 1) * 12
}
export const midiToFreq = (midi, a4 = 440) => a4 * 2 ** ((midi - 69) / 12)
export const freqToMidiFloat = (f, a4 = 440) => 69 + 12 * Math.log2(f / a4)
export const noteLabel = (note) => note.replace('#', '♯').replace(/\d/, '')

export const cents = (freq, targetFreq) => 1200 * Math.log2(freq / targetFreq)

const t = (id, name, notes, description) => ({ id, name, notes, description })

export const TUNINGS = [
  t('standard', 'Standard (EADGBE)', ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'], 'The normal tuning. Use this unless a song or teacher says otherwise.'),
  t('halfdown', 'Half step down (E♭)', ['D#2', 'G#2', 'C#3', 'F#3', 'A#3', 'D#4'], 'Every string one semitone lower. Used by lots of rock bands; easier on the fingers.'),
  t('dropd', 'Drop D', ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'], 'Only the low E goes down to D. Common in rock and metal.'),
  t('fulldown', 'Whole step down (D)', ['D2', 'G2', 'C3', 'F3', 'A3', 'D4'], 'Every string two semitones lower.'),
  t('dadgad', 'DADGAD', ['D2', 'A2', 'D3', 'G3', 'A3', 'D4'], 'Popular in folk and Celtic music.'),
  t('openg', 'Open G (DGDGBD)', ['D2', 'G2', 'D3', 'G3', 'B3', 'D4'], 'Strumming all strings gives a G chord. Used for slide and blues.'),
  t('opend', 'Open D (DADF♯AD)', ['D2', 'A2', 'D3', 'F#3', 'A3', 'D4'], 'Strumming all strings gives a D chord. Used for slide and folk.'),
  t('openc', 'Open C (CGCGCE)', ['C2', 'G2', 'C3', 'G3', 'C4', 'E4'], 'Strumming all strings gives a C chord.'),
]

export const STRING_NUMBERS = [6, 5, 4, 3, 2, 1]

// Plain-English tuning advice. Tolerance of ±5 cents is below what most ears notice.
export const IN_TUNE_CENTS = 5
export function adviceFor(centsOff) {
  const abs = Math.abs(centsOff)
  if (abs <= IN_TUNE_CENTS) return { state: 'good', text: 'In tune ✓' }
  const size = abs > 25 ? 'a lot' : abs > 10 ? 'a bit' : 'a tiny bit'
  return centsOff < 0
    ? { state: 'low', text: `Too low: tune UP ${size}`, hint: 'Tighten the string (raise the pitch)' }
    : { state: 'high', text: `Too high: tune DOWN ${size}`, hint: 'Loosen the string (lower the pitch)' }
}
