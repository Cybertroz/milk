import * as nodemailer from 'nodemailer';
import type { BulkQuoteReceipt, OrderReceipt } from '../types/dairy.ts';

export interface SmtpConfig {
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export function resolveSmtpConfig(env: NodeJS.ProcessEnv = process.env): SmtpConfig {
  const host = (env.SMTP_HOST || '').trim();
  const port = Number(env.SMTP_PORT || '587') || 587;
  const secure = (env.SMTP_SECURE || '').trim().toLowerCase() === 'true' || port === 465;
  const user = (env.SMTP_USER || '').trim();
  const pass = (env.SMTP_PASS || '').trim();
  const from =
    (env.SMTP_FROM || '').trim() ||
    (user ? `Limuru Dairy Co-op <${user}>` : 'Limuru Dairy Co-op <no-reply@limurudairy.co.ke>');

  return {
    configured: Boolean(host && user && pass),
    host,
    port,
    secure,
    user,
    pass,
    from,
  };
}

let cachedTransporter: nodemailer.Transporter | null = null;
let cachedConfigKey = '';

export function clearSmtpTransporterCache(): void {
  cachedTransporter = null;
  cachedConfigKey = '';
}

function getTransporter(config: SmtpConfig): nodemailer.Transporter {
  const key = `${config.host}:${config.port}:${config.secure}:${config.user}`;
  if (cachedTransporter && cachedConfigKey === key) {
    return cachedTransporter;
  }
  cachedTransporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });
  cachedConfigKey = key;
  return cachedTransporter;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendVerificationOtpEmail(
  toEmail: string,
  code: string,
  expiresInMinutes: number,
  env: NodeJS.ProcessEnv = process.env
): Promise<{ sent: boolean; error?: string }> {
  const config = resolveSmtpConfig(env);
  if (!config.configured) {
    return { sent: false };
  }

  try {
    const transporter = getTransporter(config);
    await transporter.sendMail({
      from: config.from,
      to: toEmail,
      subject: `Your Limuru Dairy verification code: ${code}`,
      text: [
        `Limuru Dairy Farmers' Co-operative Society`,
        ``,
        `Your 6-digit email verification code is: ${code}`,
        `It expires in ${expiresInMinutes} minutes.`,
        ``,
        `If you did not request this code, please ignore this email.`,
      ].join('\n'),
      html: `
        <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #0d2433; max-width: 520px; margin: 0 auto; border: 1px solid #c3e8fb; border-radius: 12px; overflow: hidden;">
          <div style="background: #8fd5f7; padding: 18px 24px;">
            <strong style="font-size: 16px; color: #0d2433;">Limuru Dairy Farmers' Co-operative Society</strong>
          </div>
          <div style="padding: 24px; background: #ffffff;">
            <p style="margin: 0 0 12px;">Use the verification code below to sign in to your Limuru Fresh &amp; Relish account:</p>
            <div style="font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #0a74b5; background: #eef8fe; border: 1px solid #c3e8fb; padding: 14px 20px; text-align: center; border-radius: 8px; margin: 16px 0;">
              ${escapeHtml(code)}
            </div>
            <p style="margin: 12px 0 0; font-size: 13px; color: #475569;">This code expires in ${expiresInMinutes} minutes. Never share it with anyone.</p>
          </div>
        </div>
      `,
    });
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : 'SMTP delivery failed',
    };
  }
}

export async function sendOrderConfirmationEmail(
  order: OrderReceipt,
  env: NodeJS.ProcessEnv = process.env
): Promise<{ sent: boolean }> {
  const config = resolveSmtpConfig(env);
  if (!config.configured || !order.customerEmail) {
    return { sent: false };
  }

  try {
    const transporter = getTransporter(config);
    const linesText = order.items
      .map((i) => `- ${i.name} (${i.size}) x ${i.quantity}: KES ${i.lineTotalKes}`)
      .join('\n');
    const linesHtml = order.items
      .map(
        (i) =>
          `<tr><td style="padding:6px 0;border-bottom:1px solid #eef8fe;">${escapeHtml(
            i.name
          )} (${escapeHtml(i.size)}) × ${i.quantity}</td><td style="padding:6px 0;text-align:right;font-weight:700;border-bottom:1px solid #eef8fe;">KES ${
            i.lineTotalKes
          }</td></tr>`
      )
      .join('');

    await transporter.sendMail({
      from: config.from,
      to: order.customerEmail,
      subject: `Order Confirmed #${order.orderNumber} — Limuru Dairy Co-op`,
      text: [
        `Thank you ${order.customerName}!`,
        `Order Reference: ${order.orderNumber}`,
        `Delivery Corridor: ${order.deliveryZoneLabel || 'Limuru & Kiambu'}`,
        `Dispatch Window: ${order.deliveryWindowLabel || 'Morning Route'}`,
        `Payment Method: ${order.paymentMethod.toUpperCase()} (${order.paymentStatus || 'pending'})`,
        ``,
        `Items:`,
        linesText,
        ``,
        `Delivery Fee: KES ${order.deliveryFeeKes}`,
        `Total: KES ${order.totalKes}`,
        ``,
        `Questions? Call 020-2010611 or WhatsApp 0713-833814.`,
      ].join('\n'),
      html: `
        <div style="font-family: Arial, sans-serif; color: #0d2433; max-width: 560px; margin: 0 auto; border: 1px solid #c3e8fb; border-radius: 12px; overflow: hidden;">
          <div style="background: #0d2433; color: #ffffff; padding: 18px 24px;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 2px; color: #8fd5f7;">Limuru Fresh &amp; Relish</div>
            <div style="font-size: 18px; font-weight: 800; margin-top: 4px;">Order #${escapeHtml(
              order.orderNumber
            )} Confirmed</div>
          </div>
          <div style="padding: 24px; background: #ffffff;">
            <p style="margin: 0 0 12px;">Hello <strong>${escapeHtml(order.customerName)}</strong>, your cold-chain order has been received at Maziwa House.</p>
            <p style="margin: 0 0 16px; font-size: 13px; color: #334155;">
              <strong>Corridor:</strong> ${escapeHtml(order.deliveryZoneLabel || 'Kiambu & Nairobi')}<br/>
              <strong>Window:</strong> ${escapeHtml(order.deliveryWindowLabel || 'Morning Route')}<br/>
              <strong>Address:</strong> ${escapeHtml(order.address)}
            </p>
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">${linesHtml}</table>
            <div style="margin-top: 14px; padding-top: 12px; border-top: 2px solid #c3e8fb; text-align: right; font-size: 15px;">
              <strong>Total: KES ${order.totalKes}</strong>
            </div>
          </div>
        </div>
      `,
    });
    return { sent: true };
  } catch {
    return { sent: false };
  }
}

export async function sendOrderStatusUpdateEmail(
  order: OrderReceipt,
  stageLabel: string,
  detailMessage: string,
  env: NodeJS.ProcessEnv = process.env
): Promise<{ sent: boolean }> {
  const config = resolveSmtpConfig(env);
  if (!config.configured || !order.customerEmail) {
    return { sent: false };
  }

  try {
    const transporter = getTransporter(config);
    await transporter.sendMail({
      from: config.from,
      to: order.customerEmail,
      subject: `Order #${order.orderNumber} Update: ${stageLabel} — Limuru Dairy Co-op`,
      text: [
        `Hello ${order.customerName},`,
        ``,
        `Your order #${order.orderNumber} is now: ${stageLabel}`,
        detailMessage,
        ``,
        `Corridor: ${order.deliveryZoneLabel || 'Limuru & Kiambu'}`,
        `Arrival Window: ${order.deliveryWindowLabel || 'Morning Route'}`,
        `Total: KES ${order.totalKes} (${order.paymentMethod.toUpperCase()})`,
        ``,
        `Track live anytime via WhatsApp (0713-833814) by sending: TRACK ${order.orderNumber}`,
      ].join('\n'),
    });
    return { sent: true };
  } catch {
    return { sent: false };
  }
}

export async function sendQuoteConfirmationEmail(
  toEmail: string,
  quote: BulkQuoteReceipt,
  env: NodeJS.ProcessEnv = process.env
): Promise<{ sent: boolean }> {
  const config = resolveSmtpConfig(env);
  if (!config.configured || !toEmail) {
    return { sent: false };
  }

  try {
    const transporter = getTransporter(config);
    await transporter.sendMail({
      from: config.from,
      to: toEmail,
      subject: `Wholesale Bulk Quote #${quote.quoteNumber} — Limuru Dairy Co-op`,
      text: `Thank you ${quote.contactName} (${quote.organizationName}). Your wholesale quote #${quote.quoteNumber} totaling KES ${quote.estimatedTotalKes} (saving KES ${quote.totalSavingsKes}) has been logged with our dispatch desk.`,
    });
    return { sent: true };
  } catch {
    return { sent: false };
  }
}
