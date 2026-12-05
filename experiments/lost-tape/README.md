# Lost Tape
An offline, playable audio recovery bench. One 4.5-second recording was cut into six 16-bit PCM fragments with an intentionally duplicated eight-millisecond window at each seam. The leader is already mounted. Audition candidates, compare the last 128 samples to the candidate's first 128, reverse pieces that came in backwards, and accept only exact joins. One fragment is a deliberate near-copy: its join agrees on 125 of 128 samples and looks nearly identical by eye. The inspector shows the actual signal difference.

Each successful join removes exactly one copy of the shared span. The reconstructed PCM must match the original recording's SHA-256 before the download unlocks. The WAV is the reconstruction, not a copy of an audio file hidden behind a success button. This is a synthetic lab puzzle with exact overlaps, not a real-world repair technique for arbitrary recordings, unknown encodings, damaged drives, or clipped data. It has no microphone, network, or persistence; only one case is built in. Real-device Safari and measured audio output have not been checked.

[wavefile 11.0.0](https://github.com/rochars/wavefile/tree/038bd4b289e1e5addc8947fe3a8e060c9017b809) (MIT) writes the exact recovered signed PCM16 into an interoperable WAV. npm's `gitHead` matches the upstream tag commit; the installed license matches upstream after newline normalization. [esbuild 0.28.0](https://github.com/evanw/esbuild/releases/tag/v0.28.0) is MIT, build-only, and the lockfile pins reproducible dependencies. The offline build embeds wavefile's license. Web Audio handles preview and Web Crypto validates the sample digest without a backend.

## Build and run

```sh
npm ci --ignore-scripts
npm test
npm run build
```

Open `lost-tape-offline.html` in a desktop browser. Start by selecting a loose fragment. Use **Reverse candidate** as needed. Hear the fragments or inspect entirely by sight. The build must be opened in a context that provides Web Crypto (modern secure browser context).

## Reproduce the browser and independent decoder checks

```sh
scratch=$(mktemp -d)
npm install --prefix "$scratch" --ignore-scripts --no-audit --no-fund --save-exact playwright-core@1.58.2
export PLAYWRIGHT_BROWSERS_PATH="$scratch/browsers"
"$scratch/node_modules/.bin/playwright-core" install chromium
node --input-type=module - "$scratch" <<'JS'
import {original} from './tape.mjs';
import {writeFileSync} from 'node:fs';
const pcm=original(), bytes=Buffer.alloc(pcm.length*2);
pcm.forEach((v,i)=>bytes.writeInt16LE(v,i*2));
writeFileSync(process.argv[2]+'/source.pcm',bytes);
JS
PLAYWRIGHT_TOOL_DIR="$scratch" node checks/chromium.cjs lost-tape-offline.html "$scratch"
python3 checks/verify.py "$scratch"
```

The three Node checks establish exactly one valid next join at each step across both orientations, a rejected near-copy, exact reconstructed PCM, and valid WAV formatting. The browser suite completes the case without internet and tests wrong seams, undo, playback, checksum-gated saving and reset. The Python check reads the actual downloaded WAVs with a separate decoder.

Verified in offline Chromium at 320 and 1280 CSS pixels, using touch and mouse respectively, with no external requests or page errors. Both WAV downloads independently decode to the exact same 72,000 samples (PCM SHA-256 `68f713835d6a8d55467d513272c4c9bf937a617a85a4a2e621f28a435fcefae1`). Browser playback calls were exercised, not measured at speakers. Next useful experiment, only if the mechanic warrants expanding: let users send a case built from their own short recording, with no serialized answer and a strict data-only importer.
