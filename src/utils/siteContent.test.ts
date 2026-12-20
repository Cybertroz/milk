import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILT_IN_MODULE_LABELS,
  createDefaultSiteContent,
  createFactorySiteContent,
  getBuiltInModuleState,
  getResolvedPageSections,
  isBuiltInModuleVisible,
  mergeSiteContentWithOverrides,
  sanitizeCmsImageUrl,
  sanitizeSiteContentInput,
  validateUploadedImageDataUrl,
} from './siteContent';

test('default site content names Veronica Gichane as General Manager', () => {
  const content = createDefaultSiteContent();
  assert.equal(content.about.managerName, 'Veronica Gichane');
  assert.match(content.about.managerRole, /Veronica Gichane/);
  assert.equal(content.home.farmersTarget, 11850);
  assert.equal(content.home.trustItems.length, 4);
  assert.equal(content.galleryItems.length, 44);
  assert.equal(content.mediaArticles.length, 2);
  assert.equal(content.sections?.farmerServices.pillars.length, 4);
});

test('mergeSiteContentWithOverrides applies saved overrides without mutating createFactorySiteContent baseline', () => {
  const factory = createFactorySiteContent();
  const merged = mergeSiteContentWithOverrides(
    factory,
    {
      sections: {
        media: {
          enquiriesDescription: 'Reach Maziwa House communications desk directly.',
        },
        shop: {
          heading: 'Fresh Dairy Direct',
        },
      },
      customModules: [
        {
          id: 'mod-code-1',
          page: 'gallery',
          placement: 'top',
          layout: 'banner-callout',
          eyebrow: 'Highlight',
          title: 'Collection Photo Archive',
          body: 'Updated from cPanel and written into code.',
          ctaLabel: 'Open Shop',
          ctaRoute: 'shop',
          visible: true,
          order: 0,
        },
      ],
    },
    'nduurapeter@gmail.com'
  );

  assert.equal(
    merged.sections?.media.enquiriesDescription,
    'Reach Maziwa House communications desk directly.'
  );
  assert.equal(merged.sections?.shop.heading, 'Fresh Dairy Direct');
  assert.equal(merged.customModules.length, 1);
  assert.equal(merged.customModules[0].ctaRoute, 'shop');
  assert.equal(
    createFactorySiteContent().sections?.shop.heading,
    'Shop Dairy Products'
  );
  assert.equal(createFactorySiteContent().customModules.length, 0);
});

test('sanitizeSiteContentInput cleanly saves edits, custom gallery photos, and custom page modules', () => {
  const cleaned = sanitizeSiteContentInput(
    {
      version: 2,
      home: {
        farmersTarget: 12100,
        shopHeading: 'Updated Dairy Range & Yoghurt Packs',
      },
      about: {
        managerName: 'Veronica Gichane',
        managerQuote: '“Empowering 12,000 Limuru dairy families every morning.”',
      },
      sections: {
        farmerServices: {
          heading: 'Updated Farmer Desk',
          pillars: [
            {
              eyebrow: '38 Highland Routes',
              title: 'Village Cooling Centres',
              description: 'Clean morning reception across Kiambu.\n\u0000',
            },
          ],
        },
        shop: {
          heading: 'Order Limuru Fresh Direct',
        },
      },
      galleryItems: [
        {
          id: 'custom-gal-1',
          title: '2026 Cold-Chain Fleet Expansion',
          category: 'Processing Plant',
          image: '/api/uploads/img_sample123.webp',
          caption: 'New refrigerated delivery vans at Maziwa House.',
          visible: true,
          isCustom: true,
        },
      ],
      customModules: [
        {
          id: 'mod-2',
          page: 'about',
          placement: 'bottom',
          layout: 'banner-callout',
          eyebrow: 'Notice',
          title: 'AGM Schedule',
          body: 'Annual General Meeting registration is open for Limuru members.',
          ctaLabel: 'Farmer Services',
          ctaRoute: 'farmer-services',
          visible: true,
          order: 2,
        },
        {
          id: 'mod-1',
          page: 'home',
          placement: 'top',
          layout: 'feature-split',
          eyebrow: 'New Launch',
          title: 'Breakfast Combo Crate',
          body: 'Save KES 180 on our weekly Limuru Fresh & Relish family crate.',
          image: '/assets/aistudio/hero_lineup_poster.webp',
          ctaLabel: 'Shop Now',
          ctaRoute: 'shop',
          visible: true,
          order: 1,
        },
      ],
    },
    'nduurapeter@gmail.com'
  );

  assert.equal(cleaned.home.farmersTarget, 12100);
  assert.equal(cleaned.home.shopHeading, 'Updated Dairy Range & Yoghurt Packs');
  assert.equal(cleaned.about.managerName, 'Veronica Gichane');
  assert.equal(cleaned.galleryItems.length, 45);
  assert.equal(cleaned.galleryItems[0].id, 'custom-gal-1');
  assert.equal(cleaned.customModules.length, 2);
  assert.equal(cleaned.customModules[0].id, 'mod-1');
  assert.equal(cleaned.updatedBy, 'nduurapeter@gmail.com');
  assert.equal(cleaned.sections?.farmerServices.heading, 'Updated Farmer Desk');
  assert.equal(cleaned.sections?.farmerServices.pillars[0].title, 'Village Cooling Centres');
  assert.equal(cleaned.sections?.farmerServices.pillars[0].description, 'Clean morning reception across Kiambu.');
  assert.equal(cleaned.sections?.farmerServices.pillars[1].title, 'LIMDA Feeds');
  assert.equal(cleaned.sections?.shop.heading, 'Order Limuru Fresh Direct');
  assert.equal(getResolvedPageSections({ sections: undefined }).shop.heading, 'Shop Dairy Products');
});

test('sanitizeCmsImageUrl blocks javascript/unsafe schemes and permits local or HTTPS assets', () => {
  assert.equal(sanitizeCmsImageUrl('/api/uploads/photo_1.png'), '/api/uploads/photo_1.png');
  assert.equal(sanitizeCmsImageUrl('/assets/aistudio/foo.webp'), '/assets/aistudio/foo.webp');
  assert.equal(
    sanitizeCmsImageUrl('https://cdn.example.com/dairy.jpg'),
    'https://cdn.example.com/dairy.jpg'
  );
  assert.equal(sanitizeCmsImageUrl('javascript:alert(1)', '/assets/fallback.webp'), '/assets/fallback.webp');
  assert.equal(sanitizeCmsImageUrl('/assets/../.env', '/assets/fallback.webp'), '/assets/fallback.webp');
  assert.equal(sanitizeCmsImageUrl('/api/uploads/foo\\bar.png', '/assets/fallback.webp'), '/assets/fallback.webp');
});

test('validateUploadedImageDataUrl accepts valid PNG/WebP data URLs and rejects invalid types or spoofed bytes', () => {
  const validPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const okRes = validateUploadedImageDataUrl(validPng);
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.ext, 'png');
    assert.equal(okRes.mime, 'image/png');
    assert.ok(okRes.buffer.length > 10);
  }

  const badSvg = 'data:image/svg+xml;base64,PHN2Zy8+';
  const badRes = validateUploadedImageDataUrl(badSvg);
  assert.equal(badRes.ok, false);

  const spoofedPng = `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`;
  const spoofRes = validateUploadedImageDataUrl(spoofedPng);
  assert.equal(spoofRes.ok, false);
});

test('getBuiltInModuleState, isBuiltInModuleVisible, and sanitizeSiteContentInput enforce built-in module visibility & deletion rules', () => {
  const defaultContent = createFactorySiteContent();
  assert.deepEqual(getBuiltInModuleState(defaultContent, 'home-newsletter'), {
    visible: true,
    deleted: false,
  });
  assert.equal(isBuiltInModuleVisible(defaultContent, 'home-newsletter'), true);

  const sanitized = sanitizeSiteContentInput({
    builtInModules: {
      'home-newsletter': { visible: false, deleted: false },
      'fs-pillar-3': { visible: true, deleted: true },
      'shop-intro': { visible: true, deleted: false },
      '__proto__': { visible: false, deleted: true },
      'not-a-real-module': { visible: false, deleted: true },
    } as Record<string, unknown>,
  });

  assert.deepEqual(getBuiltInModuleState(sanitized, 'home-newsletter'), {
    visible: false,
    deleted: false,
  });
  assert.equal(isBuiltInModuleVisible(sanitized, 'home-newsletter'), false);

  // Deleted modules are always forced non-visible even if visible:true was passed in raw input
  assert.deepEqual(getBuiltInModuleState(sanitized, 'fs-pillar-3'), {
    visible: false,
    deleted: true,
  });
  assert.equal(isBuiltInModuleVisible(sanitized, 'fs-pillar-3'), false);

  // Modules left visible/undeleted and unknown keys are stripped from saved overrides
  assert.equal(sanitized.builtInModules?.['shop-intro'], undefined);
  assert.equal(
    Object.prototype.hasOwnProperty.call(sanitized.builtInModules || {}, 'not-a-real-module'),
    false
  );
  assert.equal(isBuiltInModuleVisible(sanitized, 'shop-intro'), true);

  // Partial override merge preserves existing hidden/deleted built-in modules unless overwritten
  const merged = mergeSiteContentWithOverrides(sanitized, {
    sections: { shop: { heading: 'Shop Direct' } },
  });
  assert.equal(isBuiltInModuleVisible(merged, 'home-newsletter'), false);
  assert.equal(isBuiltInModuleVisible(merged, 'fs-pillar-3'), false);

  // Clearing builtInModules restores visibility to all built-in modules
  const cleared = sanitizeSiteContentInput({ builtInModules: {} });
  assert.equal(cleared.builtInModules, undefined);
  assert.equal(isBuiltInModuleVisible(cleared, 'home-newsletter'), true);

  // Non-mutating reads (without actor) preserve saved updatedAt instead of overwriting on read
  const readPreserved = sanitizeSiteContentInput({
    version: 10,
    updatedAt: '2026-12-17T15:11:43.835Z',
    builtInModules: { 'media-enquiries': { visible: false, deleted: true } },
  });
  assert.equal(readPreserved.updatedAt, '2026-12-17T15:11:43.835Z');
  assert.equal(isBuiltInModuleVisible(readPreserved, 'media-enquiries'), false);

  // Authenticated writes (with actor) stamp a new updatedAt timestamp
  const written = sanitizeSiteContentInput(
    { updatedAt: '2020-01-01T00:00:00.000Z' },
    'nduurapeter@gmail.com'
  );
  assert.notEqual(written.updatedAt, '2020-01-01T00:00:00.000Z');

  // Persisted code overrides keep Extension Services rename and contain no Certifications module
  const liveDefaults = createDefaultSiteContent();
  assert.equal(liveDefaults.sections?.farmerServices?.heading, 'Extension Services');
  assert.equal(
    Object.keys(BUILT_IN_MODULE_LABELS).some((k) => k.startsWith('cert-')),
    false
  );
});


