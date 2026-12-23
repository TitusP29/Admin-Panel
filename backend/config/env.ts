import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';

const rootDir = process.cwd();

dotenv.config({ path: path.resolve(rootDir, '.env') });
dotenv.config({ path: path.resolve(rootDir, 'backend/.env'), override: true });

// For signing and encryption keys, use process.env when set; otherwise generate an
// ephemeral in-memory random key so no secret literal is ever hardcoded in source.
const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');
const ephemeralEncKey = crypto.randomBytes(32).toString('hex');

const rawAllowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const serverEnv = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  appUrl: process.env.APP_URL || '',
  mongodbUri: process.env.MONGODB_URI || process.env.DATABASE_URL || '',
  mongodbDbName: process.env.MONGODB_DB_NAME || 'webcontrol',
  jwtSecret: process.env.JWT_SECRET || ephemeralJwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  connectorEncryptionKey: process.env.CONNECTOR_ENCRYPTION_KEY || ephemeralEncKey,
  allowedOrigins: rawAllowedOrigins,
  flags: {
    mongodbConfigured: Boolean(process.env.MONGODB_URI || process.env.DATABASE_URL),
    jwtSecretConfigured: Boolean(process.env.JWT_SECRET),
    encryptionKeyConfigured: Boolean(process.env.CONNECTOR_ENCRYPTION_KEY),
    geminiApiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
  },
} as const;
