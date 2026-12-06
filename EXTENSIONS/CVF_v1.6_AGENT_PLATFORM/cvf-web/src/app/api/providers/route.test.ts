const session = vi.hoisted(() => vi.fn());
const nativeStatus = vi.hoisted(() => vi.fn());
vi.mock('@/lib/middleware-auth', () => ({ verifySessionCookie: session }));
vi.mock('@/lib/server/claude-cli-profile', () => ({ isClaudeSubscriptionMode: () => process.env.CVF_CLAUDE_EXECUTION_MODE === 'subscription_cli', claudeSubscriptionReadiness: nativeStatus }));
import { NextRequest } from 'next/server';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GET } from './route';

describe('/api/providers', () => {
    const originalEnv = { ...process.env };

    beforeEach(() => {
        process.env = { ...originalEnv };
        delete process.env.CVF_CLAUDE_EXECUTION_MODE;
        session.mockReset().mockResolvedValue(null); nativeStatus.mockReset();
        delete process.env.OPENAI_API_KEY;
        delete process.env.CVF_OPENAI_API_KEY;
        delete process.env.ANTHROPIC_API_KEY;
        delete process.env.CVF_ANTHROPIC_API_KEY;
        delete process.env.GOOGLE_AI_API_KEY;
        delete process.env.ALIBABA_API_KEY;
        delete process.env.DASHSCOPE_API_KEY;
        delete process.env.CVF_BENCHMARK_ALIBABA_KEY;
        delete process.env.CVF_ALIBABA_API_KEY;
        delete process.env.OPENROUTER_API_KEY;
        delete process.env.DEEPSEEK_API_KEY;
        delete process.env.CVF_BENCHMARK_DEEPSEEK_KEY;
        delete process.env.CVF_DEEPSEEK_API_KEY;
        delete process.env.DEFAULT_AI_PROVIDER;
    });

    afterEach(() => {
        process.env = { ...originalEnv };
    });

    it('returns not configured when no API keys are set', async () => {
        const res = await GET(new NextRequest('http://localhost/api/providers'));
        const data = await res.json();
        expect(data.anyConfigured).toBe(false);
        expect(data.defaultProvider).toBe('openai');
        expect(data.message).toMatch(/No providers configured/i);
    });

    it('returns configured providers and default provider', async () => {
        process.env.OPENAI_API_KEY = 'ok';
        process.env.DEFAULT_AI_PROVIDER = 'gemini';

        const res = await GET(new NextRequest('http://localhost/api/providers'));
        const data = await res.json();
        expect(data.anyConfigured).toBe(true);
        expect(data.defaultProvider).toBe('gemini');
        const openai = data.providers.find((p: { provider: string }) => p.provider === 'openai');
        expect(openai.configured).toBe(true);
    });

    it('treats OpenAI compatibility aliases as configured without exposing key values', async () => {
        process.env.CVF_OPENAI_API_KEY = 'openai-alias-key';

        const res = await GET(new NextRequest('http://localhost/api/providers'));
        const data = await res.json();
        const openai = data.providers.find((p: { provider: string }) => p.provider === 'openai');

        expect(data.anyConfigured).toBe(true);
        expect(openai.configured).toBe(true);
        expect(openai.model).toBe('gpt-6-luna');
        expect(openai.keySourceName).toBe('CVF_OPENAI_API_KEY');
        expect(openai.readiness).toBe('live_task_ready');
        expect(JSON.stringify(openai)).not.toContain('openai-alias-key');
    });

    it('treats Alibaba compatibility aliases as configured', async () => {
        process.env.CVF_BENCHMARK_ALIBABA_KEY = 'ali-benchmark-key';

        const res = await GET(new NextRequest('http://localhost/api/providers'));
        const data = await res.json();
        const alibaba = data.providers.find((p: { provider: string }) => p.provider === 'alibaba');

        expect(data.anyConfigured).toBe(true);
        expect(alibaba.configured).toBe(true);
        expect(alibaba.keySourceName).toBe('CVF_BENCHMARK_ALIBABA_KEY');
        expect(alibaba.readiness).toBe('live_task_ready');
        expect(JSON.stringify(alibaba)).not.toContain('ali-benchmark-key');
    });

    it('reports DeepSeek as configured when its API key is present', async () => {
        process.env.DEEPSEEK_API_KEY = 'sk-deepseek-test-key';

        const res = await GET(new NextRequest('http://localhost/api/providers'));
        const data = await res.json();
        const deepseek = data.providers.find((p: { provider: string }) => p.provider === 'deepseek');

        expect(data.anyConfigured).toBe(true);
        expect(deepseek.configured).toBe(true);
        expect(deepseek.model).toBe('deepseek-chat');
        expect(deepseek.keySourceName).toBe('DEEPSEEK_API_KEY');
    });

    it('returns UNCONFIGURED lane status when no key is present', async () => {
        const res = await GET(new NextRequest('http://localhost/api/providers'));
        const data = await res.json();
        for (const p of data.providers) {
            expect(p.laneStatus).toBe('UNCONFIGURED');
            expect(p.keySourceName).toBeNull();
            expect(p.readiness).toBe('not_configured');
        }
    });

    it('returns EXPERIMENTAL lane status for Alibaba when configured (fresh live proof pending, not certified)', async () => {
        process.env.ALIBABA_API_KEY = 'ali-key';

        const res = await GET(new NextRequest('http://localhost/api/providers'));
        const data = await res.json();
        const alibaba = data.providers.find((p: { provider: string }) => p.provider === 'alibaba');

        expect(alibaba.laneStatus).toBe('EXPERIMENTAL');
    });

    it('returns CERTIFIED lane status for DeepSeek when configured', async () => {
        process.env.DEEPSEEK_API_KEY = 'ds-key';

        const res = await GET(new NextRequest('http://localhost/api/providers'));
        const data = await res.json();
        const deepseek = data.providers.find((p: { provider: string }) => p.provider === 'deepseek');

        expect(deepseek.laneStatus).toBe('CERTIFIED');
    });

    it('returns EXPERIMENTAL lane status for OpenAI when configured (historical receipts do not reverse R65 Option B)', async () => {
        process.env.OPENAI_API_KEY = 'openai-key';

        const res = await GET(new NextRequest('http://localhost/api/providers'));
        const data = await res.json();
        const openai = data.providers.find((p: { provider: string }) => p.provider === 'openai');

        expect(openai.laneStatus).toBe('EXPERIMENTAL');
    });

    it('reports the Claude API-key lane from CVF_ANTHROPIC_API_KEY first, as EXPERIMENTAL, without exposing the value', async () => {
        process.env.CVF_ANTHROPIC_API_KEY = 'cvf-claude-key';
        process.env.ANTHROPIC_API_KEY = 'machine-claude-key';

        const data = await (await GET(new NextRequest('http://localhost/api/providers'))).json();
        const claude = data.providers.find((p: { provider: string }) => p.provider === 'claude');

        expect(claude).toMatchObject({ configured: true, model: 'claude-sonnet-5-5', laneStatus: 'EXPERIMENTAL', keySourceName: 'CVF_ANTHROPIC_API_KEY', readiness: 'live_task_ready' });
        expect(JSON.stringify(data)).not.toContain('claude-key');
    });

    it('reports the Gemini API-key lane from CVF_GEMINI_API_KEY, then GOOGLE_AI_API_KEY, then GEMINI_API_KEY, as EXPERIMENTAL, without exposing the value', async () => {
        const read = async () => (await (await GET(new NextRequest('http://localhost/api/providers'))).json()).providers.find((p: { provider: string }) => p.provider === 'gemini');
        process.env.GEMINI_API_KEY = 'machine-gemini-key';
        expect(await read()).toMatchObject({ configured: true, keySourceName: 'GEMINI_API_KEY' });
        process.env.GOOGLE_AI_API_KEY = 'google-ai-gemini-key';
        expect(await read()).toMatchObject({ keySourceName: 'GOOGLE_AI_API_KEY' });
        process.env.CVF_GEMINI_API_KEY = 'cvf-gemini-key';
        const gemini = await read();
        expect(gemini).toMatchObject({ configured: true, model: 'gemini-4-hydrogen', laneStatus: 'EXPERIMENTAL', keySourceName: 'CVF_GEMINI_API_KEY', readiness: 'live_task_ready' });
        expect(JSON.stringify(gemini)).not.toContain('gemini-key');
        delete process.env.CVF_GEMINI_API_KEY; delete process.env.GOOGLE_AI_API_KEY; delete process.env.GEMINI_API_KEY;
        expect(await read()).toMatchObject({ configured: false, laneStatus: 'UNCONFIGURED', keySourceName: null, readiness: 'not_configured' });
    });

    it('proves configured readiness does not imply certified status for any provider', async () => {
        process.env.ALIBABA_API_KEY = 'ali-key';
        process.env.OPENAI_API_KEY = 'openai-key';
        process.env.DEEPSEEK_API_KEY = 'ds-key';
        process.env.GOOGLE_AI_API_KEY = 'gemini-key';
        process.env.ANTHROPIC_API_KEY = 'claude-key';
        process.env.OPENROUTER_API_KEY = 'openrouter-key';

        const res = await GET(new NextRequest('http://localhost/api/providers'));
        const data = await res.json();

        for (const p of data.providers as Array<{ provider: string; configured: boolean; laneStatus: string; readiness: string }>) {
            expect(p.configured).toBe(true);
            expect(p.readiness).toBe('live_task_ready');
            if (p.provider !== 'deepseek') {
                expect(p.laneStatus).not.toBe('CERTIFIED');
            }
        }

        const deepseek = data.providers.find((p: { provider: string }) => p.provider === 'deepseek');
        expect(deepseek.laneStatus).toBe('CERTIFIED');

        const openrouter = data.providers.find((p: { provider: string }) => p.provider === 'openrouter');
        expect(openrouter.laneStatus).toBe('EXPERIMENTAL');
    });
});

describe('session protected native readiness', () => {
    afterEach(() => { delete process.env.CVF_CLAUDE_EXECUTION_MODE; });
    it('unauthorized performs no native probe and reveals no status', async () => {
        process.env.CVF_CLAUDE_EXECUTION_MODE = 'subscription_cli'; session.mockResolvedValue(null);
        nativeStatus.mockClear(); const response = await GET(new NextRequest('http://localhost/api/providers'));
        expect(response.status).toBe(401); expect(nativeStatus).not.toHaveBeenCalled(); expect(await response.json()).toEqual({ error: 'Unauthorized' });
    });
    it.each(['available', 'unavailable', 'unknown'])('only fresh selected native %s maps to readiness', async state => {
        process.env.CVF_CLAUDE_EXECUTION_MODE = 'subscription_cli'; process.env.ANTHROPIC_API_KEY = 'must-not-be-native-source';
        session.mockResolvedValue({ userId: 'verified' }); nativeStatus.mockResolvedValue({ state, checkedAt: '2026-11-13T00:00:00Z' });
        const response = await GET(new NextRequest('http://localhost/api/providers')); const data = await response.json(); const lane = data.providers.find((p: { provider: string }) => p.provider === 'claude');
        expect(lane).toMatchObject({ configured: state === 'available', nativeAuthState: state, executionSurface: 'claude_cli_subscription', model: 'sonnet', modelKind: 'alias', keySourceName: null });
        expect(JSON.stringify(data)).not.toContain('must-not-be-native-source');
    });
});
