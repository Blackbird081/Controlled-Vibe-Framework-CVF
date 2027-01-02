#!/usr/bin/env python3
from __future__ import annotations

import importlib.util
import json
import sys
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


MODULE_PATH = Path(__file__).resolve().with_name("check_governed_file_size.py")
sys.path.insert(0, str(MODULE_PATH.parent))
SPEC = importlib.util.spec_from_file_location("check_governed_file_size", MODULE_PATH)
if SPEC is None or SPEC.loader is None:
    raise RuntimeError(f"Unable to load module from {MODULE_PATH}")
MODULE = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = MODULE
SPEC.loader.exec_module(MODULE)


class GovernedFileSizeTests(unittest.TestCase):
    def test_head_counts_real_git_blobs_without_windows_locale_decoding(self) -> None:
        real_run = subprocess.run
        with tempfile.TemporaryDirectory() as directory:
            repo = Path(directory)
            cases = {"unicode.md": ("\u1ec1\n\u1ebf\n".encode("utf-8"), 2),
                     "crlf.md": ("\u1ec1\r\nend\r\n".encode("utf-8"), 2),
                     "cr.md": ("\u1ec1\rend\r".encode("utf-8"), 2),
                     "unterminated.md": ("\u1ec1".encode("utf-8"), 1),
                     "empty.md": (b"", 0)}
            real_run(["git", "init", "-q"], cwd=repo, check=True, capture_output=True)
            real_run(["git", "config", "core.autocrlf", "false"], cwd=repo, check=True)
            for name, (payload, _) in cases.items():
                (repo / name).write_bytes(payload)
            real_run(["git", "add", "--", *cases], cwd=repo, check=True)
            real_run(["git", "-c", "user.name=CVF Synthetic Test", "-c", "user.email=cvf-test@example.invalid",
                      "commit", "-qm", "synthetic UTF-8 blobs"], cwd=repo, check=True, capture_output=True)

            def windows_locale(*args, **kwargs):
                if kwargs.get("text"):
                    kwargs["encoding"] = "cp1252"
                return real_run(*args, **kwargs)

            with patch.object(MODULE, "REPO_ROOT", repo), patch.object(MODULE.subprocess, "run", side_effect=windows_locale):
                for name, (_, expected) in cases.items():
                    with self.subTest(name=name):
                        self.assertEqual(MODULE._head_line_count(name), expected)
                self.assertIsNone(MODULE._head_line_count("missing.md"))

    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.repo_root = Path(self.temp_dir.name)
        self.registry = self.repo_root / "registry.json"
        self.registry.write_text(
            json.dumps(
                {
                    "thresholds": {
                        "active_markdown": {
                            "softThresholdLines": 90,
                            "hardThresholdLines": 120,
                        },
                        "general_source": {
                            "softThresholdLines": 90,
                            "hardThresholdLines": 120,
                        },
                        "test_code": {
                            "softThresholdLines": 90,
                            "hardThresholdLines": 120,
                        },
                    },
                    "nearHardRotationMarginLines": 5,
                    "nearHardMinShrinkLines": 10,
                    "nearHardMaxCompressedStatementLines": 0,
                    "proactiveOwnerSurfaces": [],
                    "exceptions": [],
                }
            ),
            encoding="utf-8",
        )

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def _write_lines(self, rel_path: str, line_count: int) -> Path:
        path = self.repo_root / rel_path
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("\n".join(f"line {index}" for index in range(line_count)) + "\n", encoding="utf-8")
        return path

    def _write_source_with_compression(self, rel_path: str, line_count: int) -> Path:
        path = self._write_lines(rel_path, line_count)
        lines = path.read_text(encoding="utf-8").splitlines()
        lines[-1] = "const first = 1; const second = 2;"
        path.write_text("\n".join(lines) + "\n", encoding="utf-8")
        return path

    def _report_for(self, changed: dict[str, set[str]], previous_lines: int | None = None) -> dict:
        files = [path for path in self.repo_root.rglob("*") if path.is_file() and path.name != "registry.json"]
        with patch.object(MODULE, "REPO_ROOT", self.repo_root), patch.object(
            MODULE, "git_paths", side_effect=[[], [p.relative_to(self.repo_root).as_posix() for p in files]]
        ), patch.object(MODULE, "_worktree_changed_files", return_value=changed), patch.object(
            MODULE, "_head_line_count", return_value=previous_lines
        ):
            return MODULE.build_report(self.registry)

    def test_untracked_paths_are_read_once_per_report_and_refreshed(self) -> None:
        path = "CVF_SESSION_MEMORY.md"
        self._write_lines(path, 121)
        with patch.object(MODULE, "REPO_ROOT", self.repo_root), \
                patch.object(MODULE, "git_name_status", return_value=[]), \
                patch.object(MODULE, "git_paths", side_effect=[[], [], [path], []]) as files:
            first = MODULE.build_report(self.registry)
            second = MODULE.build_report(self.registry)
        self.assertEqual(first["changedFileCount"], 0)
        self.assertEqual(second["changedFileCount"], 1)
        self.assertFalse(second["compliant"])
        self.assertEqual(second["violations"][0]["path"], path)
        self.assertEqual([c.args[1] for c in files.call_args_list],
                         [["ls-files", "--others", "--exclude-standard"], ["ls-files"]] * 2)

    def test_untracked_query_failure_cannot_produce_a_clean_report(self) -> None:
        with patch.object(MODULE, "REPO_ROOT", self.repo_root), \
                patch.object(MODULE, "git_paths", side_effect=RuntimeError("git ls-files failed")):
            with self.assertRaisesRegex(RuntimeError, "git ls-files failed"):
                MODULE.build_report(self.registry)

    def test_incomplete_diff_cannot_produce_a_clean_report(self) -> None:
        with patch.object(MODULE, "REPO_ROOT", self.repo_root), patch.object(
            MODULE, "git_paths", return_value=[]
        ), patch.object(MODULE, "git_name_status", side_effect=[[], RuntimeError("git diff failed")]):
            with self.assertRaisesRegex(RuntimeError, "git diff failed"):
                MODULE.build_report(self.registry)

    def test_real_git_paths_soft_hard_and_staged_rename(self) -> None:
        def git(*args):
            subprocess.run(["git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid", *args],
                           cwd=self.repo_root, check=True, capture_output=True)

        git("init", "-q")
        git("config", "core.quotePath", "true")
        git("config", "core.autocrlf", "false")
        soft = "docs/ R\u00e0 so\u00e1t.md"
        hard = "docs/\u0110\u00e1nh gi\u00e1.md"
        new = "docs/\u0110\u1ed5i t\u00ean.md"
        self._write_lines(soft, 901)
        git("add", "--", soft)
        git("commit", "-qm", "base")
        self._write_lines(hard, 1201)
        self._write_lines("docs/archive/\u0110\u00e3 xong.md", 1201)
        registry = json.loads(self.registry.read_text(encoding="utf-8"))
        registry["thresholds"]["active_markdown"].update(softThresholdLines=900, hardThresholdLines=1200)
        self.registry.write_text(json.dumps(registry), encoding="utf-8")
        with patch.object(MODULE, "REPO_ROOT", self.repo_root):
            def check_report(warn, block):
                report = MODULE.build_report(self.registry)
                self.assertEqual({r["path"] for r in report["files"]}, {warn, block})
                self.assertEqual([r["path"] for r in report["advisories"]], [warn])
                self.assertEqual([r["path"] for r in report["violations"]], [block])
                self.assertEqual(report["violations"][0]["type"], "hard_threshold_exceeded_without_exception")

            check_report(soft, hard)
            git("mv", "--", soft, new)
            git("add", "--", hard)
            check_report(new, hard)
            git("commit", "-qm", "renamed")
            check_report(new, hard)
            (self.repo_root / hard).unlink()
            self._write_lines(new, 1199)
            for staged in (False, True):
                if staged:
                    git("add", "--", new)
                report = MODULE.build_report(self.registry)
                self.assertEqual([(r["path"], r["type"]) for r in report["violations"]],
                                 [(new, "near_hard_threshold_touched_without_rotation")])

    def test_near_hard_touched_without_rotation_fails(self) -> None:
        self._write_lines("CVF_SESSION_MEMORY.md", 118)

        report = self._report_for({"CVF_SESSION_MEMORY.md": {"M"}}, previous_lines=119)

        self.assertFalse(report["compliant"])
        self.assertEqual(report["violations"][0]["type"], "near_hard_threshold_touched_without_rotation")

    def test_near_hard_touched_with_archive_rotation_passes(self) -> None:
        self._write_lines("CVF_SESSION_MEMORY.md", 118)
        self._write_lines("CVF_SESSION/handoffs/archive/CVF_SESSION_MEMORY_PRE_ROTATION_ARCHIVE_TEST.md", 118)

        report = self._report_for(
            {
                "CVF_SESSION_MEMORY.md": {"M"},
                "CVF_SESSION/handoffs/archive/CVF_SESSION_MEMORY_PRE_ROTATION_ARCHIVE_TEST.md": {"A"},
            },
            previous_lines=119,
        )

        self.assertTrue(report["compliant"])

    def test_near_hard_touched_with_meaningful_shrink_passes(self) -> None:
        self._write_lines("docs/reference/LONG_ACTIVE_DOC.md", 118)

        report = self._report_for({"docs/reference/LONG_ACTIVE_DOC.md": {"M"}}, previous_lines=140)

        self.assertTrue(report["compliant"])

    def test_near_hard_source_with_statement_compression_fails(self) -> None:
        self._write_source_with_compression("src/app/api/execute/route.ts", 118)

        report = self._report_for({"src/app/api/execute/route.ts": {"M"}}, previous_lines=119)

        self.assertFalse(report["compliant"])
        self.assertEqual(report["violations"][0]["type"], "near_hard_statement_compression")

    def test_added_test_file_is_not_rotation_evidence_for_source_file(self) -> None:
        self._write_lines("src/app/api/execute/route.ts", 118)
        self._write_lines("src/app/api/execute/route.some-feature.test.ts", 10)

        report = self._report_for(
            {
                "src/app/api/execute/route.ts": {"M"},
                "src/app/api/execute/route.some-feature.test.ts": {"A"},
            },
            previous_lines=119,
        )

        self.assertFalse(report["compliant"])
        self.assertEqual(report["violations"][0]["type"], "near_hard_threshold_touched_without_rotation")

    def test_added_source_file_is_rotation_evidence_for_source_file(self) -> None:
        self._write_lines("src/app/api/execute/route.ts", 118)
        self._write_lines("src/app/api/execute/route-response-readouts.ts", 20)

        report = self._report_for(
            {
                "src/app/api/execute/route.ts": {"M"},
                "src/app/api/execute/route-response-readouts.ts": {"A"},
            },
            previous_lines=119,
        )

        self.assertTrue(report["compliant"])

    def test_adjacent_domain_source_change_requires_near_hard_owner_rotation(self) -> None:
        registry = json.loads(self.registry.read_text(encoding="utf-8"))
        registry["proactiveOwnerSurfaces"] = [
            {
                "path": "src/index.ts",
                "status": "ACTIVE",
                "domainPrefixes": ["src/"],
                "rationale": "test owner",
            }
        ]
        self.registry.write_text(json.dumps(registry), encoding="utf-8")
        self._write_lines("src/index.ts", 118)
        self._write_lines("src/new-feature.ts", 10)

        report = self._report_for({"src/new-feature.ts": {"A"}}, previous_lines=119)

        self.assertFalse(report["compliant"])
        self.assertEqual(
            report["violations"][0]["type"],
            "near_hard_owner_surface_adjacent_change_without_rotation",
        )

    def test_adjacent_domain_markdown_change_requires_near_hard_owner_rotation_when_registered(self) -> None:
        registry = json.loads(self.registry.read_text(encoding="utf-8"))
        registry["proactiveOwnerSurfaces"] = [
            {
                "path": "docs/reference/CVF_AGENT_WORK_ORDER_TEMPLATE_2026-05-19.md",
                "status": "ACTIVE",
                "domainPrefixes": ["docs/reference/CVF_AGENT_WORK_ORDER_"],
                "domainFileClasses": ["active_markdown"],
                "rationale": "test markdown owner",
            }
        ]
        self.registry.write_text(json.dumps(registry), encoding="utf-8")
        self._write_lines("docs/reference/CVF_AGENT_WORK_ORDER_TEMPLATE_2026-05-19.md", 118)
        self._write_lines("docs/reference/CVF_AGENT_WORK_ORDER_ADDENDUM_TEST.md", 10)

        report = self._report_for(
            {"docs/reference/CVF_AGENT_WORK_ORDER_ADDENDUM_TEST.md": {"A"}},
            previous_lines=119,
        )

        self.assertFalse(report["compliant"])
        self.assertEqual(
            report["violations"][0]["type"],
            "near_hard_owner_surface_adjacent_change_without_rotation",
        )

    def test_adjacent_domain_markdown_change_passes_when_owner_is_rotated(self) -> None:
        registry = json.loads(self.registry.read_text(encoding="utf-8"))
        registry["proactiveOwnerSurfaces"] = [
            {
                "path": "docs/reference/CVF_AGENT_WORK_ORDER_TEMPLATE_2026-05-19.md",
                "status": "ACTIVE",
                "domainPrefixes": ["docs/reference/CVF_AGENT_WORK_ORDER_"],
                "domainFileClasses": ["active_markdown"],
                "rationale": "test markdown owner",
            }
        ]
        self.registry.write_text(json.dumps(registry), encoding="utf-8")
        self._write_lines("docs/reference/CVF_AGENT_WORK_ORDER_TEMPLATE_2026-05-19.md", 118)
        self._write_lines("docs/reference/CVF_AGENT_WORK_ORDER_ADDENDUM_TEST.md", 10)

        report = self._report_for(
            {
                "docs/reference/CVF_AGENT_WORK_ORDER_TEMPLATE_2026-05-19.md": {"M"},
                "docs/reference/CVF_AGENT_WORK_ORDER_ADDENDUM_TEST.md": {"A"},
            },
            previous_lines=119,
        )

        self.assertTrue(report["compliant"])


if __name__ == "__main__":
    unittest.main()
