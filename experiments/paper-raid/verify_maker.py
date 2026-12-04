"""Independently verify browser-generated cards and the whole sheet with ZXing."""
from itertools import combinations
from pathlib import Path
import sys

from PIL import Image
import zxingcpp

from raid import encode, recover

root = Path(sys.argv[1])
expected = (root/'own-art-expected.pbm').read_bytes().split(b'\n', 2)[2]
labels_expected = {f.label() for f in encode(64, 64, expected)}
for width in (320, 1280):
    folder = root/f'maker-{width}'
    labels = []
    for index in range(1, 6):
        with Image.open(folder/f'paper-raid-card-{index}.png') as image:
            result = zxingcpp.read_barcode(image, formats=zxingcpp.BarcodeFormat.QRCode)
        assert result is not None, index
        labels.append(result.text)
    assert set(labels) == labels_expected
    with Image.open(folder/'sheet.png') as image:
        assert image.size == (1600, 2530)
        # Raster downsample to 800 pixels across. This is not a physical scan.
        resized = image.resize((800, 1265), Image.Resampling.LANCZOS)
        hits = zxingcpp.read_barcodes(resized, formats=zxingcpp.BarcodeFormat.QRCode)
    assert {hit.text for hit in hits} == labels_expected
    for triple in combinations(labels, 3):
        assert recover(triple) == (64, 64, expected)
    print(f'PASS {width}px: ZXing decoded 5 individual and 5 sheet QR codes; ReedSolo matched all 10 triples')
