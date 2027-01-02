import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import git_path_records as records
import check_markdown_structural_completeness as structural
import check_corpus_packet_source_hash as corpus
import check_public_export_disposition as export
import check_truth_foundation_claim_guard as truth
import check_forbidden_filesystem_state as forbidden
import check_memory_governance_compat as memory


class CoreGitPathsTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.git('init', '-q')
        self.git('config', 'user.email', 'test@example.invalid')
        self.git('config', 'user.name', 'Test')
        self.git('config', 'core.quotePath', 'true')
        self.git('commit', '--allow-empty', '-qm', 'base')
        for module in (structural, corpus, export, truth, forbidden, memory):
            p = patch.object(module, 'REPO_ROOT', self.root)
            p.start()
            self.addCleanup(p.stop)

    def git(self, *args):
        return subprocess.run(['git', *args], cwd=self.root, check=True,
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE)

    def write(self, path, content):
        target = self.root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding='utf-8')

    def pair(self, directory, content):
        paths = [f'{directory}/CVF_ASCII.md',
                 f'{directory}/CVF_\u0110\u00e1nh gi\u00e1.md']
        for path in paths:
            self.write(path, content)
        return set(paths)

    def stage(self):
        self.git('add', '--all')

    def test_staged_pairs_reach_all_six_validators(self):
        reviews = self.pair('docs/reviews', 'docType: audit\nmanifestHashProxy: true\n\n## Purpose\nThe sha256 hash proves the contents are semantically true.\n')
        roads = self.pair('docs/roadmaps', 'Status: CLOSED\n')
        orders = self.pair('docs/work_orders', 'Status: DISPATCHED_TO_WORKER\n\n## Forbidden Path Manifest\n| `flag.txt` |\n')
        self.write('flag.txt', 'present')
        self.stage()

        report = structural._run_check('HEAD', 'HEAD', True)
        with self.subTest(check='structural'):
            self.assertTrue(reviews <= {v['path'] for v in report['violations']})
        for module, expected in ((corpus, reviews), (export, roads), (truth, reviews)):
            changed = module._merge_changed_maps(module._get_worktree_name_status())
            report = module._classify(changed)
            with self.subTest(check=module.__name__):
                self.assertTrue(expected <= {v['path'] for v in report['violations']})
        report = forbidden._check('HEAD', 'HEAD', False)
        with self.subTest(check='forbidden'):
            self.assertTrue(orders <= {v['path'] for v in report['details']})
        with self.subTest(check='memory'):
            self.assertTrue(reviews <= set(memory._memory_marker_violations(memory._get_worktree_changed_files())))

    def test_truth_untracked_directory_and_spaces(self):
        paths = self.pair('docs/reviews/new folder', '## Purpose\nThe sha256 hash proves the contents are semantically true.\n')
        changed = truth._merge_changed_maps(truth._get_worktree_name_status())
        report = truth._classify(changed)
        self.assertTrue(paths <= {v['path'] for v in report['violations']})

    @unittest.skipIf(os.name == 'nt', 'POSIX filenames')
    def test_posix_tab_and_quote_paths(self):
        newline = 'CVF_line\nbreak.md'
        self.write(newline, 'docType: review\n')
        paths = {f'docs/reviews/CVF_{name}.md' for name in ('tab\tname', 'quote"name', 'line\nbreak', 'one\\archive/two')}
        for path in paths:
            self.write(path, '## Purpose\nThe sha256 hash proves the contents are semantically true.\n')
        self.stage()
        report = structural._run_check('HEAD', 'HEAD', True)
        self.assertIn(newline, {v['path'] for v in report['violations']})
        changed = truth._merge_changed_maps(truth._get_worktree_name_status())
        report = truth._classify(changed)
        self.assertTrue(paths <= {v['path'] for v in report['violations']})

    def test_rename_and_copy_preserve_destination_and_whitespace(self):
        before, after, copy = ' old.md', ' \u0110\u00e1nh gi\u00e1.md', ' copy.md'
        self.write(before, 'content')
        self.stage()
        self.git('commit', '-qm', 'before')
        self.git('mv', '--', before, after)
        self.assertEqual(records.git_status(self.root), [('R', after)])
        diff = ['diff', '--name-status', '-M', '--cached']
        self.assertEqual(records.git_name_status(self.root, diff), [('R100', after)])
        self.git('commit', '-qm', 'rename')
        self.write(copy, 'content')
        self.stage()
        self.assertEqual(records.git_name_status(self.root, diff + ['-C', '--find-copies-harder']),
                         [('C100', copy)])
        self.git('config', 'status.renames', 'copies')
        self.write(after, 'content\nnew text\n')
        self.stage()
        self.assertIn(('C', copy), records.git_status(self.root))
        self.assertEqual(records.git_paths(self.root, ['diff', '--name-only', '-M', 'HEAD~1..HEAD']), [after])

    def test_nul_terminated_paths_preserve_trailing_spaces(self):
        path = 'ends with spaces.md  '
        path_bytes = path.encode('utf-8')
        for reader, payload, expected in (
            (lambda: records.git_paths(self.root, ['diff', '--name-only']),
             path_bytes + b'\0', [path]),
            (lambda: records.git_name_status(self.root, ['diff', '--name-status']),
             b'A\0' + path_bytes + b'\0', [('A', path)]),
            (lambda: records.git_status(self.root), b'A  ' + path_bytes + b'\0', [('A', path)]),
        ):
            with self.subTest(payload=payload), patch.object(
                records.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, payload)
            ):
                self.assertEqual(reader(), expected)

    def test_incomplete_scope_is_an_error(self):
        with self.assertRaises(RuntimeError):
            records.git_paths(self.root, ['diff', '--name-only', 'HEAD..missing', '--'])
        for malformed in (b'R100\0source\0', b'M\0partial', b'A\0\0', b'bad\0file\0'):
            with self.subTest(malformed=malformed), patch.object(
                records.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, malformed)
            ), self.assertRaises(RuntimeError):
                records.git_name_status(self.root, ['diff', '--name-status'])

    def test_work_order_unstaged_edit_alongside_staged_order(self):
        edited = 'docs/work_orders/CVF_\u0110\u00e1nh gi\u00e1.md'
        self.write(edited, 'draft')
        self.stage()
        self.git('commit', '-qm', 'draft')
        self.write('docs/work_orders/CVF_staged.md', 'draft')
        self.stage()
        self.write(edited, 'Status: DISPATCHED_TO_WORKER\n\n## Forbidden Path Manifest\n| \x60flag.txt\x60 |\n')
        self.write('flag.txt', 'present')
        report = forbidden._check('HEAD', 'HEAD', False)
        self.assertIn(edited, {v['path'] for v in report['details']})

    def test_unchanged_active_order_is_checked_when_another_order_changes(self):
        active = 'docs/work_orders/CVF_active.md'
        other = 'docs/work_orders/CVF_other.md'
        self.write(active, 'Status: DISPATCHED_TO_WORKER\n\n## Forbidden Path Manifest\n| `flag.txt` |\n')
        self.write(other, 'Status: DRAFT\n')
        self.write('flag.txt', 'present')
        self.stage()
        self.git('commit', '-qm', 'baseline with existing forbidden file')
        self.write(other, 'Status: DRAFT\nEdited text\n')
        for change in ('edit', 'delete', 'staged deletion'):
            if change == 'delete':
                (self.root / other).unlink()
            if change == 'staged deletion':
                self.git('add', '--', other)
            with self.subTest(change=change), patch.object(
                sys, 'argv', ['gate', '--base', 'HEAD', '--enforce']
            ), patch.object(sys, 'stdout', new_callable=io.StringIO) as output:
                self.assertEqual(forbidden.main(), 1)
                self.assertIn('Work orders checked: 1', output.getvalue())
                self.assertIn(active, output.getvalue())

    def test_export_checks_new_scope_and_edited_renames_but_preserves_prior_findings(self):
        prefix = 'docs/roadmaps/CVF_'
        destination = prefix + '\u0110\u00e1nh gi\u00e1.md'
        closed = 'Status: CLOSED\n'
        self.write('notes.md', closed)
        self.write(prefix + 'prior.md', closed + 'existing issue\n')
        padding = 'Some text for rename detection\n' * 10
        self.write(prefix + 'draft.md', 'Status: OPEN\n' + padding)
        self.stage()
        self.git('commit', '-qm', 'baseline')
        self.git('mv', 'notes.md', destination)
        self.git('mv', prefix + 'prior.md', prefix + 'old.md')
        self.git('mv', prefix + 'draft.md', prefix + 'edited.md')
        self.write(prefix + 'edited.md', closed + padding)
        self.stage()
        for base in ['HEAD', 'HEAD~1']:
            if base == 'HEAD~1':
                self.git('commit', '-qm', 'renames')
            with self.subTest(base=base), patch.object(sys, 'argv', ['gate', '--base', base, '--json']), \
                    patch.object(sys, 'stdout', new_callable=io.StringIO) as output:
                self.assertEqual(export.main(), 0)
                issues = json.loads(output.getvalue())['violations']
                self.assertEqual({destination, prefix + 'edited.md'}, {v['path'] for v in issues})

    def test_export_reports_violation_introduced_by_commit_in_range(self):
        path = 'docs/roadmaps/CVF_committed.md'
        self.write(path, 'Status: OPEN\n')
        self.stage()
        self.git('commit', '-qm', 'open roadmap')
        self.write(path, 'Status: CLOSED\n')
        self.stage()
        self.git('commit', '-qm', 'close roadmap without disposition')
        with patch.object(sys, 'argv', ['gate', '--base', 'HEAD~1', '--json', '--enforce']), \
                patch.object(sys, 'stdout', new_callable=io.StringIO) as output:
            self.assertEqual(export.main(), 2)
            issues = json.loads(output.getvalue())['violations']
            self.assertEqual([path], [v['path'] for v in issues])
            self.assertEqual('public_export_disposition_missing', issues[0]['type'])

    def test_export_follows_renames_across_committed_staged_and_unstaged_changes(self):
        old, committed, staged, final = (
            f'docs/roadmaps/CVF_{name}.md' for name in ('old', 'committed', 'staged', 'final')
        )
        self.write(old, 'Status: CLOSED\n')
        self.stage()
        self.git('commit', '-qm', 'baseline with existing issue')
        self.git('mv', old, committed)
        self.git('commit', '-qm', 'committed rename')
        self.git('mv', committed, staged)
        (self.root / staged).rename(self.root / final)
        self.git('add', '-N', '--', final)
        with patch.object(sys, 'argv', ['gate', '--base', 'HEAD~1', '--json', '--enforce']), \
                patch.object(sys, 'stdout', new_callable=io.StringIO) as output:
            self.assertEqual(export.main(), 0)
            report = json.loads(output.getvalue())
            self.assertIn(final, report['filesChecked'])
            self.assertEqual([], report['violations'])

    def test_truth_clean_pair_has_no_violations(self):
        paths = self.pair('docs/reviews', '## Purpose\nA hash identifies the supplied bytes.\n')
        self.stage()
        changed = truth._merge_changed_maps(truth._get_worktree_name_status())
        report = truth._classify(changed)
        self.assertTrue(paths <= set(report['checkedPaths']))
        self.assertFalse(report['violations'])


if __name__ == '__main__':
    unittest.main()
