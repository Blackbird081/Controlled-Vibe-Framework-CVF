import { test, expect, type Page } from '@playwright/test';
import { seedStorage, login, openSettingsModal } from './utils';

// Text Encoding Exception: Vietnamese selectors verify the bilingual Settings surface.
// All tests in this spec use mock mode (NEXT_PUBLIC_CVF_MOCK_AI=1); the Settings
// modal edits an unsaved local draft, so no provider call is made.
// Run under: npx playwright test --config playwright.config.mock.ts tests/e2e/provider-lane-ui.spec.ts
//
// Product change (commit c9d989a24, account-scoped assistant model selection):
// Settings no longer renders the per-provider lane evidence badges (Certified /
// Experimental / "Fresh live proof pending") that L-003 originally asserted, and
// ProviderSwitcher is not mounted in the app shell. The Settings provider list now
// states which providers the governed route can run. These tests assert that
// current behaviour; the badge rendering itself stays covered by the unit test
// src/components/Settings.test.tsx (ProviderSwitcher). The no-parity-language
// guard from L-003 is kept.
const UNSUPPORTED_NOTE = /Chưa hỗ trợ nhà cung cấp này trong quy trình có kiểm soát|Not supported on the governed route/i;
const DESCRIPTIONS = {
    alibaba: /Qwen Plus Character, Qwen Flash Character/,
    openai: /GPT-6 Luna, GPT-6\.1 Terra, GPT-4o mini, GPT-4o/,
    gemini: /Gemini 4 (và|and) Gemini Flash-Lite/,
    openrouter: /Nhiều mô hình AI|Multi-model hub/,
    deepseek: /DeepSeek V4\.1 Flash (và|and) V4 Pro/,
};

test.beforeEach(async ({ page }) => {
    await seedStorage(page);
});

/** The unsupported-route note paragraph that follows a provider's description line, if any. */
function unsupportedNoteFor(page: Page, description: RegExp) {
    return page.getByText(description).first().locator('xpath=following-sibling::p').filter({ hasText: UNSUPPORTED_NOTE });
}

test('Settings offers Alibaba character models on the governed route', async ({ page }) => {
    await login(page);
    await openSettingsModal(page);

    await expect(page.getByText(DESCRIPTIONS.alibaba).first()).toBeVisible({ timeout: 20_000 });
    await expect(unsupportedNoteFor(page, DESCRIPTIONS.alibaba)).toHaveCount(0);

    // Enabling the lane (unsaved draft) exposes exactly the character model catalog.
    await page.getByText('Alibaba DashScope').first().locator('xpath=ancestor::div[contains(@class,"border-2")][1]')
        .getByRole('button').first().click();
    const model = page.locator('#settings-model-alibaba');
    await expect(model).toBeVisible({ timeout: 5_000 });
    const offered = await model.locator('option').evaluateAll(options => options.map(o => (o as HTMLOptionElement).value));
    expect(offered).toEqual(['qwen-plus-character', 'qwen-flash-character']);
});

test('Settings marks DeepSeek, Gemini and OpenRouter unsupported on the governed route', async ({ page }) => {
    await login(page);
    await openSettingsModal(page);

    await expect(page.getByText(/deepseek/i).first()).toBeVisible({ timeout: 20_000 });
    for (const description of [DESCRIPTIONS.deepseek, DESCRIPTIONS.gemini, DESCRIPTIONS.openrouter]) {
        await expect(unsupportedNoteFor(page, description)).toHaveCount(1);
    }
    await expect(unsupportedNoteFor(page, DESCRIPTIONS.openai)).toHaveCount(0);
});

test('Default provider choice can select only governed-route providers', async ({ page }) => {
    await login(page);
    await openSettingsModal(page);

    await page.getByRole('button', { name: /Tùy chọn|Preferences/i }).click();
    const select = page.locator('select').filter({ has: page.locator('option[value="deepseek"]') }).first();
    await expect(select).toBeVisible({ timeout: 20_000 });
    for (const supported of ['openai', 'alibaba']) {
        await expect(select.locator(`option[value="${supported}"]`)).toBeEnabled();
    }
    for (const unsupported of ['deepseek', 'gemini', 'openrouter']) {
        await expect(select.locator(`option[value="${unsupported}"]`)).toBeDisabled();
    }
});

test('Provider section contains no parity or quality comparison language', async ({ page }) => {
    await login(page);
    await openSettingsModal(page);

    // Scan the full settings page for disallowed parity claims
    const fullText = await page.locator('main, [role="main"], body').first().textContent();
    expect(fullText).not.toMatch(/fastest|cheapest|best provider|equal quality|parity/i);

    // The governed-route status language SHOULD be present on the provider list.
    await expect(page.getByText(UNSUPPORTED_NOTE).first()).toBeVisible({ timeout: 5_000 });
});
