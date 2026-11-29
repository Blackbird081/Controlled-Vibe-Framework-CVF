# Text Encoding Exception: the Vietnamese owner-facing message keeps its diacritics.
from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import sys
from pathlib import Path

SCRIPT = Path(__file__).with_name("cvf_architecture_boundary_watch.py")
REAL_REPO = Path(__file__).resolve().parents[1]


def load_watch():
    spec = importlib.util.spec_from_file_location("cvf_architecture_boundary_watch_under_test", SCRIPT)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


W = load_watch()
FROZEN = ["v1.0", "v1.1", "ECOSYSTEM/doctrine", "EXTENSIONS/CVF_TOOLKIT_REFERENCE", "EXTENSIONS/examples"]
GUARD_TEST = "EXTENSIONS/CVF_GUARD_CONTRACT/tests/contracts.test.ts"


def base_config() -> dict:
    return {
        "schemaVersion": 1,
        "rules": {
            "A1": {"forbidden": {
                "CVF_REFINERY": ["CVF_TRUTH_KERNEL", "CVF_TRUTH_FLOW", "CVF_SOT_THREE_LAYER_SLICE"],
                "CVF_TRUTH_KERNEL": ["CVF_REFINERY", "CVF_TRUTH_FLOW", "CVF_SOT_THREE_LAYER_SLICE"],
                "CVF_TRUTH_FLOW": ["CVF_REFINERY", "CVF_SOT_THREE_LAYER_SLICE"],
            }},
            "A2": {"frozenPaths": FROZEN},
            "A3": {"productRoot": "EXTENSIONS", "forbiddenPrefixes": ["governance/compat"],
                   "allowedPrefixes": ["governance/registries"]},
            "A4": {"extension": "CVF_GUARD_CONTRACT", "sourceRoot": "EXTENSIONS/CVF_GUARD_CONTRACT/src"},
        },
        "exemptions": [],
        "baseline": {"C1": {"pairs": {}}, "B3": {"members": [], "cyclePairs": []}},
    }


def put(repo: Path, files: dict[str, str]) -> None:
    for rel, text in files.items():
        path = repo / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")


def pkg(name: str) -> str:
    return json.dumps({"name": name})


def run(tmp_path: Path, files: dict[str, str], cfg: dict | None = None, extra: list[str] | None = None):
    repo = tmp_path / "repo"
    put(repo, files)
    cfg_path = tmp_path / "cfg.json"
    cfg_path.write_text(json.dumps(cfg or base_config()), encoding="utf-8")
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = W.main(["--repo", str(repo), "--config", str(cfg_path), *(extra or [])])
    return code, out.getvalue(), cfg_path


def violations(tmp_path: Path, files: dict[str, str], cfg: dict | None = None) -> list[dict]:
    code, text, _ = run(tmp_path, files, cfg, ["--json"])
    assert code == 0
    return json.loads(text)["newViolations"]


def rules_of(found: list[dict]) -> set[str]:
    return {v["rule"] for v in found}


def test_a1_refinery_to_kernel_relative_and_flow_to_refinery_by_package(tmp_path):
    found = violations(tmp_path, {
        "EXTENSIONS/CVF_REFINERY/src/a.ts": "import { x } from '../../CVF_TRUTH_KERNEL/src/k';\n",
        "EXTENSIONS/CVF_TRUTH_FLOW/src/f.ts": "import { r } from 'cvf-refinery';\nimport { k } from 'cvf-truth-kernel';\n",
        "EXTENSIONS/CVF_REFINERY/package.json": pkg("cvf-refinery"),
        "EXTENSIONS/CVF_TRUTH_KERNEL/package.json": pkg("cvf-truth-kernel"),
    })
    a1 = [(v["file"], v["line"]) for v in found if v["rule"] == "A1"]
    assert ("EXTENSIONS/CVF_REFINERY/src/a.ts", 1) in a1
    assert ("EXTENSIONS/CVF_TRUTH_FLOW/src/f.ts", 1) in a1
    assert ("EXTENSIONS/CVF_TRUTH_FLOW/src/f.ts", 2) not in a1  # Flow -> Kernel is allowed


def test_a1_ignores_tests(tmp_path):
    found = violations(tmp_path, {
        "EXTENSIONS/CVF_REFINERY/tests/a.test.ts": "import { x } from '../../CVF_TRUTH_KERNEL/src/k';\n",
        "EXTENSIONS/CVF_TRUTH_KERNEL/src/k.ts": "export const k = 1;\n",
    })
    assert "A1" not in rules_of(found)


def test_a2_frozen_folders_via_relative_and_package_name(tmp_path):
    found = violations(tmp_path, {
        "EXTENSIONS/CVF_X/src/a.ts": "import a from '../../../v1.0/core';\nexport * from '../../../ECOSYSTEM/doctrine/d';\n",
        "EXTENSIONS/CVF_Y/src/b.ts": "const t = require('cvf-toolkit');\nconst e = import('../../examples/s');\n",
        "EXTENSIONS/CVF_TOOLKIT_REFERENCE/package.json": pkg("cvf-toolkit"),
        "EXTENSIONS/examples/s.ts": "export const s = 1;\n",
    })
    got = {(v["file"].split("/")[1], v["line"]) for v in found if v["rule"] == "A2"}
    assert got == {("CVF_X", 1), ("CVF_X", 2), ("CVF_Y", 1), ("CVF_Y", 2)}


def test_a2_frozen_folder_importing_itself_is_not_flagged(tmp_path):
    found = violations(tmp_path, {
        "EXTENSIONS/examples/a/x.ts": "import b from '../b';\n",
        "EXTENSIONS/examples/b.ts": "export default 1;\n",
    })
    assert "A2" not in rules_of(found)


def test_a3_governance_compat_forbidden_registries_allowed(tmp_path):
    found = violations(tmp_path, {
        "EXTENSIONS/CVF_X/src/a.ts": "import c from '../../../governance/compat/check';\n",
        "EXTENSIONS/CVF_X/src/b.ts": "import r from '../../../governance/registries/r.json';\n",
        "EXTENSIONS/CVF_X/tests/c.test.ts": "import c from '../../../governance/compat/check';\n",
        "EXTENSIONS/CVF_X/tools/p.py": "import os\nfrom governance.compat.guard import g\n",
    })
    got = sorted((v["file"].split("/")[-1], v["line"]) for v in found if v["rule"] == "A3")
    assert got == [("a.ts", 1), ("c.test.ts", 1), ("p.py", 2)]


def test_a4_guard_contract_source_only_and_exemption(tmp_path):
    files = {
        "EXTENSIONS/CVF_GUARD_CONTRACT/src/g.ts": "import m from '../../CVF_MODEL_GATEWAY/src/m';\nimport l from './local';\n",
        GUARD_TEST: "import m from '../../CVF_MODEL_GATEWAY/src/m';\n",
        "EXTENSIONS/CVF_MODEL_GATEWAY/src/m.ts": "export const m = 1;\n",
    }
    found = violations(tmp_path, files)
    assert [(v["file"], v["line"]) for v in found if v["rule"] == "A4"] == [
        ("EXTENSIONS/CVF_GUARD_CONTRACT/src/g.ts", 1)
    ]
    cfg = base_config()
    cfg["rules"]["A4"]["sourceRoot"] = "EXTENSIONS/CVF_GUARD_CONTRACT"  # widened scope, test file exempted
    cfg["exemptions"] = [{"rule": "A4", "path": GUARD_TEST}]
    again = violations(tmp_path / "again", files, cfg)
    assert GUARD_TEST not in {v["file"] for v in again if v["rule"] == "A4"}
    assert "EXTENSIONS/CVF_GUARD_CONTRACT/src/g.ts" in {v["file"] for v in again if v["rule"] == "A4"}


def test_exemption_suppresses_other_rules_by_file(tmp_path):
    cfg = base_config()
    cfg["exemptions"] = [{"rule": "A2", "path": "EXTENSIONS/CVF_X/src/a.ts"}]
    found = violations(tmp_path, {"EXTENSIONS/CVF_X/src/a.ts": "import a from '../../../v1.1/x';\n"}, cfg)
    assert found == []


C1_FILES = {
    "EXTENSIONS/CVF_A/src/a.ts": "import { b } from '../../CVF_B/src/b';\n",
    "EXTENSIONS/CVF_A/tests/a.test.ts": "import { b } from '../../CVF_B/src/b';\n",
    "EXTENSIONS/CVF_B/src/b.ts": "export const b = 1;\n",
}


def accepted_config(tmp_path: Path, files: dict[str, str]) -> dict:
    code, _, cfg_path = run(tmp_path, files, extra=["--write-baseline", W.ACCEPT_FLAG])
    assert code == 0
    return json.loads(cfg_path.read_text(encoding="utf-8"))


def test_c1_baseline_counts_do_not_warn_and_increase_warns(tmp_path):
    cfg = accepted_config(tmp_path, C1_FILES)
    assert cfg["baseline"]["C1"]["pairs"] == {"CVF_A->CVF_B": {"source": 1, "test": 1}}
    assert violations(tmp_path / "same", C1_FILES, cfg) == []
    grown = dict(C1_FILES, **{"EXTENSIONS/CVF_A/src/more.ts": "export { b } from '../../CVF_B/src/b';\n"})
    found = violations(tmp_path / "grown", grown, cfg)
    assert rules_of(found) == {"C1"}
    assert any(v["file"].endswith("more.ts") for v in found)
    shrunk = {k: v for k, v in C1_FILES.items() if "tests" not in k}
    assert violations(tmp_path / "shrunk", shrunk, cfg) == []


def test_c1_new_pair_and_new_test_import_warn_but_package_import_does_not(tmp_path):
    cfg = accepted_config(tmp_path, C1_FILES)
    files = dict(C1_FILES, **{
        "EXTENSIONS/CVF_C/src/c.ts": "import { b } from '../../CVF_B/src/b';\n",
        "EXTENSIONS/CVF_B/package.json": pkg("cvf-b"),
        "EXTENSIONS/CVF_D/src/d.ts": "import { b } from 'cvf-b';\n",
    })
    found = violations(tmp_path / "new", files, cfg)
    assert {v["file"] for v in found if v["rule"] == "C1"} == {"EXTENSIONS/CVF_C/src/c.ts"}
    more_tests = dict(C1_FILES, **{"EXTENSIONS/CVF_A/tests/b.test.ts": "import { b } from '../../CVF_B/src/b';\n"})
    assert rules_of(violations(tmp_path / "t", more_tests, cfg)) == {"C1"}


CYCLE = {
    "EXTENSIONS/CVF_A/src/a.ts": "import { b } from '../../CVF_B/src/b';\n",
    "EXTENSIONS/CVF_B/src/b.ts": "import { a } from 'cvf-a';\n",
    "EXTENSIONS/CVF_A/package.json": pkg("cvf-a"),
}


def test_b3_baseline_cycle_is_kept_but_new_pair_in_cycle_warns(tmp_path):
    cfg = accepted_config(tmp_path, CYCLE)
    assert cfg["baseline"]["B3"]["cyclePairs"] == ["CVF_A->CVF_B", "CVF_B->CVF_A"]
    assert "B3" not in rules_of(violations(tmp_path / "same", CYCLE, cfg))
    enlarged = dict(CYCLE, **{
        "EXTENSIONS/CVF_B/src/c.ts": "import { c } from '../../CVF_C/src/c';\n",
        "EXTENSIONS/CVF_C/src/c.ts": "import { a } from '../../CVF_A/src/a';\n",
    })
    found = [v for v in violations(tmp_path / "big", enlarged, cfg) if v["rule"] == "B3"]
    assert found and all("CVF_C" in v["message"] for v in found)


def test_b3_new_cycle_from_acyclic_baseline_and_test_only_edges_ignored(tmp_path):
    chain = {
        "EXTENSIONS/CVF_A/src/a.ts": "import { b } from '../../CVF_B/src/b';\n",
        "EXTENSIONS/CVF_B/src/b.ts": "export const b = 1;\n",
    }
    cfg = accepted_config(tmp_path, chain)
    assert cfg["baseline"]["B3"] == {"members": [], "cyclePairs": []}
    back_in_test = dict(chain, **{"EXTENSIONS/CVF_B/tests/b.test.ts": "import { a } from '../../CVF_A/src/a';\n"})
    assert "B3" not in rules_of(violations(tmp_path / "t", back_in_test, cfg))
    back_in_src = dict(chain, **{"EXTENSIONS/CVF_B/src/back.ts": "import { a } from '../../CVF_A/src/a';\n"})
    found = [v for v in violations(tmp_path / "s", back_in_src, cfg) if v["rule"] == "B3"]
    assert {v["file"].split("/")[1] for v in found} == {"CVF_A", "CVF_B"}


def test_exit_codes_and_bad_config(tmp_path):
    code, text, _ = run(tmp_path, {"EXTENSIONS/CVF_X/src/a.ts": "import a from '../../../v1.0/x';\n"})
    assert code == 0 and "A2=1" in text  # findings stay advisory
    repo = tmp_path / "repo"
    missing = io.StringIO()
    with contextlib.redirect_stdout(missing):
        assert W.main(["--repo", str(repo), "--config", str(tmp_path / "nope.json")]) == 2
    bad = tmp_path / "bad.json"
    bad.write_text("{not json", encoding="utf-8")
    with contextlib.redirect_stdout(missing):
        assert W.main(["--repo", str(repo), "--config", str(bad)]) == 2
        no_base = tmp_path / "nobase.json"
        no_base.write_text(json.dumps({"rules": {}}), encoding="utf-8")
        assert W.main(["--repo", str(repo), "--config", str(no_base)]) == 2


def test_write_baseline_refuses_without_accept_flag_and_changes_nothing(tmp_path):
    cfg = base_config()
    code, text, cfg_path = run(tmp_path, C1_FILES, cfg, ["--write-baseline"])
    assert code == 2 and "--i-understand" in text
    assert json.loads(cfg_path.read_text(encoding="utf-8")) == cfg


def test_json_shape(tmp_path):
    code, text, _ = run(tmp_path, C1_FILES, None, ["--json"])
    data = json.loads(text)
    assert code == 0
    assert set(data) == {"mode", "counts", "newViolations", "totals", "scopeLimits"}
    assert set(data["counts"]) == {"A1", "A2", "A3", "A4", "B3", "C1"}
    assert data["mode"] == "advisory_never_blocks"
    assert data["totals"]["c1SourceImports"] == 1 and data["totals"]["c1TestImports"] == 1
    for v in data["newViolations"]:
        assert set(v) == {"rule", "file", "line", "import", "message"}


def test_ignored_dirs_and_comment_lines_are_not_scanned(tmp_path):
    found = violations(tmp_path, {
        "EXTENSIONS/CVF_X/node_modules/p/a.ts": "import a from '../../../../v1.0/x';\n",
        "EXTENSIONS/CVF_X/dist/a.js": "require('../../../v1.0/x');\n",
        "EXTENSIONS/CVF_X/src/b.ts": "// import a from '../../../v1.0/x';\n * from '../../../v1.0/y'\n",
    })
    assert found == []


PLANTED_A1 = {
    "EXTENSIONS/CVF_REFINERY/src/a.ts": "import { x } from '../../CVF_TRUTH_KERNEL/src/k';\n",
    "EXTENSIONS/CVF_TRUTH_KERNEL/src/k.ts": "export const k = 1;\n",
}


def exit_for(tmp_path: Path, cfg: dict, files: dict[str, str] | None = None) -> tuple[int, str]:
    code, text, _ = run(tmp_path, files if files is not None else PLANTED_A1, cfg)
    return code, text


def test_empty_baseline_is_config_error_and_rules_still_run_with_valid_baseline(tmp_path):
    cfg = base_config()
    cfg["baseline"] = {}
    code, text = exit_for(tmp_path / "empty", cfg)
    assert code == 2 and "baseline" in text
    assert "A1" in rules_of(violations(tmp_path / "ok", PLANTED_A1))  # A1 never muted
    for broken in ({"C1": {"pairs": {}}}, {"B3": {"members": [], "cyclePairs": []}},
                   {"C1": {}, "B3": {"members": [], "cyclePairs": []}}, {"C1": {"pairs": {}}, "B3": {}}):
        cfg = base_config()
        cfg["baseline"] = broken
        assert exit_for(tmp_path / f"b{len(str(broken))}", cfg)[0] == 2


def test_write_baseline_works_without_existing_baseline(tmp_path):
    cfg = base_config()
    del cfg["baseline"]
    repo = tmp_path / "repo"
    put(repo, C1_FILES)
    cfg_path = tmp_path / "cfg.json"
    cfg_path.write_text(json.dumps(cfg), encoding="utf-8")
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = W.main(["--repo", str(repo), "--config", str(cfg_path), "--write-baseline", W.ACCEPT_FLAG])
    assert code == 0
    assert json.loads(cfg_path.read_text(encoding="utf-8"))["baseline"]["C1"]["pairs"]


def test_wrong_config_types_exit_2_without_traceback(tmp_path):
    cases = []
    for mutate in (
        lambda c: c["rules"].update(A1=[]),
        lambda c: c["rules"]["A1"].update(forbidden=["CVF_X"]),
        lambda c: c["rules"]["A2"].update(frozenPaths="v1.0"),
        lambda c: c["rules"]["A3"].update(forbiddenPrefixes=[1]),
        lambda c: c["rules"]["A4"].update(sourceRoot=5),
        lambda c: c.update(exemptions="none"),
        lambda c: c.update(baseline=[]),
        lambda c: c["baseline"]["C1"]["pairs"].update({"CVF_A->CVF_B": 3}),
        lambda c: c["baseline"]["C1"]["pairs"].update({"CVF_A->CVF_B": {"source": "1", "test": 0}}),
        lambda c: c["baseline"]["C1"]["pairs"].update({"CVF_A->CVF_B": {"source": 1.5, "test": 0}}),
        lambda c: c["baseline"]["B3"].update(cyclePairs="x"),
        lambda c: c.update(rules=[]),
    ):
        cfg = base_config()
        mutate(cfg)
        cases.append(cfg)
    for number, cfg in enumerate(cases):
        code, text = exit_for(tmp_path / f"c{number}", cfg, C1_FILES)
        assert code == 2, (number, text)
        assert "Traceback" not in text and text.startswith("ERROR:")


def test_unexpected_failure_is_caught_and_returns_2(tmp_path, monkeypatch):
    def boom(*_args, **_kwargs):
        raise RuntimeError("disk exploded")

    monkeypatch.setattr(W, "scan_edges", boom)
    code, text, _ = run(tmp_path, C1_FILES)
    assert code == 2 and "disk exploded" in text and "Traceback" not in text


def git_in(repo: Path, *args: str) -> None:
    import subprocess
    subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid",
                    "-c", "commit.gpgsign=false", *args], cwd=repo, check=True, capture_output=True)


def test_c1_growth_lists_new_or_changed_files_first_when_git_is_available(tmp_path):
    cfg = accepted_config(tmp_path, C1_FILES)
    repo = tmp_path / "again" / "repo"
    put(repo, C1_FILES)
    git_in(repo, "init", "-q")
    git_in(repo, "add", "-A")
    git_in(repo, "commit", "-q", "-m", "base")
    put(repo, {"EXTENSIONS/CVF_A/src/zzz_new.ts": "import { b } from '../../CVF_B/src/b';\n"})
    cfg_path = tmp_path / "again" / "cfg.json"
    cfg_path.write_text(json.dumps(cfg), encoding="utf-8")
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        assert W.main(["--repo", str(repo), "--config", str(cfg_path), "--json"]) == 0
    found = [v for v in json.loads(out.getvalue())["newViolations"] if v["rule"] == "C1"]
    assert found[0]["file"] == "EXTENSIONS/CVF_A/src/zzz_new.ts"  # sorted order would put a.ts first
    assert "new or changed file" in found[0]["message"]
    assert W.changed_files(tmp_path / "not-a-repo-dir-that-exists-nowhere") is None


def test_owner_summary_line_is_vietnamese_with_diacritics(tmp_path):
    code, clean, _ = run(tmp_path / "clean", {"EXTENSIONS/CVF_A/src/a.ts": "export const a = 1;\n"})
    assert code == 0 and "Tóm tắt cho chủ sở hữu: không có vi phạm ranh giới kiến trúc mới." in clean
    _, dirty, _ = run(tmp_path / "dirty", PLANTED_A1)
    assert "vi phạm mới, xem danh sách trên" in dirty and "Tóm tắt cho chủ sở hữu: có 2 " in dirty
    assert "tsconfig path aliases are not resolved" in clean and "sys.path tricks" in clean


def test_real_repo_smoke_runs_and_has_shape():
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = W.main(["--json"])
    data = json.loads(out.getvalue())
    assert code == 0
    assert set(data["counts"]) == {"A1", "A2", "A3", "A4", "B3", "C1"}
    assert data["totals"]["filesScanned"] > 100
