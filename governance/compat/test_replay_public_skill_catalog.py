"""Offline public replay and drift tests using isolated copies of published inputs."""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOG = Path("docs/reference/agent_system_skills")
WEB = Path("EXTENSIONS/CVF_v1.6_AGENT_PLATFORM/cvf-web")
COMPAT = Path("governance/compat")
SCRIPT = COMPAT / "replay_public_skill_catalog.py"


@unittest.skipIf((ROOT / "CVF_SESSION/ACTIVE_SESSION_BOOTSTRAP_READ_MODEL.json").is_file(),
                 "Public replay requires the exported tree")
class PublicReplayTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory(prefix="cvf-catalog-")
        cls.addClassCleanup(tmp.cleanup)
        cls.root = Path(tmp.name)
        shutil.copytree(ROOT / CATALOG, cls.root / CATALOG)
        for path in (
            "AGENTS.md", "governance/toolkit/05_OPERATION/CVF_PUBLIC_CORE_AGENTS.md",
            COMPAT / "public_skill_queries.json", SCRIPT,
            COMPAT / "generate_assf_skill_index.py", COMPAT / "generate_skill_control_plane_inventory.py",
            COMPAT / "guard_binding_catalog.py", COMPAT / "run_assf_runtime_package_loader.py",
            COMPAT / "check_skill_truth_packets.py", COMPAT / "check_cvf_web_skill_control_plane_projection.py",
            WEB / "public/data/skills-index.json", WEB / "public/data/assf-skill-control-plane.json",
            WEB / "src/data/skill-template-map.json", WEB / "src/lib/server/jev-web-assf-roster.json",
        ):
            target = cls.root / path
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / path, target)

    def replay(self, expected, message):
        result = subprocess.run([sys.executable, "-B", str(SCRIPT)], cwd=self.root,
                                capture_output=True, encoding="utf-8", timeout=60)
        self.assertEqual(result.returncode, expected, result.stderr)
        self.assertIn(message, result.stdout + result.stderr)

    def change(self, relative, transform):
        path = self.root / relative
        original = path.read_bytes()
        self.addCleanup(path.write_bytes, original)
        updated = transform(original.decode("utf-8"))
        self.assertNotEqual(updated, original.decode("utf-8"))
        path.write_bytes(updated.encode("utf-8"))

    def test_replay_separates_history(self):
        self.replay(0, "Historical verification remains BLOCKED: 98 references to 8 unavailable sources")

    def test_changed_body_with_a_fresh_loader_receipt(self):
        self.change(CATALOG / "packages/cvf-engineering-api-interface-design/SKILL.md",
                    lambda text: text + "\nExtra line\n")
        self.replay(1, "Public catalog evidence changed")

    def test_replaced_reference_with_unchanged_count(self):
        self.change(CATALOG / "truth/packets/cvf-governance-worker-return-review.json",
                    lambda text: text.replace("SKILL_UAT_2026-09-27.md", "SKILL_UAT_OTHER.md"))
        self.replay(1, "Unverified source mapping changed")

    def test_wrong_roster_description_with_same_ids(self):
        def replace_title(text):
            data = json.loads(text)
            data["packages"][0]["title"] = "Incorrect package"
            return json.dumps(data)

        self.change(WEB / "src/lib/server/jev-web-assf-roster.json", replace_title)
        self.replay(1, "Jev metadata mismatch")


if __name__ == "__main__":
    unittest.main()
