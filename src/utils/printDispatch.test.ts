import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { OrderReceipt } from '../types/dairy.ts';
import {
  aggregateOrdersForPickList,
  buildPrintableDeliveryNoteHtml,
  buildPrintableOrderInvoiceHtml,
  buildPrintablePickListHtml,
  escapeHtml,
} from './printDispatch.ts';

const sampleOrder: OrderReceipt = {
  orderNumber: 'LDF-90011223',
  placedAt: '2026-12-15T08:00:00.000Z',
  customerName: '<script>alert("xss")</script> Wanjiku',
  phone: '0713833814',
  address: 'Tigoni Road <b>Gate 4</b>',
  deliveryZoneLabel: 'Limuru & Tigoni',
  deliveryWindowLabel: 'Morning Route',
  paymentMethod: 'mpesa',
  paymentStatus: 'paid',
  mpesaReceiptNumber: 'SJK123456',
  items: [
    {
      name: 'Relish Strawberry <img src=x onerror=alert(1)>',
      size: '500ml',
      quantity: 14,
      lineTotalKes: 1540,
    },
    {
      name: 'Relish Vanilla',
      size: '1L',
      quantity: 6,
      lineTotalKes: 1260,
    },
  ],
  subtotalKes: 2800,
  promoCode: 'FRESH10',
  discountKes: 280,
  deliveryFeeKes: 0,
  totalKes: 2520,
  status: 'confirmed',
};

describe('printable invoices, delivery notes & crate pick-lists', () => {
  it('escapes HTML characters cleanly', () => {
    assert.equal(
      escapeHtml('<script>"\'&</script>'),
      '&lt;script&gt;&quot;&#39;&amp;&lt;/script&gt;'
    );
  });

  it('escapes untrusted input and shows promo discount on printable invoice', () => {
    const html = buildPrintableOrderInvoiceHtml(sampleOrder);
    assert.ok(!html.includes('<script>alert'));
    assert.ok(!html.includes('<img src=x'));
    assert.ok(html.includes('&lt;script&gt;'));
    assert.ok(html.includes('FRESH10'));
    assert.ok(html.includes('280'));
    assert.ok(html.includes('2,520'));
  });

  it('hides prices and includes cold-chain checks & signature lines on driver delivery note', () => {
    const html = buildPrintableDeliveryNoteHtml(sampleOrder);
    assert.ok(!html.includes('<script>alert'));
    assert.ok(!html.includes('KES 2,520'));
    assert.ok(!html.includes('FRESH10'));
    assert.ok(html.includes('check-box'));
    assert.ok(html.includes('Signature'));
  });

  it('aggregates orders into tray counts for daily crate pick-list', () => {
    const secondOrder: OrderReceipt = {
      ...sampleOrder,
      orderNumber: 'LDF-90011224',
      items: [
        {
          name: 'Relish Strawberry <img src=x onerror=alert(1)>',
          size: '500ml',
          quantity: 10,
          lineTotalKes: 1100,
        },
      ],
    };

    const lines = aggregateOrdersForPickList([sampleOrder, secondOrder]);
    const strawberry = lines.find((l) => l.name.includes('Strawberry'));
    assert.ok(strawberry);
    assert.equal(strawberry.totalUnits, 24);
    assert.match(strawberry.trayBreakdown, /4 trays \(6\/tray\)/i);
    assert.deepEqual(strawberry.orderRefs, ['LDF-90011223', 'LDF-90011224']);

    const html = buildPrintablePickListHtml([sampleOrder, secondOrder], 'Morning Dispatch');
    assert.ok(!html.includes('<img src=x'));
    assert.ok(html.includes('Morning Dispatch'));
    assert.ok(html.includes('24'));
  });
});
