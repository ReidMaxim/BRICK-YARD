# Parallax Type: one volume, two words

A local digital sculpture that reads as a different word after a 90° turn. On the bench, SIGNAL and NOISE share the same copper-looking block volume. Pick two words (1–6 letters A–Z), use the angle controls, and download an SVG proof of both projections. The preset STOCK / FOOL is a nod to the workshop's chess project, not an integration with it.

OpenType.js turns the font outlines into paths. The browser rasterizes each word into a binary silhouette. At each horizontal row the occupied voxel positions are the Cartesian product of the two silhouettes. Project the resulting volume back along both axes to recover both masks; the proof sheet uses those recovered pixels, not the original text glyphs. Rendering and proof generation run locally, without WebGL, a backend or a network request. Nothing is uploaded or persisted. This is a geometric study, not new optical science.

The exact result is an optical construction, not a print model: floating or disconnected features are possible and orthographic projections differ from real lighting. A separate CLI below can mesh the bridged version. Cap height is 16 samples, so brushy and detailed typography are out of scope. The only supported glyphs are the interactive A–Z set. A pair is rejected rather than silently dropping rows if its filled row ranges disagree.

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

## Optical versus physical study

Expand **Can it be one object?** to count components connected by shared voxel faces, then add a simple digital plinth and fill down occupied columns. Mint shows the newly added material, both in the 3D view and in the two projections. The original remains intact; the SVG download stays the original optical proof.

A connected object's orthographic projection must also be connected. A disconnected word silhouette cannot be preserved exactly in an opaque single piece without visible supporting structure. The input-specific results make that loss visible: the exact **STOCK / FOOL** preset has 68 face-connected components. The simple plinth yields one voxel component but fills 490 front-view cells and 301 side-view cells, including the visible base. This is a demonstrator, not a claim that those are the fewest possible supports, that a slicer would accept the geometry, or that a real-world shadow would match the rendering. The plinth mode does not emit an STL.

Two additional Node checks cover the connectivity convention and 60 generated pairs for which the plinth makes one component without removing any source silhouette cells. At both original viewport widths, the browser check verifies that the support overlay changes both masks by the reported number of cells, colors the added solid, and restores the original projection on toggle.

### Spare the lettering: sparse bridge option

**Try sparse bridges** joins components without a base. It starts from the largest face-connected piece, then repeatedly finds a low-cost connection to another piece. Voxel additions cost more if they paint new pixels in either orthographic projection. Costs are recalculated after each join; existing material is never deleted. This is a greedy, per-join search, not a global minimum. The browser bounds the search and keeps the original and plinth modes available; SVG still exports the exact unmodified lettering.

For **STOCK / FOOL**, the 68 exact pieces became one face-connected volume with **34 front and 21 side additions** instead of the plinth's **490 front and 301 side additions**. This is a comparison of two algorithms on that input, not a guarantee on every word pair. Mint marks the new material; a small pixel count can still change legibility. A digital face connection does not certify wall thickness, overhangs, manifold mesh, real lighting, or printability. Use the separate experimental exporter below if you need a digital mesh.

Eight Node checks passed, including preserving every original voxel and reaching a single component on an independently measured disjoint fixture. Offline Chromium at 320 and 1280 CSS pixels counted both added SVG masks and sampled both actual Canvas views for the connected STOCK / FOOL preset. Toggling off restores the exact view. No request, real iPhone test, or physical build.


### Experimental connected STL

With **Try sparse bridges** active, use **Save connected volume for the mesh tool**. This gives the actual preview's occupancy grid, not a copy of the font masks. The standalone page is still network-free; conversion uses a separate local Python CLI:

```sh
python -m venv /tmp/parallax-mesh-venv
. /tmp/parallax-mesh-venv/bin/activate
pip install --only-binary=:all: -r requirements-mesh.txt
python -m unittest -v test_mesh.py
python mesh.py /path/to/stock-fool-connected-voxels.json /tmp/stock-fool.stl
```

The exporter validates the grid and face connectivity, meshes a padded 2 mm lattice with [scikit-image 0.25.2 Lewiner marching cubes](https://github.com/scikit-image/scikit-image/blob/e8a42ba85aaf5fd9322ef9ca51bc21063b22fcae/LICENSE.txt) (main BSD-3-Clause with bundled notices), and reopens the binary STL with [Trimesh 4.10.1](https://github.com/mikedh/trimesh/blob/d7c99856df2dcc6481728cc77577fa9cbd92530f/LICENSE.md) (MIT). Those are installed dependencies, not embedded in the page. It writes only a single closed, consistently wound, positive-volume shell with exactly two triangles at every mesh edge. A separate raster routine projects the triangles from the actual serialized mesh. Both views must preserve the joined voxel model at every voxel center, or the exporter declines to write. This is a sample-grid comparison, not exact continuous silhouette equivalence.

Both Chromium widths exported byte-identical **STOCK / FOOL** volumes. The candidate STL is **172 × 128 × 32 mm**, **34,576 triangles**, and matched all **2,416** sampled positions across both projections. It passed three Python tests including disconnected rejection and a closed minimal fixture. The original SVG and digital bridge tests remain unchanged. For browser-to-CLI regression, set `PARALLAX_MESH_FIXTURES` to an existing output folder when running the Chromium check; both saved JSON files will be written there.

**Not print validated:** a [generic offline slicer smoke test](SLICER-SMOKE.md) generated model toolpaths in all 160 layers, with support paths on 139 layers when enabled. No machine-specific profile, actual support-removal test, or physical print was used. STL has no unit metadata; treat one numeric unit as one millimeter. The sparse bridges preserve the readability tradeoff, but some are suspended and may require substantial support. Do not treat this candidate as ready-to-print or as G-code.
