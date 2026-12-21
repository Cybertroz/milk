import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOtpAuthUri,
  computeTotpCode,
  createTotpChallengeToken,
  decodeBase32,
  encodeBase32,
  generateRecoveryCodes,
  generateTotpSecretBase32,
  hashRecoveryCode,
  verifyAndConsumeRecoveryCode,
  verifyTotpChallengeToken,
  verifyTotpCode,
} from './totp.ts';

test('RFC 4648 Base32 encodes and decodes 160-bit TOTP secrets cleanly', () => {
  const secret = generateTotpSecretBase32();
  assert.match(secret, /^[A-Z2-7]{32}$/);
  const decoded = decodeBase32(secret);
  assert.ok(decoded && decoded.length === 20);
  assert.equal(encodeBase32(decoded), secret);
});

test('RFC 6238 TOTP verifies official test vector and rejects tampered or replayed codes', () => {
  // RFC 6238 Appendix B ASCII "12345678901234567890" -> Base32 GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ
  const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  const t = 59 * 1000;
  const code = computeTotpCode(rfcSecret, t, 30, 6);
  assert.equal(code, '287082');

  const valid = verifyTotpCode(rfcSecret, '287082', { nowMs: t, windowSteps: 1 });
  assert.equal(valid.valid, true);
  assert.equal(valid.matchedStep, 1);

  // Replay guard for the same step
  const replay = verifyTotpCode(rfcSecret, '287082', {
    nowMs: t,
    windowSteps: 1,
    lastUsedStep: 1,
  });
  assert.equal(replay.valid, false);
  assert.equal(replay.replayed, true);

  // ±1 time step tolerance (t + 30s = 89s)
  const drift = verifyTotpCode(rfcSecret, '287082', {
    nowMs: 89 * 1000,
    windowSteps: 1,
    lastUsedStep: 0,
  });
  assert.equal(drift.valid, true);
  assert.equal(drift.matchedStep, 1);

  // Wrong code fails
  const wrong = verifyTotpCode(rfcSecret, '000000', { nowMs: t });
  assert.equal(wrong.valid, false);
});

test('buildOtpAuthUri produces Google Authenticator compatible otpauth URL', () => {
  const uri = buildOtpAuthUri({
    secretBase32: 'JBSWY3DPEHPK3PXP',
    accountName: 'owner-admin',
    issuer: 'Limuru Dairy cPanel',
  });
  assert.ok(uri.startsWith('otpauth://totp/Limuru%20Dairy%20cPanel:owner-admin?'));
  assert.ok(uri.includes('secret=JBSWY3DPEHPK3PXP'));
  assert.ok(uri.includes('digits=6'));
});

test('single-use recovery codes hash, verify once, and consume cleanly', () => {
  const codes = generateRecoveryCodes(8);
  assert.equal(codes.length, 8);
  const hashes = codes.map(hashRecoveryCode);

  const firstTry = verifyAndConsumeRecoveryCode(codes[2], hashes);
  assert.equal(firstTry.matched, true);
  assert.equal(firstTry.remainingHashes.length, 7);

  // Reusing same code fails
  const secondTry = verifyAndConsumeRecoveryCode(codes[2], firstTry.remainingHashes);
  assert.equal(secondTry.matched, false);
});

test('signed TOTP challenge tokens verify cleanly and reject tampering or expiry', () => {
  const now = 1_750_000_000_000;
  const token = createTotpChallengeToken(
    { actor: 'owner-admin', role: 'owner', method: 'passcode' },
    now,
    300_000
  );
  const verified = verifyTotpChallengeToken(token, now + 1000);
  assert.ok(verified);
  assert.equal(verified?.actor, 'owner-admin');
  assert.equal(verified?.role, 'owner');

  const expired = verifyTotpChallengeToken(token, now + 400_000);
  assert.equal(expired, null);

  const tampered = `${token.slice(0, -4)}ffff`;
  assert.equal(verifyTotpChallengeToken(tampered, now + 1000), null);
});
