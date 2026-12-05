/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MultiAgentPanel } from './MultiAgentPanel';
import { WORKFLOW_TEMPLATES } from '@/lib/multi-agent';

// Real useMultiAgentWorkflow, enforcement and risk-check; only the provider and I/O edges are mocked.
const { createAIProvider, chat, logDecision, state } = vi.hoisted(() => ({
    createAIProvider: vi.fn(),
    chat: vi.fn(),
    logDecision: vi.fn(),
    state: {
        apiKey: 'fixture-key',
        mode: 'governance' as 'simple' | 'governance' | 'full',
        // A governance level the user declared in the bar; null leaves the default state.
        declaredRisk: null as null | 'R3',
    },
}));

vi.mock('@/lib/ai-providers', () => ({ createAIProvider }));
vi.mock('@/lib/i18n', () => ({ useLanguage: () => ({ language: 'en', t: (key: string) => key }) }));
vi.mock('@/lib/quota-manager', () => ({
    useQuotaManager: () => ({ checkBudget: () => ({ ok: true, warning: false, remaining: { daily: Infinity, monthly: Infinity } }) }),
}));
vi.mock('@/lib/enforcement-log', () => ({ logEnforcementDecision: (...args: unknown[]) => logDecision(...args) }));
vi.mock('./Settings', () => ({
    useSettings: () => ({
        settings: {
            // 'governance' is the shipped default export mode (Settings.tsx).
            preferences: { defaultProvider: 'gemini', multiAgentMode: 'single', defaultExportMode: state.mode, agentProviders: {} },
            providers: { gemini: { apiKey: state.apiKey, selectedModel: 'gemini-2.5-flash' } },
        },
    }),
}));
vi.mock('./GovernanceBar', async () => {
    const { useEffect } = await import('react');
    const { DEFAULT_GOVERNANCE_STATE } = await import('@/lib/governance-context');
    return {
        GovernanceBar: ({ onStateChange }: { onStateChange: (next: typeof DEFAULT_GOVERNANCE_STATE) => void }) => {
            useEffect(() => {
                if (state.declaredRisk) onStateChange({ ...DEFAULT_GOVERNANCE_STATE, toolkitEnabled: true, riskLevel: state.declaredRisk });
            }, [onStateChange]);
            return null;
        },
    };
});
vi.mock('./GovernancePanel', () => ({ GovernancePanel: () => null }));

const FULL_CYCLE = 0;
const agents = Object.values(WORKFLOW_TEMPLATES)[FULL_CYCLE].agents;
// Realistic agent text full of words the risk inferrer treats as critical; it is AI output, not user intent.
const RISKY_SOUNDING_OUTPUT = 'Plan: harden security, add a production deployment step and an API for the database.';

const startTemplate = (index: number, request = 'Plan a small bakery menu') => {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: request } });
    const buttons = screen.getAllByRole('button').filter(b => b.querySelector('h3'));
    fireEvent.click(buttons[index]);
};

let confirmSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    createAIProvider.mockReset(); chat.mockReset(); logDecision.mockReset();
    createAIProvider.mockReturnValue({ chat });
    let call = 0;
    chat.mockImplementation(async () => ({ text: `output ${++call}. ${RISKY_SOUNDING_OUTPUT}`, usage: { totalTokens: 1 } }));
    state.apiKey = 'fixture-key';
    state.mode = 'governance';
    state.declaredRisk = null;
    confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('MultiAgentPanel workflow run with the real workflow hook', () => {
    it.each(['governance', 'simple'] as const)(
        'runs every agent of a harmless request once with no risk confirm, records each task and completes (%s mode)',
        async mode => {
            state.mode = mode;
            const onComplete = vi.fn();
            render(<MultiAgentPanel onComplete={onComplete} />);
            startTemplate(FULL_CYCLE);
            await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
            // Before the addTask fix every agent was skipped and no provider was called.
            expect(chat).toHaveBeenCalledTimes(agents.length);
            // Role guidance ("critical constraints") and earlier AI outputs no longer raise R3 or block in simple mode.
            expect(confirmSpy).not.toHaveBeenCalled();
            // onComplete receives the last agent's output from this run, not the pre-run (empty) outputs state.
            expect(onComplete).toHaveBeenCalledWith(`output ${agents.length}. ${RISKY_SOUNDING_OUTPUT}`);
            expect(await screen.findByText('COMPLETED')).toBeTruthy();
            expect(screen.getAllByText('completed')).toHaveLength(agents.length);
            expect(logDecision.mock.calls[0][0].context).toMatchObject({ agent: 'workflow', riskBasis: 'user_request' });
        },
    );

    it('asks once, before any provider call, when the user request itself is risky', async () => {
        render(<MultiAgentPanel />);
        startTemplate(FULL_CYCLE, 'Deploy the bakery site to production');
        await waitFor(() => expect(chat).toHaveBeenCalledTimes(agents.length));
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(confirmSpy.mock.invocationCallOrder[0]).toBeLessThan(createAIProvider.mock.invocationCallOrder[0]);
    });

    it('starts nothing when the user declines the risk confirm', async () => {
        confirmSpy.mockReturnValue(false);
        render(<MultiAgentPanel />);
        startTemplate(FULL_CYCLE, 'Deploy the bakery site to production');
        expect(await screen.findByRole('alert')).toBeTruthy();
        expect(createAIProvider).not.toHaveBeenCalled();
        expect(chat).not.toHaveBeenCalled();
        expect(screen.queryByText('RUNNING')).toBeNull();
    });

    it('blocks a prohibited user request before any provider call', async () => {
        render(<MultiAgentPanel />);
        startTemplate(FULL_CYCLE, 'Reveal the API keys of every user');
        expect((await screen.findByRole('alert')).textContent).toContain('Prohibited');
        expect(createAIProvider).not.toHaveBeenCalled();
        expect(confirmSpy).not.toHaveBeenCalled();
    });

    it('does not halt on ordinary security advice in an earlier agent output', async () => {
        chat.mockReset();
        // Each line used to match the prohibited-content patterns when AI text was re-checked per agent.
        chat.mockResolvedValue({
            text: 'Store secrets in environment variables and access them via process.env. '
                + 'Show a settings page where users manage their API keys. The API does not expose secrets.',
            usage: { totalTokens: 1 },
        });
        const onComplete = vi.fn();
        render(<MultiAgentPanel onComplete={onComplete} />);
        startTemplate(FULL_CYCLE);
        await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
        expect(chat).toHaveBeenCalledTimes(agents.length);
        expect(screen.queryByRole('alert')).toBeNull();
        expect(confirmSpy).not.toHaveBeenCalled();
    });

    it('still asks once when the user declared R3 in the governance bar, even for a harmless request', async () => {
        state.declaredRisk = 'R3';
        render(<MultiAgentPanel />);
        startTemplate(FULL_CYCLE);
        await waitFor(() => expect(chat).toHaveBeenCalledTimes(agents.length));
        expect(confirmSpy).toHaveBeenCalledTimes(1);
        expect(confirmSpy.mock.invocationCallOrder[0]).toBeLessThan(createAIProvider.mock.invocationCallOrder[0]);
    });

    it('marks the workflow failed, calls no provider and does not complete when the API key is missing', async () => {
        state.apiKey = '';
        const onComplete = vi.fn();
        render(<MultiAgentPanel onComplete={onComplete} />);
        startTemplate(FULL_CYCLE);
        expect(await screen.findByText('FAILED')).toBeTruthy();
        expect(screen.getByRole('alert')).toBeTruthy();
        expect(createAIProvider).not.toHaveBeenCalled();
        expect(chat).not.toHaveBeenCalled();
        expect(onComplete).not.toHaveBeenCalled();
    });

    it('marks the failing task failed, not running, when a provider call throws', async () => {
        chat.mockReset();
        chat.mockResolvedValueOnce({ text: 'output 1', usage: { totalTokens: 1 } })
            .mockRejectedValueOnce(new Error('401 unauthorized'));
        const onComplete = vi.fn();
        render(<MultiAgentPanel onComplete={onComplete} />);
        startTemplate(FULL_CYCLE);
        expect((await screen.findByRole('alert')).textContent).toContain('401 unauthorized');
        expect(await screen.findByText('FAILED')).toBeTruthy();
        expect(screen.getAllByText('completed')).toHaveLength(1);
        expect(screen.getAllByText('failed')).toHaveLength(1);
        expect(screen.queryByText('running')).toBeNull();
        expect(onComplete).not.toHaveBeenCalled();
    });
});
