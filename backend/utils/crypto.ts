import crypto from 'crypto';
import { serverEnv } from '../config/env.ts';

const SCRYPT_KEYLEN = 64;

/**
 * Hash a plaintext password using per-user random salt + scrypt.
 * Format: saltHex:derivedKeyHex
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${derived}`;
}

/**
 * Constant-time verification to prevent timing side-channel attacks.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function getEncryptionKeyBuffer(): Buffer {
  return crypto
    .createHash('sha256')
    .update(serverEnv.connectorEncryptionKey)
    .digest();
}

/**
 * Encrypt sensitive website connector tokens at rest with AES-256-GCM.
 * Format: ivHex:authTagHex:cipherHex
 */
export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKeyBuffer(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted secret payload');
  }
  const [ivHex, authTagHex, cipherHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKeyBuffer(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function maskSecret(token: string): string {
  const suffix = token.slice(-4) || '0000';
  return `wc_live_••••${suffix}`;
}

export function generateConnectorToken(): string {
  return `wc_live_${crypto.randomBytes(24).toString('hex')}`;
}

/**
 * Sign outbound connector payloads with HMAC-SHA256 for replay-safe verification.
 */
export function signWebhookPayload(secret: string, timestamp: string, body: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${body}`)
    .digest('hex');
}
