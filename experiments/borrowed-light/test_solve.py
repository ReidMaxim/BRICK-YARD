import unittest

import colour
import numpy as np
from solve import LIGHTS, OBSERVER, SHAPE, solve


class ReflectanceChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.model = solve()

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
