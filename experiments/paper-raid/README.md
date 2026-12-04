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

The output is a 40 × 28 one-bit original PBM, five PNG cards, and a three-page US-Letter print kit with a one-inch scale marker. Print the PDF at 100% for a physical experiment. The reader currently accepts one PNG per card; it has no phone-scan, photo upload or camera workflow. Scans should be cropped to one code per PNG. No pages or exposures are public.

Three unit checks passed, including barcode reads of all actual generated PNG files and exact recovery from all ten three-card sets. Poppler rasterized the actual PDF at 150 DPI; ZXing read all five QR codes directly from the three rasterized pages, and all ten three-card sets recovered the same original bytes. Physical printing, damaged cards and real-phone camera reads are not verified.
