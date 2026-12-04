"""Independently decode and compare the two fictional specimen PNGs."""
import sys
from pathlib import Path

from PIL import Image

root = Path(sys.argv[1])
with Image.open(root / "twin0.png") as left, Image.open(root / "twin1.png") as right:
    assert left.mode == right.mode == "RGBA"
    assert left.size == right.size == (256, 136)
    assert left.info["Comment"] != right.info["Comment"]
    pixels = zip(left.tobytes(), right.tobytes())
    hidden = visible = 0
    for r, g, b, a in zip(pixels, pixels, pixels, pixels):
        if any(x != y for x, y in (r, g, b, a)):
            if a == (0, 0):
                hidden += 1
            else:
                visible += 1
    assert (hidden, visible) == (616, 0)
print("Pillow verified 616 hidden-only sample changes, no other changes, and different comments.")
