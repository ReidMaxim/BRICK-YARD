"""Emit a standalone light-switch demo and the solved sample data."""
import argparse
import json
from pathlib import Path
from solve import solve

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path, help="new output directory")
out = parser.parse_args().output
results = solve()
out.mkdir()
data = json.dumps(results, allow_nan=False)
out.joinpath("spectra.json").write_text(json.dumps(results, indent=2, allow_nan=False)+"\n")
template = Path(__file__).with_name("index.html").read_text()
out.joinpath("borrowed-light.html").write_text(template.replace("/* SOLVED */", f"const data={data};"))
