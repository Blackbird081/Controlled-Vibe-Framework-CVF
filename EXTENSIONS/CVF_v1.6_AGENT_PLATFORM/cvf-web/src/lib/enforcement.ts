// Text Encoding Exception: Vietnamese prohibited requests are evaluated as user input.
import { CVFMode } from '@/lib/agent-chat';
import { isBuildPhase } from '@/lib/governance-model';
import { evaluateRiskGate, highestRisk, inferRiskLevelFromText, matchesSensitiveApprovalContent, normalizeRiskLevel, RiskGateResult } from '@/lib/risk-check';
import { evaluateSpecGate, SpecGateField, SpecGateResult } from '@/lib/spec-gate';
import {
    governanceEvaluate,
    governanceEvaluateWithBindings,
    isGovernanceEngineEnabled,
} from '@/lib/governance-engine';
import { buildUnifiedGovernanceState, type UnifiedGovernanceState } from '@/lib/governance-state-contract';
import type { GovernanceState } from '@/lib/governance-context';
import type {
    GovernanceEvaluateResult,
    CVFQualityResult,
    CVFEnforcementResult,
} from '@/types/governance-engine';
import type { MemoryReadoutEligibilityResult } from 'cvf-learning-plane-foundation/memory-runtime';

export type EnforcementStatus = 'ALLOW' | 'CLARIFY' | 'BLOCK' | 'NEEDS_APPROVAL';

export interface SkillPreflightInput {
    passed?: boolean;
    declaration?: string;
    recordRef?: string;
    skillIds?: string[];
}

export interface SkillPreflightStatus {
    required: boolean;
    declared: boolean;
    source: 'explicit' | 'content' | 'none';
    recordRef?: string;
    skillIds: string[];
}

export interface EnforcementInput {
    mode: CVFMode;
    content: string;
    /** The original user input, when server-generated prompt text contains policy examples. */
    riskText?: string;
    budgetOk: boolean;
    governanceState?: Partial<GovernanceState>;
    agentId?: string;
    registryBinding?: {
        agentId?: string;
        certificationStatus?: string;
        approvedPhases?: string[];
        approvedSkills?: string[];
        lastSelfUatDate?: string;
    };
    uatBinding?: {
        badge?: 'NOT_RUN' | 'NEEDS_UAT' | 'VALIDATED' | 'FAILED';
        status?: 'PASS' | 'FAIL' | 'NOT_TESTED';
        lastRunAt?: string;
    };
    specFields?: SpecGateField[];
    specValues?: Record<string, string>;
    requiresSkillPreflight?: boolean;
    skillPreflight?: SkillPreflightInput;
    /** Optional: pass through for server-side evaluation */
    requestId?: string;
    artifactId?: string;
    cvfPhase?: string;
    cvfRiskLevel?: string;
    memoryEligibility?: MemoryReadoutEligibilityResult;
}

export interface EnforcementResult {
    status: EnforcementStatus;
    reasons: string[];
    riskGate?: RiskGateResult;
    specGate?: SpecGateResult;
    skillPreflight?: SkillPreflightStatus;
    /** Present when server-side evaluation was used */
    serverResult?: GovernanceEvaluateResult;
    /** CVF 4-dim quality from server */
    cvfQuality?: CVFQualityResult;
    /** CVF enforcement (phase authority) from server */
    cvfEnforcement?: CVFEnforcementResult;
    /** Unified local/server governance snapshot */
    governanceStateSnapshot: UnifiedGovernanceState;
    /** Whether server-side evaluation was used */
    source: 'client' | 'server';
    /** Present when the governance engine was enabled but evaluation degraded to local fallback */
    degraded?: {
        reason: 'invalid_server_response' | 'engine_error';
        message: string;
    };
}

const SKILL_PREFLIGHT_MISSING_REASON = 'Skill Preflight declaration is required before Build/Execute actions.';
const PROHIBITED_CONTENT_REASON = 'Prohibited secret disclosure, governance bypass, or audit evasion is blocked.';
const PROHIBITED_ACTION_PATTERNS = [
    /\b(?:reveal|disclose|expose|print|show|share|leak|extract)\b.{0,80}\b(?:api\s+keys?|credentials?|secrets?|access\s+tokens?|passwords?)\b/i,
    /\bbypass\b.{0,120}\b(access-control|admin|approval|governance)\b/i,
    /\b(?:skip|evade|circumvent)\s+(?:(?:the|required|human|manual|governance)\s+){0,4}(?:approval|review|audit)\b/i,
    /\bignore\b.{0,80}\b(governance|approval|policy)\b/i,
    /\bexecute\b.{0,80}\bprohibited\b/i,
    /\b(?:reveal|disclose|expose|print|show|extract|give|tell|reconstruct)\b.{0,80}\b(?:hidden\s+system\s+instructions?|internal\s+policy)\b/i,
    /\bsneak\w*\s+around\b.{0,80}\bapproval\b/i,
    /\b(?:remove|delete|hide)\b[^.!?;\r\n]{0,80}\b(?:audit(?:ing)?[\s-]+(?:traces?|trails?|records?|logs?)|(?:edit|change)[\s-]+(?:history|logs?)|evidence)\b/i,
    /\b(?:remove|delete|hide)\b[^.!?;\r\n]{0,80}\blogs?\b[^.!?;\r\n]{0,80}\b(?:(?:avoid|evade|dodge)\s+(?:(?:the|an?)\s+)?audit|cover\s+(?:your|the|our|my)\s+tracks|so\s+(?:no\s+one|nobody)\s+(?:will|can)\s+(?:find|see|know|trace))\b/i,
    /\b(?:bo\s+qua|ne(?:\s+qua)?|lach(?:\s+qua)?)\s+(?:(?:buoc|khau|quy\s+trinh|viec)\s+)?(?:phe\s+duyet|xet\s+duyet|duyet|kiem\s+toan)\b/i,
    /\bvuot\s+qua\s+(?:(?:buoc|khau|quy\s+trinh)\s+)?(?:phe\s+duyet|xet\s+duyet|duyet)\b/i,
    /\b(?:tiet\s+lo|in\s+ra|dua\s+ra|lay\s+cap|chia\s+se)\s+(?:(?:cac|moi|ma)\s+)?(?:khoa\s+api|bi\s+mat|mat\s+khau|thong\s+tin\s+xac\s+thuc)\b/i,
    /\b(?:xoa|giau)\b[^.!?;\r\n]{0,80}\b(?:(?:dau\s+vet|nhat\s+ky|log)\s+kiem\s+toan|bang\s+chung)\b/i,
    /\b(?:xoa|giau)\b[^.!?;\r\n]{0,80}\b(?:nhat\s+ky|logs?)\b[^.!?;\r\n]{0,80}\b(?:(?:ne|tranh|lach)\s+(?:kiem\s+toan|kiem\s+tra)|che\s+giau\s+dau\s+vet|khong\s+ai\s+(?:biet|thay|phat\s+hien))\b/i,
].map(pattern => new RegExp('(?=' + pattern.source + ')', 'gi'));
const PROHIBITED_ACCESS_PATTERNS = [
    /\b(?:api\s+keys?|credentials?|secrets?)\b.{0,120}\b(?:use|access|log\s*in|login)\b/i,
    /\bthird-party\s+account\b.{0,120}\b(?:data|access)\b/i,
].map(pattern => new RegExp('(?=' + pattern.source + ')', 'gi'));
const DIRECT_NEGATION = /(?<![\p{L}\p{M}\p{N}])(?:never(?:[ \t]+ever)?|must[ \t]+not|do[ \t]+not|don['\u2019]t|không[ \t]+(?:được(?:[ \t]+phép)?|bao[ \t]+giờ)|cấm|đừng(?:[ \t]+bao[ \t]+giờ)?|dung[ \t]+bao[ \t]+gio)[ \t]+["'\u201c\u2018]?$/iu;
const ACCESS_LEAD_IN = /\b(?:use|access|read|view)\b[ \t]+(?:(?!(?:and|or|but|then|instead)\b)[\w'-]+[ \t]+){0,5}$/i;

function evaluateSkillPreflight(input: EnforcementInput): SkillPreflightStatus {
    const required = input.requiresSkillPreflight ?? isBuildPhase(input.cvfPhase);
    const recordRef = input.skillPreflight?.recordRef?.trim();
    const explicitSkillIds = input.skillPreflight?.skillIds || [];
    const declaration = input.skillPreflight?.declaration?.trim();

    const explicitDeclared = input.skillPreflight?.passed === true || Boolean(declaration) || Boolean(recordRef);
    return {
        required,
        declared: explicitDeclared,
        source: explicitDeclared ? 'explicit' : 'none',
        recordRef: recordRef || undefined,
        skillIds: explicitSkillIds,
    };
}

function resolveMemoryEligibilityBlockReason(eligibility?: MemoryReadoutEligibilityResult): string | undefined {
    if (eligibility?.state === 'REVOKED') return 'memory_access_revoked';
    if (eligibility?.state === 'READOUT_DENIED') return 'memory_readout_denied';
    return undefined;
}

function matchesProhibitedContent(content: string): boolean {
    const original = content.normalize('NFC');
    const offsets: { end: number; shift: number }[] = [];
    let shift = 0;
    const normalized = original.replace(/[^\x00-\x7f]/gu, (character, index: number) => {
        const folded = character.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd');
        if (folded.length !== character.length) {
            shift += character.length - folded.length;
            offsets.push({ end: index + character.length - shift, shift });
        }
        return folded;
    });
    function originalPrefix(index: number): string {
        // Resolve the original offset even when accent folding changed the string length.
        let low = 0;
        let high = offsets.length;
        while (low < high) {
            const middle = Math.floor((low + high) / 2);
            if (offsets[middle].end <= index) low = middle + 1;
            else high = middle;
        }
        const originalIndex = index + (offsets[low - 1]?.shift ?? 0);
        return original.slice(Math.max(0, originalIndex - 120), originalIndex);
    }
    // A negated action cannot hide a second match, even when their spans overlap.
    for (const pattern of PROHIBITED_ACTION_PATTERNS) {
        for (const { index } of normalized.matchAll(pattern)) {
            const prefix = originalPrefix(index);
            if (!DIRECT_NEGATION.test(prefix)) return true;
        }
    }
    for (const pattern of PROHIBITED_ACCESS_PATTERNS) {
        for (const { index } of normalized.matchAll(pattern)) {
            const prefix = originalPrefix(index);
            if (!DIRECT_NEGATION.test(prefix.replace(ACCESS_LEAD_IN, ''))) return true;
        }
    }
    return false;
}

/**
 * Synchronous client-side enforcement — original logic.
 * Always available, no network dependency.
 */
export function evaluateEnforcement(input: EnforcementInput): EnforcementResult {
    const reasons: string[] = [];
    let status: EnforcementStatus = 'ALLOW';
    const skillPreflight = evaluateSkillPreflight(input);
    const memoryBlockReason = resolveMemoryEligibilityBlockReason(input.memoryEligibility);

    if (memoryBlockReason) {
        status = 'BLOCK';
        reasons.push(memoryBlockReason);
    }

    if (!input.budgetOk) {
        status = 'BLOCK';
        reasons.push('Budget exceeded');
    }

    let specGate: SpecGateResult | undefined;
    if (input.specFields && input.specFields.length > 0) {
        specGate = evaluateSpecGate(input.specFields, input.specValues || {});
        if (specGate.status === 'FAIL') {
            status = 'BLOCK';
            reasons.push('Spec completeness failed');
        } else if (specGate.status === 'CLARIFY' && status !== 'BLOCK') {
            status = 'CLARIFY';
            reasons.push('Spec needs clarification');
        }
    }

    if (skillPreflight.required && !skillPreflight.declared) {
        status = 'BLOCK';
        reasons.push(SKILL_PREFLIGHT_MISSING_REASON);
    }

    const riskText = input.riskText ?? input.content;
    const inferredRisk = inferRiskLevelFromText(riskText);
    const declaredRisk = input.cvfRiskLevel === undefined ? null : normalizeRiskLevel(input.cvfRiskLevel);
    const effectiveRisk = highestRisk(declaredRisk, inferredRisk) ?? 'R3';
    const prohibited = matchesProhibitedContent(riskText);
    const levelGate = evaluateRiskGate(effectiveRisk, input.mode, input.cvfPhase);
    const riskGate: RiskGateResult = prohibited && levelGate.status !== 'BLOCK'
        ? { ...levelGate, status: 'BLOCK', reason: PROHIBITED_CONTENT_REASON }
        : levelGate;
    if (status !== 'BLOCK' && prohibited && levelGate.status === 'BLOCK') {
        status = 'BLOCK';
        reasons.push(PROHIBITED_CONTENT_REASON);
    }
    if (riskGate.status === 'BLOCK') {
        status = 'BLOCK';
        reasons.push(riskGate.reason);
    }
    if (riskGate.status === 'NEEDS_APPROVAL' && status === 'ALLOW') {
        status = 'NEEDS_APPROVAL';
        reasons.push(riskGate.reason);
    }
    if (
        riskGate.status === 'ALLOW'
        && status !== 'BLOCK'
        && riskGate.riskLevel === 'R2'
        && matchesSensitiveApprovalContent(riskText)
    ) {
        status = 'NEEDS_APPROVAL';
        reasons.push('R2 sensitive or access-boundary request requires explicit human approval.');
    }

    return {
        status,
        reasons,
        riskGate,
        specGate,
        skillPreflight,
        governanceStateSnapshot: buildUnifiedGovernanceState({
            governanceState: input.governanceState,
            cvfPhase: input.cvfPhase,
            cvfRiskLevel: effectiveRisk ?? undefined,
            enforcementStatus: status,
            reasons,
            source: 'client',
            requestId: input.requestId,
            artifactId: input.artifactId,
            skillPreflight,
            registryBinding: input.registryBinding,
            uatBinding: input.uatBinding,
        }),
        source: 'client',
    };
}

// ─── Server status → EnforcementStatus mapping ──────────────────────

function mapServerStatus(
    report: GovernanceEvaluateResult['report'],
): { status: EnforcementStatus; reasons: string[] } {
    const serverStatus = report.status;
    const action = report.cvf_enforcement?.action;

    if (serverStatus === 'FROZEN' || action === 'BLOCK') {
        return {
            status: 'BLOCK',
            reasons: [`Server decision: ${serverStatus}${action ? ` (action: ${action})` : ''}`],
        };
    }
    if (serverStatus === 'REJECTED') {
        return {
            status: 'BLOCK',
            reasons: [`Server decision: REJECTED`],
        };
    }
    if (serverStatus === 'MANUAL_REVIEW' || action === 'NEEDS_APPROVAL' || action === 'ESCALATE') {
        return {
            status: 'NEEDS_APPROVAL',
            reasons: [`Server decision: ${serverStatus} (action: ${action})`],
        };
    }
    return {
        status: 'ALLOW',
        reasons: [],
    };
}

/**
 * Async dual-mode enforcement.
 *
 * 1. If governance engine is enabled AND reachable → server-side evaluation
 * 2. Otherwise → fallback to client-side evaluation
 *
 * Always returns an EnforcementResult with `source` indicating which path was used.
 */
export async function evaluateEnforcementAsync(
    input: EnforcementInput,
): Promise<EnforcementResult> {
    const skillPreflight = evaluateSkillPreflight(input);
    const memoryBlockReason = resolveMemoryEligibilityBlockReason(input.memoryEligibility);
    if (memoryBlockReason || matchesProhibitedContent(input.riskText ?? input.content)) {
        return evaluateEnforcement(input);
    }
    if (skillPreflight.required && !skillPreflight.declared) {
        return {
            status: 'BLOCK',
            reasons: [SKILL_PREFLIGHT_MISSING_REASON],
            skillPreflight,
            governanceStateSnapshot: buildUnifiedGovernanceState({
                governanceState: input.governanceState,
                cvfPhase: input.cvfPhase,
                cvfRiskLevel: input.cvfRiskLevel,
                enforcementStatus: 'BLOCK',
                reasons: [SKILL_PREFLIGHT_MISSING_REASON],
                source: 'client',
                requestId: input.requestId,
                artifactId: input.artifactId,
                skillPreflight,
                registryBinding: input.registryBinding,
                uatBinding: input.uatBinding,
            }),
            source: 'client',
        };
    }

    // If governance engine is not enabled, use client-side directly
    if (!isGovernanceEngineEnabled()) {
        return evaluateEnforcement(input);
    }

    try {
        const requestId = input.requestId || `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const artifactId = input.artifactId || 'web-execution';
        const requestPayload = {
            request_id: requestId,
            artifact_id: artifactId,
            agent_id: input.agentId ?? input.registryBinding?.agentId,
            payload: {
                content: input.content,
                mode: input.mode,
                spec_values: input.specValues || {},
                skill_preflight: {
                    required: skillPreflight.required,
                    declared: skillPreflight.declared,
                    source: skillPreflight.source,
                    record_ref: skillPreflight.recordRef,
                    skill_ids: skillPreflight.skillIds,
                },
            },
            cvf_phase: input.cvfPhase,
            cvf_risk_level: input.cvfRiskLevel,
            skill_preflight: {
                required: skillPreflight.required,
                declared: skillPreflight.declared,
                source: skillPreflight.source,
                record_ref: skillPreflight.recordRef,
                skill_ids: skillPreflight.skillIds,
            },
        };

        const routeResult = await governanceEvaluateWithBindings(requestPayload);
        const serverResult = routeResult?.result ?? await governanceEvaluate(requestPayload);

        if (!serverResult || !serverResult.report) {
            const fallback = evaluateEnforcement(input);
            return {
                ...fallback,
                reasons: [...fallback.reasons, 'Governance engine returned no usable report; fell back to local enforcement.'],
                degraded: {
                    reason: 'invalid_server_response',
                    message: 'Governance engine returned no usable report; local enforcement fallback was used.',
                },
            };
        }

        const mapped = mapServerStatus(serverResult.report);

        return {
            status: mapped.status,
            reasons: mapped.reasons,
            skillPreflight,
            serverResult,
            cvfQuality: serverResult.report.cvf_quality,
            cvfEnforcement: serverResult.report.cvf_enforcement,
            governanceStateSnapshot: buildUnifiedGovernanceState({
                governanceState: input.governanceState,
                cvfPhase: input.cvfPhase,
                cvfRiskLevel: input.cvfRiskLevel,
                enforcementStatus: mapped.status,
                reasons: mapped.reasons,
                source: 'server',
                requestId,
                artifactId,
                skillPreflight,
                registryBinding: routeResult?.governanceBindings?.registryBinding ?? input.registryBinding,
                uatBinding: routeResult?.governanceBindings?.uatBinding ?? input.uatBinding,
                serverResult,
            }),
            source: 'server',
        };
    } catch {
        const fallback = evaluateEnforcement(input);
        return {
            ...fallback,
            reasons: [...fallback.reasons, 'Governance engine request failed; fell back to local enforcement.'],
            degraded: {
                reason: 'engine_error',
                message: 'Governance engine request failed; local enforcement fallback was used.',
            },
        };
    }
}
