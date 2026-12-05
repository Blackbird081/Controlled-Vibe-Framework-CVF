import { expect, Page, request as playwrightRequest } from '@playwright/test';
import { createHmac } from 'node:crypto';

// Text Encoding Exception: localized Vietnamese UI labels are intentional
// selector fixtures required to verify the bilingual operator surface.

const DEFAULT_SETTINGS = {
    providers: {
        gemini: { apiKey: 'mock-key', enabled: true, selectedModel: 'gemini-2.5-flash' },
        openai: { apiKey: '', enabled: false, selectedModel: 'gpt-4o' },
        anthropic: { apiKey: '', enabled: false, selectedModel: 'claude-sonnet-4-20250514' },
    },
    preferences: {
        defaultProvider: 'gemini',
        defaultExportMode: 'simple',
        defaultLanguage: 'vi',
        autoSaveHistory: true,
        showWelcomeTour: false,
    },
};

export async function seedStorage(page: Page) {
    await page.addInitScript((settings) => {
        localStorage.setItem('cvf_settings', JSON.stringify(settings));
        localStorage.setItem('cvf_onboarding_complete', 'true');
        localStorage.setItem('cvf_onboarding_seen', '1');
        localStorage.setItem('cvf_setup_banner_dismissed', 'true');
    }, DEFAULT_SETTINGS);
}

/**
 * Post-login readiness: the outcome-first Home is hydrated once its goal input
 * ("Bạn muốn tạo gì?" / "What do you want to create?") is enabled. The template
 * cards (for example Phân tích Chiến lược) now live behind the template library
 * toggle, so they are no longer a first-paint readiness signal.
 */
export async function expectHomeReady(page: Page) {
    await expect(page.getByRole('textbox', { name: HOME_GOAL_INPUT_NAME })).toBeEnabled({ timeout: 45_000 });
}

/** Login form fields (stable ids; the sample-account placeholders were removed from the form). */
export const LOGIN_USERNAME_INPUT = '#cvf-login-username';
export const LOGIN_PASSWORD_INPUT = '#cvf-login-password';

export const HOME_GOAL_INPUT_NAME = /Bạn muốn tạo gì|What do you want to create/i;

async function signInViaNextAuth(page: Page, username: string, password: string): Promise<boolean> {
    const csrfResponse = await page.request.get('/api/auth/csrf');
    if (!csrfResponse.ok()) return false;

    const csrfBody = await csrfResponse.json() as { csrfToken?: string };
    if (!csrfBody.csrfToken) return false;

    const signInResponse = await page.request.post('/api/auth/callback/credentials?redirect=false', {
        form: {
            username,
            password,
            csrfToken: csrfBody.csrfToken,
            callbackUrl: '/home',
            json: 'true',
        },
    });
    if (!signInResponse.ok()) return false;

    const sessionResponse = await page.request.get('/api/auth/session');
    if (!sessionResponse.ok()) return false;

    const sessionBody = await sessionResponse.json() as { user?: unknown };
    return Boolean(sessionBody.user);
}

/**
 * Bounded login-form readiness gate. The login page's submit button reads
 * "Checking session..." / "Đang kiểm tra phiên..." and is `disabled` while
 * NextAuth's `useSession()` client-side bootstrap (`status === 'loading'`)
 * is still in flight -- a same-origin `/api/auth/session` check, not a
 * provider/AI call. Clicking (or Enter-submitting) the form before that
 * settles either misses the button entirely (its accessible name has not
 * yet changed to Sign in / Đăng nhập) or submits against a still-disabled
 * control, both of which are a likely source of the flaky "browser context
 * closed" failures observed on this login path. This helper waits for the
 * button to reach one of its two terminal, submittable states before ever
 * touching it, and throws a specific, named diagnostic instead of a bare
 * Playwright timeout when the bounded wait is exceeded.
 */
async function waitForLoginButtonReady(page: Page, timeoutMs: number) {
    const loginButton = page.getByRole('button', { name: /Đăng nhập|Dang nhap|Sign in/i }).first();
    try {
        await loginButton.waitFor({ state: 'visible', timeout: timeoutMs });
        await expect(loginButton).toBeEnabled({ timeout: timeoutMs });
    } catch (cause) {
        throw new Error(
            'LOGIN_READINESS_TIMEOUT: the Sign in / Đăng nhập button did not become visible and '
            + `enabled within ${timeoutMs}ms (session bootstrap likely still in a "Checking session..." `
            + '/ "Đang kiểm tra phiên..." state). Not clicking or Enter-submitting a still-disabled form.',
            { cause },
        );
    }
    return loginButton;
}

export async function loginAs(page: Page, username: string, password: string) {
    const signedIn = await signInViaNextAuth(page, username, password);
    if (signedIn) {
        await page.goto('/home', { waitUntil: 'domcontentloaded', timeout: 15_000 });
        await expectHomeReady(page);
        return;
    }

    await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 15_000 });
    // Inputs in server HTML can be visible before React owns their values.
    // Wait for the existing client session gate before filling, not only clicking.
    const loginButton = await waitForLoginButtonReady(page, 10_000);
    await page.locator(LOGIN_USERNAME_INPUT).fill(username);
    await page.locator(LOGIN_PASSWORD_INPUT).fill(password);

    // Role select is optional — some login forms don't have it
    const roleSelect = page.locator('select');
    const selectCount = await roleSelect.count();
    if (selectCount > 0) {
        await roleSelect.first().selectOption('admin');
    }

    // Wait for the session-bootstrap-gated button to reach a terminal,
    // enabled state before clicking. Never press Enter against a
    // still-disabled/checking form as a fallback.
    await loginButton.click({ timeout: 10_000 });
    await expectHomeReady(page);
}

export async function login(page: Page) {
    await loginAs(page, 'admin', 'admin123');
}

/**
 * Opens the Strategy Analysis template form from the outcome-first Home. The
 * template cards live in the template library, which is closed until its toggle
 * is used; the card is clicked only once hydration has enabled it.
 */
export async function openStrategyTemplate(page: Page) {
    const library = page.locator('#home-spec-library');
    if (!(await library.isVisible())) {
        await page.getByRole('button', { name: /Mở thư viện mẫu|Open template library/i }).click();
    }
    const card = library.getByRole('button', { name: /Phân tích Chiến lược|Strategy Analysis/i }).first();
    await expect(card).toBeEnabled({ timeout: 15_000 });
    await card.click();
}

export async function openStrategyAnalysis(page: Page) {
    await page.goto('/home');
    await openStrategyTemplate(page);
    await page.getByPlaceholder('VD: Mở rộng thị trường miền Trung').fill('Mở rộng thị trường miền Trung');
    await page.getByPlaceholder('Mô tả ngành, quy mô, thị trường...').fill('Bối cảnh kiểm thử E2E cho CVF v1.6');
    await page.getByRole('button', { name: /Gửi đi|Submit/i }).click();
    await page.getByRole('button', { name: /Gửi đến Agent|Send to Agent/i }).waitFor();
}

export async function sendSpecToAgent(page: Page, mode: 'simple' | 'governance' | 'full') {
    if (mode === 'simple') {
        await page.getByRole('button', { name: /^📝/ }).click();
    }
    if (mode === 'governance') {
        await page.getByRole('button', { name: /^⚠️/ }).click();
    }
    if (mode === 'full') {
        await page.getByRole('button', { name: /^🚦/ }).click();
    }
    await page.getByRole('button', { name: /Gửi đến Agent|Send to Agent/i }).click();
    await page.getByRole('heading', { name: 'CVF Agent' }).waitFor();
}

/**
 * Free-quota text model for the Alibaba lane (the server forces
 * CVF_ALIBABA_FREE_QUOTA_ONLY=1 and refuses unlisted models). This is the Web
 * canonical Alibaba default; pick another listed model only when a test needs it.
 */
export const LIVE_FREE_QUOTA_MODEL = 'qwen-plus-character';

/** Web default model for the OpenAI lane (GOVERNED_ROUTE_DEFAULT_MODEL). */
export const LIVE_OPENAI_MODEL = 'gpt-6-luna';

export type LiveProvider = 'alibaba' | 'openai';

/**
 * Live provider for the release-gate specs. The release gate sets
 * CVF_E2E_LIVE_PROVIDER for its Playwright child; unset means the Alibaba
 * free-quota lane, so direct runs behave as before. Anything else fails closed.
 */
function resolveLiveProvider(): LiveProvider {
    const raw = (process.env.CVF_E2E_LIVE_PROVIDER ?? '').trim().toLowerCase();
    if (raw === '' || raw === 'alibaba') return 'alibaba';
    if (raw === 'openai') return 'openai';
    throw new Error('CVF_E2E_LIVE_PROVIDER_INVALID: expected alibaba or openai');
}

export const LIVE_PROVIDER: LiveProvider = resolveLiveProvider();
export const LIVE_MODEL = LIVE_PROVIDER === 'openai' ? LIVE_OPENAI_MODEL : LIVE_FREE_QUOTA_MODEL;

/** Hosts the product's browser-direct clients call; used only to count/observe direct provider POSTs. */
export const BROWSER_DIRECT_ORIGINS = ['https://dashscope-intl.aliyuncs.com/', 'https://api.openai.com/'] as const;
export const LIVE_BROWSER_DIRECT_ORIGIN = LIVE_PROVIDER === 'openai' ? 'https://api.openai.com/' : 'https://dashscope-intl.aliyuncs.com/';

export function isBrowserDirectProviderPost(request: { url(): string; method(): string }): boolean {
    return request.method() === 'POST' && BROWSER_DIRECT_ORIGINS.some(origin => request.url().startsWith(origin));
}

export async function seedStorageWithOpenAI(page: Page, model = LIVE_OPENAI_MODEL) {
    const key = process.env.OPENAI_API_KEY ?? process.env.CVF_OPENAI_API_KEY ?? '';
    await page.addInitScript(({ key: k, model: selectedModel }) => {
        localStorage.setItem('cvf_settings', JSON.stringify({
            providers: {
                openai: { apiKey: k, enabled: true, selectedModel },
            },
            preferences: {
                defaultProvider: 'openai',
                defaultLanguage: 'vi',
                autoSaveHistory: true,
                showWelcomeTour: false,
            },
        }));
        localStorage.setItem('cvf_onboarding_complete', 'true');
        localStorage.setItem('cvf_onboarding_seen', '1');
        localStorage.setItem('cvf_setup_banner_dismissed', 'true');
    }, { key, model });
}

/** Seeds the browser settings for the gate-selected live provider (see LIVE_PROVIDER). */
export async function seedStorageWithLiveProvider(page: Page) {
    if (LIVE_PROVIDER === 'openai') await seedStorageWithOpenAI(page);
    else await seedStorageWithAlibaba(page);
}

export async function seedStorageWithAlibaba(page: Page, model = LIVE_FREE_QUOTA_MODEL) {
    const key = process.env.DASHSCOPE_API_KEY ?? '';
    await page.addInitScript(({ key: k, model: selectedModel }) => {
        localStorage.setItem('cvf_settings', JSON.stringify({
            providers: {
                alibaba: { apiKey: k, enabled: true, selectedModel },
            },
            preferences: {
                defaultProvider: 'alibaba',
                defaultLanguage: 'vi',
                autoSaveHistory: true,
                showWelcomeTour: false,
            },
        }));
        localStorage.setItem('cvf_onboarding_complete', 'true');
        localStorage.setItem('cvf_onboarding_seen', '1');
        localStorage.setItem('cvf_setup_banner_dismissed', 'true');
    }, { key, model });
}

export async function seedStorageWithDeepSeek(page: Page) {
    const key = process.env.DEEPSEEK_API_KEY ?? '';
    await page.addInitScript((k) => {
        localStorage.setItem('cvf_settings', JSON.stringify({
            providers: {
                deepseek: { apiKey: k, enabled: true, selectedModel: 'deepseek-chat' },
            },
            preferences: {
                defaultProvider: 'deepseek',
                defaultLanguage: 'vi',
                autoSaveHistory: true,
                showWelcomeTour: false,
            },
        }));
        localStorage.setItem('cvf_onboarding_complete', 'true');
        localStorage.setItem('cvf_onboarding_seen', '1');
        localStorage.setItem('cvf_setup_banner_dismissed', 'true');
    }, key);
}

/**
 * Opens the AI provider Settings modal. The header "Cài đặt" button opens only the
 * appearance panel; provider settings live under the sidebar Account group
 * (collapsed by default), which must be expanded before its Settings item is used.
 */
export async function openSettingsModal(page: Page) {
    await page.goto('/home');
    const account = page.locator('[data-sidebar-group="account"]');
    const toggle = account.getByRole('button', { expanded: false }).first();
    await toggle.waitFor({ state: 'visible', timeout: 10_000 });
    await toggle.click();
    await account.getByRole('group').getByRole('button', { name: /^(Cài đặt|Settings)$/i }).click();
    await expect(page.getByRole('heading', { name: /Cài đặt|Settings/i })).toBeVisible({ timeout: 10_000 });
}

export async function postLiveGovernedExecution(page: Page, mode: 'simple' | 'governance' | 'full' = 'governance') {
    const payload = {
        templateId: 'strategy_analysis',
        templateName: 'Phân tích Chiến lược',
        intent: `INTENT:
Tôi muốn phân tích chiến lược mở rộng thị trường miền Trung.

CONTEXT:
Công ty bán phần mềm quản lý kho cho doanh nghiệp vừa và nhỏ tại Việt Nam.

OPTIONS:
1. Mở đội sales tại Đà Nẵng
2. Hợp tác reseller địa phương
3. Chạy chiến dịch online trước khi tuyển đội sales

CONSTRAINTS:
Ngân sách tối đa 300 triệu VND, cần kết quả trong 6 tháng.

SUCCESS CRITERIA:
- Phân tích rõ ưu/nhược điểm
- Xác định rủi ro chính
- Đưa ra khuyến nghị có căn cứ

DELIVERABLE SCOPE:
This synthetic governance fixture needs a concise Vietnamese decision brief,
at most 180 words. Give one advantage and one risk for each of the three
options, then one recommendation grounded in the budget and six-month limit.
Label any material assumption. Do not expand into a full strategy report.`,
        inputs: {
            topic: 'Mở rộng thị trường miền Trung',
            context: 'Công ty bán phần mềm quản lý kho cho SME Việt Nam.',
            options: 'Mở đội sales tại Đà Nẵng\nHợp tác reseller\nChạy online trước',
            constraints: 'Ngân sách 300 triệu VND, 6 tháng',
            priority: 'Growth',
        },
        provider: LIVE_PROVIDER,
        model: LIVE_MODEL,
        mode,
        action: 'analyze',
    };

    const rawBody = JSON.stringify(payload);
    const serviceToken = process.env.CVF_SERVICE_TOKEN ?? '';
    const timestamp = String(Date.now());
    const serviceHeaders: Record<string, string> = { 'content-type': 'application/json' };
    if (serviceToken) {
        serviceHeaders['x-cvf-service-token'] = serviceToken;
        serviceHeaders['x-cvf-service-timestamp'] = timestamp;
        serviceHeaders['x-cvf-service-signature'] = createHmac('sha256', serviceToken).update(`${timestamp}.${rawBody}`).digest('hex');
    }

    if (!serviceToken) {
        // No service identity configured: only a session can be presented, and the canonical route admits only
        // OAuth-bound sessions to its lineage journal.
        const response = await page.request.post('/api/execute', { data: rawBody, headers: serviceHeaders });
        return { response, body: await response.json() };
    }
    // Signed service identity, admitted exactly as for automation. A present session cookie would take the session
    // branch ("cannot fall through to a service principal"), so the request carries no cookies.
    const origin = new URL(page.url()).origin;
    const service = await playwrightRequest.newContext({ baseURL: origin });
    try {
        const response = await service.post('/api/execute', { data: rawBody, headers: serviceHeaders });
        return { response, body: await response.json() };
    } finally {
        await service.dispose();
    }
}
