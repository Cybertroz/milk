import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AuditLogEntry, DispatchAutomationConfig } from '../types/dairy.ts';
import { sanitizeTextInput } from './security.ts';

export interface StoredTotpVaultConfig {
  enabled: boolean;
  secret: string;
  pendingSecret: string;
  issuer: string;
  requireDispatcher: boolean;
  lastUsedStep: number | null;
  recoveryHashes: string[];
  enabledAt?: string;
  pendingReauthAt?: number;
}

export interface StoredIntegrationsConfig {
  mpesa: {
    env: 'sandbox' | 'production';
    transactionType: 'CustomerBuyGoodsOnline' | 'CustomerPayBillOnline';
    shortCode: string;
    tillNumber: string;
    partyB: string;
    consumerKey: string;
    consumerSecret: string;
    passkey: string;
    callbackUrl: string;
    callbackSecret: string;
  };
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    from: string;
  };
  whatsapp: {
    phoneNumberId: string;
    cloudToken: string;
    verifyToken: string;
    appSecret: string;
    notifyDispatchTo: string;
  };
  sms: {
    atUsername: string;
    atApiKey: string;
    atSenderId: string;
    twilioAccountSid: string;
    twilioAuthToken: string;
    twilioSmsFrom: string;
    twilioWhatsappFrom: string;
  };
  automation?: DispatchAutomationConfig;
  totp?: StoredTotpVaultConfig;
  totpUsers?: Record<string, StoredTotpVaultConfig>;
  updatedAt?: string;
  updatedBy?: string;
}

export interface MaskedSecretField {
  configured: boolean;
  hint: string;
  source: 'cpanel' | 'env' | 'none';
}

export interface PublicIntegrationsStatus {
  mpesa: {
    env: 'sandbox' | 'production';
    transactionType: 'CustomerBuyGoodsOnline' | 'CustomerPayBillOnline';
    shortCode: string;
    tillNumber: string;
    partyB: string;
    callbackUrl: string;
    consumerKey: MaskedSecretField;
    consumerSecret: MaskedSecretField;
    passkey: MaskedSecretField;
    callbackSecret: MaskedSecretField;
    isConfigured: boolean;
  };
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    from: string;
    pass: MaskedSecretField;
    isConfigured: boolean;
  };
  whatsapp: {
    phoneNumberId: string;
    notifyDispatchTo: string;
    cloudToken: MaskedSecretField;
    verifyToken: MaskedSecretField;
    appSecret: MaskedSecretField;
    isConfigured: boolean;
  };
  sms: {
    atUsername: string;
    atSenderId: string;
    twilioAccountSid: string;
    twilioSmsFrom: string;
    twilioWhatsappFrom: string;
    atApiKey: MaskedSecretField;
    twilioAuthToken: MaskedSecretField;
    isConfigured: boolean;
  };
  automation: DispatchAutomationConfig;
  totp: {
    enabled: boolean;
    source: 'env' | 'cpanel' | 'none';
    issuer: string;
    requireDispatcher: boolean;
    remainingRecoveryCodes: number;
    enabledAt?: string;
  };
  updatedAt?: string;
  updatedBy?: string;
}

export function createEmptyIntegrationsConfig(): StoredIntegrationsConfig {
  return {
    mpesa: {
      env: 'sandbox',
      transactionType: 'CustomerBuyGoodsOnline',
      shortCode: '',
      tillNumber: '',
      partyB: '',
      consumerKey: '',
      consumerSecret: '',
      passkey: '',
      callbackUrl: '',
      callbackSecret: '',
    },
    smtp: {
      host: '',
      port: 587,
      secure: false,
      user: '',
      pass: '',
      from: '',
    },
    whatsapp: {
      phoneNumberId: '',
      cloudToken: '',
      verifyToken: '',
      appSecret: '',
      notifyDispatchTo: '',
    },
    sms: {
      atUsername: '',
      atApiKey: '',
      atSenderId: '',
      twilioAccountSid: '',
      twilioAuthToken: '',
      twilioSmsFrom: '',
      twilioWhatsappFrom: '',
    },
    automation: {
      autoPackingOnPaid: true,
      autoProgressEnabled: false,
      packAfterMinutes: 5,
      dispatchAfterMinutes: 45,
      deliverAfterMinutes: 150,
    },
    totp: {
      enabled: false,
      secret: '',
      pendingSecret: '',
      issuer: 'Limuru Dairy cPanel',
      requireDispatcher: false,
      lastUsedStep: null,
      recoveryHashes: [],
    },
    totpUsers: {},
  };
}

export function createEmptyUserTotpRecord(
  issuer = 'Limuru Dairy cPanel'
): StoredTotpVaultConfig {
  return {
    enabled: false,
    secret: '',
    pendingSecret: '',
    issuer,
    requireDispatcher: false,
    lastUsedStep: null,
    recoveryHashes: [],
  };
}

export function normalizeTotpUserKey(rawKey: string): string {
  return rawKey.trim().toLowerCase().slice(0, 120) || 'owner-admin';
}

export function resolveUserTotpRecord(
  saved: StoredIntegrationsConfig | null | undefined,
  userKey: string,
  allowLegacyOwnerFallback = false
): StoredTotpVaultConfig | null {
  const cleanKey = normalizeTotpUserKey(userKey);
  const perUser = saved?.totpUsers?.[cleanKey];
  if (perUser) return perUser;
  if (allowLegacyOwnerFallback && saved?.totp && (saved.totp.enabled || saved.totp.pendingSecret)) {
    return saved.totp;
  }
  return null;
}

export function maskUserTotpStatus(
  saved: StoredIntegrationsConfig | null | undefined,
  userKey: string,
  allowLegacyOwnerFallback = false,
  baseEnv: NodeJS.ProcessEnv = process.env
) {
  const cleanKey = normalizeTotpUserKey(userKey);
  const envSecret = allowLegacyOwnerFallback ? (baseEnv.CMD_TOTP_SECRET || '').trim() : '';
  const record = resolveUserTotpRecord(saved, cleanKey, allowLegacyOwnerFallback);
  if (envSecret) {
    return {
      enabled: true,
      source: 'env' as const,
      issuer: (baseEnv.CMD_TOTP_ISSUER || 'Limuru Dairy cPanel').trim(),
      requireDispatcher:
        (baseEnv.CMD_TOTP_REQUIRE_DISPATCHER || '').toLowerCase() === 'true' ||
        Boolean(record?.requireDispatcher),
      remainingRecoveryCodes: Array.isArray(record?.recoveryHashes) ? record.recoveryHashes.length : 0,
      enabledAt: record?.enabledAt,
      userKey: cleanKey,
    };
  }
  if (record?.enabled && record.secret.trim()) {
    return {
      enabled: true,
      source: 'cpanel' as const,
      issuer: record.issuer || 'Limuru Dairy cPanel',
      requireDispatcher: Boolean(record.requireDispatcher),
      remainingRecoveryCodes: Array.isArray(record.recoveryHashes) ? record.recoveryHashes.length : 0,
      enabledAt: record.enabledAt,
      userKey: cleanKey,
    };
  }
  return {
    enabled: false,
    source: 'none' as const,
    issuer: record?.issuer || 'Limuru Dairy cPanel',
    requireDispatcher: false,
    remainingRecoveryCodes: 0,
    userKey: cleanKey,
  };
}

export function maskSecretHint(value: string): string {
  const clean = value.trim();
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

function buildSecretField(cpanelValue: string, envValue: string | undefined): MaskedSecretField {
  if (cpanelValue && cpanelValue.trim()) {
    return {
      configured: true,
      hint: maskSecretHint(cpanelValue),
      source: 'cpanel',
    };
  }
  const cleanEnv = (envValue ?? '').trim();
  if (cleanEnv) {
    return {
      configured: true,
      hint: maskSecretHint(cleanEnv),
      source: 'env',
    };
  }
  return { configured: false, hint: '', source: 'none' };
}

function pickStr(cpanelVal: string, envVal: string | undefined): string {
  return cpanelVal.trim() || (envVal ?? '').trim();
}

export function buildIntegrationsEnvOverlay(
  saved: StoredIntegrationsConfig | null | undefined,
  baseEnv: NodeJS.ProcessEnv = process.env
): NodeJS.ProcessEnv {
  const s = saved ?? createEmptyIntegrationsConfig();
  const out: NodeJS.ProcessEnv = { ...baseEnv };

  const setIf = (key: string, val: string) => {
    const clean = val.trim();
    if (clean) out[key] = clean;
  };

  if (s.mpesa.shortCode || s.mpesa.tillNumber || s.mpesa.consumerKey || s.mpesa.passkey) {
    out.MPESA_ENV = s.mpesa.env;
    out.MPESA_TRANSACTION_TYPE = s.mpesa.transactionType;
  } else if (s.mpesa.env) {
    out.MPESA_ENV = baseEnv.MPESA_ENV || s.mpesa.env;
  }
  setIf('MPESA_SHORTCODE', s.mpesa.shortCode);
  setIf('MPESA_TILL_NUMBER', s.mpesa.tillNumber);
  setIf('MPESA_PARTY_B', s.mpesa.partyB);
  setIf('MPESA_CONSUMER_KEY', s.mpesa.consumerKey);
  setIf('MPESA_CONSUMER_SECRET', s.mpesa.consumerSecret);
  setIf('MPESA_PASSKEY', s.mpesa.passkey);
  setIf('MPESA_CALLBACK_URL', s.mpesa.callbackUrl);
  setIf('MPESA_CALLBACK_SECRET', s.mpesa.callbackSecret);

  setIf('SMTP_HOST', s.smtp.host);
  if (s.smtp.host && Number.isFinite(s.smtp.port) && s.smtp.port > 0) {
    out.SMTP_PORT = String(s.smtp.port);
    out.SMTP_SECURE = s.smtp.secure ? 'true' : 'false';
  }
  setIf('SMTP_USER', s.smtp.user);
  setIf('SMTP_PASS', s.smtp.pass);
  setIf('SMTP_FROM', s.smtp.from);

  setIf('WHATSAPP_PHONE_NUMBER_ID', s.whatsapp.phoneNumberId);
  setIf('WHATSAPP_CLOUD_TOKEN', s.whatsapp.cloudToken);
  setIf('WHATSAPP_VERIFY_TOKEN', s.whatsapp.verifyToken);
  setIf('WHATSAPP_APP_SECRET', s.whatsapp.appSecret);
  setIf('WHATSAPP_NOTIFY_DISPATCH_TO', s.whatsapp.notifyDispatchTo);

  setIf('AT_USERNAME', s.sms.atUsername);
  setIf('AT_API_KEY', s.sms.atApiKey);
  setIf('AT_SENDER_ID', s.sms.atSenderId);
  setIf('TWILIO_ACCOUNT_SID', s.sms.twilioAccountSid);
  setIf('TWILIO_AUTH_TOKEN', s.sms.twilioAuthToken);
  setIf('TWILIO_SMS_FROM', s.sms.twilioSmsFrom);
  setIf('TWILIO_WHATSAPP_FROM', s.sms.twilioWhatsappFrom);

  if (s.automation) {
    out.MPESA_AUTO_PACKING_ON_PAID = String(Boolean(s.automation.autoPackingOnPaid));
    out.AUTO_DISPATCH_STATUS_ENABLED = String(Boolean(s.automation.autoProgressEnabled));
    out.AUTO_PACK_AFTER_MINUTES = String(Math.max(1, Math.round(s.automation.packAfterMinutes || 5)));
    out.AUTO_DISPATCH_AFTER_MINUTES = String(Math.max(2, Math.round(s.automation.dispatchAfterMinutes || 45)));
    out.AUTO_DELIVER_AFTER_MINUTES = String(Math.max(5, Math.round(s.automation.deliverAfterMinutes || 150)));
  }

  if (s.totp?.enabled && s.totp.secret.trim()) {
    if (!(baseEnv.CMD_TOTP_SECRET || '').trim()) {
      out.CMD_TOTP_SECRET = s.totp.secret.trim();
    }
    if (s.totp.issuer.trim()) {
      out.CMD_TOTP_ISSUER = s.totp.issuer.trim();
    }
    out.CMD_TOTP_REQUIRE_DISPATCHER = String(Boolean(s.totp.requireDispatcher));
  }

  return out;
}

export function maskIntegrationsForClient(
  saved: StoredIntegrationsConfig | null | undefined,
  baseEnv: NodeJS.ProcessEnv = process.env
): PublicIntegrationsStatus {
  const s = saved ?? createEmptyIntegrationsConfig();
  const envOverlay = buildIntegrationsEnvOverlay(s, baseEnv);

  const mpesaEnv =
    (envOverlay.MPESA_ENV ?? 'sandbox').trim().toLowerCase() === 'production'
      ? 'production'
      : 'sandbox';
  const txType =
    (envOverlay.MPESA_TRANSACTION_TYPE ?? 'CustomerBuyGoodsOnline').trim() ===
    'CustomerPayBillOnline'
      ? 'CustomerPayBillOnline'
      : 'CustomerBuyGoodsOnline';

  const consumerKey = buildSecretField(s.mpesa.consumerKey, baseEnv.MPESA_CONSUMER_KEY);
  const consumerSecret = buildSecretField(s.mpesa.consumerSecret, baseEnv.MPESA_CONSUMER_SECRET);
  const passkey = buildSecretField(s.mpesa.passkey, baseEnv.MPESA_PASSKEY);
  const callbackSecret = buildSecretField(s.mpesa.callbackSecret, baseEnv.MPESA_CALLBACK_SECRET);
  const shortCode = pickStr(s.mpesa.shortCode, baseEnv.MPESA_SHORTCODE);
  const tillNumber = pickStr(s.mpesa.tillNumber, baseEnv.MPESA_TILL_NUMBER);
  const partyB = pickStr(s.mpesa.partyB, baseEnv.MPESA_PARTY_B);
  const resolvedCode = shortCode || tillNumber;
  const resolvedPartyB = txType === 'CustomerBuyGoodsOnline' ? tillNumber || partyB || resolvedCode : partyB || resolvedCode;

  const smtpHost = pickStr(s.smtp.host, baseEnv.SMTP_HOST);
  const smtpUser = pickStr(s.smtp.user, baseEnv.SMTP_USER);
  const smtpPass = buildSecretField(s.smtp.pass, baseEnv.SMTP_PASS);
  const smtpPort = s.smtp.host
    ? s.smtp.port
    : Number(baseEnv.SMTP_PORT || '587') || 587;
  const smtpSecure = s.smtp.host
    ? s.smtp.secure
    : (baseEnv.SMTP_SECURE || '').toLowerCase() === 'true' || smtpPort === 465;

  const waPhoneNumberId = pickStr(s.whatsapp.phoneNumberId, baseEnv.WHATSAPP_PHONE_NUMBER_ID);
  const waCloudToken = buildSecretField(s.whatsapp.cloudToken, baseEnv.WHATSAPP_CLOUD_TOKEN);
  const waVerifyToken = buildSecretField(s.whatsapp.verifyToken, baseEnv.WHATSAPP_VERIFY_TOKEN);
  const waAppSecret = buildSecretField(s.whatsapp.appSecret, baseEnv.WHATSAPP_APP_SECRET);

  const atUsername = pickStr(s.sms.atUsername, baseEnv.AT_USERNAME);
  const atApiKey = buildSecretField(s.sms.atApiKey, baseEnv.AT_API_KEY);
  const twilioSid = pickStr(s.sms.twilioAccountSid, baseEnv.TWILIO_ACCOUNT_SID);
  const twilioAuthToken = buildSecretField(s.sms.twilioAuthToken, baseEnv.TWILIO_AUTH_TOKEN);
  const twilioSmsFrom = pickStr(s.sms.twilioSmsFrom, baseEnv.TWILIO_SMS_FROM);
  const twilioWhatsappFrom = pickStr(s.sms.twilioWhatsappFrom, baseEnv.TWILIO_WHATSAPP_FROM);

  return {
    mpesa: {
      env: mpesaEnv,
      transactionType: txType,
      shortCode,
      tillNumber,
      partyB,
      callbackUrl: pickStr(s.mpesa.callbackUrl, baseEnv.MPESA_CALLBACK_URL),
      consumerKey,
      consumerSecret,
      passkey,
      callbackSecret,
      isConfigured: Boolean(
        consumerKey.configured &&
          consumerSecret.configured &&
          passkey.configured &&
          /^\d{4,10}$/.test(resolvedCode) &&
          /^\d{4,10}$/.test(resolvedPartyB)
      ),
    },
    smtp: {
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      user: smtpUser,
      from: pickStr(s.smtp.from, baseEnv.SMTP_FROM),
      pass: smtpPass,
      isConfigured: Boolean(smtpHost && smtpUser && smtpPass.configured),
    },
    whatsapp: {
      phoneNumberId: waPhoneNumberId,
      notifyDispatchTo: pickStr(s.whatsapp.notifyDispatchTo, baseEnv.WHATSAPP_NOTIFY_DISPATCH_TO),
      cloudToken: waCloudToken,
      verifyToken: waVerifyToken,
      appSecret: waAppSecret,
      isConfigured: Boolean(waPhoneNumberId && waCloudToken.configured),
    },
    sms: {
      atUsername,
      atSenderId: pickStr(s.sms.atSenderId, baseEnv.AT_SENDER_ID),
      twilioAccountSid: twilioSid,
      twilioSmsFrom,
      twilioWhatsappFrom,
      atApiKey,
      twilioAuthToken,
      isConfigured: Boolean(
        (atUsername && atApiKey.configured) ||
          (twilioSid && twilioAuthToken.configured && twilioSmsFrom)
      ),
    },
    automation: {
      autoPackingOnPaid:
        s.automation?.autoPackingOnPaid ??
        ((envOverlay.MPESA_AUTO_PACKING_ON_PAID || 'true').toLowerCase() !== 'false'),
      autoProgressEnabled:
        s.automation?.autoProgressEnabled ??
        ((envOverlay.AUTO_DISPATCH_STATUS_ENABLED || 'false').toLowerCase() === 'true'),
      packAfterMinutes:
        Number(s.automation?.packAfterMinutes || envOverlay.AUTO_PACK_AFTER_MINUTES || 5) || 5,
      dispatchAfterMinutes:
        Number(s.automation?.dispatchAfterMinutes || envOverlay.AUTO_DISPATCH_AFTER_MINUTES || 45) || 45,
      deliverAfterMinutes:
        Number(s.automation?.deliverAfterMinutes || envOverlay.AUTO_DELIVER_AFTER_MINUTES || 150) || 150,
    },
    totp: (() => {
      const envSecret = (baseEnv.CMD_TOTP_SECRET || '').trim();
      const envReqDisp = (baseEnv.CMD_TOTP_REQUIRE_DISPATCHER || '').toLowerCase() === 'true';
      if (envSecret) {
        return {
          enabled: true,
          source: 'env' as const,
          issuer: (baseEnv.CMD_TOTP_ISSUER || 'Limuru Dairy cPanel').trim(),
          requireDispatcher: envReqDisp || Boolean(s.totp?.requireDispatcher),
          remainingRecoveryCodes: Array.isArray(s.totp?.recoveryHashes) ? s.totp.recoveryHashes.length : 0,
          enabledAt: s.totp?.enabledAt,
        };
      }
      if (s.totp?.enabled && s.totp.secret.trim()) {
        return {
          enabled: true,
          source: 'cpanel' as const,
          issuer: s.totp.issuer || 'Limuru Dairy cPanel',
          requireDispatcher: Boolean(s.totp.requireDispatcher),
          remainingRecoveryCodes: Array.isArray(s.totp.recoveryHashes) ? s.totp.recoveryHashes.length : 0,
          enabledAt: s.totp.enabledAt,
        };
      }
      return {
        enabled: false,
        source: 'none' as const,
        issuer: s.totp?.issuer || 'Limuru Dairy cPanel',
        requireDispatcher: false,
        remainingRecoveryCodes: 0,
      };
    })(),
    updatedAt: s.updatedAt,
    updatedBy: s.updatedBy,
  };
}

function sanitizeSafeUrl(val: unknown): string {
  const raw = typeof val === 'string' ? val.trim() : '';
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().replace(/\/+$/, '').slice(0, 320);
    }
  } catch {
    return '';
  }
  return '';
}

function mergeSecretUpdate(
  existing: string,
  incoming: unknown,
  clearFlag: unknown
): string {
  if (clearFlag === true) return '';
  if (typeof incoming === 'string') {
    const clean = incoming.trim().slice(0, 512);
    if (clean) return clean;
  }
  return existing;
}

export function mergeIntegrationsUpdate(
  existing: StoredIntegrationsConfig,
  rawPatch: unknown,
  actor: string
): { next: StoredIntegrationsConfig; changedSections: string[] } {
  const p = (rawPatch && typeof rawPatch === 'object' ? rawPatch : {}) as Record<string, any>;
  const changedSections: string[] = [];

  const empty = createEmptyIntegrationsConfig();
  const next: StoredIntegrationsConfig = {
    mpesa: { ...existing.mpesa },
    smtp: { ...existing.smtp },
    whatsapp: { ...existing.whatsapp },
    sms: { ...existing.sms },
    automation: { ...(existing.automation ?? empty.automation!) },
    totp: existing.totp ? { ...existing.totp } : { ...empty.totp! },
    totpUsers: existing.totpUsers ? { ...existing.totpUsers } : {},
    updatedAt: new Date().toISOString(),
    updatedBy: sanitizeTextInput(actor, 120),
  };

  if (p.mpesa && typeof p.mpesa === 'object') {
    const m = p.mpesa;
    if (m.env === 'production' || m.env === 'sandbox') next.mpesa.env = m.env;
    if (m.transactionType === 'CustomerPayBillOnline' || m.transactionType === 'CustomerBuyGoodsOnline') {
      next.mpesa.transactionType = m.transactionType;
    }
    if (typeof m.shortCode === 'string') {
      next.mpesa.shortCode = m.shortCode.replace(/\D/g, '').slice(0, 10);
    }
    if (typeof m.tillNumber === 'string') {
      next.mpesa.tillNumber = m.tillNumber.replace(/\D/g, '').slice(0, 10);
    }
    if (typeof m.partyB === 'string') {
      next.mpesa.partyB = m.partyB.replace(/\D/g, '').slice(0, 10);
    }
    if (typeof m.callbackUrl === 'string') {
      next.mpesa.callbackUrl = m.callbackUrl.trim() ? sanitizeSafeUrl(m.callbackUrl) : '';
    }
    next.mpesa.consumerKey = mergeSecretUpdate(existing.mpesa.consumerKey, m.consumerKey, m.clearConsumerKey);
    next.mpesa.consumerSecret = mergeSecretUpdate(existing.mpesa.consumerSecret, m.consumerSecret, m.clearConsumerSecret);
    next.mpesa.passkey = mergeSecretUpdate(existing.mpesa.passkey, m.passkey, m.clearPasskey);
    next.mpesa.callbackSecret = mergeSecretUpdate(existing.mpesa.callbackSecret, m.callbackSecret, m.clearCallbackSecret);
    changedSections.push('M-Pesa Daraja');
  }

  if (p.smtp && typeof p.smtp === 'object') {
    const sm = p.smtp;
    if (typeof sm.host === 'string') next.smtp.host = sanitizeTextInput(sm.host, 160);
    const portNum = Number(sm.port);
    if (Number.isFinite(portNum) && portNum >= 1 && portNum <= 65535) {
      next.smtp.port = Math.round(portNum);
    }
    if (typeof sm.secure === 'boolean') next.smtp.secure = sm.secure;
    if (typeof sm.user === 'string') next.smtp.user = sanitizeTextInput(sm.user, 160);
    if (typeof sm.from === 'string') next.smtp.from = sanitizeTextInput(sm.from, 160);
    next.smtp.pass = mergeSecretUpdate(existing.smtp.pass, sm.pass, sm.clearPass);
    changedSections.push('SMTP Email');
  }

  if (p.whatsapp && typeof p.whatsapp === 'object') {
    const wa = p.whatsapp;
    if (typeof wa.phoneNumberId === 'string') {
      next.whatsapp.phoneNumberId = wa.phoneNumberId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    }
    if (typeof wa.notifyDispatchTo === 'string') {
      next.whatsapp.notifyDispatchTo = sanitizeTextInput(wa.notifyDispatchTo, 32);
    }
    next.whatsapp.cloudToken = mergeSecretUpdate(existing.whatsapp.cloudToken, wa.cloudToken, wa.clearCloudToken);
    next.whatsapp.verifyToken = mergeSecretUpdate(existing.whatsapp.verifyToken, wa.verifyToken, wa.clearVerifyToken);
    next.whatsapp.appSecret = mergeSecretUpdate(existing.whatsapp.appSecret, wa.appSecret, wa.clearAppSecret);
    changedSections.push('WhatsApp Cloud API');
  }

  if (p.sms && typeof p.sms === 'object') {
    const sms = p.sms;
    if (typeof sms.atUsername === 'string') next.sms.atUsername = sanitizeTextInput(sms.atUsername, 80);
    if (typeof sms.atSenderId === 'string') next.sms.atSenderId = sanitizeTextInput(sms.atSenderId, 24);
    if (typeof sms.twilioAccountSid === 'string') next.sms.twilioAccountSid = sanitizeTextInput(sms.twilioAccountSid, 64);
    if (typeof sms.twilioSmsFrom === 'string') next.sms.twilioSmsFrom = sanitizeTextInput(sms.twilioSmsFrom, 32);
    if (typeof sms.twilioWhatsappFrom === 'string') next.sms.twilioWhatsappFrom = sanitizeTextInput(sms.twilioWhatsappFrom, 40);
    next.sms.atApiKey = mergeSecretUpdate(existing.sms.atApiKey, sms.atApiKey, sms.clearAtApiKey);
    next.sms.twilioAuthToken = mergeSecretUpdate(existing.sms.twilioAuthToken, sms.twilioAuthToken, sms.clearTwilioAuthToken);
    changedSections.push('SMS Gateway');
  }

  if (p.automation && typeof p.automation === 'object' && next.automation) {
    const au = p.automation;
    if (typeof au.autoPackingOnPaid === 'boolean') {
      next.automation.autoPackingOnPaid = au.autoPackingOnPaid;
    }
    if (typeof au.autoProgressEnabled === 'boolean') {
      next.automation.autoProgressEnabled = au.autoProgressEnabled;
    }
    const clampMins = (v: unknown, fallback: number, min: number, max: number) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
    };
    next.automation.packAfterMinutes = clampMins(au.packAfterMinutes, next.automation.packAfterMinutes, 1, 120);
    next.automation.dispatchAfterMinutes = clampMins(au.dispatchAfterMinutes, next.automation.dispatchAfterMinutes, 2, 720);
    next.automation.deliverAfterMinutes = clampMins(au.deliverAfterMinutes, next.automation.deliverAfterMinutes, 5, 1440);
    changedSections.push('Dispatch Automation');
  }

  return { next, changedSections };
}

export function encryptJsonPayload(payload: unknown, keyMaterial: string): string {
  const key = crypto.createHash('sha256').update(keyMaterial, 'utf8').digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

export function decryptJsonPayload<T>(encoded: string, keyMaterial: string): T | null {
  try {
    const raw = Buffer.from(encoded.trim(), 'base64');
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const key = crypto.createHash('sha256').update(keyMaterial, 'utf8').digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    return JSON.parse(decrypted) as T;
  } catch {
    return null;
  }
}

async function resolveVaultKey(dataDir: string): Promise<string> {
  const envKey = (process.env.CREDENTIALS_ENCRYPTION_KEY || process.env.SESSION_SECRET || '').trim();
  if (envKey.length >= 16) return envKey;

  const isProdRuntime = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  await fs.mkdir(dataDir, { recursive: true });
  const keyPath = path.join(dataDir, 'master.key');
  try {
    const existing = (await fs.readFile(keyPath, 'utf8')).trim();
    if (existing.length >= 32) {
      if (isProdRuntime) {
        console.warn(
          '[security] Using legacy master.key file in production. Set CREDENTIALS_ENCRYPTION_KEY in hosting secrets.'
        );
      }
      return existing;
    }
  } catch {
    // No existing local key file
  }
  if (isProdRuntime) {
    throw new Error(
      'CREDENTIALS_ENCRYPTION_KEY (or SESSION_SECRET, at least 16 characters) must be configured in production environment secrets.'
    );
  }
  const generated = crypto.randomBytes(32).toString('hex');
  await fs.writeFile(keyPath, generated, { mode: 0o600 });
  return generated;
}

export async function readEncryptedIntegrations(
  dataDir: string
): Promise<StoredIntegrationsConfig> {
  try {
    const filePath = path.join(dataDir, 'integrations.enc');
    const encoded = await fs.readFile(filePath, 'utf8');
    const keyMaterial = await resolveVaultKey(dataDir);
    const parsed = decryptJsonPayload<Partial<StoredIntegrationsConfig>>(encoded, keyMaterial);
    if (!parsed || typeof parsed !== 'object') return createEmptyIntegrationsConfig();
    const empty = createEmptyIntegrationsConfig();
    return {
      mpesa: { ...empty.mpesa, ...(parsed.mpesa ?? {}) },
      smtp: { ...empty.smtp, ...(parsed.smtp ?? {}) },
      whatsapp: { ...empty.whatsapp, ...(parsed.whatsapp ?? {}) },
      sms: { ...empty.sms, ...(parsed.sms ?? {}) },
      automation: { ...empty.automation!, ...(parsed.automation ?? {}) },
      totp: { ...empty.totp!, ...(parsed.totp ?? {}) },
      totpUsers: parsed.totpUsers && typeof parsed.totpUsers === 'object' ? parsed.totpUsers : {},
      updatedAt: parsed.updatedAt,
      updatedBy: parsed.updatedBy,
    };
  } catch {
    return createEmptyIntegrationsConfig();
  }
}

export async function writeEncryptedIntegrations(
  dataDir: string,
  config: StoredIntegrationsConfig
): Promise<void> {
  await fs.mkdir(dataDir, { recursive: true });
  const keyMaterial = await resolveVaultKey(dataDir);
  const encrypted = encryptJsonPayload(config, keyMaterial);
  const target = path.join(dataDir, 'integrations.enc');
  const tmp = `${target}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(tmp, encrypted, { mode: 0o600 });
  await fs.rename(tmp, target);
}

export function createAuditLogEntry(
  actor: string,
  action: string,
  target: string,
  summary: string
): AuditLogEntry {
  return {
    id: `aud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    at: new Date().toISOString(),
    actor: sanitizeTextInput(actor, 80) || 'admin',
    action: sanitizeTextInput(action, 60) || 'update',
    target: sanitizeTextInput(target, 120) || 'site',
    summary: sanitizeTextInput(summary, 240) || 'Configuration updated.',
  };
}
