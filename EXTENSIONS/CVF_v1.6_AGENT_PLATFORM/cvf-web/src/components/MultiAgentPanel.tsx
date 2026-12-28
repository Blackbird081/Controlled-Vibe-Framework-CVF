'use client';

// Text Encoding Exception: the panel carries Vietnamese UI copy and emoji labels.
import { useState } from 'react';
import {
    useMultiAgentWorkflow,
    WorkflowSelector,
    WorkflowProgress,
    WORKFLOW_TEMPLATES,
    AGENTS,
    Agent,
    AgentTask,
} from '@/lib/multi-agent';
import { OPEN_QUESTIONS_HEADING, shortenHandoff } from '@/lib/open-questions';
import { createAIProvider } from '@/lib/ai-providers';
import { useSettings } from './Settings';
import { useQuotaManager } from '@/lib/quota-manager';
import { evaluateEnforcement } from '@/lib/enforcement';
import { logEnforcementDecision } from '@/lib/enforcement-log';
import { useLanguage } from '@/lib/i18n';
import { GovernanceBar } from './GovernanceBar';
import { GovernancePanel } from './GovernancePanel';
import {
    GovernanceState,
    DEFAULT_GOVERNANCE_STATE,
    buildGovernanceSystemPrompt,
} from '@/lib/governance-context';

type Lang = 'vi' | 'en';

const UI: Record<Lang, {
    title: string;
    subtitle: string;
    inputLabel: string;
    inputPlaceholder: string;
    chooseWorkflow: string;
    modeSummary: string;
    configInSettings: string;
    singleAiAll: string;
    availableAgents: string;
    agentOutputs: string;
    startNew: string;
    done: string;
    processing: string;
    governanceBar: string;
    errorNoInput: string;
    errorNoApiKey: string;
    errorAlibabaQuota: string;
    errorClarify: string;
    errorRiskStopped: string;
    riskPrompt: string;
}> = {
    vi: {
        title: '🤖 Multi-Agent Workflow',
        subtitle: 'Phối hợp nhiều AI agents để hoàn thành task',
        inputLabel: '📝 Nhập yêu cầu của bạn',
        inputPlaceholder: 'Ví dụ: Xây dựng API REST cho quản lý sản phẩm với CRUD operations...',
        chooseWorkflow: '🎯 Chọn Workflow',
        modeSummary: '🧩 Multi-Agent Mode',
        configInSettings: 'Cấu hình trong Settings → Preferences.',
        singleAiAll: 'Dùng 1 provider cho tất cả vai trò',
        availableAgents: 'Agents có sẵn',
        agentOutputs: '📤 Kết quả từ Agents',
        startNew: '🔄 Bắt đầu mới',
        done: '✓ Xong',
        processing: 'Đang xử lý với agent hiện tại...',
        governanceBar: '🔐 Governance',
        errorNoInput: 'Vui lòng nhập yêu cầu của bạn',
        errorNoApiKey: 'Chưa cấu hình API key. Vui lòng vào Settings.',
        errorAlibabaQuota: 'Hãy dùng Qwen từ Trang chủ để kiểm tra hạn mức miễn phí.',
        errorClarify: 'Thiếu thông tin quan trọng. Vui lòng bổ sung để tiếp tục.',
        errorRiskStopped: 'Đã dừng do chưa có xác nhận rủi ro.',
        riskPrompt: 'Rủi ro yêu cầu xác nhận. Tiếp tục?',
    },
    en: {
        title: '🤖 Multi-Agent Workflow',
        subtitle: 'Coordinate multiple AI agents to complete tasks',
        inputLabel: '📝 Enter your request',
        inputPlaceholder: 'Example: Build a REST API for product management with CRUD operations...',
        chooseWorkflow: '🎯 Choose Workflow',
        modeSummary: '🧩 Multi-Agent Mode',
        configInSettings: 'Configure in Settings → Preferences.',
        singleAiAll: 'Using 1 provider for all roles',
        availableAgents: 'Available Agents',
        agentOutputs: '📤 Agent Outputs',
        startNew: '🔄 Start New',
        done: '✓ Done',
        processing: 'Processing with current agent...',
        governanceBar: '🔐 Governance',
        errorNoInput: 'Please enter your request',
        errorNoApiKey: 'No API key configured. Please go to Settings.',
        errorAlibabaQuota: 'Use Qwen from Home to enforce the free quota.',
        errorClarify: 'Missing critical information. Please add details to continue.',
        errorRiskStopped: 'Stopped — risk has not been confirmed.',
        riskPrompt: 'Risk detected, confirmation required. Continue?',
    },
};

interface MultiAgentPanelProps {
    initialInput?: string;
    onComplete?: (result: string) => void;
    onClose?: () => void;
}

export function MultiAgentPanel({ initialInput, onComplete, onClose }: MultiAgentPanelProps) {
    const { settings } = useSettings();
    const { checkBudget } = useQuotaManager();
    const { language } = useLanguage();
    const ui = UI[language];
    const {
        workflow,
        isRunning,
        setIsRunning,
        createWorkflow,
        addTask,
        updateTaskStatus,
        moveToNextAgent,
        setWorkflowStatus,
        reset,
    } = useMultiAgentWorkflow();

    const [input, setInput] = useState(initialInput || '');
    const [outputs, setOutputs] = useState<Record<string, string>>({});
    const [, setOutputLog] = useState<{ agentId: string; content: string }[]>([]);
    const [error, setError] = useState<string | null>(null);

    // Governance state — managed locally for multi-agent
    const [govState, setGovState] = useState<GovernanceState>(DEFAULT_GOVERNANCE_STATE);
    const [showGovernancePanel, setShowGovernancePanel] = useState(false);

    const roleGuidelines: Record<Agent['role'], { goal: string; output: string; handoff: string }> = {
        orchestrator: {
            goal: 'Break down the request into a clear task plan and assign responsibilities to other agents.',
            output: `## Task Breakdown
- Goal
- Key assumptions
- Open questions for the user
- Constraints

## Agent Assignments
- Architect: ...
- Builder: ...
- Reviewer: ...

## Risks & Mitigations
- ...

## Definition of Done
- ...`,
            handoff: 'End with a short "Handoff to Architect" section summarizing priorities.',
        },
        architect: {
            goal: 'Design the solution with clear specs, architecture, and interfaces.',
            output: `## Architecture Overview
- Components
- Data flow

## Specifications
- APIs / Interfaces
- Data models

## Decisions
- ...

## Build Plan
- Steps for Builder`,
            handoff: 'End with "Handoff to Builder" that lists build steps and critical constraints.',
        },
        builder: {
            goal: 'Implement the solution or provide build-ready output based on specs.',
            output: `## Implementation
- Core logic
- Key files / modules

## Setup & Run
- Commands

## Notes
- ...`,
            handoff: 'End with "Handoff to Reviewer" listing what to review and known limitations.',
        },
        reviewer: {
            goal: 'Review output for bugs, gaps, and alignment with specs.',
            output: `## Review Summary
- Pass/Fail

## Issues & Risks
- ...

## Improvements
- ...

## Final Recommendation
- ...`,
            handoff: 'End with a concise acceptance recommendation.',
        },
    };

    const modeGuidance = (mode: 'simple' | 'governance' | 'full') => {
        if (mode === 'simple') {
            return 'Operate in Simple mode: be direct, concise, and focus on delivery.';
        }
        if (mode === 'governance') {
            return 'Operate in Governance mode: do not invent missing inputs, list missing decisions as open questions, follow constraints.';
        }
        return 'Operate in Full mode: follow CVF phases, document decisions, and enforce guardrails.';
    };

    const buildAgentPrompt = (
        agent: Agent,
        userRequest: string,
        previousOutputs: { agentId: string; content: string }[],
        mode: 'simple' | 'governance' | 'full'
    ) => {
        const history = previousOutputs.length
            ? previousOutputs.map((entry, idx) => {
                const label = AGENTS[entry.agentId as keyof typeof AGENTS]?.name || entry.agentId;
                const snippet = shortenHandoff(entry.content);
                return `${idx + 1}. ${label} Output:\n${snippet}`;
            }).join('\n\n')
            : 'No previous outputs.';

        const directive = roleGuidelines[agent.role];

        // Build governance context if toolkit is enabled
        const governanceBlock = govState.toolkitEnabled
            ? `\n## CVF Governance Context\n${buildGovernanceSystemPrompt(govState, language)}\n`
            : '';

        return `# CVF Multi-Agent Context
Mode: ${mode}
${governanceBlock}
## User Request
${userRequest}

## Previous Outputs
${history}

## Your Role: ${agent.name}
Goal: ${directive.goal}

## Required Output Format
${directive.output}

## Handoff Requirement
${directive.handoff}
No one can answer questions while the agents are handing work over. If a decision that would change the result is missing, do not stop to ask and do not present a guess as fact. List it under the heading "${OPEN_QUESTIONS_HEADING}" (keep this heading in English) with your temporary assumption, and keep open questions from earlier agents. Here, any rule to stop and ask means listing the question there and not performing an action that needs the user's approval.
`;
    };

    // Select provider based on multi-agent mode
    const providerForAgent = (agent: Agent) => settings.preferences.multiAgentMode === 'multi' && settings.preferences.agentProviders
        ? settings.preferences.agentProviders[agent.role as keyof typeof settings.preferences.agentProviders]
        : settings.preferences.defaultProvider;

    // Start workflow execution
    const handleStartWorkflow = async (templateKey: keyof typeof WORKFLOW_TEMPLATES) => {
        if (!input.trim()) {
            setError(ui.errorNoInput);
            return;
        }

        // Alibaba must go through Home so the free quota is enforced server-side; never call it browser-direct.
        // Refuse before any workflow, risk confirmation or provider call, whichever agent maps to it.
        if (WORKFLOW_TEMPLATES[templateKey].agents.some(agent => providerForAgent(agent) === 'alibaba')) {
            setError(ui.errorAlibabaQuota);
            return;
        }

        const mode = settings.preferences.defaultExportMode;
        // Risk is judged once, on what the user typed, before any workflow or provider call. The generated
        // agent prompts carry fixed role guidance ("critical constraints") and earlier agents' AI text, which
        // are not user intent; judging them asked a harmless run for R3 approval mid-way, or blocked it.
        const enforcement = evaluateEnforcement({
            mode,
            content: input,
            budgetOk: checkBudget().ok,
            cvfPhase: govState.phase,
            cvfRiskLevel: govState.riskLevel,
            requiresSkillPreflight: Boolean(govState.toolkitEnabled && govState.phase === 'BUILD'),
        });
        logEnforcementDecision({
            source: 'multi_agent',
            mode,
            enforcement,
            context: {
                agent: 'workflow',
                template: templateKey,
                riskBasis: 'user_request',
                governance: govState.toolkitEnabled ? {
                    phase: govState.phase,
                    role: govState.role,
                    riskLevel: govState.riskLevel,
                } : undefined,
            },
        });

        if (enforcement.status === 'BLOCK') {
            setError(enforcement.reasons.join(' | ') || 'Execution blocked by policy');
            return;
        }
        if (enforcement.status === 'CLARIFY') {
            setError(ui.errorClarify);
            return;
        }
        if (enforcement.status === 'NEEDS_APPROVAL') {
            const prompt = `${ui.riskPrompt} (${enforcement.riskGate?.riskLevel || ''})`;
            const approved = typeof window === 'undefined' ? true : window.confirm(prompt);
            if (!approved) {
                setError(ui.errorRiskStopped);
                return;
            }
        }

        setError(null);
        setOutputs({});
        setOutputLog([]);
        const wf = createWorkflow(templateKey);
        setWorkflowStatus('running');
        setIsRunning(true);

        const stopRun = (message: string, task?: AgentTask) => {
            if (task) updateTaskStatus(task.id, 'failed', undefined, message);
            setError(message);
            setWorkflowStatus('failed');
            setIsRunning(false);
        };

        // Execute agents sequentially
        let history: { agentId: string; content: string }[] = [];

        for (let i = 0; i < wf.agents.length; i++) {
            const agent = wf.agents[i];
            let task: AgentTask | undefined;

            try {
                const agentPrompt = buildAgentPrompt(agent, input, history, mode);

                // Each agent still stops on an exhausted budget. Content rules are not re-run on earlier agents'
                // AI text: the user's request was checked above, agents only produce text, and ordinary security
                // advice ("store secrets in env vars and access them on the server") reads as prohibited content.
                if (!checkBudget().ok) {
                    logEnforcementDecision({
                        source: 'multi_agent',
                        mode,
                        enforcement: evaluateEnforcement({
                            mode, content: input, budgetOk: false, cvfPhase: govState.phase, cvfRiskLevel: govState.riskLevel,
                            requiresSkillPreflight: Boolean(govState.toolkitEnabled && govState.phase === 'BUILD'),
                        }),
                        context: { agent: agent.role, workflow: wf.id, riskBasis: 'user_request' },
                    });
                    stopRun('Budget exceeded');
                    return;
                }

                const provider = providerForAgent(agent);

                task = addTask(agent.id, agentPrompt);
                updateTaskStatus(task.id, 'running');

                const apiKey = settings.providers[provider]?.apiKey;

                if (!apiKey) {
                    updateTaskStatus(task.id, 'failed', undefined, 'No API key configured');
                    stopRun(ui.errorNoApiKey);
                    return;
                }

                const aiProvider = createAIProvider(provider, { apiKey });

                // Build messages with system prompt + governance
                let systemPrompt = `${agent.systemPrompt}\n\n${modeGuidance(mode)}`;
                if (govState.toolkitEnabled) {
                    systemPrompt += `\n\n${buildGovernanceSystemPrompt(govState, language)}`;
                }
                const messages = [
                    { role: 'system' as const, content: systemPrompt },
                    { role: 'user' as const, content: agentPrompt },
                ];

                // Get response
                let response = '';
                const result = await aiProvider.chat(messages, (chunk) => {
                    response += chunk.text;
                });
                response = result.text;

                // Update task and output
                updateTaskStatus(task.id, 'completed', response);
                setOutputs(prev => ({ ...prev, [agent.id]: response }));
                history = [...history, { agentId: agent.id, content: response }];
                setOutputLog(history);

                // Move to next agent
                moveToNextAgent();

            } catch (err) {
                const errorMsg = err instanceof Error ? err.message : 'Unknown error';
                stopRun(`Error with ${agent.name}: ${errorMsg}`, task);
                return;
            }
        }

        setIsRunning(false);
        setWorkflowStatus('completed');
        // `outputs` in this closure is the pre-run state; the local history holds this run's results,
        // and on success its last entry is the last agent's output.
        if (onComplete && wf.agents.length > 0) {
            onComplete(history[history.length - 1]?.content ?? '');
        }
    };

    // Reset and start over
    const handleReset = () => {
        reset();
        setOutputs({});
        setOutputLog([]);
        setError(null);
        setInput(initialInput || '');
    };

    // Self-UAT: call AI with governance + UAT prompt, return raw response
    const handleRunSelfUAT = async (prompt: string): Promise<string> => {
        const provider = settings.preferences.defaultProvider;
        if (provider === 'alibaba') {
            throw new Error(ui.errorAlibabaQuota);
        }

        const apiKey = settings.providers[provider]?.apiKey;

        if (!apiKey) {
            throw new Error(language === 'vi' ? 'Chưa cấu hình API key' : 'No API key configured');
        }

        const aiProvider = createAIProvider(provider, { apiKey });

        // Build system prompt with governance context
        const systemPrompt = buildGovernanceSystemPrompt(govState, language);

        const messages = [
            { role: 'system' as const, content: systemPrompt },
            { role: 'user' as const, content: prompt },
        ];

        let response = '';
        const result = await aiProvider.chat(messages, (chunk) => {
            response += chunk.text;
        });
        return result.text || response;
    };

    return (
        <div className="h-full flex flex-col bg-white dark:bg-[#0d0f1a]">
            {/* Header */}
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/[0.07] flex items-center justify-between">
                <div>
                    <div className="flex items-center gap-2">
                        <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                            {ui.title}
                        </h2>
                        {/* Mode Indicator */}
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${settings.preferences.multiAgentMode === 'single'
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300'
                            : 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300'
                            }`}>
                            {settings.preferences.multiAgentMode === 'single' ? '🎯 Single AI' : '🤖 Multi AI'}
                        </span>
                    </div>
                    <p className="text-sm text-gray-500">
                        {ui.subtitle}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {/* Governance Panel Toggle */}
                    <button
                        onClick={() => setShowGovernancePanel(prev => !prev)}
                        className={`p-2 rounded-lg transition-colors ${showGovernancePanel
                                ? 'bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300'
                                : 'hover:bg-gray-100 dark:hover:bg-white/[0.07] text-gray-500'
                            }`}
                        title={language === 'vi' ? 'Governance Panel' : 'Governance Panel'}
                    >
                        🛡️
                    </button>
                    {onClose && (
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-gray-100 dark:hover:bg-white/[0.07] rounded-lg"
                        >
                            ✕
                        </button>
                    )}
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 overflow-auto p-6">
                {!workflow ? (
                    // Step 1: Input and Select Workflow
                    <div className="max-w-3xl mx-auto space-y-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                {ui.inputLabel}
                            </label>
                            <textarea
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder={ui.inputPlaceholder}
                                className="w-full h-32 p-4 border border-gray-200 dark:border-white/[0.07] 
                                          rounded-xl bg-white dark:bg-[#1a1d2e] 
                                          text-gray-900 dark:text-white resize-none
                                          focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            />
                        </div>

                        {error && (
                            <div role="alert" className="p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300">
                                ⚠️ {error}
                            </div>
                        )}

                        {/* GovernanceBar — CVF control mechanism */}
                        <div className="rounded-xl border border-gray-200 dark:border-white/[0.07] p-4 bg-gray-50 dark:bg-[#1a1d2e]">
                            <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200 mb-3">
                                {ui.governanceBar}
                            </h3>
                            <GovernanceBar
                                onStateChange={setGovState}
                                compact={true}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                {ui.chooseWorkflow}
                            </label>
                            <WorkflowSelector onSelect={handleStartWorkflow} language={language} />
                        </div>

                        {/* Multi-Agent Mode Summary */}
                        <div className="rounded-xl border border-gray-200 dark:border-white/[0.07] p-4 bg-gray-50 dark:bg-[#1a1d2e]">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                                    {ui.modeSummary}
                                </h3>
                                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${settings.preferences.multiAgentMode === 'single'
                                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300'
                                    : 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300'
                                    }`}>
                                    {settings.preferences.multiAgentMode === 'single' ? 'Single AI' : 'Multi AI'}
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mb-3">
                                {ui.configInSettings}
                            </p>
                            {settings.preferences.multiAgentMode === 'multi' && (
                                <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 dark:text-gray-300">
                                    <div>Orchestrator: {settings.preferences.agentProviders.orchestrator}</div>
                                    <div>Architect: {settings.preferences.agentProviders.architect}</div>
                                    <div>Builder: {settings.preferences.agentProviders.builder}</div>
                                    <div>Reviewer: {settings.preferences.agentProviders.reviewer}</div>
                                </div>
                            )}
                            {settings.preferences.multiAgentMode === 'single' && (
                                <div className="text-xs text-gray-600 dark:text-gray-300">
                                    {ui.singleAiAll}: {settings.preferences.defaultProvider}
                                </div>
                            )}
                        </div>

                        {/* Available Agents */}
                        <div className="mt-8">
                            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                                {ui.availableAgents}
                            </h3>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                {Object.values(AGENTS).map(agent => (
                                    <div
                                        key={agent.id}
                                        className="p-3 bg-gray-50 dark:bg-[#1a1d2e] rounded-lg text-center"
                                    >
                                        <span className="text-2xl">{agent.icon}</span>
                                        <div className="text-sm font-medium mt-1">{agent.name}</div>
                                        <div className="text-xs text-gray-400 mt-0.5">
                                            {language === 'vi' ? agent.descriptionVi : agent.description}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                ) : (
                    // Step 2: Workflow Execution
                    <div className="max-w-4xl mx-auto space-y-6">
                        <WorkflowProgress workflow={workflow} language={language} />

                        {error && (
                            <div role="alert" className="p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300">
                                ⚠️ {error}
                            </div>
                        )}

                        {/* Governance badge during execution */}
                        {govState.toolkitEnabled && (
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-3 py-1 bg-purple-500/20 text-purple-300 rounded-full text-xs font-medium">
                                    🔐 Phase: {govState.phase}
                                </span>
                                <span className="px-3 py-1 bg-blue-500/20 text-blue-300 rounded-full text-xs font-medium">
                                    👤 Role: {govState.role}
                                </span>
                                <span className="px-3 py-1 bg-orange-500/20 text-orange-300 rounded-full text-xs font-medium">
                                    ⚠️ Risk: {govState.riskLevel}
                                </span>
                            </div>
                        )}

                        {/* Agent Outputs */}
                        {Object.entries(outputs).length > 0 && (
                            <div className="space-y-4">
                                <h3 className="font-bold text-gray-900 dark:text-white">
                                    {ui.agentOutputs}
                                </h3>
                                {Object.entries(outputs).map(([agentId, output]) => {
                                    const agent = AGENTS[agentId as keyof typeof AGENTS];
                                    return (
                                        <div
                                            key={agentId}
                                            className="p-4 bg-gray-50 dark:bg-[#1a1d2e] rounded-xl"
                                        >
                                            <div className="flex items-center gap-2 mb-2">
                                                <span>{agent?.icon}</span>
                                                <span className="font-bold">{agent?.name}</span>
                                            </div>
                                            <pre className="text-sm whitespace-pre-wrap text-gray-700 dark:text-gray-300 max-h-64 overflow-auto">
                                                {output}
                                            </pre>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Actions */}
                        {!isRunning && (
                            <div className="flex gap-3">
                                <button
                                    onClick={handleReset}
                                    className="px-6 py-2 bg-gray-200 dark:bg-white/[0.07] rounded-lg font-medium
                                              hover:bg-gray-300 dark:hover:bg-white/[0.1] transition-colors"
                                >
                                    {ui.startNew}
                                </button>
                                {onClose && (
                                    <button
                                        onClick={onClose}
                                        className="px-6 py-2 bg-indigo-600 text-white rounded-lg font-medium
                                                  hover:bg-indigo-700 transition-colors"
                                    >
                                        {ui.done}
                                    </button>
                                )}
                            </div>
                        )}

                        {isRunning && (
                            <div className="flex items-center gap-3 text-indigo-600">
                                <div className="animate-spin">⏳</div>
                                <span>{ui.processing}</span>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Governance Panel Slide-over */}
            <GovernancePanel
                governanceState={govState}
                onRunSelfUAT={handleRunSelfUAT}
                isOpen={showGovernancePanel}
                onClose={() => setShowGovernancePanel(false)}
            />
        </div>
    );
}

// Quick Multi-Agent Button
export function MultiAgentButton({ onClick }: { onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white 
                      rounded-lg font-medium flex items-center gap-2 transition-colors"
        >
            <span>🤖</span>
            <span>Multi-Agent</span>
        </button>
    );
}
