import unittest

import colour
import numpy as np
from solve import LIGHTS, OBSERVER, SHAPE, solve


class ReflectanceChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.model = solve()

    def test_tuned_lamp_matches_white_but_reveals_the_moth(self):
        reference = self.model["lights"]["D65"]
        lamp = self.model["lights"]["WHITE"]
        np.testing.assert_allclose(lamp["white_xyz"],reference["white_xyz"],atol=1e-10,rtol=0)
        self.assertGreater(lamp["delta"],8)
        self.assertNotEqual(*lamp["hex"])
        data = self.model["white_lamp_graph"]
        powers = np.array(data["powers"])
        self.assertGreater(float(np.max(np.abs(powers[0]-powers[1]))),.2)
        cmfs = colour.MSDS_CMFS[OBSERVER].copy().align(SHAPE)
        diffuser = colour.SpectralDistribution(np.ones(len(data["nm"])),data["nm"])
        for curve in powers:
            illuminant = colour.SpectralDistribution(curve,data["nm"])
            white = colour.sd_to_XYZ(diffuser,cmfs=cmfs,illuminant=illuminant,method="Integration")/100
            np.testing.assert_allclose(white,reference["white_xyz"],atol=1e-10,rtol=0)

    def test_variables_bounded_and_genuinely_distinct(self):
        curves = np.array(self.model["reflectance_knots"])
        self.assertGreater(float(np.max(np.abs(curves[0]-curves[1]))), .4)
        self.assertGreaterEqual(float(curves.min()), .03-1e-10)
        self.assertLessEqual(float(curves.max()), .95+1e-10)
        self.assertLessEqual(float(np.max(np.abs(np.diff(curves)))), .30+1e-10)

    def test_reference_integration(self):
        cmfs = colour.MSDS_CMFS[OBSERVER].copy().align(SHAPE)
        wl = cmfs.wavelengths
        for name in LIGHTS:
            light = colour.SDS_ILLUMINANTS[name].copy().align(SHAPE)
            for i, curve in enumerate(self.model["reflectance_knots"]):
                values = np.interp(wl, self.model["knots"], curve)
                sd = colour.SpectralDistribution(values, wl)
                xyz = colour.sd_to_XYZ(sd, cmfs=cmfs, illuminant=light, method="Integration")/100
                np.testing.assert_allclose(xyz,self.model["lights"][name]["xyz"][i],atol=1e-10)

    def test_exact_daylight_match_and_warm_contrast(self):
        out = self.model["lights"]
        np.testing.assert_allclose(*out["D65"]["xyz"], atol=1e-10, rtol=0)
        self.assertEqual(out["D65"]["hex"][0],out["D65"]["hex"][1])
        self.assertLess(out["D65"]["delta"],1e-8)
        self.assertGreater(out["A"]["delta"],20)
        self.assertGreater(out["FL11"]["delta"],8)
        self.assertNotEqual(*out["A"]["hex"])
        self.assertNotEqual(*out["FL11"]["hex"])


if __name__ == "__main__":
    unittest.main()
