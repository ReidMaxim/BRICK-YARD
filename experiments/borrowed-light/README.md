# Borrowed Light

A moth disappears when the panel is lit by simulated daylight and returns under a warm bulb or under a second white light. This is a metamerism study: the two surfaces have different reflectance curves, but the standard observer model assigns them effectively identical color under one illuminant. The software finds the curves; the browser does not simply hide or show the figure.

[Colour 0.4.7](https://github.com/colour-science/colour/blob/a3bfe349685f528100672e5c8ca2dfeeef64a273/LICENSE) (BSD-3-Clause) supplies CIE 1931 2° observer functions, standard illuminants, Bradford adaptation and CIEDE2000. [SciPy 1.16.3](https://github.com/scipy/scipy/blob/b9105ccc2237f57acb1060202cd77f6dd264fb34/LICENSE.txt) (BSD-3-Clause) supplies the HiGHS linear solver and [NumPy 2.2.6](https://github.com/numpy/numpy/blob/2b686f659642080e2fc708719385de6e8be0955f/LICENSE.txt) (BSD-3-Clause for NumPy source) handles numerical arrays. The browser gets only the original motionless SVG art and computed sample results; these Python packages and their tables are not bundled into the HTML.

The model solves for two piecewise-linear reflectance curves with 20 nm control point spacing and integrates 380–780 nm at 1 nm. The constraints bound each reflectance to 3–95%, limit neighbor steps to 0.30 and match a shared neutral color under D65. The objective maximizes separation in opposite directions along a normalized X-versus-Z contrast under Illuminant A; it does not claim globally maximal CIEDE2000. After chromatic adaptation the demonstration draws the same SVG shapes under all options and changes only their fills.

| Model illuminant | CIEDE2000 difference | Panel / moth preview |
| --- | ---: | --- |
| D65 daylight | 0.00 (numerical tolerance) | `#999999` / `#999999` |
| A warm bulb | 25.98 | `#b08f94` / `#8a9fa1` |
| FL11 fluorescent | 10.30 | `#979ba3` / `#97898e` |
| Tuned white | 41.82 | `#e99f85` / `#2e9aad` |

The tuned-white option optimizes a different, nonnegative mixture of smooth emission bands under the same perfect-reflector XYZ constraint as D65. A 50% luminance blend with D65 brings the preview colors into sRGB without changing the white constraint. The model independently confirms identical diffuser XYZ for both lights, yet one reveals the moth. Relative lamp spectra replace the reflectance graph in this mode. This is a model of an [illuminant-dependent color mismatch](https://cie.co.at/eilvterm/17-23-007), not a design for a real fixture or a standard lighting-quality metric.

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

The four tests check bounds, distinct curves, reference integration, exact D65 matching, alternate lamp contrast, and a reference integration of both white-lamp spectra against a perfect diffuser. Offline Chromium at 320 and 1280 CSS px tested all three alternate lamp switches, restoration, keyboard or touch activation and absence of network requests. Sixteen independently sampled raster pixels matched the model exactly.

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

## Does a real chip set contain the same effect?

A follow-up screened Federico Borghesi's [Nix Spectro 2, Munsell Scans, v1](https://doi.org/10.17632/d22gx2xgg7.1), published 2026-09-17 under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This is an external measured dataset, separate from the generated moth spectra. The source CSV is not bundled. The script only processes the 31 fractional reflectance columns and manual chip code, not the scanner IDs or other metadata. It averages five measurements per chip, interpolates 400–700 nm via a linear basis, and normalizes on that band for each lamp. No extrapolation into unmeasured wavelengths. Cutoffs below are screening criteria, not claims about human perception.

- 436 measured chips, 94,830 unordered pairs, 19 pairs within ΔE00 1.00 under D65.
- **None** of those pairs reach ΔE00 5.00 under either Illuminant A or FL11.
- The strongest qualifying daylight near-match under the warm bulb is **10R3/1 versus 7.5R3/1**: modeled mean ΔE00 0.806 in daylight and 1.700 under A. Across the 25 repeat combinations that pair ranged 0.729–0.863 under D65 and 1.635–1.764 under A.
- The strongest under FL11 is **5YR5/1 versus 7.5YR5/1**: mean daylight 1.000 (just below the cutoff before rounding), and just 1.378 under FL11. Some repeats already exceeded the daylight cutoff.

This does not rule out physical metamers, but this atlas did not produce a strong reveal. Do not treat the synthetic moth as a tested paint recipe. Save the source's `Quantitative Database.csv` from the DOI above, then run:

```sh
python scan_measured.py "/path/to/Quantitative Database.csv"
```

The scan verifies the source SHA-256 and enumerates every distinct chip pair; it also checks the range across repeats for the best pair and any candidates meeting the thresholds.
