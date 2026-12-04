"""Check the two real browser exports with a separate PNG implementation."""
import argparse
from PIL import Image

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("original")
parser.add_argument("rebuilt")
parser.add_argument("alpha_cleared")
args = parser.parse_args()

with (Image.open(args.original) as orig, Image.open(args.rebuilt) as rebuilt,
      Image.open(args.alpha_cleared) as cleared):
    assert orig.mode == rebuilt.mode == cleared.mode == "RGBA"
    assert orig.size == rebuilt.size == cleared.size
    orig_pixels = list(orig.getdata())
    rebuilt_pixels = list(rebuilt.getdata())
    cleared_pixels = list(cleared.getdata())
    assert orig_pixels == rebuilt_pixels
    assert "Comment" in orig.info
    assert "Comment" not in rebuilt.info and "Comment" not in cleared.info

changed = 0
for a, b in zip(orig_pixels, cleared_pixels, strict=True):
    assert b == ((0, 0, 0, 0) if a[3] == 0 else a)
    changed += a != b
assert changed == 196
print(f"{len(orig_pixels)} original and default pixels identical; {changed} RGB samplesets cleared only under alpha zero.")
