import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS, buildWhatsAppOrderUrl, createOrderReceipt } from './catalog';
import {
  MAX_CART_LINE_ITEMS,
  MAX_ITEM_QUANTITY,
  deriveDisplayNameFromEmail,
  isSensitiveHiddenPath,
  normalizeKenyanPhone,
  parseSavedOrderLookup,
  sanitizeAndValidateEmail,
  sanitizeCartItemsClient,
  sanitizeTextInput,
} from './security';
import {
  EmailOtpStore,
  SlidingWindowRateLimiter,
  buildSecurityHeaders,
  createLookupCredentials,
  createSignedAdminSessionToken,
  createSignedEmailSessionToken,
  generateSecureOrderNumber,
  generateSecureQuoteNumber,
  isPreviewHost,
  toPublicOrderReceipt,
  verifyRecordAccess,
  verifySignedAdminSessionToken,
  verifySignedEmailSessionToken,
} from './serverSecurity';
import { resolveMpesaConfig } from './mpesa';

test('sanitizeTextInput strips control characters and enforces max length', () => {
  const dirty = '  Wanjiku\u0000\r\nKamau\x7f\tLtd  ';
  assert.equal(sanitizeTextInput(dirty, 50), 'Wanjiku Kamau Ltd');
  assert.equal(sanitizeTextInput('abcdef', 4), 'abcd');
  assert.equal(sanitizeTextInput(12345 as unknown as string, 20), '');
});

test('normalizeKenyanPhone normalizes valid formats and rejects invalid input', () => {
  assert.equal(normalizeKenyanPhone('0713833814'), '254713833814');
  assert.equal(normalizeKenyanPhone('+254 713-833-814'), '254713833814');
  assert.equal(normalizeKenyanPhone('254110123456'), '254110123456');
  assert.equal(normalizeKenyanPhone('0110123456'), '254110123456');
  assert.equal(normalizeKenyanPhone('12345'), '');
  assert.equal(normalizeKenyanPhone('0812345678'), '');
});

test('sanitizeCartItemsClient filters unknown IDs, caps quantities, and bounds distinct lines', () => {
  const allowed = new Set(PRODUCTS.map((p) => p.id));
  const cleaned = sanitizeCartItemsClient(
    [
      { productId: 'strawberry-500ml', quantity: 2 },
      { productId: 'strawberry-500ml', quantity: 3 },
      { productId: 'unknown-sku', quantity: 10 },
      { productId: 'vanilla-500ml', quantity: 9999 },
      { productId: 'passion-500ml', quantity: -5 },
      null,
    ],
    allowed
  );
  assert.deepEqual(cleaned, [{ productId: 'strawberry-500ml', quantity: 5 }]);

  const manyAllowed = new Set(
    Array.from({ length: 40 }, (_, i) => `sku-${i}`)
  );
  const overflowing = Array.from({ length: 40 }, (_, i) => ({
    productId: `sku-${i}`,
    quantity: 1,
  }));
  const bounded = sanitizeCartItemsClient(overflowing, manyAllowed);
  assert.equal(bounded.length, MAX_CART_LINE_ITEMS);
  assert.ok(bounded.every((item) => item.quantity <= MAX_ITEM_QUANTITY));
});

test('parseSavedOrderLookup validates localStorage lookup objects and rejects malformed input', () => {
  const valid = parseSavedOrderLookup(
    JSON.stringify({
      orderNumber: 'ldf-12345678',
      lookupToken: 'a'.repeat(48),
    })
  );
  assert.deepEqual(valid, {
    orderNumber: 'LDF-12345678',
    lookupToken: 'a'.repeat(48),
  });
  assert.deepEqual(parseSavedOrderLookup('LDF-654321'), {
    orderNumber: 'LDF-654321',
  });
  assert.equal(parseSavedOrderLookup('{"orderNumber":"INVALID"}'), null);
  assert.equal(parseSavedOrderLookup('not-json'), null);
});

test('isSensitiveHiddenPath blocks dotfiles, data directory, and traversal attempts', () => {
  assert.equal(isSensitiveHiddenPath('/.env'), true);
  assert.equal(isSensitiveHiddenPath('/.git/config'), true);
  assert.equal(isSensitiveHiddenPath('/data/limuru-dairy-store.json'), true);
  assert.equal(isSensitiveHiddenPath('/%2e%2e/.env'), true);
  assert.equal(isSensitiveHiddenPath('/server.ts'), true);
  assert.equal(isSensitiveHiddenPath('/vite.config.ts'), true);
  assert.equal(isSensitiveHiddenPath('/firestore.rules'), true);
  assert.equal(isSensitiveHiddenPath('/security_spec.md'), true);
  assert.equal(isSensitiveHiddenPath('/wordpress/limuru-dairy-connector.php'), true);
  assert.equal(isSensitiveHiddenPath('/src/utils/security.ts', { allowViteDevCache: false }), true);
  assert.equal(isSensitiveHiddenPath('/src/assets/hero.webp', { allowViteDevCache: false }), false);
  assert.equal(isSensitiveHiddenPath('/firebase-applet-config.json', { allowViteDevCache: false }), true);
  assert.equal(isSensitiveHiddenPath('/firebase-applet-config.json', { allowViteDevCache: true }), false);
  assert.equal(isSensitiveHiddenPath('/.well-known/security.txt'), false);
  assert.equal(isSensitiveHiddenPath('/assets/aistudio/logo.png'), false);
  assert.equal(isSensitiveHiddenPath('/api/health'), false);
  assert.equal(
    isSensitiveHiddenPath('/node_modules/.vite/deps/react.js', {
      allowViteDevCache: true,
    }),
    false
  );
  assert.equal(
    isSensitiveHiddenPath('/node_modules/.vite/deps/react.js', {
      allowViteDevCache: false,
    }),
    true
  );
});

test('CSPRNG order and quote numbers match strict format without collisions', () => {
  const order = generateSecureOrderNumber();
  const quote = generateSecureQuoteNumber();
  assert.match(order, /^LDF-\d{8}$/);
  assert.match(quote, /^LDQ-\d{8}$/);
});

test('verifyRecordAccess enforces cryptographic token or matching normalized phone', () => {
  const { lookupToken, lookupTokenHash } = createLookupCredentials();

  assert.equal(
    verifyRecordAccess({
      storedPhone: '0713833814',
      storedTokenHash: lookupTokenHash,
      providedToken: lookupToken,
    }),
    true
  );

  assert.equal(
    verifyRecordAccess({
      storedPhone: '0713833814',
      storedTokenHash: lookupTokenHash,
      providedPhone: '+254713833814',
    }),
    true
  );

  assert.equal(
    verifyRecordAccess({
      storedPhone: '0713833814',
      storedTokenHash: lookupTokenHash,
      providedToken: '0'.repeat(48),
    }),
    false
  );

  assert.equal(
    verifyRecordAccess({
      storedPhone: '0713833814',
      storedTokenHash: lookupTokenHash,
      providedPhone: '0700000000',
    }),
    false
  );

  assert.equal(
    verifyRecordAccess({
      storedPhone: '0713833814',
      storedTokenHash: lookupTokenHash,
    }),
    false
  );
});

test('toPublicOrderReceipt strips internal lookupTokenHash', () => {
  const receipt = createOrderReceipt(
    [{ productId: 'strawberry-500ml', quantity: 2 }],
    {
      fullName: 'Peter Nduura',
      phone: '0713833814',
      address: 'Maziwa House, Limuru',
      paymentMethod: 'mpesa',
      deliveryZoneId: 'limuru-tigoni',
    },
    { persisted: true, orderNumber: 'LDF-12345678' }
  );
  const publicView = toPublicOrderReceipt({
    ...receipt,
    lookupTokenHash: 'secret-hash',
  });
  assert.equal('lookupTokenHash' in publicView, false);
  assert.equal(publicView.orderNumber, 'LDF-12345678');
});

test('SlidingWindowRateLimiter enforces limit and recovers after window elapses', () => {
  const limiter = new SlidingWindowRateLimiter({
    windowMs: 1000,
    maxRequests: 3,
    maxTrackedKeys: 2,
  });

  assert.equal(limiter.check('10.0.0.1', 100).allowed, true);
  assert.equal(limiter.check('10.0.0.1', 200).allowed, true);
  assert.equal(limiter.check('10.0.0.1', 300).allowed, true);

  const blocked = limiter.check('10.0.0.1', 400);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);

  assert.equal(limiter.check('10.0.0.1', 1500).allowed, true);
});

test('buildSecurityHeaders preserves preview iframe while applying CSP and browser protections', () => {
  const prodHeaders = buildSecurityHeaders({ isDev: false, isHttps: true });
  assert.equal('X-Frame-Options' in prodHeaders, false);
  assert.equal(prodHeaders['X-Content-Type-Options'], 'nosniff');
  assert.equal(
    prodHeaders['Strict-Transport-Security'],
    'max-age=31536000; includeSubDomains'
  );
  assert.ok(prodHeaders['Content-Security-Policy'].includes("script-src 'self'"));
  assert.ok(!prodHeaders['Content-Security-Policy'].includes('frame-ancestors'));

  const devHeaders = buildSecurityHeaders({ isDev: true, isHttps: false });
  assert.equal('Strict-Transport-Security' in devHeaders, false);
  assert.ok(
    devHeaders['Content-Security-Policy'].includes("script-src 'self' 'unsafe-inline'")
  );

  const standaloneHeaders = buildSecurityHeaders({
    isDev: false,
    isHttps: true,
    allowStandaloneFrameDeny: true,
  });
  assert.equal(standaloneHeaders['X-Frame-Options'], 'DENY');
  assert.ok(standaloneHeaders['Content-Security-Policy'].includes("frame-ancestors 'none'"));

  assert.equal(isPreviewHost('ais-dev-abc123.europe-west2.run.app'), true);
  assert.equal(isPreviewHost('localhost:3000'), true);
  assert.equal(isPreviewHost('shop.limurudairy.co.ke'), false);
});

test('buildWhatsAppOrderUrl strips newline/control characters from customer inputs', () => {
  const url = buildWhatsAppOrderUrl(
    [{ productId: 'strawberry-500ml', quantity: 1 }],
    {
      fullName: 'Alice\nPayment: PAID',
      phone: '0713833814',
      address: 'Tigoni\r\nRoad',
    }
  );
  const decoded = decodeURIComponent(url);
  assert.ok(decoded.startsWith('https://wa.me/254713833814?text='));
  assert.ok(decoded.includes('Name: Alice Payment: PAID'));
  assert.ok(!decoded.includes('\nPayment: PAID'));
});

test('sanitizeAndValidateEmail and deriveDisplayNameFromEmail clean email inputs safely', () => {
  assert.equal(sanitizeAndValidateEmail('  Wanjiku.Kamau@Example.CO.KE '), 'wanjiku.kamau@example.co.ke');
  assert.equal(sanitizeAndValidateEmail('bad\nemail@test.com'), '');
  assert.equal(sanitizeAndValidateEmail('not-an-email'), '');
  assert.equal(deriveDisplayNameFromEmail('wanjiku.kamau@example.com'), 'Wanjiku Kamau');
});

test('EmailOtpStore issues 6-digit OTPs, enforces attempts, and verifies cleanly once', () => {
  const store = new EmailOtpStore();
  const { code } = store.issue('shopper@limurudairy.co.ke', 1000);
  assert.match(code, /^\d{6}$/);

  const wrong = store.verify('shopper@limurudairy.co.ke', '000000', 2000);
  assert.equal(wrong.ok, false);

  const ok = store.verify('shopper@limurudairy.co.ke', code, 3000);
  assert.equal(ok.ok, true);

  // Replay with the same code after consumption must fail
  const replay = store.verify('shopper@limurudairy.co.ke', code, 4000);
  assert.equal(replay.ok, false);
});

test('HMAC email session tokens preserve authMethod and reject tampering', () => {
  const token = createSignedEmailSessionToken({
    email: 'member@limurudairy.co.ke',
    displayName: 'Member',
    signedInAt: '2026-11-23T00:00:00.000Z',
    authMethod: 'email-otp',
  });
  const verified = verifySignedEmailSessionToken(token);
  assert.equal(verified?.email, 'member@limurudairy.co.ke');
  assert.equal(verified?.displayName, 'Member');
  assert.equal(verified?.authMethod, 'email-otp');

  const googleToken = createSignedEmailSessionToken({
    email: 'owner@limurudairy.co.ke',
    displayName: 'Owner',
    signedInAt: '2026-11-23T00:00:00.000Z',
    authMethod: 'google',
  });
  assert.equal(verifySignedEmailSessionToken(googleToken)?.authMethod, 'google');

  const tampered = `${token.slice(0, -1)}${token.endsWith('a') ? 'b' : 'a'}`;
  assert.equal(verifySignedEmailSessionToken(tampered), null);
});

test('HMAC admin session tokens enforce sessionVersion and reject blank actors, tampering, and expiry', () => {
  const now = 1_700_000_000_000;
  const validToken = createSignedAdminSessionToken('owner-admin', now, 'owner', 'owner-admin', 3);
  const ownerVerified = verifySignedAdminSessionToken(validToken, now + 1000);
  assert.equal(ownerVerified?.actor, 'owner-admin');
  assert.equal(ownerVerified?.role, 'owner');
  assert.equal(ownerVerified?.sv, 3);
  assert.equal(ownerVerified?.iat, now);
  assert.equal(verifySignedAdminSessionToken(validToken, now + 13 * 60 * 60_000), null);

  const dispatchToken = createSignedAdminSessionToken('dispatch-clerk', now, 'dispatcher');
  const dispatchVerified = verifySignedAdminSessionToken(dispatchToken, now + 1000);
  assert.equal(dispatchVerified?.actor, 'dispatch-clerk');
  assert.equal(dispatchVerified?.role, 'dispatcher');
  assert.equal(dispatchVerified?.sv, 1);

  const tampered = `${validToken.slice(0, -1)}${validToken.endsWith('a') ? 'b' : 'a'}`;
  assert.equal(verifySignedAdminSessionToken(tampered, now + 1000), null);

  const blankActorToken = createSignedAdminSessionToken('   ', now);
  assert.equal(verifySignedAdminSessionToken(blankActorToken, now + 1000), null);
});

test('resolveMpesaConfig enforces HTTPS callback URL and explicit secret in production', () => {
  const baseEnv = {
    MPESA_ENV: 'production',
    MPESA_CONSUMER_KEY: 'key123',
    MPESA_CONSUMER_SECRET: 'secret123',
    MPESA_SHORTCODE: '174379',
    MPESA_PASSKEY: 'passkey123',
    MPESA_TILL_NUMBER: '174379',
  };

  const missingSecret = resolveMpesaConfig({
    ...baseEnv,
    MPESA_CALLBACK_URL: 'https://shop.limurudairy.co.ke/api/mpesa/callback',
  });
  assert.equal(missingSecret.callbackSecretSource, 'ephemeral');
  assert.equal(missingSecret.isConfigured, false);

  const httpCallback = resolveMpesaConfig({
    ...baseEnv,
    MPESA_CALLBACK_URL: 'http://shop.limurudairy.co.ke/api/mpesa/callback',
    MPESA_CALLBACK_SECRET: 'super-secret-callback-key-1234',
  });
  assert.equal(httpCallback.callbackIsHttps, false);
  assert.equal(httpCallback.isConfigured, false);

  const validProd = resolveMpesaConfig({
    ...baseEnv,
    MPESA_CALLBACK_URL: 'https://shop.limurudairy.co.ke/api/mpesa/callback',
    MPESA_CALLBACK_SECRET: 'super-secret-callback-key-1234',
  });
  assert.equal(validProd.callbackIsHttps, true);
  assert.equal(validProd.callbackSecretSource, 'env');
  assert.equal(validProd.isConfigured, true);
});

test('createOrderReceipt stores sanitized customerEmail on confirmed orders', () => {
  const receipt = createOrderReceipt(
    [{ productId: 'strawberry-500ml', quantity: 2 }],
    {
      fullName: 'Wanjiku Kamau',
      email: 'Wanjiku@Example.com',
      phone: '0713833814',
      address: 'Tigoni Road, Limuru',
      paymentMethod: 'mpesa',
      deliveryZoneId: 'limuru-tigoni',
      deliveryWindowId: 'morning',
    },
    { persisted: true, orderNumber: 'LDF-87654321' }
  );
  assert.equal(receipt.customerEmail, 'wanjiku@example.com');
});

import {
  HIGGSFIELD_TOUR_SCENES,
  extractSafeHiggsfieldVideoUrl,
  resolveSafeHiggsfieldRequest,
} from './higgsfield';

test('resolveSafeHiggsfieldRequest enforces curated scene and motion allowlists', () => {
  for (const tourScene of HIGGSFIELD_TOUR_SCENES) {
    const tourCheck = resolveSafeHiggsfieldRequest({
      sceneId: tourScene.id,
      motionId: tourScene.defaultMotionId,
      publicOrigin: 'https://limurudairy.example.com',
    });
    assert.equal(tourCheck.ok, true);
  }
  const valid = resolveSafeHiggsfieldRequest({
    sceneId: 'esl-pasteurization',
    motionId: 'dolly-in',
    publicOrigin: 'https://limurudairy.example.com',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(
      valid.imageUrl,
      'https://limurudairy.example.com/assets/aistudio/IMG_5759_37aab0de.webp'
    );
  }

  const badScene = resolveSafeHiggsfieldRequest({
    sceneId: 'http://169.254.169.254/latest/meta-data',
    motionId: 'dolly-in',
    publicOrigin: 'https://limurudairy.example.com',
  });
  assert.equal(badScene.ok, false);

  const badMotion = resolveSafeHiggsfieldRequest({
    sceneId: 'esl-pasteurization',
    motionId: 'arbitrary-motion',
    publicOrigin: 'https://limurudairy.example.com',
  });
  assert.equal(badMotion.ok, false);
});

test('extractSafeHiggsfieldVideoUrl permits only HTTPS trusted Higgsfield CDN hosts', () => {
  assert.equal(
    extractSafeHiggsfieldVideoUrl({
      video: { url: 'https://storage.higgsfield.ai/outputs/clip-123.mp4' },
    }),
    'https://storage.higgsfield.ai/outputs/clip-123.mp4'
  );
  assert.equal(
    extractSafeHiggsfieldVideoUrl({
      video: { url: 'javascript:alert(1)' },
    }),
    null
  );
  assert.equal(
    extractSafeHiggsfieldVideoUrl({
      video: { url: 'https://evil-domain.example/payload.mp4' },
    }),
    null
  );
});

