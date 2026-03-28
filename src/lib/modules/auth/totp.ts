import crypto from 'crypto';

/**
 * Simple TOTP (Time-based One-Time Password) implementation
 * RFC 6238 compliant for 2FA functionality
 */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_WINDOW = 30; // seconds
const TOTP_DIGITS = 6;

/**
 * Generate a random base32-encoded secret for TOTP
 */
export function generateTOTPSecret(length: number = 32): string {
  const bytes = crypto.randomBytes(Math.ceil((length * 5) / 8));
  return base32Encode(bytes);
}

/**
 * Base32 encode a buffer
 */
function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

/**
 * Base32 decode a string back to buffer
 */
function base32Decode(input: string): Buffer {
  const input_upper = input.toUpperCase();
  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < input_upper.length; i++) {
    const index = BASE32_ALPHABET.indexOf(input_upper[i]);
    if (index === -1) {
      throw new Error(`Invalid base32 character: ${input_upper[i]}`);
    }

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(output);
}

/**
 * HMAC-SHA1 based HOTP (HMAC One-Time Password)
 */
function hmacSHA1(secret: Buffer, counter: number): number {
  const hmac = crypto.createHmac('sha1', secret);
  const counterBuffer = Buffer.alloc(8);

  for (let i = 7; i >= 0; i--) {
    counterBuffer[i] = counter & 0xff;
    counter >>= 8;
  }

  hmac.update(counterBuffer);
  const digest = hmac.digest();
  const offset = digest[digest.length - 1] & 0xf;
  const value =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  return value;
}

/**
 * Generate current TOTP code from secret
 */
export function generateTOTPCode(secret: string): string {
  const secretBuffer = base32Decode(secret);
  const counter = Math.floor(Date.now() / 1000 / TOTP_WINDOW);
  const code = hmacSHA1(secretBuffer, counter) % Math.pow(10, TOTP_DIGITS);

  return code.toString().padStart(TOTP_DIGITS, '0');
}

/**
 * Verify a TOTP code against a secret
 * Allows for time drift (window) to account for clock skew
 * @param secret Base32-encoded TOTP secret
 * @param code 6-digit code to verify
 * @param window Number of time windows to check (default 1, meaning current ±30s)
 */
export function verifyTOTPCode(
  secret: string,
  code: string,
  window: number = 1
): boolean {
  if (!/^\d{6}$/.test(code)) {
    return false;
  }

  try {
    const secretBuffer = base32Decode(secret);
    const currentCounter = Math.floor(Date.now() / 1000 / TOTP_WINDOW);

    // Check current time window and adjacent windows for clock skew
    for (let i = -window; i <= window; i++) {
      const counter = currentCounter + i;
      const totp = hmacSHA1(secretBuffer, counter) % Math.pow(10, TOTP_DIGITS);
      const totpCode = totp.toString().padStart(TOTP_DIGITS, '0');

      if (totpCode === code) {
        return true;
      }
    }

    return false;
  } catch (error) {
    return false;
  }
}

/**
 * Generate otpauth URI for QR code generation
 * Can be used with libraries like qrcode to generate QR codes
 */
export function generateOTPAuthURI(
  secret: string,
  accountName: string,
  issuer: string = 'The Gym Dietitian'
): string {
  const params = new URLSearchParams({
    secret,
    issuer,
    accountname: accountName,
    algorithm: 'SHA1',
    digits: TOTP_DIGITS.toString(),
    period: TOTP_WINDOW.toString(),
  });

  return `otpauth://totp/${encodeURIComponent(accountName)}?${params.toString()}`;
}
