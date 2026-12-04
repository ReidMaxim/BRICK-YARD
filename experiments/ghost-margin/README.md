# Ghost Margin

An offline PNG inspection bench. See the original packet types and sizes without opening the text or Exif fields, then export a new PNG and its verification receipt. The included example is an original fictional transit image with synthetic text.

- Parses bounded PNG structure and CRCs against the [W3C PNG specification](https://www.w3.org/TR/png-3/). Accepts limited static, non-interlaced 8-bit RGB/RGBA PNGs; rejects animation, palette/transparency chunks, trailing bytes, and more than 4 million pixels or 6 MB of file data. It does not attempt to support or validate every PNG variant.
- The platform's checksummed decompression stream verifies and bounds the original image data. [fflate 0.8.2](https://github.com/101arrowz/fflate/tree/d3243651cb142e3e04f3e4bc037b9e985878f444) (MIT) compresses those scanlines into a fresh IDAT stream. The output includes only IHDR, IDAT and IEND. It then independently decompresses the result and compares all decoded scanline bytes.
- [noble-hashes 2.0.1](https://github.com/paulmillr/noble-hashes/tree/d30e0707258f4cf0d4fb5dd6062436f8c1e997eb) (MIT) records SHA-256 fingerprints of both files and their shared filtered scanlines. The JSON report includes dimensions, chunk types and sizes, but no source filename, text/Exif payload or image bytes. A fingerprint can still link copies of a known image. The receipt is a local comparison, not proof of origin or identity.
- RGBA files are checked for nonzero RGB under alpha zero, following the PNG specification’s unassociated alpha model. The optional second export zeroes only those RGB samples. The default export keeps every original sample, and its receipt never describes the alternate export.
- **Not an anonymizer or an evidence-preservation tool.** Visible content and other hidden data in pixel values survive. Removing color profile or gamma data can change how the same samples appear. Keep originals elsewhere; this prototype only downloads a new file.

## Run locally

Node.js 20+ with DecompressionStream and npm:

```sh
npm ci --ignore-scripts
npm test
npm run build
```

Open `ghost-margin-offline.html` in a browser with DecompressionStream. The page loads the synthetic specimen first. Pick your own PNG or save the sample's rebuilt copy. No network, storage, account or server is used by the page. [esbuild 0.28.0](https://github.com/evanw/esbuild/releases/tag/v0.28.0) (MIT) is build-only; the verified runtime notices are inline. Build refuses to overwrite an existing bundle.

## Evidence

Five Node tests cover actual metadata removal, independent SHA-256 and zlib checks, preservation of RGBA and split IDAT, and rejection of CRC errors, trailing bytes, animation, palette images, invalid filters and decompressed-size mismatches. Offline Chromium at 320/1280 CSS pixels tested both downloads, supplied a real synthetic RGBA PNG, rejected invalid bytes, and reset to the original example. The test verified output and input file hashes independently. Pillow additionally decoded the actual downloaded output: all 589 RGBA pixels matched the imported file, including alpha and RGB under zero alpha, and its original text entry was absent. The transparent-RGB pass unit-tests all five PNG filters. Its browser download was decoded independently with Pillow: of 589 RGBA pixels, exactly 196 changed only below alpha zero. No real-device Safari testing.

Optional browser test:

```sh
scratch=$(mktemp -d)
npm install --prefix "$scratch" --ignore-scripts --save-exact playwright-core@1.58.2
export PLAYWRIGHT_BROWSERS_PATH="$scratch/browsers"
"$scratch/node_modules/.bin/playwright-core" install chromium
python3 - "$scratch/fixture.png" <<'PY'
import sys
from PIL import Image, PngImagePlugin
im = Image.new("RGBA", (31, 19))
im.putdata([((i*13)&255,(i*29)&255,(i*31)&255,(0,130,255)[i%3]) for i in range(31*19)])
info = PngImagePlugin.PngInfo()
info.add_text("Comment", "Synthetic workshop test only")
im.save(sys.argv[1], pnginfo=info)
PY
PLAYWRIGHT_TOOL_DIR="$scratch" GHOST_EXPORT="$scratch/rebuilt.png" \
  node checks/chromium.cjs ghost-margin-offline.html "$scratch/fixture.png"
python3 checks/verify_alpha.py "$scratch/fixture.png" "$scratch/rebuilt.png" "$scratch/rebuilt.png.scrub.png"
```
