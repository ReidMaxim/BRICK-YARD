"""Verify extruding model paths in a CuraEngine smoke run, not printer settings."""
import argparse
from collections import Counter
import json
import math
from pathlib import Path
import re


WORD = re.compile(r"([XYZE])(-?\d+(?:\.\d+)?)")


def verify(path):
    layers = Counter()
    active = None
    x = y = z = e = 0.0
    extrusion_absolute = True
    xy_absolute = True
    end_marker = False
    declared_count = None
    limits = [[math.inf, math.inf, math.inf], [-math.inf, -math.inf, -math.inf]]
    with path.open(encoding="ascii") as stream:
        for line in stream:
            if line.startswith(";LAYER:"):
                active = int(line.split(":", 1)[1])
                continue
            if line.startswith(";LAYER_COUNT:"):
                declared_count = int(line.split(":", 1)[1])
            if line.strip() == ";End of Gcode":
                end_marker = True
            code = line.split(";", 1)[0].strip()
            if not code:
                continue
            cmd = code.split()[0]
            if cmd == "M82":
                extrusion_absolute = True
            elif cmd == "M83":
                extrusion_absolute = False
            elif cmd == "G90":
                xy_absolute = True
            elif cmd == "G91":
                xy_absolute = False
            elif cmd == "G92":
                words = dict(WORD.findall(code))
                if "E" in words:
                    e = float(words["E"])
                if any(axis in words for axis in "XYZ"):
                    raise ValueError("XYZ coordinate reset is not supported by this smoke verifier")
            if cmd not in ("G0", "G1"):
                continue
            if not xy_absolute:
                raise ValueError("relative XYZ motion is not supported by this smoke verifier")
            words = {key: float(value) for key, value in WORD.findall(code)}
            before = (x, y)
            x, y, z = (words.get("X", x), words.get("Y", y), words.get("Z", z))
            if "E" not in words:
                continue
            advance = words["E"] - e if extrusion_absolute else words["E"]
            e += advance
            if active is None or active < 0 or advance <= 1e-7 or before == (x, y):
                continue
            layers[active] += 1
            for axis, value in enumerate((x, y, z)):
                limits[0][axis] = min(limits[0][axis], value)
                limits[1][axis] = max(limits[1][axis], value)
    if not end_marker or not layers or declared_count is None or sorted(layers) != list(range(declared_count)):
        raise ValueError("incomplete slice or missing extrusion on a declared model layer")
    return {"model_layers": declared_count, "extruding_xy_moves": sum(layers.values()),
            "extruding_xyz_bounds_mm": limits}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("gcode", type=Path)
    args = parser.parse_args()
    try:
        print(json.dumps(verify(args.gcode), indent=2))
    except (ValueError, OSError) as error:
        parser.exit(2, f"slice verification: {error}\n")


if __name__ == "__main__":
    main()
