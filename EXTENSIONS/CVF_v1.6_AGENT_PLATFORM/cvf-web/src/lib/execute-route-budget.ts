import type { AIProvider } from '@/lib/ai/types';

const TRUSTED_NONCODER_TEMPLATE_MAX_TOKENS = 2048;
const DEEPSEEK_TRUSTED_NONCODER_TEMPLATE_MAX_TOKENS = 3072;
const EXECUTE_ROUTE_RESPONSE_BUDGET_MS = 85_000;
const VALIDATION_RETRY_PROVIDER_BUDGET_MS = 65_000;

const TRUSTED_NONCODER_TEMPLATE_IDS = new Set([
  'email_template',
  'documentation',
  'faq_outline',
  'acceptance_criteria',
  'competitor_review',
  'risk_assessment',
  'user_persona',
  'feature_prioritization',
  'pricing_strategy',
  'strategy_analysis',
  'operator_plan',
  'decision_memo',
]);

export function resolveExecutionMaxTokens(
  templateId?: string,
  provider?: AIProvider | string,
  model?: string,
): number | undefined {
  if (!templateId || !TRUSTED_NONCODER_TEMPLATE_IDS.has(templateId)) return undefined;

  const normalizedProvider = provider?.toLowerCase();
  const normalizedModel = model?.toLowerCase();
  if (normalizedProvider === 'deepseek' && normalizedModel === 'deepseek-v4-pro') {
    return DEEPSEEK_TRUSTED_NONCODER_TEMPLATE_MAX_TOKENS;
  }

  return TRUSTED_NONCODER_TEMPLATE_MAX_TOKENS;
}

export function hasValidationRetryBudget(routeStartedAtMs: number, nowMs = Date.now()): boolean {
  return nowMs - routeStartedAtMs <= EXECUTE_ROUTE_RESPONSE_BUDGET_MS - VALIDATION_RETRY_PROVIDER_BUDGET_MS;
}

/** Time kept after the provider call for validation, DLP, evidence and the response itself. */
const PROVIDER_DEADLINE_SAFETY_MARGIN_MS = 10_000;

/**
 * Deadline for one provider call so that it ends inside the route response budget. With the route start it is the budget
 * still remaining at call time minus the safety margin; without it, the fixed ceiling (the budget minus the margin).
 */
export function resolveProviderDeadlineMs(routeStartedAtMs?: number, nowMs = Date.now()): number {
  const elapsed = routeStartedAtMs === undefined ? 0 : Math.max(0, nowMs - routeStartedAtMs);
  return Math.max(1_000, EXECUTE_ROUTE_RESPONSE_BUDGET_MS - PROVIDER_DEADLINE_SAFETY_MARGIN_MS - elapsed);
}
