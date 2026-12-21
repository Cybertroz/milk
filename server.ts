import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import compression from 'compression';
import type {
  AuditLogEntry,
  BulkQuoteLineInput,
  BulkQuoteRequest,
  CheckoutFormData,
  ContactInquiryRecord,
  ContactTopic,
  DeliveryZoneId,
  FarmerServiceRequestRecord,
  FarmerServiceType,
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
  getVisibleProducts,
  getVisibleWholesalePacks,
  mergeSiteContentWithOverrides,
  sanitizeSiteContentInput,
  validateUploadedImageDataUrl,
} from './src/utils/siteContent.ts';
import {
  buildIntegrationsEnvOverlay,
  createAuditLogEntry,
  maskIntegrationsForClient,
  mergeIntegrationsUpdate,
  readEncryptedIntegrations,
  writeEncryptedIntegrations,
  type StoredIntegrationsConfig,
} from './src/utils/adminVault.ts';

interface NewsletterSubscriber {
  email: string;
  subscribedAt: string;
}

interface StoreData {
  orders: StoredOrderRecord[];
  quotes: StoredQuoteRecord[];
  newsletter: NewsletterSubscriber[];
  farmerRequests: FarmerServiceRequestRecord[];
  inquiries: ContactInquiryRecord[];
  auditLog?: AuditLogEntry[];
  adminCredentialHash?: string;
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
const INTEGRATIONS_CACHE_MS = 10_000;

async function getSavedIntegrations(forceRefresh = false): Promise<StoredIntegrationsConfig> {
  const now = Date.now();
  if (!forceRefresh && cachedIntegrations && now - cachedIntegrationsAt < INTEGRATIONS_CACHE_MS) {
    return cachedIntegrations;
  }
  const loaded = await readEncryptedIntegrations(DATA_DIR);
  cachedIntegrations = loaded;
  cachedIntegrationsAt = now;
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
  return true;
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
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog.slice(0, MAX_AUDIT_LOG) : [],
      adminCredentialHash:
        typeof parsed.adminCredentialHash === 'string'
          ? parsed.adminCredentialHash
          : undefined,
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
      auditLog: [],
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
    return result;
  });
  writeChain = nextRun.then(
    () => undefined,
    () => undefined
  );
  return nextRun;
}

function isValidDeliveryZone(id: unknown): id is DeliveryZoneId {
  return typeof id === 'string' && DELIVERY_ZONES.some((z) => z.id === id);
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
  const secHeaders = buildSecurityHeaders({
    isDev: !isProd,
    isHttps,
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
  const isPrivateCmdRoute = isCmdRoutePath(req.path, getCmdRoutePath());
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
    if (!adminActor) {
      return res.status(403).json({ error: 'Site cPanel Admin authentication required.' });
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
    if (!adminActor) {
      return res.status(403).json({ error: 'Site cPanel Admin authentication required.' });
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

// Request a 6-digit email verification code (sends real email when SMTP is configured)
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

    const { code, expiresInMinutes } = emailOtpStore.issue(cleanEmail);
    const runtimeEnv = await getRuntimeEnv();
    const mailResult = await sendVerificationOtpEmail(
      cleanEmail,
      code,
      expiresInMinutes,
      runtimeEnv
    );

    return res.json({
      ok: true,
      email: cleanEmail,
      expiresInMinutes,
      emailSent: mailResult.sent,
      previewMode: !mailResult.sent,
      ...(mailResult.sent ? {} : { previewCode: code }),
    });
  }
);

// Verify 6-digit email code & issue signed session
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

      if (
        rawForm.deliveryZoneId !== undefined &&
        !isValidDeliveryZone(rawForm.deliveryZoneId)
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

      const deliveryZoneId: DeliveryZoneId = rawForm.deliveryZoneId ?? 'kiambu-ruaka';
      const deliveryWindowId =
        rawForm.deliveryWindowId === 'afternoon' ||
        rawForm.deliveryWindowId === 'evening'
          ? rawForm.deliveryWindowId
          : 'morning';

      const cleanForm: CheckoutFormData = {
        fullName: sanitizeTextInput(rawForm.fullName, 120),
        email: verifiedEmail,
        phone: sanitizeTextInput(rawForm.phone, 32),
        address: sanitizeTextInput(rawForm.address, 240),
        paymentMethod: rawForm.paymentMethod === 'cash' ? 'cash' : 'mpesa',
        deliveryZoneId,
        deliveryWindowId,
      };

      const validationErrors = validateCheckoutForm(cleanForm);
      if (Object.keys(validationErrors).length > 0) {
        return res.status(400).json({
          error: 'Please check your delivery details.',
          fieldErrors: validationErrors,
        });
      }

      const { lookupToken, lookupTokenHash } = createLookupCredentials();

      const receipt = await updateStore((store) => {
        const liveProducts = getVisibleProducts(store.siteContent);
        const created = createOrderReceipt(cleanCart, cleanForm, {
          persisted: true,
          orderNumber: generateSecureOrderNumber(),
          catalogProducts: liveProducts.length > 0 ? liveProducts : PRODUCTS,
        });
        created.statusUpdatedAt = new Date().toISOString();
        store.orders.unshift({ ...created, lookupTokenHash });
        if (store.orders.length > MAX_STORED_ORDERS) {
          store.orders.length = MAX_STORED_ORDERS;
        }
        return created;
      });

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

      if (
        rawForm.deliveryZoneId !== undefined &&
        !isValidDeliveryZone(rawForm.deliveryZoneId)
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

      const deliveryZoneId: DeliveryZoneId = rawForm.deliveryZoneId ?? 'kiambu-ruaka';
      const deliveryWindowId =
        rawForm.deliveryWindowId === 'afternoon' ||
        rawForm.deliveryWindowId === 'evening'
          ? rawForm.deliveryWindowId
          : 'morning';

      const cleanForm: CheckoutFormData = {
        fullName: sanitizeTextInput(rawForm.fullName, 120),
        email: verifiedEmail,
        phone: sanitizeTextInput(rawForm.phone, 32),
        address: sanitizeTextInput(rawForm.address, 240),
        paymentMethod: 'mpesa',
        deliveryZoneId,
        deliveryWindowId,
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

      const orderNumber = generateSecureOrderNumber();
      const baseReceipt = createOrderReceipt(cleanCart, cleanForm, {
        persisted: true,
        orderNumber,
        catalogProducts: liveMpesaCatalog.length > 0 ? liveMpesaCatalog : PRODUCTS,
      });

      const mpesaConfig = resolveMpesaConfig(await getRuntimeEnv(), getRequestPublicOrigin(req));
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

      const pendingReceipt = await updateStore((store) => {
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
        return toPublicOrderReceipt(record);
      });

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

    const mpesaConfig = resolveMpesaConfig(await getRuntimeEnv(), getRequestPublicOrigin(req));
    if (!verifyMpesaCallbackToken(orderNumber, req.query.sig, mpesaConfig.callbackSecret)) {
      return res.status(403).json({ error: 'Invalid callback signature.' });
    }

    const parsed = parseDarajaStkCallback(req.body);
    if (!parsed) {
      return res.status(400).json({ error: 'Invalid Daraja callback payload.' });
    }

    const paidConfirmed = await updateStore((store) => {
      const target = store.orders.find((o) => o.orderNumber === orderNumber);
      if (!target) return false;
      if (
        target.mpesaCheckoutRequestId &&
        target.mpesaCheckoutRequestId !== parsed.checkoutRequestId
      ) {
        return false;
      }

      if (parsed.isSuccess) {
        if (
          parsed.amountKes !== undefined &&
          Math.round(parsed.amountKes) < target.totalKes
        ) {
          target.paymentStatus = 'failed';
          target.paymentMessage = 'Paid amount did not match order total.';
          return false;
        }
        target.paymentStatus = 'paid';
        target.status = 'confirmed';
        target.statusUpdatedAt = new Date().toISOString();
        if (parsed.mpesaReceiptNumber) {
          target.mpesaReceiptNumber = parsed.mpesaReceiptNumber;
        }
        target.paymentMessage = parsed.resultDesc;
        return true;
      } else if (parsed.isCancelled) {
        if (target.paymentStatus !== 'paid') {
          target.paymentStatus = 'cancelled';
          target.paymentMessage = parsed.resultDesc;
        }
      } else if (target.paymentStatus !== 'paid') {
        target.paymentStatus = 'failed';
        target.paymentMessage = parsed.resultDesc;
      }
      return false;
    });

    if (paidConfirmed) {
      await notifyAndPersistOrderEvent(
        orderNumber,
        'payment_paid',
        getRequestPublicOrigin(req),
        'payment_updated'
      );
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

      const mpesaConfig = resolveMpesaConfig(await getRuntimeEnv(), getRequestPublicOrigin(req));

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
            const updated = await updateStore((latestStore) => {
              const record = latestStore.orders.find(
                (o) => o.orderNumber === orderNumber
              );
              if (!record) return null;
              if (queryResult.isSuccess) {
                record.paymentStatus = 'paid';
                record.status = 'confirmed';
                record.statusUpdatedAt = new Date().toISOString();
                record.paymentMessage = queryResult.resultDesc;
              } else if (queryResult.isCancelled) {
                if (record.paymentStatus !== 'paid') {
                  record.paymentStatus = 'cancelled';
                  record.paymentMessage = queryResult.resultDesc;
                }
              } else if (record.paymentStatus !== 'paid') {
                record.paymentStatus = 'failed';
                record.paymentMessage = queryResult.resultDesc;
              }
              return toPublicOrderReceipt(record);
            });
            if (updated) {
              if (updated.paymentStatus === 'paid') {
                const notified = await notifyAndPersistOrderEvent(
                  orderNumber,
                  'payment_paid',
                  getRequestPublicOrigin(req),
                  'payment_updated'
                );
                return res.json({ order: notified?.order ?? updated, mode: 'daraja' });
              }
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

      const mpesaConfig = resolveMpesaConfig(await getRuntimeEnv(), getRequestPublicOrigin(req));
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
          record.paymentStatus = 'paid';
          record.status = 'confirmed';
          record.statusUpdatedAt = new Date().toISOString();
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
          'payment_paid',
          getRequestPublicOrigin(req),
          'payment_updated'
        );
        return res.json({
          ok: true,
          order: notified?.order ?? result,
          whatsappTrackUrl: notified?.whatsappTrackUrl,
        });
      }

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

      if (
        body.deliveryZoneId !== undefined &&
        !isValidDeliveryZone(body.deliveryZoneId)
      ) {
        return res.status(400).json({ error: 'Please select a valid delivery zone.' });
      }

      const quoteStore = await readStore();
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

      const deliveryZoneId: DeliveryZoneId = body.deliveryZoneId ?? 'limuru-tigoni';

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
        const estimate = calculateWholesaleQuoteEstimate(
          cleanPayload.items,
          cleanPayload.deliveryZoneId,
          currentLivePacks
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

function extractAdminActor(req: Request): { actor: string; method: 'email' | 'passcode' } | null {
  const adminToken = req.get('x-admin-token');
  if (adminToken) {
    const verified = verifySignedAdminSessionToken(adminToken);
    if (verified) {
      return { actor: verified.actor, method: 'passcode' };
    }
  }

  const user = extractAuthenticatedUser(req);
  if (user && user.verified && getConfiguredAdminEmails().has(user.email.toLowerCase())) {
    return { actor: user.email, method: 'email' };
  }

  return null;
}

app.get('/api/admin/status', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (adminActor) {
    return res.json({
      authenticated: true,
      actor: adminActor.actor,
      mode: adminActor.method,
      needsSetup: false,
    });
  }
  const store = await readStore();
  const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const needsSetup = !hasEnvPasscode && !store.adminCredentialHash;
  return res.json({
    authenticated: false,
    needsSetup,
  });
});

// One-time first-run admin passcode setup (active ONLY when ADMIN_PASSCODE env is unset and no hash exists yet)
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
    const rawPasscode = sanitizeTextInput((req.body as { passcode?: unknown })?.passcode, 128);
    if (rawPasscode.length < 8) {
      return res.status(400).json({
        error: 'Choose an admin passcode of at least 8 characters.',
      });
    }

    const claimed = await updateStore((store) => {
      if (store.adminCredentialHash) return false;
      store.adminCredentialHash = hashAdminPasscode(rawPasscode);
      return true;
    });

    if (!claimed) {
      await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
      return res.status(409).json({
        error: 'Admin access has already been claimed. Please sign in with the existing passcode.',
      });
    }

    const token = createSignedAdminSessionToken('dispatch-staff');
    return res.json({ ok: true, adminToken: token, actor: 'dispatch-staff' });
  }
);

// Verify staff admin passcode against ADMIN_PASSCODE env (takes precedence) or claimed scrypt hash
app.post(
  '/api/admin/login',
  enforceRateLimit(adminLoginLimiter),
  requireJsonBody,
  async (req, res) => {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
    const rawPasscode = sanitizeTextInput((req.body as { passcode?: unknown })?.passcode, 128);
    if (!rawPasscode) {
      return res.status(400).json({ error: 'Enter the staff dispatch passcode.' });
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      if (!timingSafeEqualAscii(rawPasscode, envPasscode)) {
        await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
        return res.status(401).json({ error: 'Incorrect staff passcode.' });
      }
      const token = createSignedAdminSessionToken('dispatch-staff');
      return res.json({ ok: true, adminToken: token, actor: 'dispatch-staff' });
    }

    const store = await readStore();
    if (!store.adminCredentialHash) {
      return res.status(409).json({
        error: 'Admin passcode has not been initialized yet. Complete first-run setup first.',
      });
    }
    if (!verifyAdminPasscodeHash(rawPasscode, store.adminCredentialHash)) {
      await sleepMs(ADMIN_LOGIN_FAILURE_DELAY_MS);
      return res.status(401).json({ error: 'Incorrect staff passcode.' });
    }

    const token = createSignedAdminSessionToken('dispatch-staff');
    return res.json({ ok: true, adminToken: token, actor: 'dispatch-staff' });
  }
);

app.get('/api/admin/overview', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (!adminActor) {
    return res.status(403).json({ error: 'Dispatch Admin authentication required.' });
  }
  try {
    const store = await readStore();
    return res.json({
      orders: store.orders.slice(0, 100).map(toPublicOrderReceipt),
      quotes: store.quotes.slice(0, 100).map(toPublicQuoteReceipt),
      farmerRequests: store.farmerRequests.slice(0, 100),
      inquiries: store.inquiries.slice(0, 100),
      newsletterCount: store.newsletter.length,
    });
  } catch {
    return res.status(500).json({ error: 'Unable to load dispatch overview.' });
  }
});

app.patch(
  '/api/admin/orders/:orderNumber/status',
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

    const updated = await updateStore((store) => {
      const target = store.orders.find((o) => o.orderNumber === orderNumber);
      if (!target) return null;
      target.status = rawStatus;
      target.statusUpdatedAt = new Date().toISOString();
      if (est) target.estimatedDelivery = est;
      appendAudit(
        store,
        adminActor.actor,
        'update_order_status',
        orderNumber,
        `Updated order status to "${rawStatus}".`
      );
      return toPublicOrderReceipt(target);
    });

    if (!updated) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const notified = await notifyAndPersistOrderEvent(
      orderNumber,
      rawStatus,
      getRequestPublicOrigin(req),
      'status_updated'
    );

    return res.json({
      order: notified?.order ?? updated,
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
    if (!adminActor) {
      return res.status(403).json({ error: 'Dispatch Admin authentication required.' });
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
    if (!adminActor) {
      return res.status(403).json({ error: 'Dispatch Admin authentication required.' });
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
    if (!adminActor) {
      return res.status(403).json({ error: 'Dispatch Admin authentication required.' });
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
    if (!adminActor) {
      return res.status(403).json({ error: 'Dispatch Admin authentication required.' });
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
    if (!adminActor) {
      return res.status(403).json({ error: 'Dispatch Admin authentication required.' });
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
    if (!adminActor) {
      return res.status(403).json({ error: 'Site cPanel Admin authentication required.' });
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
    if (!adminActor) {
      return res.status(403).json({ error: 'Site cPanel Admin authentication required.' });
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

// Encrypted cPanel Integrations Vault (never leaks plaintext secrets to browser)
app.get('/api/admin/integrations', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (!adminActor) {
    return res.status(403).json({ error: 'Site cPanel Admin authentication required.' });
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
    if (!adminActor) {
      return res.status(403).json({ error: 'Site cPanel Admin authentication required.' });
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
    if (!adminActor) {
      return res.status(403).json({ error: 'Site cPanel Admin authentication required.' });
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

app.get('/api/admin/audit-log', enforceRateLimit(lookupLimiter), async (req, res) => {
  const adminActor = extractAdminActor(req);
  if (!adminActor) {
    return res.status(403).json({ error: 'Site cPanel Admin authentication required.' });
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

    if (isProd) {
      const distDir = path.resolve(PROJECT_ROOT, 'dist');
      const indexHtmlTemplate = await fs.readFile(path.join(distDir, 'index.html'), 'utf8');

      const sendSubdomainAwareIndex = (req: Request, res: Response) => {
        const origin = getRequestPublicOrigin(req);
        const cmdRoute = isCmdRoutePath(req.path, getCmdRoutePath());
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

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Limuru Dairy server listening on http://localhost:${PORT}`);
    });
  })().catch((err) => {
    console.error('Failed to start local server:', err);
    process.exit(1);
  });
}

export default app;
