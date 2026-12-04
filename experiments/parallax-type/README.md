# Parallax Type: one volume, two words

A local digital sculpture that reads as a different word after a 90° turn. On the bench, SIGNAL and NOISE share the same copper-looking block volume. Pick two words (1–6 letters A–Z), use the angle controls, and download an SVG proof of both projections. The preset STOCK / FOOL is a nod to the workshop's chess project, not an integration with it.

OpenType.js turns the font outlines into paths. The browser rasterizes each word into a binary silhouette. At each horizontal row the occupied voxel positions are the Cartesian product of the two silhouettes. Project the resulting volume back along both axes to recover both masks; the proof sheet uses those recovered pixels, not the original text glyphs. Rendering and proof generation run locally, without WebGL, a backend or a network request. Nothing is uploaded or persisted. This is a geometric study, not new optical science.

This is **not a 3D-printable model**: floating or disconnected features are possible, orthographic projections differ from real lighting, and this prototype emits proofs rather than a mesh. Cap height is 16 samples, so brushy and detailed typography are out of scope. The only supported glyphs are the interactive A–Z set. A pair is rejected rather than silently dropping rows if its filled row ranges disagree.

## Reproduce

Node 20+ and npm. Use the pinned [Silkscreen font](https://github.com/googlefonts/silkscreen/tree/48cdb7d5f6c18e0e14b3c325c942f57afcb370bb) and matching notice; the build independently verifies both SHA-256 digests.

```sh
npm ci --ignore-scripts
npm test
curl -fL https://raw.githubusercontent.com/googlefonts/silkscreen/48cdb7d5f6c18e0e14b3c325c942f57afcb370bb/fonts/ttf/Silkscreen-Regular.ttf -o /tmp/parallax-silkscreen.ttf
curl -fL https://raw.githubusercontent.com/googlefonts/silkscreen/48cdb7d5f6c18e0e14b3c325c942f57afcb370bb/OFL.txt -o /tmp/parallax-silkscreen-OFL.txt
npm run build -- /tmp/parallax-silkscreen.ttf /tmp/parallax-silkscreen-OFL.txt
```

Open `parallax-type-offline.html`. The build declines to overwrite any previous bundle and embeds the exact unmodified font with its OFL license plus the library notices. Neither font bytes nor third-party JavaScript are committed. [OpenType.js 1.3.4](https://github.com/opentypejs/opentype.js/commit/10563b50d0dcd25cd78f6ea16287b810dd9f7523) is pinned by npm tarball integrity and reported release commit. The installed distributions include the MIT library and bundled dependency notices; builder copies them. Silkscreen is SIL Open Font License 1.1.

## Verification

- Four Node checks passed, including exact round trips of 80 generated mask pairs with blanks and asymmetry, malformed input rejection, neighbor culling, and SVG output.
- Offline Chromium at 320 and 1280 CSS pixels: entered a custom pair, switched between three angles, tried the preset, and downloaded the SVG. At each viewport the test sampled 5,296 actual Canvas pixels at expected voxel centers across two pairs and both end views; each sample matched the independently recovered volume silhouette. No page errors, overflow or HTTP(S) requests. No real-device Safari or physical projection test.
- The builder refused an existing output and a deliberately modified font notice.

Replay the optional browser check with [Playwright Chromium](https://playwright.dev/docs/browsers) on a compatible host:

```sh
scratch=$(mktemp -d)
npm install --prefix "$scratch" --save-exact --ignore-scripts playwright-core@1.58.2
export PLAYWRIGHT_BROWSERS_PATH="$scratch/browsers"
"$scratch/node_modules/.bin/playwright-core" install chromium
PLAYWRIGHT_TOOL_DIR="$scratch" node checks/chromium.cjs parallax-type-offline.html
```
