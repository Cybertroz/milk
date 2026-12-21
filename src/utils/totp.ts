import crypto from 'node:crypto';
import type { AdminRole } from '../types/dairy.ts';
import { hashLookupToken, timingSafeEqualAscii } from './serverSecurity.ts';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const EPHEMERAL_CHALLENGE_KEY = crypto.randomBytes(32).toString('hex');

function getTotpChallengeSigningKey(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16
    ? `totp:${configured}`
    : EPHEMERAL_CHALLENGE_KEY;
}

/**
 * Encodes raw bytes to unpadded RFC 4648 Base32 uppercase string.
 */
export function encodeBase32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < bytes.length; i += 1) {
    value = (value << 8) | bytes[i];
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
 * Decodes an RFC 4648 Base32 secret string into raw key bytes.
 */
export function decodeBase32(secret: string): Buffer | null {
  const cleaned = secret.toUpperCase().replace(/[\s=-]+/g, '');
  if (!cleaned || !/^[A-Z2-7]+$/.test(cleaned)) {
    return null;
  }

  let bits = 0;
  let value = 0;
  const out: number[] = [];

  for (let i = 0; i < cleaned.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx < 0) return null;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return out.length >= 10 ? Buffer.from(out) : null;
}

/**
 * Generates a fresh 160-bit cryptographically random Base32 TOTP secret
 * compatible with Google Authenticator, Authy, and 1Password.
 */
export function generateTotpSecretBase32(): string {
  return encodeBase32(crypto.randomBytes(20));
}

export function buildOtpAuthUri(options: {
  secretBase32: string;
  accountName: string;
  issuer?: string;
}): string {
  const issuer = (options.issuer || process.env.CMD_TOTP_ISSUER || 'Limuru Dairy cPanel').trim();
  const account = (options.accountName || 'owner-admin').trim();
  const cleanSecret = options.secretBase32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  const params = new URLSearchParams({
    secret: cleanSecret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

/**
 * Computes the 6-digit RFC 6238 TOTP code for a given Base32 secret & timestamp.
 */
export function computeTotpCode(
  secretBase32: string,
  epochMs = Date.now(),
  periodSec = 30,
  digits = 6
): string | null {
  const key = decodeBase32(secretBase32);
  if (!key) return null;

  const counter = Math.floor(epochMs / 1000 / periodSec);
  const counterBuf = Buffer.alloc(8);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  counterBuf.writeUInt32BE(high, 0);
  counterBuf.writeUInt32BE(low, 4);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binaryCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const mod = 10 ** digits;
  return String(binaryCode % mod).padStart(digits, '0');
}

export interface TotpVerifyResult {
  valid: boolean;
  matchedStep: number | null;
  replayed?: boolean;
}

/**
 * Verifies a 6-digit Google Authenticator TOTP code with ±1 window (90s drift tolerance)
 * and replay prevention across the same 30-second time step.
 */
export function verifyTotpCode(
  secretBase32: string,
  submittedCode: unknown,
  options: {
    nowMs?: number;
    periodSec?: number;
    windowSteps?: number;
    lastUsedStep?: number | null;
  } = {}
): TotpVerifyResult {
  const raw = typeof submittedCode === 'string' ? submittedCode.replace(/\s+/g, '') : '';
  if (!/^\d{6}$/.test(raw)) {
    return { valid: false, matchedStep: null };
  }

  const nowMs = options.nowMs ?? Date.now();
  const periodSec = options.periodSec ?? 30;
  const windowSteps = Math.max(0, Math.min(2, options.windowSteps ?? 1));
  const currentStep = Math.floor(nowMs / 1000 / periodSec);

  for (let delta = -windowSteps; delta <= windowSteps; delta += 1) {
    const step = currentStep + delta;
    if (step < 0) continue;
    const expected = computeTotpCode(secretBase32, step * periodSec * 1000, periodSec, 6);
    if (expected && timingSafeEqualAscii(raw, expected)) {
      if (
        typeof options.lastUsedStep === 'number' &&
        step <= options.lastUsedStep
      ) {
        return { valid: false, matchedStep: step, replayed: true };
      }
      return { valid: true, matchedStep: step };
    }
  }

  return { valid: false, matchedStep: null };
}

/**
 * Generates human-friendly single-use backup recovery codes (XXXX-XXXX).
 */
export function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let c = 0; c < count; c += 1) {
    let raw = '';
    for (let i = 0; i < 8; i += 1) {
      raw += RECOVERY_ALPHABET[crypto.randomInt(0, RECOVERY_ALPHABET.length)];
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4)}`);
  }
  return codes;
}

export function normalizeRecoveryCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

export function hashRecoveryCode(code: string): string {
  const clean = normalizeRecoveryCode(code);
  return hashLookupToken(`recovery:${clean}`);
}

export function verifyAndConsumeRecoveryCode(
  submitted: unknown,
  hashedCodes: string[]
): { matched: boolean; remainingHashes: string[] } {
  const clean = normalizeRecoveryCode(submitted);
  if (clean.length !== 8 || !Array.isArray(hashedCodes) || hashedCodes.length === 0) {
    return { matched: false, remainingHashes: hashedCodes || [] };
  }
  const targetHash = hashRecoveryCode(clean);
  let matchedIdx = -1;
  for (let i = 0; i < hashedCodes.length; i += 1) {
    if (timingSafeEqualAscii(targetHash, hashedCodes[i])) {
      matchedIdx = i;
      break;
    }
  }
  if (matchedIdx < 0) {
    return { matched: false, remainingHashes: hashedCodes };
  }
  const remainingHashes = hashedCodes.filter((_, idx) => idx !== matchedIdx);
  return { matched: true, remainingHashes };
}

export interface TotpChallengePayload {
  actor: string;
  userKey?: string;
  role: AdminRole;
  method: 'passcode' | 'email';
  exp: number;
}

export function createTotpChallengeToken(
  payload: Omit<TotpChallengePayload, 'exp'>,
  nowMs = Date.now(),
  ttlMs = 5 * 60_000
): string {
  const fullPayload: TotpChallengePayload = {
    ...payload,
    userKey: (payload.userKey || payload.actor).trim(),
    exp: nowMs + ttlMs,
  };
  const payloadB64 = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sigHex = crypto
    .createHmac('sha256', getTotpChallengeSigningKey())
    .update(`cmd-2fa:${payloadB64}`)
    .digest('hex');
  return `${payloadB64}.${sigHex}`;
}

export function verifyTotpChallengeToken(
  token: unknown,
  nowMs = Date.now()
): TotpChallengePayload | null {
  if (typeof token !== 'string') return null;
  const trimmed = token.trim();
  const dotIdx = trimmed.indexOf('.');
  if (dotIdx <= 0) return null;
  const payloadB64 = trimmed.slice(0, dotIdx);
  const sig = trimmed.slice(dotIdx + 1);
  if (!/^[a-f0-9]{64}$/i.test(sig)) return null;

  const expectedSig = crypto
    .createHmac('sha256', getTotpChallengeSigningKey())
    .update(`cmd-2fa:${payloadB64}`)
    .digest('hex');

  if (!timingSafeEqualAscii(sig.toLowerCase(), expectedSig.toLowerCase())) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as Partial<TotpChallengePayload>;
    const validRoles = new Set(['owner', 'dispatcher', 'tracker', 'sales']);
    if (
      !parsed ||
      typeof parsed.actor !== 'string' ||
      !parsed.actor.trim() ||
      typeof parsed.role !== 'string' ||
      !validRoles.has(parsed.role) ||
      (parsed.method !== 'passcode' && parsed.method !== 'email') ||
      typeof parsed.exp !== 'number' ||
      nowMs > parsed.exp
    ) {
      return null;
    }
    return {
      actor: parsed.actor.trim(),
      userKey:
        typeof parsed.userKey === 'string' && parsed.userKey.trim()
          ? parsed.userKey.trim()
          : parsed.actor.trim(),
      role: parsed.role as AdminRole,
      method: parsed.method,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
