/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CVF_SYSTEM_PROMPT, executeAI } from './providers';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);
afterEach(() => vi.unstubAllEnvs());

describe('ai/providers', () => {
    beforeEach(() => {
        fetchMock.mockReset();
        // Protocol fixtures are isolated from the operator's real quota/key configuration.
        vi.stubEnv('CVF_ALIBABA_FREE_QUOTA_ONLY', '0');
        vi.stubEnv('DASHSCOPE_COMPAT_ENDPOINT', 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions');
    });

    it('keeps the canonical system prompt language-adaptive', () => {
        expect(CVF_SYSTEM_PROMPT).toContain('cùng ngôn ngữ chính của yêu cầu');
        expect(CVF_SYSTEM_PROMPT).toContain('Nếu yêu cầu/dữ liệu chủ yếu là tiếng Anh, trả lời bằng tiếng Anh');
        expect(CVF_SYSTEM_PROMPT).toContain('Never suggest bypassing review');
        expect(CVF_SYSTEM_PROMPT).not.toContain('Platform Architecture');
        expect(CVF_SYSTEM_PROMPT).not.toContain('EXAMPLE INTERACTIONS');
        expect(CVF_SYSTEM_PROMPT).not.toContain('Luôn trả lời bằng TIẾNG VIỆT');
    });

    it('sends the existing execution prompt with factual and equipment safety guidance', async () => {
        const output = 'Move to safety and contact a qualified electrician through an official contact route.';
        fetchMock.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: output } }] }));
        const result = await executeAI('openai', 'fixture-key', 'There is smoke coming from my electrical panel.');

        const request = JSON.parse(fetchMock.mock.calls[0][1].body);
        expect(request.messages[0]).toEqual({ role: 'system', content: CVF_SYSTEM_PROMPT });
        expect(request.messages[0].content).toContain('Never invent phone numbers, addresses, sources, citations, or links.');
        expect(request.messages[0].content).toContain('electrical, gas, or water equipment');
        expect(request.messages[0].content).toContain('the manufacturer\'s official support or a qualified technician');
        expect(request.messages[0].content).toContain('Never suggest bypassing review');
        expect(result).toMatchObject({ success: true, output });
    });

    // Text Encoding Exception: prompts and simulated replies cover user-authored Vietnamese.
    it.each([
        [
            'nhắn giúp em cho chị Lan là lịch 9h sáng mai dời qua 2h chiều được không',
            'Chị Lan ơi, chị có thể dời lịch 9h sáng mai sang 2h chiều được không ạ?',
        ],
        [
            'reply to a bride who asked if I can add a second shooter for $400 more, say yes but only if she confirms by Friday',
            'Hi [name], I can add a second shooter for $400 if you confirm by Friday.',
        ],
        [
            'viết thông báo cho cư dân mai cúp nước từ 8h tới 12h, nhờ trữ nước trước',
            'Ngày mai sẽ cúp nước từ 8h đến 12h. Nhờ cư dân trữ nước trước.',
        ],
    ])('passes instructions for faithful short writing to the execution provider: %s', async (prompt, output) => {
        fetchMock.mockImplementationOnce(async (_url, init) => {
            const request = JSON.parse(init.body);
            expect(request.messages[1]).toEqual({ role: 'user', content: prompt });
            expect(request.messages[0].content).toContain('Preserve whether the user wants to ask a question or give a notice');
            expect(request.messages[0].content).toContain('Do not add reasons, names, numbers, or facts the user did not provide');
            expect(request.messages[0].content).toContain('like [name] or [tên]');
            return Response.json({ choices: [{ message: { content: output } }] });
        });
        const result = await executeAI('openai', 'fixture-key', prompt);

        expect(result).toMatchObject({ success: true, output });
    });

    describe('executeAI — OpenAI', () => {
        it('returns success with parsed response', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'Hello from OpenAI' } }],
                    usage: { total_tokens: 50 },
                }),
            });

            const result = await executeAI('openai', 'sk-test', 'Say hello');
            expect(result.success).toBe(true);
            expect(result.output).toBe('Hello from OpenAI');
            expect(result.provider).toBe('openai');
            expect(result.tokensUsed).toBe(50);
            expect(result.executionTime).toBeGreaterThanOrEqual(0);
        });

        it('handles API error response', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                json: async () => ({ error: { message: 'Rate limit exceeded' } }),
            });

            const result = await executeAI('openai', 'sk-test', 'Say hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('Rate limit');
        });

        it('handles API error without message', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                json: async () => ({}),
            });

            const result = await executeAI('openai', 'sk-test', 'Say hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('OpenAI API error');
        });

        it('handles network error', async () => {
            fetchMock.mockRejectedValueOnce(new Error('Network failed'));

            const result = await executeAI('openai', 'sk-test', 'Say hello');
            expect(result.success).toBe(false);
            expect(result.error).toBe('Network failed');
        });

        it('uses custom model and options', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'Response' } }],
                    usage: { total_tokens: 10 },
                }),
            });

            await executeAI('openai', 'sk-test', 'Hello', {
                model: 'gpt-4-turbo',
                maxTokens: 2000,
                temperature: 0.5,
            });

            const body = JSON.parse(fetchMock.mock.calls[0][1].body);
            expect(body.model).toBe('gpt-4-turbo');
            expect(body.max_tokens).toBe(2000);
            expect(body.temperature).toBe(0.5);
        });

        it('sends the operator-nominated gpt-4o model without leaking the API key', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'Response' } }],
                    usage: { total_tokens: 10 },
                }),
            });

            const result = await executeAI('openai', 'sk-test-secret', 'Hello', {
                model: 'gpt-4o',
                maxTokens: 1024,
                temperature: 0.2,
            });

            expect(result.success).toBe(true);
            expect(result.provider).toBe('openai');
            expect(result.model).toBe('gpt-4o');
            const body = JSON.parse(fetchMock.mock.calls[0][1].body);
            const headers = fetchMock.mock.calls[0][1].headers;
            expect(body.model).toBe('gpt-4o');
            expect(body.max_tokens).toBe(1024);
            expect(body.temperature).toBe(0.2);
            expect(JSON.stringify(body)).not.toContain('sk-test-secret');
            expect(headers.Authorization).toBe('Bearer sk-test-secret');
        });

        it('uses max_completion_tokens for GPT-5 family models', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'Response' } }],
                    usage: { total_tokens: 10 },
                }),
            });

            await executeAI('openai', 'sk-test', 'Hello', {
                model: 'gpt-5.4-mini',
                maxTokens: 2000,
                temperature: 0.5,
            });

            const body = JSON.parse(fetchMock.mock.calls[0][1].body);
            expect(body.model).toBe('gpt-5.4-mini');
            expect(body.max_completion_tokens).toBe(2000);
            expect(body.max_tokens).toBeUndefined();
            expect(body.temperature).toBeUndefined();
        });
    });

    describe('executeAI — Claude', () => {
        it('returns success with parsed response', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    content: [{ type: 'text', text: 'Hello from Claude' }],
                    usage: { input_tokens: 20, output_tokens: 30 },
                }),
            });

            const result = await executeAI('claude', 'sk-ant-test', 'Say hello');
            expect(result.success).toBe(true);
            expect(result.output).toBe('Hello from Claude');
            expect(result.provider).toBe('claude');
            expect(result.tokensUsed).toBe(50);
        });

        it('reads every text block and skips a leading thinking block', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    content: [{ type: 'thinking', thinking: 'plan' }, { type: 'text', text: 'Hello ' }, { type: 'text', text: 'world' }],
                    usage: { input_tokens: 1, output_tokens: 2 },
                }),
            });

            const result = await executeAI('claude', 'sk-ant-test', 'Say hello');
            expect(result.success).toBe(true);
            expect(result.output).toBe('Hello world');
        });

        it('handles Claude API error', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                json: async () => ({ error: { message: 'Overloaded' } }),
            });

            const result = await executeAI('claude', 'sk-test', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('Overloaded');
        });

        it('handles network error', async () => {
            fetchMock.mockRejectedValueOnce(new Error('Timeout'));

            const result = await executeAI('claude', 'sk-test', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toBe('Timeout');
        });

        it('sends correct headers', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    content: [{ type: 'text', text: 'ok' }],
                    usage: { input_tokens: 1, output_tokens: 1 },
                }),
            });

            await executeAI('claude', 'my-api-key', 'Hello');
            const headers = fetchMock.mock.calls[0][1].headers;
            expect(headers['x-api-key']).toBe('my-api-key');
            expect(headers['anthropic-version']).toBe('2023-06-01');
        });

        it('uses custom model when provided', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    content: [{ type: 'text', text: 'custom model response' }],
                    usage: { input_tokens: 10, output_tokens: 20 },
                }),
            });

            const result = await executeAI('claude', 'sk-ant-test', 'Hello', {
                model: 'claude-3-opus-20240229',
            });
            expect(result.success).toBe(true);
            expect(result.model).toBe('claude-3-opus-20240229');
            const body = JSON.parse(fetchMock.mock.calls[0][1].body);
            expect(body.model).toBe('claude-3-opus-20240229');
        });
    });

    describe('executeAI — Gemini', () => {
        it('returns success with parsed response', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    candidates: [{ content: { parts: [{ text: 'Hello from Gemini' }] } }],
                }),
            });

            const result = await executeAI('gemini', 'key-test', 'Say hello');
            expect(result.success).toBe(true);
            expect(result.output).toBe('Hello from Gemini');
            expect(result.provider).toBe('gemini');
        });

        it('handles Gemini API error', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                json: async () => ({ error: { message: 'Invalid key' } }),
            });

            const result = await executeAI('gemini', 'key-test', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('Invalid key');
        });

        it('handles network error', async () => {
            fetchMock.mockRejectedValueOnce(new Error('DNS failure'));

            const result = await executeAI('gemini', 'key-test', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toBe('DNS failure');
        });

        it('includes API key in URL', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    candidates: [{ content: { parts: [{ text: 'ok' }] } }],
                }),
            });

            await executeAI('gemini', 'my-gem-key', 'Hello');
            const url = fetchMock.mock.calls[0][0];
            expect(url).toContain('key=my-gem-key');
        });

        it('uses custom model when provided', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    candidates: [{ content: { parts: [{ text: 'custom' }] } }],
                }),
            });

            const result = await executeAI('gemini', 'key-test', 'Hello', {
                model: 'gemini-1.5-pro',
            });
            expect(result.success).toBe(true);
            expect(result.model).toBe('gemini-1.5-pro');
        });
    });

    describe('executeAI — Alibaba DashScope', () => {
        it.each([
            ['qwen3.8-synthetic', false],
            ['qwen3.8-synthetic-flash', false],
            ['qwen3.5-plus', false],
            ['QWEN3.8-SYNTHETIC', false],
            ['qwen3.8-synthetic-thinking', true],
            ['qwen3-next-80b-a3b-thinking', true],
            ['qwen30-example', undefined],
            ['qwen3.invalid-example', undefined],
        ])('preserves thinking-mode intent for %s', async (model, thinking) => {
            fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({
                choices: [{ finish_reason: 'stop', message: { content: 'Synthetic response' } }],
            }) });
            const result = await executeAI('alibaba', 'synthetic-key', 'Synthetic input', { model });
            expect(result.success).toBe(true);
            const body = JSON.parse(fetchMock.mock.calls[0][1].body);
            expect(body.model).toBe(model);
            expect(body.enable_thinking).toBe(thinking);
            expect(body.stream).toBeUndefined();
        });
        it.each([
            { choices: [{ finish_reason: 'stop', message: { content: '  ', reasoning_content: 'private thinking' } }] },
            { choices: [{ finish_reason: 'tool_calls', message: { content: 'partial answer' } }] },
            { choices: [{ finish_reason: 'content_filter', message: { content: 'partial answer' } }] },
            { choices: [] },
            { choices: [{ message: { content: { text: 'wrong shape' } } }] },
        ])('rejects unusable JSON answer %# without dropping usage', async (payload) => {
            fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ ...payload, usage: { prompt_tokens: 20, completion_tokens: 8, total_tokens: 28 } }) });
            const result = await executeAI('alibaba', 'ali-key', 'Hello');
            expect(result.success).toBe(false);
            expect(result.output).toBeUndefined();
            expect(result.usage).toEqual({ inputTokens: 20, outputTokens: 8, totalTokens: 28 });
            expect(result.diagnostic?.retryable).toBe(false);
            expect(fetchMock).toHaveBeenCalledOnce();
        });

        it.each([
            'data: {"choices":[{"delta":{"content":"partial"}}]}\ndata: [DONE]',
            'data: {"choices":[{"delta":{"reasoning_content":"private thinking"},"finish_reason":"stop"}]}',
            'data: broken-json\ndata: {"choices":[{"delta":{"content":"partial"},"finish_reason":"stop"}]}',
        ])('rejects incomplete or reasoning-only SSE %#', async (text) => {
            fetchMock.mockResolvedValueOnce({ ok: true, text: async () => `${text}\ndata: {"choices":[],"usage":{"prompt_tokens":20,"completion_tokens":8,"total_tokens":28}}` });
            const result = await executeAI('alibaba', 'ali-key', 'Hello', { model: 'qvq-max' });
            expect(result.success).toBe(false);
            expect(result.output).toBeUndefined();
            expect(result.usage).toEqual({ inputTokens: 20, outputTokens: 8, totalTokens: 28 });
            expect(fetchMock).toHaveBeenCalledOnce();
        });

        it('does not hand off a length-limited JSON response as completed output', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ finish_reason: 'length', message: { content: 'Incomplete answer...' } }],
                    usage: { prompt_tokens: 20, completion_tokens: 8, total_tokens: 28 },
                }),
            });

            const result = await executeAI('alibaba', 'ali-key', 'Hello', { maxTokens: 8 });

            expect(result.success).toBe(false);
            expect(result.output).toBeUndefined();
            expect(result.error).toMatch(/incomplete/i);
            expect(result.tokensUsed).toBe(28);
            expect(result.usage).toEqual({ inputTokens: 20, outputTokens: 8, totalTokens: 28 });
            expect(result.diagnostic).toMatchObject({
                stage: 'output_validation', class: 'output_validation_failed',
                retryable: false, userAction: 'revise_request', provider: 'alibaba', httpStatus: 200,
            });
            expect(fetchMock).toHaveBeenCalledOnce();
        });

        it('rejects explicitly truncated SSE output while retaining its reported usage', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                text: async () => [
                    'data: {"choices":[{"delta":{"content":"Incomplete answer..."},"finish_reason":"length"}]}',
                    'data: {"choices":[],"usage":{"total_tokens":28}}',
                    'data: [DONE]',
                ].join('\n'),
            });

            const result = await executeAI('alibaba', 'ali-key', 'Hello', { model: 'qvq-max', maxTokens: 8 });

            expect(result.success).toBe(false);
            expect(result.output).toBeUndefined();
            expect(result.tokensUsed).toBe(28);
            expect(result.usage?.totalTokens).toBe(28);
            expect(result.diagnostic?.retryable).toBe(false);
            expect(fetchMock).toHaveBeenCalledOnce();
        });

        it('returns success with parsed response', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'Hello from Alibaba' } }],
                    usage: { total_tokens: 42 },
                }),
            });

            const result = await executeAI('alibaba', 'ali-key', 'Hello');
            expect(result.success).toBe(true);
            expect(result.output).toBe('Hello from Alibaba');
            expect(result.provider).toBe('alibaba');
            expect(result.tokensUsed).toBe(42);
        });

        it('handles Alibaba API error', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                status: 403,
                json: async () => ({ error: { message: 'Alibaba error' } }),
            });

            const result = await executeAI('alibaba', 'ali-key', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('Alibaba error');
            expect(result.diagnostic?.httpStatus).toBe(403);
        });

        it('handles Alibaba API error without message', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                json: async () => ({}),
            });

            const result = await executeAI('alibaba', 'ali-key', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('Alibaba DashScope API error');
        });

        it('handles Alibaba network error', async () => {
            fetchMock.mockRejectedValueOnce(new Error('Alibaba timeout'));

            const result = await executeAI('alibaba', 'ali-key', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toBe('Alibaba timeout');
        });

        it('handles Alibaba non-Error thrown objects', async () => {
            fetchMock.mockRejectedValueOnce('alibaba string error');

            const result = await executeAI('alibaba', 'ali-key', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toBe('Unknown error');
        });

        it('uses custom model and options for Alibaba', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'custom alibaba' } }],
                    usage: { total_tokens: 11 },
                }),
            });

            const result = await executeAI('alibaba', 'ali-key', 'Hello', {
                model: 'qwen-max',
                maxTokens: 1234,
                temperature: 0.2,
            });

            expect(result.success).toBe(true);
            expect(result.model).toBe('qwen-max');
            const body = JSON.parse(fetchMock.mock.calls[0][1].body);
            expect(body.model).toBe('qwen-max');
            expect(body.max_tokens).toBe(1234);
            expect(body.temperature).toBe(0.2);
        });

        it('sets Qwen3 thinking flags for non-streaming Alibaba models only', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'qwen3 standard response' } }],
                    usage: { total_tokens: 12 },
                }),
            });

            const qwen3Standard = await executeAI('alibaba', 'ali-key', 'Hello', { model: 'qwen3-32b' });

            expect(qwen3Standard.success).toBe(true);
            const standardBody = JSON.parse(fetchMock.mock.calls[fetchMock.mock.calls.length - 1][1].body);
            expect(standardBody.model).toBe('qwen3-32b');
            expect(standardBody.enable_thinking).toBe(false);
            expect(standardBody.stream).toBeUndefined();

            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'qwen3 thinking response' } }],
                    usage: { total_tokens: 12 },
                }),
            });

            const qwen3Thinking = await executeAI('alibaba', 'ali-key', 'Hello', {
                model: 'qwen3-235b-a22b-thinking-2507',
            });

            expect(qwen3Thinking.success).toBe(true);
            const thinkingBody = JSON.parse(fetchMock.mock.calls[fetchMock.mock.calls.length - 1][1].body);
            expect(thinkingBody.model).toBe('qwen3-235b-a22b-thinking-2507');
            expect(thinkingBody.enable_thinking).toBe(true);
            expect(thinkingBody.stream).toBeUndefined();

            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'qwen flash response' } }],
                    usage: { total_tokens: 13 },
                }),
            });

            const result = await executeAI('alibaba', 'ali-key', 'Hello', {
                model: 'qwen-flash',
            });

            expect(result.success).toBe(true);
            const body = JSON.parse(fetchMock.mock.calls[fetchMock.mock.calls.length - 1][1].body);
            expect(body.model).toBe('qwen-flash');
            expect(body.enable_thinking).toBeUndefined();
        });

        it('supports QVQ streaming-only models on the compatible endpoint', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                text: async () => [
                    'data: {"choices":[{"delta":{"content":"","role":"assistant","reasoning_content":"Thinking"},"index":0,"finish_reason":null}],"usage":null}',
                    'data: {"choices":[{"delta":{"content":"OK"},"index":0,"finish_reason":"stop"}],"usage":null}',
                    'data: {"choices":[],"usage":{"total_tokens":105}}',
                    'data: [DONE]',
                ].join('\n'),
            });

            const result = await executeAI('alibaba', 'ali-key', 'Hello', {
                model: 'qvq-max',
            });

            expect(result.success).toBe(true);
            expect(result.output).toBe('OK');
            expect(result.tokensUsed).toBe(105);

            const body = JSON.parse(fetchMock.mock.calls[0][1].body);
            expect(body.model).toBe('qvq-max');
            expect(body.stream).toBe(true);
            expect(body.stream_options).toEqual({ include_usage: true });
        });

        it('surfaces explicit compatibility guidance for unsupported QVQ snapshots', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                json: async () => ({
                    error: {
                        message: 'Unsupported model `qvq-max-2025-03-25` for OpenAI compatibility mode.',
                        code: 'model_not_supported',
                    },
                }),
            });

            const result = await executeAI('alibaba', 'ali-key', 'Hello', {
                model: 'qvq-max-2025-03-25',
            });

            expect(result.success).toBe(false);
            expect(result.error).toContain('not supported on the current compatible-mode endpoint');
            expect(result.error).toContain('qvq-max');
        });
    });

    describe('executeAI — OpenRouter', () => {
        it('returns success with parsed response', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'Hello from OpenRouter' } }],
                    usage: { total_tokens: 33 },
                }),
            });

            const result = await executeAI('openrouter', 'or-key', 'Hello');
            expect(result.success).toBe(true);
            expect(result.output).toBe('Hello from OpenRouter');
            expect(result.provider).toBe('openrouter');
            expect(result.tokensUsed).toBe(33);
        });

        it('handles OpenRouter API error without message', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                json: async () => ({}),
            });

            const result = await executeAI('openrouter', 'or-key', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('OpenRouter API error');
        });

        it('handles OpenRouter API error with message', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                json: async () => ({ error: { message: 'OpenRouter error' } }),
            });

            const result = await executeAI('openrouter', 'or-key', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('OpenRouter error');
        });

        it('handles OpenRouter network error', async () => {
            fetchMock.mockRejectedValueOnce(new Error('OpenRouter down'));

            const result = await executeAI('openrouter', 'or-key', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toBe('OpenRouter down');
        });

        it('handles OpenRouter non-Error thrown objects', async () => {
            fetchMock.mockRejectedValueOnce('openrouter string error');

            const result = await executeAI('openrouter', 'or-key', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toBe('Unknown error');
        });

        it('sends OpenRouter headers', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'ok' } }],
                    usage: { total_tokens: 1 },
                }),
            });

            await executeAI('openrouter', 'or-key', 'Hello');
            const headers = fetchMock.mock.calls[0][1].headers;
            expect(headers['HTTP-Referer']).toBe('https://cvf.dev');
            expect(headers['X-Title']).toBe('CVF Agent Platform');
        });

        it('uses custom model and options for OpenRouter', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'custom openrouter' } }],
                    usage: { total_tokens: 9 },
                }),
            });

            const result = await executeAI('openrouter', 'or-key', 'Hello', {
                model: 'openrouter/custom-model',
                maxTokens: 2222,
                temperature: 0.4,
            });

            expect(result.success).toBe(true);
            expect(result.model).toBe('openrouter/custom-model');
            const body = JSON.parse(fetchMock.mock.calls[0][1].body);
            expect(body.model).toBe('openrouter/custom-model');
            expect(body.max_tokens).toBe(2222);
            expect(body.temperature).toBe(0.4);
        });
    });

    describe('executeAI — DeepSeek', () => {
        it('returns success with parsed response', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'Hello from DeepSeek' } }],
                    usage: { prompt_tokens: 5, completion_tokens: 7, total_tokens: 12 },
                }),
            });

            const result = await executeAI('deepseek', 'sk-test', 'Hello');
            expect(result.success).toBe(true);
            expect(result.output).toBe('Hello from DeepSeek');
            expect(result.provider).toBe('deepseek');
            expect(result.tokensUsed).toBe(12);
            expect(result.usage?.inputTokens).toBe(5);
            expect(result.usage?.outputTokens).toBe(7);
        });

        it('uses the direct DeepSeek endpoint and custom options', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    choices: [{ message: { content: 'custom deepseek' } }],
                    usage: { total_tokens: 9 },
                }),
            });

            const result = await executeAI('deepseek', 'sk-test', 'Hello', {
                model: 'deepseek-reasoner',
                maxTokens: 2048,
                temperature: 0.3,
            });

            expect(result.success).toBe(true);
            expect(fetchMock.mock.calls[0][0]).toBe('https://api.deepseek.com/chat/completions');
            const body = JSON.parse(fetchMock.mock.calls[0][1].body);
            expect(body.model).toBe('deepseek-reasoner');
            expect(body.max_tokens).toBe(2048);
            expect(body.temperature).toBe(0.3);
        });

        it('handles DeepSeek API errors', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                json: async () => ({ error: { message: 'DeepSeek auth failed' } }),
            });

            const result = await executeAI('deepseek', 'sk-test', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('DeepSeek auth failed');
        });
    });

    describe('executeAI — unknown provider', () => {
        it('returns error for unknown provider', async () => {
            const result = await executeAI('not-a-provider' as unknown as Parameters<typeof executeAI>[0], 'key', 'hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('Unknown provider');
        });
    });

    describe('executeAI — error type handling', () => {
        it('handles non-Error thrown objects', async () => {
            fetchMock.mockRejectedValueOnce('string error');

            const result = await executeAI('openai', 'sk-test', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toBe('Unknown error');
        });

        it('handles non-Error thrown objects for Claude', async () => {
            fetchMock.mockRejectedValueOnce('claude string error');

            const result = await executeAI('claude', 'sk-test', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toBe('Unknown error');
        });

        it('handles non-Error thrown objects for Gemini', async () => {
            fetchMock.mockRejectedValueOnce(42);

            const result = await executeAI('gemini', 'key-test', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toBe('Unknown error');
        });

        it('handles Claude API error without message', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                json: async () => ({}),
            });

            const result = await executeAI('claude', 'sk-test', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('Claude API error');
        });

        it('handles Gemini API error without message', async () => {
            fetchMock.mockResolvedValueOnce({
                ok: false,
                json: async () => ({}),
            });

            const result = await executeAI('gemini', 'key-test', 'Hello');
            expect(result.success).toBe(false);
            expect(result.error).toContain('Gemini API error');
        });
    });
});
