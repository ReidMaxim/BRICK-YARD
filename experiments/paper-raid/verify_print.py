"""Rasterize the generated PDF and read all the actual printed barcode images."""
from argparse import ArgumentParser
from itertools import combinations
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from PIL import Image
import zxingcpp

from raid import parse,recover

cli=ArgumentParser(description=__doc__)
cli.add_argument("folder",type=Path)
out=cli.parse_args().folder
original=out.joinpath('specimen.pbm').read_bytes()
with TemporaryDirectory() as dirname:
    prefix=Path(dirname)/"proof"
    subprocess.run(["pdftoppm","-r","150","-png",str(out/"Paper-RAID-Print.pdf"),str(prefix)],check=True)
    pages=sorted(Path(dirname).glob("proof-*.png"))
    assert len(pages)==3
    labels=[]
    for page,count in zip(pages,(2,2,1),strict=True):
        with Image.open(page) as image:
            hits=zxingcpp.read_barcodes(image.convert('L'),formats=zxingcpp.BarcodeFormat.QRCode)
        assert len(hits)==count,(page,len(hits))
        labels.extend(hit.text for hit in hits)
    assert {parse(s).index for s in labels}==set(range(5))
    for hand in combinations(labels,3):
        w,h,raw=recover(hand)
        assert f"P4\n{w} {h}\n".encode("ascii")+raw==original
    print("All five actual PDF QR codes decoded; all ten sets of three reproduced the original bitmap.")
