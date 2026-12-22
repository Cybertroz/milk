import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import compression from 'compression';
import QRCode from 'qrcode';
import type {
  AdminRole,
  AuditLogEntry,
  BulkQuoteLineInput,
  BulkQuoteRequest,
  CheckoutFormData,
  ContactInquiryRecord,
  ContactTopic,
  DeliveryZone,
  DeliveryZoneId,
  FarmerServiceRequestRecord,
  FarmerServiceType,
  PromoCode,
  PublicCpanelUser,
  SalesRosterMember,
  SiteEditableContent,
} from './src/types/dairy.ts';
import {
  DELIVERY_ZONES,
  PRODUCTS,
  WHOLESALE_PACKS,
  calculateWholesaleQuoteEstimate,
  createOrderReceipt,
  validateBulkQuoteRequest,
  validateCheckoutForm,
} from './src/utils/catalog.ts';
import { getCmdRoutePath, isCmdRoutePath } from './src/utils/routing.ts';
import crypto from 'node:crypto';
import {
  MAX_CRATES_PER_PACK,
  MAX_QUOTE_LINE_ITEMS,
  deriveDisplayNameFromEmail,
  isSensitiveHiddenPath,
  normalizeKenyanPhone,
  sanitizeAndValidateEmail,
  sanitizeCartItemsClient,
  sanitizeTextInput,
} from './src/utils/security.ts';
import {
  clearDarajaTokenCache,
  fetchDarajaAccessToken,
  initiateDarajaStkPush,
  parseDarajaStkCallback,
  queryDarajaStkStatus,
  resolveMpesaConfig,
  verifyMpesaCallbackToken,
} from './src/utils/mpesa.ts';
import {
  EmailOtpStore,
  SlidingWindowRateLimiter,
  buildSecurityHeaders,
  createLookupCredentials,
  createSignedAdminSessionToken,
  createSignedEmailSessionToken,
  generateSecureOrderNumber,
  generateSecureQuoteNumber,
  hashAdminPasscode,
  isPreviewHost,
  parseCookiesHeader,
  timingSafeEqualAscii,
  toPublicOrderReceipt,
  toPublicQuoteReceipt,
  verifyAdminPasscodeHash,
  verifyRecordAccess,
  verifySignedAdminSessionToken,
  verifySignedEmailSessionToken,
  type StoredOrderRecord,
  type StoredQuoteRecord,
} from './src/utils/serverSecurity.ts';
import {
  clearSmtpTransporterCache,
  resolveSmtpConfig,
  sendVerificationOtpEmail,
} from './src/utils/mailer.ts';
import {
  buildOrderStageNotificationCopy,
  dispatchAutomatedOrderNotifications,
  extractOrderNumberFromWhatsAppText,
  resolveNotificationConfig,
  sendMetaWhatsAppText,
  verifyMetaWebhookSignature,
  type OrderNotificationTrigger,
} from './src/utils/notifications.ts';
import { orderRealtimeHub } from './src/utils/orderRealtime.ts';
import {
  extractSafeHiggsfieldVideoUrl,
  resolveHiggsfieldConfig,
  resolveSafeHiggsfieldRequest,
} from './src/utils/higgsfield.ts';

import {
  createDefaultSiteContent,
  createFactorySiteContent,
  getFreeDeliveryThresholdKes,
  getResolvedProducts,
  getVisibleDeliveryZones,
  getVisibleProducts,
  getVisibleWholesalePacks,
  mergeSiteContentWithOverrides,
  sanitizeSiteContentInput,
  validateUploadedImageDataUrl,
} from './src/utils/siteContent.ts';
import {
  evaluatePromoCode,
  getPublicActiveDeals,
  normalizePromoCode,
  sanitizePromoCodeInput,
} from './src/utils/promos.ts';
import {
  buildIntegrationsEnvOverlay,
  createAuditLogEntry,
  createEmptyUserTotpRecord,
  maskIntegrationsForClient,
  maskUserTotpStatus,
  mergeIntegrationsUpdate,
  normalizeTotpUserKey,
  readEncryptedIntegrations,
  resolveUserTotpRecord,
  writeEncryptedIntegrations,
  type StoredIntegrationsConfig,
  type StoredTotpVaultConfig,
} from './src/utils/adminVault.ts';
import {
  buildSalesAssignmentWhatsAppUrl,
  normalizeCpanelUsername,
} from './src/utils/whatsappDispatch.ts';
import {
  evaluateAutoDispatchTransition,
  resolveDispatchAutomationConfig,
  resolvePaidOrderInitialStatus,
} from './src/utils/dispatchAutomation.ts';
import {
  buildOtpAuthUri,
  createTotpChallengeToken,
  generateRecoveryCodes,
  generateTotpSecretBase32,
  hashRecoveryCode,
  verifyAndConsumeRecoveryCode,
  verifyTotpChallengeToken,
  verifyTotpCode,
} from './src/utils/totp.ts';
import { verifyFirebaseGoogleIdToken } from './src/utils/firebaseIdToken.ts';

interface NewsletterSubscriber {
  email: string;
  subscribedAt: string;
}

interface StoredCpanelUserRecord {
  id: string;
  name: string;
  username: string;
  email?: string;
  phone: string;
  role: AdminRole;
  active: boolean;
  requireTotp: boolean;
  passcodeHash: string;
  createdAt: string;
  createdBy: string;
  lastLoginAt?: string;
  sessionVersion?: number;
}

interface StoreData {
  orders: StoredOrderRecord[];
  quotes: StoredQuoteRecord[];
  newsletter: NewsletterSubscriber[];
  farmerRequests: FarmerServiceRequestRecord[];
  inquiries: ContactInquiryRecord[];
  promoCodes?: PromoCode[];
  auditLog?: AuditLogEntry[];
  cpanelUsers?: StoredCpanelUserRecord[];
  adminCredentialHash?: string;
  dispatcherCredentialHash?: string;
  ownerSessionVersion?: number;
  dispatcherSessionVersion?: number;
  userSessionVersions?: Record<string, number>;
  siteContent?: SiteEditableContent;
}

const PROJECT_ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'limuru-dairy-data')
  : path.resolve(PROJECT_ROOT, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_PATH = path.join(DATA_DIR, 'limuru-dairy-store.json');
const SRC_CONTENT_DIR = path.resolve(PROJECT_ROOT, 'src', 'content');
const SITE_CONTENT_CODE_PATH = path.resolve(SRC_CONTENT_DIR, 'siteContentOverrides.json');
const PORT = Number(process.env.PORT) || 3000;

const MAX_STORED_ORDERS = 2000;
const MAX_STORED_QUOTES = 2000;
const MAX_STORED_NEWSLETTER = 5000;
const MAX_AUDIT_LOG = 250;

const ALLOWED_PRODUCT_IDS = new Set(PRODUCTS.map((p) => p.id));
const ALLOWED_PACK_IDS = new Set(WHOLESALE_PACKS.map((p) => p.id));

let cachedIntegrations: StoredIntegrationsConfig | null = null;
let cachedIntegrationsAt = 0;
let cachedVaultTotpEnabled = false;
let cachedVaultTotpUserKeys = new Set<string>();
const INTEGRATIONS_CACHE_MS = 10_000;

interface AuthStateCache {
  ownerSessionVersion: number;
  dispatcherSessionVersion: number;
  userSessionVersions: Record<string, number>;
  usersById: Map<string, { active: boolean; role: AdminRole; sessionVersion: number }>;
  hydratedAt: number;
}

let cachedAuthState: AuthStateCache = {
  ownerSessionVersion: 1,
  dispatcherSessionVersion: 1,
  userSessionVersions: {},
  usersById: new Map(),
  hydratedAt: 0,
};

function syncAuthStateCache(store: StoreData): void {
  const usersById = new Map<string, { active: boolean; role: AdminRole; sessionVersion: number }>();
  for (const u of store.cpanelUsers ?? []) {
    usersById.set(u.id, {
      active: Boolean(u.active),
      role: u.role,
      sessionVersion: Number.isInteger(u.sessionVersion) && (u.sessionVersion ?? 0) >= 1 ? (u.sessionVersion as number) : 1,
    });
  }
  const userSessionVersions: Record<string, number> = {};
  if (store.userSessionVersions && typeof store.userSessionVersions === 'object') {
    for (const [k, v] of Object.entries(store.userSessionVersions)) {
      if (typeof v === 'number' && Number.isInteger(v) && v >= 1) {
        userSessionVersions[k] = v;
      }
    }
  }
  cachedAuthState = {
    ownerSessionVersion:
      typeof store.ownerSessionVersion === 'number' && Number.isInteger(store.ownerSessionVersion) && store.ownerSessionVersion >= 1
        ? store.ownerSessionVersion
        : 1,
    dispatcherSessionVersion:
      typeof store.dispatcherSessionVersion === 'number' && Number.isInteger(store.dispatcherSessionVersion) && store.dispatcherSessionVersion >= 1
        ? store.dispatcherSessionVersion
        : 1,
    userSessionVersions,
    usersById,
    hydratedAt: Date.now(),
  };
}

function getCurrentSessionVersionForUser(userKey: string, store?: StoreData): number {
  const cleanKey = userKey.trim();
  const normKey = normalizeTotpUserKey(cleanKey);
  if (store) {
    if (cleanKey === 'owner-admin' || normKey === 'owner-admin') {
      return typeof store.ownerSessionVersion === 'number' && store.ownerSessionVersion >= 1
        ? store.ownerSessionVersion
        : 1;
    }
    if (cleanKey === 'dispatch-staff' || normKey === 'dispatch-staff') {
      return typeof store.dispatcherSessionVersion === 'number' && store.dispatcherSessionVersion >= 1
        ? store.dispatcherSessionVersion
        : 1;
    }
    const found = (store.cpanelUsers ?? []).find((u) => u.id === cleanKey);
    if (found) {
      return typeof found.sessionVersion === 'number' && found.sessionVersion >= 1
        ? found.sessionVersion
        : 1;
    }
    const mapVer = store.userSessionVersions?.[normKey];
    return typeof mapVer === 'number' && mapVer >= 1 ? mapVer : 1;
  }
  if (cleanKey === 'owner-admin' || normKey === 'owner-admin') {
    return cachedAuthState.ownerSessionVersion;
  }
  if (cleanKey === 'dispatch-staff' || normKey === 'dispatch-staff') {
    return cachedAuthState.dispatcherSessionVersion;
  }
  const userState = cachedAuthState.usersById.get(cleanKey);
  if (userState) return userState.sessionVersion;
  return cachedAuthState.userSessionVersions[normKey] ?? 1;
}

function bumpUserSessionVersion(store: StoreData, userKey: string): number {
  const cleanKey = userKey.trim();
  const normKey = normalizeTotpUserKey(cleanKey);
  if (cleanKey === 'owner-admin' || normKey === 'owner-admin') {
    const next = (store.ownerSessionVersion ?? 1) + 1;
    store.ownerSessionVersion = next;
    return next;
  }
  if (cleanKey === 'dispatch-staff' || normKey === 'dispatch-staff') {
    const next = (store.dispatcherSessionVersion ?? 1) + 1;
    store.dispatcherSessionVersion = next;
    return next;
  }
  const found = (store.cpanelUsers ?? []).find((u) => u.id === cleanKey);
  if (found) {
    const next = (found.sessionVersion ?? 1) + 1;
    found.sessionVersion = next;
    return next;
  }
  if (!store.userSessionVersions) store.userSessionVersions = {};
  const next = (store.userSessionVersions[normKey] ?? 1) + 1;
  store.userSessionVersions[normKey] = next;
  return next;
}

async function getSavedIntegrations(forceRefresh = false): Promise<StoredIntegrationsConfig> {
  const now = Date.now();
  if (!forceRefresh && cachedIntegrations && now - cachedIntegrationsAt < INTEGRATIONS_CACHE_MS) {
    return cachedIntegrations;
  }
  const loaded = await readEncryptedIntegrations(DATA_DIR);
  cachedIntegrations = loaded;
  cachedIntegrationsAt = now;
  cachedVaultTotpEnabled = Boolean(loaded.totp?.enabled && loaded.totp.secret.trim());
  const nextKeys = new Set<string>();
  if (loaded.totpUsers) {
    for (const [k, rec] of Object.entries(loaded.totpUsers)) {
      if (rec?.enabled && rec.secret?.trim()) {
        nextKeys.add(normalizeTotpUserKey(k));
      }
    }
  }
  cachedVaultTotpUserKeys = nextKeys;
  return loaded;
}

function invalidateIntegrationsCache(): void {
  cachedIntegrations = null;
  cachedIntegrationsAt = 0;
  clearDarajaTokenCache();
  clearSmtpTransporterCache();
}

async function getRuntimeEnv(forceRefresh = false): Promise<NodeJS.ProcessEnv> {
  const saved = await getSavedIntegrations(forceRefresh);
  return buildIntegrationsEnvOverlay(saved, process.env);
}

function appendAudit(
  store: StoreData,
  actor: string,
  action: string,
  target: string,
  summary: string
): void {
  const entry = createAuditLogEntry(actor, action, target, summary);
  const existing = Array.isArray(store.auditLog) ? store.auditLog : [];
  store.auditLog = [entry, ...existing].slice(0, MAX_AUDIT_LOG);
}

const writeLimiter = new SlidingWindowRateLimiter({
  windowMs: 5 * 60_000,
  maxRequests: 15,
});

const lookupLimiter = new SlidingWindowRateLimiter({
  windowMs: 5 * 60_000,
  maxRequests: 20,
});

const authLimiter = new SlidingWindowRateLimiter({
  windowMs: 5 * 60_000,
  maxRequests: 25,
});

const adminLoginLimiter = new SlidingWindowRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 6,
});

const otpRequestEmailLimiter = new SlidingWindowRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 5,
});

const otpVerifyEmailLimiter = new SlidingWindowRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 10,
});

const adminLoginUserLimiter = new SlidingWindowRateLimiter({
  windowMs: 15 * 60_000,
  maxRequests: 8,
});

const promoCodeLimiter = new SlidingWindowRateLimiter({
  windowMs: 5 * 60_000,
  maxRequests: 12,
});

const ADMIN_LOGIN_FAILURE_DELAY_MS = 250;

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const emailOtpStore = new EmailOtpStore();
const SESSION_COOKIE_NAME = 'limuru_session';

function extractAuthenticatedUser(req: Request) {
  const authHeader = req.get('authorization') ?? '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    const verified = verifySignedEmailSessionToken(bearerToken);
    if (verified) {
      return {
        email: verified.email,
        displayName: verified.displayName,
        signedInAt: verified.signedInAt,
        verified: true,
      };
    }
  }

  const cookies = parseCookiesHeader(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const verified = verifySignedEmailSessionToken(cookieToken);
    if (verified) {
      return {
        email: verified.email,
        displayName: verified.displayName,
        signedInAt: verified.signedInAt,
        verified: true,
      };
    }
  }

  return null;
}

function buildCookieAttributes(req: Request, maxAgeSeconds: number): string {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    parts.push('Secure', 'Partitioned');
  }
  return parts.join('; ');
}

function verifyMutationOrigin(req: Request): boolean {
  const fetchSite = (req.get('sec-fetch-site') || '').trim().toLowerCase();
  if (fetchSite === 'cross-site') {
    return false;
  }
  const rawHost = req.get('x-forwarded-host') || req.get('host') || '';
  const host = rawHost.split(',')[0].trim().toLowerCase();
  const origin = req.get('origin');
  if (origin) {
    if (!host) return false;
    try {
      const parsedOrigin = new URL(origin);
      return parsedOrigin.host.toLowerCase() === host;
    } catch {
      return false;
    }
  }
  const referer = req.get('referer');
  if (referer && host) {
    try {
      const parsedReferer = new URL(referer);
      return parsedReferer.host.toLowerCase() === host;
    } catch {
      return false;
    }
  }
  // Reject missing Origin/Referer on cookie-authenticated or browser mutations
  // unless an explicit non-cookie auth header is attached.
  const authHeader = (req.get('authorization') || '').trim();
  const adminToken = (req.get('x-admin-token') || '').trim();
  if (authHeader.toLowerCase().startsWith('bearer ') || adminToken.length > 0) {
    return true;
  }
  return false;
}

let writeChain: Promise<void> = Promise.resolve();

async function ensureStoreFile(): Promise<StoreData> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      quotes: Array.isArray(parsed.quotes) ? parsed.quotes : [],
      newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
      farmerRequests: Array.isArray(parsed.farmerRequests) ? parsed.farmerRequests : [],
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      promoCodes: Array.isArray(parsed.promoCodes) ? parsed.promoCodes : [],
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog.slice(0, MAX_AUDIT_LOG) : [],
      cpanelUsers: Array.isArray(parsed.cpanelUsers) ? parsed.cpanelUsers : [],
      adminCredentialHash:
        typeof parsed.adminCredentialHash === 'string'
          ? parsed.adminCredentialHash
          : undefined,
      dispatcherCredentialHash:
        typeof parsed.dispatcherCredentialHash === 'string'
          ? parsed.dispatcherCredentialHash
          : undefined,
      ownerSessionVersion:
        typeof parsed.ownerSessionVersion === 'number' &&
        Number.isInteger(parsed.ownerSessionVersion) &&
        parsed.ownerSessionVersion >= 1
          ? parsed.ownerSessionVersion
          : 1,
      dispatcherSessionVersion:
        typeof parsed.dispatcherSessionVersion === 'number' &&
        Number.isInteger(parsed.dispatcherSessionVersion) &&
        parsed.dispatcherSessionVersion >= 1
          ? parsed.dispatcherSessionVersion
          : 1,
      userSessionVersions:
        parsed.userSessionVersions && typeof parsed.userSessionVersions === 'object'
          ? parsed.userSessionVersions
          : {},
      siteContent:
        parsed.siteContent && typeof parsed.siteContent === 'object'
          ? sanitizeSiteContentInput(parsed.siteContent)
          : undefined,
    };
  } catch {
    const initial: StoreData = {
      orders: [],
      quotes: [],
      newsletter: [],
      farmerRequests: [],
      inquiries: [],
      promoCodes: [],
      auditLog: [],
      cpanelUsers: [],
    };
    await atomicWriteJson(STORE_PATH, initial);
    return initial;
  }
}

async function atomicWriteJson(
  targetPath: string,
  data: unknown,
  mode = 0o600
): Promise<void> {
  const tmpPath = `${targetPath}.${process.pid}.tmp`;
  await fs.writeFile(tmpPath, `${JSON.stringify(data, null, 2)}\n`, {
    encoding: 'utf8',
    mode,
  });
  await fs.rename(tmpPath, targetPath);
}

async function syncSiteContentToCodeFile(
  content: SiteEditableContent | null,
  preservedUploads: SiteEditableContent['uploadedImages'] = []
): Promise<boolean> {
  if (process.env.VERCEL) return false;
  if (!SITE_CONTENT_CODE_PATH.startsWith(SRC_CONTENT_DIR + path.sep)) {
    return false;
  }
  try {
    const dirStat = await fs.stat(SRC_CONTENT_DIR);
    if (!dirStat.isDirectory()) return false;
    const payload =
      content === null
        ? preservedUploads.length > 0
          ? { uploadedImages: preservedUploads }
          : {}
        : content;
    await atomicWriteJson(SITE_CONTENT_CODE_PATH, payload, 0o644);
    return true;
  } catch {
    return false;
  }
}

async function readCodeSiteContent(): Promise<SiteEditableContent> {
  try {
    const raw = await fs.readFile(SITE_CONTENT_CODE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      Object.keys(parsed).length > 0
    ) {
      return mergeSiteContentWithOverrides(createFactorySiteContent(), parsed);
    }
  } catch {
    // Fallback to compiled default snapshot below
  }
  return createDefaultSiteContent();
}

async function reconcileStoreAndCodeSiteContent(): Promise<void> {
  if (process.env.VERCEL) return;
  try {
    const store = await ensureStoreFile();
    if (!store.siteContent) return;

    let codeParsed: Partial<SiteEditableContent> | null = null;
    try {
      const raw = await fs.readFile(SITE_CONTENT_CODE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        Object.keys(parsed).length > 0
      ) {
        codeParsed = parsed as Partial<SiteEditableContent>;
      }
    } catch {
      // Missing or invalid overrides file will be synced from runtime store below
    }

    const storeVersion = Number(store.siteContent.version) || 1;
    const codeVersion = Number(codeParsed?.version) || 0;
    const storeBuiltInsJson = JSON.stringify(store.siteContent.builtInModules ?? {});
    const codeBuiltInsJson = JSON.stringify(codeParsed?.builtInModules ?? {});

    if (
      !codeParsed ||
      storeVersion > codeVersion ||
      (storeVersion === codeVersion && storeBuiltInsJson !== codeBuiltInsJson)
    ) {
      await syncSiteContentToCodeFile(store.siteContent);
    } else if (codeVersion > storeVersion && codeParsed) {
      const mergedFromCode = mergeSiteContentWithOverrides(createFactorySiteContent(), codeParsed);
      await updateStore((latest) => {
        latest.siteContent = mergedFromCode;
      });
    }
  } catch {
    // Non-fatal startup sync check
  }
}

async function readStore(): Promise<StoreData> {
  return ensureStoreFile();
}

function updateStore<T>(mutator: (data: StoreData) => T | Promise<T>): Promise<T> {
  const nextRun = writeChain.then(async () => {
    const data = await ensureStoreFile();
    const result = await mutator(data);
    await atomicWriteJson(STORE_PATH, data);
    syncAuthStateCache(data);
    return result;
  });
  writeChain = nextRun.then(
    () => undefined,
    () => undefined
  );
  return nextRun;
}

function isValidDeliveryZone(
  id: unknown,
  zones: DeliveryZone[] = DELIVERY_ZONES
): id is DeliveryZoneId {
  return typeof id === 'string' && zones.some((z) => z.id === id);
}

function getClientIp(req: Request): string {
  return (req.ip || req.socket.remoteAddress || 'unknown').trim();
}

function requireJsonBody(req: Request, res: Response, next: NextFunction) {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'Content-Type must be application/json.' });
  }
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object.' });
  }
  return next();
}

function enforceRateLimit(limiter: SlidingWindowRateLimiter) {
  return (req: Request, res: Response, next: NextFunction) => {
    const check = limiter.check(getClientIp(req));
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSeconds));
      return res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
    }
    return next();
  };
}

function sanitizeBulkQuoteLines(
  rawItems: unknown,
  allowedIds: Set<string> = ALLOWED_PACK_IDS
): {
  lines: BulkQuoteLineInput[];
  hasInvalidPack: boolean;
} {
  if (!Array.isArray(rawItems)) {
    return { lines: [], hasInvalidPack: false };
  }
  const merged = new Map<string, number>();

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') {
      return { lines: [], hasInvalidPack: true };
    }
    const item = entry as { packId?: unknown; crates?: unknown };
    if (typeof item.packId !== 'string' || !allowedIds.has(item.packId)) {
      return { lines: [], hasInvalidPack: true };
    }
    if (typeof item.crates !== 'number' && typeof item.crates !== 'string') {
      continue;
    }
    const crates = Math.floor(Number(item.crates));
    if (!Number.isFinite(crates) || crates <= 0 || crates > MAX_CRATES_PER_PACK) {
      continue;
    }
    if (merged.size >= MAX_QUOTE_LINE_ITEMS && !merged.has(item.packId)) {
      continue;
    }
    merged.set(
      item.packId,
      Math.min(MAX_CRATES_PER_PACK, (merged.get(item.packId) ?? 0) + crates)
    );
  }

  return {
    lines: Array.from(merged.entries()).map(([packId, crates]) => ({
      packId,
      crates,
    })),
    hasInvalidPack: false,
  };
}

const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.set('etag', false);
app.use(
  compression({
    threshold: 512,
    filter: (req, res) => {
      if (req.path.endsWith('/stream')) return false;
      return compression.filter(req, res);
    },
  })
);

// Security headers across all HTTP responses (preserves preview iframe rendering)
app.use((req, res, next) => {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';
  const reqHost = req.get('x-forwarded-host') || req.get('host') || '';
  const allowStandaloneFrameDeny = isProd && !isPreviewHost(reqHost);
  const secHeaders = buildSecurityHeaders({
    isDev: !isProd,
    isHttps,
    allowStandaloneFrameDeny,
  });
  for (const [name, value] of Object.entries(secHeaders)) {
    res.setHeader(name, value);
  }
  if (
    req.path.startsWith('/api/') &&
    !req.path.endsWith('/stream') &&
    !req.path.startsWith('/api/uploads/')
  ) {
    res.setHeader('Cache-Control', 'no-store');
  }
  const normalizedAdminCheckPath = req.path.replace(/\/+$/, '').toLowerCase() || '/';
  const isPrivateCmdRoute =
    isCmdRoutePath(req.path, getCmdRoutePath()) ||
    normalizedAdminCheckPath === '/cpanel-login';
  const isPrivateAdminApi = req.path.startsWith('/api/admin/');
  if (isPrivateCmdRoute || isPrivateAdminApi) {
    const lockedCacheControl = 'no-store, no-cache, must-revalidate';
    const lockedRobots = 'noindex, nofollow, noarchive';
    const lockedReferrer = 'no-referrer';
    res.setHeader('X-Robots-Tag', lockedRobots);
    res.setHeader('Referrer-Policy', lockedReferrer);
    res.setHeader('Cache-Control', lockedCacheControl);
    res.setHeader('Pragma', 'no-cache');
    // Prevent Vite dev middleware or static fallback handlers from downgrading privacy headers.
    const originalSetHeader = res.setHeader.bind(res);
    res.setHeader = ((name: string, value: number | string | readonly string[]) => {
      const lower = name.toLowerCase();
      if (lower === 'cache-control') {
        return originalSetHeader(name, lockedCacheControl);
      }
      if (lower === 'x-robots-tag') {
        return originalSetHeader(name, lockedRobots);
      }
      if (lower === 'referrer-policy') {
        return originalSetHeader(name, lockedReferrer);
      }
      return originalSetHeader(name, value);
    }) as typeof res.setHeader;
  }
  next();
});

// Block hidden dotfiles, local data directory, and server source paths
app.use((req, res, next) => {
  if (isSensitiveHiddenPath(req.path, { allowViteDevCache: !isProd })) {
    return res.status(404).end();
  }
  return next();
});

// Keep encrypted integrations, auth revocation state & Google Authenticator state hydrated across cold starts
app.use('/api/admin', async (_req, _res, next) => {
  try {
    const [, store] = await Promise.all([getSavedIntegrations(), readStore()]);
    syncAuthStateCache(store);
  } catch {
    // Non-fatal fallback to env vars
  }
  return next();
});

// Serve admin-uploaded media assets safely in both dev and production builds
app.get('/api/uploads/:filename', async (req, res) => {
  const filename = String(req.params.filename || '').trim();
  if (!/^[a-zA-Z0-9_-]{4,80}\.(png|jpg|jpeg|webp|gif)$/.test(filename)) {
    return res.status(404).json({ error: 'Uploaded file not found.' });
  }
  try {
    const resolvedPath = path.resolve(UPLOADS_DIR, filename);
    if (!resolvedPath.startsWith(path.resolve(UPLOADS_DIR) + path.sep)) {
      return res.status(403).end();
    }
    const fileBuf = await fs.readFile(resolvedPath);
    const ext = path.extname(filename).toLowerCase();
    const mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
            ? 'image/gif'
            : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(fileBuf);
  } catch {
    return res.status(404).json({ error: 'Uploaded file not found.' });
  }
});

// Admin image upload endpoint (scoped 8MB JSON payload limit before global 32kb parser)
app.post(
  '/api/admin/upload-image',
  enforceRateLimit(writeLimiter),
  express.json({ limit: '8mb', strict: true }),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required for image uploads.' });
    }

    const body = req.body as { dataUrl?: unknown; label?: unknown };
    const validated = validateUploadedImageDataUrl(body.dataUrl);
    if (!validated.ok) {
      return res.status(400).json({ error: validated.error });
    }

    try {
      await fs.mkdir(UPLOADS_DIR, { recursive: true });
      const id = `img_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
      const filename = `${id}.${validated.ext}`;
      const targetPath = path.join(UPLOADS_DIR, filename);
      await fs.writeFile(targetPath, validated.buffer, { mode: 0o644 });

      const cleanLabel =
        sanitizeTextInput(body.label, 100) ||
        `Uploaded Photo (${new Date().toLocaleDateString()})`;
      const record = {
        id,
        url: `/api/uploads/${filename}`,
        label: cleanLabel,
        uploadedAt: new Date().toISOString(),
      };

      const updatedSiteContent = await updateStore((store) => {
        const current = store.siteContent ?? createDefaultSiteContent();
        const nextUploads = [record, ...(current.uploadedImages ?? [])].slice(0, 80);
        const nextContent: SiteEditableContent = {
          ...current,
          uploadedImages: nextUploads,
          updatedAt: new Date().toISOString(),
          updatedBy: adminActor.actor,
        };
        store.siteContent = nextContent;
        appendAudit(store, adminActor.actor, 'upload_image', record.id, `Uploaded image "${cleanLabel}".`);
        return nextContent;
      });
      const writtenToCode = await syncSiteContentToCodeFile(updatedSiteContent);

      return res.status(201).json({
        ok: true,
        image: record,
        uploadedImages: updatedSiteContent.uploadedImages,
        writtenToCode,
      });
    } catch {
      return res.status(500).json({ error: 'Unable to save uploaded image.' });
    }
  }
);

// Admin Site cPanel save endpoint (scoped 512kb JSON limit)
app.put(
  '/api/admin/site-content',
  enforceRateLimit(authLimiter),
  express.json({ limit: '512kb', strict: true }),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to edit site content.' });
    }

    try {
      const sanitized = sanitizeSiteContentInput(req.body, adminActor.actor);
      const codeBaseline = await readCodeSiteContent();
      const saved = await updateStore((store) => {
        const existingUploads = store.siteContent?.uploadedImages ?? [];
        const mergedUploads =
          sanitized.uploadedImages.length > 0 ? sanitized.uploadedImages : existingUploads;
        const baseVersion = Math.max(
          store.siteContent?.version ?? 1,
          codeBaseline.version ?? 1,
          sanitized.version ?? 1
        );
        const nextContent: SiteEditableContent = {
          ...sanitized,
          uploadedImages: mergedUploads,
          version: baseVersion + 1,
        };
        store.siteContent = nextContent;
        const prodCount = nextContent.products?.length ?? 0;
        const packCount = nextContent.wholesalePacks?.length ?? 0;
        const bundleCount = nextContent.bundles?.length ?? 0;
        appendAudit(
          store,
          adminActor.actor,
          'update_site_content',
          `v${nextContent.version}`,
          `Saved site content (${prodCount} products, ${packCount} wholesale packs, ${bundleCount} bundles).`
        );
        return nextContent;
      });
      const writtenToCode = await syncSiteContentToCodeFile(saved);
      return res.json({ ok: true, content: saved, writtenToCode });
    } catch {
      return res.status(500).json({ error: 'Unable to save site content updates.' });
    }
  }
);

app.use(
  express.json({
    limit: '32kb',
    strict: true,
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: Buffer }).rawBody = buf;
    },
  })
);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'limuru-dairy-api' });
});

// Public active promotional banner deals (only codes flagged showAsBanner)
app.get('/api/promos/active-deals', enforceRateLimit(lookupLimiter), async (_req, res) => {
  try {
    const store = await readStore();
    return res.json({ deals: getPublicActiveDeals(store.promoCodes) });
  } catch {
    return res.json({ deals: [] });
  }
});

// Rate-limited server-side promo code validator (computes subtotal from real catalog)
app.post(
  '/api/promos/validate',
  enforceRateLimit(lookupLimiter),
  requireJsonBody,
  async (req, res) => {
    try {
      const body = req.body as { code?: unknown; cart?: unknown };
      const cleanCode = normalizePromoCode(body.code);
      if (!cleanCode) {
        return res.status(400).json({ valid: false, message: 'Enter a promo code.' });
      }
      const codeRateCheck = promoCodeLimiter.check(`${getClientIp(req)}:${cleanCode}`);
      if (!codeRateCheck.allowed) {
        res.setHeader('Retry-After', String(codeRateCheck.retryAfterSeconds));
        return res.status(429).json({
          valid: false,
          message: 'Too many promo checks. Please wait a moment and try again.',
        });
      }
      const store = await readStore();
      const liveCatalog = getVisibleProducts(store.siteContent);
      const allowedIds = new Set(liveCatalog.map((p) => p.id));
      const cleanCart = sanitizeCartItemsClient(
        body.cart,
        allowedIds.size > 0 ? allowedIds : ALLOWED_PRODUCT_IDS
      );
      const subtotalKes = cleanCart.reduce((sum, entry) => {
        const prod = liveCatalog.find((p) => p.id === entry.productId);
        return sum + (prod ? prod.priceKes * entry.quantity : 0);
      }, 0);
      const found = (store.promoCodes ?? []).find((p) => p.code === cleanCode);
      const evalResult = evaluatePromoCode(found, subtotalKes);
      if (!evalResult.valid) {
        return res.status(400).json(evalResult);
      }
      return res.json(evalResult);
    } catch {
      return res.status(500).json({ valid: false, message: 'Unable to validate promo code.' });
    }
  }
);

// Dynamic subdomain-aware robots.txt (never lists private admin routes)
app.get('/robots.txt', (req, res) => {
  const origin = getRequestPublicOrigin(req) || 'https://www.limurudairy.co.ke';
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`
  );
});

// Dynamic subdomain-aware sitemap.xml
app.get('/sitemap.xml', (req, res) => {
  const origin = getRequestPublicOrigin(req) || 'https://www.limurudairy.co.ke';
  const routes: Array<{ path: string; priority: string }> = [
    { path: '/', priority: '1.0' },
    { path: '/shop', priority: '0.9' },
    { path: '/about', priority: '0.8' },
    { path: '/farmer-services', priority: '0.8' },
    { path: '/gallery', priority: '0.6' },
    { path: '/media', priority: '0.6' },
  ];
  const entries = routes
    .map(
      (r) =>
        `  <url>\n    <loc>${origin}${r.path}</loc>\n    <priority>${r.priority}</priority>\n  </url>`
    )
    .join('\n');
  res
    .type('application/xml')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`
    );
});

// Public-safe capability summary (booleans only, never exposes secrets)
app.get('/api/system/capabilities', async (req, res) => {
  const runtimeEnv = await getRuntimeEnv();
  const smtp = resolveSmtpConfig(runtimeEnv);
  const mpesa = resolveMpesaConfig(runtimeEnv, getRequestPublicOrigin(req));
  const higgsfield = resolveHiggsfieldConfig(process.env);
  const notifConfig = resolveNotificationConfig(runtimeEnv);
  return res.json({
    smtpConfigured: smtp.configured,
    mpesaConfigured: mpesa.isConfigured,
    mpesaEnv: mpesa.env,
    firebaseConfigured: true,
    higgsfieldConfigured: higgsfield.isConfigured,
    smsConfigured: Boolean(notifConfig.smsProvider),
    whatsappConfigured: Boolean(notifConfig.whatsappProvider),
  });
});

async function notifyAndPersistOrderEvent(
  orderNumber: string,
  trigger: OrderNotificationTrigger,
  appUrl: string | undefined,
  reason: 'created' | 'payment_updated' | 'status_updated' | 'notification_dispatched'
) {
  const store = await readStore();
  const current = store.orders.find((o) => o.orderNumber === orderNumber);
  if (!current) return null;

  const runtimeEnv = await getRuntimeEnv();
  const publicBefore = toPublicOrderReceipt(current);
  const { events, whatsappTrackUrl } = await dispatchAutomatedOrderNotifications(
    publicBefore,
    trigger,
    { appUrl, env: runtimeEnv }
  );

  const updatedPublic = await updateStore((latestStore) => {
    const target = latestStore.orders.find((o) => o.orderNumber === orderNumber);
    if (!target) return null;
    const existingLog = Array.isArray(target.notificationLog)
      ? target.notificationLog
      : [];
    target.notificationLog = [...events, ...existingLog].slice(0, 12);
    return toPublicOrderReceipt(target);
  });

  const finalOrder = updatedPublic ?? {
    ...publicBefore,
    notificationLog: events,
  };
  orderRealtimeHub.publish(orderNumber, finalOrder, reason);
  return { order: finalOrder, whatsappTrackUrl, events };
}

// Check current signed-in email session
app.get('/api/auth/me', (req, res) => {
  const user = extractAuthenticatedUser(req);
  if (!user) {
    return res.json({ authenticated: false, user: null });
  }
  return res.json({ authenticated: true, user });
});

// Request a 6-digit email verification code (fails closed if SMTP is unavailable; never leaks codes in responses)
app.post(
  '/api/auth/request-code',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const rawEmail = (req.body as { email?: unknown })?.email;
    const cleanEmail = sanitizeAndValidateEmail(rawEmail);
    if (!cleanEmail) {
      return res
        .status(400)
        .json({ error: 'Please enter a valid email address.' });
    }

    const emailRateCheck = otpRequestEmailLimiter.check(cleanEmail.toLowerCase());
    if (!emailRateCheck.allowed) {
      res.setHeader('Retry-After', String(emailRateCheck.retryAfterSeconds));
      return res.status(429).json({
        error: 'Too many verification codes requested for this email. Please wait and try again.',
      });
    }

    const runtimeEnv = await getRuntimeEnv();
    const smtpConfig = resolveSmtpConfig(runtimeEnv);
    if (!smtpConfig.configured) {
      return res.status(503).json({
        error: 'Email verification is currently unavailable. Please sign in with Google or contact support.',
      });
    }

    const { code, expiresInMinutes } = emailOtpStore.issue(cleanEmail);
    const mailResult = await sendVerificationOtpEmail(
      cleanEmail,
      code,
      expiresInMinutes,
      runtimeEnv
    );

    if (!mailResult.sent) {
      return res.status(503).json({
        error: 'We could not deliver your verification code right now. Please try Google sign-in or retry shortly.',
      });
    }

    return res.json({
      ok: true,
      email: cleanEmail,
      expiresInMinutes,
      emailSent: true,
    });
  }
);

// Verify 6-digit email code & issue signed session (customer scope only; never grants admin access)
app.post(
  '/api/auth/verify-code',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const body = req.body as { email?: unknown; code?: unknown };
    const cleanEmail = sanitizeAndValidateEmail(body.email);
    if (!cleanEmail) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const emailVerifyRateCheck = otpVerifyEmailLimiter.check(cleanEmail.toLowerCase());
    if (!emailVerifyRateCheck.allowed) {
      res.setHeader('Retry-After', String(emailVerifyRateCheck.retryAfterSeconds));
      return res.status(429).json({
        error: 'Too many verification attempts for this email. Please wait and try again.',
      });
    }
    const rawCode = sanitizeTextInput(body.code, 12);
    const check = emailOtpStore.verify(cleanEmail, rawCode);
    if (!check.ok) {
      return res.status(400).json({ error: check.reason });
    }

    const user = {
      email: cleanEmail,
      displayName: deriveDisplayNameFromEmail(cleanEmail),
      signedInAt: new Date().toISOString(),
      verified: true,
      authMethod: 'email-otp' as const,
    };
    const sessionToken = createSignedEmailSessionToken(user);
    const cookieAttrs = buildCookieAttributes(req, 7 * 24 * 60 * 60);
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}; ${cookieAttrs}`
    );
    return res.json({ authenticated: true, user, sessionToken });
  }
);

// Sign out email session
app.post('/api/auth/logout', (req, res) => {
  if (!verifyMutationOrigin(req)) {
    return res.status(403).json({ error: 'Invalid request origin.' });
  }
  const cookieAttrs = buildCookieAttributes(req, 0);
  res.setHeader('Set-Cookie', `${SESSION_COOKIE_NAME}=; ${cookieAttrs}`);
  return res.json({ ok: true });
});

// Persist Retail / Wholesale Cart Order
app.post(
  '/api/orders',
  enforceRateLimit(writeLimiter),
  requireJsonBody,
  async (req, res) => {
    try {
      const body = req.body as {
        cart?: unknown;
        form?: Partial<CheckoutFormData>;
      };

      const currentStoreForCatalog = await readStore();
      const liveCatalog = getVisibleProducts(currentStoreForCatalog.siteContent);
      const allowedLiveProductIds = new Set(liveCatalog.map((p) => p.id));
      const cleanCart = sanitizeCartItemsClient(
        body.cart,
        allowedLiveProductIds.size > 0 ? allowedLiveProductIds : ALLOWED_PRODUCT_IDS
      );
      if (cleanCart.length === 0) {
        return res
          .status(400)
          .json({ error: 'Your basket is empty or contains invalid products.' });
      }
      const outOfStockItem = cleanCart
        .map((entry) => liveCatalog.find((p) => p.id === entry.productId))
        .find((p) => p && p.inStock === false);
      if (outOfStockItem) {
        return res.status(400).json({
          error: `${outOfStockItem.name} (${outOfStockItem.size}) is currently out of stock.`,
        });
      }

      const rawForm =
        body.form && typeof body.form === 'object' && !Array.isArray(body.form)
          ? body.form
          : {};

      const liveZones = getVisibleDeliveryZones(currentStoreForCatalog.siteContent);
      const liveThreshold = getFreeDeliveryThresholdKes(currentStoreForCatalog.siteContent);
      if (
        rawForm.deliveryZoneId !== undefined &&
        !isValidDeliveryZone(rawForm.deliveryZoneId, liveZones)
      ) {
        return res.status(400).json({ error: 'Please select a valid delivery zone.' });
      }

      if (
        rawForm.paymentMethod !== undefined &&
        rawForm.paymentMethod !== 'mpesa' &&
        rawForm.paymentMethod !== 'cash'
      ) {
        return res.status(400).json({ error: 'Please select a valid payment method.' });
      }

      if (!verifyMutationOrigin(req)) {
        return res.status(403).json({ error: 'Invalid request origin.' });
      }

      const sessionUser = extractAuthenticatedUser(req);
      const verifiedEmail = sessionUser?.email;

      if (!verifiedEmail) {
        return res.status(401).json({
          error: 'Please sign in via email before placing an order.',
          fieldErrors: {
            email: 'Sign in with a valid email address to place your order.',
          },
        });
      }

      const deliveryZoneId: DeliveryZoneId =
        rawForm.deliveryZoneId ?? liveZones[0]?.id ?? 'kiambu-ruaka';
      const deliveryWindowId =
        rawForm.deliveryWindowId === 'afternoon' ||
        rawForm.deliveryWindowId === 'evening'
          ? rawForm.deliveryWindowId
          : 'morning';
      const cleanPromoInput = normalizePromoCode(rawForm.promoCode);

      const cleanForm: CheckoutFormData = {
        fullName: sanitizeTextInput(rawForm.fullName, 120),
        email: verifiedEmail,
        phone: sanitizeTextInput(rawForm.phone, 32),
        address: sanitizeTextInput(rawForm.address, 240),
        paymentMethod: rawForm.paymentMethod === 'cash' ? 'cash' : 'mpesa',
        deliveryZoneId,
        deliveryWindowId,
        ...(cleanPromoInput ? { promoCode: cleanPromoInput } : {}),
      };

      const validationErrors = validateCheckoutForm(cleanForm);
      if (Object.keys(validationErrors).length > 0) {
        return res.status(400).json({
          error: 'Please check your delivery details.',
          fieldErrors: validationErrors,
        });
      }

      const { lookupToken, lookupTokenHash } = createLookupCredentials();

      const orderResult = await updateStore((store) => {
        const liveProducts = getVisibleProducts(store.siteContent);
        const catalogList = liveProducts.length > 0 ? liveProducts : PRODUCTS;
        const currentZones = getVisibleDeliveryZones(store.siteContent);
        const currentThreshold = getFreeDeliveryThresholdKes(store.siteContent);
        const rawSubtotal = cleanCart.reduce((sum, entry) => {
          const prod = catalogList.find((p) => p.id === entry.productId);
          return sum + (prod ? prod.priceKes * entry.quantity : 0);
        }, 0);
        let appliedPromoCode: string | undefined;
        let appliedDiscountKes = 0;
        if (cleanPromoInput) {
          const promoObj = (store.promoCodes ?? []).find((p) => p.code === cleanPromoInput);
          const ev = evaluatePromoCode(promoObj, rawSubtotal);
          if (!ev.valid || !promoObj) {
            return { promoError: ev.message || 'This promo code is no longer valid or has reached its usage limit.' };
          }
          appliedPromoCode = promoObj.code;
          appliedDiscountKes = ev.discountKes;
          promoObj.usedCount = (promoObj.usedCount ?? 0) + 1;
        }
        const created = createOrderReceipt(cleanCart, cleanForm, {
          persisted: true,
          orderNumber: generateSecureOrderNumber(),
          catalogProducts: catalogList,
          deliveryZones: currentZones,
          freeDeliveryThresholdKes: currentThreshold,
          promoCode: appliedPromoCode,
          discountKes: appliedDiscountKes,
        });
        created.statusUpdatedAt = new Date().toISOString();
        store.orders.unshift({ ...created, lookupTokenHash });
        if (store.orders.length > MAX_STORED_ORDERS) {
          store.orders.length = MAX_STORED_ORDERS;
        }
        return { receipt: created };
      });

      if ('promoError' in orderResult) {
        return res.status(400).json({ error: orderResult.promoError });
      }
      const receipt = orderResult.receipt;

      const notified = await notifyAndPersistOrderEvent(
        receipt.orderNumber,
        'confirmed',
        getRequestPublicOrigin(req),
        'created'
      );

      return res.status(201).json({
        order: notified?.order ?? receipt,
        lookupToken,
        whatsappTrackUrl: notified?.whatsappTrackUrl,
      });
    } catch {
      return res.status(500).json({ error: 'Unable to save order right now.' });
    }
  }
);

// Return orders linked to the authenticated email session
app.get(['/api/orders/my', '/api/orders/mine'], enforceRateLimit(lookupLimiter), async (req, res) => {
  const sessionUser = extractAuthenticatedUser(req);
  if (!sessionUser) {
    return res.status(401).json({ error: 'Sign in required to view your order history.' });
  }
  try {
    const store = await readStore();
    const myOrders = store.orders
      .filter(
        (o) =>
          o.customerEmail &&
          o.customerEmail.trim().toLowerCase() === sessionUser.email.toLowerCase()
      )
      .slice(0, 50)
      .map(toPublicOrderReceipt);
    return res.json({ orders: myOrders });
  } catch {
    return res.status(500).json({ error: 'Unable to load order history.' });
  }
});

// Lookup Persisted Order Receipt (requires matching phone or lookup token)
app.get(
  '/api/orders/:orderNumber',
  enforceRateLimit(lookupLimiter),
  async (req, res) => {
    try {
      const orderNumber = String(req.params.orderNumber || '')
        .trim()
        .toUpperCase();
      if (!/^LDF-\d{4,8}$/.test(orderNumber)) {
        return res.status(400).json({ error: 'Invalid order reference format.' });
      }

      const providedToken = req.query.token ?? req.get('x-lookup-token');
      const providedPhone = req.query.phone ?? req.get('x-verify-phone');

      const store = await readStore();
      const found = store.orders.find((o) => o.orderNumber === orderNumber);
      if (
        !found ||
        !verifyRecordAccess({
          storedPhone: found.phone,
          storedTokenHash: found.lookupTokenHash,
          providedPhone,
          providedToken,
        })
      ) {
        return res.status(404).json({
          error: 'Order reference and phone verification did not match.',
        });
      }

      return res.json({ order: toPublicOrderReceipt(found) });
    } catch {
      return res.status(500).json({ error: 'Unable to retrieve order.' });
    }
  }
);

// Real-Time Server-Sent Events (SSE) stream for live order status & notification sync
app.get('/api/orders/:orderNumber/stream', async (req, res) => {
  try {
    const orderNumber = String(req.params.orderNumber || '')
      .trim()
      .toUpperCase();
    if (!/^LDF-\d{4,8}$/.test(orderNumber)) {
      return res.status(400).json({ error: 'Invalid order reference format.' });
    }

    const providedToken = req.query.token ?? req.get('x-lookup-token');
    const providedPhone = req.query.phone ?? req.get('x-verify-phone');

    const store = await readStore();
    const found = store.orders.find((o) => o.orderNumber === orderNumber);
    if (
      !found ||
      !verifyRecordAccess({
        storedPhone: found.phone,
        storedTokenHash: found.lookupTokenHash,
        providedPhone,
        providedToken,
      })
    ) {
      return res.status(403).json({ error: 'Order tracking access denied.' });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEvent = (payload: unknown) => {
      res.write(`event: order\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    writeEvent({
      order: toPublicOrderReceipt(found),
      reason: 'initial',
      timestamp: new Date().toISOString(),
    });

    const unsubscribe = orderRealtimeHub.subscribe(orderNumber, (payload) => {
      writeEvent(payload);
    });

    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 25_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
    return;
  } catch {
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Unable to open live tracking stream.' });
    }
    res.end();
    return;
  }
});

// Trigger on-demand SMS/WhatsApp/Email status sync notification for a verified order owner
app.post(
  '/api/orders/:orderNumber/notify',
  enforceRateLimit(writeLimiter),
  async (req, res) => {
    try {
      if (!verifyMutationOrigin(req)) {
        return res.status(403).json({ error: 'Invalid request origin.' });
      }
      const orderNumber = String(req.params.orderNumber || '')
        .trim()
        .toUpperCase();
      if (!/^LDF-\d{4,8}$/.test(orderNumber)) {
        return res.status(400).json({ error: 'Invalid order reference format.' });
      }

      const providedToken = req.query.token ?? req.get('x-lookup-token');
      const providedPhone = req.query.phone ?? req.get('x-verify-phone');

      const store = await readStore();
      const found = store.orders.find((o) => o.orderNumber === orderNumber);
      if (
        !found ||
        !verifyRecordAccess({
          storedPhone: found.phone,
          storedTokenHash: found.lookupTokenHash,
          providedPhone,
          providedToken,
        })
      ) {
        return res.status(404).json({ error: 'Order reference could not be verified.' });
      }

      const notified = await notifyAndPersistOrderEvent(
        orderNumber,
        'manual_sync',
        getRequestPublicOrigin(req),
        'notification_dispatched'
      );

      if (!notified) {
        return res.status(404).json({ error: 'Order not found.' });
      }

      return res.json({
        ok: true,
        order: notified.order,
        whatsappTrackUrl: notified.whatsappTrackUrl,
        events: notified.events,
      });
    } catch {
      return res.status(500).json({ error: 'Unable to send notification right now.' });
    }
  }
);

// Real-Time WhatsApp Business Cloud API Bot Webhook (Meta Verification Challenge)
app.get('/api/whatsapp/webhook', enforceRateLimit(lookupLimiter), async (req, res) => {
  const config = resolveNotificationConfig(await getRuntimeEnv());
  const mode = String(req.query['hub.mode'] || '');
  const token = String(req.query['hub.verify_token'] || '');
  const challenge = sanitizeTextInput(req.query['hub.challenge'], 128);

  if (
    mode === 'subscribe' &&
    config.waVerifyToken &&
    timingSafeEqualAscii(token, config.waVerifyToken)
  ) {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(200).send(challenge);
  }
  return res.status(403).json({ error: 'WhatsApp webhook verification failed.' });
});

// Real-Time WhatsApp Business Cloud API Incoming Customer Tracking Bot
app.post('/api/whatsapp/webhook', enforceRateLimit(writeLimiter), requireJsonBody, async (req, res) => {
  try {
    const config = resolveNotificationConfig(await getRuntimeEnv());
    if (config.whatsappProvider === 'meta_cloud' && !config.waAppSecret) {
      return res.status(403).json({ error: 'WhatsApp webhook signature secret is required.' });
    }
    if (config.waAppSecret) {
      const rawBody = (req as Request & { rawBody?: Buffer }).rawBody ?? JSON.stringify(req.body);
      const sig = req.get('x-hub-signature-256');
      if (!verifyMetaWebhookSignature(rawBody, sig, config.waAppSecret)) {
        return res.status(403).json({ error: 'Invalid WhatsApp webhook signature.' });
      }
    }

    const payload = req.body as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            messages?: Array<{
              from?: string;
              type?: string;
              text?: { body?: string };
            }>;
          };
        }>;
      }>;
    };

    const incomingMessages =
      payload.entry?.flatMap(
        (e) => e.changes?.flatMap((c) => c.value?.messages ?? []) ?? []
      ) ?? [];

    if (incomingMessages.length > 0 && config.whatsappProvider === 'meta_cloud') {
      const store = await readStore();
      const origin = getRequestPublicOrigin(req);

      for (const msg of incomingMessages.slice(0, 10)) {
        const sender254 = normalizeKenyanPhone(msg.from);
        const textBody = sanitizeTextInput(msg.text?.body, 200);
        if (!sender254 || !textBody) continue;

        const requestedOrderNo = extractOrderNumberFromWhatsAppText(textBody);
        const senderOrders = store.orders.filter(
          (o) => normalizeKenyanPhone(o.phone) === sender254
        );

        const matchedOrder = requestedOrderNo
          ? senderOrders.find((o) => o.orderNumber === requestedOrderNo)
          : senderOrders[0];

        if (matchedOrder) {
          const copy = buildOrderStageNotificationCopy(
            toPublicOrderReceipt(matchedOrder),
            'manual_sync',
            origin
          );
          await sendMetaWhatsAppText(config, sender254, copy.whatsappText).catch(() => {});
        } else if (requestedOrderNo || /\b(track|status|order)\b/i.test(textBody)) {
          await sendMetaWhatsAppText(
            config,
            sender254,
            `Limuru Dairy Tracking: We could not match an order linked to your WhatsApp phone (+${sender254}). Reply with your order reference (e.g. TRACK LDF-12345678) from the phone used at checkout, or call 020-2010611.`
          ).catch(() => {});
        }
      }
    }

    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Unable to process WhatsApp webhook.' });
  }
});

function getRequestPublicOrigin(req: Request): string | undefined {
  const configuredAppUrl = process.env.APP_URL?.trim();
  if (configuredAppUrl) {
    try {
      const parsed = new URL(configuredAppUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Ignore invalid APP_URL and fall back to validated request host
    }
  }
  const rawProto = req.get('x-forwarded-proto') || req.protocol || 'https';
  const proto = rawProto.split(',')[0].trim() === 'http' ? 'http' : 'https';
  const rawHost = req.get('x-forwarded-host') || req.get('host') || '';
  const host = rawHost.split(',')[0].trim().toLowerCase();
  if (!host || !/^[a-z0-9.-]+(?::\d{1,5})?$/.test(host)) {
    return undefined;
  }
  return `${proto}://${host}`;
}

// Public-safe M-Pesa capability descriptor (never returns secrets)
app.get('/api/mpesa/config', async (req, res) => {
  const runtimeEnv = await getRuntimeEnv();
  const mpesaConfig = resolveMpesaConfig(runtimeEnv, getRequestPublicOrigin(req));
  return res.json({
    configured: mpesaConfig.isConfigured,
    env: mpesaConfig.env,
    transactionType: mpesaConfig.transactionType,
    accountTypeLabel:
      mpesaConfig.transactionType === 'CustomerBuyGoodsOnline'
        ? 'M-Pesa Buy Goods Till'
        : 'M-Pesa Paybill',
    ...(mpesaConfig.tillNumber ? { tillNumber: mpesaConfig.tillNumber } : {}),
    simulationAvailable: !mpesaConfig.isConfigured,
  });
});

// Initiate Safaricom Daraja Lipa na M-Pesa STK Push (or Sandbox Preview if keys unset)
app.post(
  '/api/mpesa/stkpush',
  enforceRateLimit(writeLimiter),
  requireJsonBody,
  async (req, res) => {
    try {
      if (!verifyMutationOrigin(req)) {
        return res.status(403).json({ error: 'Invalid request origin.' });
      }

      const body = req.body as {
        cart?: unknown;
        form?: Partial<CheckoutFormData>;
      };

      const currentStoreForMpesa = await readStore();
      const liveMpesaCatalog = getVisibleProducts(currentStoreForMpesa.siteContent);
      const allowedMpesaProductIds = new Set(liveMpesaCatalog.map((p) => p.id));
      const cleanCart = sanitizeCartItemsClient(
        body.cart,
        allowedMpesaProductIds.size > 0 ? allowedMpesaProductIds : ALLOWED_PRODUCT_IDS
      );
      if (cleanCart.length === 0) {
        return res
          .status(400)
          .json({ error: 'Your basket is empty or contains invalid products.' });
      }
      const outOfStockMpesaItem = cleanCart
        .map((entry) => liveMpesaCatalog.find((p) => p.id === entry.productId))
        .find((p) => p && p.inStock === false);
      if (outOfStockMpesaItem) {
        return res.status(400).json({
          error: `${outOfStockMpesaItem.name} (${outOfStockMpesaItem.size}) is currently out of stock.`,
        });
      }

      const rawForm =
        body.form && typeof body.form === 'object' && !Array.isArray(body.form)
          ? body.form
          : {};

      const liveMpesaZones = getVisibleDeliveryZones(currentStoreForMpesa.siteContent);
      const liveMpesaThreshold = getFreeDeliveryThresholdKes(currentStoreForMpesa.siteContent);
      if (
        rawForm.deliveryZoneId !== undefined &&
        !isValidDeliveryZone(rawForm.deliveryZoneId, liveMpesaZones)
      ) {
        return res.status(400).json({ error: 'Please select a valid delivery zone.' });
      }

      const sessionUser = extractAuthenticatedUser(req);
      const verifiedEmail = sessionUser?.email;

      if (!verifiedEmail) {
        return res.status(401).json({
          error: 'Please sign in via email before initiating M-Pesa checkout.',
          fieldErrors: {
            email: 'Sign in with a valid email address to place your order.',
          },
        });
      }

      const deliveryZoneId: DeliveryZoneId =
        rawForm.deliveryZoneId ?? liveMpesaZones[0]?.id ?? 'kiambu-ruaka';
      const deliveryWindowId =
        rawForm.deliveryWindowId === 'afternoon' ||
        rawForm.deliveryWindowId === 'evening'
          ? rawForm.deliveryWindowId
          : 'morning';
      const cleanMpesaPromo = normalizePromoCode(rawForm.promoCode);

      const cleanForm: CheckoutFormData = {
        fullName: sanitizeTextInput(rawForm.fullName, 120),
        email: verifiedEmail,
        phone: sanitizeTextInput(rawForm.phone, 32),
        address: sanitizeTextInput(rawForm.address, 240),
        paymentMethod: 'mpesa',
        deliveryZoneId,
        deliveryWindowId,
        ...(cleanMpesaPromo ? { promoCode: cleanMpesaPromo } : {}),
      };

      const validationErrors = validateCheckoutForm(cleanForm);
      if (Object.keys(validationErrors).length > 0) {
        return res.status(400).json({
          error: 'Please check your M-Pesa phone and delivery details.',
          fieldErrors: validationErrors,
        });
      }

      const phone254 = normalizeKenyanPhone(cleanForm.phone);
      if (!phone254) {
        return res.status(400).json({
          error: 'Enter a valid Kenyan Safaricom/M-Pesa number (07... or +254...).',
          fieldErrors: { phone: 'Enter a valid Kenyan mobile number.' },
        });
      }

      const mpesaCatalogList = liveMpesaCatalog.length > 0 ? liveMpesaCatalog : PRODUCTS;
      const mpesaSubtotal = cleanCart.reduce((sum, entry) => {
        const prod = mpesaCatalogList.find((p) => p.id === entry.productId);
        return sum + (prod ? prod.priceKes * entry.quantity : 0);
      }, 0);
      let appliedMpesaPromoCode: string | undefined;
      let appliedMpesaDiscount = 0;
      if (cleanMpesaPromo) {
        const promoObj = (currentStoreForMpesa.promoCodes ?? []).find(
          (p) => p.code === cleanMpesaPromo
        );
        const ev = evaluatePromoCode(promoObj, mpesaSubtotal);
        if (!ev.valid || !promoObj) {
          return res.status(400).json({
            error: ev.message || 'This promo code is no longer valid or has reached its usage limit.',
          });
        }
        appliedMpesaPromoCode = promoObj.code;
        appliedMpesaDiscount = ev.discountKes;
      }

      const orderNumber = generateSecureOrderNumber();
      const baseReceipt = createOrderReceipt(cleanCart, cleanForm, {
        persisted: true,
        orderNumber,
        catalogProducts: mpesaCatalogList,
        deliveryZones: liveMpesaZones,
        freeDeliveryThresholdKes: liveMpesaThreshold,
        promoCode: appliedMpesaPromoCode,
        discountKes: appliedMpesaDiscount,
      });

      const mpesaConfig = resolveMpesaConfig(await getRuntimeEnv(), getRequestPublicOrigin(req));
      if (
        mpesaConfig.env === 'production' &&
        (!mpesaConfig.callbackIsHttps || mpesaConfig.callbackSecretSource === 'ephemeral')
      ) {
        return res.status(503).json({
          error: 'Live M-Pesa requires an HTTPS callback URL and MPESA_CALLBACK_SECRET configured in server secrets.',
        });
      }
      const { lookupToken, lookupTokenHash } = createLookupCredentials();

      let checkoutRequestId = '';
      let merchantRequestId = '';
      let paymentMessage = '';
      let mode: 'daraja' | 'sandbox_preview' = 'sandbox_preview';

      if (mpesaConfig.isConfigured) {
        mode = 'daraja';
        try {
          const darajaResult = await initiateDarajaStkPush({
            config: mpesaConfig,
            phone254,
            amountKes: baseReceipt.totalKes,
            orderNumber,
          });
          checkoutRequestId = darajaResult.checkoutRequestId;
          merchantRequestId = darajaResult.merchantRequestId;
          paymentMessage = darajaResult.customerMessage;
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to send M-Pesa prompt right now.';
          return res.status(502).json({ error: message });
        }
      } else {
        checkoutRequestId = `SBX_${crypto.randomBytes(6).toString('hex')}`;
        merchantRequestId = `SBX_REQ_${crypto.randomBytes(4).toString('hex')}`;
        paymentMessage =
          mpesaConfig.transactionType === 'CustomerBuyGoodsOnline'
            ? 'Daraja credentials are not set yet—using interactive Buy Goods Till Sandbox Preview to verify automated STK Push.'
            : 'Daraja credentials are not set yet—using interactive Sandbox Preview to verify STK Push.';
      }

      const pendingResult = await updateStore((store) => {
        if (appliedMpesaPromoCode) {
          const targetPromo = (store.promoCodes ?? []).find(
            (p) => p.code === appliedMpesaPromoCode
          );
          const recheck = evaluatePromoCode(targetPromo, mpesaSubtotal);
          if (!recheck.valid || !targetPromo) {
            return { promoError: recheck.message || 'This promo code has reached its usage limit.' };
          }
          targetPromo.usedCount = (targetPromo.usedCount ?? 0) + 1;
        }
        const record: StoredOrderRecord = {
          ...baseReceipt,
          status: 'confirmed',
          paymentStatus: 'pending',
          mpesaCheckoutRequestId: checkoutRequestId,
          mpesaMerchantRequestId: merchantRequestId,
          paymentMessage,
          lookupTokenHash,
        };
        store.orders.unshift(record);
        if (store.orders.length > MAX_STORED_ORDERS) {
          store.orders.length = MAX_STORED_ORDERS;
        }
        return { receipt: toPublicOrderReceipt(record) };
      });

      if ('promoError' in pendingResult) {
        return res.status(400).json({ error: pendingResult.promoError });
      }
      const pendingReceipt = pendingResult.receipt;

      return res.status(201).json({
        ok: true,
        mode,
        env: mpesaConfig.env,
        transactionType: mpesaConfig.transactionType,
        accountTypeLabel:
          mpesaConfig.transactionType === 'CustomerBuyGoodsOnline'
            ? 'M-Pesa Buy Goods Till'
            : 'M-Pesa Paybill',
        ...(mpesaConfig.tillNumber ? { tillNumber: mpesaConfig.tillNumber } : {}),
        order: pendingReceipt,
        lookupToken,
      });
    } catch {
      return res.status(500).json({ error: 'Unable to start M-Pesa STK Push right now.' });
    }
  }
);

// Safaricom Daraja Webhook Callback (authenticated via order-scoped HMAC signature)
app.post('/api/mpesa/callback', requireJsonBody, async (req, res) => {
  try {
    const orderNumber = String(req.query.order || '')
      .trim()
      .toUpperCase();
    if (!/^LDF-\d{4,8}$/.test(orderNumber)) {
      return res.status(400).json({ error: 'Invalid order reference.' });
    }

    const runtimeEnv = await getRuntimeEnv();
    const mpesaConfig = resolveMpesaConfig(runtimeEnv, getRequestPublicOrigin(req));
    if (mpesaConfig.env === 'production' && mpesaConfig.callbackSecretSource === 'ephemeral') {
      return res.status(503).json({ error: 'M-Pesa callback secret is not configured.' });
    }
    if (!verifyMpesaCallbackToken(orderNumber, req.query.sig, mpesaConfig.callbackSecret)) {
      return res.status(403).json({ error: 'Invalid callback signature.' });
    }

    const parsed = parseDarajaStkCallback(req.body);
    if (!parsed) {
      return res.status(400).json({ error: 'Invalid Daraja callback payload.' });
    }

    const autoConfig = resolveDispatchAutomationConfig(runtimeEnv);
    const nowIso = new Date().toISOString();

    const callbackResult = await updateStore<{
      outcome: 'not_found' | 'already_paid' | 'paid_confirmed' | 'payment_declined';
      order?: ReturnType<typeof toPublicOrderReceipt>;
      trigger?: OrderNotificationTrigger;
    }>((store) => {
      const target = store.orders.find((o) => o.orderNumber === orderNumber);
      if (!target) return { outcome: 'not_found' };
      if (
        target.mpesaCheckoutRequestId &&
        target.mpesaCheckoutRequestId !== parsed.checkoutRequestId
      ) {
        return { outcome: 'not_found' };
      }

      // Idempotency guard for Safaricom webhook retries
      if (target.paymentStatus === 'paid') {
        return { outcome: 'already_paid', order: toPublicOrderReceipt(target) };
      }

      target.mpesaCallbackReceivedAt = nowIso;
      target.mpesaResultCode = parsed.resultCode;

      if (parsed.isSuccess) {
        if (
          parsed.amountKes !== undefined &&
          Math.round(parsed.amountKes) < target.totalKes
        ) {
          target.paymentStatus = 'failed';
          target.paymentMessage = 'Paid amount did not match order total.';
          appendAudit(
            store,
            'daraja-callback',
            'mpesa_callback_amount_mismatch',
            orderNumber,
            `Received KES ${parsed.amountKes} instead of KES ${target.totalKes}.`
          );
          return { outcome: 'payment_declined', order: toPublicOrderReceipt(target) };
        }
        const nextStatus = resolvePaidOrderInitialStatus(autoConfig);
        target.paymentStatus = 'paid';
        target.status = nextStatus;
        target.statusUpdatedAt = nowIso;
        if (parsed.mpesaReceiptNumber) {
          target.mpesaReceiptNumber = parsed.mpesaReceiptNumber;
        }
        if (parsed.transactionDate) {
          target.mpesaTransactionDate = parsed.transactionDate;
        }
        target.paymentMessage = parsed.resultDesc;
        appendAudit(
          store,
          'daraja-callback',
          'mpesa_callback_paid',
          orderNumber,
          `Confirmed M-Pesa payment${parsed.mpesaReceiptNumber ? ` (${parsed.mpesaReceiptNumber})` : ''} and moved order to "${nextStatus}".`
        );
        return {
          outcome: 'paid_confirmed',
          order: toPublicOrderReceipt(target),
          trigger: nextStatus === 'packing' ? 'packing' : 'payment_paid',
        };
      } else if (parsed.isCancelled) {
        target.paymentStatus = 'cancelled';
        target.paymentMessage = parsed.resultDesc;
        appendAudit(
          store,
          'daraja-callback',
          'mpesa_callback_cancelled',
          orderNumber,
          `Customer cancelled M-Pesa STK prompt (${parsed.resultCode}).`
        );
        return { outcome: 'payment_declined', order: toPublicOrderReceipt(target) };
      } else {
        target.paymentStatus = 'failed';
        target.paymentMessage = parsed.resultDesc;
        appendAudit(
          store,
          'daraja-callback',
          'mpesa_callback_failed',
          orderNumber,
          `M-Pesa STK Push failed (${parsed.resultCode}): ${parsed.resultDesc}`
        );
        return { outcome: 'payment_declined', order: toPublicOrderReceipt(target) };
      }
    });

    if (callbackResult.outcome === 'paid_confirmed') {
      await notifyAndPersistOrderEvent(
        orderNumber,
        callbackResult.trigger ?? 'payment_paid',
        getRequestPublicOrigin(req),
        'payment_updated'
      );
    } else if (callbackResult.outcome === 'payment_declined' && callbackResult.order) {
      orderRealtimeHub.publish(orderNumber, callbackResult.order, 'payment_updated');
    }

    return res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  } catch {
    return res.status(500).json({ error: 'Callback processing failed.' });
  }
});

// Authenticated Order M-Pesa Payment Status Poll (checks store + queries Daraja STK Query API if pending)
app.get(
  '/api/mpesa/status/:orderNumber',
  enforceRateLimit(lookupLimiter),
  async (req, res) => {
    try {
      const orderNumber = String(req.params.orderNumber || '')
        .trim()
        .toUpperCase();
      if (!/^LDF-\d{4,8}$/.test(orderNumber)) {
        return res.status(400).json({ error: 'Invalid order reference format.' });
      }

      const providedToken = req.query.token ?? req.get('x-lookup-token');
      const providedPhone = req.query.phone ?? req.get('x-verify-phone');

      const store = await readStore();
      const found = store.orders.find((o) => o.orderNumber === orderNumber);
      if (
        !found ||
        !verifyRecordAccess({
          storedPhone: found.phone,
          storedTokenHash: found.lookupTokenHash,
          providedPhone,
          providedToken,
        })
      ) {
        return res.status(404).json({ error: 'Order could not be verified.' });
      }

      const runtimeEnv = await getRuntimeEnv();
      const mpesaConfig = resolveMpesaConfig(runtimeEnv, getRequestPublicOrigin(req));
      const autoConfig = resolveDispatchAutomationConfig(runtimeEnv);

      if (
        found.paymentStatus === 'pending' &&
        mpesaConfig.isConfigured &&
        found.mpesaCheckoutRequestId
      ) {
        try {
          const queryResult = await queryDarajaStkStatus(
            mpesaConfig,
            found.mpesaCheckoutRequestId
          );
          if (queryResult && !queryResult.isPending) {
            const nowIso = new Date().toISOString();
            const updated = await updateStore((latestStore) => {
              const record = latestStore.orders.find(
                (o) => o.orderNumber === orderNumber
              );
              if (!record) return null;
              if (record.paymentStatus === 'paid') {
                return toPublicOrderReceipt(record);
              }
              record.mpesaCallbackReceivedAt = nowIso;
              if (queryResult.resultCode !== null) {
                record.mpesaResultCode = queryResult.resultCode;
              }
              if (queryResult.isSuccess) {
                const nextStatus = resolvePaidOrderInitialStatus(autoConfig);
                record.paymentStatus = 'paid';
                record.status = nextStatus;
                record.statusUpdatedAt = nowIso;
                record.paymentMessage = queryResult.resultDesc;
                appendAudit(
                  latestStore,
                  'daraja-stk-query',
                  'mpesa_query_paid',
                  orderNumber,
                  `Verified M-Pesa payment via STK Query and moved order to "${nextStatus}".`
                );
              } else if (queryResult.isCancelled) {
                record.paymentStatus = 'cancelled';
                record.paymentMessage = queryResult.resultDesc;
              } else {
                record.paymentStatus = 'failed';
                record.paymentMessage = queryResult.resultDesc;
              }
              return toPublicOrderReceipt(record);
            });
            if (updated) {
              if (updated.paymentStatus === 'paid') {
                const notified = await notifyAndPersistOrderEvent(
                  orderNumber,
                  updated.status === 'packing' ? 'packing' : 'payment_paid',
                  getRequestPublicOrigin(req),
                  'payment_updated'
                );
                return res.json({ order: notified?.order ?? updated, mode: 'daraja' });
              }
              orderRealtimeHub.publish(orderNumber, updated, 'payment_updated');
              return res.json({ order: updated, mode: 'daraja' });
            }
          }
        } catch {
          // Return stored pending status smoothly if Daraja query is momentarily busy
        }
      }

      return res.json({
        order: toPublicOrderReceipt(found),
        mode: mpesaConfig.isConfigured ? 'daraja' : 'sandbox_preview',
      });
    } catch {
      return res.status(500).json({ error: 'Unable to check M-Pesa payment status.' });
    }
  }
);

// Sandbox Preview simulator (strictly disabled whenever real Daraja credentials are configured)
app.post(
  '/api/mpesa/demo-complete',
  enforceRateLimit(writeLimiter),
  requireJsonBody,
  async (req, res) => {
    try {
      if (!verifyMutationOrigin(req)) {
        return res.status(403).json({ error: 'Invalid request origin.' });
      }

      const runtimeEnv = await getRuntimeEnv();
      const mpesaConfig = resolveMpesaConfig(runtimeEnv, getRequestPublicOrigin(req));
      if (mpesaConfig.isConfigured) {
        return res.status(403).json({
          error: 'Sandbox simulator is disabled while Safaricom Daraja credentials are active.',
        });
      }

      const body = req.body as {
        orderNumber?: unknown;
        action?: unknown;
        lookupToken?: unknown;
      };
      const orderNumber = sanitizeTextInput(body.orderNumber, 24).toUpperCase();
      if (!/^LDF-\d{4,8}$/.test(orderNumber)) {
        return res.status(400).json({ error: 'Invalid order reference format.' });
      }

      const action = body.action === 'cancel' ? 'cancel' : 'confirm';
      const providedToken = body.lookupToken ?? req.get('x-lookup-token');
      const providedPhone = req.get('x-verify-phone');
      const autoConfig = resolveDispatchAutomationConfig(runtimeEnv);

      const result = await updateStore((store) => {
        const record = store.orders.find((o) => o.orderNumber === orderNumber);
        if (
          !record ||
          !verifyRecordAccess({
            storedPhone: record.phone,
            storedTokenHash: record.lookupTokenHash,
            providedPhone,
            providedToken,
          })
        ) {
          return null;
        }

        if (action === 'confirm') {
          const nextStatus = resolvePaidOrderInitialStatus(autoConfig);
          record.paymentStatus = 'paid';
          record.status = nextStatus;
          record.statusUpdatedAt = new Date().toISOString();
          record.mpesaCallbackReceivedAt = record.statusUpdatedAt;
          record.mpesaResultCode = 0;
          record.mpesaReceiptNumber = `SBX${crypto
            .randomBytes(4)
            .toString('hex')
            .toUpperCase()}`;
          record.paymentMessage =
            mpesaConfig.transactionType === 'CustomerBuyGoodsOnline'
              ? 'Simulated Sandbox M-Pesa Buy Goods Till payment confirmed.'
              : 'Simulated Sandbox M-Pesa Paybill payment confirmed.';
        } else {
          record.paymentStatus = 'cancelled';
          record.mpesaResultCode = 1032;
          record.paymentMessage = 'Request cancelled by user in Sandbox Preview.';
        }

        return toPublicOrderReceipt(record);
      });

      if (!result) {
        return res.status(404).json({ error: 'Pending M-Pesa order could not be verified.' });
      }

      if (action === 'confirm') {
        const notified = await notifyAndPersistOrderEvent(
          orderNumber,
          result.status === 'packing' ? 'packing' : 'payment_paid',
          getRequestPublicOrigin(req),
          'payment_updated'
        );
        return res.json({
          ok: true,
          order: notified?.order ?? result,
          whatsappTrackUrl: notified?.whatsappTrackUrl,
        });
      }

      orderRealtimeHub.publish(orderNumber, result, 'payment_updated');
      return res.json({ ok: true, order: result });
    } catch {
      return res.status(500).json({ error: 'Unable to update sandbox payment.' });
    }
  }
);

// Persist Wholesale Bulk Quote Request
app.post(
  '/api/quotes',
  enforceRateLimit(writeLimiter),
  requireJsonBody,
  async (req, res) => {
    try {
      if (!verifyMutationOrigin(req)) {
        return res.status(403).json({ error: 'Invalid request origin.' });
      }
      const body = req.body as Partial<BulkQuoteRequest>;

      const quoteStore = await readStore();
      const liveQuoteZones = getVisibleDeliveryZones(quoteStore.siteContent);
      if (
        body.deliveryZoneId !== undefined &&
        !isValidDeliveryZone(body.deliveryZoneId, liveQuoteZones)
      ) {
        return res.status(400).json({ error: 'Please select a valid delivery zone.' });
      }

      const livePacks = getVisibleWholesalePacks(quoteStore.siteContent);
      const allowedLivePackIds = new Set(livePacks.map((p) => p.id));
      const { lines: cleanItems, hasInvalidPack } = sanitizeBulkQuoteLines(
        body.items,
        allowedLivePackIds.size > 0 ? allowedLivePackIds : ALLOWED_PACK_IDS
      );
      if (hasInvalidPack) {
        return res.status(400).json({
          error: 'One or more selected wholesale packs are unrecognized.',
        });
      }

      const deliveryZoneId: DeliveryZoneId =
        body.deliveryZoneId ?? liveQuoteZones[0]?.id ?? 'limuru-tigoni';

      const cleanPayload: BulkQuoteRequest = {
        organizationName: sanitizeTextInput(body.organizationName, 140),
        contactName: sanitizeTextInput(body.contactName, 120),
        phone: sanitizeTextInput(body.phone, 32),
        deliveryZoneId,
        notes: sanitizeTextInput(body.notes, 400),
        items: cleanItems,
      };

      const validationErrors = validateBulkQuoteRequest(cleanPayload, livePacks);
      if (Object.keys(validationErrors).length > 0) {
        return res.status(400).json({
          error: 'Please review the bulk quote form.',
          fieldErrors: validationErrors,
        });
      }

      const { lookupToken, lookupTokenHash } = createLookupCredentials();

      const quote = await updateStore((store) => {
        const currentLivePacks = getVisibleWholesalePacks(store.siteContent);
        const currentLiveZones = getVisibleDeliveryZones(store.siteContent);
        const estimate = calculateWholesaleQuoteEstimate(
          cleanPayload.items,
          cleanPayload.deliveryZoneId,
          currentLivePacks,
          currentLiveZones
        );
        const created = {
          quoteNumber: generateSecureQuoteNumber(),
          organizationName: cleanPayload.organizationName,
          contactName: cleanPayload.contactName,
          phone: cleanPayload.phone,
          deliveryZoneId: estimate.deliveryZone.id,
          deliveryZoneLabel: estimate.deliveryZone.label,
          estimatedDelivery: estimate.deliveryZone.eta,
          items: estimate.detailedLines.map((line) => ({
            packId: line.pack.id,
            packName: line.pack.name,
            packLabel: line.pack.packLabel,
            crates: line.crates,
            unitCrateKes: line.pack.wholesalePriceKes,
            lineTotalKes: line.lineTotalKes,
          })),
          retailEquivalentKes: estimate.retailEquivalentKes,
          estimatedTotalKes: estimate.estimatedTotalKes,
          totalSavingsKes: estimate.totalSavingsKes,
          notes: cleanPayload.notes ?? '',
          createdAt: new Date().toLocaleString('en-KE', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }),
        };
        store.quotes.unshift({ ...created, lookupTokenHash });
        if (store.quotes.length > MAX_STORED_QUOTES) {
          store.quotes.length = MAX_STORED_QUOTES;
        }
        return created;
      });

      return res.status(201).json({ quote, lookupToken });
    } catch {
      return res.status(500).json({ error: 'Unable to save bulk quote right now.' });
    }
  }
);

// Lookup Persisted Wholesale Quote (requires matching phone or lookup token)
app.get(
  '/api/quotes/:quoteNumber',
  enforceRateLimit(lookupLimiter),
  async (req, res) => {
    try {
      const quoteNumber = String(req.params.quoteNumber || '')
        .trim()
        .toUpperCase();
      if (!/^LDQ-\d{4,8}$/.test(quoteNumber)) {
        return res.status(400).json({ error: 'Invalid quote reference format.' });
      }

      const providedToken = req.query.token ?? req.get('x-lookup-token');
      const providedPhone = req.query.phone ?? req.get('x-verify-phone');

      const store = await readStore();
      const found = store.quotes.find((q) => q.quoteNumber === quoteNumber);
      if (
        !found ||
        !verifyRecordAccess({
          storedPhone: found.phone,
          storedTokenHash: found.lookupTokenHash,
          providedPhone,
          providedToken,
        })
      ) {
        return res.status(404).json({
          error: 'Quote reference and phone verification did not match.',
        });
      }
      return res.json({ quote: toPublicQuoteReceipt(found) });
    } catch {
      return res.status(500).json({ error: 'Unable to retrieve quote.' });
    }
  }
);

// Persist Newsletter Subscriptions
app.post(
  '/api/newsletter',
  enforceRateLimit(writeLimiter),
  requireJsonBody,
  async (req, res) => {
    try {
      if (!verifyMutationOrigin(req)) {
        return res.status(403).json({ error: 'Invalid request origin.' });
      }
      const rawEmail = sanitizeTextInput(
        (req.body as { email?: unknown })?.email,
        160
      ).toLowerCase();

      const isValidEmail =
        rawEmail.length >= 5 &&
        rawEmail.length <= 160 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail) &&
        !rawEmail.includes('..');

      if (!isValidEmail) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

      const result = await updateStore((store) => {
        const exists = store.newsletter.some((sub) => sub.email === rawEmail);
        if (exists) {
          return {
            status: 'already_subscribed' as const,
            message:
              'You are already subscribed to Limuru Dairy cooperative updates.',
          };
        }
        store.newsletter.unshift({
          email: rawEmail,
          subscribedAt: new Date().toISOString(),
        });
        if (store.newsletter.length > MAX_STORED_NEWSLETTER) {
          store.newsletter.length = MAX_STORED_NEWSLETTER;
        }
        return {
          status: 'subscribed' as const,
          message: 'Thank you for joining the Limuru Dairy cooperative community.',
        };
      });

      return res.status(201).json(result);
    } catch {
      return res.status(500).json({ error: 'Unable to save subscription right now.' });
    }
  }
);

const ALLOWED_FARMER_SERVICE_TYPES = new Set<FarmerServiceType>([
  'vet-dispatch',
  'ai-breeding',
  'limda-feeds',
  'membership',
]);

// Persist Farmer Services Request (Veterinary dispatch, AI breeding, LIMDA feeds, or Membership)
app.post(
  '/api/farmer-requests',
  enforceRateLimit(writeLimiter),
  requireJsonBody,
  async (req, res) => {
    try {
      if (!verifyMutationOrigin(req)) {
        return res.status(403).json({ error: 'Invalid request origin.' });
      }
      const body = req.body as Partial<FarmerServiceRequestRecord>;
      const farmerName = sanitizeTextInput(body.farmerName, 120);
      const phone = sanitizeTextInput(body.phone, 32);
      const routeArea = sanitizeTextInput(body.routeArea, 120);
      const memberNumber = sanitizeTextInput(body.memberNumber, 40);
      const quantityOrHerdSize = sanitizeTextInput(body.quantityOrHerdSize, 80);
      const notes = sanitizeTextInput(body.notes, 500);
      const serviceType =
        typeof body.serviceType === 'string' &&
        ALLOWED_FARMER_SERVICE_TYPES.has(body.serviceType as FarmerServiceType)
          ? (body.serviceType as FarmerServiceType)
          : null;

      if (farmerName.length < 2) {
        return res.status(400).json({ error: 'Please enter the farmer or member name.' });
      }
      if (!normalizeKenyanPhone(phone)) {
        return res.status(400).json({ error: 'Please enter a valid Kenyan phone number (e.g. 0712345678).' });
      }
      if (routeArea.length < 2) {
        return res.status(400).json({ error: 'Please enter your collection centre or village route.' });
      }
      if (!serviceType) {
        return res.status(400).json({ error: 'Please choose a valid farmer service type.' });
      }

      const record: FarmerServiceRequestRecord = {
        requestId: `FRM-${crypto.randomInt(10000000, 100000000)}`,
        ...(memberNumber ? { memberNumber } : {}),
        farmerName,
        phone,
        routeArea,
        serviceType,
        ...(quantityOrHerdSize ? { quantityOrHerdSize } : {}),
        ...(notes ? { notes } : {}),
        status: 'submitted',
        createdAt: new Date().toLocaleString('en-KE', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      };

      await updateStore((store) => {
        store.farmerRequests.unshift(record);
        if (store.farmerRequests.length > 1000) {
          store.farmerRequests.length = 1000;
        }
      });

      return res.status(201).json({ request: record });
    } catch {
      return res.status(500).json({ error: 'Unable to submit farmer request right now.' });
    }
  }
);

const ALLOWED_CONTACT_TOPICS = new Set<ContactTopic>([
  'order-support',
  'stockist-application',
  'wholesale',
  'farmer-desk',
  'media-general',
]);

// Persist General / Stockist / Support Contact Inquiry
app.post(
  '/api/contact',
  enforceRateLimit(writeLimiter),
  requireJsonBody,
  async (req, res) => {
    try {
      if (!verifyMutationOrigin(req)) {
        return res.status(403).json({ error: 'Invalid request origin.' });
      }
      const body = req.body as Partial<ContactInquiryRecord>;
      const name = sanitizeTextInput(body.name, 120);
      const email = sanitizeAndValidateEmail(body.email);
      const phone = sanitizeTextInput(body.phone, 32);
      const message = sanitizeTextInput(body.message, 1000);
      const topic =
        typeof body.topic === 'string' &&
        ALLOWED_CONTACT_TOPICS.has(body.topic as ContactTopic)
          ? (body.topic as ContactTopic)
          : null;

      if (name.length < 2) {
        return res.status(400).json({ error: 'Please enter your name.' });
      }
      if (!email) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (!topic) {
        return res.status(400).json({ error: 'Please select an inquiry topic.' });
      }
      if (message.length < 5) {
        return res.status(400).json({ error: 'Please enter a message (at least 5 characters).' });
      }

      const record: ContactInquiryRecord = {
        inquiryId: `INQ-${crypto.randomInt(10000000, 100000000)}`,
        name,
        email,
        ...(phone ? { phone } : {}),
        topic,
        message,
        status: 'open',
        createdAt: new Date().toLocaleString('en-KE', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      };

      await updateStore((store) => {
        store.inquiries.unshift(record);
        if (store.inquiries.length > 1000) {
          store.inquiries.length = 1000;
        }
      });

      return res.status(201).json({ inquiry: record });
    } catch {
      return res.status(500).json({ error: 'Unable to submit inquiry right now.' });
    }
  }
);

function getConfiguredAdminEmails(): Set<string> {
  const configured = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set(['nduurapeter@gmail.com', ...configured]);
}

function isPrimaryOwnerUserKey(userKey: string): boolean {
  const clean = normalizeTotpUserKey(userKey);
  return clean === 'owner-admin' || getConfiguredAdminEmails().has(clean);
}

function toPublicCpanelUser(
  u: StoredCpanelUserRecord,
  saved: StoredIntegrationsConfig
): PublicCpanelUser {
  const totpRec = resolveUserTotpRecord(saved, u.id, false);
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    ...(u.email ? { email: u.email } : {}),
    phone: u.phone,
    role: u.role,
    active: u.active,
    requireTotp: u.requireTotp,
    totpEnabled: Boolean(totpRec?.enabled && totpRec.secret?.trim()),
    remainingRecoveryCodes: Array.isArray((totpRec as any)?.recoveryCodes) ? (totpRec as any).recoveryCodes.length : 0,
    createdAt: u.createdAt,
    createdBy: u.createdBy,
    ...(u.lastLoginAt ? { lastLoginAt: u.lastLoginAt } : {}),
  };
}

function toSalesRosterMember(u: StoredCpanelUserRecord): SalesRosterMember {
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    phone: u.phone,
    role: u.role,
    active: u.active,
  };
}

async function resolveTotpForUser(userKey: string, allowLegacyOwnerFallback: boolean) {
  const saved = await getSavedIntegrations();
  const envSecret = (process.env.CMD_TOTP_SECRET || '').trim();
  const envReqDispatcher =
    (process.env.CMD_TOTP_REQUIRE_DISPATCHER || '').trim().toLowerCase() === 'true';

  const resolved = resolveUserTotpRecord(saved, userKey, allowLegacyOwnerFallback);

  if (allowLegacyOwnerFallback && envSecret) {
    return {
      enabled: true,
      source: 'env' as const,
      secret: envSecret,
      issuer: (process.env.CMD_TOTP_ISSUER || resolved?.issuer || 'Limuru Dairy cPanel').trim(),
      requireDispatcher: envReqDispatcher || Boolean(saved.totp?.requireDispatcher),
      lastUsedStep: resolved?.lastUsedStep ?? null,
      recoveryHashes: Array.isArray(resolved?.recoveryHashes) ? resolved.recoveryHashes : [],
    };
  }

  if (resolved?.enabled && resolved.secret.trim()) {
    return {
      enabled: true,
      source: 'cpanel' as const,
      secret: resolved.secret.trim(),
      issuer: resolved.issuer || 'Limuru Dairy cPanel',
      requireDispatcher: Boolean(saved.totp?.requireDispatcher),
      lastUsedStep: resolved.lastUsedStep ?? null,
      recoveryHashes: Array.isArray(resolved.recoveryHashes) ? resolved.recoveryHashes : [],
    };
  }

  return {
    enabled: false,
    source: 'none' as const,
    secret: '',
    issuer: resolved?.issuer || 'Limuru Dairy cPanel',
    requireDispatcher: Boolean(saved.totp?.requireDispatcher),
    lastUsedStep: null,
    recoveryHashes: [],
  };
}

function extractAdminActor(
  req: Request
): { actor: string; userKey: string; method: 'passcode'; role: AdminRole; sessionVersion: number } | null {
  const adminToken = req.get('x-admin-token');
  if (!adminToken) return null;

  const verified = verifySignedAdminSessionToken(adminToken);
  if (!verified) return null;

  // Check revocation state (role/passcode/active/2FA changes immediately invalidate old tokens)
  const expectedVersion = getCurrentSessionVersionForUser(verified.userKey);
  if (verified.sv !== expectedVersion) {
    return null;
  }

  // Verify named staff users are still active and hold the role encoded in their token
  const namedState = cachedAuthState.usersById.get(verified.userKey);
  if (verified.userKey.startsWith('usr-')) {
    if (!namedState || !namedState.active || namedState.role !== verified.role) {
      return null;
    }
  }

  return {
    actor: verified.actor,
    userKey: verified.userKey,
    method: 'passcode',
    role: verified.role,
    sessionVersion: verified.sv,
  };
}

app.get('/api/admin/status', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (adminActor) {
    const userTotp = await resolveTotpForUser(
      adminActor.userKey,
      isPrimaryOwnerUserKey(adminActor.userKey)
    );
    return res.json({
      authenticated: true,
      actor: adminActor.actor,
      userKey: adminActor.userKey,
      role: adminActor.role,
      mode: adminActor.method,
      needsSetup: false,
      totpEnabled: userTotp.enabled,
    });
  }

  const store = await readStore();
  const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const prodClaimAllowed = !isProd || process.env.ALLOW_PROD_FIRST_RUN_CLAIM === 'true';
  const needsSetup = prodClaimAllowed && !hasEnvPasscode && !store.adminCredentialHash;
  const ownerTotp = await resolveTotpForUser('owner-admin', true);
  return res.json({
    authenticated: false,
    needsSetup,
    totpEnabled: ownerTotp.enabled,
  });
});

// One-time first-run Owner Admin passcode setup (disabled in production unless explicitly enabled via env flag)
app.post(
  '/api/admin/claim',
  enforceRateLimit(adminLoginLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    if (process.env.ADMIN_PASSCODE?.trim()) {
      return res.status(403).json({
        error: 'Admin passcode is managed by server environment configuration.',
      });
    }
    if (isProd && process.env.ALLOW_PROD_FIRST_RUN_CLAIM !== 'true') {
      return res.status(403).json({
        error: 'First-run claiming is disabled in production. Set ADMIN_PASSCODE in your hosting environment secrets.',
      });
    }
    const rawPasscode = sanitizeTextInput((req.body as { passcode?: unknown })?.passcode, 128);
    if (rawPasscode.length < 8) {
      return res.status(400).json({
        error: 'Choose an admin passcode of at least 8 characters.',
      });
    }

    const claimResult = await updateStore((store) => {
      if (store.adminCredentialHash) return { claimed: false as const, sv: 1 };
      store.adminCredentialHash = hashAdminPasscode(rawPasscode);
      const sv = bumpUserSessionVersion(store, 'owner-admin');
      appendAudit(store, 'owner-admin', 'claim_owner_admin', 'owner-admin', 'Initialized first-run Owner Admin passcode.');
      return { claimed: true as const, sv };
    });

    if (!claimResult.claimed) {
      await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
      return res.status(409).json({
        error: 'Admin access has already been claimed. Please sign in with the existing passcode.',
      });
    }

    const totp = await resolveTotpForUser('owner-admin', true);
    const token = createSignedAdminSessionToken('owner-admin', Date.now(), 'owner', 'owner-admin', claimResult.sv);
    return res.json({
      ok: true,
      adminToken: token,
      actor: 'owner-admin',
      userKey: 'owner-admin',
      role: 'owner',
      totpEnabled: totp.enabled,
    });
  }
);

// Verify Owner Admin, Order Tracker, Salesperson, or Dispatch Staff credentials (with independent per-user TOTP 2FA)
app.post(
  '/api/admin/login',
  enforceRateLimit(adminLoginLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const body = req.body as { passcode?: unknown; username?: unknown };
    const rawPasscode = sanitizeTextInput(body?.passcode, 128);
    const rawUsername = sanitizeTextInput(body?.username, 120);
    if (!rawPasscode) {
      return res.status(400).json({ error: 'Enter your staff passcode.' });
    }

    const accountRateKey = rawUsername ? rawUsername.toLowerCase() : '__passcode_only__';
    const userRateCheck = adminLoginUserLimiter.check(accountRateKey);
    if (!userRateCheck.allowed) {
      res.setHeader('Retry-After', String(userRateCheck.retryAfterSeconds));
      return res.status(429).json({
        error: 'Too many sign-in attempts for this account. Please wait and try again.',
      });
    }

    const logFailedLogin = async (targetLabel: string, reason: string) => {
      await updateStore((s) => {
        appendAudit(s, 'security', 'admin_login_failed', targetLabel || 'owner-admin', reason);
      }).catch(() => {});
    };

    const store = await readStore();
    const envOwnerPasscode = process.env.ADMIN_PASSCODE?.trim();
    const envDispatcherPasscode = process.env.DISPATCHER_PASSCODE?.trim();

    const checkOwnerPasscode = (): boolean => {
      if (envOwnerPasscode) {
        return timingSafeEqualAscii(rawPasscode, envOwnerPasscode);
      }
      if (store.adminCredentialHash) {
        return verifyAdminPasscodeHash(rawPasscode, store.adminCredentialHash);
      }
      return false;
    };

    const checkSharedDispatcherPasscode = (): boolean => {
      if (envDispatcherPasscode && timingSafeEqualAscii(rawPasscode, envDispatcherPasscode)) {
        return true;
      }
      if (
        store.dispatcherCredentialHash &&
        verifyAdminPasscodeHash(rawPasscode, store.dispatcherCredentialHash)
      ) {
        return true;
      }
      return false;
    };

    const issueOrChallengeForUser = async (params: {
      role: AdminRole;
      actor: string;
      userKey: string;
      allowLegacyOwnerFallback: boolean;
      requireTotpSetup: boolean;
    }) => {
      const userTotp = await resolveTotpForUser(params.userKey, params.allowLegacyOwnerFallback);
      const ownerLegacyTotp =
        params.userKey === 'dispatch-staff'
          ? await resolveTotpForUser('owner-admin', true)
          : null;
      const mustVerifyTotp =
        userTotp.enabled ||
        Boolean(params.userKey === 'dispatch-staff' && ownerLegacyTotp?.enabled && ownerLegacyTotp.requireDispatcher);

      if (mustVerifyTotp) {
        const challengeUserKey =
          !userTotp.enabled && params.userKey === 'dispatch-staff' && ownerLegacyTotp?.enabled
            ? 'owner-admin'
            : params.userKey;
        return res.json({
          ok: true,
          requiresTotp: true,
          actor: params.actor,
          userKey: challengeUserKey,
          role: params.role,
          challengeToken: createTotpChallengeToken({
            actor: params.actor,
            userKey: challengeUserKey,
            role: params.role,
            method: 'passcode',
          }),
        });
      }

      const sessionVersion = getCurrentSessionVersionForUser(params.userKey, store);
      const token = createSignedAdminSessionToken(
        params.actor,
        Date.now(),
        params.role,
        params.userKey,
        sessionVersion
      );
      return res.json({
        ok: true,
        adminToken: token,
        actor: params.actor,
        userKey: params.userKey,
        role: params.role,
        totpEnabled: false,
        requiresTotpSetup: params.requireTotpSetup,
      });
    };

    // 1. Named user login (assigned Order Trackers, Salespeople, Dispatchers, or Owner admins)
    if (rawUsername) {
      const cleanUser = normalizeCpanelUsername(rawUsername);
      const lowerRaw = rawUsername.toLowerCase();
      const matched = (store.cpanelUsers ?? []).find(
        (u) =>
          (cleanUser && u.username === cleanUser) ||
          (u.email && u.email.toLowerCase() === lowerRaw)
      );

      if (matched) {
        if (!matched.active) {
          await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
          return res.status(403).json({
            error: 'This user account has been paused by the Owner Admin.',
          });
        }
        if (!verifyAdminPasscodeHash(rawPasscode, matched.passcodeHash)) {
          await logFailedLogin(matched.username, `Failed passcode attempt for @${matched.username}.`);
          await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
          return res.status(401).json({ error: 'Incorrect username or passcode.' });
        }
        await updateStore((s) => {
          const target = (s.cpanelUsers ?? []).find((u) => u.id === matched.id);
          if (target) {
            target.lastLoginAt = new Date().toISOString();
            appendAudit(
              s,
              matched.name,
              'user_login',
              matched.username,
              `${matched.role} user signed in.`
            );
          }
        });
        return await issueOrChallengeForUser({
          role: matched.role,
          actor: matched.name,
          userKey: matched.id,
          allowLegacyOwnerFallback: false,
          requireTotpSetup: matched.requireTotp,
        });
      }

      if (
        (cleanUser === 'owner-admin' || cleanUser === 'owner' || getConfiguredAdminEmails().has(lowerRaw)) &&
        checkOwnerPasscode()
      ) {
        const ownerKey = getConfiguredAdminEmails().has(lowerRaw) ? lowerRaw : 'owner-admin';
        return await issueOrChallengeForUser({
          role: 'owner',
          actor: ownerKey,
          userKey: ownerKey,
          allowLegacyOwnerFallback: true,
          requireTotpSetup: true,
        });
      }

      await logFailedLogin(cleanUser || rawUsername, `Failed login attempt for unknown account.`);
      await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
      return res.status(401).json({ error: 'Incorrect username or passcode.' });
    }

    // 2. Passcode-only login (Primary Owner Admin or Legacy Shared Dispatch Staff passcode)
    if (checkOwnerPasscode()) {
      return await issueOrChallengeForUser({
        role: 'owner',
        actor: 'owner-admin',
        userKey: 'owner-admin',
        allowLegacyOwnerFallback: true,
        requireTotpSetup: true,
      });
    }

    if (checkSharedDispatcherPasscode()) {
      return await issueOrChallengeForUser({
        role: 'dispatcher',
        actor: 'dispatch-staff',
        userKey: 'dispatch-staff',
        allowLegacyOwnerFallback: false,
        requireTotpSetup: false,
      });
    }

    if (!envOwnerPasscode && !store.adminCredentialHash) {
      return res.status(409).json({
        error: 'Admin passcode has not been initialized yet. Complete first-run setup first.',
      });
    }

    await logFailedLogin('owner-admin', 'Failed passcode-only admin login attempt.');
    await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
    return res.status(401).json({ error: 'Incorrect passcode.' });
  }
);

// Verify Firebase Google ID token for Owner Admin OR assigned staff email & enforce per-user Google Authenticator 2FA
app.post(
  '/api/admin/google-auth',
  enforceRateLimit(adminLoginLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const rawIdToken =
      typeof (req.body as { idToken?: unknown })?.idToken === 'string'
        ? (req.body as { idToken: string }).idToken.trim()
        : '';
    if (!rawIdToken) {
      return res.status(400).json({ error: 'Missing Google sign-in token.' });
    }

    let verified;
    try {
      verified = await verifyFirebaseGoogleIdToken(rawIdToken, PROJECT_ROOT);
    } catch {
      return res.status(503).json({
        error: 'Unable to contact Google authentication certificates right now.',
      });
    }
    if (!verified || !verified.emailVerified) {
      await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
      return res.status(401).json({
        error: 'Google sign-in token is invalid or expired. Please sign in again.',
      });
    }

    const store = await readStore();
    const emailLower = verified.email.toLowerCase();
    const isAllowlistedOwner = getConfiguredAdminEmails().has(emailLower);
    const assignedUser = (store.cpanelUsers ?? []).find(
      (u) => u.active && u.email && u.email.toLowerCase() === emailLower
    );

    if (!isAllowlistedOwner && !assignedUser) {
      await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
      return res.status(403).json({
        error: `${verified.email} is not assigned in cPanel Users & 2FA.`,
      });
    }

    const role: AdminRole = isAllowlistedOwner ? 'owner' : assignedUser!.role;
    const userKey = isAllowlistedOwner ? emailLower : assignedUser!.id;
    const actor = isAllowlistedOwner ? verified.email : assignedUser!.name;
    const allowLegacy = isAllowlistedOwner;
    const requireTotpSetup = isAllowlistedOwner ? true : assignedUser!.requireTotp;

    const user = {
      email: verified.email,
      displayName: verified.name || deriveDisplayNameFromEmail(verified.email),
      signedInAt: new Date().toISOString(),
      verified: true,
      authMethod: 'google' as const,
    };
    const sessionToken = createSignedEmailSessionToken(user);
    const cookieAttrs = buildCookieAttributes(req, 7 * 24 * 60 * 60);
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}; ${cookieAttrs}`
    );

    const totp = await resolveTotpForUser(userKey, allowLegacy);
    if (totp.enabled) {
      return res.json({
        ok: true,
        requiresTotp: true,
        actor,
        userKey,
        role,
        challengeToken: createTotpChallengeToken({
          actor,
          userKey,
          role,
          method: 'email',
        }),
        user,
        sessionToken,
      });
    }

    if (assignedUser) {
      await updateStore((s) => {
        const target = (s.cpanelUsers ?? []).find((u) => u.id === assignedUser.id);
        if (target) target.lastLoginAt = new Date().toISOString();
      });
    }

    const sessionVersion = getCurrentSessionVersionForUser(userKey, store);
    const adminToken = createSignedAdminSessionToken(actor, Date.now(), role, userKey, sessionVersion);
    return res.json({
      ok: true,
      adminToken,
      actor,
      userKey,
      role,
      totpEnabled: false,
      requiresTotpSetup: requireTotpSetup,
      user,
      sessionToken,
    });
  }
);

// Step 2 of Google Authenticator 2FA unlock (strictly scoped to the challenged user's own secret)
app.post(
  '/api/admin/login/verify-totp',
  enforceRateLimit(adminLoginLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const body = req.body as {
      challengeToken?: unknown;
      code?: unknown;
      recoveryCode?: unknown;
    };
    const challenge = verifyTotpChallengeToken(body.challengeToken);
    if (!challenge) {
      return res.status(401).json({
        error: 'Verification challenge expired. Please enter your passcode again.',
      });
    }

    const userKey = normalizeTotpUserKey(challenge.userKey || challenge.actor);
    const allowLegacy = isPrimaryOwnerUserKey(userKey);
    const totp = await resolveTotpForUser(userKey, allowLegacy);
    if (!totp.enabled || !totp.secret) {
      return res.status(400).json({ error: 'Google Authenticator 2FA is not enabled for this user.' });
    }

    const rawCode = sanitizeTextInput(body.code, 16).replace(/\s+/g, '');
    const rawRecovery = sanitizeTextInput(body.recoveryCode, 24);

    if (rawRecovery) {
      const saved = await getSavedIntegrations(true);
      const userRec = resolveUserTotpRecord(saved, userKey, allowLegacy);
      const consumed = verifyAndConsumeRecoveryCode(
        rawRecovery,
        userRec?.recoveryHashes ?? []
      );
      if (!consumed.matched) {
        await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
        return res.status(401).json({ error: 'Invalid recovery backup code.' });
      }
      if (!saved.totpUsers) saved.totpUsers = {};
      if (saved.totpUsers[userKey]) {
        saved.totpUsers[userKey].recoveryHashes = consumed.remainingHashes;
      } else if (allowLegacy && saved.totp) {
        saved.totp.recoveryHashes = consumed.remainingHashes;
      }
      await writeEncryptedIntegrations(DATA_DIR, saved);
      invalidateIntegrationsCache();
      await updateStore((store) => {
        appendAudit(
          store,
          challenge.actor,
          'totp_recovery_login',
          userKey,
          `Unlocked cPanel (${challenge.role}) using a single-use backup recovery code (${consumed.remainingHashes.length} remaining).`
        );
      });
      const recSessionVer = getCurrentSessionVersionForUser(userKey);
      const adminToken = createSignedAdminSessionToken(
        challenge.actor,
        Date.now(),
        challenge.role,
        userKey,
        recSessionVer
      );
      return res.json({
        ok: true,
        adminToken,
        actor: challenge.actor,
        userKey,
        role: challenge.role,
        usedRecoveryCode: true,
        remainingRecoveryCodes: consumed.remainingHashes.length,
      });
    }

    const verifyRes = verifyTotpCode(totp.secret, rawCode, {
      lastUsedStep: totp.lastUsedStep,
      windowSteps: 1,
    });
    if (!verifyRes.valid || verifyRes.matchedStep === null) {
      await updateStore((s) => {
        appendAudit(s, 'security', 'admin_totp_failed', userKey, `Failed 2FA verification attempt for ${challenge.actor}.`);
      }).catch(() => {});
      await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
      return res.status(401).json({
        error: verifyRes.replayed
          ? 'That 6-digit code was already used. Wait for the next code in Google Authenticator.'
          : 'Incorrect 6-digit Google Authenticator code.',
      });
    }

    const saved = await getSavedIntegrations(true);
    if (!saved.totpUsers) saved.totpUsers = {};
    if (saved.totpUsers[userKey]) {
      saved.totpUsers[userKey].lastUsedStep = verifyRes.matchedStep;
    } else if (allowLegacy && saved.totp) {
      saved.totp.lastUsedStep = verifyRes.matchedStep;
    }
    await writeEncryptedIntegrations(DATA_DIR, saved);
    invalidateIntegrationsCache();

    const sessionVer = getCurrentSessionVersionForUser(userKey);
    const adminToken = createSignedAdminSessionToken(
      challenge.actor,
      Date.now(),
      challenge.role,
      userKey,
      sessionVer
    );
    return res.json({
      ok: true,
      adminToken,
      actor: challenge.actor,
      userKey,
      role: challenge.role,
    });
  }
);

// Per-User Independent Google Authenticator (TOTP 2FA) Status, Setup, Verify & Disable
app.get('/api/admin/totp/me', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (!adminActor) {
    return res.status(403).json({ error: 'Authentication required.' });
  }
  const saved = await getSavedIntegrations(true);
  const allowLegacy = isPrimaryOwnerUserKey(adminActor.userKey);
  return res.json({
    ok: true,
    userKey: adminActor.userKey,
    actor: adminActor.actor,
    role: adminActor.role,
    totp: maskUserTotpStatus(saved, adminActor.userKey, allowLegacy, process.env),
  });
});

app.post(
  '/api/admin/totp/setup',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor) {
      return res.status(403).json({ error: 'Sign in to cPanel first to enroll Google Authenticator.' });
    }
    const userKey = normalizeTotpUserKey(adminActor.userKey);
    const allowLegacy = isPrimaryOwnerUserKey(userKey);
    if (allowLegacy && process.env.CMD_TOTP_SECRET?.trim()) {
      return res.status(400).json({
        error: 'CMD_TOTP_SECRET is managed via server environment variables.',
      });
    }

    const issuer =
      sanitizeTextInput(
        (req.body as { issuer?: unknown })?.issuer ||
          process.env.CMD_TOTP_ISSUER ||
          'Limuru Dairy cPanel',
        60
      ) || 'Limuru Dairy cPanel';
    const currentCode = sanitizeTextInput((req.body as { currentCode?: unknown })?.currentCode, 24);
    const saved = await getSavedIntegrations(true);
    if (!saved.totpUsers) saved.totpUsers = {};

    // Step-up check: require current 6-digit TOTP code or recovery code before replacing an active 2FA secret
    const activeTotp = await resolveTotpForUser(userKey, allowLegacy);
    let pendingReauthAt: number | undefined;
    if (activeTotp.enabled && activeTotp.secret) {
      if (!currentCode) {
        return res.status(403).json({
          error: 'Enter your current 6-digit Authenticator code or backup recovery code to replace your existing 2FA key.',
          requiresStepUp: true,
        });
      }
      const totpCheck = verifyTotpCode(activeTotp.secret, currentCode, {
        lastUsedStep: activeTotp.lastUsedStep,
        windowSteps: 1,
      });
      const recCheck = totpCheck.valid
        ? { matched: false, remainingHashes: activeTotp.recoveryHashes }
        : verifyAndConsumeRecoveryCode(currentCode, activeTotp.recoveryHashes);
      if (!totpCheck.valid && !recCheck.matched) {
        return res.status(401).json({
          error: 'Current 6-digit Authenticator code or backup recovery code did not match.',
          requiresStepUp: true,
        });
      }
      pendingReauthAt = Date.now();
      if (recCheck.matched) {
        if (saved.totpUsers[userKey]) {
          saved.totpUsers[userKey].recoveryHashes = recCheck.remainingHashes;
        } else if (allowLegacy && saved.totp) {
          saved.totp.recoveryHashes = recCheck.remainingHashes;
        }
      } else if (totpCheck.matchedStep !== null) {
        if (saved.totpUsers[userKey]) {
          saved.totpUsers[userKey].lastUsedStep = totpCheck.matchedStep;
        } else if (allowLegacy && saved.totp) {
          saved.totp.lastUsedStep = totpCheck.matchedStep;
        }
      }
    }

    const secretBase32 = generateTotpSecretBase32();
    const existingRec = saved.totpUsers[userKey] ?? createEmptyUserTotpRecord(issuer);
    saved.totpUsers[userKey] = {
      ...existingRec,
      pendingSecret: secretBase32,
      ...(pendingReauthAt ? { pendingReauthAt } : {}),
      issuer,
    };
    if (userKey === 'owner-admin') {
      const legacy = saved.totp ?? { ...createEmptyUserTotpRecord(issuer), requireDispatcher: false };
      saved.totp = {
        ...legacy,
        pendingSecret: secretBase32,
        ...(pendingReauthAt ? { pendingReauthAt } : {}),
        issuer,
      };
    }
    saved.updatedAt = new Date().toISOString();
    saved.updatedBy = adminActor.actor;
    await writeEncryptedIntegrations(DATA_DIR, saved);
    invalidateIntegrationsCache();

    const accountLabel = `${adminActor.actor || userKey} (${adminActor.role})`;
    const otpAuthUri = buildOtpAuthUri({
      secretBase32,
      accountName: accountLabel,
      issuer,
    });
    const qrDataUrl = await QRCode.toDataURL(otpAuthUri, {
      width: 240,
      margin: 1,
      color: { dark: '#0d2433', light: '#ffffff' },
    });

    return res.json({
      ok: true,
      qrDataUrl,
      otpAuthUri,
      manualKey: secretBase32,
      issuer,
      accountName: accountLabel,
      userKey,
      serverEpochMs: Date.now(),
    });
  }
);

app.post(
  '/api/admin/totp/verify-setup',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor) {
      return res.status(403).json({ error: 'Authentication required.' });
    }

    const userKey = normalizeTotpUserKey(adminActor.userKey);
    const allowLegacy = isPrimaryOwnerUserKey(userKey);
    const body = req.body as { code?: unknown; currentCode?: unknown; requireDispatcher?: unknown };
    const saved = await getSavedIntegrations(true);
    const userRec = saved.totpUsers?.[userKey];
    const pendingSecret =
      userRec?.pendingSecret?.trim() ||
      (userKey === 'owner-admin' ? saved.totp?.pendingSecret?.trim() : '') ||
      '';
    if (!pendingSecret) {
      return res.status(400).json({
        error: 'Start Google Authenticator setup first to generate your personal QR key.',
      });
    }

    // Require step-up verification when replacing an already-enabled 2FA secret
    const activeTotp = await resolveTotpForUser(userKey, allowLegacy);
    if (activeTotp.enabled && activeTotp.secret) {
      const reauthAt =
        userRec?.pendingReauthAt ??
        (userKey === 'owner-admin' ? saved.totp?.pendingReauthAt : undefined) ??
        0;
      const reauthFresh = reauthAt > 0 && Date.now() - reauthAt <= 10 * 60_000;
      if (!reauthFresh) {
        const currentCode = sanitizeTextInput(body.currentCode, 24);
        const stepCheck = currentCode
          ? verifyTotpCode(activeTotp.secret, currentCode, {
              lastUsedStep: activeTotp.lastUsedStep,
              windowSteps: 1,
            })
          : { valid: false, matchedStep: null };
        const recStepCheck =
          !stepCheck.valid && currentCode
            ? verifyAndConsumeRecoveryCode(currentCode, activeTotp.recoveryHashes)
            : { matched: false };
        if (!stepCheck.valid && !recStepCheck.matched) {
          return res.status(403).json({
            error: 'Re-verify with your current Authenticator code before replacing your active 2FA secret.',
            requiresStepUp: true,
          });
        }
      }
    }

    const verification = verifyTotpCode(pendingSecret, body.code, { windowSteps: 1 });
    if (!verification.valid || verification.matchedStep === null) {
      return res.status(400).json({
        error: 'The 6-digit code did not match your Authenticator app. Check device time & retry.',
      });
    }

    const recoveryCodes = generateRecoveryCodes(8);
    const recoveryHashes = recoveryCodes.map(hashRecoveryCode);
    const nextRecord: StoredTotpVaultConfig = {
      enabled: true,
      secret: pendingSecret,
      pendingSecret: '',
      pendingReauthAt: undefined,
      issuer: userRec?.issuer || 'Limuru Dairy cPanel',
      requireDispatcher:
        adminActor.role === 'owner'
          ? Boolean(body.requireDispatcher)
          : Boolean(saved.totp?.requireDispatcher),
      lastUsedStep: verification.matchedStep,
      recoveryHashes,
      enabledAt: new Date().toISOString(),
    };

    if (!saved.totpUsers) saved.totpUsers = {};
    saved.totpUsers[userKey] = nextRecord;
    if (userKey === 'owner-admin') {
      saved.totp = { ...nextRecord, requireDispatcher: Boolean(body.requireDispatcher) };
      cachedVaultTotpEnabled = true;
    }
    saved.updatedAt = new Date().toISOString();
    saved.updatedBy = adminActor.actor;
    await writeEncryptedIntegrations(DATA_DIR, saved);
    invalidateIntegrationsCache();
    cachedVaultTotpUserKeys.add(userKey);

    // Revoke all previously issued sessions for this user and issue a fresh token for the current session
    const nextSessionVer = await updateStore((store) => {
      const sv = bumpUserSessionVersion(store, adminActor.userKey);
      appendAudit(
        store,
        adminActor.actor,
        activeTotp.enabled ? 'rotate_totp_2fa' : 'enable_totp_2fa',
        userKey,
        `${activeTotp.enabled ? 'Rotated' : 'Enabled'} personal Google Authenticator 2FA for ${adminActor.actor} (${adminActor.role}) and revoked older sessions.`
      );
      return sv;
    });
    const refreshedAdminToken = createSignedAdminSessionToken(
      adminActor.actor,
      Date.now(),
      adminActor.role,
      adminActor.userKey,
      nextSessionVer
    );

    return res.json({
      ok: true,
      adminToken: refreshedAdminToken,
      recoveryCodes,
      totp: maskUserTotpStatus(saved, userKey, allowLegacy, process.env),
    });
  }
);

app.post(
  '/api/admin/totp/disable',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor) {
      return res.status(403).json({ error: 'Authentication required.' });
    }
    const userKey = normalizeTotpUserKey(adminActor.userKey);
    const allowLegacy = isPrimaryOwnerUserKey(userKey);
    if (allowLegacy && process.env.CMD_TOTP_SECRET?.trim()) {
      return res.status(400).json({
        error: 'CMD_TOTP_SECRET is locked in your server environment configuration.',
      });
    }

    const saved = await getSavedIntegrations(true);
    const totp = await resolveTotpForUser(userKey, allowLegacy);
    if (!totp.enabled || !totp.secret) {
      return res.status(400).json({ error: 'Google Authenticator is not currently enabled on your account.' });
    }

    const rawCode = sanitizeTextInput((req.body as { code?: unknown })?.code, 24);
    const totpCheck = verifyTotpCode(totp.secret, rawCode, {
      lastUsedStep: totp.lastUsedStep,
      windowSteps: 1,
    });
    const recoveryCheck = totpCheck.valid
      ? { matched: false }
      : verifyAndConsumeRecoveryCode(rawCode, totp.recoveryHashes);

    if (!totpCheck.valid && !recoveryCheck.matched) {
      return res.status(401).json({
        error: 'Enter a valid 6-digit Authenticator code or recovery code to disable your 2FA.',
      });
    }

    if (!saved.totpUsers) saved.totpUsers = {};
    saved.totpUsers[userKey] = createEmptyUserTotpRecord(totp.issuer || 'Limuru Dairy cPanel');
    if (userKey === 'owner-admin' && saved.totp) {
      saved.totp = {
        ...createEmptyUserTotpRecord(saved.totp.issuer || 'Limuru Dairy cPanel'),
        requireDispatcher: false,
      };
      cachedVaultTotpEnabled = false;
    }
    saved.updatedAt = new Date().toISOString();
    saved.updatedBy = adminActor.actor;
    await writeEncryptedIntegrations(DATA_DIR, saved);
    invalidateIntegrationsCache();
    cachedVaultTotpUserKeys.delete(userKey);

    const nextSessionVer = await updateStore((store) => {
      const sv = bumpUserSessionVersion(store, adminActor.userKey);
      appendAudit(
        store,
        adminActor.actor,
        'disable_totp_2fa',
        userKey,
        `Disabled personal Google Authenticator 2FA for ${adminActor.actor} and revoked older sessions.`
      );
      return sv;
    });
    const refreshedAdminToken = createSignedAdminSessionToken(
      adminActor.actor,
      Date.now(),
      adminActor.role,
      adminActor.userKey,
      nextSessionVer
    );

    return res.json({
      ok: true,
      adminToken: refreshedAdminToken,
      totp: maskUserTotpStatus(saved, userKey, allowLegacy, process.env),
    });
  }
);

app.patch(
  '/api/admin/totp/settings',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required.' });
    }

    const body = req.body as { requireDispatcher?: unknown };
    const saved = await getSavedIntegrations(true);
    if (saved.totp) {
      saved.totp.requireDispatcher = Boolean(body.requireDispatcher);
      saved.updatedAt = new Date().toISOString();
      saved.updatedBy = adminActor.actor;
      await writeEncryptedIntegrations(DATA_DIR, saved);
      invalidateIntegrationsCache();
    }

    await updateStore((store) => {
      appendAudit(
        store,
        adminActor.actor,
        'update_totp_policy',
        'cmd-2fa',
        `Set shared Dispatch Staff 2FA requirement to ${Boolean(body.requireDispatcher)}.`
      );
    });

    return res.json({
      ok: true,
      totp: maskUserTotpStatus(saved, adminActor.userKey, isPrimaryOwnerUserKey(adminActor.userKey), process.env),
    });
  }
);

// Owner Admin User Management: Assign Order Trackers, Salespeople (WhatsApp Delivery), & Dispatchers
app.get('/api/admin/users', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (!adminActor || adminActor.role !== 'owner') {
    return res.status(403).json({ error: 'Owner Admin permission required.' });
  }
  const [store, saved] = await Promise.all([readStore(), getSavedIntegrations(true)]);
  const users = (store.cpanelUsers ?? []).map((u) => toPublicCpanelUser(u, saved));
  return res.json({ ok: true, users });
});

app.post(
  '/api/admin/users',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to add users.' });
    }
    const body = req.body as {
      name?: unknown;
      username?: unknown;
      email?: unknown;
      phone?: unknown;
      role?: unknown;
      passcode?: unknown;
      requireTotp?: unknown;
    };
    const name = sanitizeTextInput(body.name, 80);
    const username = normalizeCpanelUsername(body.username);
    const phone = normalizeKenyanPhone(body.phone);
    const rawEmail = sanitizeTextInput(body.email, 120);
    const cleanEmail = rawEmail ? sanitizeAndValidateEmail(rawEmail) : null;
    const rawRole = body.role;
    const passcode = sanitizeTextInput(body.passcode, 128);
    const requireTotp = body.requireTotp === false ? false : true;

    if (name.length < 2) {
      return res.status(400).json({ error: 'Enter the staff member full name.' });
    }
    if (!username || username.length < 3 || username === 'owner' || username === 'owner-admin') {
      return res.status(400).json({ error: 'Choose a username of 3-40 characters (letters, numbers, dots, dashes).' });
    }
    if (!phone) {
      return res.status(400).json({ error: 'Enter a valid Kenyan WhatsApp phone number (e.g. 07XX XXX XXX).' });
    }
    if (rawEmail && !cleanEmail) {
      return res.status(400).json({ error: 'Enter a valid email address or leave email blank.' });
    }
    if (
      rawRole !== 'owner' &&
      rawRole !== 'tracker' &&
      rawRole !== 'sales' &&
      rawRole !== 'dispatcher'
    ) {
      return res.status(400).json({ error: 'Select a valid role (Order Tracker, Salesperson, Dispatcher, or Owner).' });
    }
    if (passcode.length < 8) {
      return res.status(400).json({ error: 'User passcode must be at least 8 characters.' });
    }

    const created = await updateStore((store) => {
      const list = store.cpanelUsers ?? [];
      if (list.some((u) => u.username === username)) {
        return { error: `Username "${username}" already exists.` as const };
      }
      if (cleanEmail && list.some((u) => u.email?.toLowerCase() === cleanEmail.toLowerCase())) {
        return { error: `Email "${cleanEmail}" is already assigned to another user.` as const };
      }
      const userRec: StoredCpanelUserRecord = {
        id: `usr-${crypto.randomUUID().slice(0, 12)}`,
        name,
        username,
        ...(cleanEmail ? { email: cleanEmail } : {}),
        phone,
        role: rawRole,
        active: true,
        requireTotp,
        passcodeHash: hashAdminPasscode(passcode),
        createdAt: new Date().toISOString(),
        createdBy: adminActor.actor,
      };
      list.unshift(userRec);
      store.cpanelUsers = list.slice(0, 150);
      appendAudit(
        store,
        adminActor.actor,
        'create_cpanel_user',
        userRec.username,
        `Created ${userRec.role} account "${userRec.name}" (@${userRec.username}).`
      );
      return { userRec };
    });

    if ('error' in created) {
      return res.status(409).json({ error: created.error });
    }

    const saved = await getSavedIntegrations(true);
    return res.status(201).json({
      ok: true,
      user: toPublicCpanelUser(created.userRec, saved),
    });
  }
);

app.patch(
  '/api/admin/users/:userId',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to edit users.' });
    }
    const userId = sanitizeTextInput(req.params.userId, 64);
    const body = req.body as {
      name?: unknown;
      phone?: unknown;
      email?: unknown;
      role?: unknown;
      active?: unknown;
      requireTotp?: unknown;
      passcode?: unknown;
      resetTotp?: unknown;
    };

    if (body.passcode !== undefined) {
      const nextPass = sanitizeTextInput(body.passcode, 128);
      if (nextPass.length < 8) {
        return res.status(400).json({ error: 'New passcode must be at least 8 characters.' });
      }
    }

    const updated = await updateStore((store) => {
      const list = store.cpanelUsers ?? [];
      const target = list.find((u) => u.id === userId);
      if (!target) return { error: 'User not found.' as const, status: 404 as const };

      if (typeof body.name === 'string' && sanitizeTextInput(body.name, 80).length >= 2) {
        target.name = sanitizeTextInput(body.name, 80);
      }
      if (body.phone !== undefined) {
        const nextPhone = normalizeKenyanPhone(body.phone);
        if (!nextPhone) {
          return { error: 'Provide a valid Kenyan phone number.' as const, status: 400 as const };
        }
        target.phone = nextPhone;
      }
      if (body.email !== undefined) {
        const rawEmail = sanitizeTextInput(body.email, 120);
        if (!rawEmail) {
          delete target.email;
        } else {
          const validEmail = sanitizeAndValidateEmail(rawEmail);
          if (!validEmail) {
            return { error: 'Provide a valid email address.' as const, status: 400 as const };
          }
          if (list.some((u) => u.id !== userId && u.email?.toLowerCase() === validEmail.toLowerCase())) {
            return { error: `Email "${validEmail}" is already assigned to another user.` as const, status: 409 as const };
          }
          target.email = validEmail;
        }
      }
      let shouldRevokeSessions = Boolean(body.resetTotp);
      if (
        body.role === 'owner' ||
        body.role === 'tracker' ||
        body.role === 'sales' ||
        body.role === 'dispatcher'
      ) {
        if (target.role !== body.role) shouldRevokeSessions = true;
        target.role = body.role;
      }
      if (typeof body.active === 'boolean') {
        if (target.active !== body.active) shouldRevokeSessions = true;
        target.active = body.active;
      }
      if (typeof body.requireTotp === 'boolean') {
        if (target.requireTotp !== body.requireTotp) shouldRevokeSessions = true;
        target.requireTotp = body.requireTotp;
      }
      if (typeof body.passcode === 'string' && sanitizeTextInput(body.passcode, 128).length >= 8) {
        target.passcodeHash = hashAdminPasscode(sanitizeTextInput(body.passcode, 128));
        shouldRevokeSessions = true;
      }
      if (shouldRevokeSessions) {
        target.sessionVersion = (target.sessionVersion ?? 1) + 1;
      }
      appendAudit(
        store,
        adminActor.actor,
        body.resetTotp ? 'reset_user_totp' : 'update_cpanel_user',
        target.username,
        body.resetTotp
          ? `Reset Google Authenticator 2FA secret for @${target.username}.`
          : `Updated @${target.username} (${target.role}, ${target.active ? 'active' : 'paused'}).`
      );
      return { status: 200 as const, target };
    });

    if ('error' in updated) {
      return res.status(updated.status).json({ error: updated.error });
    }

    if (body.resetTotp === true) {
      const saved = await getSavedIntegrations(true);
      if (saved.totpUsers && saved.totpUsers[userId]) {
        delete saved.totpUsers[userId];
        saved.updatedAt = new Date().toISOString();
        saved.updatedBy = adminActor.actor;
        await writeEncryptedIntegrations(DATA_DIR, saved);
        invalidateIntegrationsCache();
        cachedVaultTotpUserKeys.delete(normalizeTotpUserKey(userId));
      }
    }

    const saved = await getSavedIntegrations(true);
    return res.json({
      ok: true,
      user: toPublicCpanelUser(updated.target, saved),
    });
  }
);

app.delete(
  '/api/admin/users/:userId',
  enforceRateLimit(authLimiter),
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to remove users.' });
    }
    const userId = sanitizeTextInput(req.params.userId, 64);
    const removed = await updateStore((store) => {
      const list = store.cpanelUsers ?? [];
      const idx = list.findIndex((u) => u.id === userId);
      if (idx === -1) return null;
      const [rem] = list.splice(idx, 1);
      store.cpanelUsers = list;
      appendAudit(
        store,
        adminActor.actor,
        'delete_cpanel_user',
        rem.username,
        `Removed cPanel user "${rem.name}" (@${rem.username}).`
      );
      return rem;
    });
    if (!removed) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const saved = await getSavedIntegrations(true);
    if (saved.totpUsers?.[userId]) {
      delete saved.totpUsers[userId];
      await writeEncryptedIntegrations(DATA_DIR, saved);
      invalidateIntegrationsCache();
      cachedVaultTotpUserKeys.delete(normalizeTotpUserKey(userId));
    }
    return res.json({ ok: true, userId });
  }
);

// Salespeople Roster for Order Assignment (Owner, Order Tracker, Dispatcher)
app.get('/api/admin/sales-roster', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (!adminActor || adminActor.role === 'sales') {
    return res.status(403).json({ error: 'Order Tracker or Admin permission required.' });
  }
  const store = await readStore();
  const salesRoster = (store.cpanelUsers ?? [])
    .filter((u) => u.active && u.role === 'sales')
    .map(toSalesRosterMember);
  return res.json({ ok: true, salesRoster });
});

app.get('/api/admin/overview', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (!adminActor) {
    return res.status(403).json({ error: 'Dispatch Admin authentication required.' });
  }
  try {
    const store = await readStore();
    if (adminActor.role === 'sales') {
      const myOrders = store.orders
        .filter((o) => o.assignedSalesUserId === adminActor.userKey)
        .slice(0, 100)
        .map(toPublicOrderReceipt);
      return res.json({
        orders: myOrders,
        quotes: [],
        farmerRequests: [],
        inquiries: [],
        newsletterCount: 0,
        salesRoster: [],
      });
    }

    const salesRoster = (store.cpanelUsers ?? [])
      .filter((u) => u.active && u.role === 'sales')
      .map(toSalesRosterMember);

    return res.json({
      orders: store.orders.slice(0, 200).map(toPublicOrderReceipt),
      quotes: store.quotes.slice(0, 100).map(toPublicQuoteReceipt),
      farmerRequests: store.farmerRequests.slice(0, 100),
      inquiries: store.inquiries.slice(0, 100),
      newsletterCount: store.newsletter.length,
      salesRoster,
    });
  } catch {
    return res.status(500).json({ error: 'Unable to load dispatch overview.' });
  }
});

// Assign Order to a Salesperson for WhatsApp Delivery (Owner, Order Tracker, Dispatcher)
app.patch(
  '/api/admin/orders/:orderNumber/assign',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role === 'sales') {
      return res.status(403).json({ error: 'Only Owner Admin, Order Trackers, or Dispatchers can assign orders.' });
    }
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    if (!/^LDF-\d{4,8}$/.test(orderNumber)) {
      return res.status(400).json({ error: 'Invalid order reference format.' });
    }

    const body = req.body as { salesUserId?: unknown; trackingNotes?: unknown };
    const rawSalesId =
      typeof body.salesUserId === 'string' ? sanitizeTextInput(body.salesUserId, 64) : '';
    const hasNotes = body.trackingNotes !== undefined;
    const trackingNotes = hasNotes ? sanitizeTextInput(body.trackingNotes, 240) : undefined;

    const result = await updateStore((store) => {
      const target = store.orders.find((o) => o.orderNumber === orderNumber);
      if (!target) {
        return { error: 'Order not found.' as const, status: 404 as const };
      }

      let assignedUser: StoredCpanelUserRecord | undefined;
      if (rawSalesId) {
        assignedUser = (store.cpanelUsers ?? []).find(
          (u) => u.id === rawSalesId && u.active && u.role === 'sales'
        );
        if (!assignedUser) {
          return {
            error: 'Selected salesperson was not found or is currently paused.' as const,
            status: 404 as const,
          };
        }
        target.assignedSalesUserId = assignedUser.id;
        target.assignedSalesName = assignedUser.name;
        target.assignedSalesPhone = assignedUser.phone;
        target.assignedAt = new Date().toISOString();
        target.assignedBy = adminActor.actor;
      } else if (body.salesUserId === null || body.salesUserId === '') {
        delete target.assignedSalesUserId;
        delete target.assignedSalesName;
        delete target.assignedSalesPhone;
        delete target.assignedAt;
        delete target.assignedBy;
      }

      if (hasNotes) {
        if (trackingNotes) {
          target.trackingNotes = trackingNotes;
        } else {
          delete target.trackingNotes;
        }
      }

      target.statusUpdatedAt = new Date().toISOString();
      appendAudit(
        store,
        adminActor.actor,
        'assign_order_sales',
        orderNumber,
        assignedUser
          ? `Assigned order #${orderNumber} to salesperson ${assignedUser.name} (${assignedUser.phone}).`
          : `Updated order assignment/notes on #${orderNumber}.`
      );
      return {
        status: 200 as const,
        order: toPublicOrderReceipt(target),
        assignedUser,
      };
    });

    if ('error' in result) {
      return res.status(result.status).json({ error: result.error });
    }

    const whatsappAssignUrl = result.assignedUser
      ? buildSalesAssignmentWhatsAppUrl(result.order, result.assignedUser.phone, result.assignedUser.name)
      : null;

    return res.json({
      ok: true,
      order: result.order,
      whatsappAssignUrl,
    });
  }
);

app.patch(
  '/api/admin/orders/:orderNumber/status',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role === 'sales') {
      return res.status(403).json({ error: 'Dispatch Admin or Tracker permission required.' });
    }
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    if (!/^LDF-\d{4,8}$/.test(orderNumber)) {
      return res.status(400).json({ error: 'Invalid order reference format.' });
    }
    const rawStatus = (req.body as { status?: unknown })?.status;
    if (
      rawStatus !== 'confirmed' &&
      rawStatus !== 'packing' &&
      rawStatus !== 'dispatched' &&
      rawStatus !== 'delivered'
    ) {
      return res.status(400).json({ error: 'Invalid order dispatch status.' });
    }
    const est = sanitizeTextInput((req.body as { estimatedDelivery?: unknown })?.estimatedDelivery, 160);
    const hasNotes = (req.body as { trackingNotes?: unknown })?.trackingNotes !== undefined;
    const notes = hasNotes
      ? sanitizeTextInput((req.body as { trackingNotes?: unknown })?.trackingNotes, 240)
      : undefined;

    const updated = await updateStore((store) => {
      const target = store.orders.find((o) => o.orderNumber === orderNumber);
      if (!target) return { error: 'Order not found.' as const, status: 404 as const };
      if (adminActor.role === 'sales' && target.assignedSalesUserId !== adminActor.userKey) {
        return {
          error: 'This order is not assigned to your WhatsApp delivery queue.' as const,
          status: 403 as const,
        };
      }
      target.status = rawStatus;
      target.statusUpdatedAt = new Date().toISOString();
      if (est) target.estimatedDelivery = est;
      if (hasNotes) {
        if (notes) target.trackingNotes = notes;
        else delete target.trackingNotes;
      }
      appendAudit(
        store,
        adminActor.actor,
        'update_order_status',
        orderNumber,
        `Updated order status to "${rawStatus}" (${adminActor.role}).`
      );
      return { status: 200 as const, order: toPublicOrderReceipt(target) };
    });

    if ('error' in updated) {
      return res.status(updated.status).json({ error: updated.error });
    }

    const notified = await notifyAndPersistOrderEvent(
      orderNumber,
      rawStatus,
      getRequestPublicOrigin(req),
      'status_updated'
    );

    return res.json({
      order: notified?.order ?? updated.order,
      notificationEvents: notified?.events ?? [],
    });
  }
);

app.patch(
  '/api/admin/farmer-requests/:requestId/status',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role === 'sales') {
      return res.status(403).json({ error: 'Dispatch Admin or Tracker permission required.' });
    }
    const requestId = String(req.params.requestId || '').trim().toUpperCase();
    if (!/^FRM-\d{4,10}$/.test(requestId)) {
      return res.status(400).json({ error: 'Invalid farmer request ID format.' });
    }
    const rawStatus = (req.body as { status?: unknown })?.status;
    if (rawStatus !== 'submitted' && rawStatus !== 'assigned' && rawStatus !== 'completed') {
      return res.status(400).json({ error: 'Invalid request status.' });
    }

    const updated = await updateStore((store) => {
      const target = store.farmerRequests.find((r) => r.requestId === requestId);
      if (!target) return null;
      target.status = rawStatus;
      appendAudit(
        store,
        adminActor.actor,
        'update_farmer_request',
        requestId,
        `Updated farmer service request status to "${rawStatus}".`
      );
      return target;
    });

    if (!updated) {
      return res.status(404).json({ error: 'Farmer request not found.' });
    }
    return res.json({ request: updated });
  }
);

app.patch(
  '/api/admin/inquiries/:inquiryId/status',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor) {
      return res.status(403).json({ error: 'Dispatch Admin authentication required.' });
    }
    const inquiryId = String(req.params.inquiryId || '').trim().toUpperCase();
    if (!/^INQ-\d{4,10}$/.test(inquiryId)) {
      return res.status(400).json({ error: 'Invalid inquiry ID format.' });
    }
    const rawStatus = (req.body as { status?: unknown })?.status;
    if (rawStatus !== 'open' && rawStatus !== 'responded') {
      return res.status(400).json({ error: 'Invalid inquiry status.' });
    }

    const updated = await updateStore((store) => {
      const target = store.inquiries.find((i) => i.inquiryId === inquiryId);
      if (!target) return null;
      target.status = rawStatus;
      appendAudit(
        store,
        adminActor.actor,
        'update_inquiry',
        inquiryId,
        `Marked inquiry status as "${rawStatus}".`
      );
      return target;
    });

    if (!updated) {
      return res.status(404).json({ error: 'Inquiry not found.' });
    }
    return res.json({ inquiry: updated });
  }
);

app.delete(
  '/api/admin/orders/:orderNumber',
  enforceRateLimit(authLimiter),
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to delete orders.' });
    }
    const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
    if (!/^LDF-\d{4,8}$/.test(orderNumber)) {
      return res.status(400).json({ error: 'Invalid order reference format.' });
    }
    const removed = await updateStore((store) => {
      const idx = store.orders.findIndex((o) => o.orderNumber === orderNumber);
      if (idx === -1) return false;
      store.orders.splice(idx, 1);
      appendAudit(store, adminActor.actor, 'delete_order', orderNumber, `Deleted order ${orderNumber}.`);
      return true;
    });
    if (!removed) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    return res.json({ ok: true, orderNumber });
  }
);

app.delete(
  '/api/admin/quotes/:quoteNumber',
  enforceRateLimit(authLimiter),
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to delete wholesale quotes.' });
    }
    const quoteNumber = String(req.params.quoteNumber || '').trim().toUpperCase();
    if (!/^LDQ-\d{4,8}$/.test(quoteNumber)) {
      return res.status(400).json({ error: 'Invalid quote reference format.' });
    }
    const removed = await updateStore((store) => {
      const idx = store.quotes.findIndex((q) => q.quoteNumber === quoteNumber);
      if (idx === -1) return false;
      store.quotes.splice(idx, 1);
      appendAudit(store, adminActor.actor, 'delete_quote', quoteNumber, `Deleted wholesale quote ${quoteNumber}.`);
      return true;
    });
    if (!removed) {
      return res.status(404).json({ error: 'Wholesale quote not found.' });
    }
    return res.json({ ok: true, quoteNumber });
  }
);

app.delete(
  '/api/admin/farmer-requests/:requestId',
  enforceRateLimit(authLimiter),
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to delete farmer requests.' });
    }
    const requestId = String(req.params.requestId || '').trim().toUpperCase();
    if (!/^FRM-\d{4,10}$/.test(requestId)) {
      return res.status(400).json({ error: 'Invalid farmer request ID format.' });
    }
    const removed = await updateStore((store) => {
      const idx = store.farmerRequests.findIndex((r) => r.requestId === requestId);
      if (idx === -1) return false;
      store.farmerRequests.splice(idx, 1);
      appendAudit(store, adminActor.actor, 'delete_farmer_request', requestId, `Deleted farmer request ${requestId}.`);
      return true;
    });
    if (!removed) {
      return res.status(404).json({ error: 'Farmer request not found.' });
    }
    return res.json({ ok: true, requestId });
  }
);

app.delete(
  '/api/admin/inquiries/:inquiryId',
  enforceRateLimit(authLimiter),
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to delete inquiries.' });
    }
    const inquiryId = String(req.params.inquiryId || '').trim().toUpperCase();
    if (!/^INQ-\d{4,10}$/.test(inquiryId)) {
      return res.status(400).json({ error: 'Invalid inquiry ID format.' });
    }
    const removed = await updateStore((store) => {
      const idx = store.inquiries.findIndex((i) => i.inquiryId === inquiryId);
      if (idx === -1) return false;
      store.inquiries.splice(idx, 1);
      appendAudit(store, adminActor.actor, 'delete_inquiry', inquiryId, `Deleted contact inquiry ${inquiryId}.`);
      return true;
    });
    if (!removed) {
      return res.status(404).json({ error: 'Inquiry not found.' });
    }
    return res.json({ ok: true, inquiryId });
  }
);

app.delete(
  '/api/admin/uploads/:id',
  enforceRateLimit(authLimiter),
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to delete uploads.' });
    }
    const uploadId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(uploadId)) {
      return res.status(400).json({ error: 'Invalid uploaded image ID format.' });
    }

    const result = await updateStore((store) => {
      const current = store.siteContent ?? createDefaultSiteContent();
      const existing = current.uploadedImages ?? [];
      const target = existing.find((img) => img.id === uploadId);
      if (!target) return null;
      const nextUploads = existing.filter((img) => img.id !== uploadId);
      const nextContent: SiteEditableContent = {
        ...current,
        uploadedImages: nextUploads,
        updatedAt: new Date().toISOString(),
        updatedBy: adminActor.actor,
      };
      store.siteContent = nextContent;
      appendAudit(store, adminActor.actor, 'delete_upload', uploadId, `Deleted uploaded photo "${target.label}".`);
      return { removed: target, nextContent };
    });

    if (!result) {
      return res.status(404).json({ error: 'Uploaded image not found.' });
    }

    // Safely remove matching file from disk if strictly inside UPLOADS_DIR
    if (result.removed.url.startsWith('/api/uploads/')) {
      const filename = path.basename(result.removed.url);
      if (/^[a-zA-Z0-9_-]{4,80}\.(png|jpg|jpeg|webp|gif)$/.test(filename)) {
        const resolvedPath = path.resolve(UPLOADS_DIR, filename);
        if (resolvedPath.startsWith(path.resolve(UPLOADS_DIR) + path.sep)) {
          await fs.unlink(resolvedPath).catch(() => undefined);
        }
      }
    }

    const writtenToCode = await syncSiteContentToCodeFile(
      result.nextContent,
      result.nextContent.uploadedImages
    );
    return res.json({
      ok: true,
      content: result.nextContent,
      uploadedImages: result.nextContent.uploadedImages,
      writtenToCode,
    });
  }
);

// Public Site cPanel read endpoint + admin reset endpoint
app.get('/api/site-content', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  try {
    const store = await readStore();
    return res.json({
      ok: true,
      content: store.siteContent ?? (await readCodeSiteContent()),
    });
  } catch {
    return res.json({
      ok: true,
      content: await readCodeSiteContent(),
    });
  }
});

app.post(
  '/api/admin/site-content/reset',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to reset site content.' });
    }
    const resetContent = await updateStore((store) => {
      const defaults = createFactorySiteContent();
      const nextContent: SiteEditableContent = {
        ...defaults,
        uploadedImages: store.siteContent?.uploadedImages ?? [],
        updatedAt: new Date().toISOString(),
        updatedBy: adminActor.actor,
      };
      store.siteContent = nextContent;
      appendAudit(store, adminActor.actor, 'reset_site_content', 'factory', 'Reset site content to factory defaults.');
      return nextContent;
    });
    const writtenToCode = await syncSiteContentToCodeFile(
      null,
      resetContent.uploadedImages
    );
    return res.json({ ok: true, content: resetContent, writtenToCode });
  }
);

// Quick stock toggle available to BOTH Dispatcher & Owner Admin (cannot alter prices)
app.patch(
  '/api/admin/products/:productId/stock',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role === 'sales') {
      return res.status(403).json({ error: 'Admin or Tracker permission required.' });
    }
    const productId = sanitizeTextInput(req.params.productId, 64)
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '');
    const inStock = (req.body as { inStock?: unknown })?.inStock;
    if (!productId || typeof inStock !== 'boolean') {
      return res.status(400).json({ error: 'Provide a valid product ID and boolean inStock.' });
    }
    const updatedContent = await updateStore((store) => {
      const current = store.siteContent ?? createDefaultSiteContent();
      const products = getResolvedProducts(current).map((p) =>
        p.id === productId ? { ...p, inStock } : p
      );
      if (!products.some((p) => p.id === productId)) {
        return null;
      }
      const nextContent: SiteEditableContent = {
        ...current,
        products,
        version: (current.version ?? 1) + 1,
        updatedAt: new Date().toISOString(),
        updatedBy: adminActor.actor,
      };
      store.siteContent = nextContent;
      appendAudit(
        store,
        adminActor.actor,
        'toggle_stock',
        productId,
        `Marked product ${productId} as ${inStock ? 'In Stock' : 'Out of Stock'}.`
      );
      return nextContent;
    });
    if (!updatedContent) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    await syncSiteContentToCodeFile(updatedContent);
    return res.json({ ok: true, content: updatedContent });
  }
);

// Promo Codes & Scheduled Deals (Owner Admin write)
app.get('/api/admin/promos', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (!adminActor || adminActor.role !== 'owner') {
    return res.status(403).json({ error: 'Owner Admin permission required.' });
  }
  const store = await readStore();
  return res.json({ ok: true, promos: store.promoCodes ?? [] });
});

app.post(
  '/api/admin/promos',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to create promo codes.' });
    }
    const parsed = sanitizePromoCodeInput(req.body);
    if (!parsed.ok) {
      return res.status(400).json({ error: parsed.error });
    }
    const result = await updateStore((store) => {
      const list = store.promoCodes ?? [];
      if (list.some((p) => p.code === parsed.promo.code)) {
        return { error: `Promo code "${parsed.promo.code}" already exists.` as const };
      }
      list.unshift(parsed.promo);
      store.promoCodes = list.slice(0, 100);
      appendAudit(
        store,
        adminActor.actor,
        'create_promo',
        parsed.promo.code,
        `Created promo ${parsed.promo.code} (${parsed.promo.type === 'percent' ? `${parsed.promo.value}%` : `KES ${parsed.promo.value}`} off).`
      );
      return { promo: parsed.promo, promos: store.promoCodes };
    });
    if ('error' in result) {
      return res.status(409).json({ error: result.error });
    }
    return res.status(201).json({ ok: true, ...result });
  }
);

app.put(
  '/api/admin/promos/:promoId',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to update promo codes.' });
    }
    const promoId = sanitizeTextInput(req.params.promoId, 64).toLowerCase();
    const result = await updateStore((store) => {
      const list = store.promoCodes ?? [];
      const idx = list.findIndex((p) => p.id === promoId);
      if (idx === -1) return { status: 404 as const, error: 'Promo code not found.' };
      const parsed = sanitizePromoCodeInput({ ...req.body, id: promoId }, list[idx]);
      if (!parsed.ok) return { status: 400 as const, error: parsed.error };
      if (list.some((p, i) => i !== idx && p.code === parsed.promo.code)) {
        return { status: 409 as const, error: `Promo code "${parsed.promo.code}" already exists.` };
      }
      list[idx] = parsed.promo;
      store.promoCodes = list;
      appendAudit(
        store,
        adminActor.actor,
        'update_promo',
        parsed.promo.code,
        `Updated promo ${parsed.promo.code} (${parsed.promo.active ? 'active' : 'paused'}).`
      );
      return { status: 200 as const, promo: parsed.promo, promos: list };
    });
    if (result.status !== 200) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json({ ok: true, promo: result.promo, promos: result.promos });
  }
);

app.delete(
  '/api/admin/promos/:promoId',
  enforceRateLimit(authLimiter),
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required to delete promo codes.' });
    }
    const promoId = sanitizeTextInput(req.params.promoId, 64).toLowerCase();
    const result = await updateStore((store) => {
      const list = store.promoCodes ?? [];
      const idx = list.findIndex((p) => p.id === promoId);
      if (idx === -1) return null;
      const [removed] = list.splice(idx, 1);
      store.promoCodes = list;
      appendAudit(store, adminActor.actor, 'delete_promo', removed.code, `Deleted promo ${removed.code}.`);
      return list;
    });
    if (!result) {
      return res.status(404).json({ error: 'Promo code not found.' });
    }
    return res.json({ ok: true, promos: result });
  }
);

// Staff Access Passcode Management (Owner Admin ONLY — never exposes plaintext or hash)
app.get('/api/admin/staff-access', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (!adminActor || adminActor.role !== 'owner') {
    return res.status(403).json({ error: 'Owner Admin permission required.' });
  }
  const store = await readStore();
  return res.json({
    ok: true,
    dispatcherConfigured: Boolean(
      process.env.DISPATCHER_PASSCODE?.trim() || store.dispatcherCredentialHash
    ),
    dispatcherSource: process.env.DISPATCHER_PASSCODE?.trim()
      ? 'env'
      : store.dispatcherCredentialHash
        ? 'cpanel'
        : 'none',
    ownerSource: process.env.ADMIN_PASSCODE?.trim() ? 'env' : 'cpanel',
  });
});

app.put(
  '/api/admin/staff-access',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required.' });
    }
    const body = req.body as { dispatcherPasscode?: unknown; clearDispatcher?: unknown };
    if (process.env.DISPATCHER_PASSCODE?.trim()) {
      return res.status(400).json({
        error: 'DISPATCHER_PASSCODE is locked by server environment configuration.',
      });
    }
    if (body.clearDispatcher === true) {
      await updateStore((store) => {
        delete store.dispatcherCredentialHash;
        bumpUserSessionVersion(store, 'dispatch-staff');
        appendAudit(store, adminActor.actor, 'clear_dispatcher_passcode', 'staff-access', 'Removed Dispatch Staff passcode and revoked dispatcher sessions.');
      });
      return res.json({ ok: true, dispatcherConfigured: false, dispatcherSource: 'none' });
    }
    const nextPasscode = sanitizeTextInput(body.dispatcherPasscode, 128);
    if (nextPasscode.length < 8) {
      return res.status(400).json({
        error: 'Dispatch Staff passcode must be at least 8 characters.',
      });
    }
    const envOwner = process.env.ADMIN_PASSCODE?.trim();
    if (envOwner && timingSafeEqualAscii(nextPasscode, envOwner)) {
      return res.status(400).json({
        error: 'Dispatch Staff passcode must be different from the Owner Admin passcode.',
      });
    }
    const storeCheck = await readStore();
    if (
      !envOwner &&
      storeCheck.adminCredentialHash &&
      verifyAdminPasscodeHash(nextPasscode, storeCheck.adminCredentialHash)
    ) {
      return res.status(400).json({
        error: 'Dispatch Staff passcode must be different from the Owner Admin passcode.',
      });
    }
    await updateStore((store) => {
      store.dispatcherCredentialHash = hashAdminPasscode(nextPasscode);
      bumpUserSessionVersion(store, 'dispatch-staff');
      appendAudit(
        store,
        adminActor.actor,
        'set_dispatcher_passcode',
        'staff-access',
        'Set/rotated Dispatch Staff passcode (scrypt-hashed) and revoked prior dispatcher sessions.'
      );
    });
    return res.json({ ok: true, dispatcherConfigured: true, dispatcherSource: 'cpanel' });
  }
);

// Encrypted cPanel Integrations Vault (Owner Admin ONLY — never leaks plaintext secrets)
app.get('/api/admin/integrations', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (!adminActor || adminActor.role !== 'owner') {
    return res.status(403).json({ error: 'Owner Admin permission required.' });
  }
  try {
    const saved = await getSavedIntegrations(true);
    return res.json({
      ok: true,
      integrations: maskIntegrationsForClient(saved, process.env),
    });
  } catch {
    return res.status(500).json({ error: 'Unable to load integrations configuration.' });
  }
});

app.put(
  '/api/admin/integrations',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required.' });
    }
    try {
      const existing = await getSavedIntegrations(true);
      const { next, changedSections } = mergeIntegrationsUpdate(
        existing,
        req.body,
        adminActor.actor
      );
      await writeEncryptedIntegrations(DATA_DIR, next);
      invalidateIntegrationsCache();
      await updateStore((store) => {
        appendAudit(
          store,
          adminActor.actor,
          'update_integrations',
          changedSections.join(', ') || 'integrations',
          `Updated encrypted credentials for: ${changedSections.join(', ') || 'integrations'} (values redacted).`
        );
      });
      return res.json({
        ok: true,
        integrations: maskIntegrationsForClient(next, process.env),
      });
    } catch {
      return res.status(500).json({ error: 'Unable to save encrypted integrations.' });
    }
  }
);

app.post(
  '/api/admin/integrations/test-mpesa',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required.' });
    }
    try {
      const runtimeEnv = await getRuntimeEnv(true);
      const mpesaConfig = resolveMpesaConfig(runtimeEnv, getRequestPublicOrigin(req));
      if (!mpesaConfig.isConfigured) {
        return res.status(400).json({
          ok: false,
          env: mpesaConfig.env,
          message:
            'Incomplete M-Pesa config. Save Consumer Key, Consumer Secret, Passkey, and ShortCode/Till Number first.',
        });
      }
      clearDarajaTokenCache();
      await fetchDarajaAccessToken(mpesaConfig);
      await updateStore((store) => {
        appendAudit(
          store,
          adminActor.actor,
          'test_mpesa',
          mpesaConfig.env,
          `Verified Safaricom Daraja OAuth handshake (${mpesaConfig.env}).`
        );
      });
      return res.json({
        ok: true,
        env: mpesaConfig.env,
        message: `Connected to Safaricom Daraja (${mpesaConfig.env}) successfully!`,
      });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Unable to reach Safaricom Daraja.';
      return res.status(400).json({
        ok: false,
        message: sanitizeTextInput(rawMsg, 220) || 'Safaricom Daraja authentication failed.',
      });
    }
  }
);

app.post(
  '/api/admin/integrations/verify-callback',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required.' });
    }
    const runtimeEnv = await getRuntimeEnv(true);
    const origin = getRequestPublicOrigin(req);
    const mpesaConfig = resolveMpesaConfig(runtimeEnv, origin);
    const autoConfig = resolveDispatchAutomationConfig(runtimeEnv);
    const sampleSig = verifyMpesaCallbackToken(
      'LDF-00000000',
      undefined,
      mpesaConfig.callbackSecret
    );
    void sampleSig;
    const isHttpsCallback = mpesaConfig.callbackBaseUrl.startsWith('https://');
    const isLocalhost = /localhost|127\.0\.0\.1/i.test(mpesaConfig.callbackBaseUrl);
    return res.json({
      ok: true,
      callbackBaseUrl: mpesaConfig.callbackBaseUrl || `${origin || ''}/api/mpesa/callback`,
      isPublicHttpsReady: isHttpsCallback && !isLocalhost,
      autoPackingOnPaid: autoConfig.autoPackingOnPaid,
      autoProgressEnabled: autoConfig.autoProgressEnabled,
      message:
        isHttpsCallback && !isLocalhost
          ? 'Signed HMAC Daraja callback webhook is publicly reachable over HTTPS and ready for STK Push notifications.'
          : 'Callback HMAC verification is ready; configure APP_URL or MPESA_CALLBACK_URL with an HTTPS public domain before switching Daraja to production.',
    });
  }
);

async function runAutoDispatchCycle(appUrl?: string, forceRun = false) {
  const runtimeEnv = await getRuntimeEnv();
  const autoConfig = resolveDispatchAutomationConfig(runtimeEnv);
  if (!forceRun && !autoConfig.autoProgressEnabled) {
    return { progressed: [] as Array<{ orderNumber: string; nextStatus: string; reason: string }> };
  }
  const effectiveConfig = forceRun
    ? { ...autoConfig, autoProgressEnabled: true }
    : autoConfig;

  const storeSnapshot = await readStore();
  const nowMs = Date.now();
  const candidates: Array<{
    orderNumber: string;
    nextStatus: 'packing' | 'dispatched' | 'delivered';
    trigger: OrderNotificationTrigger;
    reason: string;
  }> = [];

  for (const ord of storeSnapshot.orders.slice(0, 120)) {
    const tr = evaluateAutoDispatchTransition(ord, effectiveConfig, nowMs);
    if (tr) {
      candidates.push({
        orderNumber: ord.orderNumber,
        nextStatus: tr.nextStatus,
        trigger: tr.trigger,
        reason: tr.reason,
      });
    }
    if (candidates.length >= 25) break;
  }

  const progressed: Array<{ orderNumber: string; nextStatus: string; reason: string }> = [];
  for (const cand of candidates) {
    const applied = await updateStore((store) => {
      const target = store.orders.find((o) => o.orderNumber === cand.orderNumber);
      if (!target) return null;
      const verifiedTr = evaluateAutoDispatchTransition(target, effectiveConfig, Date.now());
      if (!verifiedTr) return null;
      target.status = verifiedTr.nextStatus;
      target.statusUpdatedAt = new Date().toISOString();
      target.autoDispatchedByScheduler = true;
      appendAudit(
        store,
        'system-auto-dispatch',
        'auto_advance_order',
        cand.orderNumber,
        verifiedTr.reason
      );
      return verifiedTr;
    });
    if (applied) {
      await notifyAndPersistOrderEvent(
        cand.orderNumber,
        applied.trigger,
        appUrl,
        'status_updated'
      );
      progressed.push({
        orderNumber: cand.orderNumber,
        nextStatus: applied.nextStatus,
        reason: applied.reason,
      });
    }
  }

  return { progressed };
}

app.post(
  '/api/admin/dispatch/run-automation',
  enforceRateLimit(authLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const adminActor = extractAdminActor(req);
    if (!adminActor || adminActor.role !== 'owner') {
      return res.status(403).json({ error: 'Owner Admin permission required.' });
    }
    try {
      const { progressed } = await runAutoDispatchCycle(getRequestPublicOrigin(req), true);
      return res.json({
        ok: true,
        progressedCount: progressed.length,
        progressed,
      });
    } catch {
      return res.status(500).json({ error: 'Unable to run dispatch automation cycle.' });
    }
  }
);

app.get('/api/admin/audit-log', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (!adminActor || adminActor.role !== 'owner') {
    return res.status(403).json({ error: 'Owner Admin permission required.' });
  }
  try {
    const store = await readStore();
    return res.json({
      ok: true,
      entries: (store.auditLog ?? []).slice(0, MAX_AUDIT_LOG),
    });
  } catch {
    return res.status(500).json({ error: 'Unable to load admin audit log.' });
  }
});

// Higgsfield AI Cinema Studio image-to-video animation proxy (server-side API key boundary)
app.post(
  '/api/creative/higgsfield/animate',
  enforceRateLimit(writeLimiter),
  requireJsonBody,
  async (req, res) => {
    try {
      if (!verifyMutationOrigin(req)) {
        return res.status(403).json({ error: 'Invalid request origin.' });
      }

      const body = req.body as { sceneId?: unknown; motionId?: unknown };
      const rawAppUrl = (process.env.APP_URL ?? '').trim();
      const publicOrigin =
        (rawAppUrl.startsWith('http://') || rawAppUrl.startsWith('https://')
          ? rawAppUrl
          : '') ||
        getRequestPublicOrigin(req) ||
        `http://localhost:${PORT}`;

      const resolved = resolveSafeHiggsfieldRequest({
        sceneId: body.sceneId,
        motionId: body.motionId,
        publicOrigin,
      });
      if (!resolved.ok) {
        return res.status(400).json({ error: resolved.error });
      }

      const hfConfig = resolveHiggsfieldConfig(process.env);
      if (!hfConfig.isConfigured) {
        return res.status(503).json({
          configured: false,
          mode: 'gpu-cinema-studio',
          error:
            'Higgsfield AI cloud rendering requires HIGGSFIELD_API_KEY and HIGGSFIELD_API_SECRET in server secrets. Playing interactive Cinema Studio GPU motion preview.',
        });
      }

      const idempotencyKey = crypto.randomUUID();
      const upstreamRes = await fetch(
        `${hfConfig.baseUrl}/wan/v2.7/image-to-video`,
        {
          method: 'POST',
          headers: {
            Authorization: `Key ${hfConfig.apiKey}:${hfConfig.apiSecret}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({
            image_url: resolved.imageUrl,
            prompt: resolved.prompt,
            duration: 5,
          }),
          signal: AbortSignal.timeout(15_000),
        }
      );

      const data = (await upstreamRes.json().catch(() => ({}))) as {
        request_id?: unknown;
        status?: unknown;
        detail?: unknown;
        error?: unknown;
      };

      if (!upstreamRes.ok) {
        const message =
          typeof data.detail === 'string'
            ? data.detail
            : typeof data.error === 'string'
            ? data.error
            : 'Unable to submit animation request to Higgsfield AI.';
        return res.status(502).json({
          configured: true,
          mode: 'higgsfield-api',
          error: sanitizeTextInput(message, 200),
        });
      }

      const requestId =
        typeof data.request_id === 'string' ? data.request_id.trim() : '';
      if (!/^[a-zA-Z0-9_-]{8,80}$/.test(requestId)) {
        return res.status(502).json({
          configured: true,
          error: 'Unexpected response format from Higgsfield AI service.',
        });
      }

      return res.status(202).json({
        ok: true,
        configured: true,
        mode: 'higgsfield-api',
        requestId,
        status: typeof data.status === 'string' ? data.status : 'queued',
        sceneId: resolved.scene.id,
        motionId: resolved.motion.id,
      });
    } catch {
      return res.status(502).json({
        configured: true,
        error: 'Higgsfield AI render request timed out. Please try again.',
      });
    }
  }
);

app.get(
  '/api/creative/higgsfield/status/:requestId',
  enforceRateLimit(lookupLimiter),
  async (req, res) => {
    try {
      const requestId = String(req.params.requestId || '').trim();
      if (!/^[a-zA-Z0-9_-]{8,80}$/.test(requestId)) {
        return res.status(400).json({ error: 'Invalid animation request ID.' });
      }

      const hfConfig = resolveHiggsfieldConfig(process.env);
      if (!hfConfig.isConfigured) {
        return res.status(503).json({
          configured: false,
          error: 'Higgsfield AI credentials are not configured on the server.',
        });
      }

      const upstreamRes = await fetch(
        `${hfConfig.baseUrl}/requests/${encodeURIComponent(requestId)}/status`,
        {
          method: 'GET',
          headers: {
            Authorization: `Key ${hfConfig.apiKey}:${hfConfig.apiSecret}`,
          },
          signal: AbortSignal.timeout(10_000),
        }
      );

      if (!upstreamRes.ok) {
        return res.status(502).json({
          error: 'Unable to retrieve animation status from Higgsfield AI.',
        });
      }

      const payload = (await upstreamRes.json().catch(() => ({}))) as {
        status?: unknown;
      };
      const rawStatus =
        typeof payload.status === 'string' ? payload.status.toLowerCase() : 'queued';
      const normalizedStatus =
        rawStatus === 'completed' ||
        rawStatus === 'failed' ||
        rawStatus === 'nsfw' ||
        rawStatus === 'in_progress'
          ? rawStatus
          : 'queued';

      const videoUrl =
        normalizedStatus === 'completed'
          ? extractSafeHiggsfieldVideoUrl(payload)
          : null;

      return res.json({
        ok: true,
        requestId,
        status: normalizedStatus,
        videoUrl,
      });
    } catch {
      return res.status(502).json({
        error: 'Unable to check Higgsfield AI animation status right now.',
      });
    }
  }
);

// Unknown API routes return clean JSON 404
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

function registerErrorHandler(targetApp: express.Express) {
  // Malformed JSON & fallback error handler (prevents leaking stack traces)
  targetApp.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const errObj = err as { type?: string; status?: number };
    if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
      return res.status(413).json({ error: 'Request payload is too large.' });
    }
    if (err instanceof SyntaxError || errObj?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    return res.status(500).json({ error: 'An unexpected server error occurred.' });
  });
}

if (process.env.VERCEL) {
  registerErrorHandler(app);
} else {
  (async () => {
    await reconcileStoreAndCodeSiteContent();
    await getSavedIntegrations(true);

    if (isProd) {
      const distDir = path.resolve(PROJECT_ROOT, 'dist');
      const indexHtmlTemplate = await fs.readFile(path.join(distDir, 'index.html'), 'utf8');

      const sendSubdomainAwareIndex = (req: Request, res: Response) => {
        const origin = getRequestPublicOrigin(req);
        const normalizedReqPath = req.path.replace(/\/+$/, '').toLowerCase() || '/';
        const cmdRoute =
          isCmdRoutePath(req.path, getCmdRoutePath()) ||
          normalizedReqPath === '/cpanel-login';
        res.setHeader(
          'Cache-Control',
          cmdRoute ? 'no-store, no-cache, must-revalidate' : 'no-cache'
        );
        if (!origin) {
          return res.type('html').send(indexHtmlTemplate);
        }
        const allowedSeoPaths = new Set([
          '/',
          '/shop',
          '/about',
          '/farmer-services',
          '/gallery',
          '/media',
        ]);
        const normalizedPath = req.path.replace(/\/+$/, '') || '/';
        const safePath = !cmdRoute && allowedSeoPaths.has(normalizedPath) ? normalizedPath : '/';
        const pageUrl = `${origin}${safePath}`;
        const html = indexHtmlTemplate
          .replace(
            /(<meta\s+property="og:url"\s+content=")[^"]*(")/i,
            `$1${pageUrl}$2`
          )
          .replace(
            /(<link\s+rel="canonical"\s+href=")[^"]*(")/i,
            `$1${pageUrl}$2`
          )
          .replace(
            /(<meta\s+property="og:image"\s+content=")(\/assets\/[^"]*)(")/i,
            `$1${origin}$2$3`
          )
          .replace(
            /(<meta\s+name="twitter:image"\s+content=")(\/assets\/[^"]*)(")/i,
            `$1${origin}$2$3`
          )
          .replaceAll('https://www.limurudairy.co.ke/', `${origin}/`);
        return res.type('html').send(html);
      };

      app.use(
        express.static(distDir, {
          dotfiles: 'deny',
          etag: true,
          index: false,
          maxAge: '7d',
          setHeaders(res, filePath) {
            if (filePath.endsWith('.json')) {
              res.setHeader('Cache-Control', 'no-cache');
            } else if (
              filePath.includes(`${path.sep}assets${path.sep}`) &&
              !filePath.includes(`${path.sep}aistudio${path.sep}`) &&
              /\.(js|css)$/i.test(filePath)
            ) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
              res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
            }
          },
        })
      );
      app.get('*', (req, res) => {
        if (isSensitiveHiddenPath(req.path)) {
          return res.status(404).end();
        }
        return sendSubdomainAwareIndex(req, res);
      });
    } else {
      app.use(
        '/assets',
        express.static(path.resolve(PROJECT_ROOT, 'public/assets'), {
          dotfiles: 'deny',
          maxAge: '1h',
          setHeaders(res) {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          },
        })
      );
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }

    registerErrorHandler(app);

    const autoDispatchInterval = setInterval(() => {
      void runAutoDispatchCycle(process.env.APP_URL).catch(() => {
        // Non-fatal background cycle error
      });
    }, 60_000);
    autoDispatchInterval.unref();

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Limuru Dairy server listening on http://localhost:${PORT}`);
    });
  })().catch((err) => {
    console.error('Failed to start local server:', err);
    process.exit(1);
  });
}

export default app;
