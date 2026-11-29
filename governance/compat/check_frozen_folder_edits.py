#!/usr/bin/env python3
# Text Encoding Exception: the Vietnamese owner-facing message keeps its diacritics.
"""
CVF Frozen Folder Edit Blocker

Blocks any commit (or commit range) that adds, modifies, deletes or renames a
file under the frozen layers: v1.0/, v1.1/ and ECOSYSTEM/doctrine/.

Renames and copies are checked on BOTH the old and the new path, so moving a
file out of or into a frozen folder is also blocked.

Escape hatch (narrow, explicit architectural approval): the same change set
ADDS (status A only; an edited old doc or a rename does not count) a Markdown
authorization document under docs/baselines/ or docs/reviews/ that contains:
  - the marker `Frozen Folder Change Authorization`
  - a line `Operator authorization: <value>` (value must be a real statement,
    not none / n/a / no / not ... / tbd / todo / -)
  - a line `Rollback boundary: <value>` (same rule)
  - a line `Frozen paths:` followed by list items `- <path>`, one for every
    frozen path (old and new for renames) the change set touches, exact match.

Honest limit: an agent that can write files can write such a document itself.
The document is an audit trail that forces the change to be explicit and
reviewable in the diff; it is NOT a cryptographic or independent approval.

One historical accepted exception is recorded in ACCEPTED_EXCEPTIONS (full
40-hex sha, exact match) so range checks that span it do not fail.

Modes:
  default              staged changes (git diff --cached --name-status -M).
                       During a merge (MERGE_HEAD present, or `--hook merge`
                       from the clean-merge pre-merge-commit hook with a
                       resolvable GIT_REFLOG_ACTION) the merge's OWN edits are
                       the paths that differ from HEAD AND from every merged
                       parent, and every commit in HEAD..<merged parent> is
                       also checked (it may have skipped the hook). If the
                       merged commits cannot be determined the check is
                       strict (all staged frozen changes count).
  --base X [--head Y]  commit range X..Y (rev-list --full-history), evaluated
                       commit by commit. A merge commit counts only paths that
                       differ from ALL of its parents (resolutions / evil
                       merges); side-branch commits are checked on their own.
  --pre-push           read git pre-push stdin lines
                       `<local ref> <local sha> <remote ref> <remote sha>`.
                       Delete pushes are skipped. If the remote sha exists
                       locally the range remote..local is checked; otherwise
                       (new branch, unknown remote sha) every commit of the
                       local sha not reachable from any remote-tracking ref
                       (only the one named by --remote when given) and not an
                       ancestor of the introduction anchor.
                       Empty stdin is OK; an unparseable line exits 2.
  --remote NAME        with --pre-push: limit the "already pushed" exclusion to
                       refs/remotes/NAME (the hook passes its first argument).
  --since-introduction range anchor..HEAD (or ..--head). The introduction
                       anchor is the first parent of the OLDEST commit that
                       added this checker, so history that predates the rule
                       is never scanned. No such commit -> exit 2.
  --json               print the report as JSON

Not covered (see the authorization record): cherry-pick/rebase/am and
--no-verify skip hooks, fast-forward merges run no hook, and commits made on
other machines are not checked unless range mode is run for them.

Exit codes:
  0  clean (or every frozen change is authorized / an accepted exception)
  1  BLOCKED: frozen folder change without authorization
  2  git error or bad arguments. Fail closed: a git failure never passes
     silently. Because the hooks run with `set -e`, exit 2 also stops the
     commit.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Callable

REPO_ROOT = Path(__file__).resolve().parents[2]

FROZEN_PREFIXES = ("v1.0/", "v1.1/", "ECOSYSTEM/doctrine/")
FROZEN_PATHSPECS = (":(icase)v1.0", ":(icase)v1.1", ":(icase)ECOSYSTEM/doctrine")

AUTH_MARKER = "Frozen Folder Change Authorization"
AUTH_DOC_PREFIXES = ("docs/baselines/", "docs/reviews/")
FULL_SHA_RE = re.compile(r"^[0-9a-f]{40}$")
ANY_SHA_RE = re.compile(r"^(?:[0-9a-f]{40}|[0-9a-f]{64})$")
ZERO_SHA_RE = re.compile(r"^0{40}(?:0{24})?$")
PLACEHOLDER_FIRST_WORDS = {
    "none", "n/a", "na", "no", "not", "tbd", "todo", "-", "nil", "null",
    "pending", "denied", "rejected", "refused", "waiting", "unknown", "?",
}

# Commits whose frozen-folder changes were accepted by the operator.
ACCEPTED_EXCEPTIONS: dict[str, str] = {
    "52bbfe62fcff6ba419f96fe5bf4554b72a38caf4": (
        "2026-10-26 'finish remaining foundation gates and public profiles': "
        "deleted v1.0/ai/AI_USAGE_LOG.md and v1.0/phases/PHASE_D_REVIEW.md, "
        "edited v1.1/CHANGELOG.md. Accepted as a one-time historical exception "
        "by the operator on 2026-11-28."
    ),
}

BLOCK_MESSAGE_VI = (
    "Thư mục đóng băng (v1.0, v1.1, ECOSYSTEM/doctrine) không được sửa. "
    "Hãy bỏ thay đổi ở: {paths}"
)

Entry = tuple[str, list[str]]  # (status, [paths])


class GitError(RuntimeError):
    """A git command failed or an input was invalid; callers must fail closed."""


def _run_git(repo: Path, args: list[str]) -> str:
    try:
        proc = subprocess.run(
            ["git", "-C", str(repo), *args],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
    except OSError as exc:
        raise GitError(f"cannot run git: {exc}") from exc
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", "replace").strip()
        raise GitError(f"git {' '.join(args)} failed (exit {proc.returncode}): {err}")
    return proc.stdout.decode("utf-8", "replace")


def _norm(path: str) -> str:
    normalized = path.replace("\\", "/")
    return normalized[2:] if normalized.startswith("./") else normalized


def is_frozen(path: str) -> bool:
    low = _norm(path).lower()
    for prefix in FROZEN_PREFIXES:
        p = prefix.lower()
        if low.startswith(p) or low == p.rstrip("/"):
            return True
    return False


def parse_name_status_z(output: str) -> list[Entry]:
    """Parse `--name-status -z` output (also valid for diff-tree)."""
    tokens = output.split("\0")
    if tokens and tokens[-1] == "":
        tokens.pop()
    entries: list[Entry] = []
    i = 0
    while i < len(tokens):
        status = tokens[i].strip()
        i += 1
        if not status:
            continue
        count = 2 if status[0] in "RC" else 1
        paths = tokens[i : i + count]
        i += count
        if len(paths) != count:
            raise GitError(f"unparseable name-status output near status {status!r}")
        entries.append((status, [_norm(p) for p in paths]))
    return entries


def _frozen_touched(entries: list[Entry], only: set[str] | None = None) -> list[dict[str, str]]:
    touched: list[dict[str, str]] = []
    seen: set[tuple[str, str]] = set()
    for status, paths in entries:
        for path in paths:
            if not is_frozen(path) or (only is not None and path not in only):
                continue
            if (path, status) not in seen:
                seen.add((path, status))
                touched.append({"path": path, "status": status})
    return touched


def _is_auth_doc_path(path: str) -> bool:
    n = _norm(path)
    return n.endswith(".md") and "/archive/" not in n and n.startswith(AUTH_DOC_PREFIXES)


def _field_values(text: str, label: str) -> list[str]:
    """Values of line-anchored `<label>: <value>` fields (bullets/bold tolerated)."""
    pattern = re.compile(
        r"^[ \t]*(?:[-*][ \t]+)?(?:\*\*)?" + re.escape(label) + r"(?:\*\*)?[ \t]*:(?:\*\*)?[ \t]*(.*?)[ \t]*$",
        re.M,
    )
    return [m.group(1).strip().strip("*`").strip() for m in pattern.finditer(text)]


def _is_real_value(value: str) -> bool:
    if not value:
        return False
    first = value.lower().split()[0].rstrip(".,;:")
    return first not in PLACEHOLDER_FIRST_WORDS


def _field_ok(text: str, label: str) -> bool:
    values = _field_values(text, label)
    return bool(values) and all(_is_real_value(v) for v in values)


def _listed_frozen_paths(text: str) -> set[str]:
    """Items `- <path>` directly under a `Frozen paths:` line."""
    listed: set[str] = set()
    in_block = False
    header = re.compile(r"^[ \t]*(?:[-*][ \t]+)?(?:\*\*)?Frozen paths(?:\*\*)?[ \t]*:(?:\*\*)?[ \t]*$")
    item = re.compile(r"^[ \t]*[-*][ \t]+`?([^`\s]+)`?[ \t]*$")
    for line in text.splitlines():
        if header.match(line):
            in_block = True
            continue
        if not in_block:
            continue
        if not line.strip():
            continue
        m = item.match(line)
        if m:
            listed.add(_norm(m.group(1)))
        else:
            in_block = False
    return listed


def _assess_auth(
    entries: list[Entry],
    frozen_paths: list[str],
    read_doc: Callable[[str], str],
) -> dict:
    """Look for a complete authorization doc among the newly ADDED docs."""
    candidates: list[dict] = []
    for status, paths in entries:
        if status != "A":
            continue
        doc = paths[-1]
        if not _is_auth_doc_path(doc):
            continue
        text = read_doc(doc)
        if AUTH_MARKER not in text:
            continue
        missing_fields = [
            label for label in ("Operator authorization", "Rollback boundary") if not _field_ok(text, label)
        ]
        listed = _listed_frozen_paths(text)
        missing_paths = [p for p in frozen_paths if p not in listed]
        candidates.append(
            {
                "doc": doc,
                "missingFields": missing_fields,
                "missingPaths": missing_paths,
                "complete": not missing_fields and not missing_paths,
            }
        )
    complete = [c for c in candidates if c["complete"]]
    return {
        "authorized": bool(complete),
        "authorizationDoc": complete[0]["doc"] if complete else None,
        "candidates": candidates,
    }


def evaluate_entries(
    entries: list[Entry],
    read_doc: Callable[[str], str],
    only_paths: set[str] | None = None,
) -> dict:
    touched = _frozen_touched(entries, only_paths)
    if not touched:
        return {"frozenChanges": [], "blocked": False, "authorization": None}
    frozen_paths = sorted({t["path"] for t in touched})
    auth = _assess_auth(entries, frozen_paths, read_doc)
    return {
        "frozenChanges": touched,
        "blocked": not auth["authorized"],
        "authorization": auth,
    }


def _frozen_path_set(entries: list[Entry]) -> set[str]:
    return {t["path"] for t in _frozen_touched(entries)}


def _merge_heads(repo: Path, hook: str = "") -> list[str]:
    """Commits being merged into HEAD, or [] when no merge is in progress.

    `git commit` that concludes a merge has MERGE_HEAD. The pre-merge-commit
    hook of a clean `git merge` runs BEFORE MERGE_HEAD exists, but git exports
    GIT_REFLOG_ACTION="merge <branches>". That variable is used ONLY when the
    caller says it is that hook (`--hook merge`) and every positional word
    resolves to a commit. Anything unclear returns [], which makes the check
    strict (all staged frozen changes count).
    """
    path = Path(_run_git(repo, ["rev-parse", "--git-path", "MERGE_HEAD"]).strip())
    if not path.is_absolute():
        path = repo / path
    if path.is_file():
        return [line.strip() for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    action = os.environ.get("GIT_REFLOG_ACTION", "")
    if hook != "merge" or not action.startswith("merge "):
        return []
    heads: list[str] = []
    for word in action.split()[1:]:
        try:
            heads.append(_run_git(repo, ["rev-parse", "--verify", "--quiet", f"{word}^{{commit}}"]).strip())
        except GitError:
            return []
    return heads


def _validated_exceptions(exceptions: dict[str, str]) -> dict[str, str]:
    for sha in exceptions:
        if not FULL_SHA_RE.match(sha):
            raise GitError(f"exception sha must be 40 lowercase hex characters, got {sha!r}")
    return exceptions


def _scan_range(
    repo: Path, spec: str | list[str], exceptions: dict[str, str]
) -> tuple[list[dict], list[dict], list[dict]]:
    """Check every commit of `spec` (e.g. `base..head`) that touches frozen paths."""
    spec_args = [spec] if isinstance(spec, str) else list(spec)
    revs = _run_git(
        repo,
        ["rev-list", "--full-history", "--reverse", *spec_args, "--", *FROZEN_PATHSPECS],
    ).split()

    violations: list[dict] = []
    authorized: list[dict] = []
    exception_commits: list[dict] = []
    for sha in revs:
        parents = _run_git(repo, ["show", "-s", "--format=%P", sha]).split()
        only: set[str] | None = None
        if len(parents) <= 1:
            entries = parse_name_status_z(
                _run_git(repo, ["diff-tree", "--root", "-r", "-M", "--name-status", "-z", "--no-commit-id", sha])
            )
        else:
            per_parent = [
                parse_name_status_z(
                    _run_git(repo, ["diff-tree", "-r", "-M", "--name-status", "-z", parent, sha])
                )
                for parent in parents
            ]
            entries = per_parent[0]
            only = _frozen_path_set(entries)
            for other in per_parent[1:]:
                only &= _frozen_path_set(other)
        if not _frozen_touched(entries, only):
            continue
        if sha in exceptions:
            exception_commits.append({"commit": sha, "reason": exceptions[sha]})
            continue

        def read_doc(path: str, _sha: str = sha) -> str:
            try:
                return _run_git(repo, ["show", f"{_sha}:{path}"])
            except GitError:
                return ""

        result = evaluate_entries(entries, read_doc, only)
        item = {"commit": sha, **result}
        (violations if result["blocked"] else authorized).append(item)
    return violations, authorized, exception_commits


def check_staged(
    repo: Path = REPO_ROOT,
    hook: str = "",
    exceptions: dict[str, str] | None = None,
) -> dict:
    exceptions = _validated_exceptions(ACCEPTED_EXCEPTIONS if exceptions is None else exceptions)
    out = _run_git(repo, ["diff", "--cached", "--name-status", "-M", "-z"])
    entries = parse_name_status_z(out)
    only: set[str] | None = None
    merge_heads = _merge_heads(repo, hook)
    if merge_heads:
        # Merge in progress: only paths that differ from HEAD AND from every
        # merged-in parent are new work (conflict resolutions / evil merges).
        only = _frozen_path_set(entries)
        for head in merge_heads:
            other = parse_name_status_z(
                _run_git(repo, ["diff", "--cached", "--name-status", "-M", "-z", head])
            )
            only &= _frozen_path_set(other)

    def read_doc(path: str) -> str:
        try:
            return _run_git(repo, ["show", f":{path}"])
        except GitError:
            return ""

    result = evaluate_entries(entries, read_doc, only)
    violations: list[dict] = [{"commit": None, **result}] if result["blocked"] else []
    authorized: list[dict] = [] if result["blocked"] or not result["frozenChanges"] else [result]
    exception_commits: list[dict] = []
    # The commits being merged in were never seen by this hook (they may have
    # been made with --no-verify): check each one that HEAD does not contain.
    for head in merge_heads:
        v, a, e = _scan_range(repo, f"HEAD..{head}", exceptions)
        violations += v
        authorized += a
        exception_commits += e
    return {
        "mode": "staged",
        "changedFileCount": len(entries),
        "mergedHeads": merge_heads,
        "blocked": bool(violations),
        "violations": violations,
        "authorizedChanges": authorized,
        "exceptionCommits": exception_commits,
    }


def check_range(
    base: str,
    head: str,
    repo: Path = REPO_ROOT,
    exceptions: dict[str, str] | None = None,
) -> dict:
    exceptions = _validated_exceptions(ACCEPTED_EXCEPTIONS if exceptions is None else exceptions)
    # Validate both refs first so an unknown ref can never look like "clean".
    _run_git(repo, ["rev-parse", "--verify", "--quiet", f"{base}^{{commit}}"])
    _run_git(repo, ["rev-parse", "--verify", "--quiet", f"{head}^{{commit}}"])
    violations, authorized, exception_commits = _scan_range(repo, f"{base}..{head}", exceptions)
    return {
        "mode": "range",
        "range": f"{base}..{head}",
        "blocked": bool(violations),
        "violations": violations,
        "authorizedChanges": authorized,
        "exceptionCommits": exception_commits,
    }


def introduction_anchor(repo: Path) -> str | None:
    """First parent of the oldest commit that added this checker, or None.

    Computed from history, so it works in the private repo and in any repo that
    received the checker later. None when the checker was never committed (or
    was added by a root commit): nothing is excluded then.
    """
    out = _run_git(
        repo,
        ["log", "--diff-filter=A", "--format=%H", "--", "governance/compat/check_frozen_folder_edits.py"],
    ).split()
    if not out:
        return None
    parents = _run_git(repo, ["show", "-s", "--format=%P", out[-1]]).split()
    return parents[0] if parents else None


def check_since_introduction(
    head: str,
    repo: Path = REPO_ROOT,
    exceptions: dict[str, str] | None = None,
) -> dict:
    anchor = introduction_anchor(repo)
    if anchor is None:
        raise GitError(
            "no introduction anchor: governance/compat/check_frozen_folder_edits.py has no adding commit "
            "(or was added by a root commit); use --base instead"
        )
    report = check_range(anchor, head, repo, exceptions)
    report["mode"] = "since-introduction"
    report["anchor"] = anchor
    return report


def parse_pre_push_lines(text: str) -> list[tuple[str, str, str, str]]:
    """Parse git pre-push stdin; any malformed line raises GitError (fail closed)."""
    lines: list[tuple[str, str, str, str]] = []
    for raw in text.splitlines():
        if not raw.strip():
            continue
        parts = raw.split()
        if len(parts) != 4 or not ANY_SHA_RE.match(parts[1]) or not ANY_SHA_RE.match(parts[3]):
            raise GitError(f"unparseable pre-push line: {raw!r}")
        lines.append((parts[0], parts[1], parts[2], parts[3]))
    return lines


def _commit_exists(repo: Path, sha: str) -> bool:
    try:
        _run_git(repo, ["cat-file", "-e", f"{sha}^{{commit}}"])
    except GitError:
        return False
    return True


def check_pre_push(
    stdin_text: str,
    repo: Path = REPO_ROOT,
    exceptions: dict[str, str] | None = None,
    remote: str | None = None,
) -> dict:
    exceptions = _validated_exceptions(ACCEPTED_EXCEPTIONS if exceptions is None else exceptions)
    anchor = introduction_anchor(repo)
    remotes_arg = f"--remotes={remote}" if remote else "--remotes"
    checked: list[dict] = []
    violations: dict[str, dict] = {}
    authorized: dict[str, dict] = {}
    exception_commits: dict[str, dict] = {}
    for local_ref, local_sha, remote_ref, remote_sha in parse_pre_push_lines(stdin_text):
        if ZERO_SHA_RE.match(local_sha):
            checked.append({"ref": remote_ref, "scope": "skipped (delete)"})
            continue
        if not ZERO_SHA_RE.match(remote_sha) and _commit_exists(repo, remote_sha):
            spec: str | list[str] = f"{remote_sha}..{local_sha}"
            scope = f"{remote_sha[:12]}..{local_sha[:12]}"
        else:
            # One --not excludes both the remote-tracking refs and the anchor.
            spec = [local_sha, "--not", remotes_arg, *([anchor] if anchor else [])]
            where = f"refs/remotes/{remote}" if remote else "any remote-tracking ref"
            scope = f"{local_sha[:12]} not on {where}" + (f", after anchor {anchor[:12]}" if anchor else "")
        v, a, e = _scan_range(repo, spec, exceptions)
        for store, items in ((violations, v), (authorized, a), (exception_commits, e)):
            for item in items:
                store[item["commit"]] = item
        checked.append({"ref": remote_ref, "localRef": local_ref, "scope": scope})
    return {
        "mode": "pre-push",
        "anchor": anchor,
        "checkedRefs": checked,
        "blocked": bool(violations),
        "violations": list(violations.values()),
        "authorizedChanges": list(authorized.values()),
        "exceptionCommits": list(exception_commits.values()),
    }


def format_block_message(report: dict) -> str:
    lines = ["BLOCKED: frozen folders (v1.0/, v1.1/, ECOSYSTEM/doctrine/) must not be changed."]
    all_paths: list[str] = []
    for violation in report["violations"]:
        where = f" in commit {violation['commit'][:12]}" if violation.get("commit") else ""
        lines.append(f"Frozen changes{where}:")
        for change in violation["frozenChanges"]:
            lines.append(f"  - {change['status']}\t{change['path']}")
            if change["path"] not in all_paths:
                all_paths.append(change["path"])
        for cand in (violation.get("authorization") or {}).get("candidates", []):
            lines.append(
                f"  authorization doc {cand['doc']} is incomplete: "
                f"missing fields={cand['missingFields']} missing paths={cand['missingPaths']}"
            )
    lines.append(
        "To change frozen files, the same change set must ADD a new doc under "
        "docs/baselines/ or docs/reviews/ with the marker "
        f"`{AUTH_MARKER}`, lines `Operator authorization: <statement>` and "
        "`Rollback boundary: <statement>`, and a `Frozen paths:` list with "
        "one `- <path>` item per changed frozen path."
    )
    lines.append(BLOCK_MESSAGE_VI.format(paths=", ".join(all_paths)))
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="Block edits to frozen CVF folders")
    parser.add_argument("--base", default=None, help="range base ref (enables range mode)")
    parser.add_argument("--head", default=None, help="range head ref (default HEAD when --base is set)")
    parser.add_argument("--json", action="store_true", help="print the report as JSON")
    parser.add_argument(
        "--pre-push",
        action="store_true",
        help="read git pre-push stdin lines and check the commits about to be pushed",
    )
    parser.add_argument(
        "--since-introduction",
        action="store_true",
        help="check anchor..HEAD (or ..--head), anchor = parent of the commit that added this checker",
    )
    parser.add_argument("--remote", default=None, help="with --pre-push: remote name limiting the pushed-already exclusion")
    parser.add_argument(
        "--hook",
        choices=["merge"],
        default="",
        help="set only by .githooks/pre-merge-commit: lets staged mode read GIT_REFLOG_ACTION",
    )
    parser.add_argument("--repo-root", default=None, help="repository to inspect (default: this repo)")
    parser.add_argument(
        "--exception-sha",
        action="append",
        default=[],
        help="extra accepted-exception commit, full 40-hex sha (range and pre-push modes; for tests and CI overrides)",
    )
    args = parser.parse_args(argv)

    repo = Path(args.repo_root).resolve() if args.repo_root else REPO_ROOT
    try:
        if args.head and not (args.base or args.since_introduction):
            raise GitError("--head requires --base or --since-introduction")
        exceptions = dict(ACCEPTED_EXCEPTIONS)
        for sha in args.exception_sha:
            exceptions[sha] = "extra exception passed on the command line"
        if args.pre_push and (args.base or args.hook or args.since_introduction):
            raise GitError("--pre-push cannot be combined with --base, --hook or --since-introduction")
        if args.since_introduction and (args.base or args.hook):
            raise GitError("--since-introduction cannot be combined with --base or --hook")
        if args.remote is not None and not args.pre_push:
            raise GitError("--remote requires --pre-push")
        if args.pre_push:
            if hasattr(sys.stdin, "reconfigure"):
                sys.stdin.reconfigure(encoding="utf-8", errors="replace")
            report = check_pre_push(sys.stdin.read(), repo, exceptions, args.remote or None)
        elif args.since_introduction:
            report = check_since_introduction(args.head or "HEAD", repo, exceptions)
        elif args.base:
            report = check_range(args.base, args.head or "HEAD", repo, exceptions)
        else:
            report = check_staged(repo, args.hook)
    except GitError as exc:
        print(f"ERROR: frozen folder check could not run (fail closed): {exc}", file=sys.stderr)
        return 2

    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    elif report["blocked"]:
        print(format_block_message(report), file=sys.stderr)
    else:
        extra = ""
        if report["exceptionCommits"]:
            extra = f" (accepted exception commits: {len(report['exceptionCommits'])})"
        elif report["authorizedChanges"]:
            extra = " (frozen changes covered by a Frozen Folder Change Authorization)"
        if report["mode"] == "pre-push":
            refs = ", ".join(f"{c['ref']} [{c['scope']}]" for c in report["checkedRefs"]) or "none"
            extra += f" (pre-push refs checked: {refs})"
        print(f"Frozen folder check: OK{extra}")
    return 1 if report["blocked"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
