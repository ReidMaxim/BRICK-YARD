"""Generate three dispatches, a live relay, a crease pattern, and a standalone offline demo."""
import argparse
import json
from pathlib import Path
from puzzle import CORNERS, geometry, generate, crease_pattern, live_puzzle

cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument("output", type=Path)
out=cli.parse_args().output
levels=[generate(seed) for seed in (44,54,2004)] + [live_puzzle()]
model={"corners":CORNERS,"geometry":[geometry(c) for c in range(4)],
       "levels":levels,"crease":crease_pattern()}
template=Path(__file__).with_name("index.html").read_text()
out.mkdir()
workshop=Path(__file__).with_name("workshop.js").read_text()
out.joinpath("fold-frequency.html").write_text(template.replace("/* WORKSHOP */",workshop)
                                           .replace("/* DATA */",f"const model={json.dumps(model,allow_nan=False)};"))
out.joinpath("fold-frequency.fold").write_text(json.dumps(model["crease"],indent=2)+"\n")
out.joinpath("proof.json").write_text(json.dumps(model,indent=2)+"\n")
