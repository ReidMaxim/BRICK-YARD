"""Solve a bounded model of two metameric reflectance spectra."""
from __future__ import annotations

import colour
import numpy as np
from scipy.optimize import linprog

SHAPE = colour.SpectralShape(380, 780, 1)
LIGHTS = ("D65", "A", "FL11")
OBSERVER = "CIE 1931 2 Degree Standard Observer"
KNOTS = np.arange(380, 781, 20)


def lamp_data(name):
    cmfs = colour.MSDS_CMFS[OBSERVER].copy().align(SHAPE)
    light = colour.SDS_ILLUMINANTS[name].copy().align(SHAPE)
    # Normalise so a perfect diffuser has Y = 1 under each lamp.
    weighted = cmfs.values.T * light.values
    weights = weighted / weighted[1].sum()
    return cmfs, light, weights


def solve():
    lamps = {name: lamp_data(name) for name in LIGHTS}
    wavelengths = lamps["D65"][0].wavelengths
    basis = np.column_stack([np.interp(wavelengths, KNOTS, e) for e in np.eye(len(KNOTS))])
    day = lamps["D65"][2] @ basis
    warm = lamps["A"][2] @ basis
    warm_white = warm.sum(axis=1)
    objective = warm[2] / warm_white[2] - warm[0] / warm_white[0]
    slope = np.diff(np.eye(len(KNOTS)), axis=0)
    limits = np.full(slope.shape[0] * 2, .30)
    solutions = []
    for sign in (1, -1):
        result = linprog(sign*objective, A_eq=day, b_eq=day.sum(axis=1)*.32,
                         A_ub=np.vstack([slope, -slope]), b_ub=limits,
                         bounds=(.03,.95), method="highs")
        if not result.success:
            raise RuntimeError(f"Spectral fit failed: {result.message}")
        solutions.append(result.x)
    curves = basis @ np.array(solutions).T
    colors = {}
    for name, (_, _, weights) in lamps.items():
        xyz = (weights @ curves).T
        native_white = colour.XYZ_to_xy(weights.sum(axis=1))
        lab = colour.XYZ_to_Lab(xyz, illuminant=native_white)
        rgb = colour.XYZ_to_sRGB(xyz, illuminant=native_white, chromatic_adaptation_transform="Bradford")
        if rgb.min() < 0 or rgb.max() > 1:
            raise ValueError(f"{name} is outside the preview RGB gamut")
        hexes = ["#" + "".join(f"{x:02x}" for x in values) for values in np.rint(rgb*255).astype(int)]
        colors[name] = {"hex":hexes, "delta":float(colour.delta_E(lab[0],lab[1],method="CIE 2000")),
                        "xyz":xyz.tolist()}
    return {"observer":OBSERVER,"knots":KNOTS.tolist(),"reflectance_knots":np.array(solutions).tolist(),
            "lights":colors}
