# Text Encoding Exception: the Vietnamese owner-facing message keeps its diacritics.
from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

MODULE_PATH = Path(__file__).resolve().with_name("check_frozen_folder_edits.py")
SPEC = importlib.util.spec_from_file_location("check_frozen_folder_edits", MODULE_PATH)
MODULE = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(MODULE)

REAL_REPO_ROOT = MODULE_PATH.parents[2]
AUTH_DOC = "docs/reviews/CVF_FROZEN_CHANGE_AUTH_TEST.md"
LONG_BODY = "a long enough body so that rename detection fires\n" * 8


def git(repo: Path, *args: str) -> str:
    proc = subprocess.run(
        ["git", "-C", str(repo), *args],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    )
    assert proc.returncode == 0, proc.stderr
    return proc.stdout.strip()


def write(repo: Path, rel: str, text: str) -> None:
    path = repo / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


def commit(repo: Path, message: str) -> str:
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", message)
    return git(repo, "rev-parse", "HEAD")


@pytest.fixture()
def repo(tmp_path: Path) -> Path:
    git(tmp_path, "init", "-q", "-b", "main")
    git(tmp_path, "config", "user.email", "t@example.invalid")
    git(tmp_path, "config", "user.name", "t")
    git(tmp_path, "config", "core.autocrlf", "false")
    write(tmp_path, "v1.0/ai/LOG.md", "one\n")
    write(tmp_path, "v1.1/CHANGELOG.md", "one\n")
    write(tmp_path, "ECOSYSTEM/doctrine/RULES.md", "one\n")
    write(tmp_path, "src/app.py", "print(1)\n")
    write(tmp_path, "src/other.py", "print(0)\n")
    commit(tmp_path, "base")
    return tmp_path


def staged(repo: Path) -> dict:
    return MODULE.check_staged(repo)


def auth_text(
    paths: list[str],
    *,
    marker: bool = True,
    op: str | None = "approved by the operator",
    rollback: str | None = "revert this commit only",
    list_header: bool = True,
    extra: str = "",
) -> str:
    lines = ["# Authorization", ""]
    if marker:
        lines += ["## Frozen Folder Change Authorization", ""]
    if extra:
        lines += [extra, ""]
    if list_header:
        lines += ["Frozen paths:", ""]
    lines += [f"- `{p}`" for p in paths]
    if op is not None:
        lines += ["", f"Operator authorization: {op}"]
    if rollback is not None:
        lines += ["", f"Rollback boundary: {rollback}"]
    return "\n".join(lines) + "\n"


# ---------------------------------------------------------------- staged mode


def test_unrelated_path_passes(repo: Path) -> None:
    write(repo, "src/app.py", "print(2)\n")
    git(repo, "add", "-A")
    assert not staged(repo)["blocked"]


@pytest.mark.parametrize("path", ["v1.0/ai/LOG.md", "v1.1/CHANGELOG.md", "ECOSYSTEM/doctrine/RULES.md"])
def test_modify_blocked(repo: Path, path: str) -> None:
    write(repo, path, "changed\n")
    git(repo, "add", "-A")
    report = staged(repo)
    assert report["blocked"]
    assert report["violations"][0]["frozenChanges"][0]["path"] == path


def test_delete_blocked(repo: Path) -> None:
    git(repo, "rm", "-q", "v1.0/ai/LOG.md")
    assert staged(repo)["blocked"]


def test_add_blocked(repo: Path) -> None:
    write(repo, "v1.1/NEW.md", "new\n")
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


def test_rename_into_frozen_blocked(repo: Path) -> None:
    write(repo, "src/moved.md", LONG_BODY)
    commit(repo, "add moved")
    git(repo, "mv", "src/moved.md", "v1.0/moved.md")
    report = staged(repo)
    assert report["blocked"]
    assert "v1.0/moved.md" in {c["path"] for c in report["violations"][0]["frozenChanges"]}


def test_rename_out_of_frozen_blocked(repo: Path) -> None:
    write(repo, "v1.0/ai/big.md", LONG_BODY)
    commit(repo, "setup")
    (repo / "docs").mkdir()
    git(repo, "mv", "v1.0/ai/big.md", "docs/big.md")
    report = staged(repo)
    assert report["blocked"]
    changes = report["violations"][0]["frozenChanges"]
    assert any(c["status"].startswith("R") and c["path"] == "v1.0/ai/big.md" for c in changes)


def test_case_variant_path_is_frozen() -> None:
    assert MODULE.is_frozen("V1.0/x.md")
    assert MODULE.is_frozen("ecosystem/Doctrine/x.md")
    assert not MODULE.is_frozen("v1.0x/x.md")
    assert not MODULE.is_frozen("ECOSYSTEM/other/x.md")


def test_valid_auth_doc_passes(repo: Path) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"]))
    git(repo, "add", "-A")
    report = staged(repo)
    assert not report["blocked"]
    assert report["authorizedChanges"]


def test_auth_doc_in_baselines_also_passes(repo: Path) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, "docs/baselines/AUTH.md", auth_text(["v1.1/CHANGELOG.md"]))
    git(repo, "add", "-A")
    assert not staged(repo)["blocked"]


def test_auth_doc_missing_a_path_blocks(repo: Path) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, "v1.0/ai/LOG.md", "changed\n")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"]))
    git(repo, "add", "-A")
    report = staged(repo)
    assert report["blocked"]
    cand = report["violations"][0]["authorization"]["candidates"][0]
    assert cand["missingPaths"] == ["v1.0/ai/LOG.md"]


def test_auth_doc_path_prefix_does_not_count(repo: Path) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md.bak"]))
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


def test_path_mentioned_outside_frozen_paths_list_does_not_count(repo: Path) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, AUTH_DOC, auth_text([], extra="We will not touch `v1.1/CHANGELOG.md`."))
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


def test_auth_doc_without_frozen_paths_header_blocks(repo: Path) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"], list_header=False))
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


def test_auth_doc_missing_marker_blocks(repo: Path) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"], marker=False))
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


@pytest.mark.parametrize("field", ["op", "rollback"])
def test_auth_doc_missing_field_blocks(repo: Path, field: str) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"], **{field: None}))
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


@pytest.mark.parametrize(
    "value", ["none", "None.", "N/A", "n/a", "na", "-", "No", "Not granted", "not approved", "TBD", "", "pending", "Denied", "rejected", "refused", "Waiting for sign-off", "unknown", "?"]
)
@pytest.mark.parametrize("field", ["op", "rollback"])
def test_placeholder_or_negated_values_block(repo: Path, field: str, value: str) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"], **{field: value}))
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


def test_negated_prose_with_none_value_blocks(repo: Path) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    text = auth_text(["v1.1/CHANGELOG.md"], op="none", extra="NOT granted by the operator.")
    write(repo, AUTH_DOC, text)
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


def test_one_valid_and_one_placeholder_line_blocks(repo: Path) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    text = auth_text(["v1.1/CHANGELOG.md"]) + "\nOperator authorization: none\n"
    write(repo, AUTH_DOC, text)
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


def test_auth_doc_outside_allowed_folder_blocks(repo: Path) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, "notes/auth.md", auth_text(["v1.1/CHANGELOG.md"]))
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


def test_unstaged_auth_doc_does_not_count(repo: Path) -> None:
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    git(repo, "add", "v1.1/CHANGELOG.md")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"]))  # not staged
    assert staged(repo)["blocked"]


def test_reused_old_doc_modified_does_not_count(repo: Path) -> None:
    # An old, already committed doc that is merely touched is status M, not A.
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"]))
    commit(repo, "old authorization doc")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"]) + " \n")
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


def test_renamed_doc_does_not_count(repo: Path) -> None:
    write(repo, "docs/reviews/OLD_AUTH.md", auth_text(["v1.1/CHANGELOG.md"]) + LONG_BODY)
    commit(repo, "old authorization doc")
    (repo / "docs/baselines").mkdir(parents=True, exist_ok=True)
    git(repo, "mv", "docs/reviews/OLD_AUTH.md", "docs/baselines/NEW_AUTH.md")
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    git(repo, "add", "-A")
    report = staged(repo)
    assert report["blocked"]
    assert report["violations"][0]["authorization"]["candidates"] == []


# ---------------------------------------------------------------- range mode


def test_range_exception_commit_passes_and_other_blocks(repo: Path) -> None:
    base = git(repo, "rev-parse", "HEAD")
    write(repo, "v1.0/ai/LOG.md", "accepted edit\n")
    exc_sha = commit(repo, "accepted exception")
    exceptions = {exc_sha: "test exception"}

    report = MODULE.check_range(base, "HEAD", repo, exceptions)
    assert not report["blocked"]
    assert report["exceptionCommits"][0]["commit"] == exc_sha

    assert MODULE.check_range(base, "HEAD", repo, {})["blocked"]

    write(repo, "v1.1/CHANGELOG.md", "second edit\n")
    commit(repo, "not accepted")
    report = MODULE.check_range(base, "HEAD", repo, exceptions)
    assert report["blocked"]
    assert len(report["violations"]) == 1


def test_range_commit_with_auth_doc_passes(repo: Path) -> None:
    base = git(repo, "rev-parse", "HEAD")
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"]))
    commit(repo, "authorized")
    report = MODULE.check_range(base, "HEAD", repo, {})
    assert not report["blocked"]
    assert report["authorizedChanges"]


def test_range_amend_removing_doc_is_caught(repo: Path) -> None:
    base = git(repo, "rev-parse", "HEAD")
    write(repo, "v1.1/CHANGELOG.md", "changed\n")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"]))
    commit(repo, "authorized")
    assert not MODULE.check_range(base, "HEAD", repo, {})["blocked"]
    git(repo, "rm", "-q", AUTH_DOC)
    git(repo, "commit", "-q", "--amend", "-m", "authorized (doc dropped)")
    assert MODULE.check_range(base, "HEAD", repo, {})["blocked"]


def test_range_unrelated_passes(repo: Path) -> None:
    base = git(repo, "rev-parse", "HEAD")
    write(repo, "src/app.py", "print(3)\n")
    commit(repo, "unrelated")
    assert not MODULE.check_range(base, "HEAD", repo, {})["blocked"]


def test_range_evil_merge_resolution_is_caught(repo: Path) -> None:
    base = git(repo, "rev-parse", "HEAD")
    git(repo, "checkout", "-q", "-b", "side")
    write(repo, "src/app.py", "print('side')\n")
    commit(repo, "side change")
    git(repo, "checkout", "-q", "main")
    write(repo, "src/other.py", "print('main')\n")
    commit(repo, "main change")
    git(repo, "merge", "-q", "--no-commit", "--no-ff", "side")
    write(repo, "v1.0/ai/LOG.md", "sneaked into the merge\n")
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "merge with extra frozen edit")
    report = MODULE.check_range(base, "HEAD", repo, {})
    assert report["blocked"]
    assert report["violations"][0]["frozenChanges"][0]["path"] == "v1.0/ai/LOG.md"


def test_range_clean_merge_of_accepted_commit_is_not_flagged(repo: Path) -> None:
    base = git(repo, "rev-parse", "HEAD")
    git(repo, "checkout", "-q", "-b", "feature")
    write(repo, "src/app.py", "print('feature')\n")
    commit(repo, "feature change")
    git(repo, "checkout", "-q", "main")
    write(repo, "v1.0/ai/LOG.md", "accepted\n")
    exc_sha = commit(repo, "accepted exception on main")
    git(repo, "checkout", "-q", "feature")
    git(repo, "merge", "-q", "--no-ff", "-m", "merge main into feature", "main")
    report = MODULE.check_range(base, "HEAD", repo, {exc_sha: "test exception"})
    assert not report["blocked"]
    assert [c["commit"] for c in report["exceptionCommits"]] == [exc_sha]


def test_range_side_branch_merged_with_ours_is_caught(repo: Path) -> None:
    base = git(repo, "rev-parse", "HEAD")
    git(repo, "checkout", "-q", "-b", "side")
    write(repo, "v1.1/CHANGELOG.md", "side frozen edit\n")
    side_sha = commit(repo, "side frozen edit")
    git(repo, "checkout", "-q", "main")
    write(repo, "src/other.py", "print('main')\n")
    commit(repo, "main change")
    git(repo, "merge", "-q", "-s", "ours", "--no-ff", "-m", "merge side with ours", "side")
    report = MODULE.check_range(base, "HEAD", repo, {})
    assert report["blocked"]
    assert [v["commit"] for v in report["violations"]] == [side_sha]


def _side_branch(repo: Path, *, authorized: bool, name: str = "side", path: str = "v1.1/CHANGELOG.md") -> str:
    """Create a branch with one frozen edit (optionally with its own auth doc); end on main."""
    git(repo, "checkout", "-q", "-b", name)
    write(repo, path, f"{name} frozen edit\n")
    if authorized:
        write(repo, f"docs/reviews/AUTH_{name}.md", auth_text([path]))
    sha = commit(repo, f"{name} frozen edit")
    git(repo, "checkout", "-q", "main")
    return sha


def _main_change(repo: Path) -> None:
    write(repo, "src/other.py", "print('main')\n")
    commit(repo, "main change")


def test_staged_merge_in_progress_ignores_reviewed_incoming_history(repo: Path) -> None:
    _side_branch(repo, authorized=True)
    _main_change(repo)
    git(repo, "merge", "-q", "--no-commit", "--no-ff", "side")
    assert not staged(repo)["blocked"]
    write(repo, "v1.0/ai/LOG.md", "evil edit\n")
    git(repo, "add", "-A")
    assert staged(repo)["blocked"]


def test_staged_merge_blocks_unchecked_frozen_commit_being_merged(repo: Path) -> None:
    side_sha = _side_branch(repo, authorized=False)  # e.g. committed with --no-verify
    _main_change(repo)
    git(repo, "merge", "-q", "--no-commit", "--no-ff", "side")
    report = staged(repo)
    assert report["blocked"]
    assert [v["commit"] for v in report["violations"]] == [side_sha]
    # The same commit passes once it is a recorded accepted exception.
    assert not MODULE.check_staged(repo, exceptions={side_sha: "test exception"})["blocked"]


def test_staged_merge_of_history_already_in_head_passes(repo: Path) -> None:
    # Frozen edit X (no authorization, no exception) is already in HEAD; the
    # merged branch contains X plus its own harmless commit.
    git(repo, "checkout", "-q", "-b", "feature")
    write(repo, "v1.0/ai/LOG.md", "old accepted history\n")
    commit(repo, "X frozen edit")
    git(repo, "checkout", "-q", "main")
    git(repo, "merge", "-q", "--ff-only", "feature")
    git(repo, "checkout", "-q", "feature")
    write(repo, "src/app.py", "print('feature')\n")
    commit(repo, "feature own change")
    git(repo, "checkout", "-q", "main")
    _main_change(repo)
    git(repo, "merge", "-q", "--no-commit", "--no-ff", "feature")
    report = staged(repo)
    assert not report["blocked"]
    assert report["mergedHeads"]


def test_staged_merge_main_into_branch_passes_with_exception(repo: Path) -> None:
    git(repo, "checkout", "-q", "-b", "feature")
    write(repo, "src/app.py", "print('feature')\n")
    commit(repo, "feature change")
    git(repo, "checkout", "-q", "main")
    write(repo, "v1.0/ai/LOG.md", "accepted\n")
    exc_sha = commit(repo, "accepted exception on main")
    git(repo, "checkout", "-q", "feature")
    git(repo, "merge", "-q", "--no-commit", "--no-ff", "main")
    assert MODULE.check_staged(repo, exceptions={exc_sha: "test exception"})["blocked"] is False
    assert MODULE.check_staged(repo, exceptions={})["blocked"] is True


def test_reflog_action_used_only_with_hook_merge(repo: Path, monkeypatch) -> None:
    _side_branch(repo, authorized=True)
    git(repo, "checkout", "side", "--", "v1.1/CHANGELOG.md")  # index now holds the incoming content
    monkeypatch.setenv("GIT_REFLOG_ACTION", "merge side")
    assert not MODULE.check_staged(repo, hook="merge")["blocked"]
    # N-3: without --hook merge the variable is ignored -> strict.
    assert MODULE.check_staged(repo)["blocked"]
    # Unresolvable branch words -> strict even with --hook merge.
    monkeypatch.setenv("GIT_REFLOG_ACTION", "merge no-such-branch")
    assert MODULE.check_staged(repo, hook="merge")["blocked"]
    monkeypatch.delenv("GIT_REFLOG_ACTION")
    assert MODULE.check_staged(repo, hook="merge")["blocked"]


def _install_merge_hook(repo: Path, tmp_path_factory) -> Path:
    hooks = tmp_path_factory.mktemp("hooks")
    marker = hooks / "action.txt"
    hook = hooks / "pre-merge-commit"
    hook.write_text(
        "#!/bin/sh\nset -eu\n"
        f'echo "$GIT_REFLOG_ACTION" > "{marker.as_posix()}"\n'
        f'python "{MODULE_PATH.as_posix()}" --hook merge --repo-root "$(git rev-parse --show-toplevel)"\n',
        encoding="utf-8",
        newline="\n",
    )
    hook.chmod(0o755)
    git(repo, "config", "core.hooksPath", hooks.as_posix())
    return marker


def test_pre_merge_commit_hook_passes_clean_merge_of_reviewed_commit(repo: Path, tmp_path_factory) -> None:
    marker = _install_merge_hook(repo, tmp_path_factory)
    _side_branch(repo, authorized=True)
    _main_change(repo)
    git(repo, "merge", "-q", "--no-ff", "-m", "clean merge", "side")
    assert marker.read_text().strip() == "merge side"  # the hook ran and the merge went through


def test_pre_merge_commit_hook_blocks_merge_of_unchecked_frozen_commit(repo: Path, tmp_path_factory) -> None:
    _install_merge_hook(repo, tmp_path_factory)
    _side_branch(repo, authorized=False)  # made with no hook active for pre-commit
    _main_change(repo)
    head_before = git(repo, "rev-parse", "HEAD")
    proc = subprocess.run(
        ["git", "-C", str(repo), "merge", "--no-ff", "-m", "should be blocked", "side"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    )
    assert proc.returncode != 0
    assert "BLOCKED" in proc.stderr
    assert git(repo, "rev-parse", "HEAD") == head_before


# ------------------------------------------------------------- exceptions/CLI


def test_real_accepted_exception_is_registered_with_full_sha() -> None:
    assert "52bbfe62fcff6ba419f96fe5bf4554b72a38caf4" in MODULE.ACCEPTED_EXCEPTIONS
    assert all(MODULE.FULL_SHA_RE.match(sha) for sha in MODULE.ACCEPTED_EXCEPTIONS)


def test_short_exception_sha_is_rejected(repo: Path) -> None:
    base = git(repo, "rev-parse", "HEAD")
    write(repo, "v1.0/ai/LOG.md", "accepted\n")
    sha = commit(repo, "accepted")
    with pytest.raises(MODULE.GitError):
        MODULE.check_range(base, "HEAD", repo, {sha[:12]: "short"})
    proc = run_cli(repo, "--base", base, "--head", "HEAD", "--exception-sha", sha[:12])
    assert proc.returncode == 2
    assert "40" in proc.stderr


def run_cli(repo: Path, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, str(MODULE_PATH), "--repo-root", str(repo), *args],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        env={**os.environ, "PYTHONUTF8": "1"},
    )


def test_cli_exit_codes_and_messages(repo: Path) -> None:
    assert run_cli(repo).returncode == 0
    write(repo, "v1.0/ai/LOG.md", "changed\n")
    git(repo, "add", "-A")
    proc = run_cli(repo)
    assert proc.returncode == 1
    assert "BLOCKED" in proc.stderr
    assert "Thư mục đóng băng" in proc.stderr
    assert "v1.0/ai/LOG.md" in proc.stderr
    as_json = run_cli(repo, "--json")
    assert as_json.returncode == 1
    assert json.loads(as_json.stdout)["blocked"] is True


def test_cli_range_with_exception_flag(repo: Path) -> None:
    base = git(repo, "rev-parse", "HEAD")
    write(repo, "v1.0/ai/LOG.md", "accepted\n")
    sha = commit(repo, "accepted")
    assert run_cli(repo, "--base", base, "--head", "HEAD").returncode == 1
    assert run_cli(repo, "--base", base, "--head", "HEAD", "--exception-sha", sha).returncode == 0


def test_git_error_fails_closed(repo: Path, tmp_path_factory) -> None:
    proc = run_cli(repo, "--base", "no-such-ref", "--head", "HEAD")
    assert proc.returncode == 2
    assert "fail closed" in proc.stderr
    not_repo = tmp_path_factory.mktemp("not_a_repo")
    assert run_cli(not_repo).returncode == 2
    assert run_cli(repo, "--head", "HEAD").returncode == 2


# ------------------------------------------------------------------ pre-push mode

ZERO = "0" * 40


def run_cli_stdin(repo: Path, stdin_text: str, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, str(MODULE_PATH), "--repo-root", str(repo), *args],
        input=stdin_text,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        env={**os.environ, "PYTHONUTF8": "1"},
    )


@pytest.fixture()
def pushrepo(repo: Path, tmp_path_factory) -> tuple[Path, Path]:
    """`repo` with a local bare `origin` that already has main (remote-tracking ref present)."""
    bare = tmp_path_factory.mktemp("bare") / "origin.git"
    git(repo, "init", "-q", "--bare", str(bare))
    git(repo, "remote", "add", "origin", bare.as_posix())
    git(repo, "push", "-q", "origin", "main")
    return repo, bare


def pp(ref: str, local: str, remote: str, remote_ref: str | None = None) -> str:
    return f"{ref} {local} {remote_ref or ref} {remote}\n"


def test_pre_push_new_branch_with_unpushed_frozen_commit_blocked(pushrepo) -> None:
    repo, _ = pushrepo
    git(repo, "checkout", "-q", "-b", "feat")
    write(repo, "v1.0/ai/LOG.md", "frozen edit\n")
    sha = commit(repo, "frozen edit")
    report = MODULE.check_pre_push(pp("refs/heads/feat", sha, ZERO), repo, {})
    assert report["blocked"]
    assert [v["commit"] for v in report["violations"]] == [sha]
    assert "not on any remote-tracking ref" in report["checkedRefs"][0]["scope"]


def test_pre_push_remote_range_with_frozen_commit_blocked(pushrepo) -> None:
    repo, _ = pushrepo
    remote_sha = git(repo, "rev-parse", "HEAD")
    write(repo, "v1.1/CHANGELOG.md", "frozen edit\n")
    sha = commit(repo, "frozen edit")
    report = MODULE.check_pre_push(pp("refs/heads/main", sha, remote_sha), repo, {})
    assert report["blocked"]
    assert report["checkedRefs"][0]["scope"].startswith(remote_sha[:12] + "..")
    # Accepted as an exception (or authorized) it passes.
    assert not MODULE.check_pre_push(pp("refs/heads/main", sha, remote_sha), repo, {sha: "test"})["blocked"]


def test_pre_push_clean_push_ok_and_empty_stdin_ok(pushrepo) -> None:
    repo, _ = pushrepo
    remote_sha = git(repo, "rev-parse", "HEAD")
    write(repo, "src/app.py", "print(2)\n")
    sha = commit(repo, "clean")
    assert not MODULE.check_pre_push(pp("refs/heads/main", sha, remote_sha), repo, {})["blocked"]
    assert not MODULE.check_pre_push("", repo, {})["blocked"]
    assert not MODULE.check_pre_push("\n\n", repo, {})["blocked"]


def test_pre_push_authorized_frozen_commit_passes(pushrepo) -> None:
    repo, _ = pushrepo
    remote_sha = git(repo, "rev-parse", "HEAD")
    write(repo, "v1.1/CHANGELOG.md", "frozen edit\n")
    write(repo, AUTH_DOC, auth_text(["v1.1/CHANGELOG.md"]))
    sha = commit(repo, "authorized frozen edit")
    assert not MODULE.check_pre_push(pp("refs/heads/main", sha, remote_sha), repo, {})["blocked"]


def test_pre_push_delete_line_is_skipped(pushrepo) -> None:
    repo, _ = pushrepo
    remote_sha = git(repo, "rev-parse", "HEAD")
    report = MODULE.check_pre_push(pp("(delete)", ZERO, remote_sha, "refs/heads/old"), repo, {})
    assert not report["blocked"]
    assert report["checkedRefs"][0]["scope"] == "skipped (delete)"


def test_pre_push_unknown_remote_sha_falls_back_to_unpushed_commits(pushrepo) -> None:
    repo, _ = pushrepo
    write(repo, "v1.0/ai/LOG.md", "frozen edit\n")
    sha = commit(repo, "frozen edit")
    report = MODULE.check_pre_push(pp("refs/heads/main", sha, "ab" * 20), repo, {})
    assert report["blocked"]
    assert "not on any remote-tracking ref" in report["checkedRefs"][0]["scope"]


def test_pre_push_garbage_line_exits_2(pushrepo) -> None:
    repo, _ = pushrepo
    for bad in ("garbage\n", "refs/heads/main nothex refs/heads/main " + ZERO + "\n", "a b c\n"):
        proc = run_cli_stdin(repo, bad, "--pre-push")
        assert proc.returncode == 2, bad
        assert "fail closed" in proc.stderr


def test_pre_push_cli_blocked_and_ok(pushrepo) -> None:
    repo, _ = pushrepo
    remote_sha = git(repo, "rev-parse", "HEAD")
    assert run_cli_stdin(repo, "", "--pre-push").returncode == 0
    write(repo, "v1.0/ai/LOG.md", "frozen edit\n")
    sha = commit(repo, "frozen edit")
    proc = run_cli_stdin(repo, pp("refs/heads/main", sha, remote_sha), "--pre-push")
    assert proc.returncode == 1
    assert "BLOCKED" in proc.stderr and "Thư mục đóng băng" in proc.stderr
    assert run_cli_stdin(repo, pp("refs/heads/main", sha, remote_sha), "--pre-push", "--exception-sha", sha).returncode == 0
    assert run_cli_stdin(repo, "", "--pre-push", "--base", "HEAD").returncode == 2


def _install_pre_push_hook(repo: Path, tmp_path_factory) -> None:
    hooks = tmp_path_factory.mktemp("pphooks")
    hook = hooks / "pre-push"
    hook.write_text(
        "#!/bin/sh\nset -eu\n"
        'push_refs="$(cat)"\n'
        f'printf \'%s\\n\' "$push_refs" | python "{MODULE_PATH.as_posix()}" --pre-push '
        '--repo-root "$(git rev-parse --show-toplevel)"\n',
        encoding="utf-8",
        newline="\n",
    )
    hook.chmod(0o755)
    git(repo, "config", "core.hooksPath", hooks.as_posix())


def test_real_git_push_through_hook_is_refused_for_frozen_commit(pushrepo, tmp_path_factory) -> None:
    repo, bare = pushrepo
    _install_pre_push_hook(repo, tmp_path_factory)
    remote_before = git(repo, "--git-dir", bare.as_posix(), "rev-parse", "main")
    write(repo, "v1.0/ai/LOG.md", "frozen edit\n")
    commit(repo, "frozen edit")
    proc = subprocess.run(
        ["git", "-C", str(repo), "push", "origin", "main"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    )
    assert proc.returncode != 0
    assert "BLOCKED" in proc.stderr
    assert git(repo, "--git-dir", bare.as_posix(), "rev-parse", "main") == remote_before


def test_real_git_push_through_hook_allows_clean_push_and_new_branch(pushrepo, tmp_path_factory) -> None:
    repo, bare = pushrepo
    _install_pre_push_hook(repo, tmp_path_factory)
    write(repo, "src/app.py", "print(2)\n")
    commit(repo, "clean")
    git(repo, "push", "-q", "origin", "main")
    git(repo, "checkout", "-q", "-b", "feat")
    write(repo, "src/app.py", "print(3)\n")
    commit(repo, "clean on feat")
    git(repo, "push", "-q", "origin", "feat")
    assert git(repo, "--git-dir", bare.as_posix(), "rev-parse", "feat") == git(repo, "rev-parse", "feat")


# ----------------------------------------- introduction anchor / --since-introduction

CHECKER_REL = "governance/compat/check_frozen_folder_edits.py"


def add_checker(repo: Path, message: str = "add the frozen folder checker") -> str:
    write(repo, CHECKER_REL, MODULE_PATH.read_text(encoding="utf-8"))
    return commit(repo, message)


def test_anchor_is_none_without_an_adding_commit(repo: Path) -> None:
    assert MODULE.introduction_anchor(repo) is None


def test_anchor_is_parent_of_the_oldest_adding_commit(repo: Path) -> None:
    parent = git(repo, "rev-parse", "HEAD")
    add_checker(repo)
    assert MODULE.introduction_anchor(repo) == parent
    git(repo, "rm", "-q", CHECKER_REL)
    git(repo, "commit", "-q", "-m", "remove the checker")
    write(repo, CHECKER_REL, MODULE_PATH.read_text(encoding="utf-8") + "\n# re-added\n")
    commit(repo, "re-add the checker")
    assert MODULE.introduction_anchor(repo) == parent  # still the OLDEST adding commit


def test_pre_push_fallback_ignores_commits_before_the_anchor(pushrepo) -> None:
    repo, _ = pushrepo
    git(repo, "checkout", "-q", "-b", "feat")
    write(repo, "v1.0/ai/LOG.md", "frozen edit before the rule\n")
    before = commit(repo, "frozen edit before the rule")
    add_checker(repo)
    write(repo, "v1.1/CHANGELOG.md", "frozen edit after the rule\n")
    after = commit(repo, "frozen edit after the rule")
    local = git(repo, "rev-parse", "HEAD")
    report = MODULE.check_pre_push(pp("refs/heads/feat", local, ZERO), repo, {})
    assert report["anchor"] == before
    assert [v["commit"] for v in report["violations"]] == [after]
    assert "after anchor" in report["checkedRefs"][0]["scope"]


def test_since_introduction_scans_only_after_the_anchor(repo: Path) -> None:
    write(repo, "v1.0/ai/LOG.md", "frozen edit before the rule\n")
    commit(repo, "frozen edit before the rule")
    add_checker(repo)
    write(repo, "v1.1/CHANGELOG.md", "frozen edit after the rule\n")
    after = commit(repo, "frozen edit after the rule")
    report = MODULE.check_since_introduction("HEAD", repo, {})
    assert report["mode"] == "since-introduction"
    assert [v["commit"] for v in report["violations"]] == [after]
    assert not MODULE.check_since_introduction("HEAD", repo, {after: "test"})["blocked"]
    assert not MODULE.check_since_introduction(f"{after}~1", repo, {})["blocked"]


def test_since_introduction_cli(repo: Path) -> None:
    proc = run_cli(repo, "--since-introduction")
    assert proc.returncode == 2 and "no introduction anchor" in proc.stderr
    add_checker(repo)
    assert run_cli(repo, "--since-introduction").returncode == 0
    write(repo, "v1.1/CHANGELOG.md", "frozen edit after the rule\n")
    commit(repo, "frozen edit after the rule")
    assert run_cli(repo, "--since-introduction").returncode == 1
    assert run_cli(repo, "--since-introduction", "--head", "HEAD~1").returncode == 0
    assert run_cli(repo, "--since-introduction", "--base", "HEAD").returncode == 2


def test_pre_push_remote_option_limits_the_pushed_already_exclusion(pushrepo, tmp_path_factory) -> None:
    repo, _ = pushrepo
    other = tmp_path_factory.mktemp("other") / "other.git"
    git(repo, "init", "-q", "--bare", str(other))
    git(repo, "remote", "add", "other", other.as_posix())
    git(repo, "checkout", "-q", "-b", "feat")
    add_checker(repo)
    write(repo, "v1.1/CHANGELOG.md", "frozen edit\n")
    sha = commit(repo, "frozen edit")
    git(repo, "push", "-q", "other", "feat")  # now refs/remotes/other/feat contains it
    line = pp("refs/heads/feat", sha, ZERO)
    assert not MODULE.check_pre_push(line, repo, {})["blocked"]  # any remote: already pushed
    assert not MODULE.check_pre_push(line, repo, {}, remote="other")["blocked"]
    report = MODULE.check_pre_push(line, repo, {}, remote="origin")
    assert report["blocked"] and "refs/remotes/origin" in report["checkedRefs"][0]["scope"]
    proc = run_cli_stdin(repo, line, "--pre-push", "--remote", "origin")
    assert proc.returncode == 1
    assert run_cli_stdin(repo, line, "--pre-push", "--remote", "").returncode == 0  # empty = all remotes
    assert run_cli_stdin(repo, line, "--remote", "origin").returncode == 2  # --remote needs --pre-push


# ------------------------------------------------------------ CI snippet (bash)


def _workflow_step_script() -> str | None:
    workflow = REAL_REPO_ROOT / ".github" / "workflows" / "cvf-static-ci.yml"
    if not workflow.is_file():
        return None
    lines = workflow.read_text(encoding="utf-8").splitlines()
    try:
        start = lines.index("      - name: Frozen folder edit check (range)")
    except ValueError:
        return None
    assert lines[start + 1] == "        run: |"
    body = []
    for ln in lines[start + 2 :]:
        if ln.strip() and not ln.startswith("          "):
            break
        body.append(ln[10:] if ln.startswith("          ") else "")
    return "\n".join(body) + "\n"


def _git_bash() -> str | None:
    if os.name != "nt":
        import shutil

        return shutil.which("bash")
    import shutil

    git_exe = shutil.which("git")
    if not git_exe:
        return None
    for parent in Path(git_exe).resolve().parents:
        candidate = parent / "bin" / "bash.exe"
        if candidate.is_file():
            return str(candidate)
    return None


@pytest.fixture()
def ci_repo(repo: Path) -> tuple[Path, str, str]:
    add_checker(repo)
    anchor_child = git(repo, "rev-parse", "HEAD")
    write(repo, "v1.1/CHANGELOG.md", "frozen edit after the rule\n")
    commit(repo, "frozen edit after the rule")
    return repo, anchor_child, git(repo, "rev-parse", "HEAD")


def _run_ci(repo: Path, script: str, base: str, head: str) -> subprocess.CompletedProcess:
    bash = _git_bash()
    if bash is None:
        pytest.skip("no bash available")
    env = {
        **os.environ,
        "BASE_SHA": base,
        "HEAD_SHA": head,
        "PATH": str(Path(sys.executable).parent) + os.pathsep + os.environ.get("PATH", ""),
    }
    return subprocess.run(
        [bash, "-c", script],
        cwd=repo,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    )


def test_ci_snippet_unresolvable_base_falls_back_to_since_introduction(ci_repo) -> None:
    script = _workflow_step_script()
    if script is None:
        pytest.skip("workflow step not shipped in this checkout")
    repo, _, head = ci_repo
    proc = _run_ci(repo, script, "origin/main", head)  # no origin in the temp repo
    assert proc.returncode == 1
    assert "checking everything since the checker was introduced" in proc.stdout
    assert "BLOCKED" in proc.stderr


def test_ci_snippet_base_equal_to_head_uses_since_introduction(ci_repo) -> None:
    script = _workflow_step_script()
    if script is None:
        pytest.skip("workflow step not shipped in this checkout")
    repo, _, head = ci_repo
    proc = _run_ci(repo, script, head, head)
    assert proc.returncode == 1 and "since the checker was introduced" in proc.stdout


def test_ci_snippet_normal_base_runs_the_range(ci_repo) -> None:
    script = _workflow_step_script()
    if script is None:
        pytest.skip("workflow step not shipped in this checkout")
    repo, anchor_child, head = ci_repo
    proc = _run_ci(repo, script, anchor_child, head)
    assert proc.returncode == 1 and "since the checker was introduced" not in proc.stdout
    clean = _run_ci(repo, script, head, anchor_child)  # base after head -> empty range, resolves normally
    assert clean.returncode == 0, clean.stderr


def test_ci_snippet_fails_closed_when_no_anchor_exists(repo: Path) -> None:
    script = _workflow_step_script()
    if script is None:
        pytest.skip("workflow step not shipped in this checkout")
    write(repo, CHECKER_REL, MODULE_PATH.read_text(encoding="utf-8"))
    git(repo, "add", "-A")  # checker present on disk but never committed -> no anchor
    head = git(repo, "rev-parse", "HEAD")
    proc = _run_ci(repo, script, head, head)
    assert proc.returncode == 2 and "no introduction anchor" in proc.stderr


# ------------------------------------------------------------ hook wiring guard

HOOK_FILES = {
    # path -> flags that must appear in its single checker call
    ".githooks/pre-commit": (),
    ".githooks/pre-merge-commit": ("--hook merge",),
    ".githooks/pre-push": ("--pre-push", '--remote "${1:-}"'),
    # source of the public .githooks/pre-push (copied byte-for-byte by cvf-public-sync.ps1)
    "scripts/cvf-public-pre-push-hook.sh": ("--pre-push", '--remote "${1:-}"'),
}
SPECIAL_FLAGS = ("--hook merge", "--pre-push", "--remote")


@pytest.mark.parametrize("rel", sorted(HOOK_FILES))
def test_hooks_call_the_checker_fail_closed(rel: str) -> None:
    hook_path = REAL_REPO_ROOT / rel
    if not hook_path.is_file():
        pytest.skip(f"{rel} is not shipped in this checkout")  # e.g. public repo ships only pre-push
    lines = hook_path.read_text(encoding="utf-8").splitlines()
    calls = [ln for ln in lines if "check_frozen_folder_edits.py" in ln and not ln.lstrip().startswith("#")]
    assert len(calls) == 1, f"{rel} must call check_frozen_folder_edits.py exactly once"
    assert "|| true" not in calls[0] and "if !" not in calls[0]
    assert "set -eu" in lines
    expected = HOOK_FILES[rel]
    for flag in expected:
        assert flag in calls[0], f"{rel}: call must contain {flag}"
    for flag in SPECIAL_FLAGS:  # each special flag only in the hooks that own it
        assert (flag in calls[0]) == any(e.startswith(flag) for e in expected), f"{rel}: unexpected {flag}"
    if "--pre-push" in expected:
        # stdin must be read once, before anything else, and fed to the checker.
        code = [ln for ln in lines if ln.strip() and not ln.lstrip().startswith("#")]
        assert code.index('push_refs="$(cat)"') < code.index(calls[0])
        assert '"$push_refs"' in calls[0]
        assert any("</dev/null" in ln for ln in lines if ln.lstrip().startswith("#"))


def test_ci_workflow_runs_the_range_check_when_present() -> None:
    workflow = REAL_REPO_ROOT / ".github" / "workflows" / "cvf-static-ci.yml"
    if not workflow.is_file():
        pytest.skip("cvf-static-ci.yml is not shipped in this checkout")
    text = workflow.read_text(encoding="utf-8")
    assert "Frozen folder edit check (range)" in text
    calls = [ln for ln in text.splitlines() if "check_frozen_folder_edits.py" in ln]
    assert len(calls) == 2
    assert sum("--base" in ln and "--head" in ln for ln in calls) == 1
    assert sum("--since-introduction" in ln and "--head" in ln for ln in calls) == 1
    assert not any("|| true" in ln for ln in calls)
    assert "continue-on-error" not in text.split("Frozen folder edit check (range)")[1].split("- name:")[0]
