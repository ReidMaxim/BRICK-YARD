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

The model is 96 mm wide and 6–48 mm long, with a nominal 3.2 mm slab and a 1.6 mm nominal flat trough between adjacent strips. STL has no units field, so import as millimeters. Use the flat bottom as the bed-facing side. No physical print or slicer test has been performed. Inspect the model in your slicer before printing; final fidelity depends on printer and settings.

## Open source and verification
- [JSCAD](https://github.com/jscad/OpenJSCAD.org/tree/602bb2a3a2c2c7c21315e2801804dd1ec0cbd3f8) Node packages `@jscad/modeling@2.13.0` and `@jscad/stl-serializer@2.1.23`. Both npm releases resolve to the same upstream commit and contain the MIT license. The separate lockfile pins their tarballs and dependencies. No upstream code is bundled in the committed source or in generated meshes.
- Three tests parse the emitted STL independently of JSCAD. The tested one-, three-, and eight-strip pieces have one connected component, each edge has two oppositely oriented faces, each triangle has positive area, volumes are outward, and bounding dimensions match the intended values within 0.001 mm. Tests also confirm sound changes the volume and relief, and malformed or unsupported WAVs are rejected.
- CLI checks generated the included demo shape and a two-band STL from a separate generated PCM WAV, and confirmed an existing file was not overwritten.
