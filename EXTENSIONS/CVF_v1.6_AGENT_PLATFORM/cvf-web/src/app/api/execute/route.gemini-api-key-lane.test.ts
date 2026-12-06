/**
 * Gemini API-key lane on `/api/execute` (Experimental, no live proof): explicit executor selection (no silent Alibaba
 * fallthrough), the Gemini model allowlist, the CVF-first key name order, bring-your-own-key, and the unchanged other lanes.
 * The executor factories are spies that throw a sentinel, so each test observes which factory the route chose and no
 * provider, network or executor ever runs.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const providerSpy = vi.hoisted(() => vi.fn());
const evaluateEnforcementMock = vi.hoisted(() => vi.fn());
const verifySessionCookieMock = vi.hoisted(() => vi.fn());
const checkTeamQuotaMock = vi.hoisted(() => vi.fn());
const appendAuditEventMock = vi.hoisted(() => vi.fn());
const appendCostEventMock = vi.hoisted(() => vi.fn());
const factories = vi.hoisted(() => ({ openai: vi.fn(), claude: vi.fn(), gemini: vi.fn(), alibaba: vi.fn() }));

vi.mock('@/lib/ai', () => ({ CVF_SYSTEM_PROMPT: 'BASE_SYSTEM_PROMPT' }));
vi.mock('@/lib/enforcement', () => ({ evaluateEnforcement: evaluateEnforcementMock }));
vi.mock('@/lib/middleware-auth', () => ({
    verifySessionCookie: verifySessionCookieMock,
    resolveVerifiedSessionProvenance: async () => ({ qualified: true, userId: 'user-tester', orgId: 'org-1', teamId: 'team-1', role: 'admin', oauthProvider: 'github', oauthSubject: 'route-test-subject', expiresAt: 4102444800000 }),
    withSessionAuditPayload: (_session: unknown, payload?: Record<string, unknown>) => payload,
}));
vi.mock('@/lib/quota-guard', () => ({ checkTeamQuota: checkTeamQuotaMock, hasSoftCapAuditEvent: vi.fn().mockResolvedValue(false) }));
vi.mock('@/lib/control-plane-events', async () => {
    const actual = await vi.importActual<typeof import('@/lib/control-plane-events')>('@/lib/control-plane-events');
    return { ...actual, appendAuditEvent: appendAuditEventMock, appendCostEvent: appendCostEventMock };
});
vi.mock('@/lib/canonical-web-gateway-execution', async () => {
    const actual = await vi.importActual<typeof import('@/lib/canonical-web-gateway-execution')>('@/lib/canonical-web-gateway-execution');
    return {
        ...actual,
        createOpenAiCanonicalWebExecutor: (...args: unknown[]) => factories.openai(...args),
        createAnthropicCanonicalWebExecutor: (...args: unknown[]) => factories.claude(...args),
        createGeminiCanonicalWebExecutor: (...args: unknown[]) => factories.gemini(...args),
        createAlibabaCanonicalWebExecutor: (...args: unknown[]) => factories.alibaba(...args),
    };
});

import { POST } from './route';
import { useCanonicalRouteHarness } from '@/test/canonical-route-test-support';
import { resetRateLimitStoresForTest } from '@/lib/rate-limit';
import { USER_PROVIDER_KEY_HEADER } from '@/lib/user-provider-key';

const strategyInputs = { topic: 'SMB market', context: 'Compare market opportunities for SMBs' };
const USER_KEY = 'AIza-user-own-key-0123456789abcdef';
const SERVER_KEY = 'AIza-server-key-ZZZZZZZZZZZZZZZZZZ';
const makeRequest = (body: Record<string, unknown>, headers: Record<string, string> = {}) => new Request('http://localhost/api/execute', {
    method: 'POST', headers, body: JSON.stringify({ templateId: 'strategy_analysis', templateName: 'Strategy', intent: 'Analyze the market', inputs: strategyInputs, ...body }),
});
const withUserKey = (value: string = USER_KEY) => ({ [USER_PROVIDER_KEY_HEADER]: value });
const chosen = () => Object.entries(factories).filter(([, spy]) => spy.mock.calls.length > 0).map(([name]) => name);

describe('/api/execute Gemini API-key lane', () => {
    const originalEnv = { ...process.env, CVF_RATE_LIMIT: '10000', CVF_PROVIDER_QUOTA_PER_MIN: '10000' };
    let tempDir = '';

    beforeEach(async () => {
        tempDir = await mkdtemp(path.join(os.tmpdir(), 'cvf-execute-gemini-key-'));
        providerSpy.mockReset();
        for (const spy of Object.values(factories)) spy.mockReset().mockImplementation(() => { throw new Error('FACTORY_SENTINEL'); });
        evaluateEnforcementMock.mockReset().mockReturnValue({ status: 'ALLOW', reasons: [] });
        verifySessionCookieMock.mockReset().mockResolvedValue({ userId: 'user-tester', user: 'tester', role: 'admin', orgId: 'org-1', teamId: 'team-1', expiresAt: Date.now() + 1000 * 60 * 60 });
        checkTeamQuotaMock.mockReset().mockResolvedValue({ exceeded: false, currentUSD: 0, softCapUSD: 0, hardCapUSD: 0, overrideActive: false });
        appendAuditEventMock.mockReset().mockResolvedValue({ id: 'test-audit-event-id' });
        appendCostEventMock.mockReset();
        resetRateLimitStoresForTest();
        process.env = { ...originalEnv };
        for (const name of ['OPENAI_API_KEY', 'CVF_OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'CVF_ANTHROPIC_API_KEY', 'GOOGLE_AI_API_KEY', 'CVF_GEMINI_API_KEY', 'GEMINI_API_KEY', 'ALIBABA_API_KEY', 'DASHSCOPE_API_KEY',
            'CVF_BENCHMARK_ALIBABA_KEY', 'CVF_ALIBABA_API_KEY', 'OPENROUTER_API_KEY', 'DEEPSEEK_API_KEY', 'DEFAULT_AI_PROVIDER', 'CVF_SESSION_SECRET', 'CVF_CLAUDE_EXECUTION_MODE', 'CVF_USER_PROVIDER_KEY']) delete process.env[name];
        process.env.CVF_FALSE_POSITIVE_REPORTS_PATH = path.join(tempDir, 'false-positive-events.jsonl');
        process.env.CVF_CONTROL_PLANE_EVENTS_PATH = path.join(tempDir, 'events.json');
    });

    afterEach(async () => {
        process.env = { ...originalEnv };
        if (tempDir) await rm(tempDir, { recursive: true, force: true });
    });

    it('selects the Gemini executor for gemini, with the default Flash-class model, using only CVF_GEMINI_API_KEY', async () => {
        process.env.CVF_GEMINI_API_KEY = 'cvf-gemini-key';
        const res = await POST(makeRequest({ provider: 'gemini' }) as never);
        const data = await res.json();
        expect(res.status).toBe(503);
        expect(data.code).toBe('PROVIDER_EXECUTOR_NOT_READY');
        expect(chosen()).toEqual(['gemini']);
        expect(factories.gemini.mock.calls[0][0]).toMatchObject({ model: 'gemini-4-hydrogen' });
        expect(factories.gemini.mock.calls[0][0].userApiKey).toBeUndefined();
        expect(JSON.stringify(data)).not.toContain('cvf-gemini-key');
    });

    it.each(['GOOGLE_AI_API_KEY', 'GEMINI_API_KEY'])('also accepts %s as a fallback key name', async name => {
        process.env[name] = 'machine-gemini-key';
        const res = await POST(makeRequest({ provider: 'gemini', model: 'gemini-4-neon' }) as never);
        expect(res.status).toBe(503);
        expect(chosen()).toEqual(['gemini']);
        expect(factories.gemini.mock.calls[0][0]).toMatchObject({ model: 'gemini-4-neon' });
    });

    it.each(['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon'])('admits the offered Gemini model %s', async model => {
        process.env.CVF_GEMINI_API_KEY = 'k';
        await POST(makeRequest({ provider: 'gemini', model }) as never);
        expect(chosen()).toEqual(['gemini']);
        expect(factories.gemini.mock.calls[0][0]).toMatchObject({ model });
    });

    it.each(['gemini-2.5-flash', 'gemini-4-argon', 'gemini-3.8-flash', 'claude-sonnet-5-5', 'gpt-6-luna', 'attacker-model'])('refuses Gemini model %s with MODEL_NOT_ALLOWED before any executor is built', async model => {
        process.env.CVF_GEMINI_API_KEY = 'k';
        const fetchSpy = vi.fn(); vi.stubGlobal('fetch', fetchSpy);
        const res = await POST(makeRequest({ provider: 'gemini', model }) as never);
        const data = await res.json();
        expect(res.status).toBe(400);
        expect(data.code).toBe('MODEL_NOT_ALLOWED');
        expect(data.provider).toBe('gemini');
        expect(chosen()).toEqual([]);
        expect(fetchSpy).not.toHaveBeenCalled();
        expect(data.canonicalLineage).toBeUndefined();
    });

    it('returns 400 naming Google Gemini when the requested provider has no server key, without routing elsewhere', async () => {
        process.env.OPENAI_API_KEY = 'openai-key';
        const res = await POST(makeRequest({ provider: 'gemini' }) as never);
        const data = await res.json();
        expect(res.status).toBe(400);
        expect(data.provider).toBe('gemini');
        expect(data.error).toMatch(/API key not configured for provider: gemini/);
        expect(data.error).toContain('Google Gemini');
        expect(chosen()).toEqual([]);
    });

    it('still refuses HTML, web_build_handoff and vision requests for Gemini before any executor', async () => {
        process.env.CVF_GEMINI_API_KEY = 'k';
        for (const extra of [{ htmlPilotIntent: { operationKey: 'x' } }, { templateId: 'web_build_handoff' }, { imageBase64: 'eA==' }]) {
            const res = await POST(makeRequest({ provider: 'gemini', ...extra }) as never);
            expect(res.status).toBe(403);
        }
        expect(chosen()).toEqual([]);
    });

    it('still selects exactly one executor for each other canonical provider', async () => {
        process.env.OPENAI_API_KEY = 'openai-key';
        process.env.ALIBABA_API_KEY = 'alibaba-key';
        process.env.CVF_ANTHROPIC_API_KEY = 'claude-key';
        await POST(makeRequest({ provider: 'openai' }) as never);
        expect(chosen()).toEqual(['openai']);
        for (const spy of Object.values(factories)) spy.mockClear();
        await POST(makeRequest({ provider: 'alibaba' }) as never);
        expect(chosen()).toEqual(['alibaba']);
        for (const spy of Object.values(factories)) spy.mockClear();
        await POST(makeRequest({ provider: 'claude' }) as never);
        expect(chosen()).toEqual(['claude']);
    });

    it('never falls through to Alibaba for a provider the route does not run', async () => {
        process.env.ALIBABA_API_KEY = 'alibaba-key';
        process.env.DEEPSEEK_API_KEY = 'deepseek-key';
        const res = await POST(makeRequest({ provider: 'deepseek' }) as never);
        expect(res.status).toBe(403);
        expect(chosen()).toEqual([]);
    });

    describe('bring your own key', () => {
        it('passes the user key to the Gemini executor when the server has no key, and never echoes it', async () => {
            const res = await POST(makeRequest({ provider: 'gemini' }, withUserKey()) as never);
            const text = await res.text();
            expect(res.status).toBe(503);
            expect(JSON.parse(text).code).toBe('PROVIDER_EXECUTOR_NOT_READY');
            expect(chosen()).toEqual(['gemini']);
            expect(factories.gemini.mock.calls[0][0]).toMatchObject({ model: 'gemini-4-hydrogen', userApiKey: USER_KEY });
            expect(text).not.toContain(USER_KEY);
            expect(JSON.stringify(appendAuditEventMock.mock.calls)).not.toContain(USER_KEY);
            expect(process.env.CVF_USER_PROVIDER_KEY).toBeUndefined();
            expect(process.env.GOOGLE_AI_API_KEY).toBeUndefined();
        });

        it('prefers the user key over a server key and leaves the server environment untouched', async () => {
            process.env.CVF_GEMINI_API_KEY = SERVER_KEY;
            await POST(makeRequest({ provider: 'gemini' }, withUserKey()) as never);
            expect(factories.gemini.mock.calls[0][0]).toMatchObject({ userApiKey: USER_KEY });
            expect(process.env.CVF_GEMINI_API_KEY).toBe(SERVER_KEY);
        });

        it('keeps the model allowlist and the session requirement for a user-key run', async () => {
            const refused = await POST(makeRequest({ provider: 'gemini', model: 'gemini-2.5-flash' }, withUserKey()) as never);
            expect(refused.status).toBe(400);
            expect((await refused.json()).code).toBe('MODEL_NOT_ALLOWED');
            verifySessionCookieMock.mockResolvedValue(null);
            const anonymous = await POST(makeRequest({ provider: 'gemini' }, withUserKey()) as never);
            expect(anonymous.status).toBe(401);
            expect(chosen()).toEqual([]);
        });

        it.each(['short', `${USER_KEY} with space`, 'x'.repeat(513)])('refuses a malformed header with a fixed 400 that never echoes it (%#), even when a server key exists', async value => {
            process.env.CVF_GEMINI_API_KEY = SERVER_KEY;
            const res = await POST(makeRequest({ provider: 'gemini' }, withUserKey(value)) as never);
            const text = await res.text();
            expect(res.status).toBe(400);
            expect(JSON.parse(text)).toMatchObject({ success: false, code: 'USER_PROVIDER_KEY_INVALID' });
            expect(text).not.toContain(value);
            expect(text).not.toContain(SERVER_KEY);
            expect(chosen()).toEqual([]);
        });

        it('still ignores a user key for Alibaba, which has no bring-your-own-key lane', async () => {
            process.env.ALIBABA_API_KEY = 'alibaba-server-key-0123456789';
            await POST(makeRequest({ provider: 'alibaba' }, withUserKey()) as never);
            expect(chosen()).toEqual(['alibaba']);
            expect(JSON.stringify(factories.alibaba.mock.calls)).not.toContain(USER_KEY);
        });
    });

    useCanonicalRouteHarness(providerSpy);
});
