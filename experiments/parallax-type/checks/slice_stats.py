"""Compare two CuraEngine smoke slices (never uploads or prints G-code)."""
from collections import Counter
import json
from pathlib import Path
import re
import sys

MOVE_VALS = re.compile(r"([XYZE])(-?\d+(?:\.\d+)?)")


def summarize(path):
    pos = {"X":0.,"Y":0.,"Z":0.,"E":0.}
    relative_e = False
    kind, layer = "", -1
    moves, filament_path = Counter(), Counter()
    model_layers, support_layers = set(), set()
    mins = [float("inf")]*3
    maxs = [float("-inf")]*3
    layer_count = None
    finished = False
    with path.open() as handle:
        for row in handle:
            text = row.strip()
            if text.startswith(";TYPE:"):
                kind = text.split(":",1)[1]
                continue
            if text.startswith(";LAYER:"):
                layer = int(text.split(":",1)[1])
                continue
            if text.startswith(";LAYER_COUNT:"):
                layer_count = int(text.split(":",1)[1])
            if text == ";End of Gcode":
                finished = True
            code = text.split(";",1)[0].split(maxsplit=1)
            if not code:
                continue
            op = code[0]
            if op in ("G20","G91"):
                raise ValueError("Expected millimeter units and absolute XY coordinates.")
            if op in ("M82","M83"):
                relative_e = op == "M83"
                continue
            if op not in ("G0","G1","G92"):
                continue
            vals={k:float(v) for k,v in MOVE_VALS.findall(code[1] if len(code)>1 else "")}
            if op == "G92":
                pos.update(vals)
                continue
            previous = pos.copy()
            if relative_e and "E" in vals:
                vals["E"] += previous["E"]
            pos.update(vals)
            if layer < 0 or not ("X" in vals or "Y" in vals) or pos["E"] <= previous["E"]:
                continue
            moves[kind]+=1
            filament_path[kind]+=pos["E"]-previous["E"]
            (support_layers if kind.startswith("SUPPORT") else model_layers).add(layer)
            for i,k in enumerate("XYZ"):
                mins[i]=min(mins[i],pos[k])
                maxs[i]=max(maxs[i],pos[k])
    if not finished or layer_count is None:
        raise ValueError("Expected a completed CuraEngine slice.")
    return {
        "declared_layers":layer_count,
        "model_layers":len(model_layers),
        "support_layers":len(support_layers),
        "support_extrusion_moves":sum(n for k,n in moves.items() if k.startswith("SUPPORT")),
        "all_extrusion_moves":sum(moves.values()),
        "support_extrusion_e_mm":round(sum(n for k,n in filament_path.items() if k.startswith("SUPPORT")),2),
        "extrusion_point_bounds_mm":[mins,maxs]
    }


if __name__ == "__main__":
    with_support=summarize(Path(sys.argv[1]))
    no_support=summarize(Path(sys.argv[2]))
    for out in (with_support,no_support):
        assert out["model_layers"] == out["declared_layers"] == 160
        assert out["all_extrusion_moves"] > 1000
        lower,upper=out["extrusion_point_bounds_mm"]
        assert all(0 <= a <= b <= 220 for a,b in zip(lower,upper))
    assert with_support["support_extrusion_moves"] > 0 and with_support["support_layers"] > 0
    assert no_support["support_extrusion_moves"] == no_support["support_layers"] == 0
    print(json.dumps(dict(with_support=with_support,no_support=no_support),indent=2))
