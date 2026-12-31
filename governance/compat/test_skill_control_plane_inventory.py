"""Tests for Skill Control Plane inventory generation and drift checks."""

from __future__ import annotations

import hashlib
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from contextlib import redirect_stderr, redirect_stdout
from unittest.mock import patch

_HERE = Path(__file__).resolve().parent
if str(_HERE) not in sys.path:
    sys.path.insert(0, str(_HERE))

from generate_assf_skill_index import generate_index
import run_skill_control_plane_inventory as cli
from guard_binding_catalog import DOCS_DECLARED_JOBS
from generate_skill_control_plane_inventory import (
    _activation_decision,
    _phrase_hits,
    build_inventory,
    packages_in_lookup_scope,
    recommend_skills_for_spec,
    validate_inventory_matches_sources,
)


def _write_json(path: Path, payload: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def _entry(skill_id: str, *, cert: str = "NOT_STARTED", uat: str = "NOT_STARTED") -> dict[str, object]:
    return {
        "registryOrder": 1,
        "skillId": skill_id,
        "name": skill_id,
        "status": "CANDIDATE",
        "canonicalRoot": f"docs/reference/agent_system_skills/registry/entries/{skill_id}.json",
        "certificationState": cert,
        "uatState": uat,
        "internalAgentDisposition": "CANDIDATE",
        "externalCliMcpDisposition": "DEFERRED_WITH_REASON",
    }


def _web_payload(skill_id: str, *, cert: str = "CERTIFIED", uat: str = "PASSED") -> dict[str, object]:
    return {
        "categories": [
            {
                "id": "agent_system_skills",
                "name": "Agent System Skills",
                "skills": [
                    {
                        "id": skill_id,
                        "title": skill_id,
                        "domain": "Agent System Skills",
                        "path": f"docs/reference/agent_system_skills/registry/entries/{skill_id}.json",
                        "assfProjectionClass": "CERTIFIED_PACKAGE_PROJECTION",
                        "canonicalRoot": f"docs/reference/agent_system_skills/registry/entries/{skill_id}.json",
                        "certificationState": cert,
                        "uatState": uat,
                    }
                ],
            }
        ]
    }


def _package_entry(skill_id: str, *, status: str = "PROPOSED") -> dict[str, object]:
    entry = _entry(skill_id)
    entry["status"] = status
    entry["canonicalRoot"] = f"docs/reference/agent_system_skills/packages/{skill_id}/SKILL.md"
    return entry


def _package_source(skill_id: str, *, lifecycle: str = "PROPOSED") -> dict[str, object]:
    return {
        "skillId": skill_id,
        "lifecycleState": lifecycle,
    }


def _selection_profiles(*skill_ids: str) -> dict[str, object]:
    return {
        "schemaVersion": "skill-selection-profiles-v1",
        "profiles": [
            {
                "agentUseCases": ["harden auth"],
                "domainGroup": "engineering",
                "expectedOutputContribution": "Security hardening guidance.",
                "intendedUsers": ["worker"],
                "notRecommendedWhen": ["no security surface"],
                "outputGoals": ["security hardening"],
                "primaryDomain": "security-hardening",
                "recommendedWhen": ["spec mentions auth or secrets"],
                "secondaryDomains": ["risk-control"],
                "selectionKeywords": ["auth", "secrets", "security"],
                "selectionPriority": 80,
                "skillId": skill_id,
                "specSignals": ["threat model"],
            }
            for skill_id in skill_ids
        ],
    }


class GovernedLookupReceiptTests(unittest.TestCase):
    def _lookup(self, text: str) -> tuple[dict, str]:
        with tempfile.TemporaryDirectory() as tmp:
            receipt = Path(tmp) / "receipt.json"
            with redirect_stdout(io.StringIO()):
                self.assertEqual(cli.main(["--spec-text", text, "--json", "--top", "40", "--work-id", "FIXTURE-05",
                                           "--receipt-out", str(receipt)]), 0)
            saved = receipt.read_text(encoding="utf-8")
        return json.loads(saved), saved

    def test_every_suggestion_is_explained_even_for_a_domain_only_match(self):
        from check_cvf_skill_usage_receipt_trace import _valid_lookup_receipt

        inventory = build_inventory()
        domains = {domain.replace("-", " ") for record in inventory["records"]
                   for domain in [record["selection"]["primaryDomain"], *record["selection"]["secondaryDomains"]]
                   if domain}
        self.assertTrue(domains)
        domain_only = 0
        for domain in sorted(domains):
            rows = recommend_skills_for_spec(domain, inventory, top=40, explain=True)
            for row in rows:
                self.assertTrue(row["matchedKeywords"] or row["matchedSignals"] or row["matchedGoals"]
                                or row["matchedDomains"], (domain, row["skillId"]))
                domain_only += not (row["matchedKeywords"] or row["matchedSignals"] or row["matchedGoals"])
        self.assertGreater(domain_only, 0, "The corpus must still contain a domain-only match.")
        receipt, _ = self._lookup(sorted(domains)[0])
        self.assertEqual(receipt["outcome"], "MATCHES")
        self.assertTrue(_valid_lookup_receipt(receipt, "FIXTURE-05", False))
        self.assertEqual([r["skillId"] for r in receipt["reasons"]], [m["skillId"] for m in receipt["matches"]])

    def test_receipt_keeps_catalogue_phrases_and_never_the_request(self):
        inventory = build_inventory()
        catalogue = {phrase for record in inventory["records"] for key in
                     ("selectionKeywords", "specSignals", "outputGoals") for phrase in record["selection"][key]}
        catalogue |= {domain.replace("-", " ") for record in inventory["records"]
                      for domain in [record["selection"]["primaryDomain"] or "", *record["selection"]["secondaryDomains"]]}
        # A person and a project named like catalogue words, plus a made-up phone number.
        text = "Accessibility Nguyen goi 0900000123 ve du an Dashboard Zebrafish, bo cuc trang chu"
        receipt, saved = self._lookup(text)
        for private in ("Nguyen", "0900000123", "Zebrafish", "du an", text):
            self.assertNotIn(private.casefold(), saved.casefold())
        self.assertTrue(receipt["reasons"])
        for row in receipt["reasons"]:
            for kind in ("keywords", "signals", "goals", "domains"):
                self.assertLessEqual(set(row[kind]), catalogue)

    def test_request_mode_explains_matches_and_misses_without_the_request(self):
        from check_cvf_skill_usage_receipt_trace import _valid_lookup_receipt

        entry = next(e for e in json.loads(cli.INDEX_PATH.read_text(encoding="utf-8"))["skills"]
                     if e["skillId"] == "cvf-engineering-frontend-ui")
        selection = next(r for r in build_inventory()["records"] if r["skillId"] == entry["skillId"])["selection"]
        request = {"task": {"text": "", "taskClass": entry["taskClasses"][0], "role": entry["roles"][0],
                            "phase": entry["phases"][0], "surface": entry["surfaces"][0], "riskCeiling": "R3"},
                   "nativeDecision": {"suffices": False, "reason": "fixture"}}
        with tempfile.TemporaryDirectory() as tmp, \
                patch.object(cli, "_metadata_sources", side_effect=self._clean_sources(cli._metadata_sources)):
            for number, (text, outcome) in enumerate((
                (selection["selectionKeywords"][0], "MATCHES"),
                (selection["primaryDomain"].replace("-", " "), "MATCHES"),
                ("zqxj", "NO_MATCH"),
            )):
                request["task"]["text"] = text + " 0900000789 Zebrafish"
                source, out = Path(tmp) / f"{number}.json", Path(tmp) / f"{number}-receipt.json"
                source.write_text(json.dumps(request), encoding="utf-8")
                with redirect_stdout(io.StringIO()):
                    self.assertEqual(cli.main(["--orchestrator-request", str(source), "--json", "--work-id",
                                               "FIXTURE-05", "--receipt-out", str(out)]), 0, text)
                saved = out.read_text(encoding="utf-8")
                receipt = json.loads(saved)
                self.assertEqual(receipt["outcome"], outcome, text)
                self.assertTrue(_valid_lookup_receipt(receipt, "FIXTURE-05", False), text)
                self.assertEqual(len(receipt["reasons"]), len(receipt["matches"]))
                self.assertGreater(receipt["lookup"]["packagesConsidered"], 0)
                for private in ("0900000789", "Zebrafish"):
                    self.assertNotIn(private, saved)

    @staticmethod
    def _clean_sources(original):
        """The metadata reader refuses uncommitted files; the test must also run while the catalogue is edited."""
        real = subprocess.run

        def read(refs):
            def run(command, **options):
                if command[:3] == ["git", "status", "--porcelain"]:
                    return subprocess.CompletedProcess(command, 0, stdout="", stderr="")
                return real(command, **options)
            with patch.object(cli.subprocess, "run", side_effect=run):
                return original(refs)
        return read

    def test_validator_refuses_what_the_lookup_cannot_write(self):
        from check_cvf_skill_usage_receipt_trace import _valid_lookup_receipt

        match, _ = self._lookup("dashboard")
        miss, _ = self._lookup("zqxj")

        def accepted(source, change):
            receipt = json.loads(json.dumps(source))
            change(receipt)
            receipt.pop("receiptSha256")
            receipt["receiptSha256"] = hashlib.sha256(json.dumps(receipt, sort_keys=True).encode()).hexdigest()
            return _valid_lookup_receipt(receipt, "FIXTURE-05", False)

        self.assertTrue(accepted(match, lambda r: None))
        self.assertTrue(accepted(miss, lambda r: None))
        blank = {"keywords": [""], "signals": [], "goals": [], "domains": []}
        private = {**blank, "keywords": ["Nguyen Van Thu 0900000123"]}

        def older(receipt):
            receipt["schema"] = "cvf.assf-skill-lookup.v1"
            receipt["recordedAt"] = "2026-12-30T00:00:00+00:00"
            del receipt["reasons"], receipt["lookup"]

        for name, source, change in (
            ("blank phrase", match, lambda r: r["reasons"][0].update(blank)),
            ("request text as a phrase", match, lambda r: r["reasons"][0].update(private)),
            ("request text with an unknown commit", match,
             lambda r: (r["reasons"][0].update(private), r.update(head="0" * 40))),
            ("extra lookup field", match, lambda r: r["lookup"].update(request="Nguyen Van Thu")),
            ("no reasons", match, lambda r: r.update(reasons=[])),
            ("text match relabelled", match, lambda r: r["lookup"].update(mode="ORCHESTRATOR_REQUEST")),
            ("text match claimed as requested by ID", match, lambda r: r["reasons"][0].update(requestedById=True)),
            ("miss without a count", miss, lambda r: r["lookup"].update(packagesConsidered=None)),
            ("miss with a false scope", miss, lambda r: r["lookup"].update(scope="EVERYTHING")),
            ("new receipt in the old form", match, older),
        ):
            self.assertFalse(accepted(source, change), name)

    def test_no_match_names_the_scope_searched(self):
        text = "zqxj 0900000456 Tran Thi Khong Khop"
        receipt, saved = self._lookup(text)
        self.assertEqual(receipt["outcome"], "NO_MATCH")
        self.assertEqual(receipt["lookup"]["noMatchReason"], "NO_CATALOGUE_PHRASE_IN_REQUEST")
        self.assertEqual(receipt["lookup"]["packagesConsidered"], packages_in_lookup_scope(build_inventory()))
        self.assertGreater(receipt["lookup"]["packagesConsidered"], 0)
        for private in ("zqxj", "0900000456", "Khong Khop"):
            self.assertNotIn(private, saved)

    def test_active_list_holds_every_active_package_and_nothing_else(self):
        out = io.StringIO()
        with redirect_stdout(out):
            self.assertEqual(cli.main(["--list-active"]), 0)
        rows = json.loads(out.getvalue())
        active = {r["skillId"] for r in build_inventory()["records"] if r["registry"]["status"] == "ACTIVE"}
        self.assertTrue(active)
        self.assertEqual({row["skillId"] for row in rows}, active)
        for row in rows:
            self.assertEqual(set(row), {"skillId", "purpose", "useWhen", "doNotUseWhen"})
            self.assertTrue(all(isinstance(v, str) and v.strip() for v in row.values()), row["skillId"])
        with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            cli.main(["--list-active", "--json"])

    def test_listing_leaves_no_compiled_files_behind(self):
        script = Path(cli.__file__).resolve()
        with tempfile.TemporaryDirectory() as tmp:
            # Compiled files that would land beside the tools are redirected here, so an
            # earlier run cannot hide a new one.
            done = subprocess.run([sys.executable, "-X", "pycache_prefix=" + tmp, str(script), "--list-active"],
                                  capture_output=True, text=True, encoding="utf-8", errors="replace")
            self.assertEqual(done.returncode, 0, done.stderr)
            left = [p.name for p in Path(tmp).rglob("*.pyc") if p.parent.name == script.parent.name]
            self.assertEqual(left, [])

    def test_missing_package_body_is_reported(self):
        # Shared Core 7d97eafd listed cvf-engineering-test-evidence-audit without its SKILL.md.
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            entry = _package_entry("listed-without-body", status="ACTIVE")
            _write_json(root / "entries" / "one.json", entry)
            _write_json(root / "packages" / "listed-without-body" / "skill.source.json",
                        _package_source("listed-without-body", lifecycle="ACTIVE"))
            _write_json(root / "truth.json", {"entries": []})
            _write_json(root / "web.json", {"categories": []})
            _write_json(root / "map.json", {"templateToSkillMap": {}})
            _write_json(root / "profiles.json", _selection_profiles("listed-without-body"))
            generate_index(root / "index.json", root / "entries")
            violations = validate_inventory_matches_sources(
                inventory_path=root / "inventory.json", entries_dir=root / "entries", index_path=root / "index.json",
                package_roots_dir=root / "packages", truth_index_path=root / "truth.json",
                selection_profiles_path=root / "profiles.json", web_skill_index_path=root / "web.json",
                web_template_map_path=root / "map.json")
        self.assertIn("cross-surface drift PACKAGE_ROOT_MISSING: 1", violations)

    def test_public_workflow_runs_the_catalogue_check(self):
        workflow = (_HERE.parents[1] / ".github/workflows/documentation-testing.yml").read_text(encoding="utf-8")
        self.assertIn("check_skill_control_plane_inventory.py --enforce", workflow)
        aggregate = workflow.split("\n  status-check:\n", 1)[1].split("needs: [", 1)[1].split("]", 1)[0]
        self.assertIn("skill-catalogue-integrity", [job.strip() for job in aggregate.split(",")])
        self.assertIn("skill-catalogue-integrity", DOCS_DECLARED_JOBS)

    def test_missing_and_corrupt_indexes_are_distinct_from_no_match(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            with patch.object(cli, "REPO_ROOT", root), patch.object(cli, "INDEX_PATH", root / "index.json"), \
                    patch.object(cli, "build_inventory", return_value={"records": [{"registry": {"status": "ACTIVE"}}]}), \
                    patch.object(cli, "_lookup_head", return_value="b" * 40, create=True):
                for fixture, expected, status in (
                    (None, "LOOKUP_ERROR", 1), ("{", "LOOKUP_ERROR", 1),
                    ('{"skills":[]}', "NO_MATCH", 0),
                ):
                    index = root / "index.json"
                    if fixture is not None:
                        index.write_text(fixture, encoding="utf-8")
                    receipt = root / f"{fixture is None}-{len(fixture or '')}.json"
                    with redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
                        actual = cli.main(["--spec-text", "customer-text", "--json", "--work-id",
                                           "FIXTURE-14", "--receipt-out", str(receipt)])
                    self.assertEqual(actual, status)
                    saved = receipt.read_text(encoding="utf-8")
                    self.assertEqual(json.loads(saved)["outcome"], expected)
                    self.assertNotIn("customer-text", saved)


class SkillControlPlaneInventoryTests(unittest.TestCase):
    def test_web_certified_projection_passes_when_registry_certified(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            entries_dir = root / "entries"
            index_path = root / "skill-index.json"
            truth_path = root / "truth-index.json"
            web_path = root / "skills-index.json"
            template_path = root / "skill-template-map.json"
            selection_path = root / "skill-selection-profiles.json"
            _write_json(entries_dir / "skill-one.json", _entry("skill-one", cert="CERTIFIED", uat="PASSED"))
            _write_json(truth_path, {"entries": []})
            _write_json(web_path, _web_payload("skill-one"))
            _write_json(template_path, {"templateToSkillMap": {}})
            _write_json(selection_path, {"schemaVersion": "skill-selection-profiles-v1", "profiles": []})
            generate_index(index_path, entries_dir)

            inventory = build_inventory(
                entries_dir=entries_dir,
                index_path=index_path,
                package_roots_dir=root / "packages",
                truth_index_path=truth_path,
                selection_profiles_path=selection_path,
                web_skill_index_path=web_path,
                web_template_map_path=template_path,
            )

            self.assertEqual(inventory["summary"]["crossSurfaceDriftViolationCount"], 0)
            self.assertEqual(inventory["records"][0]["webProjection"]["assfProjectionClass"], "CERTIFIED_PACKAGE_PROJECTION")

    def test_web_certified_projection_fails_without_registry_certification(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            entries_dir = root / "entries"
            index_path = root / "skill-index.json"
            truth_path = root / "truth-index.json"
            web_path = root / "skills-index.json"
            template_path = root / "skill-template-map.json"
            selection_path = root / "skill-selection-profiles.json"
            _write_json(entries_dir / "skill-one.json", _entry("skill-one"))
            _write_json(truth_path, {"entries": []})
            _write_json(web_path, _web_payload("skill-one"))
            _write_json(template_path, {"templateToSkillMap": {}})
            _write_json(selection_path, {"schemaVersion": "skill-selection-profiles-v1", "profiles": []})
            generate_index(index_path, entries_dir)

            inventory = build_inventory(
                entries_dir=entries_dir,
                index_path=index_path,
                package_roots_dir=root / "packages",
                truth_index_path=truth_path,
                selection_profiles_path=selection_path,
                web_skill_index_path=web_path,
                web_template_map_path=template_path,
            )

            self.assertIn(
                "WEB_CERTIFIED_PROJECTION_WITHOUT_REGISTRY_CERTIFICATION",
                inventory["records"][0]["drift"]["violations"],
            )

    def test_missing_generated_inventory_is_reported(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            entries_dir = root / "entries"
            index_path = root / "skill-index.json"
            truth_path = root / "truth-index.json"
            web_path = root / "skills-index.json"
            template_path = root / "skill-template-map.json"
            selection_path = root / "skill-selection-profiles.json"
            _write_json(entries_dir / "skill-one.json", _entry("skill-one"))
            _write_json(truth_path, {"entries": []})
            _write_json(web_path, {"categories": []})
            _write_json(template_path, {"templateToSkillMap": {}})
            _write_json(selection_path, {"schemaVersion": "skill-selection-profiles-v1", "profiles": []})
            generate_index(index_path, entries_dir)

            violations = validate_inventory_matches_sources(
                inventory_path=root / "missing.json",
                entries_dir=entries_dir,
                index_path=index_path,
                package_roots_dir=root / "packages",
                truth_index_path=truth_path,
                selection_profiles_path=selection_path,
                web_skill_index_path=web_path,
                web_template_map_path=template_path,
            )

            self.assertTrue(any("not found" in v for v in violations))

    def test_package_root_without_selection_profile_is_reported(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            entries_dir = root / "entries"
            packages_dir = root / "packages"
            index_path = root / "skill-index.json"
            truth_path = root / "truth-index.json"
            web_path = root / "skills-index.json"
            template_path = root / "skill-template-map.json"
            selection_path = root / "skill-selection-profiles.json"
            skill_id = "skill-one"
            _write_json(entries_dir / "skill-one.json", _package_entry(skill_id))
            (packages_dir / skill_id).mkdir(parents=True)
            (packages_dir / skill_id / "SKILL.md").write_text("# Skill\n", encoding="utf-8")
            _write_json(packages_dir / skill_id / "skill.source.json", _package_source(skill_id))
            _write_json(truth_path, {"entries": []})
            _write_json(web_path, {"categories": []})
            _write_json(template_path, {"templateToSkillMap": {}})
            _write_json(selection_path, {"schemaVersion": "skill-selection-profiles-v1", "profiles": []})
            generate_index(index_path, entries_dir)

            inventory = build_inventory(
                entries_dir=entries_dir,
                index_path=index_path,
                package_roots_dir=packages_dir,
                truth_index_path=truth_path,
                selection_profiles_path=selection_path,
                web_skill_index_path=web_path,
                web_template_map_path=template_path,
            )

            self.assertIn(
                "SELECTION_PROFILE_MISSING",
                inventory["records"][0]["drift"]["violations"],
            )

    def _build_lifecycle_fixture_inventory_with_truth(
        self, status: str, *, truth_status: str = "approved"
    ) -> dict[str, object]:
        # Mirrors _build_lifecycle_fixture_inventory but also seeds an
        # approved STRICT runtime-eligible truth packet, so the activation
        # decision's own status gate (independent of the drift predicate) can
        # be exercised across the full lifecycle state matrix.
        real_skill_id = "cvf-engineering-test-driven-development"
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            entries_dir = root / "entries"
            index_path = root / "skill-index.json"
            truth_path = root / "truth-index.json"
            web_path = root / "skills-index.json"
            template_path = root / "skill-template-map.json"
            selection_path = root / "skill-selection-profiles.json"
            entry = _package_entry(real_skill_id, status=status)
            entry["canonicalRoot"] = (
                f"docs/reference/agent_system_skills/packages/{real_skill_id}/SKILL.md"
            )
            entry["certificationState"] = "CERTIFIED"
            entry["uatState"] = "PASSED"
            entry["internalAgentDisposition"] = "IMPLEMENTED"
            _write_json(entries_dir / f"{real_skill_id}.json", entry)
            _write_json(
                truth_path,
                {
                    "entries": [
                        {
                            "skillId": real_skill_id,
                            "truthStatus": truth_status,
                            "verificationMode": "STRICT",
                            "runtimeEligibility": "RUNTIME_PACKAGE_ELIGIBLE",
                        }
                    ]
                },
            )
            _write_json(web_path, {"categories": []})
            _write_json(template_path, {"templateToSkillMap": {}})
            _write_json(selection_path, _selection_profiles(real_skill_id))
            generate_index(index_path, entries_dir)

            return build_inventory(
                entries_dir=entries_dir,
                index_path=index_path,
                truth_index_path=truth_path,
                selection_profiles_path=selection_path,
                web_skill_index_path=web_path,
                web_template_map_path=template_path,
            )

    def test_approved_with_approved_truth_is_denied_source_not_active(self) -> None:
        inventory = self._build_lifecycle_fixture_inventory_with_truth("APPROVED")
        record = inventory["records"][0]

        self.assertTrue(record["runtime"]["eligible"])
        self.assertEqual(record["truth"]["truthStatus"], "approved")
        self.assertEqual(
            record["activation"]["decision"],
            "DENIED_SOURCE_NOT_ACTIVE",
        )
        self.assertNotIn("ACTIVE_RESOLVER_READY_PACKAGE", record["taxonomy"])

    def test_active_with_approved_truth_is_activation_ready(self) -> None:
        inventory = self._build_lifecycle_fixture_inventory_with_truth("ACTIVE")
        record = inventory["records"][0]

        self.assertTrue(record["runtime"]["eligible"])
        self.assertEqual(
            record["activation"]["decision"],
            "ACTIVATION_READY",
        )
        self.assertIn("ACTIVE_RESOLVER_READY_PACKAGE", record["taxonomy"])

    def _build_lifecycle_fixture_inventory(self, status: str) -> dict[str, object]:
        # _package_root_path in the generator under test resolves canonicalRoot
        # against the module-level REPO_ROOT rather than the fixture's
        # package_roots_dir, so a runtime-eligible fixture must reuse an
        # existing real package root's canonicalRoot to satisfy the
        # PACKAGE_ROOT_MISSING check. Only the registry entry and package
        # source fields below are read by build_inventory for this test; no
        # real registry/package-source file is read or mutated.
        real_skill_id = "cvf-engineering-test-driven-development"
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            entries_dir = root / "entries"
            index_path = root / "skill-index.json"
            truth_path = root / "truth-index.json"
            web_path = root / "skills-index.json"
            template_path = root / "skill-template-map.json"
            selection_path = root / "skill-selection-profiles.json"
            entry = _package_entry(real_skill_id, status=status)
            entry["canonicalRoot"] = (
                f"docs/reference/agent_system_skills/packages/{real_skill_id}/SKILL.md"
            )
            entry["certificationState"] = "CERTIFIED"
            entry["uatState"] = "PASSED"
            entry["internalAgentDisposition"] = "IMPLEMENTED"
            _write_json(entries_dir / f"{real_skill_id}.json", entry)
            _write_json(truth_path, {"entries": []})
            _write_json(web_path, {"categories": []})
            _write_json(template_path, {"templateToSkillMap": {}})
            _write_json(selection_path, _selection_profiles(real_skill_id))
            generate_index(index_path, entries_dir)

            return build_inventory(
                entries_dir=entries_dir,
                index_path=index_path,
                truth_index_path=truth_path,
                selection_profiles_path=selection_path,
                web_skill_index_path=web_path,
                web_template_map_path=template_path,
            )

    def test_approved_runtime_eligible_without_truth_is_activation_denied_not_drift(self) -> None:
        inventory = self._build_lifecycle_fixture_inventory("APPROVED")
        record = inventory["records"][0]

        self.assertTrue(record["runtime"]["eligible"])
        self.assertEqual(
            record["activation"]["decision"],
            "DENIED_MISSING_TRUTH_PACKET",
        )
        self.assertNotIn(
            "RUNTIME_ELIGIBLE_WITHOUT_APPROVED_STRICT_TRUTH_PACKET",
            record["drift"]["violations"],
        )

    def test_active_runtime_eligible_without_truth_retains_hard_drift(self) -> None:
        inventory = self._build_lifecycle_fixture_inventory("ACTIVE")
        record = inventory["records"][0]

        self.assertTrue(record["runtime"]["eligible"])
        self.assertEqual(
            record["activation"]["decision"],
            "DENIED_MISSING_TRUTH_PACKET",
        )
        self.assertIn(
            "RUNTIME_ELIGIBLE_WITHOUT_APPROVED_STRICT_TRUTH_PACKET",
            record["drift"]["violations"],
        )

    def test_activation_decision_matrix_uses_canonical_priority_and_tokens(self) -> None:
        approved_truth = {
            "truthStatus": "approved",
            "verificationMode": "STRICT",
            "runtimeEligibility": "RUNTIME_PACKAGE_ELIGIBLE",
        }
        invalid_truth = {
            "truthStatus": "pending",
            "verificationMode": "RELAXED",
            "runtimeEligibility": "NOT_RUNTIME_PACKAGE_ELIGIBLE",
        }
        cases = (
            (False, "ACTIVE", None, "DENIED_NOT_RUNTIME_ELIGIBLE"),
            (True, "APPROVED", None, "DENIED_MISSING_TRUTH_PACKET"),
            (True, "APPROVED", invalid_truth, "DENIED_TRUTH_NOT_APPROVED"),
            (True, "APPROVED", approved_truth, "DENIED_SOURCE_NOT_ACTIVE"),
            (True, "ACTIVE", None, "DENIED_MISSING_TRUTH_PACKET"),
            (True, "ACTIVE", invalid_truth, "DENIED_TRUTH_NOT_APPROVED"),
            (True, "ACTIVE", approved_truth, "ACTIVATION_READY"),
        )
        for eligible, status, truth, expected in cases:
            with self.subTest(eligible=eligible, status=status, expected=expected):
                self.assertEqual(_activation_decision(eligible, status, truth), expected)

    def test_spec_recommendation_uses_selection_keywords(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            entries_dir = root / "entries"
            packages_dir = root / "packages"
            index_path = root / "skill-index.json"
            truth_path = root / "truth-index.json"
            web_path = root / "skills-index.json"
            template_path = root / "skill-template-map.json"
            selection_path = root / "skill-selection-profiles.json"
            skill_id = "security-skill"
            _write_json(entries_dir / "security-skill.json", _package_entry(skill_id))
            (packages_dir / skill_id).mkdir(parents=True)
            (packages_dir / skill_id / "SKILL.md").write_text("# Skill\n", encoding="utf-8")
            _write_json(packages_dir / skill_id / "skill.source.json", _package_source(skill_id))
            _write_json(truth_path, {"entries": []})
            _write_json(web_path, {"categories": []})
            _write_json(template_path, {"templateToSkillMap": {}})
            _write_json(selection_path, _selection_profiles(skill_id))
            generate_index(index_path, entries_dir)

            inventory = build_inventory(
                entries_dir=entries_dir,
                index_path=index_path,
                package_roots_dir=packages_dir,
                truth_index_path=truth_path,
                selection_profiles_path=selection_path,
                web_skill_index_path=web_path,
                web_template_map_path=template_path,
            )
            recommendations = recommend_skills_for_spec(
                "Need to harden auth and secrets handling",
                inventory,
            )

            self.assertEqual(recommendations[0]["skillId"], skill_id)
            self.assertEqual(recommendations[0]["primaryDomain"], "security-hardening")


@unittest.skipIf((_HERE.parents[1] / "CVF_SESSION/ACTIVE_SESSION_BOOTSTRAP_READ_MODEL.json").is_file(),
                 "Public catalog tests require the exported tree")
class PublicCatalogTests(unittest.TestCase):
    def test_public_selection_and_evidence(self) -> None:
        from guard_binding_catalog import require_public_projection

        require_public_projection(_HERE.parents[1])
        from collections import Counter
        from check_skill_truth_packets import check

        issues = Counter(issue.path for issue in check())
        queries = json.loads((_HERE / "public_skill_queries.json").read_bytes())
        inventory = build_inventory()
        records = {r["skillId"]: r for r in inventory["records"]}
        active = {k for k, r in records.items() if r["registry"]["status"] == "ACTIVE"}
        self.assertEqual(len(queries), 25)
        self.assertEqual(active, set(queries.values()))
        self.assertNotIn("cvf-engineering-test-evidence-audit", records)
        for query, expected in queries.items():
            with self.subTest(query=query):
                hits = recommend_skills_for_spec(query, inventory, top=1, runtime_only=True)
                self.assertEqual([hit["skillId"] for hit in hits], [expected])
                record = records[expected]
                self.assertTrue(record["packageRoot"]["exists"])
                self.assertIsInstance(record["truth"]["localEvidenceIssues"], int)
                packet = f"docs/reference/agent_system_skills/truth/packets/{expected}.json"
                self.assertTrue((_HERE.parents[1] / packet).is_file())
                self.assertEqual(record["truth"]["localEvidenceIssues"],
                                 issues[packet] + issues["docs/reference/agent_system_skills/truth/generated/skill-truth-index.json"])
                self.assertEqual(record["activation"]["decision"], "ACTIVATION_READY")

    def test_public_unicode_boundaries(self) -> None:
        self.assertEqual(_phrase_hits("THI\u1ebeT K\u1ebe GIAO DI\u1ec6N", ["giao di\u1ec7n"]), ["giao di\u1ec7n"])
        self.assertEqual(_phrase_hits("giao ti\u1ebfp di\u1ec7n r\u1ed9ng", ["giao di\u1ec7n"]), [])


class FrozenMatcherRegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        path = _HERE.parents[1] / "docs/reviews/evidence/ccp-r1-20261106/frozen-fixture.json"
        if not path.exists():
            from guard_binding_catalog import require_public_projection

            require_public_projection(_HERE.parents[1])
            raise unittest.SkipTest("Historical 26-profile corpus is outside the public distribution")
        raw = path.read_bytes()
        expected_hash = "78ad9b71378e8ff2d102b3f43cd3322fb34af78be953e0a6a976adbbfb431b7b"
        if hashlib.sha256(raw).hexdigest() != expected_hash:
            raise AssertionError("Frozen matcher fixture changed; do not regenerate expectations")
        cls.fixture = json.loads(raw)

    def test_ascii_public_recommendations_match_frozen_preimage(self) -> None:
        cases = self.fixture["asciiCases"]
        self.assertEqual(len(cases), 32)
        for case in cases:
            with self.subTest(case=case["id"]):
                actual = recommend_skills_for_spec(case["spec"], self.fixture["inventory"], top=26)
                self.assertEqual(actual, case["expected"])

    def test_unicode_hits_match_fixed_contract(self) -> None:
        cases = self.fixture["unicodeCases"]
        self.assertEqual(len(cases), 12)
        for case in cases:
            with self.subTest(case=case["id"]):
                self.assertEqual(_phrase_hits(case["spec"], case["phrases"]), case["expected"])

    def test_frozen_ascii_corpus_covers_all_26_profiles(self) -> None:
        profile_ids = self.fixture["profileIds"]
        self.assertEqual(len(profile_ids), 26)
        self.assertEqual(len(set(profile_ids)), 26)
        self.assertEqual(set(profile_ids), {r["skillId"] for r in self.fixture["inventory"]["records"]})
        observed = {r["skillId"] for case in self.fixture["asciiCases"] for r in case["expected"]}
        self.assertEqual(observed, set(profile_ids))


if __name__ == "__main__":
    unittest.main()
