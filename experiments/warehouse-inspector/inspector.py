"""Offline, read-only review queue for two BRICK-YARD warehouse snapshots."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from urllib.parse import quote


REPO = re.compile(r"[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9_.-]+", re.ASCII)
UNREPORTED = {None, "", "UNKNOWN", "NOASSERTION", "NONE"}


def read(path):
    raw = path.read_bytes()
    return json.loads(raw.decode("utf-8")), sha256(raw).hexdigest()


def index(rows):
    if not isinstance(rows, list):
        raise ValueError("warehouse snapshot must be a JSON array")
    result = {}
    for i, row in enumerate(rows):
        if not isinstance(row, dict):
            raise ValueError(f"row {i}: expected an object")
        repo = row.get("repo")
        license_id = row.get("license")
        if not isinstance(repo, str) or not REPO.fullmatch(repo) or repo.split("/")[1] in (".", ".."):
            raise ValueError(f"row {i}: invalid owner/repo")
        if license_id is not None and not isinstance(license_id, str):
            raise ValueError(f"row {i}: license must be a string or null")
        if "archived" in row and row["archived"] is not None and type(row["archived"]) is not bool:
            raise ValueError(f"row {i}: archived must be boolean or null")
        key = repo.lower()
        if key in result:
            raise ValueError(f"row {i}: duplicate repository {repo}")
        result[key] = row
    return result


def spdx_index(data):
    if not isinstance(data, dict) or not isinstance(data.get("licenseListVersion"), str):
        raise ValueError("expected SPDX licenses.json with a licenseListVersion")
    entries = data.get("licenses")
    if not isinstance(entries, list) or not entries:
        raise ValueError("SPDX license list is empty or missing")
    result = {}
    for entry in entries:
        if not isinstance(entry, dict) or not isinstance(entry.get("licenseId"), str):
            raise ValueError("invalid SPDX list entry")
        key = entry["licenseId"]
        if not key or key in result or type(entry.get("isDeprecatedLicenseId")) is not bool:
            raise ValueError(f"invalid or duplicate SPDX license ID: {key!r}")
        result[key] = entry
    return result


def describe(label, spdx):
    if label is None or label.strip().upper() in UNREPORTED:
        return "unreported"
    label = label.strip()
    if label not in spdx:
        return "not_a_listed_single_id"
    if spdx[label]["isDeprecatedLicenseId"]:
        return "deprecated_id"
    if spdx[label].get("isOsiApproved") is True:
        return "listed_osi_approved_id"
    return "listed_other_id"


def compare(baseline, candidate, data):
    old, new = index(baseline), index(candidate)
    spdx = spdx_index(data)
    changes = []
    for key in sorted(old.keys() & new.keys()):
        b, c = old[key], new[key]
        one, two = b.get("license"), c.get("license")
        before, after = describe(one, spdx), describe(two, spdx)
        if one != two and not (before == after == "unreported"):
            changes.append({"repo": c["repo"], "field": "reported_license", "before": one,
                            "after": two, "before_class": before, "after_class": after})
        a, z = b.get("archived"), c.get("archived")
        if a is not z and (a is True or z is True):
            changes.append({"repo": c["repo"], "field": "reported_archived", "before": a, "after": z})
    return {
        "schema": "brick-yard/warehouse-inspector@1",
        "spdx_version": data["licenseListVersion"],
        "counts": {"baseline": len(old), "candidate": len(new), "shared": len(old.keys() & new.keys()),
                   "added": len(new.keys() - old.keys()), "removed": len(old.keys() - new.keys()),
                   "changed_signals": len(changes)},
        "candidate_license_labels": dict(sorted(Counter(describe(x.get("license"), spdx) for x in new.values()).items())),
        "changed_signals": changes,
        "added": [new[k]["repo"] for k in sorted(new.keys() - old.keys())],
        "removed": [old[k]["repo"] for k in sorted(old.keys() - new.keys())],
    }


HEX40 = re.compile(r"[0-9a-f]{40}", re.ASCII)
HEX64 = re.compile(r"[0-9a-f]{64}", re.ASCII)
REVIEW_PRIORITY = {
    "differing_reported_labels": 0,
    "candidate_label_unreported": 1,
    "neither_label_reported": 2,
    "evidence_label_unreported": 3,
    "same_reported_label": 4,
}


def review_evidence(candidate, evidence):
    """Join saved artifact pointers; do not fetch documents or certify licenses."""
    if (not isinstance(evidence, dict) or not isinstance(evidence.get("records"), list)
            or not isinstance(evidence.get("errors"), list)):
        raise ValueError("expected inspection evidence with records and errors arrays")
    inventory = index(candidate)
    bridged = []
    unmatched = []
    seen = set()
    for n, row in enumerate(evidence["records"]):
        if not isinstance(row, dict):
            raise ValueError(f"evidence row {n}: expected an object")
        repo, commit, docs = row.get("repo"), row.get("commit"), row.get("documents")
        reported = row.get("license_reported")
        if (not isinstance(repo, str) or not REPO.fullmatch(repo)
                or repo.split("/")[1] in (".", "..")
                or not isinstance(commit, str) or not HEX40.fullmatch(commit)
                or not isinstance(docs, list)
                or (reported is not None and not isinstance(reported, str))):
            raise ValueError(f"evidence row {n}: invalid repository, commit, label or documents")
        key = repo.lower()
        if key in seen:
            raise ValueError(f"evidence row {n}: duplicate repository")
        seen.add(key)
        licenses = []
        for doc in docs:
            if not isinstance(doc, dict):
                raise ValueError(f"evidence row {n}: invalid document")
            if doc.get("kind") != "license":
                continue
            path, digest = doc.get("path"), doc.get("sha256")
            if (not isinstance(path, str) or any(
                    part in ("", ".", "..") for part in path.split("/"))
                    or any(ord(ch) < 32 or ord(ch) == 127 or ch == chr(92) for ch in path)
                    or not isinstance(digest, str) or not HEX64.fullmatch(digest)):
                raise ValueError(f"evidence row {n}: invalid license document path or hash")
            licenses.append({"path": path, "recorded_sha256": digest,
                             "url": f"https://github.com/{repo}/blob/{commit}/{quote(path, safe='/')}"})
        if key not in inventory:
            unmatched.append(repo)
            continue
        current = inventory[key].get("license")
        old_label = current.strip() if current else ""
        new_label = reported.strip() if reported else ""
        old_unknown, new_unknown = old_label.upper() in UNREPORTED, new_label.upper() in UNREPORTED
        if old_unknown and new_unknown:
            reason = "neither_label_reported"
        elif old_unknown:
            reason = "candidate_label_unreported"
        elif new_unknown:
            reason = "evidence_label_unreported"
        elif old_label != new_label:
            reason = "differing_reported_labels"
        else:
            reason = "same_reported_label"
        bridged.append({"repo": inventory[key]["repo"], "reason": reason, "catalog_label": current,
                        "evidence_label": reported, "recorded_commit": commit,
                        "license_documents": sorted(licenses, key=lambda doc: (doc["path"], doc["recorded_sha256"]))})
    bridged.sort(key=lambda row: (REVIEW_PRIORITY[row["reason"]], not row["license_documents"],
                                  row["repo"].lower()))
    return {"status": "human_review_only", "matched": len(bridged),
            "with_recorded_license_document": sum(bool(x["license_documents"]) for x in bridged),
            "counts_by_reason": dict(sorted(Counter(x["reason"] for x in bridged).items())),
            "collection_error_count": len(evidence["errors"]),
            "not_in_candidate": sorted(unmatched, key=str.lower), "queue": bridged}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("baseline", type=Path)
    p.add_argument("candidate", type=Path)
    p.add_argument("--spdx", type=Path, required=True, help="local SPDX json/licenses.json")
    p.add_argument("--spdx-sha256", required=True, help="expected SHA-256 of the SPDX data file")
    p.add_argument("--evidence", type=Path, help="optional saved inventory/inspection-evidence.json")
    a = p.parse_args()
    try:
        baseline, old_hash = read(a.baseline)
        candidate, new_hash = read(a.candidate)
        data, data_hash = read(a.spdx)
        if data_hash != a.spdx_sha256.lower():
            raise ValueError("SPDX input does not match expected SHA-256")
        report = compare(baseline, candidate, data)
        report["input_sha256"] = {"baseline": old_hash, "candidate": new_hash, "spdx": data_hash}
        if a.evidence:
            evidence, evidence_hash = read(a.evidence)
            report["evidence_review"] = review_evidence(candidate, evidence)
            report["input_sha256"]["evidence"] = evidence_hash
        print(json.dumps(report, indent=2, ensure_ascii=True, sort_keys=True))
    except (OSError, ValueError, RecursionError) as exc:
        print(f"warehouse-inspector: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
