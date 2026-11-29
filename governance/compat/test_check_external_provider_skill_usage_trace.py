# Text Encoding Exception: Vietnamese probe sentences for claim detection are kept literally.
import unittest

from governance.compat import check_external_provider_skill_usage_trace as checker


class ExternalProviderSkillUsageTraceTests(unittest.TestCase):
    def test_no_usage_claim_passes_without_block(self) -> None:
        text = "This artifact defines a policy for when agents use provider skills."
        self.assertEqual(checker.check_text("docs/reviews/example.md", text), [])

    def test_usage_claim_requires_trace_block(self) -> None:
        text = "The worker used openai-docs skill and consumed its answer."
        violations = checker.check_text("docs/reviews/example.md", text)
        self.assertTrue(any("requires" in violation.message for violation in violations))

    def test_usage_claim_requires_used_disposition(self) -> None:
        text = """
The worker invoked external provider skill output.

## External Provider Skill Usage Trace

| Field | Value |
|---|---|
| Usage disposition | NOT_USED_WITH_REASON |
| Provider skill name | openai-docs |
| Provider owner | Codex |
| Invocation context | documentation lookup |
| Output consumed by CVF | source citation routing |
| CVF source-of-truth promotion path | source verification block |
| Evidence artifact | this review |
| Authority boundary | not CVF canonical authority until source-verified |
"""
        violations = checker.check_text("docs/reviews/example.md", text)
        self.assertTrue(any("Usage disposition" in violation.message for violation in violations))

    def test_complete_trace_passes(self) -> None:
        text = """
The worker used provider skill openai-docs for documentation lookup.

## External Provider Skill Usage Trace

| Field | Value |
|---|---|
| Usage disposition | USED_WITH_TRACE |
| Provider skill name | openai-docs |
| Provider owner | Codex |
| Invocation context | documentation lookup |
| Output consumed by CVF | source citation routing |
| CVF source-of-truth promotion path | Source Verification Block in this review |
| Evidence artifact | docs/reviews/example.md |
| Authority boundary | provider output is not CVF canonical authority until source-verified |
"""
        self.assertEqual(checker.check_text("docs/reviews/example.md", text), [])

    def test_template_before_actual_trace_uses_actual_trace(self) -> None:
        text = """
## Required External Provider Skill Usage Trace

```text
## External Provider Skill Usage Trace

| Field | Value |
|---|---|
| Usage disposition | USED_WITH_TRACE or NOT_USED_WITH_REASON |
```

## External Provider Skill Usage Trace

| Field | Value |
|---|---|
| Usage disposition | NOT_USED_WITH_REASON |
| Provider skill name | N/A with reason |
| Provider owner | N/A with reason |
| Invocation context | N/A with reason |
| Output consumed by CVF | N/A with reason |
| CVF source-of-truth promotion path | N/A with reason |
| Evidence artifact | docs/reference/example.md |
| Authority boundary | no provider output; provider output would be not CVF canonical authority |
"""
        self.assertEqual(checker.check_text("docs/reference/example.md", text), [])

    def test_incomplete_used_trace_fails(self) -> None:
        text = """
providerSkillUsed: true

## External Provider Skill Usage Trace

| Field | Value |
|---|---|
| Usage disposition | USED_WITH_TRACE |
| Provider skill name | N/A with reason |
| Provider owner | Codex |
| Invocation context | docs lookup |
| Output consumed by CVF | summary |
| CVF source-of-truth promotion path | review |
| Evidence artifact | docs/reviews/example.md |
| Authority boundary | provider output is not CVF canonical authority until source-verified |
"""
        violations = checker.check_text("docs/reviews/example.md", text)
        self.assertTrue(any("Provider skill name" in violation.message for violation in violations))


class ClaimDetectionTests(unittest.TestCase):
    """Accounting plugin audit 2026-11-29: plugin, connector, Vietnamese,
    wrapped lines and clause-level guardrails."""

    CLAIMS = (
        "Used Accounting Skill to prepare the consumed output.",
        "Used Accounting Plugin to prepare the consumed output.",
        "Invoked the QuickBooks connector and consumed its export.",
        "Đã sử dụng Accounting Plugin và dùng báo cáo làm căn cứ.",
        "Used Accounting Skill; output should be reviewed.",
        "Used Accounting Skill to reconcile; the reviewer checker is Lan.",
        "Ran the Accounting skill to see if the totals match.",
        "We used the OpenAI Accounting\nskill to reconcile October and consumed its table.",
        "- Used the OpenAI\n  Accounting plugin for the October ledger.",
        "The worker used openai-docs skill and consumed its answer.",
        "Called the `accounting` plugin and consumed the reconciliation.",
        "Invoked $accounting skill for the ledger check.",
        "providerSkillUsed: true",
        "Provider skill used: Accounting",
        "Nevertheless, Claude used the Accounting Skill.",
        "Whenever possible we used the Accounting Skill.",
        "Điều này khiến agent đã dùng plugin Accounting.",
        "Claude used the anthropic-skills:xlsx skill.",
        "Codex ran the PDF skills.",
    )
    NOT_CLAIMS = (
        "Do not use Accounting Skill without permission.",
        "No provider skill was used for this review.",
        "This artifact defines a policy for when agents use provider skills.",
        "Agents must record when they used a provider skill.",
        "The checker flags lines that used a provider skill.",
        "If the agent used the accounting plugin, record it.",
        "Nếu đã dùng plugin kế toán thì phải ghi trace.",
        "Chưa dùng plugin nào.",
        "```\nUsed Accounting Skill in a fenced block\n```",
        "The ASCP-P1-P3 live exemplar used a different\nskill ID.",
        "It used the derived pack instead of the full upstream skill library.",
        "Ran enumeration commands to discover all Web skill/template surfaces.",
        "Ran the risk model and skill-index generators.",
        "The worker used the CVF skill loader.",
        "We have not used the Accounting Skill.",
        "No agent used the Accounting Skill.",
        "We used the WEB plugin.",
        "We used the Cvf skill.",
        "Agent đã dùng skill CVF để định tuyến.",
        "Agent đã chạy checker skill của CVF.",
        "If the run fails, e.g. we used the Accounting Skill, stop.",
    )

    def test_claims_are_detected(self) -> None:
        for text in self.CLAIMS:
            with self.subTest(text=text):
                self.assertTrue(checker.has_provider_skill_usage_claim(text))

    def test_rules_descriptions_and_plain_words_are_not_claims(self) -> None:
        for text in self.NOT_CLAIMS:
            with self.subTest(text=text):
                self.assertFalse(checker.has_provider_skill_usage_claim(text))

    def test_vietnamese_claim_requires_trace_block(self) -> None:
        text = "Đã dùng plugin Accounting để đối chiếu công nợ."
        violations = checker.check_text("docs/reviews/example.md", text)
        self.assertTrue(any("requires" in violation.message for violation in violations))


class ChangedFilesTests(unittest.TestCase):
    """The hooks call --base HEAD --head HEAD; staged and new files must count."""

    def test_head_range_includes_worktree_paths(self) -> None:
        calls = []

        def fake_git(args):
            calls.append(args)
            if "diff" in args:
                return 0, "", ""
            self.assertIn("core.quotepath=false", args)
            self.assertIn("-z", args)
            return (
                0,
                "M  docs/reviews/staged.md\0?? docs/reviews/mới đây.md\0"
                "R  docs/reviews/renamed.md\0old.md\0 D docs/reviews/gone.md\0",
                "",
            )

        original = checker._run_git
        checker._run_git = fake_git
        try:
            paths = checker.changed_files("HEAD", "HEAD")
        finally:
            checker._run_git = original
        self.assertEqual(
            paths,
            [
                "docs/reviews/gone.md",
                "docs/reviews/mới đây.md",
                "docs/reviews/renamed.md",
                "docs/reviews/staged.md",
            ],
        )
        self.assertTrue(any("status" in call for call in calls))

    def test_explicit_range_does_not_read_worktree(self) -> None:
        calls = []

        def fake_git(args):
            calls.append(args)
            return 0, "docs/reviews/a.md\0docs/reviews/b c.md\0", ""

        original = checker._run_git
        checker._run_git = fake_git
        try:
            paths = checker.changed_files("abc123", "def456")
        finally:
            checker._run_git = original
        self.assertEqual(paths, ["docs/reviews/a.md", "docs/reviews/b c.md"])
        self.assertFalse(any("status" in call for call in calls))

    def test_git_status_failure_fails_closed(self) -> None:
        def fake_git(args):
            if "diff" in args:
                return 0, "", ""
            return 128, "", "fatal: not a git repository"

        original = checker._run_git
        checker._run_git = fake_git
        try:
            with self.assertRaises(RuntimeError):
                checker.changed_files("HEAD", "HEAD")
        finally:
            checker._run_git = original


if __name__ == "__main__":
    unittest.main()
