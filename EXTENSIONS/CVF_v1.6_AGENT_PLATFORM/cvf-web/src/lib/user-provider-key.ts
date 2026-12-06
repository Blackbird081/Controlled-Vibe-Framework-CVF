/**
 * Bring-your-own-key (BYOK) contract shared by the browser and the server for the governed `/api/execute` route.
 *
 * A user's own Claude, OpenAI or Gemini key travels only in the request header below, never in the JSON body (the body is
 * DLP-scanned, journaled and may be echoed). Keep this module free of server-only imports: the browser uses it to decide
 * whether to send the header, the server uses the same rule to accept it.
 */
import type { SettingsData } from '@/components/Settings';

export const USER_PROVIDER_KEY_HEADER = 'x-cvf-user-provider-key';
/** Name of the private per-request env entry that holds the key inside the executor's credential boundary. */
export const USER_PROVIDER_KEY_ENV_NAME = 'CVF_USER_PROVIDER_KEY';
export const USER_PROVIDER_KEY_MIN_LENGTH = 20;
export const USER_PROVIDER_KEY_MAX_LENGTH = 512;

/** Governed-route provider ids that accept a user key (server ids; the Settings id for Claude is `anthropic`). */
export const USER_KEY_PROVIDERS = ['claude', 'openai', 'gemini'] as const;
export type UserKeyProvider = (typeof USER_KEY_PROVIDERS)[number];

export function isUserKeyProvider(provider: unknown): provider is UserKeyProvider {
    return provider === 'claude' || provider === 'openai' || provider === 'gemini';
}

const PRINTABLE_ASCII_NO_SPACE = /^[\x21-\x7E]+$/;

/** Trimmed key when it is 20-512 printable ASCII characters with no whitespace inside; otherwise undefined. */
export function validateUserProviderKey(raw: unknown): string | undefined {
    if (typeof raw !== 'string') return undefined;
    const key = raw.trim();
    if (key.length < USER_PROVIDER_KEY_MIN_LENGTH || key.length > USER_PROVIDER_KEY_MAX_LENGTH) return undefined;
    return PRINTABLE_ASCII_NO_SPACE.test(key) ? key : undefined;
}

/**
 * The selected default provider's server id and its saved browser key (trimmed, non-empty), only for Claude (`anthropic` in
 * Settings), OpenAI or Gemini. The browser does not judge the key's format: the server alone validates it, so a malformed saved key is
 * refused there (400) instead of silently falling back to the server key.
 */
function selectedBrowserKey(settings: SettingsData | undefined): { provider: UserKeyProvider; key: string } | undefined {
    const selected = settings?.preferences?.defaultProvider;
    const settingsId = selected === 'anthropic' || selected === 'openai' || selected === 'gemini' ? selected : undefined;
    if (!settingsId) return undefined;
    const raw = settings?.providers?.[settingsId]?.apiKey;
    const key = typeof raw === 'string' ? raw.trim() : '';
    return key ? { provider: settingsId === 'anthropic' ? 'claude' : settingsId, key } : undefined;
}

/** A header value must be printable ASCII (space allowed) or `fetch` throws; anything else is sent as a fixed marker the server refuses. */
const HEADER_SAFE = /^[\x20-\x7E]+$/;
const UNUSABLE_KEY_MARKER = 'invalid';

/**
 * Browser side: the header to add to a governed run, or `{}`. It is returned only when the request names the same provider the
 * key belongs to. Any saved key is sent and the server validates it (400 when malformed); a key that cannot be a header value is
 * replaced by the marker above, which the server refuses the same way. Call from an event handler or effect, never from a
 * `useState` initializer.
 */
export function userProviderKeyHeaders(settings: SettingsData | undefined, requestProvider?: string): Record<string, string> {
    const found = selectedBrowserKey(settings);
    return found && found.provider === requestProvider ? { [USER_PROVIDER_KEY_HEADER]: HEADER_SAFE.test(found.key) ? found.key : UNUSABLE_KEY_MARKER } : {};
}

/** True when the browser holds a saved key for the selected default provider (readiness only; the key is not exposed). */
export function hasBrowserKeyForSelectedProvider(settings: SettingsData | undefined): boolean {
    return selectedBrowserKey(settings) !== undefined;
}
