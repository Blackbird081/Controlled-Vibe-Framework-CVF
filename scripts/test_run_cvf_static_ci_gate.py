from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run_cvf_static_ci_gate as static_gate


class PublicWorkflowOrchestrationTests(unittest.TestCase):
    def write_workflows(self, root: Path) -> None:
        for relative_path, fragments in static_gate.PUBLIC_WORKFLOW_REQUIREMENTS.items():
            path = root / relative_path
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("\n".join(fragments), encoding="utf-8")

    def test_accepts_complete_public_workflow_topology(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.write_workflows(root)
            with patch.object(static_gate, "REPO_ROOT", root):
                result = static_gate.check_public_workflow_orchestration()
        self.assertEqual(result.status, "PASS")

    def test_public_workflows_match_the_checked_in_package(self) -> None:
        result = static_gate.check_public_workflow_orchestration()
        self.assertEqual(result.status, "PASS", result.detail)

    def test_web_job_must_run_coverage_even_if_other_jobs_run_the_suite(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.write_workflows(root)
            web = root / ".github/workflows/cvf-web-ci.yml"
            for command in ("npm run test:run", "# npm run test:coverage", "npm run test:coverage || true"):
                with self.subTest(command=command), patch.object(static_gate, "REPO_ROOT", root):
                    web.write_text(f"npm run build\n{command}\n", encoding="utf-8")
                    result = static_gate.check_public_workflow_orchestration()
                    self.assertEqual(result.status, "FAIL")
                    self.assertTrue(any("test:coverage" in item for item in result.detail))

    def test_web_coverage_preserves_suite_and_exclusions(self) -> None:
        with tempfile.TemporaryDirectory() as directory, patch.object(static_gate, "CVF_WEB", Path(directory)):
            package = Path(directory) / "package.json"
            suite = 'vitest run --exclude "src/**/*.live.test.ts"'
            for command, valid in (
                (suite + " --coverage", True),
                (suite, False),
                (suite + " --coverage --coverage", False),
                ("vitest run --coverage", False),
                (suite + " --coverage src/only.test.ts", False),
            ):
                with self.subTest(command=command):
                    scripts = {"test:run": suite, "test:coverage": command}
                    package.write_text(json.dumps({"scripts": scripts}), encoding="utf-8")
                    self.assertEqual(not static_gate.web_coverage_violations("npm run test:coverage"), valid)

    def test_rejects_private_only_hook_marker(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.write_workflows(root)
            path = root / ".github/workflows/ci.yml"
            path.write_text(path.read_text(encoding="utf-8") + "\nrun_local_governance_hook_chain.py --hook pre-commit\n", encoding="utf-8")
            with patch.object(static_gate, "REPO_ROOT", root):
                result = static_gate.check_public_workflow_orchestration()
        self.assertEqual(result.status, "FAIL")
        self.assertTrue(any("private-only marker" in item for item in result.detail))

    def test_rejects_missing_public_runner_command(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.write_workflows(root)
            (root / ".github/workflows/cvf-static-ci.yml").write_text("name: stale\n", encoding="utf-8")
            with patch.object(static_gate, "REPO_ROOT", root):
                result = static_gate.check_public_workflow_orchestration()
        self.assertEqual(result.status, "FAIL")
        self.assertTrue(any("missing public command fragment" in item for item in result.detail))

    def test_docs_compatibility_forwards_public_profile(self) -> None:
        with patch.dict(static_gate.os.environ, {"BASE_SHA": "base-sha", "HEAD_SHA": "head-sha"}):
            with patch.object(static_gate, "run_cmd", return_value=(0, "", "")) as run:
                result = static_gate.check_docs_governance_compat()

        self.assertEqual(result.status, "PASS")
        command = run.call_args.args[0]
        self.assertIn("--profile", command)
        self.assertEqual(command[command.index("--profile") + 1], "public")
        self.assertEqual(command[command.index("--base") + 1], "base-sha")
        self.assertEqual(command[command.index("--head") + 1], "head-sha")


if __name__ == "__main__":
    unittest.main()
