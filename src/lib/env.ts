function requireEnv(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`${name} environment variable is required`);
  }

  return value;
}

export function getJwtSecret(): string {
  return requireEnv('JWT_SECRET');
}

export function getEncryptionSecret(): string {
  return requireEnv('ENCRYPTION_KEY');
}

export function getAnthropicApiKey(): string {
  return requireEnv('ANTHROPIC_API_KEY');
}

export const DEFAULT_ANTHROPIC_MODEL = 'claude-fable-5';
export const DEFAULT_ANTHROPIC_FALLBACK_MODEL = 'claude-opus-4-8';

export function getAnthropicModel(): string {
  return process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_ANTHROPIC_MODEL;
}

export function getAnthropicFallbackModel(): string {
  return (
    process.env.ANTHROPIC_FALLBACK_MODEL?.trim() ||
    DEFAULT_ANTHROPIC_FALLBACK_MODEL
  );
}
