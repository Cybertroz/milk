import test from 'node:test';
import assert from 'node:assert/strict';
import type { OrderReceipt } from '../types/dairy.ts';
import {
  evaluateAutoDispatchTransition,
  resolveDispatchAutomationConfig,
  resolvePaidOrderInitialStatus,
} from './dispatchAutomation.ts';

function makeOrder(overrides: Partial<OrderReceipt> = {}): OrderReceipt {
  return {
    orderNumber: 'LDF-12345678',
    customerName: 'Wanjiku Kamau',
    phone: '254712345678',
    address: 'Limuru Town',
    paymentMethod: 'mpesa',
    paymentStatus: 'paid',
    status: 'confirmed',
    statusUpdatedAt: '2026-12-21T08:00:00.000Z',
    items: [{ name: 'Relish Strawberry', size: '500ml', quantity: 2, lineTotalKes: 180 }],
    subtotalKes: 180,
    deliveryFeeKes: 150,
    totalKes: 330,
    placedAt: '2026-12-21T08:00:00.000Z',
    ...overrides,
  };
}

test('resolvePaidOrderInitialStatus advances paid M-Pesa orders to packing when enabled', () => {
  const defaults = resolveDispatchAutomationConfig({});
  assert.equal(defaults.autoPackingOnPaid, true);
  assert.equal(defaults.autoProgressEnabled, false);
  assert.equal(resolvePaidOrderInitialStatus(defaults), 'packing');

  const disabled = resolveDispatchAutomationConfig({ MPESA_AUTO_PACKING_ON_PAID: 'false' });
  assert.equal(resolvePaidOrderInitialStatus(disabled), 'confirmed');
});

test('evaluateAutoDispatchTransition blocks unpaid M-Pesa orders and advances eligible orders by elapsed minutes', () => {
  const cfg = resolveDispatchAutomationConfig({
    AUTO_DISPATCH_STATUS_ENABLED: 'true',
    AUTO_PACK_AFTER_MINUTES: '5',
    AUTO_DISPATCH_AFTER_MINUTES: '30',
    AUTO_DELIVER_AFTER_MINUTES: '120',
  });
  const baseMs = Date.parse('2026-12-21T08:00:00.000Z');

  // Unpaid M-Pesa never auto-progresses
  assert.equal(
    evaluateAutoDispatchTransition(
      makeOrder({ paymentStatus: 'pending' }),
      cfg,
      baseMs + 60 * 60_000
    ),
    null
  );

  // Paid M-Pesa: confirmed -> packing after 5 min
  const toPack = evaluateAutoDispatchTransition(
    makeOrder({ status: 'confirmed' }),
    cfg,
    baseMs + 6 * 60_000
  );
  assert.equal(toPack?.nextStatus, 'packing');
  assert.equal(toPack?.trigger, 'packing');

  // Packing -> dispatched after 30 min
  const toDispatch = evaluateAutoDispatchTransition(
    makeOrder({ status: 'packing' }),
    cfg,
    baseMs + 31 * 60_000
  );
  assert.equal(toDispatch?.nextStatus, 'dispatched');

  // Dispatched -> delivered after 120 min (also works for cash-on-delivery)
  const toDeliver = evaluateAutoDispatchTransition(
    makeOrder({ paymentMethod: 'cash', paymentStatus: undefined, status: 'dispatched' }),
    cfg,
    baseMs + 125 * 60_000
  );
  assert.equal(toDeliver?.nextStatus, 'delivered');
});
