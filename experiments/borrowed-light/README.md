# Borrowed Light

A moth disappears when the panel is lit by simulated daylight and returns under a warm bulb. This is a metamerism study: the two surfaces have different reflectance curves, but the standard observer model assigns them effectively identical color under one illuminant. The software finds the curves; the browser does not simply hide or show the figure.

[Colour 0.4.7](https://github.com/colour-science/colour/blob/a3bfe349685f528100672e5c8ca2dfeeef64a273/LICENSE) (BSD-3-Clause) supplies CIE 1931 2° observer functions, standard illuminants, Bradford adaptation and CIEDE2000. [SciPy 1.16.3](https://github.com/scipy/scipy/blob/b9105ccc2237f57acb1060202cd77f6dd264fb34/LICENSE.txt) (BSD-3-Clause) supplies the HiGHS linear solver and [NumPy 2.2.6](https://github.com/numpy/numpy/blob/2b686f659642080e2fc708719385de6e8be0955f/LICENSE.txt) (BSD-3-Clause for NumPy source) handles numerical arrays. The browser gets only the original motionless SVG art and computed sample results; these Python packages and their tables are not bundled into the HTML.

The model solves for two piecewise-linear reflectance curves with 20 nm control point spacing and integrates 380–780 nm at 1 nm. The constraints bound each reflectance to 3–95%, limit neighbor steps to 0.30 and match a shared neutral color under D65. The objective maximizes separation in opposite directions along a normalized X-versus-Z contrast under Illuminant A; it does not claim globally maximal CIEDE2000. After chromatic adaptation the demonstration draws the same SVG shapes under all options and changes only their fills.

| Model illuminant | CIEDE2000 difference | Panel / moth preview |
| --- | ---: | --- |
| D65 daylight | 0.00 (numerical tolerance) | `#999999` / `#999999` |
| A warm bulb | 25.98 | `#b08f94` / `#8a9fa1` |
| FL11 fluorescent | 10.30 | `#979ba3` / `#97898e` |

These are modeled curves, not measured pigments, a print recipe, a calibrated monitor test or a match for all possible observers. Changing the lamp re-renders predicted colors on the existing screen; it does not change what wavelengths the screen emits for a given RGB value.

## Reproduce

From this directory with Python 3.12:

```sh
python -m venv .venv
. .venv/bin/activate
pip install --only-binary=:all: -r requirements.txt
python -m unittest -v
destination=$(mktemp -d)
python build.py "$destination/demo"
```

Open the generated HTML (no backend, external assets or network). The output also includes a JSON proof with the two spectra and lamp-specific XYZ/preview values.

The three tests check bounds, distinct curves, reference integration using Colour's separate integration path, exact D65 matching and a real predicted difference under the second and third lamps. Offline Chromium at 320 and 1280 CSS px tested both lamp switches, restoration, keyboard or touch activation and absence of network requests. Twelve independently sampled raster pixels matched the model exactly.

Optional browser verification (run with a temporary, separate Playwright install and a Python with Pillow):

```sh
browser_tools=$(mktemp -d)
npm install --prefix "$browser_tools" --ignore-scripts --save-exact playwright-core@1.58.2
export PLAYWRIGHT_BROWSERS_PATH="$browser_tools/browsers"
"$browser_tools/node_modules/.bin/playwright-core" install chromium
PLAYWRIGHT_TOOL_DIR="$browser_tools" node check_browser.cjs "$destination/demo/borrowed-light.html" "$destination/demo"
python check_pixels.py "$destination/demo"
```

No real iPhone, pigment sample or spectrophotometer was used.
