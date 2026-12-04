"""Independently check actual rasterized color pixels against the model."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageColor

out = Path(sys.argv[1])
model = json.loads(out.joinpath("spectra.json").read_text())
for width in (320, 1280):
    for lamp, info in model["lights"].items():
        with Image.open(out / f"{width}-{lamp}.png") as image:
            image = image.convert("RGB")
            w,h = image.size
            assert image.getpixel((round(w*.06),round(h*.05))) == ImageColor.getrgb(info["hex"][0])
            assert image.getpixel((round(w*.50),round(h*.52))) == ImageColor.getrgb(info["hex"][1])
        print(f"{width}px {lamp}: reproduced both model colors in actual painted pixels")
