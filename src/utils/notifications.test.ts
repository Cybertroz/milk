import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildOrderStageNotificationCopy,
  dispatchAutomatedOrderNotifications,
  extractOrderNumberFromWhatsAppText,
  maskKenyanPhoneForLog,
  resolveNotificationConfig,
  verifyMetaWebhookSignature,
} from './notifications.ts';
import { buildWhatsAppTrackOrderUrl, createOrderReceipt } from './catalog.ts';
import { orderRealtimeHub } from './orderRealtime.ts';

test('buildWhatsAppTrackOrderUrl generates clean sanitized WhatsApp tracking link', () => {
  const url = buildWhatsAppTrackOrderUrl('ldf-12345678', {
    phone: '0713833814\n\r',
    customerName: 'Wanjiku\u0000 Kamau',
    status: 'dispatched',
  });
  assert.ok(url.startsWith('https://wa.me/254713833814?text='));
  const decoded = decodeURIComponent(url.split('?text=')[1]);
  assert.match(decoded, /^TRACK LDF-12345678/m);
  assert.match(decoded, /Name: Wanjiku Kamau/);
  assert.match(decoded, /Last known stage: dispatched/);
});

test('buildOrderStageNotificationCopy formats SMS and WhatsApp real-time stage alerts', () => {
  const receipt = createOrderReceipt(
    [{ productId: 'lala-plain-1l', quantity: 2 }],
    {
      fullName: 'Samuel Njuguna',
      phone: '0713833814',
      address: 'Tigoni Ridge, Limuru',
      paymentMethod: 'mpesa',
      deliveryZoneId: 'limuru-tigoni',
      deliveryWindowId: 'morning',
    },
    { orderNumber: 'LDF-99887766', persisted: true }
  );

  receipt.status = 'dispatched';
  const copy = buildOrderStageNotificationCopy(
    receipt,
    'dispatched',
    'https://limurudairy.example'
  );
  assert.match(copy.smsText, /LDF-99887766/);
  assert.match(copy.smsText, /TRACK LDF-99887766/);
  assert.match(copy.whatsappText, /Out for Chilled Van Delivery/);
  assert.match(copy.whatsappText, /https:\/\/limurudairy\.example\/#track=LDF-99887766/);
});

test('dispatchAutomatedOrderNotifications degrades cleanly without credentials and builds tracking link', async () => {
  const receipt = createOrderReceipt(
    [{ productId: 'strawberry-500ml', quantity: 4 }],
    {
      fullName: 'Mary Njeri',
      phone: '0712345678',
      address: 'Ruaka Town',
      paymentMethod: 'cash',
      deliveryZoneId: 'kiambu-ruaka',
      deliveryWindowId: 'afternoon',
    },
    { orderNumber: 'LDF-55443322', persisted: true }
  );

  const result = await dispatchAutomatedOrderNotifications(receipt, 'confirmed', {
    env: {},
    appUrl: 'https://limuru.test',
  });

  assert.equal(result.whatsappTrackUrl.includes('TRACK%20LDF-55443322'), true);
  assert.equal(result.events.length, 2);
  assert.equal(result.events[0].channel, 'sms');
  assert.equal(result.events[0].status, 'skipped_unconfigured');
  assert.equal(result.events[1].channel, 'whatsapp');
  assert.equal(result.events[1].status, 'queued_whatsapp_link');
  assert.equal(maskKenyanPhoneForLog('0712345678'), '+25471****678');
});

test('verifyMetaWebhookSignature validates HMAC-SHA256 webhook payloads securely', () => {
  const secret = 'test-whatsapp-secret-123';
  const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
  const validSig =
    'sha256=' + crypto.createHmac('sha256', secret).update(payload).digest('hex');

  assert.equal(verifyMetaWebhookSignature(payload, validSig, secret), true);
  assert.equal(verifyMetaWebhookSignature(payload, 'sha256=deadbeef', secret), false);
  assert.equal(verifyMetaWebhookSignature(payload, undefined, secret), false);
  assert.equal(extractOrderNumberFromWhatsAppText('Track ldf-44556677 please'), 'LDF-44556677');
  assert.equal(extractOrderNumberFromWhatsAppText('hello status'), null);
});

test('resolveNotificationConfig detects Africa Talking / Twilio / Meta WhatsApp Cloud API correctly', () => {
  const cfg = resolveNotificationConfig({
    AT_USERNAME: 'limuru',
    AT_API_KEY: 'at-test-key',
    WHATSAPP_CLOUD_TOKEN: 'wa-token',
    WHATSAPP_PHONE_NUMBER_ID: '123456789',
  });
  assert.equal(cfg.smsProvider, 'africastalking');
  assert.equal(cfg.whatsappProvider, 'meta_cloud');
});

test('orderRealtimeHub publishes live stage updates to subscribed listeners', () => {
  const receipt = createOrderReceipt(
    [{ productId: 'vanilla-500ml', quantity: 2 }],
    {
      fullName: 'Peter Kamau',
      phone: '0722000111',
      address: 'Westlands',
      paymentMethod: 'cash',
    },
    { orderNumber: 'LDF-77889900', persisted: true }
  );

  let receivedReason = '';
  const unsubscribe = orderRealtimeHub.subscribe('LDF-77889900', (evt) => {
    receivedReason = evt.reason;
  });
  orderRealtimeHub.publish('LDF-77889900', receipt, 'status_updated');
  unsubscribe();
  assert.equal(receivedReason, 'status_updated');
});
