import { describe, expect, it } from 'vitest';

import {
  GEMINI_API_KEY_ENV_NAMES,
  isGeminiApiKeyConfigured,
  resolveGeminiApiKey,
  resolveGeminiApiKeySourceName,
} from './gemini-env';

function mockEnv(values: Record<string, string>): NodeJS.ProcessEnv {
  return values as NodeJS.ProcessEnv;
}

describe('gemini-env', () => {
  it('prefers CVF_GEMINI_API_KEY, then GOOGLE_AI_API_KEY, then GEMINI_API_KEY', () => {
    expect(resolveGeminiApiKey(mockEnv({ CVF_GEMINI_API_KEY: 'cvf-key', GOOGLE_AI_API_KEY: 'google-key', GEMINI_API_KEY: 'machine-key' }))).toBe('cvf-key');
    expect(resolveGeminiApiKey(mockEnv({ GOOGLE_AI_API_KEY: 'google-key', GEMINI_API_KEY: 'machine-key' }))).toBe('google-key');
    expect(resolveGeminiApiKey(mockEnv({ GEMINI_API_KEY: 'machine-key' }))).toBe('machine-key');
  });

  it('skips blank names and never reads GOOGLE_API_KEY', () => {
    expect(resolveGeminiApiKey(mockEnv({ CVF_GEMINI_API_KEY: '   ', GEMINI_API_KEY: 'machine-key' }))).toBe('machine-key');
    expect(resolveGeminiApiKey(mockEnv({ GOOGLE_API_KEY: 'other-tool-key' }))).toBeUndefined();
  });

  it('trims the returned key and reports the winning source name without its value', () => {
    expect(resolveGeminiApiKey(mockEnv({ CVF_GEMINI_API_KEY: '  padded-key  ' }))).toBe('padded-key');
    expect(resolveGeminiApiKeySourceName(mockEnv({ CVF_GEMINI_API_KEY: 'k' }))).toBe('CVF_GEMINI_API_KEY');
    expect(resolveGeminiApiKeySourceName(mockEnv({ GOOGLE_AI_API_KEY: 'k' }))).toBe('GOOGLE_AI_API_KEY');
    expect(resolveGeminiApiKeySourceName(mockEnv({ GEMINI_API_KEY: 'k' }))).toBe('GEMINI_API_KEY');
    expect(resolveGeminiApiKeySourceName(mockEnv({}))).toBeNull();
  });

  it('reports configured state only when a non-empty key is available', () => {
    expect(isGeminiApiKeyConfigured(mockEnv({ GOOGLE_AI_API_KEY: 'key' }))).toBe(true);
    expect(isGeminiApiKeyConfigured(mockEnv({ GEMINI_API_KEY: '   ' }))).toBe(false);
    expect(isGeminiApiKeyConfigured(mockEnv({}))).toBe(false);
  });

  it('documents the env order', () => {
    expect(GEMINI_API_KEY_ENV_NAMES).toEqual(['CVF_GEMINI_API_KEY', 'GOOGLE_AI_API_KEY', 'GEMINI_API_KEY']);
  });
});
