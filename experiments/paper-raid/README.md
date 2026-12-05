# Paper RAID

An original tiny harbor picture survives the loss of any two of its five paper archive cards. Each card’s graphic is derived from the actual bytes it carries, and its QR code stores only that numbered fragment and a shared digest, not a website link or the whole picture. Recovery is offline.

[ReedSolo 1.7.0](https://github.com/tomerfiliba-org/reedsolomon/blob/9d27c91770608e470c2667fb1a5c5159d3c6b214/LICENSE) (MIT-0 or Unlicense) encodes each three-byte stripe into five symbols. [Segno 1.6.6](https://github.com/heuer/segno/blob/9b67a3f2914be966c35dd8f00bef19d01b9ec68e/LICENSE) (BSD-3-Clause) puts each fragment into a QR symbol; [Pillow 12.1.1](https://github.com/python-pillow/Pillow/blob/5158d98c807e719c5938aa3886913ef0ea6814e9/LICENSE) composes the PNG and print sheet; [ZXing-C++ 3.0.0](https://github.com/zxing-cpp/zxing-cpp/blob/ea3f5dd28e7386b4d60bcf0aeeba99673608f639/LICENSE) (Apache-2.0) reads back the actual card image. Neither encoder is substituted by a lookup table.

Recovery treats missing positions as erasures. It validates the reconstructed image SHA-256, then re-encodes the image and checks each supplied fragment. This catches inconsistent or mixed-up cards rather than claiming recovery past the budget. A hash checks consistency, not provenance. The cards are not encryption or secret sharing.

## Reproduce

Python 3.12 with the wheels below:

```sh
python -m venv .venv
. .venv/bin/activate
pip install --only-binary=:all: -r requirements.txt
python -m unittest -v
scratch=$(mktemp -d)
python cards.py demo "$scratch/cards"
python cards.py recover "$scratch/recovered.pbm" \
  "$scratch/cards/card-1.png" "$scratch/cards/card-4.png" "$scratch/cards/card-5.png"
cmp "$scratch/cards/specimen.pbm" "$scratch/recovered.pbm"
# Optional independent PDF rasterization requires Poppler:
python verify_print.py "$scratch/cards"
```

The output is a 40 × 28 one-bit original PBM, five PNG cards, and a three-page US-Letter print kit with a one-inch scale marker. Print the PDF at 100% for a physical experiment. The CLI reads one PNG per card. The optional browser bench below also reads local JPEG photos of individual cards and has a separate upright sheet reader. No pages or images are public.

Three unit checks passed, including barcode reads of all actual generated PNG files and exact recovery from all ten three-card sets. Poppler rasterized the actual PDF at 150 DPI; ZXing read all five QR codes directly from the three rasterized pages, and all ten three-card sets recovered the same original bytes. Physical printing, damaged cards and real-phone camera reads are not verified.


## Make and recover a deck in the browser

After generating the demo cards, use the lockfile to build a single offline HTML file:

```sh
npm ci --ignore-scripts
node build-browser.mjs "$scratch/cards" "$scratch/paper-raid-recovery.html"
```

Open the HTML in a recent browser that supports local Web Crypto and image decoding. **Load 5 sample cards** reads the actual embedded PNGs using [jsQR 1.4.0](https://www.npmjs.com/package/jsqr/v/1.4.0) (Apache-2.0), not pre-extracted labels. Uncheck any two cards and verify the same bitmap; uncheck a third and recovery stops. Re-add those cards or load one local PNG/JPEG per card. Images stay in the browser, with a per-file limit of 8 MB and 16 megapixels. This is local file selection, not a live camera scanner.

The browser independently reconstructs the two missing symbols using the two RS(5,3) syndromes over GF(256) (primitive polynomial 0x11d, roots 1 and 2). It checks both parity equations and SHA-256, and exports exact PBM and PNG. [esbuild 0.28.0](https://github.com/evanw/esbuild/releases/tag/v0.28.0) (MIT) is build-only. The HTML includes bundled software licenses.

**Make your own deck** accepts a PNG/JPEG within the same local size limits. The artwork is centered without stretching, flattened against white, and converted to 64 × 64 monochrome pixels. Move the threshold before encoding to decide which pixels survive; it is the preview that is recoverable, not the full-size source. The preview becomes five real numbered fragments using the same PR1 format as the Python tools. [qrcode-generator 2.0.4](https://github.com/kazuhikoarase/qrcode-generator/blob/83b7e8fe3fddd3b0368dbafd6ce56995bd25e3c8/LICENSE) (MIT; `js2.0.4` at that commit, npm ESM bytes matched) creates each QR code offline. Download the five individual PNGs or one sheet PNG, a one-page US Letter PDF, or use **Test my five cards** to scan the generated PNGs immediately and remove cards. Changing the threshold invalidates generated downloads until you remake the deck. This does not hide or encrypt the artwork.

To repeat the offline browser checks (from the same directory, with Playwright Chromium installed in a separate tools directory):

```sh
python browser_fixture.py "$scratch/cards"
PRA_POPPLER=1 PLAYWRIGHT_TOOL_DIR=/path/to/tools node check_browser.cjs "$scratch/paper-raid-recovery.html" "$scratch/cards"
python verify_maker.py "$scratch/cards"
# Requires Poppler:
python verify_browser_print.py "$scratch/cards"
```

At 320 and 1280 CSS pixels, Chromium scanned all five embedded PNG cards and exported the same exact bytes for every three-card set. It also reconstructed a different, never-embedded image from three rotated/recompressed locally supplied JPEG cards. It rejected a mismatched set, duplicate counting, a correctly scannable but corrupt fragment, and any attempt to export with two cards. An independent decoder matched all 1,120 exported PNG pixels against the original PBM. No HTTP(S) requests, physical scan, real iPhone or photographic camera result were verified.

Maker acceptance: at 320 and 1280 CSS pixels, each Chromium run encoded unrelated fixture art, exported five actual cards and one sheet, recovered the expected PBM from all ten three-card sets, and reimported saved PNGs from disk. Independent ZXing read each individual PNG and all five symbols in each half-scale sheet; the labels matched the Python ReedSolo encoder exactly, and Python recovered all ten combinations per viewport. No physical print or real iPhone test.

Print workflow: the browser uses [pdf-lib 1.17.1](https://github.com/Hopding/pdf-lib/blob/4beebbef7a261ed0be089bb1d63a5b6e28cc488a/LICENSE.md) (MIT, pinned with transitive dependencies and all third-party notices) to write the original QR modules as vector geometry. Select **Download print PDF (US Letter)**, use **Actual size / 100%**, and check the one-inch ruler before cutting out the five cards. Poppler rasterized PDFs downloaded from both Chromium widths at 96 and 150 dpi. An independent check measured the scale mark, scanned all five symbols directly from each full-page raster, and recovered exact artwork from every possible three-card combination. This validates the digital print layout, not a physical printer, real-device camera or iPhone.

## Read a whole print sheet

Use **Open an upright sheet image** for the browser's exported sheet PNG or a PNG/JPEG raster of its one-page US Letter PDF. The reader decodes all five positions of the shipped layouts locally using the existing jsQR version. It scans actual pixels, never a hidden card list. It accepts readable positions and treats missing or unreadable ones as erasures. One photo cannot mix cards from different pictures; it must pass the same parity and digest checks as individual imports.

This mode is for upright Paper RAID layouts with full page edges, not a general multi-code reader or a perspective correction tool. The PDF itself is not an input. If the reader cannot find a card, crop that QR with its entire blank border and use **Open individual card photos**. Physical prints, camera distortion, and Safari on iPhone are not validated. Set `PRA_POPPLER=1` to include full-page PDF raster import at both resolutions in the Chromium check; omit it when Poppler is unavailable.

At 320 and 1280 CSS px, the whole-sheet import decoded the actual exported PNG, a 64%-size JPEG recompression, and Poppler rasters of the exported PDF at 96 and 150 dpi. The recovered PBM matched the expected art byte-for-byte. Masking two card positions preserved exact recovery, masking three prevented export, and a foreign fragment did not partially populate the deck. A landscape rotation prompted the crop fallback. No requests left the browser.
