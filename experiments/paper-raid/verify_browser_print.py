"""Rasterize the browser's actual PDF and validate all five codes and the ruler."""
from itertools import combinations
from pathlib import Path
import re
import subprocess
import sys

from PIL import Image
import zxingcpp

from raid import encode, recover

root = Path(sys.argv[1])
expected = (root/'own-art-expected.pbm').read_bytes().split(b'\n', 2)[2]
labels_expected = {f.label() for f in encode(64, 64, expected)}
for width in (320, 1280):
    folder = root/f'maker-{width}'
    pdf = folder/'sheet.pdf'
    info = subprocess.check_output(['pdfinfo', str(pdf)], text=True)
    assert re.search(r'^Pages:\s+1$', info, re.M), info
    assert re.search(r'^Page size:\s+612 x 792 pts', info, re.M), info
    for dpi in (96,150):
        raster = folder/f'pdf-{dpi}'
        subprocess.run(['pdftoppm','-png','-singlefile','-r',str(dpi),str(pdf),str(raster)],check=True)
        with Image.open(raster.with_suffix('.png')) as image:
            assert image.size == (round(8.5*dpi),11*dpi)
            labels = [hit.text for hit in zxingcpp.read_barcodes(image, formats=zxingcpp.BarcodeFormat.QRCode)]
            # One point is 1/72 inch. The ruler lives at y=115 points, well below instructions.
            row = round((792-115)*dpi/72)
            first,last = [round(pos*dpi/72) for pos in (340,432)]
            gray = image.convert('L')
            black = [x for x in range(first,last) if gray.getpixel((x,row)) < 32]
            assert black and abs(len(black)-dpi) <= 2, (dpi,len(black))
        assert len(labels)==5 and set(labels)==labels_expected, (width,dpi,len(labels))
        for triple in combinations(labels,3):
            assert recover(triple) == (64,64,expected)
        print(f'PASS {width}px PDF at {dpi} dpi: 1 page, scale ruler, 5 codes, 10 exact triples')
