import type { DeliveryWindowId, DeliveryZoneId } from '../types/dairy';
import { DELIVERY_WINDOWS, DELIVERY_ZONES } from './catalog';
import { sanitizeTextInput } from './security';

const DELIVERY_PREFS_KEY = 'limuru_delivery_prefs_v1';

export interface StoredDeliveryPrefs {
  zoneId: DeliveryZoneId;
  windowId: DeliveryWindowId;
  address: string;
}

const VALID_ZONE_IDS = new Set<string>(DELIVERY_ZONES.map((z) => z.id));
const VALID_WINDOW_IDS = new Set<string>(DELIVERY_WINDOWS.map((w) => w.id));

export function loadDeliveryPrefs(): StoredDeliveryPrefs {
  const fallback: StoredDeliveryPrefs = {
    zoneId: 'limuru-tigoni',
    windowId: 'morning',
    address: '',
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(DELIVERY_PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredDeliveryPrefs>;
    const zoneId =
      typeof parsed.zoneId === 'string' && VALID_ZONE_IDS.has(parsed.zoneId)
        ? (parsed.zoneId as DeliveryZoneId)
        : fallback.zoneId;
    const windowId =
      typeof parsed.windowId === 'string' && VALID_WINDOW_IDS.has(parsed.windowId)
        ? (parsed.windowId as DeliveryWindowId)
        : fallback.windowId;
    const address = sanitizeTextInput(parsed.address, 240);
    return { zoneId, windowId, address };
  } catch {
    return fallback;
  }
}

export function saveDeliveryPrefs(next: Partial<StoredDeliveryPrefs>): void {
  if (typeof window === 'undefined') return;
  try {
    const current = loadDeliveryPrefs();
    const merged: StoredDeliveryPrefs = {
      zoneId:
        next.zoneId && VALID_ZONE_IDS.has(next.zoneId)
          ? next.zoneId
          : current.zoneId,
      windowId:
        next.windowId && VALID_WINDOW_IDS.has(next.windowId)
          ? next.windowId
          : current.windowId,
      address:
        next.address !== undefined
          ? sanitizeTextInput(next.address, 240)
          : current.address,
    };
    window.localStorage.setItem(DELIVERY_PREFS_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}
