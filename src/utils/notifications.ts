import crypto from 'node:crypto';
import type { NotificationDispatchEvent, OrderReceipt } from '../types/dairy.ts';
import { buildWhatsAppTrackOrderUrl } from './catalog.ts';
import { sendOrderConfirmationEmail, sendOrderStatusUpdateEmail, resolveSmtpConfig } from './mailer.ts';
import { normalizeKenyanPhone, sanitizeTextInput } from './security.ts';

export type OrderNotificationTrigger =
  | 'confirmed'
  | 'payment_paid'
  | 'packing'
  | 'dispatched'
  | 'delivered'
  | 'manual_sync';

export interface NotificationChannelConfig {
  smsProvider: 'africastalking' | 'twilio' | null;
  whatsappProvider: 'meta_cloud' | 'twilio' | null;
  emailConfigured: boolean;
  atUsername: string;
  atApiKey: string;
  atSenderId: string;
  twilioSid: string;
  twilioToken: string;
  twilioSmsFrom: string;
  twilioWhatsappFrom: string;
  waCloudToken: string;
  waPhoneNumberId: string;
  waVerifyToken: string;
  waAppSecret: string;
  waDispatchDeskPhone254: string | null;
}

export function resolveNotificationConfig(
  env: NodeJS.ProcessEnv = process.env
): NotificationChannelConfig {
  const atUsername = (env.AT_USERNAME || '').trim();
  const atApiKey = (env.AT_API_KEY || '').trim();
  const atSenderId = (env.AT_SENDER_ID || '').trim();

  const twilioSid = (env.TWILIO_ACCOUNT_SID || '').trim();
  const twilioToken = (env.TWILIO_AUTH_TOKEN || '').trim();
  const twilioSmsFrom = (env.TWILIO_SMS_FROM || '').trim();
  const twilioWhatsappFrom = (env.TWILIO_WHATSAPP_FROM || '').trim();

  const waCloudToken = (env.WHATSAPP_CLOUD_TOKEN || '').trim();
  const waPhoneNumberId = (env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const waVerifyToken = (env.WHATSAPP_VERIFY_TOKEN || '').trim();
  const waAppSecret = (env.WHATSAPP_APP_SECRET || '').trim();
  const waDispatchDeskPhone254 = normalizeKenyanPhone(
    env.WHATSAPP_NOTIFY_DISPATCH_TO || ''
  );

  const smsProvider =
    atUsername && atApiKey
      ? 'africastalking'
      : twilioSid && twilioToken && twilioSmsFrom
        ? 'twilio'
        : null;

  const whatsappProvider =
    waCloudToken && waPhoneNumberId
      ? 'meta_cloud'
      : twilioSid && twilioToken && twilioWhatsappFrom
        ? 'twilio'
        : null;

  return {
    smsProvider,
    whatsappProvider,
    emailConfigured: resolveSmtpConfig(env).configured,
    atUsername,
    atApiKey,
    atSenderId,
    twilioSid,
    twilioToken,
    twilioSmsFrom,
    twilioWhatsappFrom,
    waCloudToken,
    waPhoneNumberId,
    waVerifyToken,
    waAppSecret,
    waDispatchDeskPhone254,
  };
}

export function maskKenyanPhoneForLog(rawPhone: string): string {
  const normalized = normalizeKenyanPhone(rawPhone);
  if (!normalized || normalized.length < 9) return '+254****';
  return `+${normalized.slice(0, 5)}****${normalized.slice(-3)}`;
}

export function formatStageLabel(status: OrderReceipt['status']): string {
  switch (status) {
    case 'packing':
      return 'Packing in Cold Room (Maziwa House)';
    case 'dispatched':
      return 'Out for Chilled Van Delivery (< 4°C)';
    case 'delivered':
      return 'Delivered Fresh';
    case 'confirmed':
    default:
      return 'Order Confirmed';
  }
}

export function buildOrderStageNotificationCopy(
  order: OrderReceipt,
  trigger: OrderNotificationTrigger,
  appUrl?: string
): {
  stageLabel: string;
  smsText: string;
  whatsappText: string;
} {
  const stageLabel = formatStageLabel(order.status);
  const safeOrderNo = sanitizeTextInput(order.orderNumber, 24).toUpperCase();
  const safeName = sanitizeTextInput(order.customerName, 80) || 'Customer';
  const safeZone = sanitizeTextInput(order.deliveryZoneLabel || 'Limuru & Kiambu', 120);
  const safeWindow = sanitizeTextInput(
    order.deliveryWindowLabel || order.estimatedDelivery || 'Scheduled Van Route',
    120
  );
  const cleanOrigin = (appUrl || '').trim().replace(/\/+$/, '');
  const webTrackUrl = cleanOrigin ? `${cleanOrigin}/#track=${encodeURIComponent(safeOrderNo)}` : '';
  const paymentNote =
    order.paymentMethod === 'mpesa' && order.paymentStatus === 'paid'
      ? `M-Pesa Till Paid${order.mpesaReceiptNumber ? ` (${order.mpesaReceiptNumber})` : ''}`
      : order.paymentMethod === 'mpesa'
        ? 'M-Pesa Till Pending'
        : 'Cash on Delivery';

  let headline = `Order #${safeOrderNo} confirmed`;
  let detail = `Your fresh dairy basket is queued at Maziwa House.`;

  if (trigger === 'payment_paid') {
    headline = `M-Pesa payment received for #${safeOrderNo}`;
    detail = `Paid KES ${order.totalKes}. Queued in our chilled dispatch bay (<4°C).`;
  } else if (trigger === 'packing' || order.status === 'packing') {
    headline = `Order #${safeOrderNo} is packing at Maziwa House`;
    detail = `Your yoghurts & milk are being chilled below 4°C for loading.`;
  } else if (trigger === 'dispatched' || order.status === 'dispatched') {
    headline = `Order #${safeOrderNo} is out for delivery`;
    detail = `Our refrigerated van is heading to ${safeZone} (${safeWindow}).`;
  } else if (trigger === 'delivered' || order.status === 'delivered') {
    headline = `Order #${safeOrderNo} delivered`;
    detail = `Enjoy your Limuru Fresh & Relish order!`;
  } else if (trigger === 'manual_sync') {
    headline = `Live status for #${safeOrderNo}: ${stageLabel}`;
    detail = `${paymentNote} · Corridor: ${safeZone} (${safeWindow}).`;
  }

  const smsText = [
    `Limuru Dairy: ${headline}.`,
    detail,
    `Total KES ${order.totalKes}.`,
    `Track on WhatsApp 0713833814 with: TRACK ${safeOrderNo}`,
  ]
    .join(' ')
    .slice(0, 315);

  const whatsappLines = [
    `*Limuru Dairy Co-op · Cold-Chain Dispatch*`,
    ``,
    `Hello *${safeName}*,`,
    `*${headline}*`,
    detail,
    ``,
    `*Stage:* ${stageLabel}`,
    `*Payment:* ${paymentNote} · *KES ${order.totalKes}*`,
    `*Corridor:* ${safeZone}`,
    `*Window:* ${safeWindow}`,
  ];
  if (webTrackUrl) {
    whatsappLines.push(`*Live Status:* ${webTrackUrl}`);
  }
  whatsappLines.push(``, `Reply *TRACK ${safeOrderNo}* anytime for real-time updates.`);

  return {
    stageLabel,
    smsText,
    whatsappText: whatsappLines.join('\n'),
  };
}

async function sendViaAfricasTalking(
  config: NotificationChannelConfig,
  to254: string,
  message: string
): Promise<boolean> {
  const isSandbox = config.atUsername.toLowerCase() === 'sandbox';
  const endpoint = isSandbox
    ? 'https://api.sandbox.africastalking.com/version1/messaging'
    : 'https://api.africastalking.com/version1/messaging';

  const body = new URLSearchParams({
    username: config.atUsername,
    to: `+${to254}`,
    message,
  });
  if (config.atSenderId) {
    body.set('from', config.atSenderId);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      apiKey: config.atApiKey,
    },
    body: body.toString(),
    signal: AbortSignal.timeout(6000),
  });
  return res.ok;
}

async function sendViaTwilio(
  config: NotificationChannelConfig,
  toE164: string,
  fromE164: string,
  message: string
): Promise<boolean> {
  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
    config.twilioSid
  )}/Messages.json`;
  const auth = Buffer.from(`${config.twilioSid}:${config.twilioToken}`).toString('base64');
  const body = new URLSearchParams({
    To: toE164,
    From: fromE164,
    Body: message,
  });

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
    signal: AbortSignal.timeout(6000),
  });
  return res.ok;
}

export async function sendMetaWhatsAppText(
  config: NotificationChannelConfig,
  to254: string,
  textBody: string
): Promise<boolean> {
  if (!config.waCloudToken || !config.waPhoneNumberId) return false;

  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(
    config.waPhoneNumberId
  )}/messages`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.waCloudToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: to254,
      type: 'text',
      text: {
        preview_url: false,
        body: textBody.slice(0, 4096),
      },
    }),
    signal: AbortSignal.timeout(6000),
  });
  return res.ok;
}

export async function dispatchAutomatedOrderNotifications(
  order: OrderReceipt,
  trigger: OrderNotificationTrigger,
  options?: { appUrl?: string; env?: NodeJS.ProcessEnv }
): Promise<{
  events: NotificationDispatchEvent[];
  whatsappTrackUrl: string;
}> {
  const config = resolveNotificationConfig(options?.env ?? process.env);
  const recipient254 = normalizeKenyanPhone(order.phone);
  const maskedPhone = maskKenyanPhoneForLog(order.phone);
  const copy = buildOrderStageNotificationCopy(order, trigger, options?.appUrl);
  const whatsappTrackUrl = buildWhatsAppTrackOrderUrl(order.orderNumber, {
    phone: order.phone,
    customerName: order.customerName,
    status: order.status,
  });
  const sentAt = new Date().toLocaleTimeString('en-KE', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const events: NotificationDispatchEvent[] = [];

  // 1. Automated SMS
  if (!recipient254) {
    events.push({
      channel: 'sms',
      status: 'failed',
      provider: config.smsProvider ?? 'sms-gateway',
      recipientMasked: maskedPhone,
      summary: 'SMS skipped: customer phone number did not normalize to +254.',
      sentAt,
    });
  } else if (config.smsProvider === 'africastalking') {
    let ok = false;
    try {
      ok = await sendViaAfricasTalking(config, recipient254, copy.smsText);
    } catch {
      ok = false;
    }
    events.push({
      channel: 'sms',
      status: ok ? 'sent' : 'failed',
      provider: "Africa's Talking SMS",
      recipientMasked: maskedPhone,
      summary: ok
        ? `Automated SMS dispatched (${copy.stageLabel}).`
        : "Africa's Talking SMS request did not complete cleanly.",
      sentAt,
    });
  } else if (config.smsProvider === 'twilio') {
    let ok = false;
    try {
      ok = await sendViaTwilio(
        config,
        `+${recipient254}`,
        config.twilioSmsFrom,
        copy.smsText
      );
    } catch {
      ok = false;
    }
    events.push({
      channel: 'sms',
      status: ok ? 'sent' : 'failed',
      provider: 'Twilio SMS',
      recipientMasked: maskedPhone,
      summary: ok
        ? `Automated SMS dispatched (${copy.stageLabel}).`
        : 'Twilio SMS request did not complete cleanly.',
      sentAt,
    });
  } else {
    events.push({
      channel: 'sms',
      status: 'skipped_unconfigured',
      provider: "Africa's Talking / Twilio SMS",
      recipientMasked: maskedPhone,
      summary: 'Add AT_API_KEY + AT_USERNAME (or TWILIO_* keys) to dispatch carrier SMS.',
      sentAt,
    });
  }

  // 2. Automated WhatsApp Business Notification (+ direct live WhatsApp track link)
  if (!recipient254) {
    events.push({
      channel: 'whatsapp',
      status: 'queued_whatsapp_link',
      provider: 'WhatsApp Live Link',
      recipientMasked: maskedPhone,
      summary: 'Interactive WhatsApp real-time track link ready.',
      sentAt,
    });
  } else if (config.whatsappProvider === 'meta_cloud') {
    let ok = false;
    try {
      ok = await sendMetaWhatsAppText(config, recipient254, copy.whatsappText);
      if (config.waDispatchDeskPhone254 && trigger === 'confirmed') {
        void sendMetaWhatsAppText(
          config,
          config.waDispatchDeskPhone254,
          `[NEW ORDER #${order.orderNumber}] KES ${order.totalKes} · ${order.deliveryZoneLabel ?? ''} · ${order.phone}`
        ).catch(() => {});
      }
    } catch {
      ok = false;
    }
    events.push({
      channel: 'whatsapp',
      status: ok ? 'sent' : 'queued_whatsapp_link',
      provider: 'WhatsApp Cloud API',
      recipientMasked: maskedPhone,
      summary: ok
        ? `Automated WhatsApp status alert sent (${copy.stageLabel}).`
        : 'WhatsApp Cloud push pending retry; 1-tap WhatsApp tracking ready.',
      sentAt,
    });
  } else if (config.whatsappProvider === 'twilio') {
    let ok = false;
    try {
      const fromAddr = config.twilioWhatsappFrom.startsWith('whatsapp:')
        ? config.twilioWhatsappFrom
        : `whatsapp:${config.twilioWhatsappFrom}`;
      ok = await sendViaTwilio(
        config,
        `whatsapp:+${recipient254}`,
        fromAddr,
        copy.whatsappText
      );
    } catch {
      ok = false;
    }
    events.push({
      channel: 'whatsapp',
      status: ok ? 'sent' : 'queued_whatsapp_link',
      provider: 'Twilio WhatsApp',
      recipientMasked: maskedPhone,
      summary: ok
        ? `Automated WhatsApp status alert sent (${copy.stageLabel}).`
        : 'Twilio WhatsApp push pending; 1-tap WhatsApp tracking ready.',
      sentAt,
    });
  } else {
    events.push({
      channel: 'whatsapp',
      status: 'queued_whatsapp_link',
      provider: 'WhatsApp Direct Sync',
      recipientMasked: maskedPhone,
      summary: '1-tap real-time WhatsApp tracking ready (set WHATSAPP_CLOUD_TOKEN for auto-push).',
      sentAt,
    });
  }

  // 3. Automated Email Notification (SMTP)
  if (config.emailConfigured && order.customerEmail) {
    const emailEnv = options?.env ?? process.env;
    const emailResult =
      trigger === 'confirmed' || trigger === 'payment_paid'
        ? await sendOrderConfirmationEmail(order, emailEnv)
        : await sendOrderStatusUpdateEmail(
            order,
            copy.stageLabel,
            `${copy.stageLabel} for ${order.deliveryZoneLabel || 'Limuru & Kiambu'}.`,
            emailEnv
          );
    events.push({
      channel: 'email',
      status: emailResult.sent ? 'sent' : 'failed',
      provider: 'SMTP Mailer',
      recipientMasked: order.customerEmail,
      summary: emailResult.sent
        ? `Receipt & status update emailed to ${order.customerEmail}.`
        : 'Email dispatch failed.',
      sentAt,
    });
  }

  return { events, whatsappTrackUrl };
}

export function verifyMetaWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  appSecret: string
): boolean {
  if (!appSecret) return true;
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) return false;
  const providedHex = signatureHeader.slice(7).trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(providedHex)) return false;

  const expectedHex = crypto
    .createHmac('sha256', appSecret)
    .update(rawBody)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(providedHex, 'hex'),
    Buffer.from(expectedHex, 'hex')
  );
}

export function extractOrderNumberFromWhatsAppText(text: string): string | null {
  const match = text.toUpperCase().match(/\b(LDF-\d{4,8})\b/);
  return match ? match[1] : null;
}
