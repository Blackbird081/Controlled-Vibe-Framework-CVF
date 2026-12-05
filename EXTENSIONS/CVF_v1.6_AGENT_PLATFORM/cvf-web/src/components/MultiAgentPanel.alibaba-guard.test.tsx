/**
 * @vitest-environment jsdom
 */
// Text Encoding Exception: Vietnamese free-quota refusal copy and matching fixtures.
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MultiAgentPanel } from './MultiAgentPanel';

const { createAIProvider, chat, fetchSpy, state } = vi.hoisted(() => ({
    createAIProvider: vi.fn(),
    chat: vi.fn(),
    fetchSpy: vi.fn(),
    state: { language: 'en' as 'en' | 'vi', provider: 'alibaba' as string, multi: false, laterRoleProvider: 'gemini' },
}));

vi.mock('@/lib/ai-providers', () => ({ createAIProvider }));
vi.mock('@/lib/i18n', () => ({ useLanguage: () => ({ language: state.language, t: (key: string) => key }) }));
vi.mock('@/lib/quota-manager', () => ({
    useQuotaManager: () => ({ checkBudget: () => ({ ok: true, warning: false, remaining: { daily: Infinity, monthly: Infinity } }) }),
}));
vi.mock('@/lib/enforcement-log', () => ({ logEnforcementDecision: () => {} }));
vi.mock('./Settings', () => ({
    useSettings: () => ({
        settings: {
            preferences: {
                defaultProvider: state.provider, multiAgentMode: state.multi ? 'multi' : 'single', defaultExportMode: 'simple',
                agentProviders: { orchestrator: 'gemini', architect: 'gemini', builder: state.laterRoleProvider, reviewer: 'gemini' },
            },
            providers: {
                alibaba: { apiKey: 'fixture-key', selectedModel: 'qwen-plus' },
                gemini: { apiKey: 'fixture-key', selectedModel: 'gemini-2.5-flash' },
            },
        },
    }),
}));
vi.mock('./GovernanceBar', () => ({ GovernanceBar: () => null }));
vi.mock('./GovernancePanel', () => ({
    // Exposes the Self-UAT callback so the second Alibaba call site can be driven and its error shown.
    GovernancePanel: ({ onRunSelfUAT }: { onRunSelfUAT: (prompt: string) => Promise<string> }) => {
        const [shown, setShown] = useState('');
        return <button onClick={() => { onRunSelfUAT('uat').then(setShown, (e: Error) => setShown(`UAT:${e.message}`)); }}>run-uat {shown}</button>;
    },
}));
// The real hook's addTask closes over a null workflow on the first loop pass; this stub keeps
// the sequential loop reachable so the provider branch is actually exercised.
vi.mock('@/lib/multi-agent', async importOriginal => {
    const actual = await importOriginal<typeof import('@/lib/multi-agent')>();
    return {
        ...actual,
        useMultiAgentWorkflow: () => {
            const [workflow, setWorkflow] = useState<ReturnType<typeof actual.useMultiAgentWorkflow>['workflow']>(null);
            const [isRunning, setIsRunning] = useState(false);
            return {
                workflow, isRunning, setIsRunning,
                createWorkflow: (key: keyof typeof actual.WORKFLOW_TEMPLATES) => {
                    const t = actual.WORKFLOW_TEMPLATES[key];
                    const wf = { id: 'wf', name: t.name, description: t.description, agents: [...t.agents], tasks: [], status: 'idle' as const, currentAgentIndex: 0 };
                    setWorkflow(wf);
                    return wf;
                },
                addTask: (agentId: string, input: string) => ({ id: `task_${agentId}`, agentId, input, status: 'pending' as const }),
                updateTaskStatus: () => {}, moveToNextAgent: () => {}, setWorkflowStatus: () => {}, reset: () => setWorkflow(null),
            };
        },
    };
});

const MESSAGE = { en: 'Use Qwen from Home to enforce the free quota.', vi: 'Hãy dùng Qwen từ Trang chủ để kiểm tra hạn mức miễn phí.' };

const startFirstWorkflow = (request = 'Plan a small bakery menu') => {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: request } });
    const buttons = screen.getAllByRole('button').filter(b => b.querySelector('h3'));
    fireEvent.click(buttons[0]);
};

let confirmSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    createAIProvider.mockReset(); chat.mockReset(); fetchSpy.mockReset();
    createAIProvider.mockReturnValue({ chat });
    chat.mockResolvedValue({ text: 'agent output', usage: { totalTokens: 1 } });
    vi.stubGlobal('fetch', fetchSpy);
    state.language = 'en'; state.provider = 'alibaba'; state.multi = false; state.laterRoleProvider = 'gemini';
    confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('MultiAgentPanel Alibaba free-quota guard', () => {
    it.each(['en', 'vi'] as const)('refuses a workflow run on alibaba with no provider or network call (%s)', async language => {
        state.language = language;
        render(<MultiAgentPanel />);
        startFirstWorkflow();
        expect((await screen.findByRole('alert')).textContent).toContain(MESSAGE[language]);
        expect(createAIProvider).not.toHaveBeenCalled();
        expect(chat).not.toHaveBeenCalled();
        expect(fetchSpy).not.toHaveBeenCalled();
        expect(confirmSpy).not.toHaveBeenCalled();
    });

    it('refuses a multi-mode run up front when a later role maps to alibaba: no earlier provider call, no confirm', async () => {
        state.multi = true; state.provider = 'gemini'; state.laterRoleProvider = 'alibaba';
        render(<MultiAgentPanel />);
        // A risky request would show the approval confirm if the refusal ran after enforcement.
        startFirstWorkflow('Deploy to production and delete the database');
        expect((await screen.findByRole('alert')).textContent).toContain(MESSAGE.en);
        expect(createAIProvider).not.toHaveBeenCalled();
        expect(chat).not.toHaveBeenCalled();
        expect(fetchSpy).not.toHaveBeenCalled();
        expect(confirmSpy).not.toHaveBeenCalled();
    });

    it('refuses Self-UAT on alibaba with the same message and no provider or network call', async () => {
        render(<MultiAgentPanel />);
        fireEvent.click(screen.getByTitle('Governance Panel'));
        fireEvent.click(screen.getByRole('button', { name: /run-uat/ }));
        await waitFor(() => expect(screen.getByRole('button', { name: /run-uat/ }).textContent).toContain(`UAT:${MESSAGE.en}`));
        expect(createAIProvider).not.toHaveBeenCalled();
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('leaves other providers unchanged for both call sites', async () => {
        state.provider = 'gemini';
        render(<MultiAgentPanel />);
        startFirstWorkflow();
        await waitFor(() => expect(chat).toHaveBeenCalled());
        expect(createAIProvider).toHaveBeenCalledWith('gemini', { apiKey: 'fixture-key' });
        expect(screen.queryByText(MESSAGE.en)).toBeNull();
        createAIProvider.mockClear();
        fireEvent.click(screen.getByTitle('Governance Panel'));
        fireEvent.click(screen.getByRole('button', { name: /run-uat/ }));
        await waitFor(() => expect(createAIProvider).toHaveBeenCalledWith('gemini', { apiKey: 'fixture-key' }));
    });
});
