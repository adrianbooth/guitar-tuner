# Guitar Tuner — Claude instructions

React + Vite PWA. Listens to an audio input (mic / USB interface) and tells the player whether each string is too low, too high or in tune.

## Commands
- `npm run dev` / `npm run build` / `npm run lint`
- `npm test` — node:test for pitch detection and tuning advice
- `npm run deploy` — build and copy `dist/` to `../adrianbooth.github.io/guitar-tuner/`, then commit/push that repo. Also add a card to its `index.html` the first time.

## Architecture
- `src/pitch.js` — YIN pitch detector (autocorrelation; FFT is too coarse for low E).
- `src/tunings.js` — tunings (default `standard` EADGBE), note/frequency/cents maths, advice wording.
- `src/App.jsx` — UI, getUserMedia (echo cancellation/noise suppression/AGC off), reference tones.
- `vite.config.js` base is `/guitar-tuner/`.
