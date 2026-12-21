import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createFactorySiteContent,
  getResolvedBundles,
  getResolvedProducts,
  getResolvedWholesalePacks,
  getVisibleBundles,
  getVisibleProducts,
  getVisibleShowcaseProducts,
  getVisibleWholesalePacks,
  sanitizeSiteContentInput,
} from './siteContent.ts';
import {
  calculateCartSummary,
  calculateWholesaleQuoteEstimate,
  createOrderReceipt,
} from './catalog.ts';

describe('siteContent full edit/delete/restore behavior', () => {
  it('deletes built-in gallery photos permanently without resurrecting them', () => {
    const base = createFactorySiteContent();
    assert.ok(base.galleryItems.length >= 2);
    const targetId = base.galleryItems[0].id;

    const sanitized = sanitizeSiteContentInput({
      ...base,
      galleryItems: base.galleryItems.filter((g) => g.id !== targetId),
      deletedGalleryIds: [targetId],
    });

    assert.ok(!sanitized.galleryItems.some((g) => g.id === targetId));
    assert.deepEqual(sanitized.deletedGalleryIds, [targetId]);
  });

  it('keeps gallery empty when all gallery photos are removed', () => {
    const base = createFactorySiteContent();
    const allIds = base.galleryItems.map((g) => g.id);

    const sanitized = sanitizeSiteContentInput({
      ...base,
      galleryItems: [],
      deletedGalleryIds: allIds,
    });

    assert.equal(sanitized.galleryItems.length, 0);
    assert.equal(sanitized.deletedGalleryIds?.length, allIds.length);
  });

  it('deletes built-in media articles via deleted flag or deletedMediaIds', () => {
    const base = createFactorySiteContent();
    assert.ok(base.mediaArticles.length >= 1);
    const targetId = base.mediaArticles[0].id;

    const sanitized = sanitizeSiteContentInput({
      ...base,
      mediaArticles: base.mediaArticles.map((m) =>
        m.id === targetId ? { ...m, deleted: true } : m
      ),
    });

    assert.ok(!sanitized.mediaArticles.some((m) => m.id === targetId));
    assert.ok(sanitized.deletedMediaIds?.includes(targetId));
  });

  it('supports adding, editing, hiding, and deleting shop products', () => {
    const base = createFactorySiteContent();
    const builtInId = base.products![0].id;
    const deletedBuiltInId = base.products![1].id;

    const sanitized = sanitizeSiteContentInput({
      ...base,
      products: [
        {
          id: 'mango-500ml',
          name: 'Relish Mango Yoghurt',
          brand: 'Relish',
          flavour: 'passion',
          flavourLabel: 'Mango',
          size: '500ml',
          litres: 0.5,
          priceKes: 120,
          image: '/assets/aistudio/hero_lineup_poster.webp',
          description: 'Limited mango yoghurt.',
          showcaseOrder: 1,
          visible: true,
          isCustom: true,
        },
        ...base.products!
          .filter((p) => p.id !== deletedBuiltInId)
          .map((p) =>
            p.id === builtInId ? { ...p, priceKes: 155, visible: false } : p
          ),
      ],
      deletedProductIds: [deletedBuiltInId],
    });

    const resolved = getResolvedProducts(sanitized);
    const visible = getVisibleProducts(sanitized);
    const showcase = getVisibleShowcaseProducts(sanitized);

    assert.ok(!resolved.some((p) => p.id === deletedBuiltInId));
    assert.equal(resolved.find((p) => p.id === builtInId)?.priceKes, 155);
    assert.ok(!visible.some((p) => p.id === builtInId));
    assert.equal(visible.find((p) => p.id === 'mango-500ml')?.priceKes, 120);
    assert.equal(showcase[0]?.id, 'mango-500ml');

    // Cart & order receipt honor edited/custom product prices
    const summary = calculateCartSummary(
      [{ productId: 'mango-500ml', quantity: 3 }],
      'limuru-tigoni',
      visible
    );
    assert.equal(summary.subtotalKes, 360);

    const receipt = createOrderReceipt(
      [{ productId: 'mango-500ml', quantity: 2 }],
      {
        fullName: 'Test Customer',
        phone: '0713833814',
        address: 'Limuru Town',
        paymentMethod: 'cash',
        deliveryZoneId: 'limuru-tigoni',
      },
      { catalogProducts: visible }
    );
    assert.equal(receipt.subtotalKes, 240);
  });

  it('rejects invalid product images and negative/zero prices during sanitization', () => {
    const base = createFactorySiteContent();
    const sanitized = sanitizeSiteContentInput({
      ...base,
      products: [
        {
          id: 'bad-img',
          name: 'Bad Image Product',
          brand: 'Relish',
          flavour: 'vanilla',
          flavourLabel: 'Vanilla',
          size: '500ml',
          litres: 0.5,
          priceKes: 90,
          image: 'javascript:alert(1)',
          description: 'Should be rejected.',
          isCustom: true,
        },
        {
          id: 'bad-price',
          name: 'Bad Price Product',
          brand: 'Relish',
          flavour: 'vanilla',
          flavourLabel: 'Vanilla',
          size: '500ml',
          litres: 0.5,
          priceKes: -50,
          image: '/assets/aistudio/hero_lineup_poster.webp',
          description: 'Should be rejected.',
          isCustom: true,
        },
        ...base.products!,
      ],
    });

    assert.ok(!sanitized.products!.some((p) => p.id === 'bad-img'));
    assert.ok(!sanitized.products!.some((p) => p.id === 'bad-price'));
  });

  it('preserves hidden and deleted flags on homepage trust promises', () => {
    const base = createFactorySiteContent();
    const sanitized = sanitizeSiteContentInput({
      ...base,
      home: {
        ...base.home,
        trustItems: base.home.trustItems.map((t, idx) =>
          idx === 0
            ? { ...t, visible: false }
            : idx === 2
              ? { ...t, visible: false, deleted: true }
              : t
        ),
      },
    });

    assert.equal(sanitized.home.trustItems[0].visible, false);
    assert.equal(sanitized.home.trustItems[0].deleted, undefined);
    assert.equal(sanitized.home.trustItems[2].deleted, true);
    assert.equal(sanitized.home.trustItems[2].visible, false);
  });

  it('preserves product inStock toggle and defaults to true', () => {
    const base = createFactorySiteContent();
    const targetId = base.products![0].id;
    const sanitized = sanitizeSiteContentInput({
      ...base,
      products: base.products!.map((p) =>
        p.id === targetId ? { ...p, inStock: false } : p
      ),
    });
    const resolved = getResolvedProducts(sanitized);
    assert.equal(resolved.find((p) => p.id === targetId)?.inStock, false);
    assert.equal(resolved.find((p) => p.id !== targetId)?.inStock, true);
  });

  it('supports adding, editing, hiding, deleting, and quote pricing for wholesale packs', () => {
    const base = createFactorySiteContent();
    const builtInId = base.wholesalePacks![0].id;
    const deletedId = base.wholesalePacks![1].id;

    const sanitized = sanitizeSiteContentInput({
      ...base,
      wholesalePacks: [
        {
          id: 'crate-custom-hotel',
          productId: 'vanilla-5l',
          name: 'Hotel Catering Pack',
          packLabel: '6 × 5L Case',
          unitsPerCrate: 6,
          retailTotalKes: 5100,
          wholesalePriceKes: 4300,
          savingsKes: 800,
          savingsPct: 16,
          minCrates: 1,
          image: '/assets/aistudio/hero_lineup_poster.webp',
          brand: 'Relish',
          visible: true,
          isCustom: true,
        },
        ...base.wholesalePacks!
          .filter((p) => p.id !== deletedId)
          .map((p) =>
            p.id === builtInId
              ? { ...p, wholesalePriceKes: 700, retailTotalKes: 840, visible: false }
              : p
          ),
      ],
      deletedWholesalePackIds: [deletedId],
    });

    const resolved = getResolvedWholesalePacks(sanitized);
    const visible = getVisibleWholesalePacks(sanitized);
    assert.ok(!resolved.some((p) => p.id === deletedId));
    assert.equal(resolved.find((p) => p.id === builtInId)?.wholesalePriceKes, 700);
    assert.ok(!visible.some((p) => p.id === builtInId));
    assert.equal(visible.find((p) => p.id === 'crate-custom-hotel')?.savingsKes, 800);

    const est = calculateWholesaleQuoteEstimate(
      [{ packId: 'crate-custom-hotel', crates: 2 }],
      'limuru-tigoni',
      visible
    );
    assert.equal(est.estimatedTotalKes, 8600);
    assert.equal(est.totalSavingsKes, 1600);
  });

  it('supports editing, hiding, and permanently deleting starter bundles', () => {
    const base = createFactorySiteContent();
    const editId = base.bundles![0].id;
    const delId = base.bundles![1].id;

    const sanitized = sanitizeSiteContentInput({
      ...base,
      bundles: base.bundles!
        .filter((b) => b.id !== delId)
        .map((b) =>
          b.id === editId ? { ...b, totalKes: 1450, visible: false } : b
        ),
      deletedBundleIds: [delId],
    });

    const resolved = getResolvedBundles(sanitized);
    const visible = getVisibleBundles(sanitized);
    assert.ok(!resolved.some((b) => b.id === delId));
    assert.equal(resolved.find((b) => b.id === editId)?.totalKes, 1450);
    assert.ok(!visible.some((b) => b.id === editId));
  });
});
