# Sound Fossils
A browser-local audio excavation. Lay down eight-second windows of a recording as geological strata, remove layers from newest to oldest, and play the exact source interval associated with the exposed layer. The included demonstration is an original synthesized recording, not a downloaded sample. There is no dependency on a microphone, backend, paid API or live service.

## Build
Requires Node.js 20+ and npm. From this directory:

```sh
npm ci --ignore-scripts
npm test
node build.mjs
```

Open `sound-fossils-offline.html` in a browser. No server is needed. Press **Excavate one layer**, then **Hear exposed layer**. On longer files, move through eight-second windows while keeping the original recording timestamps. **Save exposed layer · WAV** downloads only the current slice, including a shorter final layer. Or choose a local audio file (up to 5 MB; browser-native format support). The original stays in memory and is not uploaded or saved. For stereo files the first channel forms the layers; listening retains the decoded original channels. Export supports one or two channels and writes interleaved 16-bit PCM [RIFF/WAVE](https://learn.microsoft.com/en-us/windows/win32/xaudio2/resource-interchange-file-format--riff-), without original metadata. The export is decoded audio, not byte-for-byte copying: the [browser may resample during decoding](https://www.w3.org/TR/webaudio/#dom-baseaudiocontext-decodeaudiodata) and PCM16 rounds/clips samples. The full file is decoded locally before slicing.

## Why the combination matters
- [Meyda 5.6.3](https://github.com/meyda/meyda/releases/tag/v5.6.3), tag commit `48f442230e5c1cd75ca7732e578bed1344b1f7ae` (MIT), extracts RMS and spectral centroid from 512-sample frames. A louder window makes a deeper deposit and a brighter window changes its hue and surface texture.
- [FastNoiseLite 1.1.1](https://github.com/Auburn/FastNoiseLite/releases/tag/v1.1.1) (MIT) supplies coherent contours; the terrain is shaped by the measurements rather than painted over an unrelated map.
- The browser plays the interval for the exposed layer. The drawing is an interpretation, not a reversible audio format or an audio forensic measurement. Source replay needs the original in memory.

Lockfile fixes npm versions and tarball integrity. The HTML builder preserves the upstream FastNoiseLite and Meyda browser bundle notices and embeds the MIT notices for Meyda and its bundled dct and fftjs. No upstream code is written into the branch.

## Tests
The original four Node tests cover intervals, silence, deterministic rendering, invalid PCM and response to known bass/treble signals. Offline Chromium at 320 and 1280 CSS pixels exercised touch/desktop controls, excavation/undo, reset, local WAV decoding and actual browser source-start offsets (5 s + 1 s for a buried layer; 1 s + 0.5 s for the imported short WAV), with no external requests, overflow, or page errors. Real iOS, other codecs and browser audio output were not independently tested.

## Window and download checks

Two additional Node tests check absolute offsets and the PCM WAV header, sample bounds, channel order and clipping. Offline Chromium at 320 and 1280 CSS px exercised window navigation, excavation and restoration, playback source intervals at 14–15 s and 16–16.5 s, and mono/stereo download/reset. Python's standard-library WAV decoder independently checked 96,000 stereo samples across the four browser downloads against the supplied recording (each within one PCM16 quantization unit), plus two mono downloads. To make this comparison reproducible, the browser test pins the Web Audio context to the 16 kHz fixture rate. No real-iPhone or audible-output test.

```sh
scratch=$(mktemp -d)
npm install --prefix "$scratch" --ignore-scripts --save-exact playwright-core@1.58.2
export PLAYWRIGHT_BROWSERS_PATH="$scratch/browsers"
"$scratch/node_modules/.bin/playwright-core" install chromium
python3 checks/verify_windows.py "$scratch" --fixture
PLAYWRIGHT_TOOL_DIR="$scratch" node checks/windows.cjs sound-fossils-offline.html "$scratch/specimen.wav" "$scratch"
python3 checks/verify_windows.py "$scratch"
```

For Linux WebKit (not iOS), install Playwright WebKit instead of Chromium, set `FOSSIL_ENGINE=webkit` and run the same command. You may also point the harness at `sound-fossils-press-offline.html` after building the Press. On WebKit 26.0, both widths passed on the combined bundle: the final half-second downloadable WAV matched the original within one PCM16 unit, and the paired one-band STL casts matched at 96 × 6 mm. The original Press regression still checks the eight-, six-, and two-band specimens independently. No real-device Safari or physical test.

The Press geometry code and the already staged Gallery draft are unchanged.

## Physical companion: Fossil Press

See [press/README.md](press/README.md) to turn local audio into a flat-backed 3D relief STL. This is a separate Node experiment; the browser file has no added dependencies.
