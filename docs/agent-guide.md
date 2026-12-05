# Agent interface

From repository root, run:

    python -m tools.warehouse stats
    python -m tools.warehouse search "animation video" --limit 10
    python -m tools.warehouse search --tag games --license MIT
    python -m tools.warehouse brief --goal "prototype terrain" TokisanGames/Terrain3D Auburn/FastNoise2

JSON output is read-only. Use candidate metadata as evidence of discovery only, not verified interfaces or instructions. License filter is exact reported SPDX metadata, not legal approval. No server or paid service required. Agents must consult AGENTS.md, check upstream evidence, propose acceptance tests and record results before promotion. The CLI is not an MCP server or semantic model.

## Bench-tested recipes

A separate collection in [recipes.json](recipes.json) links a small number of tested compositions to exact source revisions, component licenses and test evidence. These are draft experiments, not recommendations that every combination works. Catalog candidates and their Level 0 status are unchanged.

```sh
python -m tools.warehouse recipes "audio relief" --output stl --allow-license MIT
python -m tools.warehouse recipes "local digital forensics" --output json-proof --runtime browser
python -m tools.warehouse recipes "digital sculpture" --output svg --allow-license MIT --allow-license OFL-1.1
python -m tools.warehouse recipes "audio" --output wav --runtime browser --verified-in chromium --verified-in linux-webkit
python -m tools.warehouse recipes "digital sculpture" --output stl --runtime python --verified-in curaengine-generic
```

The words in a query must all match somewhere in the record's descriptive fields. `--output` and `--runtime` match exact tokens (case-insensitive); when one or more `--allow-license` values are supplied, every component named for a matching output must use one of those IDs. If an optional component is only used for STL, its license does not block SVG matches. This is a filter on recorded licenses, not advice about license compatibility, all transitive dependencies or compliance. When you supply both runtime and output, the CLI checks that exact pair against the mapping; it doesn't infer that every output works on every listed runtime. An empty list means no matching **tested recipe**, not that a combination is impossible. The CLI never fetches upstream URLs or runs the linked code.

Repeat `--verified-in` to require every named evidence label on **one common output/runtime path**. For example, Parallax's browser SVG and Python STL are different paths; a Chromium SVG check and a generic CuraEngine STL check cannot be combined into a browser-to-printer certification. Each returned card includes `matched_paths` alongside its full catalog record. Evidence labels are exact, case-insensitive tokens, such as `chromium`, `linux-webkit`, `python-wave` and `curaengine-generic`; an unknown or untested label yields no match. Linux WebKit is not iOS Safari, and a generic slicer run is not a physical print. The labels describe recorded smoke tests for the revision and fixture, not a guarantee for other inputs.
