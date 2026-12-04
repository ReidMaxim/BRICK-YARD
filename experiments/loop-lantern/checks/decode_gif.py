"""Convert the workshop CLI's 5× GIF frames to one JSON array of RGB samples."""
import json
import sys
from PIL import Image, ImageSequence

with Image.open(sys.argv[1]) as gif:
    frames = []
    for index, raw in enumerate(ImageSequence.Iterator(gif)):
        frame = raw.convert("RGB")
        if frame.size != (200, 160) or index >= 6:
            raise ValueError("Expected six 200 × 160 decoded frames")
        frames.append([frame.getpixel((5*x+2, 5*y+2)) for y in range(32) for x in range(40)])
    if len(frames) != 6:
        raise ValueError("Expected six decoded phases")
print(json.dumps(frames))
