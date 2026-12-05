/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { collectHandoffRiskText } from '@/lib/spec-export-english-working-brief';
import { createIntentSpecReview, updateReviewDecision } from '@/lib/intent-spec-review';
import { useAgentChat } from './useAgentChat';

const chatMock = vi.fn();

// Real enforcement and risk-check are used on purpose; only I/O edges are mocked.
vi.mock('@/lib/ai-providers', () => ({
    createAIProvider: () => ({ chat: chatMock }),
}));
const logDecision = vi.fn();
vi.mock('@/lib/enforcement-log', () => ({
    logEnforcementDecision: (...args: unknown[]) => logDecision(...args),
    logPreUatFailure: () => {},
}));
vi.mock('@/lib/factual-scoring', () => ({
    calculateFactualScore: () => 0.9,
}));
vi.mock('@/lib/quota-manager', () => ({
    useQuotaManager: () => ({
        trackUsage: vi.fn(),
        checkBudget: () => ({ ok: true, warning: false, remaining: { daily: Infinity, monthly: Infinity } }),
    }),
}));
vi.mock('./usePhaseDetection', () => ({
    usePhaseDetection: () => ({ detectPhase: () => 'Design' }),
}));

const settings = {
    preferences: { defaultProvider: 'gemini' as const },
    providers: {
        gemini: { apiKey: 'fixture-key', selectedModel: 'gemini-2.5-flash' },
        openai: { apiKey: '', selectedModel: 'gpt-4o' },
        anthropic: { apiKey: '', selectedModel: 'claude-sonnet-4-20250514' },
        alibaba: { apiKey: '', selectedModel: 'qwen-plus' },
        openrouter: { apiKey: '', selectedModel: 'openai/gpt-4o-mini' },
        deepseek: { apiKey: '', selectedModel: 'deepseek-chat' },
    },
};
const labels = {
    placeholder: 'Type', send: 'Send', complete: 'Complete', noApiKey: 'No key',
    connectionError: 'Connection error', modelLabel: 'Model', retryMessage: 'Retry',
};

// The packet's own guard text prohibits deployment; that prohibition must not read as a deployment request.
const GUARD = 'Commit, publication, provider calls and deployment are not authorized by this brief.';
const packet = (idea: string) => `CVF GOVERNANCE RULES\n${GUARD}\nIdea: ${idea}`;

const declaredR3 = { phase: 'INTAKE', role: 'ANALYST', riskLevel: 'R3', toolkitEnabled: false } as const;
// A corrupted saved value (loadGovernanceState does not validate localStorage) must fail closed.
const unreadableRisk = { ...declaredR3, riskLevel: 'garbage' as unknown as typeof declaredR3.riskLevel };

describe('useAgentChat hand-off risk basis', () => {
    let confirmSpy: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
        vi.useFakeTimers();
        chatMock.mockReset();
        logDecision.mockReset();
        chatMock.mockResolvedValue({ text: 'INTAKE fixture result', usage: { totalTokens: 10 } });
        confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
        localStorage.clear();
    });
    afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

    const runHandoff = async (idea: string, riskText: string) => {
        const hook = renderHook(() => useAgentChat({
            initialPrompt: packet(idea), initialPromptRiskBasis: { riskText, cvfPhase: 'INTAKE', cvfRiskLevel: 'R1' },
            language: 'en', settings, labels,
        }));
        await act(async () => { await vi.runAllTimersAsync(); });
        return hook;
    };

    it('sends the hand-off without a risk confirmation when the user fields are benign', async () => {
        await runHandoff('sell homemade cakes', 'sell homemade cakes');
        expect(confirmSpy).not.toHaveBeenCalled();
        expect(chatMock).toHaveBeenCalledTimes(1);
    });

    it('logs which risk basis was used for the hand-off, and not for later messages', async () => {
        const hook = await runHandoff('sell homemade cakes', 'sell homemade cakes');
        expect(logDecision.mock.calls[0][0].context).toMatchObject({ riskBasis: 'handoff_source_fields' });
        await act(async () => { await hook.result.current.handleSendMessage('A plain follow-up question'); });
        expect(logDecision.mock.calls[1][0].context.riskBasis).toBeUndefined();
    });

    it('still asks when a review answer typed by the user carries the risk, via the shared collector', async () => {
        const values = { goal: 'sell homemade cakes' };
        const review = updateReviewDecision(createIntentSpecReview(values, 'source'), 'access',
            { answer: 'deploy to production' });
        const riskText = collectHandoffRiskText(values, '', review);
        expect(riskText).toContain('sell homemade cakes');
        expect(riskText).toContain('deploy to production');
        await runHandoff('sell homemade cakes', riskText);
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(chatMock).not.toHaveBeenCalled();
    });

    it('still asks when a field snapshot recorded with a review decision carries the risk after the field changed', async () => {
        // 'access' snapshots targetUsers, dataNeeds and coreFeatures when it is answered.
        const risky = { coreFeatures: 'deploy to production' };
        const answered = updateReviewDecision(createIntentSpecReview(risky, 'source'), 'access', { answer: 'staff only' });
        const benign = { coreFeatures: 'sell homemade cakes' };
        const riskText = collectHandoffRiskText(benign, '', answered);
        expect(riskText).toContain('deploy to production');
        await runHandoff('sell homemade cakes', riskText);
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(chatMock).not.toHaveBeenCalled();
    });

    it('fails closed to R3 when the saved governance risk level is unreadable', async () => {
        renderHook(() => useAgentChat({
            initialPrompt: packet('sell homemade cakes'),
            initialPromptRiskBasis: { riskText: 'sell homemade cakes', cvfPhase: 'INTAKE', cvfRiskLevel: 'R1' },
            governanceState: unreadableRisk,
            language: 'en', settings, labels,
        }));
        await act(async () => { await vi.runAllTimersAsync(); });
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(chatMock).not.toHaveBeenCalled();
    });

    it('never lowers a declared R3 from governance state to the hand-off R1', async () => {
        renderHook(() => useAgentChat({
            initialPrompt: packet('sell homemade cakes'),
            initialPromptRiskBasis: { riskText: 'sell homemade cakes', cvfPhase: 'INTAKE', cvfRiskLevel: 'R1' },
            governanceState: declaredR3,
            language: 'en', settings, labels,
        }));
        await act(async () => { await vi.runAllTimersAsync(); });
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(chatMock).not.toHaveBeenCalled();
    });

    it('always scans an attached file in full, so the basis does not apply when one is attached', async () => {
        const hook = renderHook(() => useAgentChat({
            initialPrompt: packet('sell homemade cakes'),
            initialPromptRiskBasis: { riskText: 'sell homemade cakes', cvfPhase: 'INTAKE', cvfRiskLevel: 'R1' },
            language: 'en', settings, labels,
        }));
        // Synchronous reader keeps the attachment ahead of the deferred hand-off timer.
        vi.stubGlobal('FileReader', class {
            onload: ((event: { target: { result: string } }) => void) | null = null;
            readAsText() { this.onload?.({ target: { result: 'please deploy to production' } }); }
        });
        act(() => { hook.result.current.handleFileSelected(new File(['please deploy to production'], 'notes.txt')); });
        await act(async () => { await vi.runAllTimersAsync(); });
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(logDecision.mock.calls[0][0].context.riskBasis).toBeUndefined();
        vi.unstubAllGlobals();
    });

    it('still asks for confirmation when the user own field raises the risk', async () => {
        await runHandoff('deploy to production', 'deploy to production');
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(chatMock).not.toHaveBeenCalled();
    });

    it('fails closed as today when the same packet arrives without a risk basis', async () => {
        const hook = renderHook(() => useAgentChat({ initialPrompt: packet('sell homemade cakes'), language: 'en', settings, labels }));
        await act(async () => { await vi.runAllTimersAsync(); });
        expect(hook.result.current.messages.length).toBeGreaterThan(0);
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(chatMock).not.toHaveBeenCalled();
    });

    it('applies the basis to the hand-off only; a later typed deployment message still asks', async () => {
        const hook = await runHandoff('sell homemade cakes', 'sell homemade cakes');
        expect(confirmSpy).not.toHaveBeenCalled();
        await act(async () => { await hook.result.current.handleSendMessage('Please plan the deployment to production'); });
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(chatMock).toHaveBeenCalledTimes(1);
    });

    it('does not carry the basis over to a typed message that repeats the packet text', async () => {
        const hook = await runHandoff('sell homemade cakes', 'sell homemade cakes');
        await act(async () => { await hook.result.current.handleSendMessage(packet('sell homemade cakes')); });
        expect(confirmSpy).toHaveBeenCalledTimes(1);
    });
});
