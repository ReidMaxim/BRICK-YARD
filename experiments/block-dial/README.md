# Block Dial

A tiny offline worldbuilding tool: enter a seed, inspect a generated neighborhood, toggle a walkable route, and export the result as an SVG. Intended as an isolated BRICK-YARD experiment for generating reproducible city mockups and location briefs. It is not a DEAD BROKE integration, tilemap importer, or a navigation system for a game.

## Run

```sh
npm ci --ignore-scripts
npm test
node bundle.mjs
```

Open `block-dial-offline.html` in a desktop browser. The generated file is self-contained and does not make network requests. The seed in the hash can be reused on another copy of the file. Keyboard operation uses native inputs and buttons. No setup on the user’s phone was tested.

## How it works

- [FastNoiseLite v1.1.1](https://github.com/Auburn/FastNoiseLite/releases/tag/v1.1.1) supplies deterministic OpenSimplex2 variation. Exact npm version and tarball integrity are in the lockfile. The installed JS file differs from the Git tag only in two version comments; the [MIT notice](https://github.com/Auburn/FastNoiseLite/blob/v1.1.1/LICENSE) is preserved in the bundled upstream source.
- Fixed street topology comes first. Noise and a seeded hash vary the lots and skyline; the generator cannot turn road tiles into buildings. A breadth-first search marks a shortest orthogonal route between two seeded street stops. SVG faces, windows, marks, and remaining artwork are generated from original code.
- Node tests cover 200 seeds, a pinned output digest, walkable contiguous shortest routes, numeric bounds, deterministic SVG, and the route toggle. The offline build was also checked in Chromium at 390px and 1280px for generation, history hash reload, shuffle, input errors, route toggle, SVG download, horizontal overflow, and no external asset loads. It was not tested on Safari or a physical phone.
- The draft also exports a versioned tile grid. The independent command-line consumer below checks and displays routes without loading the generator or a game engine. No game integration has been attempted.

## Reuse a map in another tool

Choose **Save map JSON** or run `node map-cli.mjs export 2004 > seed-2004.json`. Inspect a map with `node map-cli.mjs inspect seed-2004.json`.

Format: `brick-yard/block-dial-map@1`. Zero-indexed integer coordinates are `[x, y]`, increasing right and down in a top-down view. `tiles` and `floors` are row-major (`index = y * width + x`). Tile codes: `0` street, `1` park, `2` building. Only buildings have nonzero floors. The exported route uses adjacent walkable cells; it includes both endpoints. Real-world scale, art assets, animation, and collision masks are outside this format. The independent inspector rejects bad widths, coordinates, blocked or discontinuous routes, and unknown versions.

## Night Courier: a disposable game consumer

Run `node courier-build.mjs` and open `night-courier-offline.html`. Use arrows, WASD, or the touch pad to reach the gold tile. The game starts with a bundled export of seed 2004 and accepts other Block Dial map JSON files. At runtime the game has no noise library, no generator, no server, and no network requests. If a file is invalid, it keeps the previous map. This deliberately tests portable walkability and controls, not animation quality or DEAD BROKE integration.

Verified in Chromium at 320px and 390px with touch input and at 1280px with keyboard: delivery, blocked moves, restart, hint control, valid and invalid map import, and no runtime network loads. Physical phone and Safari were not tested for Night Courier.
