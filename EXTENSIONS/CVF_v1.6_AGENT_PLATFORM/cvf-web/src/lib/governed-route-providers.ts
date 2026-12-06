// Text Encoding Exception: Vietnamese product copy needs its native characters.
/**
 * Providers the governed `/api/execute` route can run: Alibaba, OpenAI, Claude (the native subscription lane when the
 * server reports it, otherwise the server API-key lane) and Gemini (API-key lane, Experimental). Everything else is shown
 * as unavailable instead of silently selectable.
 */
export type GovernedRouteProviderKey = 'gemini' | 'openai' | 'anthropic' | 'alibaba' | 'openrouter' | 'deepseek';

export const GOVERNED_ROUTE_UNSUPPORTED_NOTE = 'Chưa hỗ trợ trên đường kiểm soát / Not supported on the governed route';

export const GOVERNED_ROUTE_DEFAULT_PROVIDER: GovernedRouteProviderKey = 'openai';
export const GOVERNED_ROUTE_DEFAULT_MODEL = 'gpt-6-luna';
export const GOVERNED_ROUTE_OPENAI_MODELS: readonly string[] = ['gpt-6-luna', 'gpt-6.1-terra', 'gpt-4o-mini', 'gpt-4o'];
/** Claude models the API-key lane admits; mirrors the Gateway adapter allowlist. The subscription lane uses the `sonnet` alias instead. */
export const GOVERNED_ROUTE_CLAUDE_DEFAULT_MODEL = 'claude-sonnet-5-5';
export const GOVERNED_ROUTE_CLAUDE_MODELS: readonly string[] = ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'];
/** Gemini models the API-key lane admits (the current Gemini 4 text models); mirrors the Gateway adapter allowlist. Default is the Flash-class model. */
export const GOVERNED_ROUTE_GEMINI_DEFAULT_MODEL = 'gemini-4-hydrogen';
export const GOVERNED_ROUTE_GEMINI_MODELS: readonly string[] = ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon'];

/**
 * Claude is governed in both modes: through the subscription lane (`nativeClaude`) or the server API-key lane. The key
 * itself is server-side, so a missing key is reported by the route (400) and `/api/providers`, never by hiding the choice.
 */
// The second parameter is kept so existing callers compile; it no longer changes the answer.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function isGovernedRouteProvider(provider: string, _nativeClaude = false): boolean {
    return provider === 'openai' || provider === 'alibaba' || provider === 'anthropic' || provider === 'gemini';
}
