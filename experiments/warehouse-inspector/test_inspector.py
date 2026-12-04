import unittest
from inspector import compare, describe, review_evidence, spdx_index


DATA = {"licenseListVersion": "test-fixture", "licenses": [
    {"licenseId": "MIT", "isDeprecatedLicenseId": False, "isOsiApproved": True},
    {"licenseId": "GPL-2.0", "isDeprecatedLicenseId": True, "isOsiApproved": True},
    {"licenseId": "CC-BY-4.0", "isDeprecatedLicenseId": False, "isOsiApproved": False},
]}


class InspectorTest(unittest.TestCase):
    def test_not_all_listed_ids_are_osi_and_no_expression_guessing(self):
        spdx = spdx_index(DATA)
        labels = [None, "NOASSERTION", "MIT", "GPL-2.0", "CC-BY-4.0", "MIT OR GPL-2.0"]
        self.assertEqual([describe(x, spdx) for x in labels],
                         ["unreported", "unreported", "listed_osi_approved_id",
                          "deprecated_id", "listed_other_id", "not_a_listed_single_id"])

    def test_casefold_identity_and_membership(self):
        old = [{"repo": "Owner/Tool"}, {"repo": "Yard/Removed"}]
        new = [{"repo": "yard/Added"}, {"repo": "owner/tool"}]
        report = compare(old, new, DATA)
        self.assertEqual(report["counts"]["shared"], 1)
        self.assertEqual(report["removed"], ["Yard/Removed"])
        self.assertEqual(report["added"], ["yard/Added"])
        self.assertEqual(report["changed_signals"], [])

    def test_preserve_unknown_and_surface_drift(self):
        old = [{"repo": "A/X", "license": "MIT", "archived": True}, {"repo": "B/Y"}]
        new = [{"repo": "A/X", "license": "NOASSERTION"}, {"repo": "B/Y", "license": "unknown"}]
        changes = compare(old, new, DATA)["changed_signals"]
        self.assertEqual(len(changes), 2)
        self.assertEqual(changes[0]["after_class"], "unreported")
        self.assertIsNone(changes[1]["after"])

    def test_reject_duplicates_and_bad_rows(self):
        for rows in ([{"repo": "A/X"}, {"repo": "a/x"}], [{"repo": "https://example.com/a"}],
                     [{"repo": "A/X", "archived": 0}], [{"repo": "A/X", "license": {"claim": True}}]):
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                compare(rows, [], DATA)

    def test_order_does_not_change_report(self):
        rows = [{"repo": "C/Z"}, {"repo": "B/Y", "license": "MIT"}]
        self.assertEqual(compare([], rows, DATA), compare([], list(reversed(rows)), DATA))


class ReviewEvidenceTest(unittest.TestCase):
    def row(self, repo="Owner/Brick", label="MIT", path="docs/LICENSE #1"):
        return {"repo": repo, "commit": "a" * 40, "license_reported": label,
                "documents": [{"kind": "license", "path": path, "sha256": "b" * 64,
                               "url": "https://not-a-trusted-link.invalid"}]}

    def test_reconstruct_pinned_link_without_promotion(self):
        catalog = [{"repo": "owner/brick", "license": "NOASSERTION", "level": 0}]
        out = review_evidence(catalog, {"records": [self.row()], "errors": []})
        row = out["queue"][0]
        self.assertEqual(out["status"], "human_review_only")
        self.assertEqual(row["reason"], "candidate_label_unreported")
        self.assertEqual(row["license_documents"][0]["url"],
                         "https://github.com/Owner/Brick/blob/" + "a" * 40 + "/docs/LICENSE%20%231")
        self.assertEqual(catalog[0]["level"], 0)

    def test_rank_conflicts_before_matching_labels_and_report_unmatched(self):
        catalog = [{"repo": "a/agree", "license": "MIT"}, {"repo": "z/conflict", "license": "Apache-2.0"}]
        evidence = {"records": [self.row("a/Agree"), self.row("z/Conflict"), self.row("m/Missing")],
                    "errors": [{"repo": "other/error"}]}
        out = review_evidence(catalog, evidence)
        self.assertEqual([r["reason"] for r in out["queue"]],
                         ["differing_reported_labels", "same_reported_label"])
        self.assertEqual(out["not_in_candidate"], ["m/Missing"])
        self.assertEqual(out["collection_error_count"], 1)

    def test_reject_unpinned_paths_or_duplicates(self):
        candidates = [{"repo": "owner/brick"}]
        for records in ([self.row(path="../LICENSE")], [self.row(), self.row("owner/brick")],
                        [dict(self.row(), commit="main")]):
            with self.subTest(records=records), self.assertRaises(ValueError):
                review_evidence(candidates, {"records": records, "errors": []})


if __name__ == "__main__":
    unittest.main()
