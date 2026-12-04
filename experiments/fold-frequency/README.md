# Fold Frequency

An offline paper-routing puzzle. Fold a corner and its two contact pads move to their reflected positions; the bridge makes a **different** connection between the printed line names. Get Amber from A to a and Blue from B to b without either route touching the other. R and S are relay lines. The board is a purely digital fold model, not a buildable electrical circuit.

Four diagonal creases allow 16 distinct states. The generator starts from two independent route chains, adds alternate connections for each raised or flat corner, and uses [NetworkX 3.6.1](https://github.com/networkx/networkx/blob/7530809bfa1ea7ed6fdf918a4d1431488953cb1f/LICENSE.txt) (BSD-3-Clause) to reject ambiguous, trivial or uncrossable puzzles and produce real path witnesses for every state. The three included puzzles have one solution each and distinguish two independently routable signals, both signals delivered, and crossed signals. The small offline browser page reads the certified states; it does not fetch code or imply real folding physics.

**Live relay** is a fourth, path-constrained challenge. Amber starts connected. A fold is blocked if it would separate Amber's terminals or connect any Amber terminal to Blue. The final arrangement differs from the initial arrangement in just two corners, but the shortest legal sequence takes four folds. The builder finds a witness on the graph of safe states, and a separate frontier expansion checks that no shorter solution exists. The browser shows a move count and explains blocked moves without moving the paper.

The saved [FOLD pattern](https://github.com/edemaine/fold/tree/824f9fa6f944248787b0b2077ef622761489201e) contains four valley creases, eight boundary edges and five faces, for importing the crease geometry into third-party tools. It does not encode letter pads or wiring. The upstream FOLD 0.12.0 JavaScript faces-from-edges routine independently reconstructed all five faces from the generated file. The attempt to convert through the upstream CLI to ORIPA OPX failed before writing the file; ORIPA interoperability is not claimed. No converter is bundled or necessary to play.

## Reproduce

Requires Python 3.12 or newer to match the tested environment.

```sh
python -m venv .venv
. .venv/bin/activate
pip install --only-binary=:all: -r requirements.txt
python -m unittest -v
scratch=$(mktemp -d)
python build.py "$scratch/demo"
```

Open `fold-frequency.html` from the output directory. Choose a puzzle and toggle corners. The build also writes a `.fold` crease pattern and a JSON proof with every solution and failure state.

Four Python checks validate 16 masks each for 43 seeds against a separate depth-first search, assert path witnesses and one solution of at least three folds, verify reflection geometry check FOLD face boundaries, and independently prove the four-fold relay detour. Offline Chromium at 320 and 1280 CSS pixels checked all 48 original states per width, the live relay including a blocked move and an optimal solution, undo/reset, actual FOLD download, and no requests. No real iPhone or folded hardware was tested.

Optional browser regression (run with Playwright Chromium installed):

```sh
PLAYWRIGHT_TOOL_DIR=/path/to/separate/playwright/package node check_browser.cjs "$scratch/demo"
```
