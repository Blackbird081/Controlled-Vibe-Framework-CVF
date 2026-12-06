// Text Encoding Exception: Vietnamese fictional-content labels and existing localized text use UTF-8.
'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useSettings } from './Settings';
import HeldExecutionNotice from './HeldExecutionNotice';
import { statusLabel } from '@/lib/presentation-labels';
import { isBuildPhase } from '@/lib/governance-model';
import { selectExecutionProviderModel, resolveClaudeReadinessModel, nativeModelReadout } from '@/lib/hooks/useExecute';
import { userProviderKeyHeaders } from '@/lib/user-provider-key';
import { useLanguage } from '@/lib/i18n';
import { logEnforcementDecision } from '@/lib/enforcement-log';
import { trackEvent } from '@/lib/analytics';
import { getSafetyStatus } from '@/lib/safety-status';
import type { SafetyRiskLevel } from '@/lib/safety-status';
import type { ExecutionRequest, GovernanceEvidenceReceipt } from '@/lib/ai';
import type { ExecutionDiagnostic } from '@/lib/execution-diagnostics';
import { readWordLimitRefusal, wordLimitRefusalMessage } from '@/lib/output-validation-refusal';
import { rateLimitRefusalMessage, readRetryAfterSeconds } from '@/lib/rate-limit-refusal';
import type { GovernanceRolePlanSummary, MaoRolePlanPartialOutput } from '@/lib/ai/types';
import { PartialOutputPanel, readPartialOutput, summarizeRolePlan } from './ProcessingScreen.partial-output';
import { HtmlPilotEffectDisclosure, useHtmlPilotPublicDisclosure } from './ReceiptEffectDisclosure';
import { generateMockOutput } from './ProcessingScreen.mock-output';
import { serverProviderKeyHelp } from '@/lib/non-coder-language';

export interface ProcessingExecutionOverrides {
    mode?: ExecutionRequest['mode'];
    cvfPhase?: ExecutionRequest['cvfPhase'];
    cvfRiskLevel?: ExecutionRequest['cvfRiskLevel'];
    skillPreflightDeclaration?: ExecutionRequest['skillPreflightDeclaration'];
    skillPreflightRecordRef?: ExecutionRequest['skillPreflightRecordRef'];
    skillIds?: ExecutionRequest['skillIds'];
    fileScope?: ExecutionRequest['fileScope'];
    aiCommit?: ExecutionRequest['aiCommit'];
}

interface ProcessingScreenProps {
    templateName: string;
    templateId?: string;
    inputs?: Record<string, string>;
    intent?: string;
    executionOverrides?: ProcessingExecutionOverrides;
    htmlPilotIntent?: ExecutionRequest['htmlPilotIntent'];
    onComplete: (output: string, evidenceReceipt?: GovernanceEvidenceReceipt) => void;
    onCancel: () => void;
}

export interface GovernanceEvidenceState {
    provider?: string;
    model?: string;
    executionSurface?: string;
    observedModelId?: string;
    decision?: string;
    riskLevel?: string;
    providerDecision?: string;
    policySnapshotId?: string;
    envelopeId?: string;
    receiptId?: string;
    evidenceMode?: string;
    knowledgeSource?: string;
    knowledgeInjected?: boolean;
    knowledgeCollectionId?: string | null;
    knowledgeChunkCount?: number;
    validationHint?: string;
    approvalId?: string;
}

type FalsePositiveReportState = 'idle' | 'submitting' | 'submitted' | 'error';

function resolveTemplateGuardAction(overrides?: ProcessingExecutionOverrides): string {
    const hasBuildPreflight =
        Boolean(overrides?.skillPreflightDeclaration) ||
        Boolean(overrides?.skillPreflightRecordRef) ||
        Boolean(overrides?.skillIds?.length) ||
        Boolean(overrides?.fileScope?.length);

    if (isBuildPhase(overrides?.cvfPhase) || hasBuildPreflight) {
        return 'build template execution request';
    }

    return 'analyze template execution request';
}

function resolveApprovalSafeHint(reasons: unknown, isVi: boolean): string | null {
    const reasonText = Array.isArray(reasons) ? reasons.join(' ') : String(reasons ?? '');
    const normalized = reasonText.toLowerCase();

    const hints = [
        {
            pattern: /skill preflight|preflight/i,
            vi: 'Bạn có thể bổ sung phạm vi và kỹ năng cần dùng rồi gửi lại, hoặc giữ yêu cầu trong danh sách chờ rà soát.',
            en: 'You can add the missing scope or skill declaration before retrying, or keep this request in the review queue.',
        },
        {
            pattern: /budget|quota|cost/i,
            vi: 'Bạn có thể thu hẹp yêu cầu hoặc chờ quản trị viên xem lại các giới hạn trước khi chạy lại.',
            en: 'You can narrow the task scope or wait for an admin to review the limit before retrying.',
        },
        {
            pattern: /r3|r4|approval|human approval|executive/i,
            vi: 'Bạn có thể gửi yêu cầu hiện tại để rà soát hoặc bắt đầu bằng một bước lập kế hoạch có rủi ro thấp hơn.',
            en: 'You can keep this in review, or split the task into a lower-risk planning step first.',
        },
    ];

    const match = hints.find(hint => hint.pattern.test(normalized));
    return match ? (isVi ? match.vi : match.en) : null;
}

// One attempt per admitted logical task; Cancel, unmount or task replacement invalidates all of its
// async work. Client abort is best effort: correctness never depends on the transport honouring it.
interface Attempt {
    active: boolean;
    delivered: boolean;
    cancelRequested: boolean;
    controller: AbortController;
    timeouts: Set<ReturnType<typeof setTimeout>>;
    intervals: Set<ReturnType<typeof setInterval>>;
}
type CompleteArgs = [output: string, evidenceReceipt?: GovernanceEvidenceReceipt];
function createAttempt(): Attempt {
    return {
        active: true,
        delivered: false,
        cancelRequested: false,
        controller: new AbortController(),
        timeouts: new Set(),
        intervals: new Set(),
    };
}
function stopAttempt(attempt: Attempt) {
    attempt.active = false;
    attempt.controller.abort();
    attempt.timeouts.forEach(id => clearTimeout(id));
    attempt.intervals.forEach(id => clearInterval(id));
    attempt.timeouts.clear();
    attempt.intervals.clear();
}
function scheduleInAttempt(attempt: Attempt, run: () => void, delay: number) {
    const id = setTimeout(() => {
        attempt.timeouts.delete(id);
        if (attempt.active) run();
    }, delay);
    attempt.timeouts.add(id);
    return id;
}

// At-most-once delivery per active attempt for both manual and automatic completion.
function deliverOnce(attempt: Attempt, onComplete: (...args: CompleteArgs) => void, args: CompleteArgs) {
    if (!attempt.active || attempt.delivered) return;
    attempt.delivered = true;
    onComplete(...args);
}

// Content key of the request-determining values, so object identity never restarts a task.
function stableKey(value: unknown): string {
    if (Array.isArray(value)) return `[${value.map(stableKey).join(',')}]`;
    if (value && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        return `{${Object.keys(record).sort().map(key => `${JSON.stringify(key)}:${stableKey(record[key])}`).join(',')}}`;
    }
    return JSON.stringify(value) ?? 'undefined';
}

export function ProcessingScreen({
    templateName,
    templateId,
    inputs,
    intent,
    executionOverrides,
    htmlPilotIntent,
    onComplete,
    onCancel
}: ProcessingScreenProps) {
    const { settings, isLoaded } = useSettings();
    const { language } = useLanguage();
    const isVi = language === 'vi';
    const [progress, setProgress] = useState(0);
    const [status, setStatus] = useState(isVi ? 'Đang khởi tạo...' : 'Initializing...');
    const [error, setError] = useState<string | null>(null);
    const [phase, setPhase] = useState<'active' | 'failed' | 'approval' | 'complete'>('active');
    const [signInRequired, setSignInRequired] = useState(false);
    const [guidedResponse, setGuidedResponse] = useState<string | null>(null);
    const [isRealExecution] = useState(() => Boolean(inputs && intent && Object.keys(inputs).length > 0));
    const { pilotDisclosure, pilotDisclosureError } = useHtmlPilotPublicDisclosure(htmlPilotIntent);
    const [pilotConfirmed, setPilotConfirmed] = useState(false);
    // W92-T1: Approval request state
    const [approvalRequestId, setApprovalRequestId] = useState<string | null>(null);
    const [approvalSubmitting, setApprovalSubmitting] = useState(false);
    const [enforcementStatus, setEnforcementStatus] = useState<string | null>(null);
    const [approvalSafeHint, setApprovalSafeHint] = useState<string | null>(null);
    const [falsePositiveReportState, setFalsePositiveReportState] = useState<FalsePositiveReportState>('idle');
    // W94-T1: Risk badge state
    const [executionRiskLevel, setExecutionRiskLevel] = useState<SafetyRiskLevel | null>(null);
    // W114-T1 CP5: user-visible governance evidence from the live execute route
    const [governanceEvidence, setGovernanceEvidence] = useState<GovernanceEvidenceState | null>(null);
    const [executionDiagnostic, setExecutionDiagnostic] = useState<ExecutionDiagnostic | null>(null);
    // Unreviewed role-plan draft of a failed run: shown beside the error with a copy action, never delivered as a completed result.
    const [partialOutput, setPartialOutput] = useState<MaoRolePlanPartialOutput | null>(null);
    const [partialRolePlan, setPartialRolePlan] = useState<GovernanceRolePlanSummary | null>(null);
    // W96-T1: Completion state — set when success+riskLevel; suppresses 300ms path
    const [completion, setCompletion] = useState<{
        attempt: Attempt;
        output: string;
        receipt?: GovernanceEvidenceReceipt;
    } | null>(null);
    const { executionProvider, selectedModel } = selectExecutionProviderModel(settings);

    // Callbacks and presentation are read at use time so their identity never restarts a task.
    const currentView = {
        onComplete,
        onCancel,
        isVi,
        request: {
            templateId,
            templateName,
            inputs,
            intent,
            executionOverrides,
            mode: settings.preferences.defaultExportMode || 'governance',
            executionProvider,
            selectedModel,
            htmlPilotIntent,
        },
        settings,
    };
    const latest = useRef(currentView);
    useEffect(() => {
        latest.current = currentView;
    });
    const attemptRef = useRef<Attempt | null>(null);
    const taskKey = stableKey(currentView.request);

    // Real API execution for one attempt; nothing from an abandoned attempt reaches the UI.
    const executeReal = useCallback(async (attempt: Attempt) => {
        const { request, isVi } = latest.current;
        const { templateId, templateName, inputs, intent, executionOverrides, mode, executionProvider, selectedModel, htmlPilotIntent } = request;
        if (!inputs || !intent) return false;
        const requireSignIn = () => {
            setPhase('failed');
            setSignInRequired(true);
            setError(isVi ? 'Phiên đăng nhập đã hết hạn hoặc chưa đăng nhập. Vui lòng đăng nhập để tiếp tục.' : 'Your session has expired or you are not signed in. Please sign in to continue.');
        };

        try {
            setStatus(isVi ? 'Đang chuẩn bị yêu cầu...' : 'Preparing request...');
            setProgress(10);
            const aiCommit = executionOverrides?.aiCommit || {
                commitId: `web-ui-${templateId || templateName}-${Date.now()}`,
                agentId: 'cvf-web-ui',
                timestamp: Date.now(),
                description: `UI execution for ${templateName}`,
            };
            const action = resolveTemplateGuardAction(executionOverrides);

            let executionModel = selectedModel;
            // A key saved in this browser is not attached when the server's Claude lane is the native subscription (the server ignores it).
            let attachBrowserKey = true;
            if (executionProvider === 'claude') {
                const statusResponse = await fetch('/api/providers', { cache: 'no-store', signal: attempt.controller.signal });
                if (!attempt.active) return false;
                if (statusResponse.status === 401) {
                    requireSignIn();
                    return true;
                }
                if (!statusResponse.ok) throw new Error('Claude readiness is unavailable. Inspect native sign-in before another run.');
                const status = await statusResponse.json();
                executionModel = resolveClaudeReadinessModel(status, selectedModel);
                attachBrowserKey = (status.providers as Array<{ provider?: string; executionSurface?: string }>).find(p => p.provider === 'claude')?.executionSurface !== 'claude_cli_subscription';
                if (!attempt.active) return false;
            }
            // Name the provider and model that are actually sent (the same conditions as the request body); fall back to the plain text when neither is known.
            const sentProvider = !htmlPilotIntent && executionProvider ? executionProvider : '';
            const sentModel = !htmlPilotIntent && executionModel ? executionModel : '';
            const sentTarget = [sentProvider, sentModel].filter(Boolean).join(' / ');
            setStatus(isVi ? `Đã gửi yêu cầu${sentTarget ? ` (${sentTarget})` : ''}, đang chờ phản hồi...` : `Request sent${sentTarget ? ` (${sentTarget})` : ''}, waiting for a response...`);
            const response = await fetch('/api/execute', {
                method: 'POST',
                // A Claude, OpenAI or Gemini key saved in this browser goes in a header only (never the body), for that provider's run.
                headers: { 'Content-Type': 'application/json', ...(attachBrowserKey ? userProviderKeyHeaders(latest.current.settings, !htmlPilotIntent ? executionProvider : undefined) : {}) },
                signal: attempt.controller.signal,
                body: JSON.stringify({
                    templateId: templateId || templateName,
                    templateName,
                    inputs,
                    intent,
                    mode,
                    action,
                    ...(!htmlPilotIntent && executionProvider ? { provider: executionProvider } : {}),
                    ...(!htmlPilotIntent && executionModel ? { model: executionModel } : {}),
                    ...(htmlPilotIntent ? { htmlPilotIntent } : {}),
                    ...executionOverrides,
                    aiCommit,
                }),
            });

            if (!attempt.active) return false;
            if (response.status === 401) {
                requireSignIn();
                return true;
            }
            setProgress(50);
            setStatus(isVi ? 'Đang xử lý phản hồi...' : 'Processing response...');

            const data = await response.json();
            if (!attempt.active) return false;
            const enforcement = data.enforcement;
            const rolePlan = summarizeRolePlan(data.maoRolePlan);
            const baseReceipt = data.governanceEvidenceReceipt as GovernanceEvidenceReceipt | undefined;
            const receipt = baseReceipt && rolePlan ? { ...baseReceipt, rolePlan } : baseReceipt;
            setPartialOutput(data.success ? null : readPartialOutput(data.partialOutput));
            setPartialRolePlan(data.success ? null : rolePlan ?? null);
            const diagnostic = data.diagnostic as ExecutionDiagnostic | undefined;
            setExecutionDiagnostic(diagnostic ?? null);
            setFalsePositiveReportState('idle');
            const evidence: GovernanceEvidenceState = {
                provider: receipt?.provider || data.provider,
                executionSurface: data.canonicalGateway?.executionSurface,
                observedModelId: data.canonicalGateway?.observedModelId,
                model: receipt?.model || data.model,
                decision: receipt?.decision || enforcement?.status,
                riskLevel: receipt?.riskLevel || enforcement?.riskGate?.riskLevel,
                providerDecision: receipt?.routingDecision || data.providerRouting?.decision,
                policySnapshotId: receipt?.policySnapshotId || data.policySnapshotId || data.governanceEnvelope?.policySnapshotId,
                envelopeId: receipt?.envelopeId || data.governanceEnvelope?.envelopeId,
                receiptId: receipt?.receiptId,
                evidenceMode: receipt?.evidenceMode,
                knowledgeSource: receipt?.knowledgeSource || data.knowledgeInjection?.source,
                knowledgeInjected: receipt?.knowledgeInjected ?? data.knowledgeInjection?.injected,
                knowledgeCollectionId: receipt?.knowledgeCollectionId ?? data.knowledgeInjection?.collectionId,
                knowledgeChunkCount: receipt?.knowledgeChunkCount ?? data.knowledgeInjection?.chunkCount,
                validationHint: receipt?.validationHint || data.outputValidation?.qualityHint,
                approvalId: receipt?.approvalId || data.approvalId,
            };
            setGovernanceEvidence(evidence.decision || evidence.receiptId || evidence.policySnapshotId || evidence.envelopeId || evidence.approvalId ? evidence : null);
            // W94-T1: Extract risk level for badge (R4 → R3 cap for safety-status.ts compat)
            const rawRisk = enforcement?.riskGate?.riskLevel as string | undefined;
            const badgeLevel: SafetyRiskLevel | null =
                rawRisk === 'R0' || rawRisk === 'R1' || rawRisk === 'R2' ? rawRisk :
                rawRisk === 'R3' || rawRisk === 'R4' ? 'R3' : null;
            if (badgeLevel) setExecutionRiskLevel(badgeLevel);
            if (enforcement) {
                logEnforcementDecision({
                    source: 'api_execute',
                    mode,
                    enforcement,
                    context: {
                        templateId: templateId || templateName,
                        templateName,
                        provider: data.provider,
                        model: data.model,
                    },
                });
            }

            if (data.success && data.output) {
                setPhase('complete');
                setProgress(100);
                if (badgeLevel) {
                    // W96-T1: persist badge — completion-banner + useEffect auto-advance
                    setCompletion({ attempt, output: data.output, receipt });
                } else {
                    scheduleInAttempt(attempt, () => deliverOnce(attempt, latest.current.onComplete, [data.output, receipt]), 300);
                }
                return true;
            }

            setPhase(enforcement?.status === 'NEEDS_APPROVAL' ? 'approval' : 'failed');
            if (enforcement?.status === 'CLARIFY') {
                const missing = enforcement.specGate?.missing
                    ?.map((field: { label?: string }) => field.label || 'field')
                    .join(', ');
                setError(missing
                    ? (isVi ? `Thiếu thông tin bắt buộc: ${missing}` : `Missing required input: ${missing}`)
                    : (isVi ? 'Hãy bổ sung thông tin trước khi chạy yêu cầu.' : 'Spec needs additional info before execution.'));
                return true;
            }

            if (enforcement?.status === 'BLOCK') {
                setError(data.error || (isVi ? 'CVF đã chặn yêu cầu này.' : 'Blocked by CVF enforcement.'));
                if (data.guidedResponse) setGuidedResponse(data.guidedResponse);
                return true;
            }

            if (enforcement?.status === 'NEEDS_APPROVAL') {
                setError(data.error || (isVi ? 'Yêu cầu cần được phê duyệt trước khi chạy.' : 'Approval required before execution.'));
                if (data.guidedResponse) setGuidedResponse(data.guidedResponse);
                setEnforcementStatus('NEEDS_APPROVAL');
                setApprovalSafeHint(resolveApprovalSafeHint(enforcement.reasons, isVi));
                if (data.approvalId) setApprovalRequestId(data.approvalId);
                return true;
            }

            // CP3: guard BLOCK must not trigger mock fallback — guard decision is a classified non-counted outcome
            if (data.guardResult?.finalDecision === 'BLOCK') {
                setError(data.error || (isVi ? 'Bị chặn bởi hệ thống bảo vệ.' : 'Blocked by guard pipeline.'));
                return true;
            }

            // If real execution fails, render the classified failure truthfully.
            if (diagnostic) {
                const nextAction = diagnostic.userAction === 'do_not_retry_without_new_evidence'
                    ? (isVi ? 'Kiểm tra lần chạy đã ghi và bằng chứng mới trước khi chạy lại' : 'Inspect the recorded attempt and new evidence before another run')
                    : diagnostic.userAction.replaceAll('_', ' ');
                // A word-limit refusal states the server-measured count and limit instead of the generic validation text.
                const wordLimitRefusal = readWordLimitRefusal(data.outputValidation);
                // A rate-limit refusal states, in the user's language, that the call was not sent and how long the server asks to wait.
                const retryAfter = readRetryAfterSeconds(response.headers?.get?.('Retry-After'), data.retryAfterSeconds);
                setError(wordLimitRefusal ? wordLimitRefusalMessage(wordLimitRefusal, isVi) : diagnostic.class === 'rate_limited' ? rateLimitRefusalMessage(retryAfter, isVi) : isVi
                    ? `${diagnostic.safeMessage} Bước tiếp theo: ${nextAction}.`
                    : `${diagnostic.safeMessage} Next action: ${nextAction}.`);
                trackEvent('task_recovery_prompted', {
                    method: 'execution_diagnostic',
                    class: diagnostic.class,
                    userAction: diagnostic.userAction,
                    receiptId: diagnostic.receiptId ?? receipt?.receiptId,
                    templateId,
                });
                return true;
            }

            if (response.status === 400 && data.code === 'USER_PROVIDER_KEY_INVALID') {
                setError(isVi
                    ? 'Khóa API đã lưu trong trình duyệt này không dùng được. Hãy kiểm tra khóa trong Cài đặt (20-512 ký tự hiển thị được, không có khoảng trắng) rồi thử lại.'
                    : 'The API key saved in this browser is not usable. Check the key in Settings (20-512 visible characters, no spaces) and try again.');
                return true;
            }
            if (response.status === 400 && data.model === 'not configured' && typeof data.provider === 'string') {
                setError(serverProviderKeyHelp(data.provider, isVi ? 'vi' : 'en'));
                return true;
            }
            setError(data.error || (isVi
                ? 'Thực thi API thất bại. Không tạo kết quả mẫu thay thế.'
                : 'API execution failed. No mock output was generated.'));
            return true;
        } catch (err) {
            if (!attempt.active) return false;
            setExecutionDiagnostic(null);
            setPartialOutput(null);
            setPhase('failed');
            const message = err instanceof Error ? err.message : 'Network error';
            setError(isVi
                ? `${message}. Không tạo kết quả mẫu thay thế.`
                : `${message}. No mock output was generated.`);
            return true;
        }
    }, []);

    const canReportFalsePositive =
        Boolean(governanceEvidence?.receiptId) &&
        (governanceEvidence?.decision === 'BLOCK' || governanceEvidence?.decision === 'CLARIFY');

    useEffect(() => {
        const decision = governanceEvidence?.decision;
        if (!governanceEvidence?.receiptId || !decision) return;
        if (decision !== 'BLOCK' && decision !== 'CLARIFY' && decision !== 'NEEDS_APPROVAL') return;
        trackEvent('task_recovery_prompted', {
            receiptId: governanceEvidence.receiptId,
            decision,
            riskLevel: governanceEvidence.riskLevel,
            templateId,
        });
    }, [governanceEvidence?.decision, governanceEvidence?.receiptId, governanceEvidence?.riskLevel, templateId]);

    const reportFalsePositive = useCallback(async () => {
        const attempt = attemptRef.current;
        if (!attempt?.active) return;
        if (!canReportFalsePositive || !governanceEvidence?.receiptId || !governanceEvidence.decision) return;

        setFalsePositiveReportState('submitting');
        try {
            const response = await fetch('/api/governance/false-positive-report', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    receiptId: governanceEvidence.receiptId,
                    envelopeId: governanceEvidence.envelopeId,
                    decision: governanceEvidence.decision,
                    riskLevel: governanceEvidence.riskLevel,
                    reason: error ?? undefined,
                    templateId: templateId || templateName,
                    routeId: '/api/execute',
                }),
            });
            if (!attempt.active) return;
            const data = await response.json().catch(() => ({}));
            if (!attempt.active) return;
            if (!response.ok || !data.success) {
                throw new Error(typeof data.error === 'string' ? data.error : 'Unable to record report');
            }
            setFalsePositiveReportState('submitted');
            trackEvent('task_recovery_started', {
                method: 'false_positive_report',
                receiptId: governanceEvidence.receiptId,
                decision: governanceEvidence.decision,
                riskLevel: governanceEvidence.riskLevel,
                templateId,
            });
        } catch {
            if (!attempt.active) return;
            setFalsePositiveReportState('error');
        }
    }, [canReportFalsePositive, error, governanceEvidence, templateId, templateName]);

    // W92-T1: Submit approval request
    const submitApprovalRequest = useCallback(async () => {
        const attempt = attemptRef.current;
        if (!attempt?.active) return;
        if (!templateId || !intent) return;
        setApprovalSubmitting(true);
        try {
            const response = await fetch('/api/approvals', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    templateId: templateId || templateName,
                    templateName,
                    inputs,
                    intent,
                    ...(executionOverrides?.cvfPhase ? { cvfPhase: executionOverrides.cvfPhase } : {}),
                    ...(executionOverrides?.cvfRiskLevel ? { cvfRiskLevel: executionOverrides.cvfRiskLevel } : {}),
                    ...(executionProvider ? { provider: executionProvider } : {}),
                    ...(selectedModel ? { model: selectedModel } : {}),
                    reason: error || '',
                }),
            });
            if (!attempt.active) return;
            const data = await response.json();
            if (!attempt.active) return;
            if (data.success && data.id) {
                setApprovalRequestId(data.id);
                trackEvent('task_recovery_started', {
                    method: 'approval_request',
                    approvalId: data.id,
                    decision: 'NEEDS_APPROVAL',
                    templateId,
                });
            }
        } catch (err) {
            if (attempt.active) throw err;
        } finally {
            if (attempt.active) setApprovalSubmitting(false);
        }
    }, [templateId, templateName, inputs, intent, error, executionOverrides, executionProvider, selectedModel]);

    const runMockExecution = useCallback((attempt: Attempt) => {
        const { isVi, request } = latest.current;
        const statuses = isVi
            ? [
                'Đang khởi tạo...',
                'Đang phân tích ý định...',
                'Đang tạo phản hồi...',
                'Đang kiểm tra chất lượng...',
                'Đang hoàn tất...',
            ]
            : [
                'Initializing...',
                'Parsing intent...',
                'Generating response...',
                'Applying quality checks...',
                'Finalizing output...',
            ];

        // Progress is tracked locally so no side effect runs inside a state updater.
        setStatus(statuses[0]);
        let value = 0;
        const interval = setInterval(() => {
            value += Math.random() * 15;
            setProgress(Math.min(value, 100));
            setStatus(statuses[Math.min(Math.floor(value / 25), statuses.length - 1)]);

            if (value >= 100) {
                setPhase('complete');
                clearInterval(interval);
                attempt.intervals.delete(interval);
                scheduleInAttempt(attempt, () => deliverOnce(attempt, latest.current.onComplete, [generateMockOutput(request.templateName)]), 500);
            }
        }, 300);
        attempt.intervals.add(interval);
    }, []);

    // W96-T1: auto-advance after 2000ms when completion state is set
    useEffect(() => {
        if (!completion) return;
        const timer = scheduleInAttempt(completion.attempt, () => deliverOnce(completion.attempt, latest.current.onComplete, [completion.output, completion.receipt]), 2000);
        return () => clearTimeout(timer);
    }, [completion]);

    const hasHtmlPilotIntent = Boolean(htmlPilotIntent);

    // The attempt restarts only when the request content (taskKey) or settings readiness changes.
    useEffect(() => {
        if (!isLoaded) {
            return;
        }
        if (hasHtmlPilotIntent && (!pilotDisclosure || !pilotConfirmed)) return;

        const attempt = createAttempt();
        attemptRef.current = attempt;
        scheduleInAttempt(attempt, () => {
            // A replaced attempt must not leave its results visible as the current attempt's UI.
            const { request } = latest.current;
            setProgress(0);
            setPhase('active');
            setSignInRequired(false);
            setError(null);
            setGuidedResponse(null);
            setApprovalRequestId(null);
            setApprovalSubmitting(false);
            setEnforcementStatus(null);
            setApprovalSafeHint(null);
            setFalsePositiveReportState('idle');
            setExecutionRiskLevel(null);
            setGovernanceEvidence(null);
            setExecutionDiagnostic(null);
            setPartialOutput(null);
            setCompletion(null);

            // Try real execution first if we have the required data
            if (request.inputs && request.intent && Object.keys(request.inputs).length > 0) {
                void executeReal(attempt);
            } else {
                // No inputs provided, use mock
                runMockExecution(attempt);
            }
        }, 0);

        return () => {
            stopAttempt(attempt);
            if (attemptRef.current === attempt) attemptRef.current = null;
        };
    }, [taskKey, isLoaded, executeReal, runMockExecution, pilotDisclosure, pilotConfirmed, hasHtmlPilotIntent, htmlPilotIntent?.operationKey]);

    // Cancel invalidates the attempt, then forwards onCancel once per attempt.
    const handleCancel = useCallback(() => {
        const attempt = attemptRef.current;
        if (attempt) {
            if (attempt.cancelRequested) return;
            attempt.cancelRequested = true;
            stopAttempt(attempt);
        }
        latest.current.onCancel();
    }, []);

    const nativeModelLabel = nativeModelReadout(governanceEvidence, isVi);

    return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center">
            <HeldExecutionNotice active={phase === 'failed'} language={language} />
            {htmlPilotIntent && !pilotConfirmed && <div className="mx-auto mb-6 max-w-xl">
                {pilotDisclosure && <><HtmlPilotEffectDisclosure disclosure={pilotDisclosure} language={isVi ? 'vi' : 'en'} />
                    <button type="button" data-testid="html-pilot-confirm-effect" onClick={() => setPilotConfirmed(true)}
                        className="mt-3 rounded bg-blue-700 px-5 py-3 text-white">{isVi ? 'Tôi hiểu, bắt đầu một lượt có phí' : 'I understand, start one paid attempt'}</button></>}
                {pilotDisclosureError && <p role="alert">{isVi ? 'Không thể xác nhận phạm vi tác động. Chưa gửi AI.' : 'Effect scope unavailable. No AI request sent.'}</p>}
            </div>}
            <div className="text-center">
                {/* Spinning icon */}
                <div className="w-20 h-20 mx-auto mb-8 relative">
                    <div className="absolute inset-0 rounded-full border-4 border-gray-200 dark:border-gray-700" />
                    <div
                        className={`absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent ${phase === 'active' ? 'animate-spin' : ''}`}
                    />
                    <div className="absolute inset-0 flex items-center justify-center text-3xl">
                        {isRealExecution ? '🤖' : '⏳'}
                    </div>
                </div>

                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                    {phase === 'failed' ? (isVi ? 'Không thể hoàn tất' : 'Unable to complete')
                        : phase === 'approval' ? (isVi ? 'Cần phê duyệt' : 'Approval required')
                        : phase === 'complete' ? (isVi ? 'Đã hoàn tất' : 'Complete')
                        : (isVi ? 'Đang xử lý...' : 'Processing...')}
                </h2>

                <p className="text-gray-600 dark:text-gray-400 mb-2" aria-live="polite">
                    {phase === 'active' ? status : phase === 'complete' ? (isVi ? 'Đã nhận kết quả.' : 'Result received.') : phase === 'approval' ? (isVi ? 'Đang chờ phê duyệt.' : 'Awaiting approval.') : (isVi ? 'Yêu cầu chưa hoàn tất.' : 'The request did not complete.')}
                </p>

                {signInRequired && <a href="/login?from=/home" className="mb-4 inline-block text-sm text-blue-700 underline dark:text-blue-300">{isVi ? 'Đăng nhập' : 'Sign in'}</a>}

                {error && !guidedResponse && (
                    <p className="text-sm text-amber-600 dark:text-amber-400 mb-4" role="alert" aria-live="assertive">
                        ⚠️ {error}{!isRealExecution ? ` — ${isVi ? 'Đang dùng chế độ demo' : 'Using demo mode'}` : ''}
                    </p>
                )}

                {partialOutput && <PartialOutputPanel partialOutput={partialOutput} rolePlan={partialRolePlan} isVi={isVi} />}

                {guidedResponse && (
                    <div
                        className="mt-4 mb-4 mx-auto max-w-md rounded-lg border border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-950 p-4 text-left"
                        role="alert"
                        aria-live="polite"
                        data-testid="guided-response-panel"
                    >
                        <p className="text-sm font-semibold text-blue-800 dark:text-blue-200 mb-2">
                            {isVi ? '💡 Bước an toàn tiếp theo' : '💡 Safe next step'}
                        </p>
                        <p className="text-xs text-red-600 dark:text-red-400 mb-3">
                            {isVi
                                ? `⚠️ Yêu cầu này cần xem lại: ${error}`
                                : `⚠️ This request needs review: ${error}`}
                        </p>
                        <p className="text-sm text-blue-900 dark:text-blue-100 whitespace-pre-wrap">
                            {guidedResponse}
                        </p>
                    </div>
                )}

                {executionDiagnostic && (
                    <div
                        className="mt-4 mb-4 mx-auto max-w-md rounded-lg border border-amber-200 bg-amber-50 p-4 text-left dark:border-amber-700 dark:bg-amber-950/40"
                        role="alert"
                        aria-live="assertive"
                        data-testid="execution-diagnostic-panel"
                    >
                        <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                            {isVi ? 'Chẩn đoán lượt chạy' : 'Execution diagnostic'}
                        </p>
                        <p className="mt-2 text-sm text-amber-800 dark:text-amber-200">
                            {executionDiagnostic.safeMessage}
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-amber-700 dark:text-amber-300">
                            <p><span className="font-medium">Stage:</span> {executionDiagnostic.stage}</p>
                            <p><span className="font-medium">Class:</span> {executionDiagnostic.class}</p>
                            <p><span className="font-medium">{isVi ? 'Retry:' : 'Retry:'}</span> {executionDiagnostic.retryable ? (isVi ? 'có thể' : 'possible') : (isVi ? 'không nên' : 'not advised')}</p>
                            <p><span className="font-medium">{isVi ? 'Next:' : 'Next:'}</span> {executionDiagnostic.userAction === 'do_not_retry_without_new_evidence' ? (isVi ? 'Kiểm tra lần chạy và bằng chứng mới trước khi chạy lại' : 'Inspect the attempt and new evidence before another run') : executionDiagnostic.userAction}</p>
                        </div>
                        {(executionDiagnostic.receiptId || executionDiagnostic.traceId) && (
                            <div className="mt-3 space-y-1 text-[11px] text-amber-700 dark:text-amber-300">
                                {executionDiagnostic.receiptId && <p className="break-all"><span className="font-medium">Receipt:</span> {executionDiagnostic.receiptId}</p>}
                                {executionDiagnostic.traceId && <p className="break-all"><span className="font-medium">Trace:</span> {executionDiagnostic.traceId}</p>}
                            </div>
                        )}
                    </div>
                )}

                {canReportFalsePositive && (
                    <div
                        className="mt-3 mb-4 mx-auto max-w-md rounded-lg border border-rose-200 dark:border-rose-800
                            bg-rose-50 dark:bg-rose-950/40 p-4 text-left"
                        data-testid="false-positive-report-panel"
                    >
                        <p className="text-sm font-semibold text-rose-800 dark:text-rose-200 mb-1">
                            {isVi ? 'Quyết định này có vẻ chưa đúng?' : 'Does this decision look wrong?'}
                        </p>
                        <p className="text-xs text-rose-700 dark:text-rose-300 mb-3">
                            {isVi
                                ? 'Gửi báo cáo để CVF đo tỷ lệ chặn/làm rõ nhầm. Báo cáo này không tự mở khóa yêu cầu.'
                                : 'Report it so CVF can measure incorrect blocks or clarifications. This does not auto-unlock the request.'}
                        </p>
                        <button
                            type="button"
                            onClick={reportFalsePositive}
                            disabled={falsePositiveReportState === 'submitting' || falsePositiveReportState === 'submitted'}
                            data-testid="report-false-positive-btn"
                            className="w-full rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-medium
                                text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60
                                dark:border-rose-700 dark:bg-gray-950 dark:text-rose-200 dark:hover:bg-rose-900/30"
                        >
                            {falsePositiveReportState === 'submitting'
                                ? (isVi ? 'Đang gửi...' : 'Reporting...')
                                : falsePositiveReportState === 'submitted'
                                    ? (isVi ? 'Đã ghi nhận báo cáo' : 'Report recorded')
                                    : (isVi ? 'Report false positive' : 'Report false positive')}
                        </button>
                        {falsePositiveReportState === 'error' && (
                            <p className="mt-2 text-xs text-rose-700 dark:text-rose-300" role="alert">
                                {isVi ? 'Chưa ghi nhận được báo cáo. Vui lòng thử lại.' : 'The report was not recorded. Please try again.'}
                            </p>
                        )}
                    </div>
                )}

                {/* W92-T1: Approval submission flow */}
                {enforcementStatus === 'NEEDS_APPROVAL' && !approvalRequestId && (
                    <div className="mt-3 mb-4 mx-auto max-w-md">
                        <button
                            type="button"
                            onClick={submitApprovalRequest}
                            disabled={approvalSubmitting}
                            data-testid="submit-approval-btn"
                            className="w-full px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50
                                text-white text-sm font-medium rounded-lg transition-colors"
                        >
                            {approvalSubmitting
                                ? (isVi ? 'Đang gửi...' : 'Submitting...')
                                : (isVi ? '📋 Gửi yêu cầu phê duyệt' : '📋 Submit for Review')}
                        </button>
                    </div>
                )}

                {approvalRequestId && (
                    <div
                        className="mt-3 mb-4 mx-auto max-w-md rounded-lg border border-amber-200 dark:border-amber-700
                            bg-amber-50 dark:bg-amber-950 p-4 text-left"
                        data-testid="approval-status-panel"
                    >
                        <p className="text-sm font-semibold text-amber-800 dark:text-amber-200 mb-2">
                            {isVi ? '✅ Đã gửi yêu cầu phê duyệt' : '✅ Review request submitted'}
                        </p>
                        <p className="text-xs text-amber-700 dark:text-amber-300 mb-1">
                            {isVi ? 'Mã yêu cầu:' : 'Request ID:'} <span className="font-mono">{approvalRequestId}</span>
                        </p>
                        <p className="text-xs text-amber-700 dark:text-amber-300 mb-2">
                            {isVi ? 'Trạng thái:' : 'Status:'}{' '}
                            <span className="font-semibold">{isVi ? 'Đang chờ xem xét' : 'Pending review'}</span>
                        </p>
                        <p className="text-xs text-amber-600 dark:text-amber-400">
                            {isVi
                                ? 'Quản trị viên sẽ xem xét yêu cầu của bạn. Khi được phê duyệt, bạn có thể thử lại. Khi bị từ chối, bạn sẽ nhận được lý do cụ thể.'
                                : 'An admin will review your request. Once approved, you can retry your task. If rejected, you will receive a specific reason.'}
                        </p>
                        <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                            {isVi
                                ? 'Yêu cầu phê duyệt trên thiết bị này hết hạn sau 24 giờ.'
                                : 'Approval requests currently expire after 24 hours in the local workflow.'}
                        </p>
                        {approvalSafeHint && (
                            <p className="mt-2 rounded border border-amber-200 bg-white/60 p-2 text-xs text-amber-700 dark:border-amber-800 dark:bg-gray-950/40 dark:text-amber-300">
                                {approvalSafeHint}
                            </p>
                        )}
                    </div>
                )}

                {/* W96-T1: Completion banner — shown when success+riskLevel */}
                {completion && (
                    <div
                        data-testid="completion-banner"
                        className="mt-3 mb-4 mx-auto max-w-md rounded-lg border border-green-200
                            dark:border-green-700 bg-green-50 dark:bg-green-950 p-3 text-center"
                    >
                        <p className="text-sm font-semibold text-green-800 dark:text-green-200 mb-2">
                            ✅ {isVi ? 'Xử lý hoàn tất' : 'Processing complete'}
                        </p>
                        <button
                            type="button"
                            data-testid="view-results-btn"
                            onClick={() => deliverOnce(completion.attempt, latest.current.onComplete, [completion.output, completion.receipt])}
                            className="mt-1 px-4 py-1.5 bg-green-600 hover:bg-green-700 text-white
                                text-sm font-medium rounded-lg transition-colors"
                        >
                            {isVi ? 'Xem kết quả →' : 'View Results →'}
                        </button>
                    </div>
                )}

                {/* W94-T1: Risk badge */}
                {executionRiskLevel && (() => {
                    const safetyStatus = getSafetyStatus(executionRiskLevel);
                    return (
                        <div
                            data-testid="risk-badge"
                            className="mt-3 mb-4 mx-auto max-w-md rounded-lg border border-gray-200
                                dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 p-3 text-left"
                        >
                            <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                                {safetyStatus.emoji}{' '}
                                {isVi ? safetyStatus.label.vi : safetyStatus.label.en}
                                <span className="ml-2 font-mono text-gray-400">{executionRiskLevel}</span>
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                {isVi ? safetyStatus.description.vi : safetyStatus.description.en}
                            </p>
                        </div>
                    );
                })()}

                {governanceEvidence && (
                    <div
                        data-testid="governance-evidence-panel"
                        className="mt-3 mb-4 mx-auto max-w-md rounded-lg border border-emerald-200
                            dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950 p-3 text-left"
                    >
                        <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200 mb-2">
                            {isVi ? 'Thông tin kiểm soát CVF' : 'CVF governance details'}
                        </p>
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-emerald-700 dark:text-emerald-300">
                            {governanceEvidence.decision && (
                                <p><span className="font-medium">{isVi ? 'Quyết định:' : 'Decision:'}</span> {statusLabel(governanceEvidence.decision, language)}</p>
                            )}
                            {governanceEvidence.riskLevel && (
                                <p><span className="font-medium">{isVi ? 'Rủi ro:' : 'Risk:'}</span> {governanceEvidence.riskLevel}</p>
                            )}
                            {governanceEvidence.provider && (
                                <p><span className="font-medium">{isVi ? 'Provider:' : 'Provider:'}</span> {governanceEvidence.provider}</p>
                            )}
                            {governanceEvidence.model && (
                                <p><span className="font-medium">{isVi ? 'Model:' : 'Model:'}</span> {governanceEvidence.model}</p>
                            )}
                            {nativeModelLabel && <p>{nativeModelLabel}</p>}
                            {governanceEvidence.providerDecision && (
                                <p><span className="font-medium">{isVi ? 'Routing:' : 'Routing:'}</span> {statusLabel(governanceEvidence.providerDecision, language)}</p>
                            )}
                            {governanceEvidence.knowledgeSource && governanceEvidence.knowledgeSource !== 'none' && (
                                <p><span className="font-medium">{isVi ? 'Knowledge:' : 'Knowledge:'}</span> {governanceEvidence.knowledgeSource}</p>
                            )}
                            {governanceEvidence.knowledgeCollectionId && (
                                <p className="break-all"><span className="font-medium">{isVi ? 'Collection:' : 'Collection:'}</span> {governanceEvidence.knowledgeCollectionId}</p>
                            )}
                            {typeof governanceEvidence.knowledgeChunkCount === 'number' && governanceEvidence.knowledgeChunkCount > 0 && (
                                <p><span className="font-medium">{isVi ? 'Chunks:' : 'Chunks:'}</span> {governanceEvidence.knowledgeChunkCount}</p>
                            )}
                            {governanceEvidence.validationHint && (
                                <p><span className="font-medium">{isVi ? 'Output:' : 'Output:'}</span> {governanceEvidence.validationHint}</p>
                            )}
                        </div>
                        {(governanceEvidence.receiptId || governanceEvidence.policySnapshotId || governanceEvidence.envelopeId || governanceEvidence.approvalId) && (
                            <div className="mt-2 space-y-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                                {governanceEvidence.receiptId && (
                                    <p className="break-all"><span className="font-medium">Receipt:</span> {governanceEvidence.receiptId}</p>
                                )}
                                {governanceEvidence.policySnapshotId && (
                                    <p className="break-all"><span className="font-medium">Policy:</span> {governanceEvidence.policySnapshotId}</p>
                                )}
                                {governanceEvidence.envelopeId && (
                                    <p className="break-all"><span className="font-medium">Envelope:</span> {governanceEvidence.envelopeId}</p>
                                )}
                                {governanceEvidence.approvalId && (
                                    <p className="break-all"><span className="font-medium">Approval:</span> {governanceEvidence.approvalId}</p>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Progress bar */}
                {(phase === 'active' || phase === 'complete') && <div className="w-80 mx-auto">
                    <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div
                            className={`h-full rounded-full transition-all duration-300 ${isRealExecution
                                    ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
                                    : 'bg-gradient-to-r from-blue-500 to-blue-600'
                                }`}
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <p className="mt-2 text-sm text-gray-500">
                        {Math.round(progress)}%
                    </p>
                </div>}

                {!isRealExecution && phase === 'active' && (
                    <p className="mt-4 text-sm text-gray-500">
                        {isVi ? 'Ước tính:' : 'Estimated:'} {Math.max(1, Math.round((100 - progress) / 10))} {isVi ? 'giây' : 'seconds'}
                    </p>
                )}

                <button
                    type="button"
                    onClick={handleCancel}
                    className="mt-8 px-6 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white
                     border border-gray-300 dark:border-gray-600 rounded-lg
                     hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                    {isVi ? 'Hủy' : 'Cancel'}
                </button>
            </div>
        </div>
    );
}
