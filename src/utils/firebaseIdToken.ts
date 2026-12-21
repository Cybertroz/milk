import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const FIREBASE_CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache | null = null;
let cachedFirebaseProjectId: string | null = null;

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

export async function getConfiguredFirebaseProjectId(projectRoot: string): Promise<string> {
  const envId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  if (envId) return envId;

  if (cachedFirebaseProjectId) return cachedFirebaseProjectId;
  try {
    const raw = await fs.readFile(path.join(projectRoot, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
      cachedFirebaseProjectId = parsed.projectId.trim();
      return cachedFirebaseProjectId;
    }
  } catch {
    // ignore missing config
  }
  return '';
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 300;
  const match = cacheControl.match(/max-age=(\d+)/i);
  const secs = match ? Number(match[1]) : 300;
  return Number.isFinite(secs) && secs > 30 ? Math.min(secs, 3600) : 300;
}

export async function fetchGoogleFirebaseCerts(
  forceRefresh = false
): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && now < certCache.expiresAt) {
    return certCache.certs;
  }
  const res = await fetch(FIREBASE_CERT_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    if (certCache) return certCache.certs;
    throw new Error(`Unable to fetch Google public certificates (${res.status}).`);
  }
  const certs = (await res.json()) as Record<string, string>;
  const maxAgeSecs = parseMaxAgeSeconds(res.headers.get('cache-control'));
  certCache = {
    certs,
    expiresAt: now + maxAgeSecs * 1000,
  };
  return certs;
}

export function verifyFirebaseIdTokenWithCerts(
  idToken: unknown,
  projectId: string,
  certs: Record<string, string>,
  nowSec = Math.floor(Date.now() / 1000)
): VerifiedFirebaseToken | null {
  if (typeof idToken !== 'string' || !projectId.trim()) return null;
  const cleanToken = idToken.trim();
  const parts = cleanToken.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64 || !signatureB64) return null;

  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const certPem = certs[header.kid];
  if (typeof certPem !== 'string' || !certPem.includes('BEGIN')) {
    return null;
  }

  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signature = Buffer.from(signatureB64, 'base64url');
    const validSig = verifier.verify(certPem, signature);
    if (!validSig) return null;
  } catch {
    return null;
  }

  const expectedIssuer = `https://securetoken.google.com/${projectId.trim()}`;
  const aud = typeof payload.aud === 'string' ? payload.aud : '';
  const iss = typeof payload.iss === 'string' ? payload.iss : '';
  const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const emailVerified = payload.email_verified === true;
  const exp = typeof payload.exp === 'number' ? payload.exp : 0;
  const iat = typeof payload.iat === 'number' ? payload.iat : 0;
  const authTime = typeof payload.auth_time === 'number' ? payload.auth_time : iat;

  if (aud !== projectId.trim() || iss !== expectedIssuer || !sub || !email || !emailVerified) {
    return null;
  }
  if (exp <= nowSec || iat > nowSec + 300 || authTime > nowSec + 300) {
    return null;
  }

  return {
    uid: sub,
    email,
    emailVerified: true,
    name: typeof payload.name === 'string' ? payload.name.trim() : undefined,
  };
}

export async function verifyFirebaseGoogleIdToken(
  idToken: unknown,
  projectRoot: string
): Promise<VerifiedFirebaseToken | null> {
  const projectId = await getConfiguredFirebaseProjectId(projectRoot);
  if (!projectId) return null;
  let certs = await fetchGoogleFirebaseCerts(false);
  let verified = verifyFirebaseIdTokenWithCerts(idToken, projectId, certs);
  if (!verified) {
    certs = await fetchGoogleFirebaseCerts(true);
    verified = verifyFirebaseIdTokenWithCerts(idToken, projectId, certs);
  }
  return verified;
}
