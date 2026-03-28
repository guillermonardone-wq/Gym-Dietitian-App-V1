import { createCipheriv, createHash, randomBytes } from 'crypto';
import { getEncryptionSecret } from '@/lib/env';

const ENCRYPTION_SECRET = getEncryptionSecret();

function buildKey(): Buffer {
  return createHash('sha256').update(ENCRYPTION_SECRET).digest();
}

export function encryptString(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', buildKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    iv.toString('base64'),
    authTag.toString('base64'),
    encrypted.toString('base64'),
  ].join('.');
}
