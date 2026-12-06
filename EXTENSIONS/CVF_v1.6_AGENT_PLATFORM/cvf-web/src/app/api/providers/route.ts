import { verifySessionCookie } from '@/lib/middleware-auth';
import { isClaudeSubscriptionMode, claudeSubscriptionReadiness } from '@/lib/server/claude-cli-profile';
import { NextRequest, NextResponse } from 'next/server';
import { AIProvider, DEFAULT_MODELS, ProviderStatus } from '@/lib/ai';
import { isAlibabaApiKeyConfigured, resolveAlibabaApiKeySourceName } from '@/lib/alibaba-env';
import { isDeepSeekApiKeyConfigured, resolveDeepSeekApiKeySourceName } from '@/lib/deepseek-env';
import { isOpenAIApiKeyConfigured, resolveOpenAIApiKeySourceName } from '@/lib/openai-env';
import { isAnthropicApiKeyConfigured, resolveAnthropicApiKeySourceName } from '@/lib/anthropic-env';
import { isGeminiApiKeyConfigured, resolveGeminiApiKeySourceName } from '@/lib/gemini-env';
import type { LaneStatus } from '@/lib/provider-lane-status';

/** Canary certification status per provider — updated by evaluate_cvf_provider_lane_certification.py */
const KNOWN_LANE_STATUS: Partial<Record<AIProvider, LaneStatus>> = {
    alibaba: 'EXPERIMENTAL', // current target qwen-flash; fresh live proof pending, historical receipt does not transfer
    deepseek: 'CERTIFIED',   // 3 consecutive PASS 6/6 - 2026-04-21
    openai: 'EXPERIMENTAL',  // historical 3 consecutive PASS 6/6 - 2026-05-09, gpt-4o-mini; current promotion held under R65 Option B
    claude: 'EXPERIMENTAL',  // API-key lane: one Gateway adapter live check; governed-route live proof and canary certification pending
    gemini: 'EXPERIMENTAL',  // API-key lane: offline-tested only; no live proof yet
};

function laneStatusFor(provider: AIProvider, configured: boolean): LaneStatus {
    if (!configured) return 'UNCONFIGURED';
    return KNOWN_LANE_STATUS[provider] ?? 'EXPERIMENTAL';
}

function providerStatus(input: {
    provider: AIProvider;
    configured: boolean;
    model: string;
    keySourceName?: string | null;
}): ProviderStatus {
    return {
        provider: input.provider,
        configured: input.configured,
        model: input.model,
        laneStatus: laneStatusFor(input.provider, input.configured),
        keySourceName: input.configured ? input.keySourceName ?? input.provider.toUpperCase() + '_API_KEY' : null,
        readiness: input.configured ? 'live_task_ready' : 'not_configured',
    };
}

export async function GET(request: NextRequest) {
    const native = isClaudeSubscriptionMode();
    if (native && (!request || !await verifySessionCookie(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    const nativeStatus = native ? await claudeSubscriptionReadiness(request?.signal) : null;
    const openaiConfigured = isOpenAIApiKeyConfigured();
    const alibabaConfigured = isAlibabaApiKeyConfigured();
    const deepseekConfigured = isDeepSeekApiKeyConfigured();

    const providers: ProviderStatus[] = [
        providerStatus({
            provider: 'openai',
            configured: openaiConfigured,
            model: DEFAULT_MODELS.openai,
            keySourceName: resolveOpenAIApiKeySourceName(),
        }),
        providerStatus({
            provider: 'claude',
            configured: isAnthropicApiKeyConfigured(),
            model: DEFAULT_MODELS.claude,
            keySourceName: resolveAnthropicApiKeySourceName() ?? 'ANTHROPIC_API_KEY',
        }),
        providerStatus({
            provider: 'gemini',
            configured: isGeminiApiKeyConfigured(),
            model: DEFAULT_MODELS.gemini,
            keySourceName: resolveGeminiApiKeySourceName() ?? 'GOOGLE_AI_API_KEY',
        }),
        providerStatus({
            provider: 'alibaba',
            configured: alibabaConfigured,
            model: DEFAULT_MODELS.alibaba,
            keySourceName: resolveAlibabaApiKeySourceName(),
        }),
        providerStatus({
            provider: 'openrouter',
            configured: !!process.env.OPENROUTER_API_KEY,
            model: DEFAULT_MODELS.openrouter,
            keySourceName: 'OPENROUTER_API_KEY',
        }),
        providerStatus({
            provider: 'deepseek',
            configured: deepseekConfigured,
            model: DEFAULT_MODELS.deepseek,
            keySourceName: resolveDeepSeekApiKeySourceName(),
        }),
    ];

    if (nativeStatus) {
        const index = providers.findIndex(p => p.provider === 'claude');
        const ready = nativeStatus.state === 'available';
        providers[index] = { provider: 'claude', configured: ready, model: 'sonnet', modelKind: 'alias', laneStatus: ready ? 'EXPERIMENTAL' : 'UNCONFIGURED',
            keySourceName: null, readiness: ready ? 'live_task_ready' : nativeStatus.state === 'unavailable' ? 'unavailable' : 'unknown', nativeAuthState: nativeStatus.state,
            checkedAt: nativeStatus.checkedAt, executionSurface: 'claude_cli_subscription' };
    }
    const defaultProvider = (process.env.DEFAULT_AI_PROVIDER as AIProvider) || 'openai';
    const anyConfigured = providers.some(p => p.configured);

    return NextResponse.json({
        providers,
        defaultProvider,
        anyConfigured,
        message: anyConfigured
            ? 'At least one provider is configured'
            : 'No providers configured. Please set API keys in .env.local',
    }, { headers: { 'Cache-Control': 'no-store' } });
}
