import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultSiteContent,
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
