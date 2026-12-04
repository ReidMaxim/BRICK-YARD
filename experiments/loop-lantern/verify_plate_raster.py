"""Confirm actual printed-image vectors reconstruct the decoded sample GIF."""
from pathlib import Path
import sys
from PIL import Image, ImageSequence

folder = Path(sys.argv[1])
plate, mask = [Image.open(folder/f"plate-{i}.png").convert("RGB") for i in (1, 2)]
im = Image.open(folder/"loop-lantern-motion.gif")
frames = [frame.convert("RGB") for frame in ImageSequence.Iterator(im)]
assert len(frames) == 6
assert plate.size == mask.size == (2040, 2640)
counts = [0] * 6
for phase, frame in enumerate(frames):
    for y in range(32):
        py = round((792 - 200 - 32 * 10.8 + (y + .5) * 10.8) * 240 / 72)
        for x in range(40):
            for k in range(6):
                px = 300 + 36 * x + k * 6 + 3
                gate = mask.getpixel((px - phase * 6, py))
                assert all(v > 240 for v in gate) == (k == phase), (phase, x, y, k, gate)
                if k == phase:
                    actual = plate.getpixel((px, py))
                    expected = frame.getpixel((x*5+2, y*5+2))
                    assert max(abs(a-b) for a, b in zip(actual, expected)) < 5, (phase, x, y, actual, expected)
                    counts[phase] += 1
print(f"All six rasterized phases match the decoded GIF ({sum(counts):,} composite samples).")
