import type { DispatchAutomationConfig, OrderReceipt } from '../types/dairy.ts';
import type { OrderNotificationTrigger } from './notifications.ts';

function parseBoolEnv(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw.trim() === '') return fallback;
  const v = raw.trim().toLowerCase();
  if (v === 'true' || v === '1' || v === 'yes') return true;
  if (v === 'false' || v === '0' || v === 'no') return false;
  return fallback;
}

function parseMinutesEnv(
  raw: string | undefined,
  fallback: number,
  min = 1,
  max = 1440
): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function resolveDispatchAutomationConfig(
  env: Record<string, string | undefined> = process.env
): DispatchAutomationConfig {
  return {
    autoPackingOnPaid: parseBoolEnv(env.MPESA_AUTO_PACKING_ON_PAID, true),
    autoProgressEnabled: parseBoolEnv(env.AUTO_DISPATCH_STATUS_ENABLED, false),
    packAfterMinutes: parseMinutesEnv(env.AUTO_PACK_AFTER_MINUTES, 5, 1, 120),
    dispatchAfterMinutes: parseMinutesEnv(env.AUTO_DISPATCH_AFTER_MINUTES, 45, 2, 720),
    deliverAfterMinutes: parseMinutesEnv(env.AUTO_DELIVER_AFTER_MINUTES, 150, 5, 1440),
  };
}

export function resolvePaidOrderInitialStatus(
  config: DispatchAutomationConfig
): 'confirmed' | 'packing' {
  return config.autoPackingOnPaid ? 'packing' : 'confirmed';
}

export interface AutoDispatchTransition {
  nextStatus: 'packing' | 'dispatched' | 'delivered';
  trigger: OrderNotificationTrigger;
  reason: string;
}

/**
 * Evaluates whether a paid M-Pesa order or Cash-on-Delivery order is eligible to
 * automatically advance along the cold-chain dispatch pipeline.
 * Unpaid or pending/failed M-Pesa orders never advance automatically.
 */
export function evaluateAutoDispatchTransition(
  order: OrderReceipt,
  config: DispatchAutomationConfig,
  nowMs = Date.now()
): AutoDispatchTransition | null {
  if (!config.autoProgressEnabled) return null;

  // Never dispatch unpaid, pending, failed, or cancelled M-Pesa orders
  if (order.paymentMethod === 'mpesa' && order.paymentStatus !== 'paid') {
    return null;
  }

  const currentStatus = order.status ?? 'confirmed';
  if (currentStatus === 'delivered') return null;

  const anchorIso = order.statusUpdatedAt || order.placedAt;
  const anchorMs = Date.parse(anchorIso);
  if (!Number.isFinite(anchorMs)) return null;

  const elapsedMinutes = (nowMs - anchorMs) / 60_000;
  if (elapsedMinutes < 0) return null;

  if (currentStatus === 'confirmed' && elapsedMinutes >= config.packAfterMinutes) {
    return {
      nextStatus: 'packing',
      trigger: 'packing',
      reason: `Auto-advanced to packing after ${config.packAfterMinutes} min`,
    };
  }

  if (currentStatus === 'packing' && elapsedMinutes >= config.dispatchAfterMinutes) {
    return {
      nextStatus: 'dispatched',
      trigger: 'dispatched',
      reason: `Auto-dispatched chilled van after ${config.dispatchAfterMinutes} min in packing`,
    };
  }

  if (currentStatus === 'dispatched' && elapsedMinutes >= config.deliverAfterMinutes) {
    return {
      nextStatus: 'delivered',
      trigger: 'delivered',
      reason: `Auto-marked delivered after ${config.deliverAfterMinutes} min in transit`,
    };
  }

  return null;
}
