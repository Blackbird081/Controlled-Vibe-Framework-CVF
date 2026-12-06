/**
 * Claude API-key lane on `/api/execute`: explicit executor selection (no silent Alibaba fallthrough), the Claude model
 * allowlist, the CVF-first key name, and the unchanged subscription precedence. The three executor factories are spies that
 * throw a sentinel, so each test observes which factory the route chose and no provider, network or executor ever runs.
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

const strategyInputs = { topic: 'SMB market', context: 'Compare market opportunities for SMBs' };
const makeRequest = (body: Record<string, unknown>) => new Request('http://localhost/api/execute', {
    method: 'POST', body: JSON.stringify({ templateId: 'strategy_analysis', templateName: 'Strategy', intent: 'Analyze the market', inputs: strategyInputs, ...body }),
});
const chosen = () => Object.entries(factories).filter(([, spy]) => spy.mock.calls.length > 0).map(([name]) => name);

describe('/api/execute Claude API-key lane', () => {
    const originalEnv = { ...process.env, CVF_RATE_LIMIT: '10000', CVF_PROVIDER_QUOTA_PER_MIN: '10000' };
    let tempDir = '';

    beforeEach(async () => {
        tempDir = await mkdtemp(path.join(os.tmpdir(), 'cvf-execute-claude-key-'));
        providerSpy.mockReset();
        for (const spy of Object.values(factories)) spy.mockReset().mockImplementation(() => { throw new Error('FACTORY_SENTINEL'); });
        evaluateEnforcementMock.mockReset().mockReturnValue({ status: 'ALLOW', reasons: [] });
        verifySessionCookieMock.mockReset().mockResolvedValue({ userId: 'user-tester', user: 'tester', role: 'admin', orgId: 'org-1', teamId: 'team-1', expiresAt: Date.now() + 1000 * 60 * 60 });
        checkTeamQuotaMock.mockReset().mockResolvedValue({ exceeded: false, currentUSD: 0, softCapUSD: 0, hardCapUSD: 0, overrideActive: false });
        appendAuditEventMock.mockReset().mockResolvedValue({ id: 'test-audit-event-id' });
        appendCostEventMock.mockReset();
        resetRateLimitStoresForTest();
        process.env = { ...originalEnv };
        for (const name of ['OPENAI_API_KEY', 'CVF_OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'CVF_ANTHROPIC_API_KEY', 'GOOGLE_AI_API_KEY', 'ALIBABA_API_KEY', 'DASHSCOPE_API_KEY',
            'CVF_BENCHMARK_ALIBABA_KEY', 'CVF_ALIBABA_API_KEY', 'OPENROUTER_API_KEY', 'DEEPSEEK_API_KEY', 'DEFAULT_AI_PROVIDER', 'CVF_SESSION_SECRET', 'CVF_CLAUDE_EXECUTION_MODE']) delete process.env[name];
        process.env.CVF_FALSE_POSITIVE_REPORTS_PATH = path.join(tempDir, 'false-positive-events.jsonl');
        process.env.CVF_CONTROL_PLANE_EVENTS_PATH = path.join(tempDir, 'events.json');
    });

    afterEach(async () => {
        process.env = { ...originalEnv };
        if (tempDir) await rm(tempDir, { recursive: true, force: true });
    });

    it('selects the Anthropic executor for claude, with the default model, using only CVF_ANTHROPIC_API_KEY', async () => {
        process.env.CVF_ANTHROPIC_API_KEY = 'cvf-claude-key';
        const res = await POST(makeRequest({ provider: 'claude' }) as never);
        const data = await res.json();
        expect(res.status).toBe(503);
        expect(data.code).toBe('PROVIDER_EXECUTOR_NOT_READY');
        expect(chosen()).toEqual(['claude']);
        expect(factories.claude.mock.calls[0][0]).toMatchObject({ model: 'claude-sonnet-5-5' });
        expect(JSON.stringify(data)).not.toContain('cvf-claude-key');
    });

    it('also accepts ANTHROPIC_API_KEY as the fallback key name', async () => {
        process.env.ANTHROPIC_API_KEY = 'machine-claude-key';
        const res = await POST(makeRequest({ provider: 'claude', model: 'claude-haiku-5-5' }) as never);
        expect(res.status).toBe(503);
        expect(chosen()).toEqual(['claude']);
        expect(factories.claude.mock.calls[0][0]).toMatchObject({ model: 'claude-haiku-5-5' });
    });

    it.each(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'])('admits the offered Claude model %s', async model => {
        process.env.CVF_ANTHROPIC_API_KEY = 'k';
        await POST(makeRequest({ provider: 'claude', model }) as never);
        expect(chosen()).toEqual(['claude']);
        expect(factories.claude.mock.calls[0][0]).toMatchObject({ model });
    });

    it.each(['sonnet', 'claude-sonnet-4-20250514', 'claude-3-opus', 'claude-opus-4-1', 'gpt-6-luna', 'attacker-model'])('refuses Claude model %s with MODEL_NOT_ALLOWED before any executor is built', async model => {
        process.env.CVF_ANTHROPIC_API_KEY = 'k';
        const fetchSpy = vi.fn(); vi.stubGlobal('fetch', fetchSpy);
        const res = await POST(makeRequest({ provider: 'claude', model }) as never);
        const data = await res.json();
        expect(res.status).toBe(400);
        expect(data.code).toBe('MODEL_NOT_ALLOWED');
        expect(data.provider).toBe('claude');
        expect(chosen()).toEqual([]);
        expect(fetchSpy).not.toHaveBeenCalled();
        expect(data.canonicalLineage).toBeUndefined();
    });

    it('returns 400 naming Anthropic when the requested Claude provider has no server key, without routing elsewhere', async () => {
        process.env.OPENAI_API_KEY = 'openai-key';
        const res = await POST(makeRequest({ provider: 'claude' }) as never);
        const data = await res.json();
        expect(res.status).toBe(400);
        expect(data.provider).toBe('claude');
        expect(data.error).toMatch(/API key not configured for provider: claude/);
        expect(data.error).toContain('Anthropic');
        expect(chosen()).toEqual([]);
    });

    it('keeps the subscription lane exclusive: an API key never turns native mode into the API-key lane', async () => {
        process.env.CVF_CLAUDE_EXECUTION_MODE = 'subscription_cli';
        process.env.CVF_ANTHROPIC_API_KEY = 'must-not-be-used';
        const res = await POST(makeRequest({ provider: 'claude' }) as never);
        const data = await res.json();
        // Native mode requires the MAO lane (unset here), exactly as before this change.
        expect(res.status).toBe(503);
        expect(data.code).toBe('CLAUDE_NATIVE_NOT_READY');
        expect(chosen()).toEqual([]);
    });

    it('selects exactly the OpenAI executor for openai and the Alibaba executor for alibaba', async () => {
        process.env.OPENAI_API_KEY = 'openai-key';
        process.env.ALIBABA_API_KEY = 'alibaba-key';
        await POST(makeRequest({ provider: 'openai' }) as never);
        expect(chosen()).toEqual(['openai']);
        for (const spy of Object.values(factories)) spy.mockClear();
        await POST(makeRequest({ provider: 'alibaba' }) as never);
        expect(chosen()).toEqual(['alibaba']);
    });

    it('never falls through to Alibaba for a provider the route does not run', async () => {
        process.env.ALIBABA_API_KEY = 'alibaba-key';
        process.env.DEEPSEEK_API_KEY = 'deepseek-key';
        const res = await POST(makeRequest({ provider: 'deepseek' }) as never);
        expect(res.status).toBe(403);
        expect(chosen()).toEqual([]);
    });

    useCanonicalRouteHarness(providerSpy);
});
