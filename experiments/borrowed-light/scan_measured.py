"""Screen public measured swatches, without shipping the source CSV or its metadata."""
import argparse
import csv
import hashlib
import io
import json
import re
from collections import defaultdict
from pathlib import Path

import colour
import numpy as np

from solve import OBSERVER

SHA256 = "defc63d109ab7149a751dacc670f54a0217e33ac981b844533e85461a0d014a4"
WAVELENGTHS = np.arange(400, 701, 10)
SHAPE = colour.SpectralShape(400, 700, 1)
LAMPS = ("D65", "A", "FL11")
MATCH_LIMIT = 1.0
REVEAL_MINIMUM = 5.0


def load(path):
    if path.stat().st_size > 2_000_000:
        raise ValueError("Expected the pinned CSV, less than 2 MB")
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError("Data differs from the pinned CC BY source file")
    grouped = defaultdict(dict)
    for row in csv.DictReader(io.StringIO(data.decode("utf-8-sig"))):
        code, replicate = row["Number"].rsplit("_", 1)
        if not re.fullmatch(r"[0-9A-Z./]{1,22}", code):
            raise ValueError(f"Unexpected chip designation: {code}")
        if replicate in grouped[code]:
            raise ValueError("Duplicate repeat for a chip")
        grouped[code][replicate] = [float(row[f"R_{nm}"]) for nm in WAVELENGTHS]
    keys = sorted(grouped)
    if any(set(grouped[key]) != set("12345") for key in keys):
        raise ValueError("Each chip must have five repeat measurements")
    values = np.array([[grouped[key][rep] for rep in "12345"] for key in keys])
    if not np.isfinite(values).all() or values.min() < 0 or values.max() > 1:
        raise ValueError("Expected bounded fractional reflectance")
    return keys, values


def labs(values):
    cmfs = colour.MSDS_CMFS[OBSERVER].copy().align(SHAPE)
    wl = cmfs.wavelengths
    basis = np.column_stack([np.interp(wl,WAVELENGTHS,e) for e in np.eye(len(WAVELENGTHS))])
    out = {}
    for lamp in LAMPS:
        weights = cmfs.values.T * colour.SDS_ILLUMINANTS[lamp].copy().align(SHAPE).values
        weights /= weights[1].sum()
        native_white = colour.XYZ_to_xy(weights.sum(axis=1))
        xyz = values @ (weights @ basis).T
        out[lamp] = colour.XYZ_to_Lab(xyz,illuminant=native_white)
    return out


def scan(path):
    keys, values = load(path)
    avg = labs(values.mean(axis=1))
    samples = labs(values)
    i,j = np.triu_indices(len(keys), 1)
    differences = {lamp:colour.delta_E(v[i],v[j],method="CIE 2000") for lamp,v in avg.items()}
    near = np.flatnonzero(differences["D65"] <= MATCH_LIMIT)
    result = {}
    for lamp in LAMPS[1:]:
        choice = near[np.argmax(differences[lamp][near])] if len(near) else None
        hits = near[differences[lamp][near] >= REVEAL_MINIMUM]
        robust = 0
        for q in hits:
            a,b = i[q],j[q]
            day_repeats = colour.delta_E(samples["D65"][a,:,None,:],samples["D65"][b,None,:,:],method="CIE 2000")
            reveal_repeats = colour.delta_E(samples[lamp][a,:,None,:],samples[lamp][b,None,:,:],method="CIE 2000")
            robust += int(day_repeats.max() <= MATCH_LIMIT and reveal_repeats.min() >= REVEAL_MINIMUM)
        best = None
        if choice is not None:
            a,b = i[choice],j[choice]
            ranges = {k:colour.delta_E(v[a,:,None,:], v[b,None,:,:], method="CIE 2000") for k,v in samples.items()}
            best = {"chips":[keys[a],keys[b]],"mean_delta_e":{k:float(v[choice]) for k,v in differences.items()},
                    "repeat_delta_e_range":{k:[float(v.min()),float(v.max())] for k,v in ranges.items()}}
        result[lamp] = {"mean_threshold_count":len(hits),"repeat_threshold_count":robust,"best_near_pair":best}
    return {"source_sha256":SHA256,"samples":len(keys),"repeats_per_sample":5,"screened_pairs":len(i),
            "wavelength_band_nm":[400,700],"daylight_threshold":MATCH_LIMIT,"reveal_threshold":REVEAL_MINIMUM,
            "near_pairs_under_D65":len(near),"results":result}


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("csv",type=Path)
    print(json.dumps(scan(cli.parse_args().csv),indent=2,allow_nan=False))
