"""Disposable production-source and installed-consumer activation regressions."""
import copy
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[2]
LIB = ROOT / "scripts/lib/downstream_governance"
sys.path.insert(0, str(LIB))
import cvf_workspace_activation as activation
import cvf_dg_install as installer
from test_downstream_gate_profile import make_project
from test_milestone_coverage import fixture, block


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class ActivationTests(unittest.TestCase):
    def git(self, core, *args):
        return subprocess.run(["git", "-C", str(core), *args], check=True,
                              capture_output=True, text=True).stdout.strip()

    def commit_core(self, core):
        self.git(core, "init", "-q")
        self.git(core, "config", "user.name", "fixture")
        self.git(core, "config", "user.email", "fixture@example.invalid")
        if not self.git(core, "remote"):
            self.git(core, "remote", "add", "origin", "https://example.invalid/core")
        self.git(core, "add", ".")
        self.git(core, "commit", "-qm", "production source fixture")
        return self.git(core, "rev-parse", "HEAD")

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.base = Path(self.tmp.name)
        self.root, self.core = self.base / "project", self.base / "core"
        self.root.mkdir()
        make_project(self.root)
        self.lib = self.core / activation.FAMILY
        shutil.copytree(LIB, self.lib, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        mapped = "governance/compat/check_gate_to_role_closeability.py"
        (self.core / mapped).parent.mkdir(parents=True)
        shutil.copyfile(ROOT / mapped, self.core / mapped)
        self.commit = self.commit_core(self.core)
        self.profile = installer.load_profile(self.lib)
        self.assertEqual(installer.install(self.root, self.lib, self.core, self.commit)["status"], "FRESH_INSTALLED")
        self.write(".cvf/manifest.json", {"cvfCoreCommit": self.commit, "cvfCoreRelativePath": "../core", "cvfCoreRepository": "https://example.invalid/core"})
        self.write(".cvf/policy.json", {"workspaceActivationSourcePolicy": "CORE_ONLY"})
        self.packet = "docs/work_orders/action.md"
        self.put(self.packet, "Status: DRAFT\n\n" + block(fixture(self.root)))
        self.binding = {"packet": self.packet, "sha256": sha(self.root / self.packet), "criteria": ["H01"]}
        self.put("proof/review.txt", "Local reviewed evidence")
        self.put("proof/invoke.txt", "cvf_downstream_gate_runner.py run --phase pre-dispatch")
        self.receipt = {"schemaVersion": "cvf.workspaceActivation@1.0.0",
            "identity": activation.comparison(self.root, self.profile)["identity"],
            "actions": [self.binding], "sourcePolicy": "CORE_ONLY", "reviewer": "Local reviewer", "authority": "project owner",
            "supplemental": [{**activation.comparison(self.root, self.profile)["supplementalRequirement"],
                "owner": "project owner", "actions": ["docs/work_orders/other.md"], "disposition": "HELD",
                "independenceEvidence": [self.review("INDEPENDENCE", activation.SUPPLEMENTAL_ID)]}],
            "controls": [{"id": cid, "owner": "Local", "authority": "project owner", "reason": "reviewed scope",
                          "actions": [self.packet], "actionBindings": [self.binding], "criteria": ["H01"], "disposition": "APPLIED",
                          "evidence": self.ref("proof/review.txt"), "configuredInvocation": self.ref("proof/invoke.txt"),
                          "invocationEvidence": [self.review("INVOCATION", cid)]}
                         for cid in activation.expected_inventory(self.profile)]}
        self.save()

    def put(self, path, value):
        dest = self.root / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(value, encoding="utf-8")

    def write(self, path, value):
        self.put(path, json.dumps(value))

    def ref(self, path):
        return {"path": path, "sha256": sha(self.root / path)}

    def review(self, purpose, control, binding=None):
        binding = self.binding if binding is None else binding
        name = f"proof/{purpose}-{control}-{binding['sha256']}.json"
        self.write(name, {"action": binding, "purpose": purpose, "controlId": control,
                          "reviewer": "independent fixture reviewer", "authority": "project review", "decision": "ACCEPTED"})
        return self.ref(name)

    def save(self):
        self.write(".cvf/workspace-activation.json", self.receipt)

    def check(self, packets=None):
        return activation.check_activation(self.root, self.profile, packets or [self.packet], "pre-dispatch")

    def codes(self):
        return {x.code for x in self.check().findings}

    def test_new_public_commit_preserves_activation_until_the_installed_core_moves(self):
        manifest = self.root / ".cvf/manifest.json"
        pinned = manifest.read_bytes()
        newer = self.git(self.core, "commit-tree", "HEAD^{tree}", "-p", "HEAD", "-m", "new release")
        self.git(self.core, "update-ref", "refs/remotes/origin/main", newer)
        result = self.check()
        self.assertTrue(result.ok, result.findings)
        self.assertEqual(self.git(self.core, "rev-parse", "HEAD"), self.commit)
        self.assertEqual(manifest.read_bytes(), pinned)
        self.git(self.core, "checkout", "--detach", newer)
        self.assertIn("ACT_CORE_INTEGRITY", self.codes())
        self.assertEqual(manifest.read_bytes(), pinned)

    def test_positive_core_only_and_independent_held_action(self):
        self.assertTrue(self.check().ok, self.check().findings)
        row = self.receipt["controls"][0]
        row["disposition"], row["actions"] = "HELD", ["docs/work_orders/other.md"]
        row["independenceEvidence"] = [self.review("INDEPENDENCE", row["id"])]
        self.save()
        self.assertTrue(self.check().ok, self.check().findings)
        self.receipt["supplemental"][0]["actions"] = [self.packet]
        self.save()
        self.assertIn("ACT_SUPPLEMENTAL_HELD", self.codes())

    def test_unknown_supplemental_cannot_be_omitted_or_independence_unbound(self):
        original = copy.deepcopy(self.receipt["supplemental"])
        self.receipt["supplemental"] = []
        self.save()
        self.assertIn("ACT_SUPPLEMENTAL_UNASSESSED", self.codes())
        self.receipt["supplemental"] = copy.deepcopy(original)
        self.receipt["supplemental"][0].pop("independenceEvidence")
        self.save()
        self.assertIn("ACT_INDEPENDENCE_UNPROVED", self.codes())
        other = {**self.binding, "packet": "docs/work_orders/other.md"}
        self.receipt["supplemental"][0]["independenceEvidence"] = [self.review("INDEPENDENCE", activation.SUPPLEMENTAL_ID, other)]
        self.save()
        self.assertIn("ACT_INDEPENDENCE_UNPROVED", self.codes())

    def test_action_same_path_output_and_budget_change_stale(self):
        original = (self.root / self.packet).read_text()
        for field, value in (("output", "different result"), ("budgetMinutes", 999)):
            data = fixture(self.root)
            data["action"][field] = value
            self.put(self.packet, "Status: DRAFT\n\n" + block(data))
            self.assertIn("ACT_ACTION_STALE", self.codes())
            self.put(self.packet, original)

    def test_action_criteria_and_digest_use_one_read(self):
        path = (self.root / self.packet).resolve()
        text = path.read_text(encoding="utf-8")
        for ending in ("\n", "\r\n", "\r"):
            with self.subTest(ending=ending):
                raw = b"\xef\xbb\xbf" + text.replace("\n", ending).encode("utf-8")
                path.write_bytes(raw)
                expected = dict(self.binding, sha256=hashlib.sha256(raw).hexdigest())
                with patch.object(Path, "open", autospec=True, side_effect=Path.open) as opened:
                    self.assertEqual(activation.action_binding(self.root, self.packet), expected)
                self.assertEqual(sum(call.args[0] == path for call in opened.call_args_list), 1)

    def add_second_packet(self):
        other = "docs/work_orders/second.md"
        data = fixture(self.root)
        data["action"]["selected"] = ["H02"]
        self.put(other, "Status: DRAFT\n\n" + block(data))
        binding = {"packet": other, "sha256": sha(self.root / other), "criteria": ["H02"]}
        self.receipt["actions"].append(binding)
        self.receipt["supplemental"][0]["independenceEvidence"].append(self.review("INDEPENDENCE", activation.SUPPLEMENTAL_ID, binding))
        for row in self.receipt["controls"]:
            row["actions"].append(other)
            row["actionBindings"].append(binding)
            row["invocationEvidence"].append(self.review("INVOCATION", row["id"], binding))
        return other, binding

    def test_each_packet_criteria_and_invocation_evidence_bound(self):
        other, binding = self.add_second_packet()
        self.save()
        checked = self.check([self.packet, other])
        self.assertIn("ACT_CRITERIA_UNASSESSED", {x.code for x in checked.findings})
        for row in self.receipt["controls"]:
            row["criteria"].append("H02")
        self.save()
        self.assertTrue(self.check([self.packet, other]).ok)
        self.receipt["controls"][0]["invocationEvidence"] = [self.review("INVOCATION", self.receipt["controls"][0]["id"], binding)]
        self.save()
        self.assertIn("ACT_APPLIED_UNPROVED", self.codes())

    def test_omitted_control_and_missing_invocation_elements(self):
        row = self.receipt["controls"].pop()
        self.save()
        self.assertIn("ACT_INVENTORY_MISMATCH", self.codes())
        self.receipt["controls"].append(row)
        for key in ("invocationEvidence", "configuredInvocation"):
            old = row.pop(key)
            self.save()
            self.assertIn("ACT_APPLIED_UNPROVED", self.codes())
            row[key] = old

    def test_configured_invocation_checks_verified_content_and_reopens_next_time(self):
        name = "proof/unbound-invoke.txt"
        self.put(name, "runner is not configured")
        self.receipt["controls"][0]["configuredInvocation"] = self.ref(name)
        self.save()
        path = (self.root / name).resolve()
        with patch.object(Path, "open", autospec=True, side_effect=Path.open) as opened:
            self.assertEqual(self.codes(), {"ACT_INVOCATION_UNBOUND"})
        self.assertEqual(sum(call.args[0] == path for call in opened.call_args_list), 1)
        self.put(name, "cvf_downstream_gate_runner.py run --phase pre-dispatch")
        self.assertEqual(self.codes(), {"ACT_APPLIED_UNPROVED"})

    def test_activation_reads_project_identity_inputs_once(self):
        paths = {self.root / name for name in (".cvf/manifest.json", ".cvf/policy.json",
                                               self.profile["projectPaths"]["lock"])}
        with patch.object(Path, "open", autospec=True, side_effect=Path.open) as opened:
            result = self.check()
        self.assertTrue(result.ok, result.findings)
        reads = [call.args[0] for call in opened.call_args_list if call.args[0] in paths]
        self.assertCountEqual(reads, paths)

    def identity_files(self):
        return (("manifestSha256", self.root / ".cvf/manifest.json"),
                ("policySha256", self.root / ".cvf/policy.json"),
                ("lockSha256", self.root / self.profile["projectPaths"]["lock"]))

    def multiline(self, path, **changes):
        """This JSON file as LF text with several lines, optionally with changed content."""
        value = {**json.loads(path.read_bytes()), "note": "a\r\nb", **changes}
        return (json.dumps(value, indent=2) + "\n").encode("utf-8")

    def issue(self, key, path, raw):
        """Bind the receipt to exactly these bytes, recording the raw digest as before."""
        path.write_bytes(raw)
        self.receipt["identity"] = activation.comparison(self.root, self.profile)["identity"]
        self.save()
        self.assertEqual(self.receipt["identity"][key], sha(path))

    def test_line_ending_rewrite_alone_keeps_the_receipt_current(self):
        for key, path in self.identity_files():
            lf = self.multiline(path)
            crlf = lf.replace(b"\n", b"\r\n")
            mixed = lf.replace(b"\n", b"\r\n", 1)
            for label, issued, rewritten in (("lf to crlf", lf, crlf), ("crlf to lf", crlf, lf),
                                             ("lf to mixed", lf, mixed), ("crlf to mixed", crlf, mixed),
                                             ("mixed unchanged", mixed, mixed)):
                with self.subTest(key=key, label=label):
                    self.issue(key, path, issued)
                    path.write_bytes(rewritten)
                    self.assertTrue(self.check().ok, self.check().findings)
            # Only the raw digest of a mixed file was recorded, so its uniform forms stay stale.
            for label, rewritten in (("mixed to lf", lf), ("mixed to crlf", crlf)):
                with self.subTest(key=key, label=label):
                    self.issue(key, path, mixed)
                    path.write_bytes(rewritten)
                    self.assertEqual(self.codes(), {"ACT_IDENTITY_STALE"})

    def test_line_ending_rewrite_of_all_identity_files_together(self):
        files = self.identity_files()
        texts = [self.multiline(path) for _, path in files]
        for (_, path), lf in zip(files, texts):
            path.write_bytes(lf)
        self.receipt["identity"] = activation.comparison(self.root, self.profile)["identity"]
        self.save()
        for (_, path), lf in zip(files, texts):
            path.write_bytes(lf.replace(b"\n", b"\r\n"))
        self.assertTrue(self.check().ok, self.check().findings)

    def test_content_change_with_line_ending_change_is_stale(self):
        for key, path in self.identity_files():
            base = self.multiline(path)
            for label, changed in (("value", self.multiline(path, note="a\r\nc")),
                                   ("escaped ending inside a string", self.multiline(path, note="a\nb")),
                                   ("added key", self.multiline(path, added=True))):
                for issued_crlf in (False, True):
                    with self.subTest(key=key, label=label, issued_crlf=issued_crlf):
                        crlf = base.replace(b"\n", b"\r\n")
                        self.issue(key, path, crlf if issued_crlf else base)
                        path.write_bytes(changed if issued_crlf else changed.replace(b"\n", b"\r\n"))
                        self.assertEqual(self.codes(), {"ACT_IDENTITY_STALE"})
            path.write_bytes(base)

    def test_other_byte_changes_are_not_line_ending_changes(self):
        bom = b"\xef\xbb\xbf"
        for key, path in self.identity_files():
            lf = self.multiline(path)
            crlf = lf.replace(b"\n", b"\r\n")
            cases = (("lone cr for lf", lf, lf.replace(b"\n", b"\r", 1)),
                     ("cr added on every crlf line", crlf, crlf.replace(b"\r\n", b"\r\r\n")),
                     ("cr added after final lf", lf, lf + b"\r"),
                     ("bom added", lf, bom + crlf),
                     ("bom removed", bom + crlf, lf),
                     ("trailing space", lf, crlf.replace(b"\r\n", b" \r\n", 1)),
                     ("final newline removed", crlf, lf[:-1]),
                     ("final newline added", lf, crlf + b"\r\n"),
                     ("final newline added with crlf", lf[:-1], crlf),
                     ("whitespace added", b"".join(lf.split()), crlf))
            for label, issued, rewritten in cases:
                with self.subTest(key=key, label=label):
                    self.issue(key, path, issued)
                    path.write_bytes(rewritten)
                    self.assertEqual(self.codes(), {"ACT_IDENTITY_STALE"})
            with self.subTest(key=key, label="raw cr inside a string is invalid JSON"):
                self.issue(key, path, lf)
                path.write_bytes(lf.replace(b'"note": "a', b'"note": "a\r'))
                self.assertEqual(self.codes(), {"ACT_INVALID_INPUT"})
            with self.subTest(key=key, label="receipt issued on a lone cr file still matches it"):
                self.issue(key, path, lf.replace(b"\n", b"\r", 1))
                self.assertTrue(self.check().ok, self.check().findings)
            path.write_bytes(lf)

    def test_tolerance_keeps_the_identity_shape_and_other_fields_strict(self):
        files = self.identity_files()
        texts = [self.multiline(path) for _, path in files]
        for (_, path), lf in zip(files, texts):
            path.write_bytes(lf)
        issued = activation.comparison(self.root, self.profile)["identity"]
        for (_, path), lf in zip(files, texts):
            path.write_bytes(lf.replace(b"\n", b"\r\n"))

        def expect_stale(identity):
            self.receipt["identity"] = identity
            self.save()
            self.assertEqual(self.codes(), {"ACT_IDENTITY_STALE"})

        for key, _ in files:
            value = issued[key]
            other = next(name for name, _ in files if name != key)
            for label, wrong in (("null", None), ("number", 5), ("list", [value]), ("object", {"sha256": value}),
                                 ("empty", ""), ("upper case", value.upper()), ("short", value[:-1]),
                                 ("padded", value + "\n"), ("another file", issued[other])):
                with self.subTest(key=key, label=label):
                    expect_stale({**issued, key: wrong})
            with self.subTest(key=key, label="missing"):
                expect_stale({k: v for k, v in issued.items() if k != key})
        for key in ("projectRootSha256", "coreCommit", "profileId", "profileSha256",
                    "deliveryFingerprint", "sourceRoute"):
            with self.subTest(key=key):
                expect_stale({**issued, key: issued[key] + "0"})
        for label, identity in (("extra key", {**issued, "extra": issued["lockSha256"]}),
                                ("null identity", None), ("list identity", list(issued))):
            with self.subTest(label=label):
                expect_stale(identity)
        self.receipt["identity"] = issued
        self.save()
        self.assertTrue(self.check().ok, self.check().findings)

    def test_copied_receipt_stale_policy_and_tamper(self):
        self.receipt["identity"]["projectRootSha256"] = "0" * 64
        self.save()
        self.assertIn("ACT_IDENTITY_STALE", self.codes())
        self.receipt["identity"]["projectRootSha256"] = hashlib.sha256(str(self.root.resolve()).encode()).hexdigest()
        self.save()
        self.write(".cvf/policy.json", {"workspaceActivationSourcePolicy": "CORE_ONLY", "changed": True})
        self.assertIn("ACT_IDENTITY_STALE", self.codes())
        self.put("proof/invoke.txt", "tampered")
        self.assertIn("ACT_APPLIED_UNPROVED", self.codes())

    def test_core_only_never_opens_pack_and_dirty_core_refuses(self):
        self.assertEqual(activation._delivery(self.root, "CORE_ONLY", False),
                         ({"mode": "CORE_ONLY", "pack": None}, None, set()))
        marker = self.base / "CVF_RULE_PACKS/ACTIVE_RULE_PACK.json"
        marker.parent.mkdir()
        marker.write_text("not json")
        self.assertEqual(activation.comparison(self.root, self.profile)["delivery"]["mode"], "CORE_ONLY")
        self.assertTrue(self.check().ok)
        (self.core / activation.FAMILY / "cvf_dg_common.py").write_text("tampered")
        self.assertIn("ACT_CORE_INTEGRITY", self.codes())

    def test_marker_core_cannot_claim_current_bundle(self):
        marker = self.base / "marker"
        marker.mkdir()
        (marker / "source").write_text("marker only")
        pin = self.commit_core(marker)
        self.write(".cvf/manifest.json", {"cvfCoreCommit": pin, "cvfCoreRelativePath": "../marker", "cvfCoreRepository": "https://example.invalid/core"})
        self.assertFalse(self.check().ok)
        with self.assertRaises(ValueError):
            activation.comparison(self.root, self.profile)

    def make_pack(self):
        pack = self.base / "CVF_RULE_PACKS/operator-local"
        source = pack / "source"
        profile = installer.load_profile(self.lib)
        artifacts = []
        for name in [*profile["installedFiles"], "downstream_pr_gates.yml.template"]:
            relative = profile.get("coreSources", {}).get(name, f"{activation.FAMILY}/{name}")
            target = source / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(self.core / relative, target)
            artifacts.append({"targetPath": target.relative_to(self.base).as_posix(), "sourceSha256": sha(target)})
        manifest = pack / "RULE_PACK_MANIFEST.json"
        manifest.write_text(json.dumps({"profileName": "operator-local", "sourceCommit": self.commit,
                                       "artifactCount": len(artifacts), "artifacts": artifacts}))
        (pack.parent / "ACTIVE_RULE_PACK.json").write_text(json.dumps({"activeProfile": "operator-local",
            "sourceCommit": self.commit, "artifactCount": len(artifacts), "activeProfilePath": manifest.relative_to(self.base).as_posix()}))
        return source, manifest

    def test_permitted_pack_manifest_identity_and_tamper(self):
        _, manifest = self.make_pack()
        self.write(".cvf/policy.json", {"workspaceActivationSourcePolicy": "CORE_AND_SUPPLEMENTAL"})
        active = manifest.parent.parent / "ACTIVE_RULE_PACK.json"
        paths = {active.resolve(), manifest.resolve()}
        with patch.object(Path, "open", autospec=True, side_effect=Path.open) as opened:
            observed = activation.comparison(self.root, self.profile)
        self.assertCountEqual([call.args[0] for call in opened.call_args_list if call.args[0] in paths], paths)
        self.assertEqual(observed["delivery"]["activeSha256"], sha(active))
        self.assertEqual(observed["supplementalRequirement"]["sourceSha256"], sha(manifest))
        self.assertEqual(activation.comparison(self.root, self.profile, True)["delivery"]["mode"], "CORE_ONLY")
        self.receipt["identity"], self.receipt["sourcePolicy"] = observed["identity"], "CORE_AND_SUPPLEMENTAL"
        self.receipt["supplemental"][0].update(observed["supplementalRequirement"])
        self.receipt["supplemental"][0]["sourceSha256"] = "0" * 64
        self.save()
        self.assertIn("ACT_SUPPLEMENTAL_INVALID", self.codes())
        target = manifest.parent / "source" / activation.FAMILY / "cvf_dg_common.py"
        target.write_text("tampered")
        with self.assertRaises(ValueError):
            activation.comparison(self.root, self.profile)

    def test_source_bundle_rejects_swapped_supplemental_file_even_if_it_matches_installation(self):
        source, manifest = self.make_pack()
        target = source / activation.FAMILY / "cvf_dg_common.py"
        original = target.read_bytes()
        target.write_bytes(original + b"\n# different source reviewed by the pack\n")
        pack = json.loads(manifest.read_bytes())
        item = next(row for row in pack["artifacts"] if self.base / row["targetPath"] == target)
        item["sourceSha256"] = sha(target)
        self.write(manifest, pack)
        _, _, verified = activation._verified_delivery(self.root, "CORE_AND_SUPPLEMENTAL", False)
        target.write_bytes(original)
        lock = json.loads((self.root / self.profile["projectPaths"]["lock"]).read_bytes())
        with self.assertRaisesRegex(ValueError, "ACT_SOURCE_INVENTORY"):
            activation._source_bundle(self.root, source, self.profile, lock, verified)

    def test_reviewed_supplemental_upgrade_preserves_old_core_pin_and_custom_ci(self):
        source, manifest = self.make_pack()
        old = self.base / "oldcore"
        shutil.copytree(self.core, old, ignore=shutil.ignore_patterns(".git"))
        old_profile = copy.deepcopy(self.profile)
        old_profile["profileId"], old_profile["profileVersion"] = "cvf.downstreamGateProfile@1.3.0", "1.3.0"
        old_profile["controls"] = [r for r in old_profile["controls"] if r["id"] != activation.CONTROL_ID]
        old_profile["installedFiles"].remove("cvf_workspace_activation.py")
        (old / activation.FAMILY / "cvf_downstream_gate_profile.json").write_text(json.dumps(old_profile))
        (old / activation.FAMILY / "cvf_workspace_activation.py").unlink()
        old_pin = self.commit_core(old)
        self.write(".cvf/manifest.json", {"cvfCoreCommit": old_pin, "cvfCoreRelativePath": "../oldcore", "cvfCoreRepository": "https://example.invalid/core"})
        self.put(".github/workflows/cvf-downstream-gates.yml", "custom owner CI")
        result = installer.install(self.root, source / activation.FAMILY, source, old_pin, upgrade=True)
        self.assertEqual(result["status"], "UPGRADED_CI_RECONCILIATION_REQUIRED")
        self.assertEqual((self.root / ".github/workflows/cvf-downstream-gates.yml").read_text(), "custom owner CI")
        policy = {"workspaceActivationSourcePolicy": "CORE_AND_SUPPLEMENTAL", "workspaceActivationExecutableSource": "OPERATOR_LOCAL_PACK"}
        self.write(".cvf/policy.json", policy)
        self.assertIn("ACT_UPGRADE_UNPROVED", self.codes())
        lock = json.loads((self.root / ".cvf/gate-profile.lock.json").read_text())
        upgrade = {"schemaVersion": "cvf.workspaceActivationUpgrade@1.0.0", "decision": "ACCEPTED",
            "reviewer": "Local independent", "authority": "project upgrade review", "reviewEvidence": self.ref("proof/review.txt"),
            "expected": {"projectCoreCommit": old_pin, "deliveryManifestSha256": sha(manifest),
                         **{k: lock[k] for k in ("profileSha256", "runnerSha256", "bundleSha256")}}}
        self.write("proof/upgrade.json", upgrade)
        policy["workspaceActivationUpgrade"] = self.ref("proof/upgrade.json")
        self.write(".cvf/policy.json", policy)
        upgrade_path = (self.root / "proof/upgrade.json").resolve()
        with patch.object(Path, "open", autospec=True, side_effect=Path.open) as opened:
            observed = activation.comparison(self.root, self.profile)
        self.assertEqual(sum(call.args[0] == upgrade_path for call in opened.call_args_list), 1)
        self.assertEqual(observed["identity"]["sourceRoute"], "AUTHORIZED_SUPPLEMENTAL")
        self.assertEqual(observed["identity"]["coreCommit"], old_pin)
        self.receipt["identity"], self.receipt["sourcePolicy"] = observed["identity"], "CORE_AND_SUPPLEMENTAL"
        self.receipt["supplemental"] = [{**observed["supplementalRequirement"], "owner": "Local",
            "actions": [self.packet], "disposition": "ASSESSED",
            "reviewEvidence": [self.review("SUPPLEMENTAL_ASSESSMENT", activation.SUPPLEMENTAL_ID)]}]
        self.save()
        self.assertTrue(self.check().ok, self.check().findings)
        with self.assertRaises(ValueError):
            activation.comparison(self.root, self.profile, True)
        policy["workspaceActivationUpgrade"]["sha256"] = "0" * 64
        self.write(".cvf/policy.json", policy)
        self.assertIn("ACT_UPGRADE_UNPROVED", self.codes())

    def test_skip_only_known_other_packets_within_one_activation(self):
        other, _ = self.add_second_packet()
        for row in self.receipt["controls"]:
            row["criteria"].append("H02")
        self.save()
        refs = self.receipt["controls"][0]["invocationEvidence"]
        first, second = [(self.root / ref["path"]).resolve() for ref in refs]
        for packets, expected in (([self.packet, other], [first, second]),
                                  ([other, self.packet], [first, second, first])):
            with patch.object(Path, "read_bytes", autospec=True, side_effect=Path.read_bytes) as read:
                self.assertTrue(self.check(packets).ok)
            self.assertEqual([c.args[0] for c in read.call_args_list if c.args[0] in (first, second)], expected)

    def test_verified_packet_hint_cannot_authorize_a_changed_file(self):
        _, binding = self.add_second_packet()
        row = self.receipt["controls"][0]
        first, second = row["invocationEvidence"]
        args = ("INVOCATION", row["id"])
        seen = {}
        self.assertTrue(activation._reviews(self.root, [first, second], binding, *args, seen))
        with patch.object(activation, "_path", wraps=activation._path) as resolve:
            self.assertFalse(activation._reviews(self.root, [first], binding, *args, seen))
            resolve.assert_called_once_with(self.root, first["path"])
        with patch.object(activation, "_path", side_effect=RuntimeError("path resolution failed")):
            with self.assertRaises(RuntimeError):
                activation._reviews(self.root, [dict(first, sha256=[])], binding, *args, seen)
        path = self.root / first["path"]
        raw = path.read_bytes()
        self.assertFalse(activation._reviews(self.root, [first], dict(self.binding, criteria=["H02"]), *args, seen))
        path.write_bytes(b"{}")
        self.assertFalse(activation._reviews(self.root, [first], self.binding, *args, seen))
        self.put("proof/fallback.json", raw.decode("utf-8"))
        fallback = self.ref("proof/fallback.json")
        self.assertTrue(activation._reviews(self.root, [first, fallback], self.binding, *args, seen))
        path.write_bytes((self.root / second["path"]).read_bytes())
        self.assertTrue(activation._reviews(self.root, [dict(first, sha256=[]), self.ref(first["path"])],
                                            binding, *args, seen))

    def test_individual_reviews_read_once_per_attempt_and_refresh_on_next_lookup(self):
        row = self.receipt["controls"][0]
        first = row["invocationEvidence"][0]
        second_action = dict(self.binding, sha256="b" * 64)
        second = self.review("INVOCATION", row["id"], second_action)
        refs = [first, second]
        args = (self.root, refs, second_action, "INVOCATION", row["id"])
        with patch.object(Path, "read_bytes", autospec=True, side_effect=Path.read_bytes) as read:
            self.assertTrue(activation._reviews(*args))
            self.assertEqual([c.args[0] for c in read.call_args_list],
                             [(self.root / ref["path"]).resolve() for ref in refs])
        self.put(second["path"], "{}")
        self.assertFalse(activation._reviews(*args))

    def test_individual_review_hash_precedes_strict_parsing(self):
        row = self.receipt["controls"][0]
        ref = row["invocationEvidence"][0]
        args = (self.binding, "INVOCATION", row["id"])
        with patch.object(activation, "parse_json_strict", wraps=activation.parse_json_strict) as parse:
            self.assertFalse(activation._review(self.root, dict(ref, sha256="0" * 64), *args))
            parse.assert_not_called()
            raw = (self.root / ref["path"]).read_bytes()
            self.assertTrue(activation._review(self.root, ref, *args))
            parse.assert_called_once_with(raw)
        self.put("proof/duplicate.json", '{"decision":"HELD",' + raw.decode("utf-8")[1:])
        duplicate = self.ref("proof/duplicate.json")
        self.assertFalse(activation._review(self.root, duplicate, *args))
        self.assertTrue(activation._reviews(self.root, [duplicate, ref], *args))

    def test_individual_reviews_reject_invalid_decision_fields(self):
        row = self.receipt["controls"][0]
        name = row["invocationEvidence"][0]["path"]
        original = json.loads((self.root / name).read_text(encoding="utf-8"))
        for field, value in (("controlId", "wrong control"), ("purpose", "INDEPENDENCE"),
                             ("decision", "REJECTED"), ("reviewer", " "), ("authority", None)):
            with self.subTest(field=field):
                self.write(name, {**original, field: value})
                row["invocationEvidence"] = [self.ref(name)]
                self.save()
                self.assertEqual(self.codes(), {"ACT_APPLIED_UNPROVED"})

    def test_installed_runner_invokes_activation(self):
        runner = self.root / "scripts/cvf_gates/cvf_downstream_gate_runner.py"
        env = {**os.environ, "PYTHONDONTWRITEBYTECODE": "1"}
        cmd = [sys.executable, "-B", str(runner), "run", "--phase", "pre-dispatch", "--project-root", str(self.root), "--packet", self.packet, "--json", "--no-receipt"]
        lock = json.loads((self.root / ".cvf/gate-profile.lock.json").read_text())
        for flag, key in (("--expect-profile-sha256", "profileSha256"), ("--expect-runner-sha256", "runnerSha256"), ("--expect-bundle-sha256", "bundleSha256")):
            cmd += [flag, lock[key]]
        result = subprocess.run(cmd, env=env, capture_output=True, text=True, check=False)
        data = json.loads(result.stdout)
        self.assertEqual(result.returncode, 0, result.stdout)
        control = next(x for x in data["results"] if x["controlId"] == activation.CONTROL_ID)
        self.assertEqual(control["outcome"], "PASS", control)
        original = copy.deepcopy(self.receipt)
        for mutation in ("omit_hold", "omit_independence", "action_bytes"):
            self.receipt = copy.deepcopy(original)
            if mutation == "omit_hold":
                self.receipt["supplemental"] = []
            elif mutation == "omit_independence":
                self.receipt["supplemental"][0].pop("independenceEvidence")
            else:
                self.put(self.packet, (self.root / self.packet).read_text() + "\nchanged output/budget contract")
            self.save()
            denied = subprocess.run(cmd, env=env, capture_output=True, text=True, check=False)
            actual = next(x for x in json.loads(denied.stdout)["results"] if x["controlId"] == activation.CONTROL_ID)
            self.assertEqual(actual["outcome"], "FAIL", (mutation, actual))
            self.assertNotEqual(denied.returncode, 0)
        self.receipt = copy.deepcopy(original)
        self.put(self.packet, "Status: DRAFT\n\n" + block(fixture(self.root)))
        self.receipt["controls"].pop()
        self.save()
        result = subprocess.run(cmd, env=env, capture_output=True, text=True, check=False)
        control = next(x for x in json.loads(result.stdout)["results"] if x["controlId"] == activation.CONTROL_ID)
        self.assertEqual(control["outcome"], "FAIL")
        self.assertNotEqual(result.returncode, 0)


if __name__ == "__main__":
    unittest.main()
