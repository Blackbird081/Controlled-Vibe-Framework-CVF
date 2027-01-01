import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / 'scripts/new-cvf-workspace.ps1'

class OnboardingContract(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='cvf-onboard-')
        self.workspace = Path(self.tmp.name)
        self.core = self.workspace / '.Controlled-Vibe-Framework-CVF'
        subprocess.run(['git', 'clone', '--quiet', '--shared', '--no-hardlinks', str(ROOT), str(self.core)], check=True, capture_output=True)
        # Private provenance maps this public-only handoff during export.
        shutil.copyfile(ROOT / 'governance/toolkit/05_OPERATION/CVF_PUBLIC_CORE_CONTINUATION.md', self.core / 'AGENT_HANDOFF.md')
        for rel in ('scripts/new-cvf-workspace.ps1', 'scripts/check_cvf_workspace_agent_enforcement.ps1',
                    'scripts/install_cvf_workspace_root_wrappers.ps1', 'scripts/lib/downstream_governance/CvfDownstreamGateProfile.ps1',
                    'scripts/lib/CvfWorkspaceRules.ps1', 'scripts/lib/downstream_catalog/CvfDownstreamBootstrapContent.ps1', 'docs/reference/CVF_WORKSPACE_RULES.md',
                    'governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md'):
            shutil.copyfile(ROOT / rel, self.core / rel)
        subprocess.run(['git', '-C', str(self.core), 'add', 'AGENT_HANDOFF.md', 'scripts/new-cvf-workspace.ps1', 'scripts/check_cvf_workspace_agent_enforcement.ps1', 'scripts/install_cvf_workspace_root_wrappers.ps1', 'scripts/lib/downstream_governance/CvfDownstreamGateProfile.ps1', 'scripts/lib/CvfWorkspaceRules.ps1', 'scripts/lib/downstream_catalog/CvfDownstreamBootstrapContent.ps1', 'docs/reference/CVF_WORKSPACE_RULES.md', 'governance/toolkit/05_OPERATION/CVF_DOWNSTREAM_AGENTS_TEMPLATE.md'], check=True, capture_output=True)
        subprocess.run(['git', '-C', str(self.core), '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '--allow-empty', '-qm', 'public handoff fixture'], check=True, capture_output=True)
        subprocess.run(['git', '-C', str(self.core), 'remote', 'set-url', 'origin', 'https://github.com/Blackbird081/Controlled-Vibe-Framework-CVF.git'], check=True, capture_output=True)
        self.project = self.workspace / 'Sample'

    def tearDown(self):
        self.tmp.cleanup()

    def bootstrap(self):
        return subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', str(SCRIPT), '-WorkspaceRoot', str(self.workspace), '-ProjectName', 'Sample'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=90)

    def test_production_fresh_repeat_and_custom_preserved(self):
        first = self.bootstrap()
        self.assertEqual(first.returncode, 0, first.stdout + first.stderr)
        policy_path = self.project / '.cvf/policy.json'
        manifest_path = self.project / '.cvf/manifest.json'
        manifest = json.loads(manifest_path.read_text(encoding='utf-8-sig'))
        core_head = subprocess.check_output(['git', '-C', str(self.core), 'rev-parse', 'HEAD'], text=True).strip()
        self.assertEqual(manifest['cvfCoreCommit'], core_head)
        self.assertEqual(manifest['workspaceRulesRelativePath'], '../WORKSPACE_RULES.md')
        instructions = (self.project / 'AGENTS.md').read_text(encoding='utf-8-sig')
        self.assertIn(core_head, instructions)
        memory_path = self.project / 'CVF_SESSION_MEMORY.md'
        memory = memory_path.read_text(encoding='utf-8-sig')
        intro = memory.split('## Current Truth', 1)[0]
        self.assertIn('](AGENTS.md)', intro)
        self.assertLess(intro.index('INTAKE'), intro.index('skill lookup'))
        self.assertIn('earliest open step', intro)
        # The two generated entry points share one read order. This checks
        # delivered instructions, not whether a model follows them.
        startup = memory.split('## Startup Order', 1)[1].split('## Mandatory Continuity Rehydration', 1)[0]
        self.assertIn('First-Request Protocol', startup)
        self.assertIn('targeted state', startup)
        self.assertNotIn('Read `CVF_SESSION/ACTIVE_SESSION_STATE.json`', startup)
        self.assertIn('same-session read exception only for verified cosmetic updates', memory)
        protocol = instructions.split('## First-Request Protocol', 1)[1].split('## Phase Model', 1)[0]
        self.assertLess(protocol.index('ACTIVE_SESSION_BOOTSTRAP_READ_MODEL.json'),
                        protocol.index('ACTIVE_SESSION_STATE.json'))
        for required in ('new or resumed chat/session', 'agent or role change', 'sole change is cosmetic',
                         'one uninterrupted session', 'verified unchanged against current files',
                         'authority, risk, inputs, evidence or doubt', 'doctor, gates and a fresh',
                         'BLOCKED_CONTINUITY_DRIFT', 'ACT still fails and blocks dependent BUILD'):
            self.assertIn(required, protocol)
        reviewer = instructions.split('- REVIEWER:', 1)[1].split('\n-', 1)[0]
        for required in ('safe replay command', 'expected vs actual results', 'valid producer evidence',
                         'required gates', 'gap or conflict', 'bounded claim', 'expected gain', 'cost reason'):
            self.assertIn(required, reviewer)
        self.assertNotIn('After clean replay', reviewer)
        # Verify the actual generated project, including the first handoff.
        opening = instructions.split('## Mandatory Governance Proof', 1)[0]
        self.assertLess(opening.index('Start with INTAKE'), opening.index('Find skills'))
        self.assertIn('../WORKSPACE_RULES.md#start-with-the-request', opening)
        state = json.loads((self.project / 'CVF_SESSION/ACTIVE_SESSION_STATE.json').read_bytes().decode('utf-8-sig'))
        status = json.loads((self.project / 'IMPLEMENTATION_STATUS.json').read_bytes().decode('utf-8-sig'))
        self.assertEqual(state['activePhase'], status['currentPhase'])
        self.assertIn('`currentPhase`', startup)
        for key in ('continuityContract', 'currentMode', 'activePhase', 'activeHandoff',
                    'activeRole', 'nextAllowedMove', 'parkedOperatorCheckpoint'):
            self.assertIn(key, state)
            self.assertIn(f'`{key}`', startup)
        self.assertEqual(state['activePhase'], 'INTAKE')
        self.assertEqual(state['phaseModel'], 'INTAKE DESIGN SPEC WORK_ORDER BUILD REVIEW FREEZE'.split())
        handoff = (self.project / state['activeHandoff']).read_text(encoding='utf-8-sig')
        self.assertIn(state['nextAllowedMove'], handoff)
        self.assertIn('Offer choices for missing business decisions', handoff)
        for rel in ('docs/reference/agent_system_skills/generated/skill-index.json',
                    'governance/compat/run_assf_runtime_package_loader.py'):
            self.assertIn(rel, instructions.split('## Mandatory Governance Proof', 1)[0])
            self.assertTrue((self.core / rel).is_file(), rel)
        # The project file points to the first-preview rules, so the pinned Core must hold them.
        standard_rel = 'docs/reference/downstream_gate_profile/CVF_PROJECT_DEVELOPMENT_APPLICATION_STANDARD.md'
        self.assertIn(f'`{standard_rel}` (Small Low-Risk First Preview, Owner-Requested Repair)', instructions)
        self.assertIn('If that section is missing, use the full chain', instructions)
        self.assertIn('Do not edit or delete existing files except', instructions)
        standard = (self.core / standard_rel).read_text(encoding='utf-8-sig')
        repair = standard.split('\n## Owner-Requested Repair\n', 1)[1].split('\n## ', 1)[0]
        for phrase in ('even when activation is not reviewed yet', 'committed in git',
                       'No tranche, work order, hold or enrolled repair history',
                       'Leave data files unchanged', 'a remote that cannot be reached',
                       'Work that should have had a tranche record still counts',
                       'change no program file'):
            with self.subTest(repair=phrase):
                self.assertIn(phrase, repair)
        preview = standard.split('\n## Small Low-Risk First Preview\n', 1)[1].split('\n## ', 1)[0]
        for phrase in ('edits or deletes no existing file except', 'makes no network or provider call', 'moves no money', 'installs nothing on the machine',
                       'end the turn with that one question first', 'before building', 'says how to open and use the result',
                       'recalculate or clear the old result', 'Honor R2+, explicit preview denials'):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, preview)
        self.assertIn('CVF_SESSION/ACTIVE_SESSION_STATE.json', memory)
        self.assertTrue((self.project / 'CVF_SESSION/ACTIVE_SESSION_STATE.json').is_file())
        rules_path = self.workspace / 'WORKSPACE_RULES.md'
        rules = rules_path.read_text(encoding='utf-8-sig')
        source = (self.core / 'docs/reference/CVF_WORKSPACE_RULES.md').read_text(encoding='utf-8-sig')
        sections = re.findall(r'^## Before acting\n.*?(?=^## |\Z)', source, re.M | re.S)
        self.assertEqual(len(sections), 1)
        section = sections[0].rstrip()
        self.assertEqual(rules.splitlines().count('## Before acting'), 1)
        self.assertIn(section, rules)
        self.assertEqual(rules.count('### Start with the request'), 1)
        intake = section.split('### Start with the request', 1)[1]
        for phrase in ('observable sign of success', 'without another confirmation',
                       'choice controls', 'free-text answer', 'ask for an example',
                       'preselected option as consent', 'Pause only dependent work',
                       'existing brief or handoff', 'first-preview exception',
                       'Check the returned content', 'A failed read leaves a gap',
                       'business outcome before choosing a tool', 'what stays out of scope',
                       'preview before writing checks', 'Drop checks for discarded goals',
                       'states with different next actions', 'stop at the agreed point'):
            with self.subTest(phrase=phrase):
                self.assertIn(phrase, intake)
        offsets = [intake.index(phase) for phase in state['phaseModel']]
        self.assertEqual(offsets, sorted(offsets))
        policy = json.loads(policy_path.read_text(encoding='utf-8-sig'))
        self.assertEqual(policy['workspaceActivationSourcePolicy'], 'CORE_ONLY')
        self.assertEqual(policy['workspaceActivationExecutableSource'], 'PINNED_CORE')
        self.assertFalse((self.project / '.cvf/workspace-activation.json').exists())
        helper = self.core / 'scripts/lib/downstream_governance/cvf_workspace_activation.py'
        check = subprocess.run([sys.executable, '-B', str(helper), '--project', str(self.project)], capture_output=True, text=True, timeout=30)
        self.assertEqual(check.returncode, 2, check.stdout + check.stderr)
        comparison = json.loads(check.stdout)
        self.assertEqual(comparison['status'], 'REVIEW_REQUIRED', comparison)
        self.assertEqual(comparison['sourcePolicy'], 'CORE_ONLY')
        runner = self.core / 'scripts/lib/downstream_governance/cvf_downstream_gate_runner.py'
        dispatch = subprocess.run([sys.executable, '-B', str(runner), 'run', '--phase', 'pre-dispatch', '--project-root', str(self.project), '--trusted', '--json', '--no-receipt'], capture_output=True, text=True, timeout=30)
        self.assertNotEqual(dispatch.returncode, 0, dispatch.stdout + dispatch.stderr)
        self.assertFalse(next(row for row in json.loads(dispatch.stdout)['results'] if row['controlId'] == 'CVF-DG-ACT-01')['ok'])
        old_manifest = manifest_path.read_bytes()
        old_policy = policy_path.read_bytes()
        repeat = self.bootstrap()
        self.assertEqual(repeat.returncode, 0, repeat.stdout + repeat.stderr)
        self.assertEqual(old_manifest, manifest_path.read_bytes())
        self.assertEqual(old_policy, policy_path.read_bytes())
        custom_policy = dict(policy, custom=True)
        custom_bytes = json.dumps(custom_policy).encode()
        policy_path.write_bytes(custom_bytes)
        repeat = self.bootstrap()
        self.assertEqual(repeat.returncode, 0, repeat.stdout + repeat.stderr)
        self.assertEqual(custom_bytes, policy_path.read_bytes())
        self.assertEqual(old_manifest, manifest_path.read_bytes())
        historical = json.loads(old_manifest.decode('utf-8-sig'))
        historical['cvfCoreCommit'] = '0' * 40
        manifest_path.write_text(json.dumps(historical), encoding='utf-8')
        before = {str(p.relative_to(self.workspace)): hashlib.sha256(p.read_bytes()).hexdigest() for p in self.workspace.rglob('*') if p.is_file() and '.git' not in p.parts}
        rejected = self.bootstrap()
        self.assertNotEqual(rejected.returncode, 0)
        self.assertIn('BLOCKED_EXISTING_PROJECT_IDENTITY', rejected.stdout + rejected.stderr)
        after = {str(p.relative_to(self.workspace)): hashlib.sha256(p.read_bytes()).hexdigest() for p in self.workspace.rglob('*') if p.is_file() and '.git' not in p.parts}
        self.assertEqual(before, after)
        manifest_path.write_bytes(old_manifest)
        lock_path = self.project / '.cvf/gate-profile.lock.json'
        lock = json.loads(lock_path.read_text(encoding='utf-8-sig'))
        installed = self.project / 'scripts/cvf_gates/cvf_dg_common.py'
        installed_original = installed.read_bytes()
        installed.write_bytes(installed_original + b'\n# tampered\n')
        before = {str(p.relative_to(self.workspace)): hashlib.sha256(p.read_bytes()).hexdigest() for p in self.workspace.rglob('*') if p.is_file() and '.git' not in p.parts}
        rejected = self.bootstrap()
        self.assertNotEqual(rejected.returncode, 0)
        self.assertIn('BLOCKED_EXISTING_PROJECT_IDENTITY', rejected.stdout + rejected.stderr)
        self.assertEqual(before, {str(p.relative_to(self.workspace)): hashlib.sha256(p.read_bytes()).hexdigest() for p in self.workspace.rglob('*') if p.is_file() and '.git' not in p.parts})
        installed.write_bytes(installed_original)
        lock['profileId'] = 'cvf.downstreamGateProfile@1.2.0'
        lock_path.write_text(json.dumps(lock), encoding='utf-8')
        before = {str(p.relative_to(self.workspace)): hashlib.sha256(p.read_bytes()).hexdigest() for p in self.workspace.rglob('*') if p.is_file() and '.git' not in p.parts}
        rejected = self.bootstrap()
        self.assertNotEqual(rejected.returncode, 0)
        self.assertIn('BLOCKED_EXISTING_PROJECT_IDENTITY', rejected.stdout + rejected.stderr)
        self.assertEqual(before, {str(p.relative_to(self.workspace)): hashlib.sha256(p.read_bytes()).hexdigest() for p in self.workspace.rglob('*') if p.is_file() and '.git' not in p.parts})

    def test_line_endings_equivalent(self):
        target = self.core / 'scripts/lib/downstream_governance/cvf_workspace_activation.py'
        data = target.read_bytes().replace(b'\r\n', b'\n')
        target.write_bytes(data.replace(b'\n', b'\r\n'))
        result = self.bootstrap()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_source_skew_blocks_without_mutation(self):
        self.project.mkdir()
        (self.project / 'sentinel.txt').write_text('keep', encoding='utf-8')
        before = {str(p.relative_to(self.project)): hashlib.sha256(p.read_bytes()).hexdigest() for p in self.project.rglob('*') if p.is_file()}
        target = self.core / 'scripts/lib/downstream_governance/cvf_workspace_activation.py'
        target.write_bytes(target.read_bytes() + b'\n# skew\n')
        result = self.bootstrap()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('BLOCKED_WORKSPACE_SOURCE_SKEW', result.stdout + result.stderr)
        after = {str(p.relative_to(self.project)): hashlib.sha256(p.read_bytes()).hexdigest() for p in self.project.rglob('*') if p.is_file()}
        self.assertEqual(before, after)
        self.assertFalse((self.workspace / 'New-CVF-Governed-Project.ps1').exists())
        self.assertFalse((self.workspace / 'WORKSPACE_RULES.md').exists())
        target.write_bytes((ROOT / 'scripts/lib/downstream_governance/cvf_workspace_activation.py').read_bytes())
        doctor = self.core / 'scripts/check_cvf_workspace_agent_enforcement.ps1'
        doctor.write_bytes(doctor.read_bytes() + b'\n# skew\n')
        mismatch = self.bootstrap()
        self.assertNotEqual(mismatch.returncode, 0)
        self.assertIn('BLOCKED_WORKSPACE_SOURCE_SKEW', mismatch.stdout + mismatch.stderr)
        self.assertEqual(before, {str(p.relative_to(self.project)): hashlib.sha256(p.read_bytes()).hexdigest() for p in self.project.rglob('*') if p.is_file()})
        doctor.write_bytes((ROOT / 'scripts/check_cvf_workspace_agent_enforcement.ps1').read_bytes())
        target.unlink()
        missing = self.bootstrap()
        self.assertNotEqual(missing.returncode, 0)
        self.assertIn('workspace kit is incomplete', missing.stdout + missing.stderr)
        self.assertEqual(before, {str(p.relative_to(self.project)): hashlib.sha256(p.read_bytes()).hexdigest() for p in self.project.rglob('*') if p.is_file()})

if __name__ == '__main__':
    unittest.main()
