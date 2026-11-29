#!/usr/bin/env python3
# Text Encoding Exception: the Vietnamese owner-facing message keeps its diacritics.
"""CVF architecture boundary watch (read-only, advisory).

Warns only about NEW violations of the operator-approved boundary rules
(2026-11-28): A1 SOT3 one-way, A2 frozen/reference folders, A3 product code vs
governance/compat, A4 guard contract stands alone, B3 no new dependency
cycles (the existing 5-package cycle is kept), C1 no new cross-extension
relative imports (existing ones are a per-pair count baseline).

Rules and baseline live in `scripts/cvf_architecture_boundaries.json`.
The tool writes nothing unless `--write-baseline` is given together with the
explicit accept flag, and it exits 0 for findings (advisory). Exit 2 means a
usage or configuration error of the tool itself.

Scope limits: TS/JS import statements are parsed by regex (no TypeScript
compiler); runtime dependencies (HTTP, spawn, string paths) are not seen;
Python is scanned only inside EXTENSIONS for `governance.compat` imports (A3).
"""

from __future__ import annotations

import argparse
import json
import os
import posixpath
import re
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CONFIG = Path(__file__).with_name("cvf_architecture_boundaries.json")
ACCEPT_FLAG = "--i-understand-this-accepts-current-state"
ROOTS = ("EXTENSIONS", "scripts", "governance")
SKIP_DIRS = {"node_modules", "dist", "build", "out", "coverage", "__pycache__", ".git"}
TS_EXT = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"}
IMPORT_RE = re.compile(r"""(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"])([^'"\n]+)\1""")
PY_RE = re.compile(r"^\s*(?:from|import)\s+(governance\.compat\S*)", re.M)
TEST_MARKS = ("/tests/", "/test/", "/__tests__/", ".test.", ".spec.")
SCOPE_LIMITS = [
    "TS/JS imports parsed by regex, not by the TypeScript compiler",
    "runtime dependencies (HTTP, spawn, string paths) are not seen",
    "Python scanned only inside EXTENSIONS and A3 matches only `governance.compat` module imports "
    "(sys.path tricks are not seen)",
    "tsconfig path aliases are not resolved (only relative paths and package.json names)",
    "A1/A4/B3 look at source files only; tests are not counted there",
]


class ConfigError(Exception):
    pass


def is_test(rel: str) -> bool:
    return any(mark in "/" + rel for mark in TEST_MARKS)


def _reparse(path: str) -> bool:
    try:
        return bool(os.lstat(path).st_file_attributes & 0x400)  # Windows junction / symlink dir
    except (OSError, AttributeError):
        return False


def collect_files(repo: Path) -> tuple[list[str], dict[str, str]]:
    """Return (relative source files, package name -> extension folder)."""
    files: list[str] = []
    pkgs: dict[str, str] = {}
    for root in ROOTS:
        base = repo / root
        if not base.is_dir():
            continue
        for dirpath, dirnames, filenames in os.walk(base):
            dirnames[:] = [
                d for d in dirnames
                if d not in SKIP_DIRS and not d.startswith(".next") and not _reparse(os.path.join(dirpath, d))
            ]
            rel_dir = Path(dirpath).relative_to(repo).as_posix()
            for name in filenames:
                rel = f"{rel_dir}/{name}"
                suffix = os.path.splitext(name)[1]
                if suffix in TS_EXT or (suffix == ".py" and root == "EXTENSIONS"):
                    files.append(rel)
                elif name == "package.json" and root == "EXTENSIONS":
                    parts = rel.split("/")
                    try:
                        pkg_name = json.loads((repo / rel).read_text(encoding="utf-8")).get("name")
                    except (OSError, ValueError, AttributeError):
                        continue
                    if isinstance(pkg_name, str) and pkg_name and len(parts) > 2:
                        pkgs.setdefault(pkg_name, parts[1])
    return sorted(files), pkgs


def ext_of(path: str | None) -> str | None:
    parts = (path or "").split("/")
    return parts[1] if parts[0] == "EXTENSIONS" and len(parts) > 2 else None


def resolve(rel: str, spec: str, pkgs: dict[str, str]) -> tuple[str, str] | None:
    if spec.startswith("."):
        res = posixpath.normpath(posixpath.join(posixpath.dirname(rel), spec))
        return None if res.startswith("..") else ("rel", res)
    parts = spec.split("/")
    name = "/".join(parts[:2]) if spec.startswith("@") else parts[0]
    ext = pkgs.get(name)
    return ("pkg", f"EXTENSIONS/{ext}/") if ext else None


def scan_edges(repo: Path, files: list[str], pkgs: dict[str, str]) -> list[dict[str, Any]]:
    """Stream files; keep only imports that leave their own extension/area."""
    edges: list[dict[str, Any]] = []
    for rel in files:
        try:
            text = (repo / rel).read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        src_ext = ext_of(rel)
        hits: list[tuple[int, str, str, str]] = []
        if rel.endswith(".py"):
            for m in PY_RE.finditer(text):
                hits.append((text.count("\n", 0, m.start(1)) + 1, m.group(1), "py", "governance/compat/"))
        else:
            for no, line in enumerate(text.splitlines(), 1):
                if "from" not in line and "import" not in line and "require" not in line:
                    continue
                if line.lstrip().startswith(("//", "*", "/*")):
                    continue
                for m in IMPORT_RE.finditer(line):
                    got = resolve(rel, m.group(2), pkgs)
                    if got:
                        hits.append((no, m.group(2), got[0], got[1] + ("/" if got[0] == "rel" else "")))
        for no, spec, kind, target in hits:
            tgt_ext = ext_of(target)
            if tgt_ext is not None and tgt_ext == src_ext:
                continue
            if src_ext is None and kind == "rel" and target.split("/")[0] == rel.split("/")[0]:
                continue
            edges.append({
                "file": rel, "line": no, "spec": spec, "kind": kind, "target": target,
                "srcExt": src_ext, "tgtExt": tgt_ext, "test": is_test(rel),
            })
    return edges


def tarjan(graph: dict[str, set[str]]) -> list[list[str]]:
    index: dict[str, int] = {}
    low: dict[str, int] = {}
    stack: list[str] = []
    on: set[str] = set()
    out: list[list[str]] = []

    def visit(node: str) -> None:
        index[node] = low[node] = len(index)
        stack.append(node)
        on.add(node)
        for nxt in sorted(graph.get(node, ())):
            if nxt not in index:
                visit(nxt)
                low[node] = min(low[node], low[nxt])
            elif nxt in on:
                low[node] = min(low[node], index[nxt])
        if low[node] == index[node]:
            comp = []
            while True:
                top = stack.pop()
                on.discard(top)
                comp.append(top)
                if top == node:
                    break
            out.append(sorted(comp))

    for node in sorted(set(graph) | {n for v in graph.values() for n in v}):
        if node not in index:
            visit(node)
    return out


def under(path: str, prefix: str) -> bool:
    prefix = prefix.rstrip("/")
    return path.rstrip("/") == prefix or path.startswith(prefix + "/")


def compute_state(edges: list[dict[str, Any]]) -> dict[str, Any]:
    """Current C1 per-pair counts and B3 cycle pairs derived from the edges."""
    pairs: dict[str, dict[str, int]] = {}
    graph: dict[str, set[str]] = {}
    where: dict[tuple[str, str], dict[str, Any]] = {}
    for e in edges:
        a, b = e["srcExt"], e["tgtExt"]
        if not a or not b or a == b:
            continue
        if e["kind"] == "rel":
            slot = pairs.setdefault(f"{a}->{b}", {"source": 0, "test": 0})
            slot["test" if e["test"] else "source"] += 1
        if e["kind"] in ("rel", "pkg") and not e["test"]:
            graph.setdefault(a, set()).add(b)
            where.setdefault((a, b), e)
    comps = [c for c in tarjan(graph) if len(c) > 1]
    members = sorted({n for c in comps for n in c})
    inside = sorted(f"{a}->{b}" for a, nxt in graph.items() for b in nxt if a in members and b in members
                    and any(a in c and b in c for c in comps))
    return {"pairs": pairs, "members": members, "cyclePairs": inside, "where": where}


def make_violation(rule: str, e: dict[str, Any], message: str) -> dict[str, Any]:
    return {"rule": rule, "file": e["file"], "line": e["line"], "import": e["spec"], "message": message}


def changed_files(repo: Path) -> set[str] | None:
    """Files new or modified versus HEAD (tracked diff plus untracked); None if git cannot tell."""
    found: set[str] = set()
    for args in (["diff", "--name-only", "HEAD"], ["ls-files", "--others", "--exclude-standard"]):
        try:
            proc = subprocess.run(["git", *args], cwd=repo, capture_output=True, timeout=30)
        except (OSError, subprocess.SubprocessError):
            return None
        if proc.returncode != 0:
            return None
        found.update(x.strip().replace("\\", "/") for x in proc.stdout.decode("utf-8", "replace").splitlines())
    return found


def check_rules(cfg: dict[str, Any], edges: list[dict[str, Any]], state: dict[str, Any],
                repo: Path | None = None, with_baseline: bool = True) -> list[dict[str, Any]]:
    rules = cfg["rules"]
    exempt = {(x.get("rule"), x.get("path")) for x in cfg.get("exemptions", []) if isinstance(x, dict)}
    out: list[dict[str, Any]] = []

    def add(rule: str, e: dict[str, Any], msg: str) -> None:
        if (rule, e["file"]) not in exempt:
            out.append(make_violation(rule, e, msg))

    a1 = rules.get("A1", {}).get("forbidden", {})
    frozen = rules.get("A2", {}).get("frozenPaths", [])
    a3 = rules.get("A3", {})
    a4 = rules.get("A4", {})
    for e in edges:
        src, tgt, tgt_ext = e["file"], e["target"], e["tgtExt"]
        if not e["test"] and e["srcExt"] in a1 and tgt_ext in a1[e["srcExt"]]:
            add("A1", e, f"{e['srcExt']} must not import {tgt_ext} (SOT3 one-way)")
        for fz in frozen:
            if under(tgt, fz) and not under(src, fz):
                add("A2", e, f"imports frozen/reference folder {fz}")
        a3_root = a3.get("productRoot", "EXTENSIONS")
        if e["srcExt"] is not None and under(src, a3_root):
            if any(under(tgt, p) for p in a3.get("forbiddenPrefixes", [])) and not any(
                under(tgt, p) for p in a3.get("allowedPrefixes", [])
            ):
                add("A3", e, "product code imports governance checker code")
        a4_src = a4.get("sourceRoot")
        if a4_src and under(src, a4_src) and not e["test"] and tgt_ext and tgt_ext != a4.get("extension"):
            add("A4", e, f"guard contract source imports {tgt_ext}")

    if not with_baseline:
        return out
    base = cfg["baseline"]
    c1_base = base.get("C1", {}).get("pairs", {})
    for pair, now in sorted(state["pairs"].items()):
        was = c1_base.get(pair, {"source": 0, "test": 0})
        for kind in ("source", "test"):
            if now[kind] > int(was.get(kind, 0)):
                a, b = pair.split("->")
                sample = [e for e in edges if e["kind"] == "rel" and e["srcExt"] == a and e["tgtExt"] == b
                          and e["test"] == (kind == "test")]
                note = "new pair" if pair not in c1_base else f"{kind} count {was.get(kind, 0)} -> {now[kind]}"
                changed = changed_files(repo) if repo else None
                if changed:  # new or modified files first: the new import is most likely there
                    sample.sort(key=lambda e: e["file"] not in changed)
                for e in sample[:5]:
                    mark = "in a new or changed file" if changed and e["file"] in changed else "one of these is new"
                    add("C1", e, f"new cross-extension relative import {pair} ({note}); {mark}")
    cyc_base = set(base.get("B3", {}).get("cyclePairs", []))
    mem_base = set(base.get("B3", {}).get("members", []))
    for pair in state["cyclePairs"]:
        if pair not in cyc_base:
            a, b = pair.split("->")
            add("B3", state["where"][(a, b)], f"new dependency inside a cycle: {pair}"
                + ("" if not mem_base or a in mem_base and b in mem_base else " (enlarges the baseline cycle)"))
    return out


def _need(ok: bool, message: str) -> None:
    if not ok:
        raise ConfigError(message)


def _str_list(value: Any) -> bool:
    return isinstance(value, list) and all(isinstance(x, str) for x in value)


def validate_config(cfg: Any, need_baseline: bool) -> None:
    _need(isinstance(cfg, dict) and isinstance(cfg.get("rules"), dict), "config needs a 'rules' object")
    rules = cfg["rules"]
    for name in ("A1", "A2", "A3", "A4"):
        _need(name not in rules or isinstance(rules[name], dict), f"rules.{name} must be an object")
    forbidden = rules.get("A1", {}).get("forbidden", {})
    _need(isinstance(forbidden, dict) and all(_str_list(v) for v in forbidden.values()),
          "rules.A1.forbidden must map extension names to lists of names")
    _need(_str_list(rules.get("A2", {}).get("frozenPaths", [])), "rules.A2.frozenPaths must be a list of strings")
    for key in ("forbiddenPrefixes", "allowedPrefixes"):
        _need(_str_list(rules.get("A3", {}).get(key, [])), f"rules.A3.{key} must be a list of strings")
    for key in ("extension", "sourceRoot"):
        _need(isinstance(rules.get("A4", {}).get(key, ""), str), f"rules.A4.{key} must be a string")
    ex = cfg.get("exemptions", [])
    _need(isinstance(ex, list) and all(isinstance(x, dict) for x in ex), "exemptions must be a list of objects")
    if not need_baseline:
        return
    base = cfg.get("baseline")
    _need(isinstance(base, dict) and base, "config has no baseline; run --write-baseline with the accept flag")
    c1, b3 = base.get("C1"), base.get("B3")
    _need(isinstance(c1, dict) and isinstance(c1.get("pairs"), dict), "baseline.C1.pairs missing or empty block")
    _need(isinstance(b3, dict) and _str_list(b3.get("members")) and _str_list(b3.get("cyclePairs")),
          "baseline.B3 needs 'members' and 'cyclePairs' lists")
    for pair, val in c1["pairs"].items():
        _need("->" in pair and isinstance(val, dict) and all(
            isinstance(val.get(k), int) and not isinstance(val.get(k), bool) and val[k] >= 0
            for k in ("source", "test")), f"baseline.C1.pairs['{pair}'] needs integer 'source' and 'test' counts")
    _need(all("->" in p for p in b3["cyclePairs"]), "baseline.B3.cyclePairs entries must look like 'A->B'")


def load_config(path: Path, need_baseline: bool = True) -> dict[str, Any]:
    try:
        cfg = json.loads(path.read_text(encoding="utf-8"))
    except OSError as exc:
        raise ConfigError(f"cannot read config {path}: {exc}")
    except ValueError as exc:
        raise ConfigError(f"config {path} is not valid JSON: {exc}")
    validate_config(cfg, need_baseline)
    return cfg


def run_scan(repo: Path, cfg: dict[str, Any], with_baseline: bool = True) -> dict[str, Any]:
    started = time.time()
    files, pkgs = collect_files(repo)
    edges = scan_edges(repo, files, pkgs)
    state = compute_state(edges)
    outside = sum(1 for e in edges if e["srcExt"] is None and e["kind"] == "rel" and e["tgtExt"])
    violations = check_rules(cfg, edges, state, repo, with_baseline)
    counts = {r: 0 for r in ("A1", "A2", "A3", "A4", "B3", "C1")}
    for v in violations:
        counts[v["rule"]] += 1
    return {
        "mode": "advisory_never_blocks",
        "counts": counts,
        "newViolations": violations,
        "totals": {
            "filesScanned": len(files), "packageNames": len(pkgs), "edgesKept": len(edges),
            "c1Pairs": len(state["pairs"]),
            "c1SourceImports": sum(p["source"] for p in state["pairs"].values()),
            "c1TestImports": sum(p["test"] for p in state["pairs"].values()),
            "outsideExtensionsRelativeImportsToExtensions": outside,
            "cycleMembers": state["members"], "cyclePairs": len(state["cyclePairs"]),
            "seconds": round(time.time() - started, 1),
        },
        "scopeLimits": SCOPE_LIMITS,
        "_state": state,
    }


def render_text(report: dict[str, Any], limit: int = 50) -> str:
    c, t = report["counts"], report["totals"]
    total = sum(c.values())
    out = ["=== CVF Architecture Boundary Watch (advisory, never blocks) ==="]
    out.append(f"Scanned {t['filesScanned']} files in {t['seconds']}s; cross-extension relative imports now: "
               f"{t['c1SourceImports']} source + {t['c1TestImports']} test over {t['c1Pairs']} pairs; "
               f"cycle members: {', '.join(t['cycleMembers']) or 'none'}")
    out.append("New violations per rule: " + ", ".join(f"{r}={n}" for r, n in c.items()))
    for v in report["newViolations"][:limit]:
        out.append(f"  [{v['rule']}] {v['file']}:{v['line']}  {v['message']}  ({v['import']})")
    if total > limit:
        out.append(f"  ... and {total - limit} more (use --json for all)")
    out.append("Scope limits: " + "; ".join(report["scopeLimits"]))
    if total:
        out.append(f"Tóm tắt cho chủ sở hữu: có {total} vi phạm mới, xem danh sách trên (chỉ cảnh báo, không chặn).")
    else:
        out.append("Tóm tắt cho chủ sở hữu: không có vi phạm ranh giới kiến trúc mới.")
    return "\n".join(out) + "\n"


def write_baseline(cfg_path: Path, cfg: dict[str, Any], report: dict[str, Any]) -> None:
    state = report["_state"]
    cfg["baseline"] = {
        "generatedFrom": "scripts/cvf_architecture_boundary_watch.py --write-baseline",
        "C1": {"pairs": {k: state["pairs"][k] for k in sorted(state["pairs"])}},
        "B3": {"members": state["members"], "cyclePairs": state["cyclePairs"]},
    }
    with open(cfg_path, "w", encoding="utf-8", newline="\n") as handle:  # LF on every OS
        handle.write(json.dumps(cfg, indent=1, ensure_ascii=False) + "\n")


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="CVF architecture boundary watch (read-only, advisory)")
    parser.add_argument("--repo", default=str(REPO_ROOT), help="Repository root to inspect")
    parser.add_argument("--config", default=str(DEFAULT_CONFIG), help="Rules and baseline JSON")
    parser.add_argument("--json", action="store_true", help="Print the JSON report")
    parser.add_argument("--write-baseline", action="store_true", help="Regenerate the C1/B3 baseline in the config")
    parser.add_argument(ACCEPT_FLAG, action="store_true", dest="accept", help="Required with --write-baseline")
    args = parser.parse_args(argv)  # argparse exits 2 on bad usage
    repo, cfg_path = Path(args.repo).resolve(), Path(args.config)
    if args.write_baseline and not args.accept:
        print(f"ERROR: --write-baseline accepts the CURRENT state as allowed; add {ACCEPT_FLAG} to confirm.")
        return 2
    try:
        if not repo.is_dir():
            raise ConfigError(f"repo not found: {repo}")
        cfg = load_config(cfg_path, need_baseline=not args.write_baseline)
        report = run_scan(repo, cfg, with_baseline=not args.write_baseline)
        if args.write_baseline:
            write_baseline(cfg_path, cfg, report)
            print(f"Baseline written to {cfg_path} (C1 pairs={report['totals']['c1Pairs']}, "
                  f"cycle pairs={report['totals']['cyclePairs']}).")
            return 0
        report.pop("_state")
        if args.json:
            print(json.dumps(report, indent=2, ensure_ascii=True))
        else:
            sys.stdout.write(render_text(report))
    except ConfigError as exc:
        print(f"ERROR: {exc}")
        return 2
    except Exception as exc:  # tool failure, not a finding: short message, exit 2
        print(f"ERROR: boundary watch could not run ({type(exc).__name__}: {exc}); check the config and repo path.")
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
