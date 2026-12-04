# Split Signal

An offline merge becomes a piece of music. Two collaborators take the same sixteen-step phrase, then change their own copy. When they edit the same step differently, hear the ordinary merged melody or play both competing notes together. It is a small experiment in keeping creative disagreements audible.

[Automerge 3.5.0](https://github.com/automerge/automerge/releases/tag/js%2Fautomerge-3.5.0) (MIT, tag `4d2a8f6bfecfb7f1e4fca126e6d2122ac526f903`) supplies separate replicas and actual conflict values after save/reopen/merge. [MidiWriterJS 3.2.1](https://github.com/grimmdude/MidiWriterJS/tree/ea1ea2c46f50dcebb66864b809c4a5cd52d3f4bd) (MIT, package source commit shown) writes interoperable MIDI from those voices. The package lock pins the two distributions and their dependencies. Their code and the Automerge WASM do not ship in the listening page; it holds only generated data and native Web Audio playback.

The arranger deduplicates matching pitches and treats 0 as a rest, not a second audible note. Native Automerge's visible value in a conflict is called the “winner” for comparison; the duet doesn't mutate or resolve the stored dispute. When two pitches survive, they are played at the same tick on distinct MIDI channels. For portability, the exporter uses delta-timed note-on/off events. It is not a general DAW, does not support tempo or structural edits, and has no network or live shared room.

## Reproduce

From this directory, with Node.js 20+ and npm:

```sh
npm ci --ignore-scripts
npm test
node cli.mjs --demo /tmp/split-signal
python checks/verify_midi.py /tmp/split-signal
```

Open `split-signal.html` inside the new output directory. There are five MIDI files, one per listening mode, and `score.json` records the visible and competing pitch values. To make a different score, pass a local JSON file instead of `--demo`; the two keys map step positions 0 through 15 to MIDI values 48 through 83 (or 0 for rest):

```json
{"left":{"0":0,"8":72},"right":{"0":76,"3":60,"8":64}}
```

CLI refuses an existing output directory. No input contents are sent out. The browser preview reads the generated arrangement and cannot edit the replicas.

## Verification

- Four Node checks passed. The demo yielded four disagreements, identical choices in both merge orders, and byte-identical duet MIDI in either order. Matching edits and note-versus-rest were tested.
- A separately written Python reader decoded all five MIDI arrangements for the demo and a different input. It independently checked tempo, note times, durations, channels, pitches and end-of-track structure. The demo winner has 14 notes; the duet has 18.
- Offline Chromium at 320 and 1280 CSS pixels checked Web Audio scheduling: the disagreement at the fourth step produced two simultaneous pitches in duet mode and only one in winner mode. The downloaded MIDI matched the CLI file exactly. No unsolicited audio, horizontal overflow, page errors or HTTP(S) requests. No real iPhone, physical sound-output measurement or external DAW import was verified.

Optional browser check, assuming the platform has [Playwright Chromium dependencies](https://playwright.dev/docs/browsers):

```sh
scratch=$(mktemp -d)
npm install --prefix "$scratch" --ignore-scripts --save-exact playwright-core@1.58.2
export PLAYWRIGHT_BROWSERS_PATH="$scratch/browsers"
"$scratch/node_modules/.bin/playwright-core" install chromium
PLAYWRIGHT_TOOL_DIR="$scratch" node checks/chromium.cjs /tmp/split-signal
```


## Edit in the browser

After the same locked install, run:

```sh
node build-editor.mjs ./split-signal-editor.html
```

Open the generated HTML in a browser with WebAssembly and DecompressionStream. Choose a side, step and pitch and press **Set note**. Put different pitches in the same step on each side, then compare **One note wins** and **Both notes survive**. Use **Undo this edit** to drop one side's change at the selected step, or **Load example** to restore the original comparison. MIDI export always follows the selected listening mode. Reload resets both simulated replicas; there is no live room, storage or synchronization.

The editor builds with [esbuild 0.28.0](https://github.com/evanw/esbuild/releases/tag/v0.28.0) (MIT, build-only). It bundles local Automerge and MidiWriterJS with their MIT notices, initializing the [Automerge slim runtime](https://automerge.org/docs/reference/library-initialization/) from the locked, gzip-compressed WASM embedded in the HTML (about 1.6 MB). The original lightweight CLI export is still prebuilt and read-only.

Browser regression test with your existing Playwright install, on desktop- and mobile-width Chromium:

```sh
scratch=$(mktemp -d)
printf '%s\n' '{"left":{"3":61},"right":{"3":73}}' > "$scratch/edits.json"
node cli.mjs --demo "$scratch/demo"
node cli.mjs "$scratch/edits.json" "$scratch/custom"
node build-editor.mjs "$scratch/editor.html"
SPLIT_EDITOR="$scratch/editor.html" SPLIT_CUSTOM="$scratch/custom" \
  node checks/chromium.cjs "$scratch/demo"
python3 checks/verify_midi.py "$scratch/custom"
```

Both viewports checked that independent edited pitches 61 and 73 play together, the browser download is byte-identical to the CLI output for the same edits, undo removes the dispute, the example resets correctly, and there are zero HTTP(S) requests. These checks do not verify a real iPhone or an external DAW.
