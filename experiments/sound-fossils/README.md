# Sound Fossils
A browser-local audio excavation. Lay down the first eight seconds of audio as geological strata, remove layers from newest to oldest, and play the exact source interval associated with the exposed layer. The included demonstration is an original synthesized recording, not a downloaded sample. There is no dependency on a microphone, backend, paid API or live service.

## Build
Requires Node.js 20+ and npm. From this directory:

```sh
npm ci --ignore-scripts
npm test
node build.mjs
```

Open `sound-fossils-offline.html` in a browser. No server is needed. Press **Excavate one layer**, then **Hear exposed layer**. Or choose a local audio file (up to 5 MB; browser-native format support). The original stays in memory and is not uploaded or saved. For stereo files the first channel forms the layers; listening retains the decoded original channels.

## Why the combination matters
- [Meyda 5.6.3](https://github.com/meyda/meyda/releases/tag/v5.6.3), tag commit `48f442230e5c1cd75ca7732e578bed1344b1f7ae` (MIT), extracts RMS and spectral centroid from 512-sample frames. A louder window makes a deeper deposit and a brighter window changes its hue and surface texture.
- [FastNoiseLite 1.1.1](https://github.com/Auburn/FastNoiseLite/releases/tag/v1.1.1) (MIT) supplies coherent contours; the terrain is shaped by the measurements rather than painted over an unrelated map.
- The browser plays the interval for the exposed layer. The drawing is an interpretation, not a reversible audio format or an audio forensic measurement. Source replay needs the original in memory.

Lockfile fixes npm versions and tarball integrity. The HTML builder preserves the upstream FastNoiseLite and Meyda browser bundle notices and embeds the MIT notices for Meyda and its bundled dct and fftjs. No upstream code is written into the branch.

## Tests
Four Node tests cover intervals, silence, deterministic rendering, invalid PCM and response to known bass/treble signals. Offline Chromium at 320 and 1280 CSS pixels exercised touch/desktop controls, excavation/undo, reset, local WAV decoding and actual browser source-start offsets (5 s + 1 s for a buried layer; 1 s + 0.5 s for the imported short WAV), with no external requests, overflow, or page errors. Real iOS, other codecs and browser audio output were not independently tested.

## Physical companion: Fossil Press

See [press/README.md](press/README.md) to turn local audio into a flat-backed 3D relief STL. This is a separate Node experiment; the browser file has no added dependencies.
