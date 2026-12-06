/**
 * Bring your own key (BYOK) on `/api/execute`: a user key sent in the `x-cvf-user-provider-key` header runs Claude or OpenAI when the
 * server has no key, beats the server key, never reaches the body, the response, the receipts or the journal, and is ignored for every
 * other provider and for the native Claude subscription lane. OpenAI runs through the real executor and the transport double; the
 * Claude executor factory is a spy (it throws a sentinel), so no provider, network or key check ever runs.
 */
import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const providerSpy = vi.hoisted(() => vi.fn());
const evaluateEnforcementMock = vi.hoisted(() => vi.fn());
const verifySessionCookieMock = vi.hoisted(() => vi.fn());
const checkTeamQuotaMock = vi.hoisted(() => vi.fn());
const appendAuditEventMock = vi.hoisted(() => vi.fn());
const appendCostEventMock = vi.hoisted(() => vi.fn());
const factories = vi.hoisted(() => ({ openai: vi.fn(), claude: vi.fn(), alibaba: vi.fn() }));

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
        createAlibabaCanonicalWebExecutor: (...args: unknown[]) => factories.alibaba(...args),
    };
});

import { POST } from './route';
import { useCanonicalRouteHarness } from '@/test/canonical-route-test-support';
import { resetRateLimitStoresForTest } from '@/lib/rate-limit';
import { USER_PROVIDER_KEY_HEADER } from '@/lib/user-provider-key';

const USER_KEY = 'sk-user-own-key-0123456789abcdef';
const SERVER_KEY = 'sk-server-key-ZZZZZZZZZZZZZZZZZZZZ';
const output = '## Governed Response\n\nThis response provides a structured recommendation with enough detail to satisfy output validation requirements.\n\n1. Review the request context carefully.\n2. Apply the governed execution plan.\n3. Return a concise, safe outcome for the operator.';
const strategyInputs = { topic: 'SMB market', context: 'Compare market opportunities for SMBs' };
const makeRequest = (body: Record<string, unknown>, headers: Record<string, string> = {}) => new Request('http://localhost/api/execute', {
    method: 'POST', headers, body: JSON.stringify({ templateId: 'strategy_analysis', templateName: 'Strategy', intent: 'Analyze the market', inputs: strategyInputs, ...body }),
});
const withUserKey = (value: string = USER_KEY) => ({ [USER_PROVIDER_KEY_HEADER]: value });
const chosen = () => Object.entries(factories).filter(([, spy]) => spy.mock.calls.length > 0).map(([name]) => name);

describe('/api/execute bring your own key', () => {
    const originalEnv = { ...process.env, CVF_RATE_LIMIT: '10000', CVF_PROVIDER_QUOTA_PER_MIN: '10000' };
    let tempDir = '';
    let actual: typeof import('@/lib/canonical-web-gateway-execution');
    beforeAll(async () => { actual = await vi.importActual<typeof import('@/lib/canonical-web-gateway-execution')>('@/lib/canonical-web-gateway-execution'); });

    beforeEach(async () => {
        tempDir = await mkdtemp(path.join(os.tmpdir(), 'cvf-execute-byok-'));
        providerSpy.mockReset().mockResolvedValue({ output, usage: { inputTokens: 10, outputTokens: 20, totalTokens: 30 } });
        // The OpenAI factory is the real executor (behind the transport double); Claude and Alibaba stay sentinel spies.
        factories.openai.mockReset().mockImplementation((...args: unknown[]) => actual.createOpenAiCanonicalWebExecutor(...(args as Parameters<typeof actual.createOpenAiCanonicalWebExecutor>)));
        for (const spy of [factories.claude, factories.alibaba]) spy.mockReset().mockImplementation(() => { throw new Error('FACTORY_SENTINEL'); });
        evaluateEnforcementMock.mockReset().mockReturnValue({ status: 'ALLOW', reasons: [] });
        verifySessionCookieMock.mockReset().mockResolvedValue({ userId: 'user-tester', user: 'tester', role: 'admin', orgId: 'org-1', teamId: 'team-1', expiresAt: Date.now() + 1000 * 60 * 60 });
        checkTeamQuotaMock.mockReset().mockResolvedValue({ exceeded: false, currentUSD: 0, softCapUSD: 0, hardCapUSD: 0, overrideActive: false });
        appendAuditEventMock.mockReset().mockResolvedValue({ id: 'test-audit-event-id' });
        appendCostEventMock.mockReset();
        resetRateLimitStoresForTest();
        process.env = { ...originalEnv };
        for (const name of ['OPENAI_API_KEY', 'CVF_OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'CVF_ANTHROPIC_API_KEY', 'GOOGLE_AI_API_KEY', 'ALIBABA_API_KEY', 'DASHSCOPE_API_KEY',
            'CVF_BENCHMARK_ALIBABA_KEY', 'CVF_ALIBABA_API_KEY', 'OPENROUTER_API_KEY', 'DEEPSEEK_API_KEY', 'DEFAULT_AI_PROVIDER', 'CVF_SESSION_SECRET', 'CVF_CLAUDE_EXECUTION_MODE', 'CVF_USER_PROVIDER_KEY']) delete process.env[name];
        process.env.CVF_FALSE_POSITIVE_REPORTS_PATH = path.join(tempDir, 'false-positive-events.jsonl');
        process.env.CVF_CONTROL_PLANE_EVENTS_PATH = path.join(tempDir, 'events.json');
    });

    afterEach(async () => {
        process.env = { ...originalEnv };
        if (tempDir) await rm(tempDir, { recursive: true, force: true });
    });

    describe('OpenAI through the real executor', () => {
        it('runs with the user key when the server has no key, and the key stays out of the response and the receipt', async () => {
            const res = await POST(makeRequest({ provider: 'openai' }, withUserKey()) as never);
            const data = await res.json();
            expect(res.status).toBe(200);
            expect(data.success).toBe(true);
            expect(providerSpy).toHaveBeenCalledTimes(1);
            expect(providerSpy.mock.calls[0][1]).toBe(USER_KEY);
            // The source is a label only: the receipt names a user key id, the reconciliation says "user".
            expect(data.canonicalGateway.receipt.credentialKeyId).toBe('user-openai');
            expect(data.providerAttemptReconciliation.credentialSource).toBe('user');
            // The spend is marked as user-paid; it is still a normal cost event (team-quota counting is unchanged).
            expect(appendCostEventMock).toHaveBeenCalledTimes(1);
            expect(appendCostEventMock.mock.calls[0][0]).toMatchObject({ provider: 'openai', teamId: 'team-1', credentialSource: 'user' });
            expect(JSON.stringify(appendCostEventMock.mock.calls)).not.toContain(USER_KEY);
            expect(JSON.stringify(data)).not.toContain(USER_KEY);
            expect(JSON.stringify(appendAuditEventMock.mock.calls)).not.toContain(USER_KEY);
            expect(process.env.CVF_USER_PROVIDER_KEY).toBeUndefined();
            expect(process.env.OPENAI_API_KEY).toBeUndefined();
        });

        it('prefers the user key over the server key and leaves the server environment untouched', async () => {
            process.env.OPENAI_API_KEY = SERVER_KEY;
            const res = await POST(makeRequest({ provider: 'openai' }, withUserKey()) as never);
            expect(res.status).toBe(200);
            expect(providerSpy.mock.calls[0][1]).toBe(USER_KEY);
            expect(process.env.OPENAI_API_KEY).toBe(SERVER_KEY);
            expect(JSON.stringify(await res.json())).not.toContain(USER_KEY);
        });

        it('still uses the server key without a header and records no user source', async () => {
            process.env.OPENAI_API_KEY = SERVER_KEY;
            const res = await POST(makeRequest({ provider: 'openai' }) as never);
            const data = await res.json();
            expect(res.status).toBe(200);
            expect(providerSpy.mock.calls[0][1]).toBe(SERVER_KEY);
            expect(data.canonicalGateway.receipt.credentialKeyId).toBe('web-openai');
            expect(data.providerAttemptReconciliation.credentialSource).toBeUndefined();
            expect(appendCostEventMock).toHaveBeenCalledTimes(1);
            expect(appendCostEventMock.mock.calls[0][0]).not.toHaveProperty('credentialSource');
        });

        it('keeps the missing-key refusal when neither a header nor a server key exists', async () => {
            const res = await POST(makeRequest({ provider: 'openai' }) as never);
            expect(res.status).toBe(400);
            expect((await res.json()).error).toMatch(/API key not configured for provider: openai/);
            expect(providerSpy).not.toHaveBeenCalled();
        });

        it('never echoes the key when the provider rejects it', async () => {
            providerSpy.mockResolvedValue({ success: false });
            const res = await POST(makeRequest({ provider: 'openai' }, withUserKey()) as never);
            const text = await res.text();
            expect(JSON.parse(text).success).toBe(false);
            expect(providerSpy).toHaveBeenCalled();
            expect(text).not.toContain(USER_KEY);
            expect(JSON.stringify(appendAuditEventMock.mock.calls)).not.toContain(USER_KEY);
        });

        it('keeps the model allowlist and the session requirement for a user-key run', async () => {
            const refused = await POST(makeRequest({ provider: 'openai', model: 'attacker-model' }, withUserKey()) as never);
            expect(refused.status).toBe(400);
            expect((await refused.json()).code).toBe('MODEL_NOT_ALLOWED');
            verifySessionCookieMock.mockResolvedValue(null);
            const anonymous = await POST(makeRequest({ provider: 'openai' }, withUserKey()) as never);
            expect(anonymous.status).toBe(401);
            expect(providerSpy).not.toHaveBeenCalled();
        });
    });

    describe('malformed header', () => {
        it.each(['short', `${USER_KEY} with space`, 'x'.repeat(513)])('is refused with a fixed 400 that never echoes it (%#), even when a server key exists', async value => {
            process.env.OPENAI_API_KEY = SERVER_KEY;
            const res = await POST(makeRequest({ provider: 'openai' }, withUserKey(value)) as never);
            const text = await res.text();
            expect(res.status).toBe(400);
            expect(JSON.parse(text)).toMatchObject({ success: false, code: 'USER_PROVIDER_KEY_INVALID' });
            expect(text).not.toContain(value);
            expect(text).not.toContain(SERVER_KEY);
            expect(providerSpy).not.toHaveBeenCalled();
            expect(chosen()).toEqual([]);
        });
    });

    describe('Claude API-key lane', () => {
        it('passes the user key to the Claude executor when the server has no key', async () => {
            const res = await POST(makeRequest({ provider: 'claude' }, withUserKey()) as never);
            const text = await res.text();
            expect(res.status).toBe(503);
            expect(JSON.parse(text).code).toBe('PROVIDER_EXECUTOR_NOT_READY');
            expect(chosen()).toEqual(['claude']);
            expect(factories.claude.mock.calls[0][0]).toMatchObject({ model: 'claude-sonnet-5-5', userApiKey: USER_KEY });
            expect(text).not.toContain(USER_KEY);
        });

        it('prefers the user key over a server key', async () => {
            process.env.CVF_ANTHROPIC_API_KEY = SERVER_KEY;
            await POST(makeRequest({ provider: 'claude' }, withUserKey()) as never);
            expect(factories.claude.mock.calls[0][0]).toMatchObject({ userApiKey: USER_KEY });
        });

        it('passes no user key without a header (the executor then reads the server key)', async () => {
            process.env.CVF_ANTHROPIC_API_KEY = SERVER_KEY;
            await POST(makeRequest({ provider: 'claude' }) as never);
            expect(factories.claude.mock.calls[0][0].userApiKey).toBeUndefined();
        });

        it('keeps the model allowlist for a user-key run', async () => {
            const res = await POST(makeRequest({ provider: 'claude', model: 'claude-3-opus' }, withUserKey()) as never);
            expect(res.status).toBe(400);
            expect((await res.json()).code).toBe('MODEL_NOT_ALLOWED');
            expect(chosen()).toEqual([]);
        });

        it('ignores the header in native subscription mode', async () => {
            process.env.CVF_CLAUDE_EXECUTION_MODE = 'subscription_cli';
            const res = await POST(makeRequest({ provider: 'claude' }, withUserKey()) as never);
            const text = await res.text();
            expect(res.status).toBe(503);
            expect(JSON.parse(text).code).toBe('CLAUDE_NATIVE_NOT_READY');
            expect(chosen()).toEqual([]);
            expect(text).not.toContain(USER_KEY);
        });
    });

    describe('providers that ignore the header', () => {
        it('does not let a user key satisfy Alibaba and passes it to no executor', async () => {
            const missing = await POST(makeRequest({ provider: 'alibaba' }, withUserKey()) as never);
            expect(missing.status).toBe(400);
            expect((await missing.json()).error).toMatch(/API key not configured for provider: alibaba/);
            process.env.ALIBABA_API_KEY = 'alibaba-server-key-0123456789';
            await POST(makeRequest({ provider: 'alibaba' }, withUserKey()) as never);
            expect(chosen()).toEqual(['alibaba']);
            expect(JSON.stringify(factories.alibaba.mock.calls)).not.toContain(USER_KEY);
        });

        it('ignores even a malformed header for Alibaba and DeepSeek', async () => {
            process.env.ALIBABA_API_KEY = 'alibaba-server-key-0123456789';
            const alibaba = await POST(makeRequest({ provider: 'alibaba' }, withUserKey('bad key')) as never);
            expect(alibaba.status).toBe(503);
            expect(chosen()).toEqual(['alibaba']);
            const deepseek = await POST(makeRequest({ provider: 'deepseek' }, withUserKey()) as never);
            expect(deepseek.status).toBe(403);
        });
    });

    useCanonicalRouteHarness(providerSpy);
});
