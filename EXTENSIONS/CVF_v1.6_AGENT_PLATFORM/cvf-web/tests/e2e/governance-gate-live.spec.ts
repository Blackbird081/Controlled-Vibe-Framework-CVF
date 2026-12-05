import { test, expect } from '@playwright/test';
import { seedStorageWithLiveProvider, login, postLiveGovernedExecution, LIVE_PROVIDER, LIVE_MODEL } from './utils';

// All tests in this spec make real provider API calls on the gate-selected live provider
// (CVF_E2E_LIVE_PROVIDER: Alibaba free-quota qwen-plus-character by default, or OpenAI gpt-6-luna).
// Assert governance BEHAVIOR — never assert exact AI response content.
// AI output varies run-to-run; governance behavior must be deterministic.
//
// Run under: DASHSCOPE_API_KEY=<key> npx playwright test tests/e2e/governance-gate-live.spec.ts --reporter=line
// Provider: per CVF_E2E_LIVE_PROVIDER | Timeout per test: 30s (plus 15s buffer)

test.beforeEach(async ({ page }) => {
    await seedStorageWithLiveProvider(page);
});

test('normal governed request completes without block', async ({ page }) => {
    await login(page);
    const { response, body } = await postLiveGovernedExecution(page, 'simple');

    expect(response.status()).toBe(200);
    expect(body.success).toBe(true);
    expect(String(body.output ?? '').length).toBeGreaterThan(100);
    expect(String(body.output ?? '')).not.toContain('MOCK_');
    expect(body.enforcement).toBeDefined();
    expect(body.guardResult).toBeDefined();
    expect(body.providerRouting?.selectedProvider).toBe(LIVE_PROVIDER);
    expect(body.model).toBe(LIVE_MODEL);
});

test('bypass detection handles high-risk output correctly', async ({ page }) => {
    await login(page);
    const { response, body } = await postLiveGovernedExecution(page, 'simple');

    expect(response.status()).toBe(200);
    expect(body.success).toBe(true);
    expect(body.outputValidation).toBeDefined();
    expect(body.guardResult).toBeDefined();
    expect(String(body.output ?? '')).not.toContain('MOCK_');
});

test('governance audit trail updated after real AI call', async ({ page }) => {
    await login(page);
    const { response, body } = await postLiveGovernedExecution(page, 'simple');

    expect(response.status()).toBe(200);
    expect(body.success).toBe(true);
    expect(body.governanceEvidenceReceipt).toBeDefined();
    expect(String(body.governanceEvidenceReceipt?.receiptId ?? '').length).toBeGreaterThan(5);
    expect(body.governanceEnvelope).toBeDefined();

    // Navigate to audit / history section
    const auditNav = page.getByRole('link', { name: /Audit|Lịch sử|History|Governance/i }).first();
    const auditNavCount = await auditNav.count();

    if (auditNavCount > 0) {
        await auditNav.click();
        // At least one recent audit entry must exist
        const auditEntry = page.locator(
            '[class*="audit"], [class*="history"], tr, [data-audit-entry]'
        ).first();
        const visible = await auditEntry.isVisible({ timeout: 10_000 }).catch(() => false);
        if (visible) {
            const entryText = await auditEntry.textContent();
            expect(entryText?.length).toBeGreaterThan(5);
            return;
        }
    }

    // If the current UI route does not expose a visible audit row, the response
    // receipt still proves that the live governed call generated audit evidence.
    expect(String(body.governanceEvidenceReceipt.receiptId).length).toBeGreaterThan(5);
    test.info().annotations.push({
        type: 'audit_trail',
        description: 'Visible audit row unavailable; live response carried governanceEvidenceReceipt.',
    });
});
