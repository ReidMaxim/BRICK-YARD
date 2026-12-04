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
- Next useful test: try a fixed world-space grid export against a disposable game prototype before proposing any integration. Block Dial currently exports an illustration, not collision or pathfinding data.
