/** @vitest-environment jsdom */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
import { useExecute, useProviders, mapSettingsProviderToExecutionProvider, resolveClaudeReadinessModel, selectExecutionProviderModel, nativeModelReadout } from './useExecute';
afterEach(() => vi.unstubAllGlobals());
describe('provider readiness observations', () => {
    it('clears previous readiness on failed or malformed status rather than retaining green', async () => {
        const fetch = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ providers: [{ provider: 'claude', configured: true, executionSurface: 'claude_cli_subscription' }], anyConfigured: true }) })
            .mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true, json: async () => ({ providers: 'invalid' }) });
        vi.stubGlobal('fetch', fetch); const { result } = renderHook(() => useProviders());
        await act(() => result.current.fetchProviders()); expect(result.current.anyConfigured).toBe(true);
        await act(() => result.current.fetchProviders()); expect(result.current.providers).toEqual([]); expect(result.current.anyConfigured).toBe(false);
        await act(() => result.current.fetchProviders()); expect(result.current.providers).toEqual([]); expect(result.current.isLoading).toBe(false);
    });
});

describe('pure provider and native model ownership', () => {
    it('preserves selected provider/model mapping without any request effect', () => {
        const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
        expect(mapSettingsProviderToExecutionProvider()).toBeUndefined();
        expect(mapSettingsProviderToExecutionProvider('anthropic')).toBe('claude');
        expect(mapSettingsProviderToExecutionProvider('alibaba')).toBe('alibaba');
        expect(selectExecutionProviderModel({ preferences: { defaultProvider: 'anthropic' }, providers: { anthropic: { selectedModel: 'api-model' } } } as never)).toEqual({ executionProvider: 'claude', selectedModel: 'api-model' });
        expect(resolveClaudeReadinessModel({ providers: [{ provider: 'claude', executionSurface: 'claude_cli_subscription', nativeAuthState: 'available', readiness: 'live_task_ready', model: 'sonnet' }] }, 'api-model')).toBe('sonnet');
        expect(resolveClaudeReadinessModel({ providers: [{ provider: 'claude', configured: true }] }, 'api-model')).toBe('api-model');
        expect(fetch).not.toHaveBeenCalled();
    });
    it('keeps exact unknown/not-ready errors without auth or inference effects', () => {
        expect(() => resolveClaudeReadinessModel({ providers: 'invalid' }, 'old')).toThrow('Claude readiness is unknown.');
        expect(() => resolveClaudeReadinessModel({ providers: [{ provider: 'claude', executionSurface: 'claude_cli_subscription', nativeAuthState: 'unknown' }] }, 'old')).toThrow('Claude subscription is not ready. Inspect native sign-in before another run.');
    });
    // Text Encoding Exception: exact Vietnamese product strings are the readout contract.
    it('keeps native-only alias/observed rendered text and exact single space in both languages', () => {
        expect(nativeModelReadout(null, false)).toBeUndefined();
        expect(nativeModelReadout({ executionSurface: 'api' }, true)).toBeUndefined();
        expect(nativeModelReadout({ executionSurface: 'claude_cli_subscription' }, false)).toBe('Alias: sonnet; observed model: unknown');
        expect(nativeModelReadout({ executionSurface: 'claude_cli_subscription' }, true)).toBe('Bí danh: sonnet; model quan sát: chưa rõ');
        expect(nativeModelReadout({ executionSurface: 'claude_cli_subscription', observedModelId: 'fixture-observed' }, false)).toBe('Alias: sonnet; observed model: fixture-observed');
    });
});

describe('bring-your-own-key transport', () => {
    const KEY = 'sk-user-own-key-0123456789abcdef';
    const settings = (defaultProvider: string) => ({
        preferences: { defaultProvider },
        providers: { anthropic: { apiKey: KEY, enabled: true, selectedModel: 'claude-sonnet-5-5' }, openai: { apiKey: KEY, enabled: true, selectedModel: 'gpt-6-luna' }, gemini: { apiKey: KEY, enabled: true, selectedModel: 'gemini-4-hydrogen' }, alibaba: { apiKey: KEY, enabled: true, selectedModel: 'q' } },
    }) as never;
    const run = async (provider: 'claude' | 'openai' | 'gemini' | 'alibaba', selected: string) => {
        const fetch = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ success: true }) });
        vi.stubGlobal('fetch', fetch);
        const { result } = renderHook(() => useExecute());
        await act(async () => { await result.current.execute('t', 'T', { a: 'b' }, 'intent', provider, 'governance', settings(selected)); });
        const init = fetch.mock.calls[0][1] as { headers: Record<string, string>; body: string };
        return { init, url: fetch.mock.calls[0][0] };
    };
    it('sends the Claude key (saved as anthropic), the OpenAI key and the Gemini key in the header only, never in the body', async () => {
        for (const [provider, selected] of [['claude', 'anthropic'], ['openai', 'openai'], ['gemini', 'gemini']] as const) {
            const { init, url } = await run(provider, selected);
            expect(url).toBe('/api/execute');
            expect(init.headers['x-cvf-user-provider-key']).toBe(KEY);
            expect(init.headers['Content-Type']).toBe('application/json');
            expect(init.body).not.toContain(KEY);
            expect(init.body).not.toContain('apiKey');
        }
    });
    it('sends no key header for Alibaba, for a provider that is not the selected one, or without settings', async () => {
        expect((await run('alibaba', 'alibaba')).init.headers).toEqual({ 'Content-Type': 'application/json' });
        expect((await run('claude', 'openai')).init.headers).toEqual({ 'Content-Type': 'application/json' });
        const fetch = vi.fn().mockResolvedValue({ status: 200, json: async () => ({ success: true }) });
        vi.stubGlobal('fetch', fetch);
        const { result } = renderHook(() => useExecute());
        await act(async () => { await result.current.execute('t', 'T', { a: 'b' }, 'intent', 'openai'); });
        expect((fetch.mock.calls[0][1] as { headers: Record<string, string> }).headers).toEqual({ 'Content-Type': 'application/json' });
    });
});
