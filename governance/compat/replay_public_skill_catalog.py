"""Replay the public catalog snapshot offline. No instructions are executed."""
from __future__ import annotations

import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from check_cvf_web_skill_control_plane_projection import WEB_ROOT, check_projection
from check_skill_truth_packets import check as check_history
from generate_assf_skill_index import REPO_ROOT
from generate_skill_control_plane_inventory import (
    INVENTORY_PATH, recommend_skills_for_spec, validate_inventory_matches_sources,
)
from guard_binding_catalog import require_public_projection
from run_assf_runtime_package_loader import build_runtime_package_packet

CATALOG = REPO_ROOT / "docs/reference/agent_system_skills"
SNAPSHOT = CATALOG / "public-catalog-evidence.json"


def read(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def digest(text: str) -> str:
    return "sha256:" + hashlib.sha256(text.encode("utf-8")).hexdigest()


def check_receipt(skill_id: str, path: Path, item) -> str:
    """Verify the returned content and the complete loader receipt independently."""
    body = path.read_text(encoding="utf-8")
    receipt = dict(item.skill_usage_receipt or {})
    receipt_id = receipt.pop("receiptId", None)
    material = json.dumps(receipt, sort_keys=True, separators=(",", ":"))
    if not (
        item.runtime_eligible and item.package_body_disposition == "LOADED"
        and item.instruction_body == body and skill_id in body
        and receipt.get("skillId") == skill_id
        and receipt.get("packageRootPath") == path.relative_to(REPO_ROOT).as_posix()
        and receipt.get("bodyHash") == digest(body)
        and receipt_id == digest(material)
    ):
        raise ValueError(f"{skill_id}: body or receipt mismatch")
    return receipt_id


def collect() -> dict:
    require_public_projection(REPO_ROOT)
    errors = validate_inventory_matches_sources() + check_projection()
    if errors:
        raise ValueError("; ".join(errors[:3]))

    inventory = read(INVENTORY_PATH)
    active = [r["skillId"] for r in inventory["records"] if r["registry"]["status"] == "ACTIVE"]
    queries = read(HERE / "public_skill_queries.json")
    roster = read(WEB_ROOT / "src/lib/server/jev-web-assf-roster.json")["packages"]
    if not (len(set(active)) == len(active) == 25
            and sorted(active) == sorted(queries.values()) == sorted(row["id"] for row in roster)):
        raise ValueError("The public packages, search cases and Jev roster must agree")

    by_id = {row["id"]: row for row in roster}
    # Keep historical verification separate. Compare exact diagnostics, including
    # multiplicity, so a new error cannot replace an expected missing reference.
    actual = Counter((v.path, v.message) for v in check_history())
    gaps = Counter()
    sources = {}
    rows = {}
    for query, skill_id in sorted(queries.items()):
        hits = recommend_skills_for_spec(query, inventory, top=1, runtime_only=True)
        if [h["skillId"] for h in hits] != [skill_id]:
            raise ValueError(f"{skill_id}: unexpected first recommendation")
        package = CATALOG / "packages" / skill_id
        raw = (package / "skill.source.json").read_text(encoding="utf-8")
        source = json.loads(raw)
        entry = read(CATALOG / "registry/entries" / f"{skill_id}.json")
        history = CATALOG / "truth/packets" / f"{skill_id}.json"
        packet = read(history)
        if not (source["skillId"] == entry["skillId"] == packet["skillId"] == skill_id
                and source["lifecycleState"] == entry["status"] == "ACTIVE"
                and (REPO_ROOT / entry["adapterContract"]).is_file()):
            raise ValueError(f"{skill_id}: inconsistent package identity or missing contract")
        if by_id[skill_id] != {
            "id": skill_id, "title": entry["name"].strip(), "purpose": entry["purpose"].strip(),
            "triggers": entry["triggerPatterns"],
            "source": {
                "license": source["license"], "upstreamCommit": source.get("upstreamCommit"),
                "sourceSha256": hashlib.sha256(raw.encode("utf-8")).hexdigest(),
            },
        }:
            raise ValueError(f"{skill_id}: Jev metadata mismatch")
        missing = []
        for evidence in packet["evidence"]:
            ref = evidence["sourcePath"]
            if (REPO_ROOT / ref).is_file():
                continue
            key = evidence["evidenceId"]
            if not ref.startswith("docs/reviews/") or sources.setdefault(key, ref) != ref:
                raise ValueError(f"{skill_id}: unexpected or ambiguous reference {key}")
            gaps[history.relative_to(REPO_ROOT).as_posix(), f"{key}: sourcePath does not exist: {ref}"] += 1
            missing.append(key)

        item, = build_runtime_package_packet(skill_id=skill_id, include_instruction_bodies=True).items
        rows[skill_id] = {
            "search": query,
            "publicMetadataHash": digest(json.dumps(
                [entry, source, packet], sort_keys=True, separators=(",", ":")
            )),
            "loaderReceipt": check_receipt(skill_id, package / "SKILL.md", item),
            "unverifiedHistoricalReferences": sorted(missing),
        }
    if actual != gaps:
        raise ValueError("Additional packet errors. Run check_skill_truth_packets.py --enforce")
    return {
        "scope": "Public package reads, search and Web metadata only. Historical evidence remains unavailable.",
        "unverifiedSources": sources,
        "packages": rows,
    }


def main() -> int:
    try:
        observed = collect()
        expected = read(SNAPSHOT)
        if observed["unverifiedSources"] != expected["unverifiedSources"]:
            raise ValueError("Unverified source mapping changed")
        if observed != expected:
            raise ValueError("Public catalog evidence changed. Inspect package and reference differences.")
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"Public catalog replay failed: {exc}", file=sys.stderr)
        return 1
    rows = observed["packages"]
    print(f"Public catalog replay matched {len(rows)} package reads and search cases.")
    print("Historical verification remains BLOCKED:",
          sum(len(row["unverifiedHistoricalReferences"]) for row in rows.values()),
          "references to", len(observed["unverifiedSources"]), "unavailable sources.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
