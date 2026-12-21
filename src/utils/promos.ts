import type { PromoCode, PublicPromoDeal } from '../types/dairy.ts';
import { sanitizeTextInput } from './security.ts';

export const MAX_PROMO_PERCENT = 90;
export const MAX_PROMO_FIXED_KES = 50000;

export function normalizePromoCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
}

export function sanitizePromoCodeInput(
  raw: unknown,
  existing?: PromoCode
): { ok: true; promo: PromoCode } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Promo code payload is required.' };
  }
  const src = raw as Partial<PromoCode>;
  const code = normalizePromoCode(src.code ?? existing?.code ?? '');
  if (code.length < 3) {
    return { ok: false, error: 'Promo code must be at least 3 letters/numbers (e.g. FRESH10).' };
  }
  const label = sanitizeTextInput(src.label ?? existing?.label ?? '', 120);
  if (label.length < 2) {
    return { ok: false, error: 'Enter a short promo description or deal title.' };
  }
  const type: PromoCode['type'] = src.type === 'fixed' ? 'fixed' : 'percent';
  const rawValue = Math.round(Number(src.value));
  if (!Number.isFinite(rawValue) || rawValue <= 0) {
    return { ok: false, error: 'Enter a positive discount value.' };
  }
  if (type === 'percent' && rawValue > MAX_PROMO_PERCENT) {
    return { ok: false, error: `Percentage discount cannot exceed ${MAX_PROMO_PERCENT}%.` };
  }
  if (type === 'fixed' && rawValue > MAX_PROMO_FIXED_KES) {
    return { ok: false, error: `Fixed discount cannot exceed KES ${MAX_PROMO_FIXED_KES.toLocaleString('en-KE')}.` };
  }
  const rawMin = Math.round(Number(src.minOrderKes ?? 0));
  const minOrderKes = Number.isFinite(rawMin) && rawMin >= 0 ? Math.min(rawMin, 500000) : 0;

  let maxUses: number | undefined;
  if (src.maxUses !== undefined && src.maxUses !== null && String(src.maxUses).trim() !== '') {
    const parsedMax = Math.floor(Number(src.maxUses));
    if (!Number.isFinite(parsedMax) || parsedMax < 1 || parsedMax > 1000000) {
      return { ok: false, error: 'Max uses must be a whole number of at least 1.' };
    }
    maxUses = parsedMax;
  }

  const parseDateOptional = (val: unknown): string | undefined => {
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    const ms = Date.parse(trimmed);
    if (!Number.isFinite(ms)) return undefined;
    return new Date(ms).toISOString();
  };

  const startsAt = parseDateOptional(src.startsAt);
  const expiresAt = parseDateOptional(src.expiresAt);
  if (startsAt && expiresAt && Date.parse(expiresAt) <= Date.parse(startsAt)) {
    return { ok: false, error: 'End date must be after the start date.' };
  }

  const id =
    sanitizeTextInput(src.id ?? existing?.id ?? '', 64)
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '') || `promo-${code.toLowerCase()}`;

  return {
    ok: true,
    promo: {
      id,
      code,
      label,
      type,
      value: rawValue,
      minOrderKes,
      ...(maxUses !== undefined ? { maxUses } : {}),
      usedCount: Math.max(0, Math.floor(existing?.usedCount ?? Number(src.usedCount) ?? 0) || 0),
      ...(startsAt ? { startsAt } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      active: src.active !== false,
      showAsBanner: Boolean(src.showAsBanner),
    },
  };
}

export interface PromoEvaluationResult {
  valid: boolean;
  code: string;
  label?: string;
  type?: PromoCode['type'];
  value?: number;
  discountKes: number;
  message: string;
}

export function evaluatePromoCode(
  promo: PromoCode | undefined | null,
  subtotalKes: number,
  nowMs: number = Date.now()
): PromoEvaluationResult {
  if (!promo) {
    return { valid: false, code: '', discountKes: 0, message: 'Promo code not found.' };
  }
  const safeSubtotal = Math.max(0, Math.round(Number(subtotalKes) || 0));
  if (!promo.active) {
    return {
      valid: false,
      code: promo.code,
      discountKes: 0,
      message: 'This promo code is currently paused.',
    };
  }
  if (promo.startsAt) {
    const startMs = Date.parse(promo.startsAt);
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return {
        valid: false,
        code: promo.code,
        discountKes: 0,
        message: 'This promotion has not started yet.',
      };
    }
  }
  if (promo.expiresAt) {
    const endMs = Date.parse(promo.expiresAt);
    if (Number.isFinite(endMs) && nowMs > endMs) {
      return {
        valid: false,
        code: promo.code,
        discountKes: 0,
        message: 'This promo code has expired.',
      };
    }
  }
  if (promo.maxUses !== undefined && promo.usedCount >= promo.maxUses) {
    return {
      valid: false,
      code: promo.code,
      discountKes: 0,
      message: 'This promo code has reached its redemption limit.',
    };
  }
  if (safeSubtotal < promo.minOrderKes) {
    return {
      valid: false,
      code: promo.code,
      discountKes: 0,
      message: `Add KES ${(promo.minOrderKes - safeSubtotal).toLocaleString('en-KE')} more to use ${promo.code}.`,
    };
  }

  const rawDiscount =
    promo.type === 'percent'
      ? Math.round((safeSubtotal * promo.value) / 100)
      : Math.round(promo.value);
  const discountKes = Math.max(0, Math.min(safeSubtotal, rawDiscount));

  return {
    valid: true,
    code: promo.code,
    label: promo.label,
    type: promo.type,
    value: promo.value,
    discountKes,
    message:
      promo.type === 'percent'
        ? `${promo.code} applied — ${promo.value}% off (KES ${discountKes.toLocaleString('en-KE')} saved).`
        : `${promo.code} applied — KES ${discountKes.toLocaleString('en-KE')} off.`,
  };
}

export function getPublicActiveDeals(
  promos: PromoCode[] | undefined | null,
  nowMs: number = Date.now()
): PublicPromoDeal[] {
  if (!Array.isArray(promos)) return [];
  return promos
    .filter((promo) => {
      if (!promo || !promo.active || !promo.showAsBanner) return false;
      if (promo.startsAt && nowMs < Date.parse(promo.startsAt)) return false;
      if (promo.expiresAt && nowMs > Date.parse(promo.expiresAt)) return false;
      if (promo.maxUses !== undefined && promo.usedCount >= promo.maxUses) return false;
      return true;
    })
    .slice(0, 3)
    .map((p) => ({
      code: p.code,
      label: p.label,
      type: p.type,
      value: p.value,
      minOrderKes: p.minOrderKes,
      ...(p.expiresAt ? { expiresAt: p.expiresAt } : {}),
    }));
}
