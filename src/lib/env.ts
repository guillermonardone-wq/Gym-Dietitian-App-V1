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

export function getAnthropicModel(): string {
  return process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-4-20250514';
}
