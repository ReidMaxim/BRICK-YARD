# Split Signal

An offline merge becomes a piece of music. Two collaborators take the same sixteen-step phrase, then change their own copy. When they edit the same step differently, hear the ordinary merged melody or play both competing notes together. It is a small experiment in keeping creative disagreements audible.

[Automerge 3.5.0](https://github.com/automerge/automerge/releases/tag/js%2Fautomerge-3.5.0) (MIT, tag `4d2a8f6bfecfb7f1e4fca126e6d2122ac526f903`) supplies separate replicas and actual conflict values after save/reopen/merge. [MidiWriterJS 3.2.1](https://github.com/grimmdude/MidiWriterJS/tree/ea1ea2c46f50dcebb66864b809c4a5cd52d3f4bd) (MIT, package source commit shown) writes interoperable MIDI from those voices. The package lock pins the two distributions and their dependencies. Their code and the Automerge WASM do not ship in the listening page; it holds only generated data and native Web Audio playback.

The arranger deduplicates matching pitches and treats 0 as a rest, not a second audible note. Native Automerge's visible value in a conflict is called the “winner” for comparison; the duet doesn't mutate or resolve the stored dispute. When two pitches survive, they are played at the same tick on distinct MIDI channels. For portability, the exporter uses delta-timed note-on/off events. It is not a general DAW, does not support tempo changes within a phrase or structural edits, and has no network or live shared room.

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

- Four original Node checks passed. The demo yielded four disagreements, identical choices in both merge orders, and byte-identical duet MIDI in either order. Matching edits and note-versus-rest were tested.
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

The editor builds with [esbuild 0.28.0](https://github.com/evanw/esbuild/releases/tag/v0.28.0) (MIT, build-only). It bundles Automerge, MidiWriterJS and the MIDI reader with their MIT notices, initializing the [Automerge slim runtime](https://automerge.org/docs/reference/library-initialization/) from the locked, gzip-compressed WASM embedded in the HTML (about 1.6 MB). The original lightweight CLI export is still prebuilt and read-only.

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


## Start from your own MIDI

In the editable HTML, choose a local `.mid` file, then choose **Start both edits from this melody**. Reading only stages it. Starting it replaces the current base and both edit sets; export any arrangement you want to keep first. The original exercise is still available under **Load example**; no edits or import contents leave the page.

Export one melody of up to sixteen eighth-note positions starting at the clip origin (Common MIDI type 0 or 1, 8 KB max, pitches 48–83). The fixed clip tempo is rounded to an integer (40–240 BPM; absent tempo is 120 BPM). Rests and note starts are kept, but duration, velocity, instruments, expression, and metadata are not. Chords, overlapping notes, off-grid starts, percussion, tempo changes and longer phrases are rejected instead of flattened or clipped. MIDI merges still use actual Automerge conflict values.

The importer uses [midi-file 1.2.4](https://github.com/carter-thaxton/midi-file/blob/f97a02956bdf09b2b72b9f900a82393973681f02/LICENSE.md) (MIT, v1.2.4 at that peeled commit); installed decoder and license matched upstream. The package lock pins the distribution, and the single HTML contains the notice. Before parsing, the editor limits input size, tick format, and chunk boundaries. Reads cannot move back from invalid embedded lengths.

Three additional Node checks exercised canonical round-trip, framing, and unsupported inputs. To verify the browser workflow with an independent type-1 clip and an independent export decoder, add to the preceding browser fixture commands:

```sh
python checks/import_fixture.py "$scratch/import"
SPLIT_EDITOR="$scratch/editor.html" SPLIT_CUSTOM="$scratch/custom" SPLIT_IMPORT="$scratch/import" \
  node checks/chromium.cjs "$scratch/demo"
python checks/verify_midi.py --import "$scratch/import"
```

Both Chromium widths used an independently constructed type-1 MIDI file with separate tempo and melody tracks. The loaded 100-BPM melody was not applied before confirmation. Two independent edits to its fifth step played together at the expected time; Python checked the downloaded duet's exact pitches, ticks and channels. No external DAW or real iPhone was tested.

## Swap editable branch cards

Open **Exchange a branch card** in the same offline editor. To work with someone else:

1. Start from the same melody. For a new melody, import your MIDI, stage it, and start both edits from it. You can send an empty branch card to give someone the same starting notes without sharing the original MIDI.
2. Each person can work in a separate offline editor. Pick a side and edit. **Save selected side** downloads a small `.split.json` file containing the common melody, tempo and that side's explicit pitch edits, including rests.
3. Open the other person's card, choose the other side and select **Replace selected side**. It replaces just that side, and only if the entire starting melody and tempo match. If the file supplies a different starting melody, **Start over with this card** is a separate action that replaces the current melody and both edits; use it in a new editor if you want to preserve your current work. Opening either file alone changes nothing.
4. Try **Both notes survive** and download the new MIDI. Branch cards keep one editable side; a MIDI download keeps the selected audible arrangement.

Branch cards are limited, versioned JSON data, not arbitrary Automerge documents, music streams or accounts. The editor rebuilds two actual Automerge branches from the matching payloads and reads their conflict values. Exchanging cards is manual; there is no live collaboration, end-to-end encryption, authentication, or revision history in the card.

To repeat the two-editor exchange on Chromium at 320 and 1280 CSS pixels using the earlier Playwright install:

```sh
python checks/import_fixture.py "$scratch/cards"
node checks/cards.cjs "$scratch/editor.html" "$scratch/cards"
python checks/verify_midi.py --import "$scratch/cards"
```

Each width uses separate offline editor contexts for both saved branch cards and a fresh third reader. The checks reject a malformed file, stage a valid card before changes, refuse a different baseline for lane replacement, and verify the exact reconstructed duet against an independent decoder. This is not a real iPhone or external DAW test.

## Independent synthesizer check

Optional development check, not an app dependency. Generate the CLI demo and the two-editor browser fixtures using the preceding commands. The browser checks save both a winner and a duet MIDI from the fresh third editor. Then render those actual downloads and compare spectra with Python:

```sh
python checks/verify_render.py "$(command -v fluidsynth)" \
  /usr/share/sounds/sf2/TimGM6mb.sf2 "$scratch/demo" "$scratch/cards"
```

Here `"$scratch/demo"` is the fresh output directory from `node cli.mjs --demo "$scratch/demo"`. The verifier uses a temporary directory, renders at 44.1 kHz stereo with reverb and chorus disabled and without MIDI input, and reads the rendered WAVs through Python's standard library. It measures the expected note fundamentals in the stable part of each disputed eighth note and checks for clipping. This is an external software synthesizer check, not a DAW editability, speaker, or listening-panel test.

Verified with [Debian FluidSynth 2.4.4+dfsg-1+deb13u3](https://packages.debian.org/trixie/fluidsynth) (mainly LGPL-2.1-or-later) and Debian TimGM6mb SoundFont 1.3-5 (GPL-2.0-only according to the packaged copyright; asset SHA-256 `c5378b62028c920cb11e4803327983fee2f2cdff5dc89c708e39da417e51c854`). Signed Debian package metadata was used; binaries and soundfont were extracted into a temporary test environment, not bundled. The dropped note's fundamental was 44.6–59.8 dB higher in the independently synthesized duet across the four demo disputes, and 52.8 dB higher for the exchanged-card conflict from each Chromium width. These are measured differences for the fixture, not a universal threshold for all soundfonts. Neither the tool, soundfont, nor rendered audio is committed or distributed.
