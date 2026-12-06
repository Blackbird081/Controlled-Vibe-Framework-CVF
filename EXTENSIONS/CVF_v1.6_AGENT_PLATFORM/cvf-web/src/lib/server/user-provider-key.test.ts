/**
 * Bring-your-own-key helper: header validation, precedence input, and the providers/lanes that ignore the header.
 * No network and no provider is ever contacted.
 */
import { describe, it, expect } from 'vitest';
import { resolveUserProviderKey, userProviderKeyInvalidResponse } from './user-provider-key';
import { USER_PROVIDER_KEY_HEADER, validateUserProviderKey, userProviderKeyHeaders, hasBrowserKeyForSelectedProvider } from '../user-provider-key';
import type { SettingsData } from '@/components/Settings';

const GOOD = 'sk-test-user-key-0123456789abcdef';
const headersWith = (value?: string) => new Headers(value === undefined ? {} : { [USER_PROVIDER_KEY_HEADER]: value });

describe('validateUserProviderKey', () => {
    it('trims and accepts 20-512 printable ASCII characters without inner whitespace', () => {
        expect(validateUserProviderKey(`  ${GOOD}  `)).toBe(GOOD);
        expect(validateUserProviderKey('a'.repeat(20))).toBe('a'.repeat(20));
        expect(validateUserProviderKey('a'.repeat(512))).toBe('a'.repeat(512));
    });
    it.each([
        ['empty', ''], ['blank', '   '], ['too short', 'a'.repeat(19)], ['too long', 'a'.repeat(513)],
        ['inner space', `${GOOD} extra`], ['inner tab', `${GOOD}\tx`], ['newline inside', `${GOOD}\nx`],
        ['non-ASCII', `${GOOD}\u00e9`], ['control character', `${GOOD}\u0007`],
    ])('rejects %s', (_label, value) => { expect(validateUserProviderKey(value)).toBeUndefined(); });
    it('rejects non-strings', () => {
        expect(validateUserProviderKey(undefined)).toBeUndefined();
        expect(validateUserProviderKey(123)).toBeUndefined();
        expect(validateUserProviderKey(null)).toBeUndefined();
    });
});

describe('resolveUserProviderKey', () => {
    it.each(['claude', 'openai', 'gemini'] as const)('returns the validated key as the override for %s', provider => {
        const result = resolveUserProviderKey(headersWith(`  ${GOOD} `), provider, false);
        expect(result).toEqual({ invalid: false, key: GOOD, apiKeyOverride: { [provider]: GOOD }, source: 'user' });
    });
    it('ignores a missing or blank header (the server key stays in force)', () => {
        for (const headers of [headersWith(), headersWith('   ')]) {
            expect(resolveUserProviderKey(headers, 'claude', false)).toEqual({ invalid: false, apiKeyOverride: {}, source: 'server' });
        }
    });
    it.each(['alibaba', 'deepseek', 'openrouter'] as const)('ignores the header for %s, even when it is malformed', provider => {
        expect(resolveUserProviderKey(headersWith(GOOD), provider, false)).toEqual({ invalid: false, apiKeyOverride: {}, source: 'server' });
        expect(resolveUserProviderKey(headersWith('bad key'), provider, false).invalid).toBe(false);
    });
    it('ignores the header for the native Claude subscription lane', () => {
        expect(resolveUserProviderKey(headersWith(GOOD), 'claude', true)).toEqual({ invalid: false, apiKeyOverride: {}, source: 'server' });
        expect(resolveUserProviderKey(headersWith('bad key'), 'claude', true).invalid).toBe(false);
    });
    it('returns a frozen shared ignore result that no caller can mutate', () => {
        const result = resolveUserProviderKey(headersWith(), 'openai', false);
        expect(Object.isFrozen(result)).toBe(true);
        expect(Object.isFrozen(result.apiKeyOverride)).toBe(true);
        expect(() => { (result.apiKeyOverride as Record<string, string>).openai = 'x'; }).toThrow();
        expect(resolveUserProviderKey(headersWith(), 'openai', false).apiKeyOverride).toEqual({});
    });
    it('flags a malformed header for claude/openai/gemini without keeping any part of it', () => {
        for (const value of ['short', `${GOOD} with space`, `${GOOD}\u00e9`]) {
            for (const provider of ['openai', 'gemini'] as const) {
                expect(resolveUserProviderKey(headersWith(value), provider, false)).toEqual({ invalid: true, apiKeyOverride: {}, source: 'server' });
            }
        }
    });
    it('answers an invalid key with a fixed 400 that contains no header value', async () => {
        const response = userProviderKeyInvalidResponse();
        const text = await response.text();
        expect(response.status).toBe(400);
        expect(JSON.parse(text)).toMatchObject({ success: false, code: 'USER_PROVIDER_KEY_INVALID' });
        expect(text).not.toContain(GOOD);
    });
});

describe('browser side header selection', () => {
    const settings = (defaultProvider: string, apiKeys: Record<string, string>) => ({
        preferences: { defaultProvider },
        providers: Object.fromEntries(Object.entries(apiKeys).map(([id, apiKey]) => [id, { apiKey, enabled: true, selectedModel: 'm' }])),
    }) as unknown as SettingsData;
    it('sends the Anthropic key as claude and the OpenAI key as openai, only for the matching request provider', () => {
        expect(userProviderKeyHeaders(settings('anthropic', { anthropic: GOOD }), 'claude')).toEqual({ [USER_PROVIDER_KEY_HEADER]: GOOD });
        expect(userProviderKeyHeaders(settings('openai', { openai: ` ${GOOD} ` }), 'openai')).toEqual({ [USER_PROVIDER_KEY_HEADER]: GOOD });
        expect(userProviderKeyHeaders(settings('openai', { openai: GOOD }), 'claude')).toEqual({});
        expect(userProviderKeyHeaders(settings('openai', { openai: GOOD }), undefined)).toEqual({});
        // Gemini uses the same Settings and server id; its key is sent only for a Gemini request.
        expect(userProviderKeyHeaders(settings('gemini', { gemini: ` ${GOOD} ` }), 'gemini')).toEqual({ [USER_PROVIDER_KEY_HEADER]: GOOD });
        expect(userProviderKeyHeaders(settings('gemini', { gemini: GOOD }), 'openai')).toEqual({});
        expect(userProviderKeyHeaders(settings('openai', { gemini: GOOD, openai: '' }), 'gemini')).toEqual({});
    });
    it('never sends another provider key, an unselected provider key, or an empty key', () => {
        expect(userProviderKeyHeaders(settings('alibaba', { alibaba: GOOD, openai: GOOD, anthropic: GOOD }), 'alibaba')).toEqual({});
        expect(userProviderKeyHeaders(settings('openai', { anthropic: GOOD, openai: '' }), 'openai')).toEqual({});
        expect(userProviderKeyHeaders(settings('openai', { openai: '   ' }), 'openai')).toEqual({});
        expect(userProviderKeyHeaders(undefined, 'openai')).toEqual({});
    });
    it('sends a malformed saved key so the server refuses it, never dropping it to the server key', () => {
        // The server alone validates the format; a space inside is a valid header value and is sent as typed (trimmed).
        expect(userProviderKeyHeaders(settings('openai', { openai: ' has space in it, more than twenty ' }), 'openai')).toEqual({ [USER_PROVIDER_KEY_HEADER]: 'has space in it, more than twenty' });
        expect(userProviderKeyHeaders(settings('openai', { openai: 'short' }), 'openai')).toEqual({ [USER_PROVIDER_KEY_HEADER]: 'short' });
        // A value that cannot be a header (non-ASCII or control characters) would make fetch throw: a fixed marker is sent instead.
        for (const value of [`${GOOD}\u00e9`, `${GOOD}\nx`]) {
            const sent = userProviderKeyHeaders(settings('anthropic', { anthropic: value }), 'claude')[USER_PROVIDER_KEY_HEADER];
            expect(sent).toBe('invalid');
            expect(validateUserProviderKey(sent)).toBeUndefined();
        }
    });
    it('reports readiness from a saved key for the selected Claude, OpenAI or Gemini provider only', () => {
        expect(hasBrowserKeyForSelectedProvider(settings('anthropic', { anthropic: GOOD }))).toBe(true);
        expect(hasBrowserKeyForSelectedProvider(settings('openai', { openai: GOOD }))).toBe(true);
        expect(hasBrowserKeyForSelectedProvider(settings('gemini', { gemini: GOOD }))).toBe(true);
        expect(hasBrowserKeyForSelectedProvider(settings('gemini', { openai: GOOD }))).toBe(false);
        expect(hasBrowserKeyForSelectedProvider(settings('openai', { openai: 'short' }))).toBe(true);
        expect(hasBrowserKeyForSelectedProvider(settings('openai', { openai: '  ' }))).toBe(false);
        expect(hasBrowserKeyForSelectedProvider(settings('openai', { anthropic: GOOD }))).toBe(false);
        expect(hasBrowserKeyForSelectedProvider(settings('alibaba', { alibaba: GOOD }))).toBe(false);
        expect(hasBrowserKeyForSelectedProvider(undefined)).toBe(false);
    });
});
