"""Git filename regressions for the installed downstream gate and its scope resolver."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_downstream_gate_profile import ENV, LIB, REPO, Tmp, cli, codes, common, make_project, pins, write


ASCII_REVIEW = "docs/reviews/ Review notes.md"
UNICODE_REVIEW = "docs/reviews/ R\xe0 so\xe1t vi\u1ec7c.md"
SELF_REVIEW = "Risk: R2\nWorker: A\nReviewer: A\n"
INDEPENDENT_REVIEW = "Risk: R2\nWorker: A\nReviewer: B\n"


class GitPathTests(Tmp):
    def setUp(self) -> None:
        super().setUp()
        self.git("init", "-q", "-b", "main", "--template=")
        self.git("config", "core.quotePath", "true")

    def git(self, *args: str) -> bytes:
        result = subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", *args],
                                cwd=self.root, capture_output=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        return result.stdout

    def commit(self) -> str:
        self.git("add", "--all")
        self.git("commit", "-qm", "candidate")
        return self.git("rev-parse", "HEAD").decode("ascii").strip()

    def scope(self, base: str | None = None) -> common.CandidateRange:
        return common.resolve_candidates(self.root, base, None, base is not None)

    def install(self):
        make_project(self.root)
        result = cli(LIB / "cvf_downstream_gate_runner.py", self.root, "install", "--project-root", str(self.root),
                     "--core-root", str(REPO))
        self.assertEqual(result.returncode, 0, result.stdout)
        return self.root / "scripts/cvf_gates/cvf_downstream_gate_runner.py"

    def test_installed_automatic_matches_explicit_for_bad_and_good_reviews(self) -> None:
        runner = self.install()
        base = self.commit()
        for content, expected in ((SELF_REVIEW, 2), (INDEPENDENT_REVIEW, 0)):
            for name in (ASCII_REVIEW, UNICODE_REVIEW):
                write(self.root / name, content)
            for phase in ("reviewer-fast", "pr-ci"):
                args = ["run", "--phase", phase, "--no-receipt", "--json"]
                next_base = base
                if phase == "pr-ci":
                    next_base = self.commit()
                    self.assertEqual(self.git("status", "--porcelain"), b"")
                    args += ["--base", base, "--head", "HEAD", *pins(self.root)]
                for extra in ([], ["--packet", ASCII_REVIEW, "--packet", UNICODE_REVIEW]):
                    with self.subTest(phase=phase, expected=expected, explicit=bool(extra)):
                        result = cli(runner, self.root, *args, *extra)
                        self.assertEqual(result.returncode, expected, result.stdout)
                        payload = json.loads(result.stdout)
                        roles = next(r for r in payload["results"] if r["controlId"] == "CVF-DG-ROLE-01")
                        if expected:
                            self.assertEqual({(f["code"], f["locator"]) for f in roles["findings"]},
                                             {("SELF_REVIEW", name + "#Reviewer") for name in (ASCII_REVIEW, UNICODE_REVIEW)})
                        else:
                            self.assertEqual(roles["outcome"], "PASS")
                            self.assertIn(f"checked: {ASCII_REVIEW}, {UNICODE_REVIEW}", roles["notes"])
                base = next_base

    def test_redirected_text_reports_unicode_path_with_a_legacy_code_page(self) -> None:
        runner = self.install()
        write(self.root / UNICODE_REVIEW, SELF_REVIEW)
        result = subprocess.run([sys.executable, "-B", str(runner), "run", "--phase", "reviewer-fast", "--no-receipt"],
                                cwd=self.root, capture_output=True, env={**ENV, "PYTHONIOENCODING": "cp1252"})
        self.assertEqual(result.returncode, 2, result.stdout)
        self.assertIn(f"SELF_REVIEW @ {UNICODE_REVIEW}#Reviewer", result.stdout.decode("utf-8"))

    def test_rename_copy_deletion_and_restoration_across_layers(self) -> None:
        vanished = "docs/reviews/ h\u1ed3 s\u01a1 x\xf3a.md"
        renamed = "docs/reviews/ h\u1ed3 s\u01a1 \u0111\u1ed5i t\xean.md"
        copied = "docs/reviews/ h\u1ed3 s\u01a1 sao ch\xe9p.md"
        write(self.root / UNICODE_REVIEW, INDEPENDENT_REVIEW)
        write(self.root / vanished, SELF_REVIEW)
        base = self.commit()
        self.git("mv", "--", UNICODE_REVIEW, renamed)
        self.git("rm", "-q", "--", vanished)
        raw = self.git("diff", "--cached", "--find-renames", "--name-status", "-z")
        self.assertIn(b"R100\0" + UNICODE_REVIEW.encode("utf-8") + b"\0" + renamed.encode("utf-8") + b"\0", raw)
        result = self.scope()
        self.assertFalse(result.findings)
        self.assertEqual(result.paths, [renamed])
        self.assertEqual(result.deleted, sorted([UNICODE_REVIEW, vanished]))
        after_rename = self.commit()
        result = self.scope(base)
        self.assertFalse(result.findings)
        self.assertEqual(result.paths, [renamed])
        self.assertEqual(result.deleted, sorted([UNICODE_REVIEW, vanished]))

        write(self.root / copied, INDEPENDENT_REVIEW)
        write(self.root / renamed, SELF_REVIEW)
        self.git("add", "--", copied, renamed)
        raw = self.git("diff", "--cached", "--find-copies", "--name-status", "-z")
        self.assertIn(b"C100\0" + renamed.encode("utf-8") + b"\0" + copied.encode("utf-8") + b"\0", raw)
        (self.root / renamed).unlink()
        write(self.root / vanished, INDEPENDENT_REVIEW)
        result = self.scope(after_rename)
        self.assertFalse(result.findings)
        self.assertEqual(result.paths, sorted([copied, vanished]))
        self.assertEqual(result.deleted, [renamed])

    def test_unborn_head_includes_staged_and_untracked_paths(self) -> None:
        write(self.root / UNICODE_REVIEW, SELF_REVIEW)
        self.git("add", "--", UNICODE_REVIEW)
        write(self.root / ASCII_REVIEW, SELF_REVIEW)
        result = self.scope()
        self.assertFalse(result.findings)
        self.assertEqual(result.mode, "WORKTREE_SCOPE")
        self.assertIsNone(result.head)
        self.assertEqual(result.paths, sorted([ASCII_REVIEW, UNICODE_REVIEW]))

    def test_unreadable_index_fails_the_installed_range_control(self) -> None:
        runner = self.install()
        self.commit()
        write(self.root / UNICODE_REVIEW, SELF_REVIEW)
        (self.root / ".git/index").write_bytes(b"corrupt index")
        result = cli(runner, self.root, "run", "--phase", "reviewer-fast", "--no-receipt", "--json")
        self.assertEqual(result.returncode, 2, result.stdout)
        self.assertIn("RANGE_REFUSED", result.stdout)
        self.assertIn("RANGE_DIFF_FAILED", result.stdout)

    def test_bootstrap_checks_explicit_packet_and_refuses_incomplete_discovery(self) -> None:
        from test_workspace_activation import ActivationTests

        # Use an installed bundle with a valid activation receipt so no unrelated
        # failure can hide a false PASS, including when no packet is named.
        case = ActivationTests()
        self.addCleanup(case.doCleanups)
        case.setUp()
        case.commit_core(case.root)
        runner = case.root / "scripts/cvf_gates/cvf_downstream_gate_runner.py"
        packet = "docs/roadmaps/plan.md"
        case.put(packet, "# Missing coverage block\n")
        for corrupt in (False, True):
            if corrupt:
                (case.root / ".git/index").write_bytes(b"corrupt index")
            for extra in ([], ["--packet", packet]):
                with self.subTest(corrupt=corrupt, explicit=bool(extra)):
                    result = cli(runner, case.root, "run", "--phase", "bootstrap", "--json", *extra)
                    self.assertEqual(result.returncode, 2, result.stdout)
                    payload = json.loads(result.stdout)
                    failed = [r for r in payload["results"] if not r["ok"]]
                    self.assertEqual([r["controlId"] for r in failed], ["CVF-DG-COV-01"])
                    expected = {"RANGE_DIFF_FAILED"} if corrupt else set()
                    if not corrupt or extra:
                        expected.add("COV_BLOCK_REQUIRED")
                    self.assertEqual({f["code"] for f in failed[0]["findings"]}, expected)
                    receipt = case.root / case.profile["projectPaths"]["receiptDir"] / "bootstrap.json"
                    self.assertEqual(json.loads(receipt.read_bytes())["exitCode"], 2)

    def test_bad_git_records_and_failed_untracked_read_refuse_scope(self) -> None:
        real_git = common._git
        for command, returncode, raw, code in (
            ("diff", 0, b"M\tpath\n", "RANGE_PATHS_INVALID"),
            ("diff", 0, b"R100\0source\0", "RANGE_PATHS_INVALID"),
            ("diff", 0, b"C101\0source\0target\0", "RANGE_PATHS_INVALID"),
            ("diff", 0, b"X\0path\0", "RANGE_PATHS_INVALID"),
            ("ls-files", 0, b"name\xff\0", "RANGE_PATHS_INVALID"),
            ("ls-files", 0, b"name\0\0", "RANGE_PATHS_INVALID"),
            ("ls-files", 1, b"", "RANGE_UNTRACKED_FAILED"),
        ):
            with self.subTest(command=command, raw=raw):
                def git(root, *args):
                    if args[0] == command:
                        return subprocess.CompletedProcess(args, returncode, raw, b"")
                    return real_git(root, *args)

                with mock.patch.object(common, "_git", side_effect=git):
                    result = self.scope()
                self.assertEqual(codes(result), {code})
                self.assertEqual(result.disposition, "RANGE_REFUSED")

    @unittest.skipIf(os.name == "nt", "Git filenames with control characters or backslashes require POSIX")
    def test_posix_literal_whitespace_quotes_and_unsupported_backslash(self) -> None:
        names = ["docs/reviews/ \tline\r\nbreak\".md", " \t\n "]
        for path in names:
            write(self.root / path, SELF_REVIEW)
        for quote in ("true", "false"):
            self.git("config", "core.quotePath", quote)
            self.assertEqual(self.scope().paths, sorted(names))
        self.git("add", "--all")
        self.assertEqual(self.scope().paths, sorted(names))
        write(self.root / "docs/reviews/literal\\name.md", SELF_REVIEW)
        result = self.scope()
        self.assertEqual(codes(result), {"RANGE_PATHS_INVALID"})
        self.assertIn("unsupported project path", result.findings[0].message)


if __name__ == "__main__":
    unittest.main()
