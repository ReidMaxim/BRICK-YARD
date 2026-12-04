"""Compare actual rasterized vectors with the reference demo (288 dpi)."""
import sys
from pathlib import Path
from PIL import Image

root = Path(sys.argv[1])
preview = Image.open(root / "moonprint-digital-preview.png").convert("L")
pages = [Image.open(root / f"raster-{n}.png").convert("L") for n in (1, 2)]
assert all(im.size == (2448, 3168) for im in pages), "expected US Letter at 288 dpi"
w, h = 128, 96
left = 98 * 4
top = (792 - (246 + 312)) * 4
for px in (84 * 4, 528 * 4):
    for py in ((792 - 232) * 4, (792 - 572) * 4):
        assert all(im.getpixel((px, py)) < 100 for im in pages), "alignment cross missing"
for y in range(h):
    for x in range(w):
        px, py = left + x * 13 + 6, top + y * 13 + 6
        a, b = [im.getpixel((px, py)) < 128 for im in pages]
        assert a == (preview.getpixel((x, y)) < 128), "plate A does not match"
        assert b == (preview.getpixel((w + 8 + x, y)) < 128), "plate B does not match"
        assert (a or b) == (preview.getpixel((2 * w + 16 + x, y)) < 128), "overlap differs"
print(f"Matched {w*h:,} sample cells per plate and all registration crosses.")
