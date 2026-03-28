import { randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { SESSION } from '@/lib/constants';
import { getJwtSecret } from '@/lib/env';

const JWT_SECRET = getJwtSecret();
const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(payload: Record<string, any>): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: SESSION.MAX_AGE,
  });
}

export function verifyToken(token: string): Record<string, any> | null {
  try {
    return jwt.verify(token, JWT_SECRET) as Record<string, any>;
  } catch {
    return null;
  }
}

export function generateSessionId(): string {
  return jwt.sign({ id: randomUUID() }, JWT_SECRET, {
    expiresIn: SESSION.MAX_AGE,
  });
}
