import copy
import json
import subprocess
import sys
import unittest

from tools import recipes
from tools.warehouse import load, search


class TestedRecipeTests(unittest.TestCase):
    def matches(self, *a, **opts):
        return [r["id"] for r in recipes.query(*a, **opts)["matches"]]

    def test_real_briefs_and_constraints(self):
        self.assertEqual(self.matches("audio relief", output="STL", licenses=["MIT"]), ["fossil-press"])
        self.assertEqual(self.matches("local digital forensics", output="json-proof", runtime="browser"), ["ghost-margin"])
        self.assertEqual(self.matches("digital sculpture", output="svg"), ["parallax-type"])
        self.assertEqual(self.matches("digital sculpture", output="stl", runtime="browser"), [])
        self.assertEqual(self.matches("digital sculpture", output="stl", runtime="python"), ["parallax-type"])
        self.assertEqual(self.matches("digital sculpture", licenses=["MIT"]), [])
        self.assertEqual(self.matches("digital sculpture", licenses=["MIT", "OFL-1.1"]), ["parallax-type"])
        self.assertEqual(self.matches("digital sculpture", output="stl", licenses=["MIT", "OFL-1.1"]), [])
        self.assertEqual(self.matches("digital sculpture", output="stl", licenses=["MIT", "OFL-1.1", "BSD-3-Clause"]), ["parallax-type"])
        self.assertEqual(self.matches("digital sculpture", verified_in=["curaengine-generic"], licenses=["MIT", "OFL-1.1"]), [])
        self.assertEqual(self.matches("digital forensics", runtime="node"), [])
        self.assertEqual(self.matches("audio relief", output="svg", runtime="browser"), [])
        self.assertEqual(self.matches("audio relief", output="svg", runtime="node"), ["fossil-press"])

    def test_verified_labels_require_a_common_output_and_runtime_path(self):
        self.assertEqual(self.matches("audio", output="wav", runtime="browser", verified_in=["Chromium", "python-wave"]),
                         ["fossil-press", "lost-tape"])
        self.assertEqual(self.matches("audio", output="wav", verified_in=["chromium", "linux-webkit"]), ["fossil-press"])
        self.assertEqual(self.matches(output="wav", verified_in=["ios-safari"]), [])
        self.assertEqual(self.matches("digital sculpture", verified_in=["chromium", "curaengine-generic"]), [])
        self.assertEqual(self.matches("audio relief", output="stl", runtime="browser",
                                      verified_in=["linux-webkit", "curaengine-generic"]), [])
        self.assertEqual(self.matches("audio relief", output="stl", runtime="node", verified_in=["chromium"]), [])
        match = recipes.query("digital sculpture", verified_in=["curaengine-generic"])["matches"][0]
        self.assertEqual(match["matched_paths"], [{"output": "stl", "runtime": "python"}])

    def test_partial_bad_evidence_scope_is_rejected(self):
        seed = json.loads(recipes.PATH.read_text())
        for key, value in (("environment", "Linux WebKit"), ("outputs", ["unlisted"]), ("runtime", "physical-print")):
            with self.subTest(key=key):
                broken = copy.deepcopy(seed)
                broken["recipes"][0]["evidence"][0][key] = value
                with self.assertRaisesRegex(ValueError, "evidence"):
                    recipes.validate(broken)
        broken = copy.deepcopy(seed)
        del broken["recipes"][0]["evidence"][0]["runtime"]
        with self.assertRaisesRegex(ValueError, "evidence"):
            recipes.validate(broken)

    def test_invalid_data_is_not_reported_as_bench_tested(self):
        seed = json.loads(recipes.PATH.read_text())
        cases = (
            ("status", "production-ready"),
            ("commit", "main"),
            ("limitations", []),
            ("reproduce", "https://example.com"),
            ("evidence", [{"type": "unit", "result": "Pass", "source": "https://example.com"}]),
        )
        for key, value in cases:
            with self.subTest(key=key):
                malformed = copy.deepcopy(seed)
                malformed["recipes"][0][key] = value
                with self.assertRaises(ValueError):
                    recipes.validate(malformed)
        malformed = copy.deepcopy(seed)
        malformed["recipes"].append(malformed["recipes"][0])
        with self.assertRaisesRegex(ValueError, "duplicate"):
            recipes.validate(malformed)

    def test_cli_json_and_discovery_remain_distinct(self):
        result = subprocess.check_output([sys.executable, "-m", "tools.warehouse", "recipes", "audio",
                                          "--output", "stl"], text=True)
        decoded = json.loads(result)
        self.assertEqual(decoded["schema"], recipes.SCHEMA)
        self.assertEqual(decoded["matches"][0]["status"], "bench-tested-draft")
        self.assertTrue(decoded["matches"][0]["limitations"])
        rows = load()
        self.assertEqual(len(rows), 1105)
        self.assertTrue(all(r["compatibility"] == "unverified" for r in search(rows, "audio")))
