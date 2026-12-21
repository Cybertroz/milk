import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Boxes,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ShoppingBag,
  Smartphone,
  Tag,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  CartItem,
  CheckoutFormData,
  DeliveryWindowId,
  DeliveryZoneId,
  OrderReceipt,
} from '../types/dairy';
import {
  DELIVERY_WINDOWS,
  buildWhatsAppOrderUrl,
  buildWhatsAppTrackOrderUrl,
  calculateCartSummary,
  getDeliveryWindowById,
  getDeliveryZoneById,
  getTrayPieceCount,
  getTrayProgressHint,
  validateCheckoutForm,
  validateKenyanPhone,
} from '../utils/catalog';
import { saveOrderToHistory } from '../utils/orderStorage';
import {
  parseSavedOrderLookup,
  type SavedOrderLookup,
} from '../utils/security';
import { useSiteContent } from '../context/SiteContentContext';
import {
  getFreeDeliveryThresholdKes,
  getVisibleDeliveryZones,
  getVisibleProducts,
} from '../utils/siteContent';
import { auth, saveOrderToFirestore } from '../lib/firebase';
import { loadDeliveryPrefs, saveDeliveryPrefs } from '../utils/deliveryPrefs';
import { buildApiHeaders, resolveApiUrl } from '../utils/wpConfig';
import { ProductStudioVisual } from './BrandMark';
import { EmailSignInPanel } from './EmailSignInPanel';

const LAST_ORDER_KEY = 'limuru_last_order_v1';

interface CartDrawerProps {
  isOpen: boolean;
  cart: CartItem[];
  authUser: AuthUser | null;
  sessionToken?: string | null;
  initialZoneId?: DeliveryZoneId;
  initialWindowId?: DeliveryWindowId;
  onDeliveryPrefsChange?: (
    zoneId: DeliveryZoneId,
    windowId: DeliveryWindowId
  ) => void;
  onSignedIn: (user: AuthUser, token?: string) => void;
  onSignOut: () => void;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onSetQty?: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onGoShop: () => void;
  onOpenProfile?: () => void;
}

interface VisualDeliveryStatusIndicatorProps {
  zone: { label: string; region: string; eta: string };
  windowOpt: { label: string; timeRange: string; etaBadge: string };
  stage?: 'confirmed' | 'packing' | 'dispatched' | 'delivered';
}

function VisualDeliveryStatusIndicator({
  zone,
  windowOpt,
  stage = 'confirmed',
}: VisualDeliveryStatusIndicatorProps) {
  const steps = [
    { id: 'confirmed', label: 'Order Confirmed', time: 'Instant' },
    { id: 'packing', label: 'Cold-Store Pack', time: 'Limuru (<4°C)' },
    { id: 'dispatched', label: 'In Chilled Van', time: 'Refrigerated' },
    { id: 'delivered', label: 'Doorstep Arrival', time: windowOpt.timeRange },
  ];

  const currentIdx =
    stage === 'delivered'
      ? 3
      : stage === 'dispatched'
        ? 2
        : stage === 'packing'
          ? 1
          : 0;

  return (
    <div
      data-testid="delivery-status-indicator"
      className="bg-[#eef8fe] border border-[#c3e8fb] p-3.5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#0d2433]">
          <Truck className="w-3.5 h-3.5 text-[#0a74b5]" aria-hidden="true" />
          <span>Cold-Chain Delivery Progress</span>
        </div>
        <span
          data-testid="delivery-eta-badge"
          className="text-[10px] font-bold uppercase tracking-wider bg-[#0a74b5] text-white px-2 py-0.5"
        >
          {windowOpt.timeRange}
        </span>
      </div>

      {/* Progress Track */}
      <div className="relative pt-1 pb-1">
        <div className="grid grid-cols-4 gap-1 relative z-10">
          {steps.map((step, idx) => {
            const isActive = idx <= currentIdx;
            const isCurrent = idx === currentIdx;
            return (
              <div key={step.id} className="text-center">
                <div
                  className={`w-6 h-6 mx-auto flex items-center justify-center text-[10px] font-black transition-colors ${
                    isCurrent
                      ? 'bg-[#0a74b5] text-white ring-2 ring-[#8fd5f7]'
                      : isActive
                        ? 'bg-[#16a34a] text-white'
                        : 'bg-white text-[#0d2433]/50 border border-[#c3e8fb]'
                  }`}
                >
                  {isActive && !isCurrent ? '✓' : idx + 1}
                </div>
                <div
                  className={`text-[9.5px] leading-tight font-bold mt-1.5 truncate ${
                    isActive ? 'text-[#0d2433]' : 'text-[#0d2433]/45'
                  }`}
                >
                  {step.label}
                </div>
                <div className="text-[8.5px] text-[#0a74b5] font-semibold truncate mt-0.5">
                  {step.time}
                </div>
              </div>
            );
          })}
        </div>
        <div className="absolute top-4 left-4 right-4 h-0.5 bg-[#c3e8fb] -z-0" />
      </div>

      <div className="bg-white/90 p-2.5 text-[11px] text-[#0d2433]/85 border border-[#c3e8fb]/60 flex items-center justify-between">
        <span className="truncate">
          <strong>Destination:</strong> {zone.label}
        </span>
        <span className="text-[#0a74b5] font-bold shrink-0 ml-2">
          {windowOpt.label}
        </span>
      </div>
    </div>
  );
}

export function CartDrawer({
  isOpen,
  cart,
  authUser,
  sessionToken,
  initialZoneId,
  initialWindowId,
  onDeliveryPrefsChange,
  onSignedIn,
  onSignOut,
  onClose,
  onUpdateQty,
  onSetQty,
  onRemoveItem,
  onClearCart,
  onGoShop,
  onOpenProfile,
}: CartDrawerProps) {
  const [form, setForm] = useState<CheckoutFormData>(() => {
    const prefs = loadDeliveryPrefs();
    return {
      fullName: authUser?.displayName ?? '',
      email: authUser?.email ?? '',
      phone: '',
      address: prefs.address,
      paymentMethod: 'mpesa',
      deliveryZoneId: initialZoneId ?? prefs.zoneId,
      deliveryWindowId: initialWindowId ?? prefs.windowId,
      orderFrequency: 'one-time',
    };
  });
  const [errors, setErrors] = useState<
    Partial<Record<keyof CheckoutFormData, string>>
  >({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [savedLookup, setSavedLookup] = useState<SavedOrderLookup | null>(() => {
    try {
      return parseSavedOrderLookup(window.localStorage.getItem(LAST_ORDER_KEY));
    } catch {
      return null;
    }
  });
  const [lookupCode, setLookupCode] = useState(() => savedLookup?.orderNumber ?? '');
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [manuallyAdjustedIds, setManuallyAdjustedIds] = useState<Record<string, boolean>>({});
  const [draftQtyStrings, setDraftQtyStrings] = useState<Record<string, string>>({});
  const [pendingMpesa, setPendingMpesa] = useState<{
    order: OrderReceipt;
    lookupToken: string;
    mode: 'daraja' | 'sandbox_preview';
    transactionType: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';
    tillNumber?: string;
    accountTypeLabel?: string;
    statusError?: string;
    pollCount: number;
  } | null>(null);
  const [mpesaConfig, setMpesaConfig] = useState<{
    configured: boolean;
    transactionType: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';
    accountTypeLabel: string;
    tillNumber?: string;
  }>({
    configured: false,
    transactionType: 'CustomerBuyGoodsOnline',
    accountTypeLabel: 'M-Pesa Buy Goods Till',
  });
  const [mpesaActionLoading, setMpesaActionLoading] = useState(false);
  const [activeTrackAuth, setActiveTrackAuth] = useState<{
    lookupToken?: string;
    verifyPhone?: string;
  } | null>(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [notifyLoading, setNotifyLoading] = useState(false);
  const [notifyFeedback, setNotifyFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const markManualAdjust = (productId: string) => {
    setManuallyAdjustedIds((prev) => (prev[productId] ? prev : { ...prev, [productId]: true }));
  };

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    label?: string;
    discountKes: number;
    message: string;
  } | null>(null);
  const [promoError, setPromoError] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);

  const { siteContent } = useSiteContent();
  const liveProducts = getVisibleProducts(siteContent);
  const liveZones = getVisibleDeliveryZones(siteContent);
  const freeDeliveryThresholdKes = getFreeDeliveryThresholdKes(siteContent);
  const selectedZone = getDeliveryZoneById(
    form.deliveryZoneId,
    liveZones,
    freeDeliveryThresholdKes
  );
  const selectedWindow = getDeliveryWindowById(form.deliveryWindowId);
  const summary = calculateCartSummary(cart, selectedZone.id, liveProducts, {
    deliveryZones: liveZones,
    freeDeliveryThresholdKes,
    discountKes: appliedPromo?.discountKes ?? 0,
  });
  const whatsappUrl = buildWhatsAppOrderUrl(cart, form, liveProducts, {
    deliveryZones: liveZones,
    freeDeliveryThresholdKes,
    promoCode: appliedPromo?.code,
    discountKes: appliedPromo?.discountKes,
  });

  useEffect(() => {
    if (summary.subtotalKes === 0 && appliedPromo) {
      setAppliedPromo(null);
      setPromoError('');
    }
  }, [summary.subtotalKes, appliedPromo]);

  const handleApplyPromo = async () => {
    const cleaned = promoInput.trim();
    if (!cleaned) {
      setPromoError('Enter a promo code first.');
      return;
    }
    setPromoLoading(true);
    setPromoError('');
    try {
      const res = await fetch(resolveApiUrl('/api/promos/validate'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ code: cleaned, cart }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        valid?: boolean;
        code?: string;
        label?: string;
        discountKes?: number;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.valid || !data.code) {
        setAppliedPromo(null);
        setPromoError(data.message || data.error || 'Promo code could not be applied.');
        return;
      }
      setAppliedPromo({
        code: data.code,
        label: data.label,
        discountKes: Number(data.discountKes || 0),
        message: data.message || `Applied ${data.code}`,
      });
      setPromoInput(data.code);
      setPromoError('');
    } catch {
      setPromoError('Could not validate promo code right now. Please retry.');
    } finally {
      setPromoLoading(false);
    }
  };

  useEffect(() => {
    if (authUser) {
      setForm((prev) => ({
        ...prev,
        email: authUser.email,
        fullName: prev.fullName.trim() ? prev.fullName : authUser.displayName,
      }));
    } else {
      setForm((prev) => ({ ...prev, email: '' }));
    }
  }, [authUser]);

  useEffect(() => {
    if (!initialZoneId && !initialWindowId) return;
    setForm((prev) => ({
      ...prev,
      ...(initialZoneId ? { deliveryZoneId: initialZoneId } : {}),
      ...(initialWindowId ? { deliveryWindowId: initialWindowId } : {}),
    }));
  }, [initialZoneId, initialWindowId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    let cancelled = false;
    fetch(resolveApiUrl('/api/mpesa/config'), { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        if (cancelled || !cfg || typeof cfg !== 'object') return;
        const data = cfg as {
          configured?: boolean;
          transactionType?: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';
          accountTypeLabel?: string;
          tillNumber?: string;
        };
        setMpesaConfig({
          configured: Boolean(data.configured),
          transactionType:
            data.transactionType === 'CustomerPayBillOnline'
              ? 'CustomerPayBillOnline'
              : 'CustomerBuyGoodsOnline',
          accountTypeLabel:
            typeof data.accountTypeLabel === 'string' && data.accountTypeLabel.trim()
              ? data.accountTypeLabel
              : 'M-Pesa Buy Goods Till',
          ...(typeof data.tillNumber === 'string' && /^\d{4,10}$/.test(data.tillNumber)
            ? { tillNumber: data.tillNumber }
            : {}),
        });
      })
      .catch(() => {
        // Keep safe default Buy Goods Till descriptor
      });

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const finalizeConfirmedOrder = React.useCallback(
    (confirmedOrder: OrderReceipt, lookupToken: string) => {
      const nextSaved: SavedOrderLookup = {
        orderNumber: confirmedOrder.orderNumber,
        lookupToken,
      };
      setPendingMpesa(null);
      setAppliedPromo(null);
      setPromoInput('');
      setPromoError('');
      setReceipt(confirmedOrder);
      setActiveTrackAuth({
        lookupToken: lookupToken || undefined,
        verifyPhone: confirmedOrder.phone,
      });
      setNotifyFeedback(null);
      setSavedLookup(nextSaved);
      setLookupCode(confirmedOrder.orderNumber);
      setLookupPhone('');
      try {
        window.localStorage.setItem(LAST_ORDER_KEY, JSON.stringify(nextSaved));
        saveOrderToHistory(confirmedOrder);
      } catch {
        // Ignore storage quota errors
      }
      if (auth.currentUser?.emailVerified) {
        void saveOrderToFirestore(confirmedOrder).catch(() => {});
      }
      onClearCart();
    },
    [onClearCart]
  );

  // Real-Time Server-Sent Events (SSE) subscription for live M-Pesa callback, order & notification updates
  const activeStreamOrderNumber =
    receipt?.orderNumber ?? pendingMpesa?.order.orderNumber ?? null;
  const activePendingLookupToken = pendingMpesa?.lookupToken;

  useEffect(() => {
    if (!isOpen || !activeStreamOrderNumber) {
      setSseConnected(false);
      return;
    }

    const token =
      activeTrackAuth?.lookupToken ||
      activePendingLookupToken ||
      (savedLookup?.orderNumber === activeStreamOrderNumber
        ? savedLookup.lookupToken
        : undefined);
    const phone = activeTrackAuth?.verifyPhone;

    if (!token && !phone) return;
    if (typeof EventSource === 'undefined') return;

    const params = new URLSearchParams();
    if (token) params.set('token', token);
    if (phone) params.set('phone', phone);

    const streamUrl = resolveApiUrl(
      `/api/orders/${encodeURIComponent(activeStreamOrderNumber)}/stream?${params.toString()}`
    );

    let closed = false;
    const eventSource = new EventSource(streamUrl, { withCredentials: true });

    const handleOrderEvent = (evt: MessageEvent) => {
      if (closed || typeof evt.data !== 'string') return;
      try {
        const parsed = JSON.parse(evt.data) as { order?: OrderReceipt };
        if (parsed.order?.orderNumber === activeStreamOrderNumber) {
          if (pendingMpesa && parsed.order.orderNumber === pendingMpesa.order.orderNumber) {
            if (parsed.order.paymentStatus === 'paid') {
              finalizeConfirmedOrder(parsed.order, pendingMpesa.lookupToken);
              return;
            }
            if (
              parsed.order.paymentStatus === 'failed' ||
              parsed.order.paymentStatus === 'cancelled'
            ) {
              setPendingMpesa((curr) =>
                curr ? { ...curr, order: parsed.order! } : curr
              );
              return;
            }
          }
          setReceipt(parsed.order);
          try {
            saveOrderToHistory(parsed.order);
          } catch {
            // ignore storage errors
          }
        }
      } catch {
        // ignore malformed SSE payloads
      }
    };

    eventSource.addEventListener('open', () => {
      if (!closed) setSseConnected(true);
    });
    eventSource.addEventListener('order', handleOrderEvent as EventListener);
    eventSource.addEventListener('error', () => {
      if (!closed) setSseConnected(false);
    });

    return () => {
      closed = true;
      setSseConnected(false);
      eventSource.removeEventListener('order', handleOrderEvent as EventListener);
      eventSource.close();
    };
  }, [
    isOpen,
    activeStreamOrderNumber,
    activePendingLookupToken,
    activeTrackAuth,
    savedLookup,
    pendingMpesa,
    finalizeConfirmedOrder,
  ]);

  const checkMpesaPaymentStatus = React.useCallback(
    async (
      targetOrderNumber: string,
      targetLookupToken: string,
      manual = false
    ) => {
      if (manual) setMpesaActionLoading(true);
      try {
        const res = await fetch(
          resolveApiUrl(`/api/mpesa/status/${encodeURIComponent(targetOrderNumber)}`),
          {
            credentials: 'same-origin',
            headers: buildApiHeaders({
              'x-lookup-token': targetLookupToken,
            }),
          }
        );
        const contentType = res.headers.get('content-type') ?? '';
        if (!res.ok || !contentType.includes('application/json')) return;
        const data = (await res.json()) as {
          order?: OrderReceipt;
          mode?: 'daraja' | 'sandbox_preview';
        };
        if (!data.order) return;

        if (data.order.paymentStatus === 'paid') {
          finalizeConfirmedOrder(data.order, targetLookupToken);
          return;
        }

        if (
          data.order.paymentStatus === 'cancelled' ||
          data.order.paymentStatus === 'failed'
        ) {
          setPendingMpesa((prev) =>
            prev && prev.order.orderNumber === targetOrderNumber
              ? {
                  ...prev,
                  order: data.order!,
                  statusError:
                    data.order!.paymentMessage ||
                    'M-Pesa payment was cancelled or declined.',
                }
              : prev
          );
          return;
        }

        setPendingMpesa((prev) =>
          prev && prev.order.orderNumber === targetOrderNumber
            ? {
                ...prev,
                order: data.order!,
                pollCount: prev.pollCount + 1,
                statusError: undefined,
              }
            : prev
        );
      } catch {
        if (manual) {
          setPendingMpesa((prev) =>
            prev
              ? {
                  ...prev,
                  statusError: 'Could not reach server to check payment. Retrying...',
                }
              : prev
          );
        }
      } finally {
        if (manual) setMpesaActionLoading(false);
      }
    },
    [finalizeConfirmedOrder]
  );

  useEffect(() => {
    if (
      !isOpen ||
      !pendingMpesa ||
      pendingMpesa.order.paymentStatus !== 'pending' ||
      pendingMpesa.mode !== 'daraja' ||
      pendingMpesa.pollCount >= 36
    ) {
      return;
    }
    const timerId = window.setTimeout(() => {
      void checkMpesaPaymentStatus(
        pendingMpesa.order.orderNumber,
        pendingMpesa.lookupToken,
        false
      );
    }, 2500);
    return () => window.clearTimeout(timerId);
  }, [isOpen, pendingMpesa, checkMpesaPaymentStatus]);

  const handleSandboxDecision = async (action: 'confirm' | 'cancel') => {
    if (!pendingMpesa) return;
    setMpesaActionLoading(true);
    try {
      const res = await fetch(resolveApiUrl('/api/mpesa/demo-complete'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders({
          'Content-Type': 'application/json',
          'x-lookup-token': pendingMpesa.lookupToken,
        }),
        body: JSON.stringify({
          orderNumber: pendingMpesa.order.orderNumber,
          action,
          lookupToken: pendingMpesa.lookupToken,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: OrderReceipt;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setPendingMpesa((prev) =>
          prev
            ? {
                ...prev,
                statusError: data.error ?? 'Could not update sandbox payment.',
              }
            : prev
        );
        return;
      }

      if (data.order.paymentStatus === 'paid') {
        finalizeConfirmedOrder(data.order, pendingMpesa.lookupToken);
      } else {
        setPendingMpesa((prev) =>
          prev
            ? {
                ...prev,
                order: data.order!,
                statusError:
                  data.order!.paymentMessage || 'Payment prompt cancelled.',
              }
            : prev
        );
      }
    } catch {
      setPendingMpesa((prev) =>
        prev
          ? { ...prev, statusError: 'Network error while updating sandbox prompt.' }
          : prev
      );
    } finally {
      setMpesaActionLoading(false);
    }
  };

  if (!isOpen) return null;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (summary.detailedItems.length === 0) return;

    if (!authUser) {
      setSubmitError('Please sign in via email above before placing your order.');
      return;
    }

    const submissionForm: CheckoutFormData = {
      ...form,
      email: authUser.email,
      ...(appliedPromo?.code ? { promoCode: appliedPromo.code } : {}),
    };

    const validationErrors = validateCheckoutForm(submissionForm);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitError('');
      return;
    }

    setErrors({});
    setSubmitError('');
    setIsSubmitting(true);

    try {
      const requestHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (sessionToken) {
        requestHeaders['Authorization'] = `Bearer ${sessionToken}`;
      }

      const targetEndpoint =
        submissionForm.paymentMethod === 'mpesa'
          ? '/api/mpesa/stkpush'
          : '/api/orders';

      const response = await fetch(resolveApiUrl(targetEndpoint), {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(requestHeaders),
        body: JSON.stringify({ cart, form: submissionForm }),
      });

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        setSubmitError(
          'Online order endpoint is unavailable in static preview. Please use "Order on WhatsApp" below to send your basket directly.'
        );
        return;
      }

      const payload = (await response.json()) as {
        order?: OrderReceipt;
        lookupToken?: string;
        mode?: 'daraja' | 'sandbox_preview';
        transactionType?: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';
        tillNumber?: string;
        accountTypeLabel?: string;
        error?: string;
        fieldErrors?: Partial<Record<keyof CheckoutFormData, string>>;
      };

      if (!response.ok || !payload.order) {
        if (payload.fieldErrors) setErrors(payload.fieldErrors);
        setSubmitError(payload.error ?? 'Could not place order right now.');
        return;
      }

      if (submissionForm.paymentMethod === 'mpesa') {
        if (payload.order.paymentStatus === 'paid') {
          finalizeConfirmedOrder(payload.order, payload.lookupToken ?? '');
        } else {
          setPendingMpesa({
            order: payload.order,
            lookupToken: payload.lookupToken ?? '',
            mode: payload.mode ?? 'sandbox_preview',
            transactionType:
              payload.transactionType ?? mpesaConfig.transactionType,
            tillNumber: payload.tillNumber ?? mpesaConfig.tillNumber,
            accountTypeLabel:
              payload.accountTypeLabel ?? mpesaConfig.accountTypeLabel,
            pollCount: 0,
          });
        }
        return;
      }

      finalizeConfirmedOrder(payload.order, payload.lookupToken ?? '');
    } catch {
      setSubmitError('Network error while saving your order. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasBrowserTokenForCode =
    Boolean(savedLookup?.lookupToken) &&
    savedLookup?.orderNumber === lookupCode.trim().toUpperCase();

  const handleOrderLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupCode.trim().toUpperCase();
    if (!/^LDF-\d{4,8}$/.test(cleaned)) {
      setLookupError('Enter an order reference like LDF-12345678.');
      return;
    }

    const cleanedPhone = lookupPhone.trim();
    if (!hasBrowserTokenForCode && !validateKenyanPhone(cleanedPhone)) {
      setLookupError('Enter the M-Pesa phone number used when placing that order.');
      return;
    }

    setLookupError('');
    setLookupLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (hasBrowserTokenForCode && savedLookup?.lookupToken) {
        headers['x-lookup-token'] = savedLookup.lookupToken;
      }
      if (cleanedPhone) {
        headers['x-verify-phone'] = cleanedPhone;
      }

      const res = await fetch(
        resolveApiUrl(`/api/orders/${encodeURIComponent(cleaned)}`),
        {
          headers: buildApiHeaders(headers),
        }
      );
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        setLookupError('Order lookup requires the active Limuru Dairy or WordPress REST backend.');
        return;
      }
      const data = (await res.json()) as { order?: OrderReceipt; error?: string };
      if (!res.ok || !data.order) {
        setLookupError(
          data.error ?? 'Order reference and verification details did not match.'
        );
        return;
      }
      setReceipt(data.order);
      setActiveTrackAuth({
        lookupToken:
          hasBrowserTokenForCode && savedLookup?.lookupToken
            ? savedLookup.lookupToken
            : undefined,
        verifyPhone: cleanedPhone || data.order.phone,
      });
      setNotifyFeedback(null);
    } catch {
      setLookupError('Unable to check order status right now.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleResendOrderNotification = async () => {
    if (!receipt || notifyLoading) return;
    const token =
      activeTrackAuth?.lookupToken ||
      (savedLookup?.orderNumber === receipt.orderNumber
        ? savedLookup.lookupToken
        : undefined);
    const phone = activeTrackAuth?.verifyPhone || receipt.phone;

    setNotifyLoading(true);
    setNotifyFeedback(null);
    try {
      const headers: Record<string, string> = {};
      if (token) headers['x-lookup-token'] = token;
      if (phone) headers['x-verify-phone'] = phone;

      const res = await fetch(
        resolveApiUrl(`/api/orders/${encodeURIComponent(receipt.orderNumber)}/notify`),
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildApiHeaders(headers),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        order?: OrderReceipt;
        events?: Array<{ channel: string; status: string }>;
        error?: string;
      };
      if (!res.ok) {
        setNotifyFeedback({
          ok: false,
          text: data.error ?? 'Could not send order alert right now.',
        });
        return;
      }
      if (data.order) {
        setReceipt(data.order);
        try {
          saveOrderToHistory(data.order);
        } catch {
          // ignore
        }
      }
      const sentChannels = (data.events ?? [])
        .filter((ev) => ev.status === 'sent')
        .map((ev) => ev.channel.toUpperCase());
      setNotifyFeedback({
        ok: true,
        text:
          sentChannels.length > 0
            ? `Alert sent via ${sentChannels.join(' & ')} and synced live.`
            : 'Live status synced. Direct SMS/WhatsApp provider keys optional in server env — WhatsApp link ready below.',
      });
    } catch {
      setNotifyFeedback({
        ok: false,
        text: 'Network error while syncing order alert.',
      });
    } finally {
      setNotifyLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-[#0d2433]/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart and checkout"
      onClick={onClose}
    >
      <div
        className="animate-drawer-in w-full max-w-md bg-white h-[100dvh] flex flex-col shadow-[0_24px_80px_rgba(13,36,51,0.3)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#8fd5f7] pt-[max(1rem,env(safe-area-inset-top))] pb-4 pl-4 sm:pl-6 pr-[max(1rem,env(safe-area-inset-right))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#0d2433]" aria-hidden="true" />
            <h2 className="text-base font-bold uppercase tracking-wider text-[#0d2433]">
              Your Basket ({summary.itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart drawer"
            className="w-9 h-9 bg-white inline-flex items-center justify-center text-[#0d2433] hover:bg-[#eef8fe] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Free Delivery Progress Bar */}
        {!receipt && (
          <div className="bg-[#eef8fe] px-4 sm:px-6 py-3">
            <div className="text-xs font-semibold text-[#0d2433] flex items-center justify-between gap-2">
              {summary.qualifiesFreeDelivery ? (
                <span className="text-[#0a74b5] font-bold">
                  Free delivery unlocked (over KES {summary.freeDeliveryThresholdKes})
                </span>
              ) : (
                <span>
                  Add{' '}
                  <strong className="text-[#0a74b5] tabular-nums">
                    KES {summary.remainingForFreeDeliveryKes}
                  </strong>{' '}
                  more for free delivery
                </span>
              )}
              <span className="tabular-nums text-[#0d2433]/65">
                {summary.freeDeliveryProgressPct}%
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full bg-white overflow-hidden">
              <div
                className="h-full bg-[#27a8ec] transition-[width] duration-300"
                style={{ width: `${summary.freeDeliveryProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain pl-4 sm:pl-6 pr-[max(1rem,env(safe-area-inset-right))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-6">
          {receipt ? (
            <div
              data-testid="order-confirmation"
              className="bg-[#eef8fe] p-6 space-y-4 border border-[#c3e8fb]"
            >
              <div className="flex items-center gap-3">
                <CheckCircle2
                  className="w-7 h-7 text-[#0a74b5] shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                    Order Saved &amp; Confirmed
                  </div>
                  <h3 className="text-lg font-bold text-[#0d2433] tabular-nums">
                    Order #{receipt.orderNumber}
                  </h3>
                </div>
              </div>

              <div className="text-xs text-[#0d2433]/80 space-y-1.5 border-t border-[#c3e8fb] pt-3">
                <div>
                  <strong>Customer:</strong> {receipt.customerName}
                </div>
                {receipt.customerEmail && (
                  <div className="break-all">
                    <strong>Email:</strong> {receipt.customerEmail}
                  </div>
                )}
                <div>
                  <strong>Phone:</strong> {receipt.phone}
                </div>
                {receipt.deliveryZoneLabel && (
                  <div>
                    <strong>Zone:</strong> {receipt.deliveryZoneLabel}
                  </div>
                )}
                {receipt.estimatedDelivery && (
                  <div>
                    <strong>Dispatch:</strong> {receipt.estimatedDelivery}
                  </div>
                )}
                <div>
                  <strong>Address:</strong> {receipt.address}
                </div>
                <div>
                  <strong>Payment:</strong>{' '}
                  {receipt.paymentMethod === 'mpesa'
                    ? receipt.paymentStatus === 'paid'
                      ? 'M-Pesa Buy Goods Till Confirmed'
                      : 'M-Pesa Buy Goods Till (STK)'
                    : 'Cash on delivery'}
                </div>
                {receipt.mpesaReceiptNumber && (
                  <div>
                    <strong>M-Pesa Code:</strong>{' '}
                    <span
                      data-testid="mpesa-receipt-code"
                      className="font-mono font-bold text-[#0a74b5]"
                    >
                      {receipt.mpesaReceiptNumber}
                    </span>
                  </div>
                )}
                <div>
                  <strong>Placed:</strong> {receipt.placedAt}
                </div>
              </div>

              <div className="border-t border-[#c3e8fb] pt-3 space-y-1.5">
                {receipt.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between text-xs text-[#0d2433]"
                  >
                    <span>
                      {item.name} ({item.size}) × {item.quantity}
                    </span>
                    <span className="font-bold tabular-nums">
                      KES {item.lineTotalKes}
                    </span>
                  </div>
                ))}
                {receipt.discountKes && receipt.discountKes > 0 ? (
                  <div className="flex justify-between text-xs font-bold text-[#15803d] pt-2 border-t border-[#c3e8fb]">
                    <span>Promo{receipt.promoCode ? ` (${receipt.promoCode})` : ''}</span>
                    <span className="tabular-nums">- KES {receipt.discountKes}</span>
                  </div>
                ) : null}
                <div className="flex justify-between text-xs text-[#0d2433]/75 pt-2 border-t border-[#c3e8fb]">
                  <span>Delivery</span>
                  <span className="tabular-nums">
                    {receipt.deliveryFeeKes === 0
                      ? 'FREE'
                      : `KES ${receipt.deliveryFeeKes}`}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-[#0d2433] pt-1">
                  <span>Total</span>
                  <span className="tabular-nums">KES {receipt.totalKes}</span>
                </div>
              </div>

              {/* Visual Delivery Status on Confirmed Order */}
              <VisualDeliveryStatusIndicator
                zone={{
                  label: receipt.deliveryZoneLabel ?? 'Kiambu County',
                  region: 'Delivery Area',
                  eta: receipt.estimatedDelivery ?? 'Cold-Chain Van',
                }}
                windowOpt={{
                  label: receipt.deliveryWindowLabel ?? 'Morning Route',
                  timeRange:
                    receipt.deliveryWindowId === 'evening'
                      ? '5:00 PM – 7:30 PM'
                      : receipt.deliveryWindowId === 'afternoon'
                        ? '1:00 PM – 4:30 PM'
                        : '8:00 AM – 11:30 AM',
                  etaBadge: receipt.estimatedDelivery ?? 'Scheduled Arrival',
                }}
                stage={receipt.status ?? 'confirmed'}
              />

              {/* Live Stream & Automated SMS / WhatsApp Notification Feed */}
              <div
                data-testid="live-notification-status"
                className="bg-white border border-[#c3e8fb] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0d2433]">
                    <Radio className="w-3.5 h-3.5 text-[#0a74b5]" aria-hidden="true" />
                    <span>Real-Time Tracking</span>
                  </span>
                  <span className="text-[11px] font-semibold text-[#0a74b5]">
                    {sseConnected ? 'Live Updates Active' : 'Order Synced'}
                  </span>
                </div>

                {receipt.notificationLog && receipt.notificationLog.length > 0 ? (
                  <ul className="space-y-1.5 border-t border-[#eef8fe] pt-2">
                    {receipt.notificationLog.slice(0, 3).map((ev, idx) => (
                      <li
                        key={`${ev.channel}-${ev.sentAt}-${idx}`}
                        className="flex items-start justify-between gap-2 text-[11px] leading-snug text-[#0d2433]/85"
                      >
                        <span>
                          <strong className="uppercase text-[#0a74b5]">
                            {ev.channel === 'whatsapp'
                              ? 'WhatsApp'
                              : ev.channel === 'sms'
                                ? 'SMS'
                                : 'Email'}
                            :
                          </strong>{' '}
                          {ev.summary}
                        </span>
                        <span className="shrink-0 font-bold text-[#0d2433]/70">
                          {ev.status === 'sent'
                            ? 'Sent ✓'
                            : ev.status === 'queued_whatsapp_link'
                              ? 'Link Ready'
                              : ev.status === 'skipped_unconfigured'
                                ? 'Standby'
                                : 'Retry'}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[11px] text-[#0d2433]/75">
                    Automated SMS &amp; WhatsApp updates track every stage from cold-store packing to van arrival.
                  </p>
                )}

                {notifyFeedback && (
                  <p
                    role="status"
                    className={`text-[11px] font-semibold ${
                      notifyFeedback.ok ? 'text-[#15803d]' : 'text-[#991b1b]'
                    }`}
                  >
                    {notifyFeedback.text}
                  </p>
                )}
              </div>

              <div className="space-y-2 pt-2">
                <a
                  href={buildWhatsAppTrackOrderUrl(receipt.orderNumber, {
                    phone: receipt.phone,
                    customerName: receipt.customerName,
                    status: receipt.status,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="track-whatsapp-btn"
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold uppercase tracking-wider py-3 px-4 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Track Real-Time on WhatsApp</span>
                </a>

                <button
                  type="button"
                  disabled={notifyLoading}
                  onClick={() => void handleResendOrderNotification()}
                  data-testid="resend-notify-btn"
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 bg-white border border-[#c3e8fb] hover:bg-[#dff1fb] disabled:opacity-60 text-[#0d2433] text-xs font-bold uppercase tracking-wider py-2.5 px-4 cursor-pointer transition-colors"
                >
                  <Bell className="w-3.5 h-3.5 text-[#0a74b5]" aria-hidden="true" />
                  <span>
                    {notifyLoading
                      ? 'Sending SMS & WhatsApp Alert...'
                      : 'Resend SMS & WhatsApp Alert'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    setActiveTrackAuth(null);
                    onClose();
                  }}
                  className="w-full bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider py-3.5 px-4 cursor-pointer transition-colors"
                >
                  Continue shopping
                </button>

                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setReceipt(null);
                      setActiveTrackAuth(null);
                      onClose();
                      onOpenProfile();
                    }}
                    data-testid="view-my-orders-btn"
                    className="w-full inline-flex items-center justify-center gap-1.5 bg-white border border-[#0a74b5] text-[#0a74b5] hover:bg-[#eef8fe] text-xs font-bold uppercase tracking-wider py-3 px-4 cursor-pointer transition-colors"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>View All My Orders in Profile</span>
                  </button>
                )}
              </div>
            </div>
          ) : pendingMpesa ? (
            <div
              data-testid="mpesa-pending-panel"
              className="bg-[#eef8fe] border border-[#8fd5f7] p-5 space-y-4"
            >
              <div className="flex items-start gap-3">
                {pendingMpesa.order.paymentStatus === 'pending' ? (
                  <div className="w-10 h-10 bg-[#0d2433] text-[#8fd5f7] flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" aria-hidden="true" />
                  </div>
                ) : (
                  <div className="w-10 h-10 bg-[#fee2e2] text-[#991b1b] flex items-center justify-center shrink-0">
                    <AlertCircle className="w-5 h-5" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                    {pendingMpesa.mode === 'daraja'
                      ? pendingMpesa.transactionType === 'CustomerBuyGoodsOnline'
                        ? 'Daraja Buy Goods Till · Auto STK'
                        : 'Daraja Paybill · Auto STK'
                      : pendingMpesa.transactionType === 'CustomerBuyGoodsOnline'
                        ? 'Buy Goods Till · Sandbox Preview'
                        : 'M-Pesa STK Push · Sandbox Preview'}
                  </div>
                  <h3 className="text-base font-bold text-[#0d2433] mt-0.5">
                    {pendingMpesa.order.paymentStatus === 'pending'
                      ? 'Confirm Pay-to-Till PIN on Phone'
                      : 'M-Pesa Payment Not Completed'}
                  </h3>
                </div>
              </div>

              <div className="bg-white border border-[#c3e8fb] p-3.5 space-y-1.5 text-xs text-[#0d2433]">
                <div className="flex justify-between gap-2">
                  <span className="text-[#0d2433]/65">Order Ref</span>
                  <span className="font-bold tabular-nums">
                    {pendingMpesa.order.orderNumber}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#0d2433]/65">Payment Mode</span>
                  <span className="font-bold text-[#0a74b5]">
                    {pendingMpesa.transactionType === 'CustomerBuyGoodsOnline'
                      ? 'Buy Goods (Pay to Till)'
                      : 'M-Pesa Paybill'}
                  </span>
                </div>
                {pendingMpesa.tillNumber && (
                  <div className="flex justify-between gap-2">
                    <span className="text-[#0d2433]/65">Merchant Till No.</span>
                    <span className="font-mono font-bold tabular-nums text-[#0d2433]">
                      {pendingMpesa.tillNumber}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-[#0d2433]/65">Customer Phone Prompted</span>
                  <span className="font-bold tabular-nums">
                    {pendingMpesa.order.phone}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#0d2433]/65">Amount Due</span>
                  <span className="font-extrabold text-[#0a74b5] tabular-nums">
                    KES {pendingMpesa.order.totalKes}
                  </span>
                </div>
              </div>

              {pendingMpesa.order.paymentStatus === 'pending' && (
                <div className="flex items-center gap-2 text-xs text-[#0d2433]/85 bg-white/80 border border-[#c3e8fb] px-3 py-2.5">
                  <Loader2
                    className="w-4 h-4 text-[#0a74b5] animate-spin shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {pendingMpesa.mode === 'daraja'
                      ? 'Waiting for Safaricom Buy Goods Till PIN confirmation...'
                      : 'Ready for Sandbox Buy Goods Till PIN confirmation test below.'}
                  </span>
                </div>
              )}

              {pendingMpesa.statusError && (
                <p
                  data-testid="mpesa-status-error"
                  className="text-xs font-semibold text-[#991b1b] bg-[#fee2e2]/70 border border-[#fecaca] px-3 py-2"
                  role="alert"
                >
                  {pendingMpesa.statusError}
                </p>
              )}

              {pendingMpesa.mode === 'sandbox_preview' &&
                pendingMpesa.order.paymentStatus === 'pending' && (
                  <div className="bg-white border border-[#c3e8fb] p-3 space-y-2.5">
                    <p className="text-[11px] leading-relaxed text-[#0d2433]/75">
                      Safaricom Daraja credentials are not set in environment variables yet. Test the Buy Goods Till flow below or add <code className="font-mono text-[10px]">MPESA_CONSUMER_KEY</code>, <code className="font-mono text-[10px]">MPESA_CONSUMER_SECRET</code>, <code className="font-mono text-[10px]">MPESA_SHORTCODE</code>, <code className="font-mono text-[10px]">MPESA_TILL_NUMBER</code>, and <code className="font-mono text-[10px]">MPESA_PASSKEY</code> to trigger live Pay-to-Till prompts.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={mpesaActionLoading}
                        data-testid="mpesa-sandbox-confirm"
                        onClick={() => handleSandboxDecision('confirm')}
                        className="min-h-[42px] bg-[#16a34a] hover:bg-[#15803d] disabled:opacity-60 text-white text-[11px] font-bold uppercase tracking-wider px-3 py-2 cursor-pointer transition-colors"
                      >
                        Confirm PIN (Sandbox)
                      </button>
                      <button
                        type="button"
                        disabled={mpesaActionLoading}
                        data-testid="mpesa-sandbox-cancel"
                        onClick={() => handleSandboxDecision('cancel')}
                        className="min-h-[42px] bg-white hover:bg-[#fee2e2] disabled:opacity-60 text-[#991b1b] border border-[#fecaca] text-[11px] font-bold uppercase tracking-wider px-3 py-2 cursor-pointer transition-colors"
                      >
                        Cancel Prompt
                      </button>
                    </div>
                  </div>
                )}

              <div className="space-y-2 pt-1">
                {pendingMpesa.order.paymentStatus === 'pending' ? (
                  <button
                    type="button"
                    disabled={mpesaActionLoading}
                    data-testid="mpesa-check-status-btn"
                    onClick={() =>
                      checkMpesaPaymentStatus(
                        pendingMpesa.order.orderNumber,
                        pendingMpesa.lookupToken,
                        true
                      )
                    }
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-[#0d2433] hover:bg-[#0a74b5] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider px-4 py-3 cursor-pointer transition-colors"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${mpesaActionLoading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Check M-Pesa Payment Status</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPendingMpesa(null)}
                    data-testid="mpesa-retry-btn"
                    className="w-full min-h-[44px] bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-bold uppercase tracking-wider px-4 py-3 cursor-pointer transition-colors"
                  >
                    Retry M-Pesa or Switch Payment
                  </button>
                )}

                {pendingMpesa.order.paymentStatus === 'pending' && (
                  <button
                    type="button"
                    onClick={() => setPendingMpesa(null)}
                    className="w-full min-h-[42px] bg-white border border-[#c3e8fb] text-[#0d2433] hover:bg-[#dff1fb] text-xs font-bold uppercase tracking-wider px-4 py-2.5 cursor-pointer transition-colors"
                  >
                    Back to Checkout Details
                  </button>
                )}
              </div>
            </div>
          ) : summary.detailedItems.length === 0 ? (
            <div className="py-8 space-y-6">
              <div className="text-center space-y-4">
                <div className="w-16 h-16 mx-auto bg-[#eef8fe] flex items-center justify-center text-[#0a74b5]">
                  <ShoppingBag className="w-7 h-7" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0d2433]">
                    Your dairy basket is empty
                  </h3>
                  <p className="text-xs text-[#0d2433]/75 mt-1">
                    Explore fresh Relish yoghurts and 90-day Limuru Fresh milk.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoShop();
                  }}
                  className="btn-shine inline-flex items-center justify-center bg-[#0d2433] text-white text-xs font-bold uppercase tracking-wider px-6 py-3.5 cursor-pointer"
                >
                  Browse shop
                </button>
              </div>

              {/* Persisted Order Lookup */}
              <form
                onSubmit={handleOrderLookup}
                className="bg-[#eef8fe] border border-[#c3e8fb] p-4 space-y-2.5"
              >
                <label
                  htmlFor="order-lookup-code"
                  className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]"
                >
                  Retrieve Saved Order
                </label>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      id="order-lookup-code"
                      type="text"
                      maxLength={16}
                      value={lookupCode}
                      onChange={(e) => setLookupCode(e.target.value)}
                      placeholder="e.g. LDF-12345678"
                      className="flex-1 bg-white border border-[#c3e8fb] px-3 py-2 text-xs text-[#0d2433] uppercase focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                    />
                    <button
                      type="submit"
                      disabled={lookupLoading}
                      className="inline-flex items-center gap-1.5 bg-[#0d2433] hover:bg-[#0a74b5] text-white px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                    >
                      <Search className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lookupLoading ? '...' : 'Find'}</span>
                    </button>
                  </div>
                  {!hasBrowserTokenForCode && (
                    <div>
                      <label htmlFor="order-lookup-phone" className="sr-only">
                        Verification M-Pesa Phone Number
                      </label>
                      <input
                        id="order-lookup-phone"
                        type="tel"
                        maxLength={32}
                        value={lookupPhone}
                        onChange={(e) => setLookupPhone(e.target.value)}
                        placeholder="M-Pesa phone used at checkout (e.g. 0713833814)"
                        className="w-full bg-white border border-[#c3e8fb] px-3 py-2 text-xs text-[#0d2433] focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      />
                    </div>
                  )}
                </div>
                {lookupError && (
                  <p className="text-xs text-[#991b1b]" role="alert">
                    {lookupError}
                  </p>
                )}
              </form>
            </div>
          ) : (
            <>
              {/* Item List */}
              <div className="space-y-4">
                {summary.detailedItems.map(({ product, quantity, lineTotalKes }) => {
                  const trayPieceCount = getTrayPieceCount(product.size);
                  const trayHint = getTrayProgressHint(product.size, quantity);
                  const isFullTray = trayPieceCount !== null && quantity >= trayPieceCount;
                  const fullTrays = trayPieceCount !== null ? Math.floor(quantity / trayPieceCount) : 0;
                  const trayRemainder = trayPieceCount !== null ? quantity % trayPieceCount : 0;
                  const isManualAdjusted = Boolean(manuallyAdjustedIds[product.id]);

                  return (
                    <div
                      key={product.id}
                      data-testid={`cart-row-${product.id}`}
                      className="flex gap-4 pb-4 border-b border-[#eef8fe]"
                    >
                      <div className="w-18 h-20 shrink-0 border border-[#c3e8fb] overflow-hidden">
                        <ProductStudioVisual
                          src={product.image}
                          alt={product.name}
                          className="w-full h-full p-0.5"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[#0d2433] truncate">
                              {product.name}
                            </h3>
                            <div className="text-xs text-[#0a74b5] font-medium">
                              {product.size} · KES {product.priceKes} each
                            </div>
                            {trayPieceCount !== null && (
                              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-bold bg-[#eef8fe] text-[#0a74b5] border border-[#c3e8fb] px-1.5 py-0.5">
                                  1 Tray = {trayPieceCount} pcs
                                </span>
                                {isFullTray && (
                                  <span className="text-[10px] font-extrabold bg-[#27a8ec]/20 text-[#0a74b5] border border-[#27a8ec]/40 px-1.5 py-0.5">
                                    {fullTrays} Tray{fullTrays > 1 ? 's' : ''}
                                    {trayRemainder > 0 ? ` + ${trayRemainder} pcs` : ''}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(product.id)}
                            aria-label={`Remove ${product.name} ${product.size}`}
                            className="text-[#0d2433]/45 hover:text-[#991b1b] p-1 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <div className="inline-flex items-center bg-[#eef8fe] border border-[#c3e8fb]">
                              <button
                                type="button"
                                onClick={() => {
                                  markManualAdjust(product.id);
                                  onUpdateQty(product.id, -1);
                                  setDraftQtyStrings((prev) => {
                                    const next = { ...prev };
                                    delete next[product.id];
                                    return next;
                                  });
                                }}
                                aria-label={`Decrease quantity of ${product.name}`}
                                className="w-7 h-7 inline-flex items-center justify-center hover:bg-[#dff1fb] text-[#0d2433] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={500}
                                inputMode="numeric"
                                aria-label={`Manual quantity for ${product.name} ${product.size}`}
                                data-testid={`cart-qty-input-${product.id}`}
                                value={draftQtyStrings[product.id] ?? String(quantity)}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  markManualAdjust(product.id);
                                  setDraftQtyStrings((prev) => ({ ...prev, [product.id]: raw }));
                                  const parsed = parseInt(raw, 10);
                                  if (!Number.isNaN(parsed) && parsed >= 1) {
                                    if (onSetQty) {
                                      onSetQty(product.id, parsed);
                                    } else {
                                      onUpdateQty(product.id, parsed - quantity);
                                    }
                                  }
                                }}
                                onBlur={() => {
                                  setDraftQtyStrings((prev) => {
                                    const next = { ...prev };
                                    delete next[product.id];
                                    return next;
                                  });
                                }}
                                className="w-11 h-7 text-center text-xs font-bold tabular-nums bg-white border-x border-[#c3e8fb] text-[#0d2433] focus:outline-none focus:ring-1 focus:ring-[#27a8ec]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  markManualAdjust(product.id);
                                  onUpdateQty(product.id, 1);
                                  setDraftQtyStrings((prev) => {
                                    const next = { ...prev };
                                    delete next[product.id];
                                    return next;
                                  });
                                }}
                                aria-label={`Increase quantity of ${product.name}`}
                                className="w-7 h-7 inline-flex items-center justify-center hover:bg-[#dff1fb] text-[#0d2433] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            {trayPieceCount !== null && (
                              <button
                                type="button"
                                onClick={() => {
                                  markManualAdjust(product.id);
                                  onUpdateQty(product.id, trayPieceCount);
                                }}
                                title={`Add 1 full tray (${trayPieceCount} pcs) of ${product.name}`}
                                className="inline-flex items-center gap-1 bg-white hover:bg-[#dff1fb] text-[#0a74b5] border border-[#c3e8fb] px-2 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                              >
                                <Boxes className="w-3 h-3" />
                                <span>+1 Tray ({trayPieceCount})</span>
                              </button>
                            )}
                          </div>

                          <span className="text-sm font-extrabold text-[#0d2433] tabular-nums">
                            KES {lineTotalKes}
                          </span>
                        </div>

                        {/* Tray-friendly progress hint when manually adjusted or partial tray */}
                        {trayHint && (isManualAdjusted || !trayHint.isExactFullTray) && (
                          <div
                            data-testid={`tray-hint-${product.id}`}
                            role="status"
                            className={`mt-2 px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2 border ${
                              trayHint.isExactFullTray
                                ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]'
                                : 'bg-[#eef8fe] border-[#8fd5f7] text-[#0d2433]'
                            }`}
                          >
                            <span className="font-semibold leading-snug">
                              {trayHint.hintText}
                            </span>
                            {!trayHint.isExactFullTray && (
                              <button
                                type="button"
                                data-testid={`complete-tray-btn-${product.id}`}
                                onClick={() => {
                                  markManualAdjust(product.id);
                                  onUpdateQty(product.id, trayHint.itemsToCompleteTray);
                                  setDraftQtyStrings((prev) => {
                                    const next = { ...prev };
                                    delete next[product.id];
                                    return next;
                                  });
                                }}
                                className="shrink-0 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-[10px] font-bold uppercase tracking-wider px-2 py-1 cursor-pointer transition-colors"
                              >
                                +{trayHint.itemsToCompleteTray} Finish Tray
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Delivery Zone & Window Selection */}
              <div className="bg-[#eef8fe]/75 border border-[#c3e8fb] p-4 space-y-3.5">
                <div>
                  <label
                    htmlFor="delivery-zone-select"
                    className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5] mb-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delivery Zone</span>
                  </label>
                  <select
                    id="delivery-zone-select"
                    data-testid="delivery-zone-select"
                    value={selectedZone.id}
                    onChange={(e) => {
                      const nextZone = e.target.value as DeliveryZoneId;
                      setForm((prev) => ({
                        ...prev,
                        deliveryZoneId: nextZone,
                      }));
                      saveDeliveryPrefs({ zoneId: nextZone });
                      onDeliveryPrefsChange?.(nextZone, selectedWindow.id);
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#c3e8fb] text-[#0d2433] focus:outline-none focus:ring-2 focus:ring-[#27a8ec] cursor-pointer"
                  >
                    {liveZones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.label} · KES {zone.feeKes}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Delivery Window Selector */}
                <div>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5] mb-1.5">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Selected Delivery Window</span>
                  </label>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                    role="radiogroup"
                    aria-label="Delivery Arrival Window"
                  >
                    {DELIVERY_WINDOWS.map((win) => {
                      const isSelected = form.deliveryWindowId === win.id;
                      return (
                        <button
                          key={win.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          data-testid={`delivery-window-${win.id}`}
                          onClick={() => {
                            setForm((prev) => ({
                              ...prev,
                              deliveryWindowId: win.id,
                            }));
                            saveDeliveryPrefs({ windowId: win.id });
                            onDeliveryPrefsChange?.(selectedZone.id, win.id);
                          }}
                          className={`p-2 text-left border transition-all cursor-pointer flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#27a8ec] ${
                            isSelected
                              ? 'bg-[#0d2433] border-[#0d2433] text-white shadow-sm'
                              : 'bg-white border-[#c3e8fb] text-[#0d2433] hover:bg-[#dff1fb]'
                          }`}
                        >
                          <div className="text-[11px] font-extrabold uppercase tracking-wider truncate">
                            {win.label.replace(' Route', '').replace(' Express', '')}
                          </div>
                          <div
                            className={`text-[10px] font-semibold truncate mt-1 ${
                              isSelected ? 'text-[#8fd5f7]' : 'text-[#0a74b5]'
                            }`}
                          >
                            {win.timeRange}
                          </div>
                          <div
                            className={`text-[9.5px] truncate mt-0.5 ${
                              isSelected ? 'text-white/85' : 'text-[#1b394d]'
                            }`}
                          >
                            {win.cutoffTime}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Delivery Cadence Toggle (One-time vs Repeat Weekly) */}
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5] mb-1.5">
                    Delivery Schedule
                  </span>
                  <div className="grid grid-cols-2 gap-2" role="group" aria-label="Delivery schedule">
                    <button
                      type="button"
                      aria-pressed={(form.orderFrequency ?? 'one-time') === 'one-time'}
                      onClick={() =>
                        setForm((prev) => ({ ...prev, orderFrequency: 'one-time' }))
                      }
                      className={`min-h-[38px] px-3 py-2 text-xs font-bold border transition-colors cursor-pointer ${
                        (form.orderFrequency ?? 'one-time') === 'one-time'
                          ? 'bg-[#0d2433] border-[#0d2433] text-white'
                          : 'bg-white border-[#c3e8fb] text-[#0d2433] hover:bg-[#dff1fb]'
                      }`}
                    >
                      One-time dispatch
                    </button>
                    <button
                      type="button"
                      aria-pressed={form.orderFrequency === 'weekly'}
                      onClick={() =>
                        setForm((prev) => ({ ...prev, orderFrequency: 'weekly' }))
                      }
                      className={`min-h-[38px] px-3 py-2 text-xs font-bold border transition-colors cursor-pointer ${
                        form.orderFrequency === 'weekly'
                          ? 'bg-[#0d2433] border-[#0d2433] text-white'
                          : 'bg-white border-[#c3e8fb] text-[#0d2433] hover:bg-[#dff1fb]'
                      }`}
                    >
                      Repeat weekly van drop
                    </button>
                  </div>
                </div>

                {/* Visual Real-Time Delivery Status Indicator */}
                <VisualDeliveryStatusIndicator
                  zone={selectedZone}
                  windowOpt={selectedWindow}
                  stage="confirmed"
                />

                <div className="flex items-center justify-between gap-2 text-xs text-[#1b394d] pt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-[#0a74b5]" aria-hidden="true" />
                    <span>{selectedZone.eta}</span>
                  </span>
                  <span className="font-semibold text-[#0a74b5]">
                    Free ≥ KES {selectedZone.freeOverKes}
                  </span>
                </div>
              </div>

              {/* Promo Code Input */}
              <div className="bg-white border border-[#c3e8fb] p-3.5 space-y-2">
                <label
                  htmlFor="cart-promo-input"
                  className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]"
                >
                  <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Promo / Deal Code (optional)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="cart-promo-input"
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="e.g. FRESH10"
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono font-bold uppercase border border-[#c3e8fb] bg-[#f7fbff] text-[#0d2433] focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                  />
                  {appliedPromo ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPromo(null);
                        setPromoInput('');
                        setPromoError('');
                      }}
                      className="px-3 py-2 text-xs font-bold border border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100 cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={promoLoading}
                      data-testid="apply-promo-btn"
                      onClick={() => void handleApplyPromo()}
                      className="px-4 py-2 text-xs font-extrabold uppercase tracking-wider bg-[#0d2433] hover:bg-[#0a74b5] text-white disabled:opacity-60 cursor-pointer shrink-0"
                    >
                      {promoLoading ? 'Checking...' : 'Apply'}
                    </button>
                  )}
                </div>
                {appliedPromo && (
                  <p className="text-[11px] font-semibold text-[#15803d]">
                    {appliedPromo.message} (-KES {summary.discountKes})
                  </p>
                )}
                {promoError && (
                  <p className="text-[11px] font-semibold text-[#991b1b]" role="alert">
                    {promoError}
                  </p>
                )}
              </div>

              {/* Totals Breakdown */}
              <div className="bg-[#eef8fe] p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#1b394d]">Subtotal</span>
                  <span className="font-bold tabular-nums">
                    KES {summary.subtotalKes}
                  </span>
                </div>
                {summary.discountKes > 0 && (
                  <div className="flex justify-between text-[#15803d]">
                    <span>Promo Discount{appliedPromo?.code ? ` (${appliedPromo.code})` : ''}</span>
                    <span data-testid="cart-discount-kes" className="font-bold tabular-nums">
                      - KES {summary.discountKes}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#1b394d]">
                    Delivery ({selectedZone.region})
                  </span>
                  <span
                    data-testid="cart-delivery-fee"
                    className="font-bold tabular-nums text-[#0a74b5]"
                  >
                    {summary.deliveryFeeKes === 0
                      ? 'FREE'
                      : `KES ${summary.deliveryFeeKes}`}
                  </span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-[#0d2433] pt-2 border-t border-[#c3e8fb]">
                  <span>Total</span>
                  <span data-testid="cart-total-kes" className="tabular-nums">
                    KES {summary.totalKes}
                  </span>
                </div>
              </div>

              {/* Email Sign-In Gate OR Unlocked Checkout Form */}
              <div className="space-y-4 pt-2">
                <EmailSignInPanel
                  authUser={authUser}
                  onSignedIn={onSignedIn}
                  onSignOut={onSignOut}
                  heading="Sign in via email to complete your order"
                  subtitle="Enter your email address to verify your identity cleanly before scheduling dispatch."
                />

                {authUser ? (
                  <form
                    onSubmit={handleCheckoutSubmit}
                    noValidate
                    className="space-y-4"
                  >
                    <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#0d2433]">
                      Delivery &amp; Payment Details
                    </h3>

                    <div>
                      <label
                        htmlFor="checkout-name"
                        className="block text-xs font-semibold text-[#0d2433] mb-1"
                      >
                        Full Name
                      </label>
                      <input
                        id="checkout-name"
                        type="text"
                        maxLength={120}
                        autoComplete="name"
                        value={form.fullName}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, fullName: e.target.value }))
                        }
                        placeholder="e.g. Wanjiku Kamau"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#eef8fe]/55 border border-[#c3e8fb] text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      />
                      {errors.fullName && (
                        <p className="text-xs text-[#991b1b] mt-1" role="alert">
                          {errors.fullName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-phone"
                        className="block text-xs font-semibold text-[#0d2433] mb-1"
                      >
                        {form.paymentMethod === 'mpesa'
                          ? 'Your M-Pesa Mobile Number (For Till Prompt)'
                          : 'Contact Mobile Number'}
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        inputMode="tel"
                        maxLength={32}
                        autoComplete="tel"
                        value={form.phone}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, phone: e.target.value }))
                        }
                        placeholder="0713833814"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#eef8fe]/55 border border-[#c3e8fb] text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      />
                      {form.paymentMethod === 'mpesa' && !errors.phone && (
                        <p className="text-[11px] text-[#0a74b5] mt-1">
                          Receives an automated Buy Goods Till STK prompt — pays Limuru Dairy Till directly.
                        </p>
                      )}
                      {errors.phone && (
                        <p className="text-xs text-[#991b1b] mt-1" role="alert">
                          {errors.phone}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-address"
                        className="block text-xs font-semibold text-[#0d2433] mb-1"
                      >
                        Delivery Estate / Street
                      </label>
                      <input
                        id="checkout-address"
                        type="text"
                        maxLength={240}
                        autoComplete="street-address"
                        value={form.address}
                        onChange={(e) => {
                          const nextAddress = e.target.value;
                          setForm((prev) => ({ ...prev, address: nextAddress }));
                          saveDeliveryPrefs({ address: nextAddress });
                        }}
                        placeholder="Estate, road or building landmark"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#eef8fe]/55 border border-[#c3e8fb] text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      />
                      {errors.address && (
                        <p className="text-xs text-[#991b1b] mt-1" role="alert">
                          {errors.address}
                        </p>
                      )}
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-[#0d2433] mb-1.5">
                        Payment Method
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          data-testid="payment-method-mpesa-till"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, paymentMethod: 'mpesa' }))
                          }
                          className={`min-h-[44px] py-2.5 px-3 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                            form.paymentMethod === 'mpesa'
                              ? 'bg-[#0d2433] text-white'
                              : 'bg-[#eef8fe] text-[#0d2433] hover:bg-[#dff1fb]'
                          }`}
                        >
                          M-Pesa Pay to Till
                        </button>
                        <button
                          type="button"
                          data-testid="payment-method-cash"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, paymentMethod: 'cash' }))
                          }
                          className={`min-h-[44px] py-2.5 px-3 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                            form.paymentMethod === 'cash'
                              ? 'bg-[#0d2433] text-white'
                              : 'bg-[#eef8fe] text-[#0d2433] hover:bg-[#dff1fb]'
                          }`}
                        >
                          Cash on delivery
                        </button>
                      </div>

                      {form.paymentMethod === 'mpesa' && (
                        <div
                          data-testid="mpesa-till-automation-info"
                          className="mt-2.5 bg-[#eef8fe] border border-[#c3e8fb] p-3 text-xs text-[#0d2433] space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-bold text-[#0a74b5]">
                              <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Automated Buy Goods Till</span>
                            </span>
                            {mpesaConfig.tillNumber && (
                              <span className="font-mono text-[11px] font-bold bg-white border border-[#c3e8fb] px-2 py-0.5 text-[#0d2433] tabular-nums">
                                Till {mpesaConfig.tillNumber}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] leading-relaxed text-[#0d2433]/80">
                            No manual number sending — checkout automatically triggers a Lipa na M-Pesa Buy Goods prompt on your phone and confirms on PIN entry.
                          </p>
                        </div>
                      )}
                    </div>

                    {submitError && (
                      <p className="text-xs font-semibold text-[#991b1b]" role="alert">
                        {submitError}
                      </p>
                    )}

                    <div className="space-y-2.5 pt-2">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        data-testid="place-order-submit-btn"
                        className="btn-shine w-full min-h-[46px] bg-[#0a74b5] hover:bg-[#0d2433] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider py-3.5 px-4 transition-colors cursor-pointer"
                      >
                        {isSubmitting
                          ? form.paymentMethod === 'mpesa'
                            ? 'Sending Pay-to-Till Prompt...'
                            : 'Saving Order...'
                          : form.paymentMethod === 'mpesa'
                            ? `Pay KES ${summary.totalKes} via M-Pesa Till`
                            : `Place Order · KES ${summary.totalKes}`}
                      </button>

                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold uppercase tracking-wider py-3.5 px-4 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Order on WhatsApp</span>
                      </a>

                      <p className="text-xs leading-relaxed text-[#1b394d] text-center pt-1">
                        24h Cold-Chain Guarantee: Any spoiled or damaged pack delivered above 4°C is replaced or refunded on our next dispatch van.
                      </p>
                    </div>
                  </form>
                ) : (
                  <p className="text-xs text-[#1b394d] text-center">
                    Delivery address, M-Pesa / Cash checkout, and WhatsApp dispatch unlock immediately after email verification above.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
