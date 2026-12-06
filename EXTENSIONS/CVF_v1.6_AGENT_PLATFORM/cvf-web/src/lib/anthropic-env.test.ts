import { describe, expect, it } from 'vitest';

import {
  ANTHROPIC_API_KEY_ENV_NAMES,
  isAnthropicApiKeyConfigured,
  resolveAnthropicApiKey,
  resolveAnthropicApiKeySourceName,
} from './anthropic-env';

function mockEnv(values: Record<string, string>): NodeJS.ProcessEnv {
  return values as NodeJS.ProcessEnv;
}

describe('anthropic-env', () => {
  it('prefers CVF_ANTHROPIC_API_KEY over ANTHROPIC_API_KEY', () => {
    expect(resolveAnthropicApiKey(mockEnv({
      CVF_ANTHROPIC_API_KEY: 'cvf-key',
      ANTHROPIC_API_KEY: 'machine-key',
    }))).toBe('cvf-key');
  });

  it('falls back to ANTHROPIC_API_KEY when the CVF name is absent or blank', () => {
    expect(resolveAnthropicApiKey(mockEnv({ ANTHROPIC_API_KEY: 'machine-key' }))).toBe('machine-key');
    expect(resolveAnthropicApiKey(mockEnv({ CVF_ANTHROPIC_API_KEY: '   ', ANTHROPIC_API_KEY: 'machine-key' }))).toBe('machine-key');
  });

  it('trims the returned key and reports the winning source name without its value', () => {
    expect(resolveAnthropicApiKey(mockEnv({ CVF_ANTHROPIC_API_KEY: '  padded-key  ' }))).toBe('padded-key');
    expect(resolveAnthropicApiKeySourceName(mockEnv({ CVF_ANTHROPIC_API_KEY: 'k' }))).toBe('CVF_ANTHROPIC_API_KEY');
    expect(resolveAnthropicApiKeySourceName(mockEnv({ ANTHROPIC_API_KEY: 'k' }))).toBe('ANTHROPIC_API_KEY');
    expect(resolveAnthropicApiKeySourceName(mockEnv({}))).toBeNull();
  });

  it('reports configured state only when a non-empty key is available', () => {
    expect(isAnthropicApiKeyConfigured(mockEnv({ CVF_ANTHROPIC_API_KEY: 'key' }))).toBe(true);
    expect(isAnthropicApiKeyConfigured(mockEnv({ ANTHROPIC_API_KEY: 'key' }))).toBe(true);
    expect(isAnthropicApiKeyConfigured(mockEnv({ ANTHROPIC_API_KEY: '   ' }))).toBe(false);
    expect(isAnthropicApiKeyConfigured(mockEnv({}))).toBe(false);
    expect(resolveAnthropicApiKey(mockEnv({}))).toBeUndefined();
  });

  it('documents the env order', () => {
    expect(ANTHROPIC_API_KEY_ENV_NAMES).toEqual(['CVF_ANTHROPIC_API_KEY', 'ANTHROPIC_API_KEY']);
  });
});
