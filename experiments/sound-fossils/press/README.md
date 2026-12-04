# Fossil Press: cast a recording into relief
A companion to Sound Fossils. The first eight seconds of a recording produce one raised strip per second. Loud sounds raise the profile; spectral brightness changes the spacing of the ridges. The code uses the original experiment's Meyda audio features, FastNoiseLite for correlated contours, and JSCAD to represent a solid and serialize it. The sample is the original synthesized recording from the browser demo, not a downloaded asset.

From the Sound Fossils directory, with Node.js 20+:

```sh
npm ci --ignore-scripts
cd press
npm ci --ignore-scripts
npm test
node cli.mjs --demo sample.stl sample.svg
node cli.mjs your-recording.wav recording.stl recording.svg
```

The SVG preview is optional. No files are uploaded and the CLI won't overwrite generated files. WAV support is 16-bit integer PCM, mono or stereo (left channel), at 8–192 kHz, under 5 MB. Playback and reconstruction from the physical object are out of scope.

The model is 96 mm wide and 6–48 mm long, with a nominal 3.2 mm slab and a 1.6 mm nominal flat trough between adjacent strips. STL has no units field, so import as millimeters. Use the flat bottom as the bed-facing side. No physical print or printer-specific test has been performed. Inspect the model in your slicer before printing; final fidelity depends on printer and settings.

## Open source and verification
- [JSCAD](https://github.com/jscad/OpenJSCAD.org/tree/602bb2a3a2c2c7c21315e2801804dd1ec0cbd3f8) Node packages `@jscad/modeling@2.13.0` and `@jscad/stl-serializer@2.1.23`. Both npm releases resolve to the same upstream commit and contain the MIT license. The separate lockfile pins their tarballs and dependencies. No upstream code is bundled in the committed source or in generated meshes.
- Three tests parse the emitted STL independently of JSCAD. The tested one-, three-, and eight-strip pieces have one connected component, each edge has two oppositely oriented faces, each triangle has positive area, volumes are outward, and bounding dimensions match the intended values within 0.001 mm. Tests also confirm sound changes the volume and relief, and malformed or unsupported WAVs are rejected.
- CLI checks generated the included demo shape and a two-band STL from a separate generated PCM WAV, and confirmed an existing file was not overwritten.

## Independent slicer smoke test
The demo STL sliced to completion with [Debian's CuraEngine 5.0.0 package](https://packages.debian.org/trixie/cura-engine) and Cura 5.0.0's generic `fdmprinter.def.json`, using 0.2 mm layers, no support, and no bed-adhesion additions. The slicer was a separate AGPL-3.0-or-later CLI, not bundled in Fossil Press. Its packages were checked against the signed Debian index and extracted to a temporary directory, not installed on the host.

With a matching CuraEngine and generic definitions directory:

```sh
node cli.mjs --demo /tmp/fossil-smoke.stl
export CURA_ENGINE_SEARCH_PATH=/path/to/cura/resources/definitions
CuraEngine slice -j "$CURA_ENGINE_SEARCH_PATH/fdmprinter.def.json" -m2 \
  -s layer_height=0.2 -s layer_height_0=0.2 -s support_enable=false \
  -s adhesion_type=none -l /tmp/fossil-smoke.stl -o /tmp/fossil-smoke.gcode
python verify_slice.py /tmp/fossil-smoke.gcode
```

The check reads actual extruding moves, not optional G-code header bounds (which carried sentinel values in this generic profile). It found extrusion in every one of 35 declared model layers, 73,333 extruding XY moves, and Z endpoints from 0.2 to 7.0 mm. A truncated file was correctly rejected. Tested input SHA-256: `f7bcd86316cf1cd4990b6f369863c2fbdb57348e626f868db1dbef08c5d1b6af` (STL) and `077d194b2252a8b04b7d1ab6df05a5a4ecfaef730a4fd56eb6a26364cbd8c5a7` (printer definition).

This validates the geometry through an independent slicer, not a machine profile. **Do not send the smoke-test G-code to a printer.** Load the STL into a slicer configured for the actual printer.

## Optional interactive press
From this directory after installing both lockfiles, run `node build-browser.mjs`. Open the generated `../sound-fossils-press-offline.html` in a browser. Pick a local audio file or use the demo, excavate as many layers as you like, and choose **Cast remaining layers to STL**. Fully exposed demo: 8 bands. Dig twice: 6 bands. The file that downloads contains only the layers still visible in the web cross-section. The original lightweight browser demo remains available unchanged in behavior.

The optional build uses [esbuild 0.28.0](https://github.com/evanw/esbuild/releases/tag/v0.28.0) (MIT), only at build time. It embeds verified notice files for packaged runtime code, refuses missing notices, and adds no runtime network dependency. User audio is decoded in memory. As in the original demo, the browser sets supported audio formats; the CLI remains 16-bit PCM WAV only.

In offline Chromium at 320 and 1280 CSS pixels, the full demo STL matched CLI bytes exactly, two digs produced a valid shorter six-band download, reset restored the full model, a local 1.5-second WAV produced two bands, and the original no-press bundle still opened. Real-device Safari and physical printing remain untested.

### WebKit smoke test

The separate browser check passed against Linux WebKit 26.0 at 320 CSS pixels (emulated touch) and 1280 CSS pixels. The test opens both generated HTML files directly, blocks HTTP(S), compares the full download byte-for-byte with the CLI file, and checks the six- and two-band binary STL footprints (96 × 36 and 96 × 12 mm). It also checks reset and Web Audio's requested start and duration for demo and imported WAV layers, with 1 ms tolerance for decoder resampling. It does not measure actual audio output or run on an iPhone.

To reproduce after building both bundles, from this directory on a host with [Playwright WebKit system dependencies](https://playwright.dev/docs/browsers#install-system-dependencies):

```sh
scratch=$(mktemp -d)
npm install --prefix "$scratch" --ignore-scripts --no-audit --no-fund --save-exact playwright-core@1.58.2
export PLAYWRIGHT_BROWSERS_PATH="$scratch/browsers"
"$scratch/node_modules/.bin/playwright-core" install webkit
node cli.mjs --demo "$scratch/reference.stl"
PLAYWRIGHT_TOOL_DIR="$scratch" node checks/webkit-smoke.mjs .. "$scratch/reference.stl"
```

Playwright is a test-only tool, not a project dependency.
