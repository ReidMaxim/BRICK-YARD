"""Local queries over bench-tested recipe records, not the repository inventory."""

from datetime import date
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

SCHEMA = "brickyard.tested-recipes.v1"
PATH = Path(__file__).resolve().parents[1] / "docs/recipes.json"
LIMITS = "Only the recorded setup was tested. Recheck licensing and integration for your use."
EVIDENCE_TYPES = {"unit", "browser-engine", "independent-tool"}


def require(ok, message):
    if not ok:
        raise ValueError("Invalid recipe data: " + message)


def strings(values):
    return isinstance(values, list) and bool(values) and all(isinstance(v, str) and v.strip() for v in values)


def pinned_repo_url(value, kind, commit):
    expected = f"https://github.com/ReidMaxim/BRICK-YARD/{kind}/{commit}/"
    return isinstance(value, str) and value.startswith(expected) and len(value) > len(expected)


def upstream_url(value):
    if not isinstance(value, str):
        return False
    try:
        url = urlsplit(value)
        return url.scheme == "https" and bool(url.hostname and url.path) and not url.username and not url.password
    except ValueError:
        return False


def validate(document):
    require(isinstance(document, dict) and document.get("schema") == SCHEMA, "schema version")
    items = document.get("recipes")
    require(isinstance(items, list) and bool(items), "empty recipe list")
    seen = set()
    for row in items:
        require(isinstance(row, dict), "row must be an object")
        rid = row.get("id")
        require(isinstance(rid, str) and bool(re.fullmatch(r"[a-z][a-z0-9-]*", rid)) and rid not in seen, "bad or duplicate ID")
        seen.add(rid)
        require(row.get("status") == "bench-tested-draft", f"{rid}: claim exceeds evidence")
        require(all(isinstance(row.get(k), str) and row[k].strip() for k in ("title", "summary")), f"{rid}: title or summary")
        for key in ("inputs", "outputs", "capabilities", "runtimes", "limitations"):
            require(strings(row.get(key)), f"{rid}: missing {key}")
        mapping = row.get("output_runtimes")
        require(isinstance(mapping, dict) and set(mapping) == set(row["outputs"]), f"{rid}: output runtime map")
        for runs in mapping.values():
            require(strings(runs) and set(runs) <= set(row["runtimes"]), f"{rid}: invalid output runtime")
        d = row.get("verified_on")
        require(isinstance(d, str) and bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}", d)), f"{rid}: verification date missing")
        date.fromisoformat(d)
        pin = row.get("commit")
        require(isinstance(pin, str) and bool(re.fullmatch(r"[0-9a-f]{40}", pin)), f"{rid}: commit must be pinned")
        require(pinned_repo_url(row.get("reproduce"), "blob", pin), f"{rid}: reproduction must reference that commit")
        components = row.get("components")
        require(isinstance(components, list) and len(components) >= 2, f"{rid}: components")
        for c in components:
            require(isinstance(c, dict) and all(isinstance(c.get(k), str) and c[k].strip() for k in ("name", "version", "role", "license")), f"{rid}: incomplete component")
            require(c["license"] not in ("NOASSERTION", "NONE", "Unknown"), f"{rid}: unverified license")
            require(upstream_url(c.get("source")), f"{rid}: missing upstream source")
        evidence = row.get("evidence")
        require(isinstance(evidence, list) and bool(evidence), f"{rid}: no evidence")
        for e in evidence:
            require(isinstance(e, dict) and isinstance(e.get("type"), str) and e["type"] in EVIDENCE_TYPES, f"{rid}: unknown evidence type")
            require(isinstance(e.get("result"), str) and e["result"].strip(), f"{rid}: outcome missing")
            require(pinned_repo_url(e.get("source"), "blob", pin), f"{rid}: evidence must reference that commit")
    return items


def query(text="", output=None, runtime=None, licenses=(), catalog=PATH):
    rows = validate(json.loads(catalog.read_text(encoding="utf-8")))
    terms = re.findall(r"[a-z0-9]+", text.casefold())
    matches = []
    for row in rows:
        if output and output.casefold() not in row["outputs"]:
            continue
        if runtime:
            compatible = row["output_runtimes"][output.casefold()] if output else row["runtimes"]
            if runtime.casefold() not in compatible:
                continue
        if licenses and not {c["license"] for c in row["components"]} <= set(licenses):
            continue
        index = " ".join([row["id"], row["title"], row["summary"], *row["capabilities"], *row["inputs"], *row["outputs"]]).casefold()
        if all(term in index for term in terms):
            matches.append(row)
    return {"schema": SCHEMA, "evidence_scope": LIMITS, "matches": sorted(matches, key=lambda row: row["id"])}
