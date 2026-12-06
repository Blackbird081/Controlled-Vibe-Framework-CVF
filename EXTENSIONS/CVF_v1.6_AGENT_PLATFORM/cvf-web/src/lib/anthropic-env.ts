import {
  isProviderApiKeyConfiguredFromEnv,
  resolveProviderApiKeyFromEnv,
  resolveProviderApiKeySourceNameFromEnv,
} from './provider-api-key-env';

/**
 * CVF-specific name first, so the operator is never forced to set ANTHROPIC_API_KEY machine-wide
 * (other Anthropic tools read that variable).
 */
export const ANTHROPIC_API_KEY_ENV_NAMES = [
  'CVF_ANTHROPIC_API_KEY',
  'ANTHROPIC_API_KEY',
] as const;

export function resolveAnthropicApiKey(
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  return resolveProviderApiKeyFromEnv(ANTHROPIC_API_KEY_ENV_NAMES, env);
}

export function resolveAnthropicApiKeySourceName(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  return resolveProviderApiKeySourceNameFromEnv(ANTHROPIC_API_KEY_ENV_NAMES, env);
}

export function isAnthropicApiKeyConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return isProviderApiKeyConfiguredFromEnv(ANTHROPIC_API_KEY_ENV_NAMES, env);
}
