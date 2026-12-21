import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePromoCode,
  getPublicActiveDeals,
  normalizePromoCode,
  sanitizePromoCodeInput,
} from './promos.ts';

describe('promo codes & scheduled deals', () => {
  it('normalizes promo codes safely', () => {
    assert.equal(normalizePromoCode('  fresh-10! '), 'FRESH-10');
    assert.equal(normalizePromoCode('abc def'), 'ABCDEF');
    assert.equal(normalizePromoCode(123), '');
  });

  it('sanitizes valid percent and fixed promo codes and rejects invalid inputs', () => {
    const pct = sanitizePromoCodeInput({
      code: 'weekend15',
      label: 'Weekend Yoghurt Deal',
      type: 'percent',
      value: 15,
      minOrderKes: 1000,
      maxUses: 50,
      showAsBanner: true,
    });
    assert.equal(pct.ok, true);
    if (pct.ok) {
      assert.equal(pct.promo.code, 'WEEKEND15');
      assert.equal(pct.promo.value, 15);
      assert.equal(pct.promo.maxUses, 50);
      assert.equal(pct.promo.showAsBanner, true);
    }

    assert.equal(
      sanitizePromoCodeInput({ code: 'HI', label: 'Too short', type: 'percent', value: 10 }).ok,
      false
    );
    assert.equal(
      sanitizePromoCodeInput({ code: 'BAD99', label: 'Too high', type: 'percent', value: 99 }).ok,
      false
    );
    assert.equal(
      sanitizePromoCodeInput({
        code: 'DATES',
        label: 'Reversed dates',
        type: 'fixed',
        value: 100,
        startsAt: '2026-12-30T00:00:00Z',
        expiresAt: '2026-12-01T00:00:00Z',
      }).ok,
      false
    );
  });

  it('evaluates discount math, min spend, schedule window, usage cap, and paused state', () => {
    const now = Date.parse('2026-12-15T12:00:00Z');
    const promo = {
      id: 'promo-fresh10',
      code: 'FRESH10',
      label: '10% Off',
      type: 'percent' as const,
      value: 10,
      minOrderKes: 500,
      maxUses: 2,
      usedCount: 1,
      startsAt: '2026-12-10T00:00:00Z',
      expiresAt: '2026-12-20T00:00:00Z',
      active: true,
      showAsBanner: true,
    };

    const ok = evaluatePromoCode(promo, 1200, now);
    assert.equal(ok.valid, true);
    assert.equal(ok.discountKes, 120);

    // Below min spend
    assert.equal(evaluatePromoCode(promo, 400, now).valid, false);
    // Before start
    assert.equal(evaluatePromoCode(promo, 1200, Date.parse('2026-12-01T00:00:00Z')).valid, false);
    // Expired
    assert.equal(evaluatePromoCode(promo, 1200, Date.parse('2026-12-25T00:00:00Z')).valid, false);
    // Exhausted usage cap
    assert.equal(evaluatePromoCode({ ...promo, usedCount: 2 }, 1200, now).valid, false);
    // Paused
    assert.equal(evaluatePromoCode({ ...promo, active: false }, 1200, now).valid, false);

    // Fixed promo cannot exceed subtotal
    const fixed = {
      ...promo,
      type: 'fixed' as const,
      value: 500,
      minOrderKes: 0,
    };
    assert.equal(evaluatePromoCode(fixed, 320, now).discountKes, 320);
  });

  it('filters public active deals to banner-enabled, active, in-window, under-cap codes only', () => {
    const now = Date.parse('2026-12-15T12:00:00Z');
    const deals = getPublicActiveDeals(
      [
        {
          id: 'p1',
          code: 'SHOWME',
          label: 'Public Deal',
          type: 'percent',
          value: 10,
          minOrderKes: 500,
          usedCount: 0,
          active: true,
          showAsBanner: true,
        },
        {
          id: 'p2',
          code: 'SECRET',
          label: 'Private VIP Code',
          type: 'fixed',
          value: 200,
          minOrderKes: 0,
          usedCount: 0,
          active: true,
          showAsBanner: false,
        },
        {
          id: 'p3',
          code: 'EXPIRED',
          label: 'Old Deal',
          type: 'percent',
          value: 20,
          minOrderKes: 0,
          usedCount: 0,
          expiresAt: '2026-12-01T00:00:00Z',
          active: true,
          showAsBanner: true,
        },
        {
          id: 'p4',
          code: 'CAPPED',
          label: 'Used Up',
          type: 'fixed',
          value: 100,
          minOrderKes: 0,
          maxUses: 5,
          usedCount: 5,
          active: true,
          showAsBanner: true,
        },
      ],
      now
    );

    assert.deepEqual(
      deals.map((d) => d.code),
      ['SHOWME']
    );
  });
});
