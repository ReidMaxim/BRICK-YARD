# Warehouse Inspector: snapshot review
Compare two BRICK-YARD inventories before approving a release. The inspector reports additions/removals, changes to the license *label* and archive flag, and license-label buckets for the new inventory. It ignores case-only GitHub owner/repo changes, treats missing and unknown license labels as equivalent, and does not rewrite any records.

The CLI uses Python 3.10+ and the standard library. Supply the SPDX dataset as a local file; no catalog repositories or third-party code are downloaded or executed by the tool. SPDX is not bundled. Run these commands from the BRICK-YARD root once you have the three Git objects locally:

```sh
git show d9d0926d371dd526c1b869c9e10411c8d291c74c:docs/warehouse.json > /tmp/yard-baseline.json
git show 74525e8ad02db27e7b0760e9427d0f4a70191b9d:docs/warehouse.json > /tmp/yard-candidate.json
git -C /path/to/spdx-license-list-data show 31ba1a50e5397e00a304dbadc76531740e89ee48:json/licenses.json > /tmp/yard-spdx.json
python experiments/warehouse-inspector/inspector.py /tmp/yard-baseline.json /tmp/yard-candidate.json \
  --spdx /tmp/yard-spdx.json --spdx-sha256 47d1cc681abe31166b342b6cc4aab13a6ba8ea5c48794697fe3bf8b1dbaf509a
python -m unittest discover -s experiments/warehouse-inspector -v
```

Upstream input: [SPDX License List v3.29.0 release](https://github.com/spdx/license-list-data/releases/tag/v3.29.0), using its generated single-ID JSON index. The report identifies the input bytes by SHA-256. It exits 2 on invalid input or a checksum mismatch; findings do not fail the run.

## Baseline result
On the Pages source snapshot (222 records) vs the Mission 009 candidate (1,105 records), all 222 existing repositories remained and 883 were added. No shared record's reported license or archive flag changed under the comparison rules. Across the candidate, 290 labels were missing/unknown, 126 used deprecated SPDX IDs, one did not match a listed single ID, 25 matched other listed IDs, and 663 matched listed, non-deprecated IDs marked OSI-approved by SPDX. **None of these buckets confirms any repository's license or verifies redistribution rights.** Deprecated IDs are not proof of a license change; do not rewrite them to a newer ID without reading the evidence.

This pass compares stored snapshots, not upstream state. It does not follow links, parse SPDX expressions, treat unlisted labels as invalid licenses, detect vulnerabilities, infer abandonment, or promote any catalog entry. A follow-up could produce review links from commit-pinned license evidence without treating repository files as instructions.

## Optional license-document review queue

Add `--evidence inventory/inspection-evidence.json` to the command above. This joins saved evidence to the candidate by case-insensitive GitHub identity. Conflicting reported labels come first, then missing catalog labels for which the saved evidence contains a reported label. The output includes the recorded commit and SHA-256 of each license document, and reconstructs GitHub links rather than trusting imported URLs. A reported label from the evidence file is still metadata, not a reading of the document. Separate review is required before changing any catalog license or reusing code.

On the candidate's saved evidence, all 10 records matched and included a license document pointer; eight had a reported evidence label but no populated catalog label. The pinned FastNoise2 and Jolt Physics license files were spot-checked independently and matched their recorded hashes. The other eight files were not re-downloaded, and none of the entries was promoted.
