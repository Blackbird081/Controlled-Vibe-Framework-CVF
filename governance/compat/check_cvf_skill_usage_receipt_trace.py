#!/usr/bin/env python3
"""Check CVF ASSF skill usage receipt trace blocks in changed artifacts.

The checker is intentionally narrow. It does not detect every provider-side or
agent-side skill invocation. It requires a trace block when a changed governed
artifact claims CVF-owned ASSF/runtime package use and consumes that result as
CVF work evidence.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from dataclasses import dataclass
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_BASE_CANDIDATES = ("origin/main", "origin/master", "main", "master")

APPLICABLE_PREFIXES = (
    "docs/baselines/",
    "docs/work_orders/",
    "docs/reviews/",
    "docs/reference/",
    "docs/roadmaps/",
    "AGENT_HANDOFF",
)

ARCHIVE_MARKER = "/archive/"
TRACE_HEADING = "## CVF Skill Usage Receipt Trace"
NEXT_HEADING_RE = re.compile(r"^##\s+", re.MULTILINE)

USAGE_PATTERNS = (
    re.compile(
        r"\b(?:used|invoked|called|ran|executed|loaded|opened)\b.{0,90}"
        r"\b(?:CVF\s+skill|CVF-owned\s+skill|ASSF\s+skill|"
        r"ASSF\s+runtime\s+package|runtime\s+package\s+body|"
        r"CVF\s+runtime\s+package|package\s+SKILL\.md)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:cvfSkillUsed|assfSkillUsed|cvfRuntimePackageUsed)\s*[:=]\s*"
        r"(?:true|yes|USED_WITH_RECEIPT)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:CVF skill used|ASSF skill used|Runtime package used)\s*:\s*\S+",
        re.IGNORECASE,
    ),
)

GUARDRAIL_MARKERS = (
    "must",
    "should",
    "when ",
    "if ",
    "do not",
    "does not",
    "must not",
    "no cvf skill",
    "not used",
    "not use",
    "without",
    "forbid",
    "guard",
    "checker",
    "trigger",
    "example",
    "template",
)

REQUIRED_ROWS = (
    "Usage disposition",
    "CVF skill id",
    "Package root",
    "Invocation context",
    "Receipt evidence",
    "Output consumed by CVF",
    "Truth packet or source path",
    "Authority boundary",
)

USED_TOKEN = "USED_WITH_RECEIPT"
NOT_USED_TOKEN = "NOT_USED_WITH_REASON"
LOOKUP_SCHEMAS = {"cvf.assf-skill-lookup.v1", "cvf.assf-skill-lookup.v2"}
# v1 records no reasons. Receipts written later must use v2.
UNEXPLAINED_RECEIPTS_UNTIL = date(2026, 12, 29)
SELECTION_PROFILES = "docs/reference/agent_system_skills/control_plane/source/skill-selection-profiles.json"
LOOKUP_PRODUCER = "governance/compat/run_skill_control_plane_inventory.py"


@dataclass(frozen=True)
class Violation:
    path: str
    message: str


def _run_git(args: list[str]) -> tuple[int, str, str]:
    try:
        completed = subprocess.run(
            ["git", *args],
            cwd=REPO_ROOT,
            check=False,
            text=True,
            encoding="utf-8",
            errors="replace",
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
    except FileNotFoundError:
        return 127, "", "git not found"
    return completed.returncode, completed.stdout or "", completed.stderr or ""


def _default_base() -> str:
    for candidate in DEFAULT_BASE_CANDIDATES:
        code, _, _ = _run_git(["rev-parse", "--verify", candidate])
        if code == 0:
            return candidate
    return "HEAD"


def changed_files(base: str, head: str) -> list[str]:
    code, stdout, stderr = _run_git(
        ["diff", "--name-only", "--diff-filter=ACMR", base, head]
    )
    if code != 0:
        raise RuntimeError(stderr.strip() or f"git diff failed for {base}..{head}")
    return [line.strip().replace("\\", "/") for line in stdout.splitlines() if line.strip()]


def is_applicable_path(path: str) -> bool:
    normalized = path.replace("\\", "/")
    if ARCHIVE_MARKER in normalized:
        return False
    if not normalized.endswith(".md"):
        return False
    return normalized.startswith(APPLICABLE_PREFIXES)


def _is_guardrail_line(line: str) -> bool:
    lowered = line.lower()
    return any(marker in lowered for marker in GUARDRAIL_MARKERS)


def has_cvf_skill_usage_claim(text: str) -> bool:
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line or _is_guardrail_line(line):
            continue
        if any(pattern.search(line) for pattern in USAGE_PATTERNS):
            return True
    return False


def _section(text: str, heading: str) -> str:
    markers = list(re.finditer(rf"^{re.escape(heading)}\s*$", text, flags=re.MULTILINE))
    if not markers:
        return ""
    marker = markers[-1]
    next_heading = NEXT_HEADING_RE.search(text, marker.end())
    end = next_heading.start() if next_heading else len(text)
    return text[marker.end() : end].strip()


def _table_rows(section: str) -> dict[str, str]:
    rows: dict[str, str] = {}
    for line in section.splitlines():
        stripped = line.strip()
        if not stripped.startswith("|") or stripped.startswith("|---"):
            continue
        cells = [cell.strip() for cell in stripped.strip("|").split("|")]
        if len(cells) < 2:
            continue
        if cells[0].lower() == "field":
            continue
        rows[cells[0]] = cells[1]
    return rows


def validate_trace_section(path: str, text: str, *, usage_claimed: bool) -> list[Violation]:
    violations: list[Violation] = []
    section = _section(text, TRACE_HEADING)
    if usage_claimed and not section:
        return [
            Violation(
                path,
                f"CVF ASSF skill usage claim requires `{TRACE_HEADING}` block",
            )
        ]
    if not section:
        return []

    rows = _table_rows(section)
    for row in [row for row in REQUIRED_ROWS if row not in rows]:
        violations.append(Violation(path, f"`{TRACE_HEADING}` missing row: {row}"))

    disposition = rows.get("Usage disposition", "")
    if usage_claimed and disposition != USED_TOKEN:
        violations.append(
            Violation(
                path,
                f"`Usage disposition` must be `{USED_TOKEN}` when CVF skill use is claimed",
            )
        )
    if disposition and disposition not in {USED_TOKEN, NOT_USED_TOKEN}:
        violations.append(
            Violation(
                path,
                f"`Usage disposition` must be `{USED_TOKEN}` or `{NOT_USED_TOKEN}`",
            )
        )

    if disposition == USED_TOKEN:
        for row in REQUIRED_ROWS[1:]:
            value = rows.get(row, "")
            if not value or value.upper().startswith("N/A"):
                violations.append(Violation(path, f"`{row}` must be concrete for `{USED_TOKEN}`"))
        receipt = rows.get("Receipt evidence", "")
        if "sha256:" not in receipt and "skillUsageReceipt" not in receipt:
            violations.append(
                Violation(
                    path,
                    "`Receipt evidence` must cite a sha256 receiptId or skillUsageReceipt output",
                )
            )
        boundary = rows.get("Authority boundary", "")
        if "does not grant authority" not in boundary:
            violations.append(
                Violation(
                    path,
                    "`Authority boundary` must state `does not grant authority`",
                )
            )
    return violations


def check_text(path: str, text: str) -> list[Violation]:
    usage_claimed = has_cvf_skill_usage_claim(text)
    return validate_trace_section(path, text, usage_claimed=usage_claimed)


def _catalogue_phrases(head: str) -> set[str]:
    """Phrases of today's catalogue, plus the one the receipt was written against when that commit is present.

    A genuine receipt is refused when its commit is absent and one of its phrases has since left the catalogue.
    """
    texts = [(REPO_ROOT / SELECTION_PROFILES).read_text(encoding="utf-8")]
    code, recorded, _ = _run_git(["show", f"{head}:{SELECTION_PROFILES}"])
    if not code:
        texts.append(recorded)
    phrases: set[str] = set()
    for text in texts:
        for profile in json.loads(text).get("profiles", []):
            for key in ("selectionKeywords", "specSignals", "outputGoals"):
                phrases.update(profile.get(key) or [])
            phrases.update(str(domain).replace("-", " ") for domain in
                           (profile.get("primaryDomain"), *(profile.get("secondaryDomains") or [])) if domain)
    return phrases


def _lookup_is_explained(receipt: dict[str, Any]) -> bool:
    """Every match needs a catalogue phrase or an explicit ID, and every miss a stated reason and scope."""
    reasons, lookup, outcome = receipt["reasons"], receipt["lookup"], receipt["outcome"]
    if not isinstance(lookup, dict) or not isinstance(reasons, list) or set(lookup) != {
        "mode", "scope", "packagesConsidered", "noMatchReason", "top", "runtimeOnly"
    }:
        return False
    by_text = lookup["mode"] == "SPEC_TEXT"
    count, why = lookup["packagesConsidered"], lookup["noMatchReason"]
    if not by_text and lookup["mode"] != "ORCHESTRATOR_REQUEST":
        return False
    if outcome == "LOOKUP_ERROR":
        return not reasons and lookup["scope"] == "SKILL_INDEX_PACKAGES" and all(
            lookup[key] is None for key in ("packagesConsidered", "noMatchReason", "top", "runtimeOnly"))
    if lookup["scope"] != ("SKILL_INDEX_PACKAGES" if by_text else "PACKAGES_FITTING_REQUEST_SCOPE"):
        return False
    if by_text != (type(lookup["top"]) is int and lookup["top"] > 0 and type(lookup["runtimeOnly"]) is bool) or (
        not by_text and (lookup["top"] is not None or lookup["runtimeOnly"] is not None)
    ):
        return False
    if type(count) is not int or count < len(reasons):
        return False
    if outcome == "NO_MATCH":
        return not reasons and why == ("NO_CATALOGUE_PHRASE_IN_REQUEST" if count else "NO_PACKAGE_IN_SCOPE")
    kinds = ("keywords", "signals", "goals", "domains")
    if why is not None or [row.get("skillId") if isinstance(row, dict) else None for row in reasons] != [
        row["skillId"] for row in receipt["matches"]
    ]:
        return False
    used: set[str] = set()
    for row in reasons:
        if set(row) != {"skillId", "requestedById", *kinds} or type(row["requestedById"]) is not bool or not all(
            isinstance(row[kind], list) and all(isinstance(p, str) and p.strip() for p in row[kind]) for kind in kinds
        ):
            return False
        found = {phrase for kind in kinds for phrase in row[kind]}
        if row["requestedById"]:
            if by_text or found or not re.fullmatch(r"USR-\d{3}", str(row["skillId"])):
                return False
        elif not found:
            return False
        used |= found
    return used <= _catalogue_phrases(receipt["head"])


def _valid_lookup_receipt(receipt: Any, work_id: str, blocked: bool) -> bool:
    if not isinstance(receipt, dict):
        return False
    fields = {"schema", "generatedBy", "workId", "recordedAt", "head", "indexState",
              "outcome", "matches", "inputSha256", "receiptSha256"}
    explained = receipt.get("schema") == "cvf.assf-skill-lookup.v2"
    if explained:
        fields |= {"reasons", "lookup"}
    if set(receipt) != fields or receipt["schema"] not in LOOKUP_SCHEMAS or (
        receipt["generatedBy"] != LOOKUP_PRODUCER or receipt["workId"] != work_id
    ):
        return False
    material = {key: value for key, value in receipt.items() if key != "receiptSha256"}
    checksum = hashlib.sha256(json.dumps(material, sort_keys=True).encode()).hexdigest()
    if checksum != receipt["receiptSha256"] or not re.fullmatch(r"[a-f0-9]{40}", str(receipt["head"])):
        return False
    recorded = datetime.fromisoformat(receipt["recordedAt"])
    if recorded.utcoffset() is None or (
        not explained and recorded.astimezone(timezone.utc).date() > UNEXPLAINED_RECEIPTS_UNTIL
    ):
        return False
    matches = receipt["matches"]
    if not isinstance(matches, list) or any(
        not isinstance(row, dict) or set(row) != {"skillId", "status"}
        or not re.fullmatch(r"[A-Za-z0-9_.-]{1,128}", str(row["skillId"]))
        or row["status"] not in {"ACTIVE", "CANDIDATE", "PROPOSED", "APPROVED", "UNCLASSIFIED"}
        for row in matches
    ):
        return False
    if explained and not _lookup_is_explained(receipt):
        return False
    outcome = receipt["outcome"]
    if outcome == "LOOKUP_ERROR":
        return blocked and not matches and receipt["indexState"] in {"READ", "UNAVAILABLE_OR_INVALID"}
    return (receipt["indexState"] == "READ" and outcome == ("MATCHES" if matches else "NO_MATCH")
            and bool(re.fullmatch(r"[a-f0-9]{64}", str(receipt["inputSha256"]))))


def check_paths(paths: list[str]) -> list[Violation]:
    violations: list[Violation] = []
    for path in paths:
        if not is_applicable_path(path):
            continue
        full = REPO_ROOT / path
        if not full.exists() or full.is_dir():
            continue
        text = full.read_text(encoding="utf-8", errors="replace")
        violations.extend(check_text(path, text))
    return violations


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Check CVF skill usage receipt trace blocks"
    )
    parser.add_argument("--base", default=None)
    parser.add_argument("--head", default="HEAD")
    parser.add_argument("--enforce", action="store_true")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    base = args.base or _default_base()
    try:
        paths = changed_files(base, args.head)
        violations = check_paths(paths)
    except RuntimeError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    payload: dict[str, Any] = {
        "base": base,
        "head": args.head,
        "checkedFiles": [path for path in paths if is_applicable_path(path)],
        "violations": [violation.__dict__ for violation in violations],
    }
    if args.json:
        print(json.dumps(payload, indent=2))
        return 1 if violations and args.enforce else 0

    print("=== CVF Skill Usage Receipt Trace Check ===")
    print(f"Range: {base}..{args.head}")
    print(f"Files checked: {len(payload['checkedFiles'])}")
    if violations:
        print(f"Violations: {len(violations)}")
        for violation in violations:
            print(f"  - {violation.path}: {violation.message}")
        print("\nFAIL - CVF skill use is not receipt-traceable.")
        return 1 if args.enforce else 0

    print("PASS - CVF skill usage receipt trace boundary is satisfied.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
