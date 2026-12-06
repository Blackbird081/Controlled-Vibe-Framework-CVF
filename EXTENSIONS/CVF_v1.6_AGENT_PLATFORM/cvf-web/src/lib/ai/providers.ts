import { AIConfig, ExecutionResponse, AIProvider, DEFAULT_MODELS, CVF_SYSTEM_PROMPT } from './types';
import { assertAlibabaFreeQuotaUse, resolveAlibabaDashScopeEndpoint } from 'cvf-model-gateway';
import { resolveAlibabaRuntimeEnv } from '@/lib/alibaba-env';
import { buildExecutionDiagnostic, buildProviderExecutionDiagnostic } from '@/lib/execution-diagnostics';
import { composeProviderRequestSignal, PROVIDER_DEADLINE_MESSAGE, REQUEST_CANCELLED_MESSAGE } from '@/lib/provider-request-cancellation';

class ProviderHttpStatusError extends Error {
    readonly httpStatus: number;

    constructor(message: string, httpStatus: number) {
        super(message);
        this.name = 'ProviderHttpStatusError';
        this.httpStatus = httpStatus;
    }
}

function isAlibabaStreamingOnlyModel(model: string): boolean {
    return /^qvq-/i.test(model);
}

function isQwen3Model(model: string): boolean {
    return /^qwen3(?:\.\d+)?-/i.test(model);
}

function isQwen3ThinkingModel(model: string): boolean {
    return /^qwen3(?:\.\d+)?-.*thinking/i.test(model);
}

function usesOpenAICompletionTokenParam(model: string): boolean {
    return /^(gpt-5|o[134]|o3|o4)/i.test(model);
}

function resolveProviderTimeoutMs(): number {
    const configured = Number(process.env.CVF_AI_PROVIDER_TIMEOUT_MS || 60_000);
    if (!Number.isFinite(configured) || configured <= 0) return 60_000;
    return Math.max(1_000, configured);
}

async function parseAlibabaStreamingResponse(response: Response): Promise<{
    output: string;
    tokensUsed?: number;
    finishReason?: string;
    malformed: boolean;
    usage: ExecutionResponse['usage'];
}> {
    const raw = await response.text();
    const lines = raw
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.startsWith('data:'));

    let output = '';
    let malformed = false;
    let usage: ExecutionResponse['usage'];
    let tokensUsed: number | undefined;
    let finishReason: string | undefined;

    for (const line of lines) {
        const payload = line.slice(5).trimStart();
        if (payload === '[DONE]') continue;

        try {
            const data = JSON.parse(payload);
            const delta = data.choices?.[0]?.delta;
            if (typeof delta?.content === 'string') {
                output += delta.content;
            }
            if (typeof data.choices?.[0]?.finish_reason === 'string') {
                finishReason = data.choices[0].finish_reason;
            }
            if (typeof data.usage?.total_tokens === 'number') {
                tokensUsed = data.usage.total_tokens;
            }
            if (data.usage) usage = {
                inputTokens: data.usage.prompt_tokens, outputTokens: data.usage.completion_tokens,
                totalTokens: data.usage.total_tokens,
            };
        } catch {
            malformed = true;
        }
    }

    return {
        output,
        tokensUsed,
        finishReason,
        malformed,
        usage,
    };
}

// OpenAI Client
async function executeOpenAI(
    config: AIConfig,
    systemPrompt: string,
    userPrompt: string
): Promise<ExecutionResponse> {
    const startTime = Date.now();

    try {
        const body: Record<string, unknown> = {
            model: config.model,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt },
            ],
        };

        if (usesOpenAICompletionTokenParam(config.model)) {
            body.max_completion_tokens = config.maxTokens || 4096;
        } else {
            body.max_tokens = config.maxTokens || 4096;
            body.temperature = config.temperature || 0.7;
        }

        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.apiKey}`,
            },
            body: JSON.stringify(body),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error?.message || 'OpenAI API error');
        }

        const data = await response.json();
        return {
            success: true,
            output: data.choices[0].message.content,
            provider: 'openai',
            model: config.model,
            tokensUsed: data.usage?.total_tokens,
            usage: {
                inputTokens: data.usage?.prompt_tokens,
                outputTokens: data.usage?.completion_tokens,
                totalTokens: data.usage?.total_tokens,
            },
            executionTime: Date.now() - startTime,
        };
    } catch (error) {
        const executionTime = Date.now() - startTime;
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            provider: 'openai',
            model: config.model,
            executionTime,
            diagnostic: buildProviderExecutionDiagnostic({ provider: 'openai', model: config.model, error, latencyMs: executionTime }),
        };
    }
}

// Claude Client
async function executeClaude(
    config: AIConfig,
    systemPrompt: string,
    userPrompt: string
): Promise<ExecutionResponse> {
    const startTime = Date.now();

    try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': config.apiKey,
                'anthropic-version': '2023-06-01',
            },
            body: JSON.stringify({
                model: config.model,
                max_tokens: config.maxTokens || 4096,
                system: systemPrompt,
                messages: [
                    { role: 'user', content: userPrompt },
                ],
            }),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error?.message || 'Claude API error');
        }

        const data = await response.json();
        return {
            success: true,
            // Thinking blocks may precede the answer; read every text block, never content[0].
            output: (Array.isArray(data.content) ? data.content : []).filter((block: { type?: string }) => block?.type === 'text').map((block: { text?: string }) => block.text ?? '').join(''),
            provider: 'claude',
            model: config.model,
            tokensUsed: data.usage?.input_tokens + data.usage?.output_tokens,
            usage: {
                inputTokens: data.usage?.input_tokens,
                outputTokens: data.usage?.output_tokens,
                totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
            },
            executionTime: Date.now() - startTime,
        };
    } catch (error) {
        const executionTime = Date.now() - startTime;
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            provider: 'claude',
            model: config.model,
            executionTime,
            diagnostic: buildProviderExecutionDiagnostic({ provider: 'claude', model: config.model, error, latencyMs: executionTime }),
        };
    }
}

// Gemini Client
async function executeGemini(
    config: AIConfig,
    systemPrompt: string,
    userPrompt: string
): Promise<ExecutionResponse> {
    const startTime = Date.now();

    try {
        const model = config.model;
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${config.apiKey}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    contents: [
                        {
                            parts: [
                                { text: `${systemPrompt}\n\n---\n\n${userPrompt}` }
                            ]
                        }
                    ],
                    generationConfig: {
                        maxOutputTokens: config.maxTokens || 4096,
                        temperature: config.temperature || 0.7,
                    },
                }),
            }
        );

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error?.message || 'Gemini API error');
        }

        const data = await response.json();
        return {
            success: true,
            output: data.candidates[0].content.parts[0].text,
            provider: 'gemini',
            model: model,
            usage: {
                inputTokens: data.usageMetadata?.promptTokenCount,
                outputTokens: data.usageMetadata?.candidatesTokenCount,
                totalTokens: data.usageMetadata?.totalTokenCount,
            },
            executionTime: Date.now() - startTime,
        };
    } catch (error) {
        const executionTime = Date.now() - startTime;
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            provider: 'gemini',
            model: config.model,
            executionTime,
            diagnostic: buildProviderExecutionDiagnostic({ provider: 'gemini', model: config.model, error, latencyMs: executionTime }),
        };
    }
}

// Alibaba DashScope Client (OpenAI-compatible)
function buildAlibabaTruncatedCompletion(
    config: AIConfig,
    executionTime: number,
    usage: ExecutionResponse['usage'],
    message = 'Alibaba output is incomplete because it reached the output-token limit. Revise the request or review the limit before another call.',
): ExecutionResponse {
    return {
        success: false,
        error: message,
        provider: 'alibaba',
        model: config.model,
        tokensUsed: usage?.totalTokens,
        usage,
        executionTime,
        diagnostic: buildExecutionDiagnostic({
            stage: 'output_validation', class: 'output_validation_failed',
            retryable: false, userAction: 'revise_request', safeMessage: message,
            provider: 'alibaba', model: config.model, httpStatus: 200, latencyMs: executionTime,
        }),
    };
}

async function executeAlibaba(
    config: AIConfig,
    systemPrompt: string,
    userPrompt: string
): Promise<ExecutionResponse> {
    const startTime = Date.now();
    const isStreamingOnly = isAlibabaStreamingOnlyModel(config.model);
    const cancellation = composeProviderRequestSignal(config.signal, resolveProviderTimeoutMs());

    try {
        cancellation.throwIfTerminal();
        const providerEnv = resolveAlibabaRuntimeEnv();
        assertAlibabaFreeQuotaUse(config.model, providerEnv);
        const response = await fetch(resolveAlibabaDashScopeEndpoint(providerEnv), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.apiKey}`,
                // W133: prevent stale TCP keep-alive connection reuse between sequential journeys
                'Connection': 'close',
            },
            body: JSON.stringify({
                model: config.model,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt },
                ],
                max_tokens: config.maxTokens || 4096,
                temperature: config.temperature || 0.7,
                ...(isStreamingOnly
                    ? {
                        stream: true,
                        stream_options: { include_usage: true },
                    }
                    : {}),
                ...(isQwen3Model(config.model) && !isStreamingOnly
                    ? { enable_thinking: isQwen3ThinkingModel(config.model) }
                    : {}),
            }),
            // W133 default remains 60s; EVT/model rebaselines may opt into a longer bounded timeout.
            signal: cancellation.signal,
        });
        cancellation.throwIfTerminal();

        if (!response.ok) {
            const error = await response.json();
            cancellation.throwIfTerminal();
            const message = error.error?.message || 'Alibaba DashScope API error';
            if (isStreamingOnly && error.error?.code === 'model_not_supported') {
                throw new Error(
                    `Alibaba model ${config.model} is not supported on the current compatible-mode endpoint. ` +
                    'Try qvq-max or use a provider-specific endpoint/adapter that supports this snapshot model.'
                );
            }
            throw new ProviderHttpStatusError(message, response.status);
        }

        if (isStreamingOnly) {
            const data = await parseAlibabaStreamingResponse(response);
            cancellation.throwIfTerminal();
            if (data.finishReason === 'length') {
                return buildAlibabaTruncatedCompletion(config, Date.now() - startTime, data.usage);
            }
            if (data.malformed || data.finishReason !== 'stop' || !data.output.trim()) {
                return buildAlibabaTruncatedCompletion(config, Date.now() - startTime, data.usage,
                    'Alibaba did not return a complete usable answer. Review the request and response diagnostic before another call.');
            }
            return {
                success: true,
                output: data.output,
                provider: 'alibaba',
                model: config.model,
                tokensUsed: data.tokensUsed,
                usage: data.usage,
                executionTime: Date.now() - startTime,
            };
        }

        const data = await response.json();
        cancellation.throwIfTerminal();
        const usage = { inputTokens: data.usage?.prompt_tokens, outputTokens: data.usage?.completion_tokens, totalTokens: data.usage?.total_tokens };
        if (data.choices?.[0]?.finish_reason === 'length') {
            return buildAlibabaTruncatedCompletion(config, Date.now() - startTime, {
                inputTokens: data.usage?.prompt_tokens,
                outputTokens: data.usage?.completion_tokens,
                totalTokens: data.usage?.total_tokens,
            });
        }
        const output = data.choices?.[0]?.message?.content;
        const finishReason = data.choices?.[0]?.finish_reason;
        if (typeof output !== 'string' || !output.trim() || (finishReason != null && finishReason !== 'stop')) {
            return buildAlibabaTruncatedCompletion(config, Date.now() - startTime, usage,
                'Alibaba did not return a complete usable answer. Review the request and response diagnostic before another call.');
        }
        return {
            success: true,
            output,
            provider: 'alibaba',
            model: config.model,
            tokensUsed: data.usage?.total_tokens,
            usage: {
                inputTokens: data.usage?.prompt_tokens,
                outputTokens: data.usage?.completion_tokens,
                totalTokens: data.usage?.total_tokens,
            },
            executionTime: Date.now() - startTime,
        };
    } catch (error) {
        const executionTime = Date.now() - startTime;
        if (cancellation.cause() === 'request') return {
            success: false, error: REQUEST_CANCELLED_MESSAGE, provider: 'alibaba', model: config.model,
            executionTime, diagnostic: buildExecutionDiagnostic({ stage: 'provider', class: 'request_cancelled',
                provider: 'alibaba', model: config.model, httpStatus: 499, latencyMs: executionTime }),
        };
        if (cancellation.cause() === 'deadline') return {
            success: false, error: PROVIDER_DEADLINE_MESSAGE, provider: 'alibaba', model: config.model,
            executionTime, diagnostic: buildExecutionDiagnostic({ stage: 'provider', class: 'provider_timeout',
                provider: 'alibaba', model: config.model, latencyMs: executionTime }),
        };
        if (error instanceof Error && (error.message.startsWith('ALIBABA_MODEL_LOCKED:') ||
            error.message.startsWith('ALIBABA_FREE_QUOTA_'))) return {
            success: false, error: error.message, provider: 'alibaba', model: config.model, executionTime,
            diagnostic: buildExecutionDiagnostic({ stage: 'governance', class: 'policy_blocked',
                provider: 'alibaba', model: config.model, latencyMs: executionTime,
                userAction: 'do_not_retry_without_new_evidence',
                safeMessage: 'Alibaba free-only access is locked for this model or endpoint. Verify current quota; paid fallback is disabled.' }),
        };
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            provider: 'alibaba',
            model: config.model,
            executionTime,
            diagnostic: buildProviderExecutionDiagnostic({ provider: 'alibaba', model: config.model, error, latencyMs: executionTime }),
        };
    } finally {
        cancellation.dispose();
    }
}

// OpenRouter Client (OpenAI-compatible)
async function executeOpenRouter(
    config: AIConfig,
    systemPrompt: string,
    userPrompt: string
): Promise<ExecutionResponse> {
    const startTime = Date.now();

    try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.apiKey}`,
                'HTTP-Referer': 'https://cvf.dev',
                'X-Title': 'CVF Agent Platform',
            },
            body: JSON.stringify({
                model: config.model,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt },
                ],
                max_tokens: config.maxTokens || 4096,
                temperature: config.temperature || 0.7,
            }),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error?.message || 'OpenRouter API error');
        }

        const data = await response.json();
        return {
            success: true,
            output: data.choices[0].message.content,
            provider: 'openrouter',
            model: config.model,
            tokensUsed: data.usage?.total_tokens,
            usage: {
                inputTokens: data.usage?.prompt_tokens,
                outputTokens: data.usage?.completion_tokens,
                totalTokens: data.usage?.total_tokens,
            },
            executionTime: Date.now() - startTime,
        };
    } catch (error) {
        const executionTime = Date.now() - startTime;
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            provider: 'openrouter',
            model: config.model,
            executionTime,
            diagnostic: buildProviderExecutionDiagnostic({ provider: 'openrouter', model: config.model, error, latencyMs: executionTime }),
        };
    }
}

// DeepSeek Client (OpenAI-compatible)
async function executeDeepSeek(
    config: AIConfig,
    systemPrompt: string,
    userPrompt: string
): Promise<ExecutionResponse> {
    const startTime = Date.now();

    try {
        const response = await fetch('https://api.deepseek.com/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.apiKey}`,
                // W133: prevent stale TCP keep-alive connection reuse between sequential journeys
                'Connection': 'close',
            },
            body: JSON.stringify({
                model: config.model,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt },
                ],
                max_tokens: config.maxTokens || 4096,
                temperature: config.temperature || 0.7,
            }),
            // W133 default remains 60s; EVT/model rebaselines may opt into a longer bounded timeout.
            signal: AbortSignal.timeout(resolveProviderTimeoutMs()),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error?.message || 'DeepSeek API error');
        }

        const data = await response.json();
        return {
            success: true,
            output: data.choices[0].message.content,
            provider: 'deepseek',
            model: config.model,
            tokensUsed: data.usage?.total_tokens,
            usage: {
                inputTokens: data.usage?.prompt_tokens,
                outputTokens: data.usage?.completion_tokens,
                totalTokens: data.usage?.total_tokens,
            },
            executionTime: Date.now() - startTime,
        };
    } catch (error) {
        const executionTime = Date.now() - startTime;
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            provider: 'deepseek',
            model: config.model,
            executionTime,
            diagnostic: buildProviderExecutionDiagnostic({ provider: 'deepseek', model: config.model, error, latencyMs: executionTime }),
        };
    }
}

// Main execute function
export async function executeAI(
    provider: AIProvider,
    apiKey: string,
    userPrompt: string,
    options?: Partial<AIConfig> & { systemPrompt?: string }
): Promise<ExecutionResponse> {
    const config: AIConfig = {
        provider,
        apiKey,
        model: options?.model || DEFAULT_MODELS[provider],
        maxTokens: options?.maxTokens,
        temperature: options?.temperature,
        signal: options?.signal,
    };

    const systemPrompt = options?.systemPrompt ?? CVF_SYSTEM_PROMPT;

    switch (provider) {
        case 'openai':
            return executeOpenAI(config, systemPrompt, userPrompt);
        case 'claude':
            return executeClaude(config, systemPrompt, userPrompt);
        case 'gemini':
            return executeGemini(config, systemPrompt, userPrompt);
        case 'alibaba':
            return executeAlibaba(config, systemPrompt, userPrompt);
        case 'openrouter':
            return executeOpenRouter(config, systemPrompt, userPrompt);
        case 'deepseek':
            return executeDeepSeek(config, systemPrompt, userPrompt);
        default:
            return {
                success: false,
                error: `Unknown provider: ${provider}`,
                provider,
                model: 'unknown',
            };
    }
}

export { CVF_SYSTEM_PROMPT, DEFAULT_MODELS };
