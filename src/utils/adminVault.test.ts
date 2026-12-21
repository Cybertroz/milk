import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIntegrationsEnvOverlay,
  createAuditLogEntry,
  createEmptyIntegrationsConfig,
  decryptJsonPayload,
  encryptJsonPayload,
  maskIntegrationsForClient,
  mergeIntegrationsUpdate,
} from './adminVault.ts';

test('encryptJsonPayload and decryptJsonPayload round-trip and reject tampering', () => {
  const key = 'super-strong-test-vault-key-123456';
  const payload = { secret: 'daraja_live_secret_xyz', env: 'production' };
  const encrypted = encryptJsonPayload(payload, key);

  assert.ok(!encrypted.includes('daraja_live_secret_xyz'));
  assert.deepEqual(decryptJsonPayload(encrypted, key), payload);
  assert.equal(decryptJsonPayload(encrypted, 'wrong-key-value-1234567890'), null);

  const buf = Buffer.from(encrypted, 'base64');
  buf[buf.length - 1] ^= 0xff;
  assert.equal(decryptJsonPayload(buf.toString('base64'), key), null);
});

test('maskIntegrationsForClient never exposes plaintext secrets', () => {
  const config = createEmptyIntegrationsConfig();
  config.mpesa.env = 'production';
  config.mpesa.shortCode = '174379';
  config.mpesa.tillNumber = '554433';
  config.mpesa.consumerKey = 'CK_VERY_SECRET_9876';
  config.mpesa.consumerSecret = 'CS_SUPER_SECRET_5432';
  config.mpesa.passkey = 'PK_PRIVATE_PASSKEY_1111';
  config.smtp.host = 'smtp.example.com';
  config.smtp.user = 'mailer@example.com';
  config.smtp.pass = 'MAIL_PASS_SECRET_9999';

  const masked = maskIntegrationsForClient(config, {});
  const json = JSON.stringify(masked);

  assert.ok(!json.includes('CK_VERY_SECRET_9876'));
  assert.ok(!json.includes('CS_SUPER_SECRET_5432'));
  assert.ok(!json.includes('PK_PRIVATE_PASSKEY_1111'));
  assert.ok(!json.includes('MAIL_PASS_SECRET_9999'));
  assert.equal(masked.mpesa.isConfigured, true);
  assert.equal(masked.mpesa.consumerKey.hint, '••••9876');
  assert.equal(masked.mpesa.consumerKey.source, 'cpanel');
  assert.equal(masked.smtp.isConfigured, true);
});

test('mergeIntegrationsUpdate preserves existing secrets on blank input and supports clearing', () => {
  const existing = createEmptyIntegrationsConfig();
  existing.mpesa.consumerKey = 'OLD_KEY_1234';
  existing.mpesa.consumerSecret = 'OLD_SECRET_5678';

  const { next, changedSections } = mergeIntegrationsUpdate(
    existing,
    {
      mpesa: {
        env: 'production',
        shortCode: '400200',
        consumerKey: '',
        clearConsumerSecret: true,
      },
    },
    'admin@limurudairy.co.ke'
  );

  assert.equal(next.mpesa.env, 'production');
  assert.equal(next.mpesa.shortCode, '400200');
  assert.equal(next.mpesa.consumerKey, 'OLD_KEY_1234');
  assert.equal(next.mpesa.consumerSecret, '');
  assert.deepEqual(changedSections, ['M-Pesa Daraja']);
});

test('buildIntegrationsEnvOverlay lets cPanel saved keys override base env', () => {
  const saved = createEmptyIntegrationsConfig();
  saved.mpesa.env = 'sandbox';
  saved.mpesa.shortCode = '174379';
  saved.mpesa.consumerKey = 'CPANEL_KEY';
  saved.whatsapp.phoneNumberId = '12345';
  saved.whatsapp.cloudToken = 'WA_TOKEN_ABC';

  const overlay = buildIntegrationsEnvOverlay(saved, {
    MPESA_CONSUMER_KEY: 'ENV_KEY',
    MPESA_PASSKEY: 'ENV_PASSKEY',
  });

  assert.equal(overlay.MPESA_CONSUMER_KEY, 'CPANEL_KEY');
  assert.equal(overlay.MPESA_PASSKEY, 'ENV_PASSKEY');
  assert.equal(overlay.WHATSAPP_PHONE_NUMBER_ID, '12345');
  assert.equal(overlay.WHATSAPP_CLOUD_TOKEN, 'WA_TOKEN_ABC');
});

test('createAuditLogEntry creates sanitized structured entry', () => {
  const entry = createAuditLogEntry(
    'dispatch-staff',
    'update_order_status',
    'LDF-123456',
    'Updated status to dispatched'
  );
  assert.ok(entry.id.startsWith('aud_'));
  assert.equal(entry.actor, 'dispatch-staff');
  assert.equal(entry.target, 'LDF-123456');
  assert.ok(entry.at.length > 10);
});
