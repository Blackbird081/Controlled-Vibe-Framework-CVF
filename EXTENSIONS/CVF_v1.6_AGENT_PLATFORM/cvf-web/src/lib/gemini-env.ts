import {
  isProviderApiKeyConfiguredFromEnv,
  resolveProviderApiKeyFromEnv,
  resolveProviderApiKeySourceNameFromEnv,
} from './provider-api-key-env';

/**
 * CVF-specific name first, so the operator is never forced to set GEMINI_API_KEY or GOOGLE_API_KEY machine-wide
 * (other Google tools read those variables). GOOGLE_AI_API_KEY is the name the Web route has always read.
 */
export const GEMINI_API_KEY_ENV_NAMES = [
  'CVF_GEMINI_API_KEY',
  'GOOGLE_AI_API_KEY',
  'GEMINI_API_KEY',
] as const;

export function resolveGeminiApiKey(
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  return resolveProviderApiKeyFromEnv(GEMINI_API_KEY_ENV_NAMES, env);
}

export function resolveGeminiApiKeySourceName(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  return resolveProviderApiKeySourceNameFromEnv(GEMINI_API_KEY_ENV_NAMES, env);
}

export function isGeminiApiKeyConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return isProviderApiKeyConfiguredFromEnv(GEMINI_API_KEY_ENV_NAMES, env);
}
