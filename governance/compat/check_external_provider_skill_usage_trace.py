#!/usr/bin/env python3
# Text Encoding Exception: Vietnamese claim verbs and guardrail words are matched literally.
"""Check external provider skill usage trace blocks in changed CVF artifacts.

The checker is intentionally narrow. It does not inspect provider-owned
runtime behavior. It only requires a trace block when a changed governed
artifact claims that an agent used, invoked, called, ran, or executed an
external/provider-owned skill, plugin or connector and consumed that result in
CVF. The structured trace block is the declaration; claim detection is only a
backstop. It reads whole paragraphs (wrapped lines joined, code fences
skipped), one clause at a time, and a guardrail word suppresses a claim only
when it comes before the claim verb in the same clause.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from dataclasses import dataclass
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
TRACE_HEADING = "## External Provider Skill Usage Trace"
NEXT_HEADING_RE = re.compile(r"^##\s+", re.MULTILINE)

SURFACE = r"(?:skills?|plugins?|connectors?)"
CVF_OWNED = r"(?i:CVF|ASSF|Web)\b"
# A named surface: a capitalized name, a hyphenated, namespaced or $ id, or a
# `code` id right before the surface noun ("Accounting Skill", "openai-docs
# skill", "anthropic-skills:xlsx skill"). Plain words ("a different skill",
# "the upstream skill") are not names, and CVF-owned surfaces (CVF, ASSF, Web,
# any case) are not provider-owned.
NAMED_SURFACE = (
    rf"(?!{CVF_OWNED})"
    r"(?-i:[A-Z][A-Za-z0-9_-]+|\$[a-z][a-z0-9_-]+|"
    r"[a-z0-9-]+:[a-z0-9_-]+|[a-z0-9]+(?:-[a-z0-9]+)+|`[^`]+`)"
    rf"\s+{SURFACE}"
)
CLAIM_VERB_RE = re.compile(
    r"\b(?:used|invoked|called|ran|executed)\b|\bđã\s+(?:dùng|sử\s+dụng|gọi|chạy)\b",
    re.IGNORECASE,
)

USAGE_PATTERNS = (
    re.compile(
        r"\b(?:used|invoked|called|ran|executed)\b.{0,80}"
        rf"(?:\b(?:external\s+provider\s+{SURFACE}|provider-owned\s+{SURFACE}|"
        rf"provider\s+{SURFACE}|(?:codex|claude|gemini|openai|chatgpt)\s+{SURFACE})|"
        rf"(?<![\w$`]){NAMED_SURFACE})\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bđã\s+(?:dùng|sử\s+dụng|gọi|chạy)\b.{0,80}"
        r"\b(?:skills?|plugins?|connectors?|kỹ\s+năng)\b"
        rf"(?!\s+(?:của\s+)?{CVF_OWNED})",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:providerSkillUsed|externalProviderSkillUsed)\s*[:=]\s*"
        r"(?:true|yes|USED_WITH_TRACE)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:Provider skill used|External provider skill used|Skill used)\s*:\s*\S+",
        re.IGNORECASE,
    ),
)

# A guardrail word suppresses a claim only when it comes before the claim verb
# in the same clause ("Agents must record when they used ..."), so a rule or a
# description of this checker is not a claim, while "Used X skill; output
# should be reviewed" still is.
GUARDRAIL_RE = re.compile(
    r"\b(?:must|should|when|if|not|no|nobody|none|never|without|"
    r"forbid(?:s|den)?|guards?|guardrails?|checkers?|triggers?|examples?|templates?|"
    r"không|chưa|nếu|khi|phải|cần|nên|cấm|ví\s+dụ|mẫu)\b",
    re.IGNORECASE,
)
BLOCK_START_RE = re.compile(r"^(?:#|\||[-*+>]\s|\d+[.)]\s)")
CLAUSE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+|;\s*")
# Abbreviations end with a period but do not end a clause.
ABBREVIATION_RE = re.compile(r"\b(?:e\.g|i\.e|etc|vs|cf)\.", re.IGNORECASE)

REQUIRED_ROWS = (
    "Usage disposition",
    "Provider skill name",
    "Provider owner",
    "Invocation context",
    "Output consumed by CVF",
    "CVF source-of-truth promotion path",
    "Evidence artifact",
    "Authority boundary",
)

USED_TOKEN = "USED_WITH_TRACE"
NOT_USED_TOKEN = "NOT_USED_WITH_REASON"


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


def _worktree_files() -> list[str]:
    """Staged, unstaged and untracked paths, so the pre-commit run sees them.

    NUL-separated output with quotepath off keeps spaces, non-ASCII names and
    renames intact. A rename record is followed by its old path, which is
    skipped.
    """
    code, stdout, stderr = _run_git(
        ["-c", "core.quotepath=false", "status", "--porcelain=v1", "-z", "--untracked-files=all"]
    )
    if code != 0:
        raise RuntimeError(stderr.strip() or "git status failed")
    paths: list[str] = []
    records = stdout.split("\0")
    index = 0
    while index < len(records):
        record = records[index]
        index += 1
        if len(record) < 4:
            continue
        status, path = record[:2], record[3:]
        if "R" in status or "C" in status:
            index += 1
        paths.append(path.replace("\\", "/"))
    return paths


def changed_files(base: str, head: str) -> list[str]:
    code, stdout, stderr = _run_git(
        ["-c", "core.quotepath=false", "diff", "--name-only", "-z", "--diff-filter=ACMR", base, head]
    )
    if code != 0:
        raise RuntimeError(stderr.strip() or f"git diff failed for {base}..{head}")
    paths = [item.replace("\\", "/") for item in stdout.split("\0") if item.strip()]
    if head == "HEAD":
        # The local hooks call this with --base HEAD --head HEAD; without the
        # worktree paths that range is empty and nothing would be checked.
        paths.extend(_worktree_files())
    return sorted(set(paths))


def is_applicable_path(path: str) -> bool:
    normalized = path.replace("\\", "/")
    if ARCHIVE_MARKER in normalized:
        return False
    if not normalized.endswith(".md"):
        return False
    return normalized.startswith(APPLICABLE_PREFIXES)


def _logical_lines(text: str) -> list[str]:
    """Join wrapped lines of a paragraph or list item; drop fenced code."""
    units: list[str] = []
    current: list[str] = []
    in_fence = False
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if line.startswith(("```", "~~~")):
            in_fence = not in_fence
            if current:
                units.append(" ".join(current))
                current = []
            continue
        if in_fence:
            continue
        if not line:
            if current:
                units.append(" ".join(current))
                current = []
            continue
        if BLOCK_START_RE.match(line) and current:
            units.append(" ".join(current))
            current = []
        current.append(line)
    if current:
        units.append(" ".join(current))
    return units


def _clause_has_claim(clause: str) -> bool:
    for pattern in USAGE_PATTERNS:
        match = pattern.search(clause)
        if not match:
            continue
        verb = CLAIM_VERB_RE.search(clause, match.start(), match.end())
        verb_start = verb.start() if verb else match.start()
        if GUARDRAIL_RE.search(clause[:verb_start]):
            continue
        return True
    return False


def has_provider_skill_usage_claim(text: str) -> bool:
    for unit in _logical_lines(text):
        protected = ABBREVIATION_RE.sub(lambda match: match.group(0)[:-1] + "․", unit)
        for clause in CLAUSE_SPLIT_RE.split(protected):
            if clause.strip() and _clause_has_claim(clause):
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
                f"provider-owned skill usage claim requires `{TRACE_HEADING}` block",
            )
        ]
    if not section:
        return []

    rows = _table_rows(section)
    missing = [row for row in REQUIRED_ROWS if row not in rows]
    for row in missing:
        violations.append(Violation(path, f"`{TRACE_HEADING}` missing row: {row}"))

    disposition = rows.get("Usage disposition", "")
    if usage_claimed and disposition != USED_TOKEN:
        violations.append(
            Violation(
                path,
                f"`Usage disposition` must be `{USED_TOKEN}` when provider skill use is claimed",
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

    boundary = rows.get("Authority boundary", "")
    if disposition == USED_TOKEN and "not CVF canonical authority" not in boundary:
        violations.append(
            Violation(
                path,
                "`Authority boundary` must state `not CVF canonical authority`",
            )
        )
    return violations


def check_text(path: str, text: str) -> list[Violation]:
    usage_claimed = has_provider_skill_usage_claim(text)
    return validate_trace_section(path, text, usage_claimed=usage_claimed)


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
        description="Check external provider skill usage trace blocks"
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

    print("=== CVF External Provider Skill Usage Trace Check ===")
    print(f"Range: {base}..{args.head}")
    print(f"Files checked: {len(payload['checkedFiles'])}")
    if violations:
        print(f"Violations: {len(violations)}")
        for violation in violations:
            print(f"  - {violation.path}: {violation.message}")
        print("\nFAIL - external provider skill use is not traceable.")
        return 1 if args.enforce else 0

    print("PASS - external provider skill usage trace boundary is satisfied.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
