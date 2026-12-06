/**
 * Server side of bring-your-own-key (BYOK) for the governed `/api/execute` route.
 *
 * Reads the `x-cvf-user-provider-key` header once, validates it and returns it only for the Claude API-key lane, OpenAI and Gemini.
 * Any other provider, and the native Claude subscription lane, ignore the header. Precedence is user key first, then the
 * server env key (the caller applies `apiKeyOverride` over the env keys). The key is never logged, journaled, echoed or put in
 * any receipt: callers receive it for the executor's per-request credential boundary and a `source` label only.
 */
import { NextResponse } from 'next/server';
import type { AIProvider } from '@/lib/ai/types';
import { USER_PROVIDER_KEY_HEADER, isUserKeyProvider, validateUserProviderKey, type UserKeyProvider } from '@/lib/user-provider-key';

export type ProviderKeySource = 'user' | 'server';

export interface UserProviderKeyResolution {
    /** True when a header was sent for an eligible provider but failed validation; answer with `userProviderKeyInvalidResponse()`. */
    invalid: boolean;
    /** The validated user key for the requested provider; absent when no eligible header was sent. */
    key?: string;
    /** Spread over the server env key map so the preflight, routing and executor selection see the user key. */
    apiKeyOverride: Partial<Record<UserKeyProvider, string>>;
    source: ProviderKeySource;
}

// Shared across requests: frozen (with its inner map) so no caller can mutate it.
const IGNORED: UserProviderKeyResolution = Object.freeze({ invalid: false, apiKeyOverride: Object.freeze({}), source: 'server' as const });

export function resolveUserProviderKey(headers: Headers, provider: AIProvider, nativeClaude: boolean): UserProviderKeyResolution {
    if (nativeClaude || !isUserKeyProvider(provider)) return IGNORED;
    const raw = headers.get(USER_PROVIDER_KEY_HEADER);
    if (raw === null || raw.trim() === '') return IGNORED; // absent or blank: no key was offered
    const key = validateUserProviderKey(raw);
    if (!key) return { invalid: true, apiKeyOverride: {}, source: 'server' };
    return { invalid: false, key, apiKeyOverride: { [provider]: key }, source: 'user' };
}

/**
 * An eligible header that fails validation is refused (400) instead of ignored: silently falling back to the server key would
 * bill the operator for a run the user meant to pay for, and the public site often has no server key at all. The message is fixed
 * and never contains any part of the header value.
 */
export function userProviderKeyInvalidResponse(): NextResponse {
    return NextResponse.json({
        success: false, code: 'USER_PROVIDER_KEY_INVALID',
        error: 'The API key sent from this browser is not usable. Check the key in Settings and try again.',
    }, { status: 400 });
}
