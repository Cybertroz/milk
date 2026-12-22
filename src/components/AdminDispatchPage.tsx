import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  FileText,
  History,
  KeyRound,
  MessageCircle,
  PackageCheck,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import type {
  AdminRole,
  AuthUser,
  OrderReceipt,
  PageRoute,
  SalesRosterMember,
  SiteEditableContent,
} from '../types/dairy';
import { useSiteContent } from '../context/SiteContentContext';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  subscribeAllOrdersForAdminFromFirestore,
  updateOrderDispatchStatusInFirestore,
} from '../lib/firebase';
import { buildApiHeaders, resolveApiUrl } from '../utils/wpConfig';
import { getCmdRoutePath } from '../utils/routing';
import { downloadCsvFile } from '../utils/csvExport';
import {
  buildPrintableDeliveryNoteHtml,
  buildPrintableOrderInvoiceHtml,
  buildPrintablePickListHtml,
  printHtmlViaIframe,
} from '../utils/printDispatch';
import {
  buildSalesAssignmentWhatsAppUrl,
  getAdminRoleLabel,
} from '../utils/whatsappDispatch';
import { CpanelIntegrationsPanel } from './CpanelIntegrationsPanel';
import { CpanelAuditLogPanel } from './CpanelAuditLogPanel';
import { CpanelStaffPanel } from './CpanelStaffPanel';
import { CpanelPaymentsPanel } from './CpanelPaymentsPanel';
import { CpanelWhatsAppDeliveryDesk } from './CpanelWhatsAppDeliveryDesk';
import { CpanelModulesPanel } from './CpanelModulesPanel';
import { CpanelWholesalePanel } from './CpanelWholesalePanel';
import { CpanelDeliveryPanel } from './CpanelDeliveryPanel';
import { CpanelPromosPanel } from './CpanelPromosPanel';
import { AdminLoginPage } from './AdminLoginPage';
import {
  AdminPasscodeChallengeModal,
  normalizeAdminRole,
  type AuthenticatedAdminResult,
  type ChallengeModalStep,
} from './AdminPasscodeChallengeModal';

interface AdminDispatchPageProps {
  authUser: AuthUser | null;
  sessionToken?: string | null;
  initialAdminSession?: AuthenticatedAdminResult | null;
  onSessionChange?: (session: AuthenticatedAdminResult | null) => void;
  onEmailSessionUpdated?: (user: AuthUser, token?: string) => void;
  onNavigate: (page: PageRoute) => void;
}

type CpanelTab =
  | 'orders'
  | 'dispatched'
  | 'payments'
  | 'whatsapp-delivery'
  | 'modules'
  | 'wholesale'
  | 'delivery'
  | 'promos'
  | 'staff'
  | 'integrations'
  | 'audit';

function defaultTabForRole(role: AdminRole): CpanelTab {
  return role === 'sales' ? 'whatsapp-delivery' : 'orders';
}

function isTabAllowedForRole(tab: CpanelTab, role: AdminRole): boolean {
  if (role === 'sales') {
    return tab === 'whatsapp-delivery' || tab === 'staff';
  }
  if (role === 'owner') {
    return true;
  }
  return (
    tab === 'orders' ||
    tab === 'dispatched' ||
    tab === 'payments' ||
    tab === 'whatsapp-delivery' ||
    tab === 'staff'
  );
}

export function AdminDispatchPage({
  authUser,
  sessionToken = null,
  initialAdminSession = null,
  onSessionChange,
  onEmailSessionUpdated,
  onNavigate,
}: AdminDispatchPageProps) {
  const [adminToken, setAdminToken] = useState<string | null>(
    initialAdminSession?.adminToken || null
  );
  const [adminRole, setAdminRole] = useState<AdminRole>(
    normalizeAdminRole(initialAdminSession?.role)
  );
  const [emailAdminUnlocked, setEmailAdminUnlocked] = useState(
    Boolean(initialAdminSession && !initialAdminSession.adminToken)
  );
  const [unlockedActor, setUnlockedActor] = useState<string>(
    initialAdminSession?.actor || ''
  );
  const [needsSetup, setNeedsSetup] = useState(false);
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [challengeModalOpen, setChallengeModalOpen] = useState(false);
  const [challengeModalStep, setChallengeModalStep] =
    useState<ChallengeModalStep>('passcode');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [cmdLinkCopied, setCmdLinkCopied] = useState(false);
  const { siteContent, saveSiteContent } = useSiteContent();
  const [firestoreOrders, setFirestoreOrders] = useState<OrderReceipt[]>([]);
  const [cmsDraft, setCmsDraft] = useState<SiteEditableContent>(siteContent);
  const [isCmsDirty, setIsCmsDirty] = useState(false);
  const [savingCms, setSavingCms] = useState(false);
  const [imagePickerOpen, setImagePickerOpen] = useState(false);
  const [imagePickerCallback, setImagePickerCallback] = useState<((url: string) => void) | null>(null);

  useEffect(() => {
    if (!isCmsDirty) {
      setCmsDraft(siteContent);
    }
  }, [siteContent, isCmsDirty]);

  const handleCommitCms = async (next: SiteEditableContent, msg = 'Site content saved successfully.') => {
    setSavingCms(true);
    try {
      const res = await saveSiteContent(next, { adminToken, sessionToken });
      if (res.ok) {
        setCmsDraft(res.content || next);
        setIsCmsDirty(false);
        setSuccessMsg(msg);
        setError('');
        return true;
      } else {
        setError(res.error || 'Could not save site content.');
        return false;
      }
    } finally {
      setSavingCms(false);
    }
  };

  const [activeTab, setActiveTab] = useState<CpanelTab>(() =>
    defaultTabForRole(normalizeAdminRole(initialAdminSession?.role))
  );
  const [orderSearch, setOrderSearch] = useState('');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [notesByOrder, setNotesByOrder] = useState<Record<string, string>>({});
  const [lastWhatsappAssignLink, setLastWhatsappAssignLink] = useState<{
    orderNumber: string;
    salesName: string;
    url: string;
  } | null>(null);

  const [overview, setOverview] = useState<{
    orders: OrderReceipt[];
    salesRoster?: SalesRosterMember[];
  } | null>(null);

  const currentUserEmail = (authUser?.email || auth.currentUser?.email || '')
    .trim()
    .toLowerCase();
  const isSoloAdminEmail = currentUserEmail === BOOTSTRAPPED_ADMIN_EMAIL;
  const isUnlocked = Boolean(adminToken || emailAdminUnlocked);
  const isOwner = adminRole === 'owner';
  const canManageOrders = adminRole !== 'sales';

  const buildAdminFetchHeaders = useCallback(
    (extra: Record<string, string> = {}) => {
      const headers: Record<string, string> = { ...extra };
      if (adminToken) headers['x-admin-token'] = adminToken;
      if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;
      return buildApiHeaders(headers);
    },
    [adminToken, sessionToken]
  );

  const fetchOverview = useCallback(
    async (explicitToken?: string | null) => {
      try {
        const headers: Record<string, string> = {};
        if (explicitToken ?? adminToken) {
          headers['x-admin-token'] = (explicitToken ?? adminToken)!;
        }
        if (sessionToken) {
          headers['Authorization'] = `Bearer ${sessionToken}`;
        }
        const res = await fetch(resolveApiUrl('/api/admin/overview'), {
          credentials: 'same-origin',
          headers: buildApiHeaders(headers),
        });
        if (!res.ok) {
          if (res.status === 403) {
            setAdminToken(null);
            setEmailAdminUnlocked(false);
          }
          return;
        }
        const data = await res.json();
        setOverview({
          orders: Array.isArray(data.orders) ? data.orders : [],
          salesRoster: Array.isArray(data.salesRoster) ? data.salesRoster : [],
        });
      } catch {
        // non-fatal background refresh error
      }
    },
    [adminToken, sessionToken]
  );

  const checkAdminStatus = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (adminToken) headers['x-admin-token'] = adminToken;
      if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;
      const res = await fetch(resolveApiUrl('/api/admin/status'), {
        credentials: 'same-origin',
        headers: buildApiHeaders(headers),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        authenticated?: boolean;
        actor?: string;
        role?: AdminRole;
        needsSetup?: boolean;
        totpEnabled?: boolean;
      };
      setNeedsSetup(Boolean(data.needsSetup));
      setTotpEnabled(Boolean(data.totpEnabled));
      if (data.authenticated) {
        const nextRole = normalizeAdminRole(data.role);
        const nextActor = data.actor || 'authorized-admin';
        setAdminRole(nextRole);
        if (!adminToken) {
          setEmailAdminUnlocked(true);
        }
        setUnlockedActor(nextActor);
        setActiveTab((prev) =>
          isTabAllowedForRole(prev, nextRole) ? prev : defaultTabForRole(nextRole)
        );
        onSessionChange?.({
          adminToken: adminToken || '',
          actor: nextActor,
          role: nextRole,
        });
      } else {
        setEmailAdminUnlocked(false);
        setUnlockedActor('');
        if (!adminToken) {
          onSessionChange?.(null);
        }
      }
    } catch {
      // ignore network error during background status check
    }
  }, [sessionToken, adminToken, onSessionChange]);

  useEffect(() => {
    void checkAdminStatus();
  }, [checkAdminStatus, authUser?.email]);

  useEffect(() => {
    if (isUnlocked) {
      void fetchOverview(adminToken);
    }
  }, [isUnlocked, adminToken, fetchOverview]);

  // Only primary owner Google session subscribes directly to Firestore mirror; server overview handles scoped sales isolation
  useEffect(() => {
    if (!isSoloAdminEmail || !isOwner || !auth.currentUser?.emailVerified) return;
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = subscribeAllOrdersForAdminFromFirestore((orders) => {
        setFirestoreOrders(orders);
      });
    } catch {
      // Non-fatal if Firestore rules are unconfigured
    }
    return () => {
      unsubscribe?.();
    };
  }, [isSoloAdminEmail, isOwner, authUser?.email]);

  const mergedOrders = useMemo(() => {
    if (adminRole === 'sales') {
      return overview?.orders ?? [];
    }
    const byOrderNum = new Map<string, OrderReceipt>();
    for (const ord of firestoreOrders) {
      byOrderNum.set(ord.orderNumber, ord);
    }
    for (const ord of overview?.orders ?? []) {
      byOrderNum.set(ord.orderNumber, ord);
    }
    return Array.from(byOrderNum.values());
  }, [overview?.orders, firestoreOrders, adminRole]);

  const salesRoster = useMemo(() => overview?.salesRoster ?? [], [overview?.salesRoster]);

  const incomingAndPackingOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return mergedOrders.filter((o) => {
      if (o.status === 'dispatched' || o.status === 'delivered') return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        (o.assignedSalesName || '').toLowerCase().includes(q)
      );
    });
  }, [mergedOrders, orderSearch]);

  const dispatchedOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return mergedOrders.filter((o) => {
      if (o.status !== 'dispatched' && o.status !== 'delivered') return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        (o.assignedSalesName || '').toLowerCase().includes(q)
      );
    });
  }, [mergedOrders, orderSearch]);

  const paidOrdersCount = useMemo(
    () => mergedOrders.filter((o) => o.paymentStatus === 'paid').length,
    [mergedOrders]
  );

  const handleOrderStatusUpdate = async (
    orderNumber: string,
    status: NonNullable<OrderReceipt['status']>,
    trackingNotes?: string
  ) => {
    if (!isUnlocked) return;
    setError('');
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/orders/${orderNumber}/status`), {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: buildAdminFetchHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          status,
          ...(trackingNotes !== undefined ? { trackingNotes } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        notificationEvents?: Array<{ channel: string; status: string }>;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || `Could not update order #${orderNumber}.`);
        return;
      }
      const sentChannels = (data.notificationEvents ?? [])
        .filter((ev) => ev.status === 'sent')
        .map((ev) => ev.channel.toUpperCase());
      setSuccessMsg(
        sentChannels.length > 0
          ? `Order #${orderNumber} updated to "${status}". Alert sent via ${sentChannels.join(' & ')}.`
          : `Order #${orderNumber} updated to "${status}".`
      );
      if (auth.currentUser?.emailVerified && isOwner) {
        void updateOrderDispatchStatusInFirestore(orderNumber, status).catch(() => {});
      }
      void fetchOverview(adminToken);
    } catch {
      setError('Network error updating order status.');
    }
  };

  const handleAssignOrderToSales = async (
    orderNumber: string,
    salesUserId: string | null,
    trackingNotes?: string
  ) => {
    if (!isUnlocked) return;
    setError('');
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/orders/${orderNumber}/assign`), {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: buildAdminFetchHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          salesUserId,
          ...(trackingNotes !== undefined ? { trackingNotes } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        order?: OrderReceipt;
        whatsappAssignUrl?: string | null;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setError(data.error || `Could not assign order #${orderNumber}.`);
        return;
      }
      if (data.order.assignedSalesName && data.whatsappAssignUrl) {
        setLastWhatsappAssignLink({
          orderNumber,
          salesName: data.order.assignedSalesName,
          url: data.whatsappAssignUrl,
        });
        setSuccessMsg(
          `Assigned #${orderNumber} to salesperson ${data.order.assignedSalesName} for WhatsApp delivery.`
        );
      } else {
        setLastWhatsappAssignLink(null);
        setSuccessMsg(
          salesUserId === null
            ? `Unassigned salesperson from #${orderNumber}.`
            : `Updated tracking note on #${orderNumber}.`
        );
      }
      void fetchOverview(adminToken);
    } catch {
      setError('Network error assigning order.');
    }
  };

  const handleDeleteOrder = async (orderNumber: string) => {
    if (!isUnlocked) return;
    setError('');
    try {
      const res = await fetch(
        resolveApiUrl(`/api/admin/orders/${encodeURIComponent(orderNumber)}`),
        {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: buildAdminFetchHeaders(),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Unable to delete order.');
        return;
      }
      setConfirmDeleteKey(null);
      setSuccessMsg(`Order #${orderNumber} permanently deleted.`);
      void fetchOverview(adminToken);
    } catch {
      setError('Network error while deleting order.');
    }
  };

  const handleExternalAuthSuccess = useCallback(
    (result: AuthenticatedAdminResult) => {
      const nextRole = normalizeAdminRole(result.role);
      if (result.adminToken) {
        setAdminToken(result.adminToken);
        setEmailAdminUnlocked(false);
      } else {
        setEmailAdminUnlocked(true);
      }
      setAdminRole(nextRole);
      setUnlockedActor(result.actor);
      setNeedsSetup(false);
      if (result.totpJustEnabled) {
        setTotpEnabled(true);
      }
      setActiveTab(defaultTabForRole(nextRole));
      setSuccessMsg(
        result.totpJustEnabled
          ? `Personal Google Authenticator 2FA enabled · Signed in as ${result.actor} (${getAdminRoleLabel(nextRole)}).`
          : `Signed in as ${result.actor} (${getAdminRoleLabel(nextRole)}).`
      );
      onSessionChange?.({ ...result, role: nextRole });
      void fetchOverview(result.adminToken || null);
      void checkAdminStatus();
    },
    [checkAdminStatus, fetchOverview, onSessionChange]
  );

  if (!isUnlocked) {
    return (
      <AdminLoginPage
        authUser={authUser}
        sessionToken={sessionToken}
        onAuthenticated={handleExternalAuthSuccess}
        onEmailSessionUpdated={onEmailSessionUpdated}
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div data-testid="admin-dispatch-page" className="animate-page-in min-h-screen bg-[#eef8fe] py-8 sm:py-10">
      <div className="site-container max-w-6xl space-y-6">
        {/* Header Bar */}
        <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#0d2433] text-[#8fd5f7] flex items-center justify-center rounded-xl shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0a74b5]">
                Orders, Dispatches &amp; Payments Console · Maziwa House
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#0d2433] mt-0.5">
                Site cPanel &amp; Dispatch Desk
              </h1>
              {unlockedActor && (
                <div className="text-xs text-[#0d2433]/70 mt-0.5 flex flex-wrap items-center gap-2">
                  <span>
                    Signed in as <strong>{unlockedActor}</strong>
                  </span>
                  <span
                    data-testid="cpanel-role-badge"
                    className={`rounded px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                      adminRole === 'owner'
                        ? 'bg-[#0a74b5] text-white'
                        : adminRole === 'sales'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-[#0d2433] text-white'
                    }`}
                  >
                    {getAdminRoleLabel(adminRole)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchOverview(adminToken)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 bg-[#eef8fe] hover:bg-[#dff1fb] text-[#0a74b5] border border-[#c3e8fb] text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              data-testid="cpanel-open-challenge-modal-btn"
              onClick={() => {
                setChallengeModalStep(!totpEnabled ? 'totp-setup' : 'passcode');
                setChallengeModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 bg-[#eef8fe] hover:bg-[#dff1fb] text-[#0a74b5] border border-[#c3e8fb] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{!totpEnabled ? 'Set Up My 2FA' : 'Switch User / 2FA'}</span>
            </button>

            <button
              type="button"
              data-testid="cpanel-copy-cmd-link-btn"
              onClick={() => {
                const liveUrl = `${window.location.origin}${getCmdRoutePath()}`;
                if (navigator.clipboard?.writeText) {
                  void navigator.clipboard.writeText(liveUrl);
                }
                setCmdLinkCopied(true);
                setSuccessMsg(`Dispatch login link copied: ${getCmdRoutePath()}`);
                window.setTimeout(() => setCmdLinkCopied(false), 2200);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 bg-white hover:bg-[#eef8fe] text-[#0a74b5] border border-[#c3e8fb] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              {cmdLinkCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{cmdLinkCopied ? 'Copied!' : 'Copy Link'}</span>
            </button>

            <button
              type="button"
              data-testid="lock-cpanel-btn"
              onClick={() => {
                setAdminToken(null);
                setAdminRole('owner');
                setEmailAdminUnlocked(false);
                setUnlockedActor('');
                setOverview(null);
                setError('');
                setSuccessMsg('');
                onSessionChange?.(null);
              }}
              className="rounded-xl px-4 py-2.5 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              Lock cPanel
            </button>

            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="rounded-xl px-4 py-2.5 bg-[#eef8fe] hover:bg-[#dff1fb] text-[#0d2433] border border-[#c3e8fb] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              ← Website
            </button>
          </div>
        </div>

        {/* Focused Summary KPIs for Orders, Dispatched Orders & Payments Made */}
        {canManageOrders && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#c3e8fb] p-4 sm:p-5 rounded-2xl shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#0a74b5]">
                Pending / Packing Orders
              </div>
              <div className="text-2xl font-black text-[#0d2433] tabular-nums mt-1">
                {incomingAndPackingOrders.length}
              </div>
            </div>
            <div className="bg-white border border-[#c3e8fb] p-4 sm:p-5 rounded-2xl shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Dispatched &amp; Delivered
              </div>
              <div className="text-2xl font-black text-[#0d2433] tabular-nums mt-1">
                {dispatchedOrders.length}
              </div>
            </div>
            <div className="bg-white border border-[#c3e8fb] p-4 sm:p-5 rounded-2xl shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#0a74b5]">
                M-Pesa Payments Made
              </div>
              <div className="text-2xl font-black text-[#0d2433] tabular-nums mt-1">
                {paidOrdersCount}
              </div>
            </div>
            <div className="bg-white border border-[#c3e8fb] p-4 sm:p-5 rounded-2xl shadow-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#0d2433]">
                Active Salespeople
              </div>
              <div className="text-2xl font-black text-[#0d2433] tabular-nums mt-1">
                {salesRoster.length}
              </div>
            </div>
          </div>
        )}

        {/* Global Status Messages */}
        {error && (
          <div
            className="bg-[#fef2f2] border border-[#fecaca] rounded-xl p-3.5 text-xs font-semibold text-[#991b1b] flex items-center gap-2"
            role="alert"
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div
            className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl p-3.5 text-xs font-semibold text-[#15803d] flex flex-wrap items-center justify-between gap-2"
            role="status"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </span>
            {lastWhatsappAssignLink && (
              <a
                href={lastWhatsappAssignLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 text-[11px] font-bold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Send #{lastWhatsappAssignLink.orderNumber} to {lastWhatsappAssignLink.salesName} on WhatsApp</span>
              </a>
            )}
          </div>
        )}

        {/* Focused cPanel Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Dispatch and payments sections"
          className="bg-white border border-[#c3e8fb] rounded-2xl p-2 shadow-sm flex flex-wrap gap-1.5"
        >
          {(
            [
              { id: 'orders', label: 'Orders Queue', icon: Truck, visible: canManageOrders },
              { id: 'dispatched', label: 'Dispatched Orders', icon: PackageCheck, visible: canManageOrders },
              { id: 'payments', label: 'Payments Made', icon: CreditCard, visible: canManageOrders },
              {
                id: 'whatsapp-delivery',
                label: adminRole === 'sales' ? 'My WhatsApp Deliveries' : 'WhatsApp Delivery Desk',
                icon: MessageCircle,
                visible: true,
              },
              { id: 'modules', label: 'Site Artifacts & Modules', icon: FileText, visible: isOwner },
              { id: 'wholesale', label: 'Products & Wholesale', icon: PackageCheck, visible: isOwner },
              { id: 'delivery', label: 'Delivery Zones & Fees', icon: Truck, visible: isOwner },
              { id: 'promos', label: 'Promo Codes', icon: KeyRound, visible: isOwner },
              {
                id: 'staff',
                label: isOwner ? 'Users & 2FA' : 'My 2FA',
                icon: Users,
                visible: true,
              },
              { id: 'integrations', label: 'M-Pesa & WhatsApp Keys', icon: KeyRound, visible: isOwner },
              { id: 'audit', label: 'Audit Log', icon: History, visible: isOwner },
            ] as const
          )
            .filter((t) => t.visible)
            .map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`cpanel-tab-${id}`}
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0d2433] text-white shadow-sm'
                      : 'bg-[#eef8fe]/70 text-[#0d2433] hover:bg-[#dff1fb]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-[#8fd5f7]' : 'text-[#0a74b5]'}`} />
                  <span>{label}</span>
                </button>
              );
            })}
        </div>

        {/* TAB 1: INCOMING & PACKING ORDERS QUEUE (Owner / Tracker / Dispatcher) */}
        {canManageOrders && activeTab === 'orders' && (
          <div
            data-testid="orders-queue-panel"
            className="bg-white border border-[#c3e8fb] rounded-2xl shadow-sm p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#eef8fe] pb-4">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-[#0a74b5]" />
                <div>
                  <h2 className="text-base font-bold text-[#0d2433]">
                    Orders Queue &amp; Salesperson Assignment
                  </h2>
                  <p className="text-xs text-slate-600">
                    Track incoming orders, assign a salesperson for WhatsApp delivery, print crate pick-lists/invoices, and advance to Dispatched.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search order #, customer, salesperson..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#c3e8fb] bg-[#eef8fe]/50 text-[#0d2433] w-56"
                  />
                </div>

                <button
                  type="button"
                  disabled={mergedOrders.length === 0}
                  data-testid="print-picklist-btn"
                  onClick={() => {
                    const batch =
                      incomingAndPackingOrders.length > 0
                        ? incomingAndPackingOrders
                        : mergedOrders;
                    printHtmlViaIframe(
                      buildPrintablePickListHtml(batch, 'Active Crate Pick-List (Confirmed & Packing)')
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d2433] hover:bg-[#0a74b5] text-white px-3 py-1.5 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Pick-List</span>
                </button>

                <button
                  type="button"
                  disabled={incomingAndPackingOrders.length === 0}
                  onClick={() =>
                    downloadCsvFile(
                      `limuru-orders-queue-${new Date().toISOString().slice(0, 10)}.csv`,
                      [
                        'Order #',
                        'Placed At',
                        'Customer',
                        'Phone',
                        'Zone',
                        'Address',
                        'Items',
                        'Total (KES)',
                        'Payment',
                        'Payment Status',
                        'M-Pesa Receipt',
                        'Status',
                        'Assigned Salesperson',
                        'Tracking Notes',
                      ],
                      incomingAndPackingOrders.map((o) => [
                        o.orderNumber,
                        o.placedAt,
                        o.customerName,
                        o.phone,
                        o.deliveryZoneLabel ?? '',
                        o.address,
                        o.items.map((i) => `${i.name} (${i.size}) x${i.quantity}`).join('; '),
                        o.totalKes,
                        o.paymentMethod,
                        o.paymentStatus ?? 'pending',
                        o.mpesaReceiptNumber ?? '',
                        o.status ?? 'confirmed',
                        o.assignedSalesName ?? '',
                        o.trackingNotes ?? '',
                      ])
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white border border-[#c3e8fb] px-3 py-1.5 text-[11px] font-bold text-[#0d2433] cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Queue CSV</span>
                </button>
              </div>
            </div>

            {incomingAndPackingOrders.length === 0 ? (
              <p className="text-xs text-[#0d2433]/65 py-8 text-center">
                No pending or packing orders in queue. Check Dispatched Orders for completed dispatches.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#eef8fe] text-[#0d2433] font-bold border-b border-[#c3e8fb]">
                    <tr>
                      <th className="p-3">Order #</th>
                      <th className="p-3">Customer &amp; Zone</th>
                      <th className="p-3">Total &amp; Payment</th>
                      <th className="p-3">Stage</th>
                      <th className="p-3">Assign Salesperson (WhatsApp)</th>
                      <th className="p-3">Tracking Note</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef8fe]">
                    {incomingAndPackingOrders.map((ord) => {
                      const noteDraft = notesByOrder[ord.orderNumber] ?? ord.trackingNotes ?? '';
                      return (
                        <tr key={ord.orderNumber} className="hover:bg-[#f7fbff]">
                          <td className="p-3 font-mono font-bold text-[#0a74b5] align-top">
                            #{ord.orderNumber}
                            <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                              {ord.placedAt}
                            </div>
                          </td>
                          <td className="p-3 align-top">
                            <div className="font-semibold text-[#0d2433]">{ord.customerName}</div>
                            <div className="text-[11px] text-slate-600">{ord.phone}</div>
                            <div className="text-[11px] text-slate-500">
                              {ord.deliveryZoneLabel ? `${ord.deliveryZoneLabel} · ` : ''}
                              {ord.address}
                            </div>
                          </td>
                          <td className="p-3 align-top">
                            <div className="font-bold tabular-nums text-[#0d2433]">
                              KES {ord.totalKes.toLocaleString()}
                            </div>
                            <span
                              className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                ord.paymentStatus === 'paid'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-[#eef8fe] text-[#0a74b5]'
                              }`}
                            >
                              {ord.paymentMethod} ({ord.paymentStatus || 'pending'})
                            </span>
                          </td>
                          <td className="p-3 align-top">
                            <div className="flex flex-wrap gap-1">
                              {(['confirmed', 'packing', 'dispatched', 'delivered'] as const).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  data-testid={`order-${ord.orderNumber}-status-${st}`}
                                  onClick={() => void handleOrderStatusUpdate(ord.orderNumber, st)}
                                  className={`px-2 py-1 rounded text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                                    (ord.status || 'confirmed') === st
                                      ? 'bg-[#0a74b5] text-white'
                                      : 'bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white text-[#0d2433]'
                                  }`}
                                >
                                  {st}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="p-3 align-top min-w-[180px]">
                            <div className="space-y-1.5">
                              <select
                                aria-label={`Assign order ${ord.orderNumber} to salesperson`}
                                data-testid={`assign-sales-select-${ord.orderNumber}`}
                                value={ord.assignedSalesUserId || ''}
                                onChange={(e) =>
                                  void handleAssignOrderToSales(
                                    ord.orderNumber,
                                    e.target.value || null,
                                    noteDraft
                                  )
                                }
                                className="w-full rounded-lg border border-[#c3e8fb] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0d2433]"
                              >
                                <option value="">-- Unassigned --</option>
                                {salesRoster.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name} ({s.phone})
                                  </option>
                                ))}
                              </select>
                              {ord.assignedSalesPhone && ord.assignedSalesName && (
                                <a
                                  href={buildSalesAssignmentWhatsAppUrl(
                                    ord,
                                    ord.assignedSalesPhone,
                                    ord.assignedSalesName
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700 hover:underline"
                                >
                                  <MessageCircle className="w-3 h-3" />
                                  <span>WhatsApp {ord.assignedSalesName}</span>
                                </a>
                              )}
                            </div>
                          </td>
                          <td className="p-3 align-top min-w-[170px]">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                placeholder="Dispatch note..."
                                value={noteDraft}
                                onChange={(e) =>
                                  setNotesByOrder((prev) => ({
                                    ...prev,
                                    [ord.orderNumber]: e.target.value,
                                  }))
                                }
                                className="w-28 rounded-lg border border-[#c3e8fb] px-2 py-1 text-[11px]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  void handleAssignOrderToSales(
                                    ord.orderNumber,
                                    ord.assignedSalesUserId || null,
                                    noteDraft
                                  )
                                }
                                className="rounded-lg bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white px-2 py-1 text-[10px] font-bold text-[#0d2433] cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          </td>
                          <td className="p-3 text-right align-top whitespace-nowrap space-x-1">
                            <button
                              type="button"
                              title="Print Customer Invoice"
                              onClick={() => printHtmlViaIframe(buildPrintableOrderInvoiceHtml(ord))}
                              className="px-2 py-1 rounded bg-white border border-[#c3e8fb] hover:bg-[#0a74b5] hover:text-white text-[#0d2433] font-bold text-[10px] uppercase cursor-pointer inline-flex items-center gap-1"
                            >
                              <Printer className="w-3 h-3" />
                              <span>Invoice</span>
                            </button>
                            <button
                              type="button"
                              title="Print Driver Delivery Note"
                              onClick={() => printHtmlViaIframe(buildPrintableDeliveryNoteHtml(ord))}
                              className="px-2 py-1 rounded bg-white border border-[#c3e8fb] hover:bg-[#0d2433] hover:text-white text-[#0d2433] font-bold text-[10px] uppercase cursor-pointer inline-flex items-center gap-1"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Note</span>
                            </button>
                            {isOwner &&
                              (confirmDeleteKey === `order:${ord.orderNumber}` ? (
                                <span className="inline-flex items-center gap-1 ml-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteOrder(ord.orderNumber)}
                                    className="px-2 py-1 rounded bg-[#dc2626] text-white font-bold text-[10px] uppercase cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="px-2 py-1 rounded bg-white border border-[#c3e8fb] text-[#0d2433] font-bold text-[10px] uppercase cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`order:${ord.orderNumber}`)}
                                  className="p-1 rounded bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] cursor-pointer align-middle ml-1"
                                  aria-label={`Delete order ${ord.orderNumber}`}
                                  title="Delete order"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: DISPATCHED & DELIVERED ORDERS */}
        {canManageOrders && activeTab === 'dispatched' && (
          <div
            data-testid="dispatched-orders-panel"
            className="bg-white border border-[#c3e8fb] rounded-2xl shadow-sm p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#eef8fe] pb-4">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-emerald-700" />
                <div>
                  <h2 className="text-base font-bold text-[#0d2433]">Dispatched &amp; Delivered Orders</h2>
                  <p className="text-xs text-slate-600">
                    All orders dispatched from Maziwa House with assigned salesperson, timestamps, and final delivery confirmation.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Filter dispatched orders..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#c3e8fb] bg-[#eef8fe]/50 text-[#0d2433] w-52"
                  />
                </div>
                <button
                  type="button"
                  disabled={dispatchedOrders.length === 0}
                  onClick={() =>
                    downloadCsvFile(
                      `limuru-dispatched-orders-${new Date().toISOString().slice(0, 10)}.csv`,
                      [
                        'Order #',
                        'Customer',
                        'Phone',
                        'Zone',
                        'Address',
                        'Total (KES)',
                        'Payment',
                        'Payment Status',
                        'Stage',
                        'Updated At',
                        'Assigned Salesperson',
                        'Tracking Notes',
                      ],
                      dispatchedOrders.map((o) => [
                        o.orderNumber,
                        o.customerName,
                        o.phone,
                        o.deliveryZoneLabel ?? '',
                        o.address,
                        o.totalKes,
                        o.paymentMethod,
                        o.paymentStatus ?? 'pending',
                        o.status ?? 'dispatched',
                        o.statusUpdatedAt ?? o.placedAt,
                        o.assignedSalesName ?? '',
                        o.trackingNotes ?? '',
                      ])
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d2433] hover:bg-[#0a74b5] text-white px-3 py-1.5 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Dispatched CSV</span>
                </button>
              </div>
            </div>

            {dispatchedOrders.length === 0 ? (
              <p className="text-xs text-[#0d2433]/65 py-8 text-center">
                No dispatched or delivered orders yet. Advance orders from the Orders Queue tab.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#eef8fe] text-[#0d2433] font-bold border-b border-[#c3e8fb]">
                    <tr>
                      <th className="p-3">Order #</th>
                      <th className="p-3">Customer &amp; Zone</th>
                      <th className="p-3">Amount &amp; Payment</th>
                      <th className="p-3">Assigned Salesperson</th>
                      <th className="p-3">Delivery Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef8fe]">
                    {dispatchedOrders.map((ord) => (
                      <tr key={ord.orderNumber} className="hover:bg-[#f7fbff]">
                        <td className="p-3 font-mono font-bold text-[#0a74b5]">
                          #{ord.orderNumber}
                          <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                            {ord.statusUpdatedAt
                              ? new Date(ord.statusUpdatedAt).toLocaleString()
                              : ord.placedAt}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-[#0d2433]">{ord.customerName}</div>
                          <div className="text-[11px] text-slate-600">{ord.phone}</div>
                          <div className="text-[11px] text-slate-500">{ord.address}</div>
                        </td>
                        <td className="p-3">
                          <div className="font-bold tabular-nums text-[#0d2433]">
                            KES {ord.totalKes.toLocaleString()}
                          </div>
                          <div className="text-[10.5px] text-slate-600">
                            {ord.paymentMethod} · {ord.paymentStatus || 'pending'}
                          </div>
                        </td>
                        <td className="p-3">
                          {ord.assignedSalesName ? (
                            <div>
                              <div className="font-bold text-[#0d2433]">{ord.assignedSalesName}</div>
                              <div className="text-[11px] text-slate-500">{ord.assignedSalesPhone}</div>
                            </div>
                          ) : (
                            <select
                              aria-label={`Assign dispatched order ${ord.orderNumber} to salesperson`}
                              value=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  void handleAssignOrderToSales(ord.orderNumber, e.target.value);
                                }
                              }}
                              className="rounded-lg border border-[#c3e8fb] bg-white px-2 py-1 text-[11px] font-semibold"
                            >
                              <option value="">Assign Salesperson...</option>
                              {salesRoster.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              ord.status === 'delivered'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-sky-100 text-sky-900'
                            }`}
                          >
                            {ord.status}
                          </span>
                        </td>
                        <td className="p-3 text-right space-x-1 whitespace-nowrap">
                          {ord.status !== 'delivered' && (
                            <button
                              type="button"
                              onClick={() => void handleOrderStatusUpdate(ord.orderNumber, 'delivered')}
                              className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[10px] uppercase cursor-pointer"
                            >
                              Mark Delivered
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => printHtmlViaIframe(buildPrintableDeliveryNoteHtml(ord))}
                            className="px-2 py-1 rounded bg-white border border-[#c3e8fb] hover:bg-[#0d2433] hover:text-white text-[#0d2433] font-bold text-[10px] uppercase cursor-pointer inline-flex items-center gap-1"
                          >
                            <FileText className="w-3 h-3" />
                            <span>Note</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => printHtmlViaIframe(buildPrintableOrderInvoiceHtml(ord))}
                            className="px-2 py-1 rounded bg-white border border-[#c3e8fb] hover:bg-[#0a74b5] hover:text-white text-[#0d2433] font-bold text-[10px] uppercase cursor-pointer inline-flex items-center gap-1"
                          >
                            <Printer className="w-3 h-3" />
                            <span>Invoice</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PAYMENTS MADE */}
        {canManageOrders && activeTab === 'payments' && (
          <CpanelPaymentsPanel orders={mergedOrders} />
        )}

        {/* TAB 4: SALES WHATSAPP DELIVERY DESK */}
        {activeTab === 'whatsapp-delivery' && (
          <CpanelWhatsAppDeliveryDesk
            orders={mergedOrders}
            role={adminRole}
            actor={unlockedActor || getAdminRoleLabel(adminRole)}
            salesRoster={salesRoster}
            onUpdateStatus={handleOrderStatusUpdate}
            onAssignOrder={canManageOrders ? handleAssignOrderToSales : undefined}
          />
        )}

        {/* TAB: SITE MODULES & ARTIFACTS (OWNER ONLY) */}
        {isOwner && activeTab === 'modules' && (
          <CpanelModulesPanel
            draft={cmsDraft}
            isDirty={isCmsDirty}
            savingCms={savingCms}
            onUpdateDraft={setCmsDraft}
            onMarkDirty={() => setIsCmsDirty(true)}
            onCommitSiteContent={handleCommitCms}
            onError={(msg) => setError(msg)}
            onNavigate={onNavigate}
            onOpenImagePicker={(label, onSelect) => {
              setImagePickerCallback(() => onSelect);
              setImagePickerOpen(true);
            }}
          />
        )}

        {/* TAB: PRODUCTS & WHOLESALE (OWNER ONLY) */}
        {isOwner && activeTab === 'wholesale' && (
          <CpanelWholesalePanel
            draft={cmsDraft}
            savingCms={savingCms}
            onCommitSiteContent={handleCommitCms}
            onOpenImagePicker={(label, onSelect) => {
              setImagePickerCallback(() => onSelect);
              setImagePickerOpen(true);
            }}
            onError={(msg) => setError(msg)}
          />
        )}

        {/* TAB: DELIVERY ZONES & FEES (OWNER ONLY) */}
        {isOwner && activeTab === 'delivery' && (
          <CpanelDeliveryPanel
            draft={cmsDraft}
            onUpdateDraft={(updater) => {
              setCmsDraft(updater);
              setIsCmsDirty(true);
            }}
            onSaveDraft={async (override) => {
              await handleCommitCms(override || cmsDraft, 'Delivery zones & fees updated.');
            }}
            saving={savingCms}
          />
        )}

        {/* TAB: PROMO CODES & DEALS (OWNER ONLY) */}
        {isOwner && activeTab === 'promos' && (
          <CpanelPromosPanel getAuthHeaders={buildAdminFetchHeaders} />
        )}

        {/* TAB: USERS & INDEPENDENT 2FA */}
        {activeTab === 'staff' && (
          <CpanelStaffPanel
            role={adminRole}
            actor={unlockedActor || getAdminRoleLabel(adminRole)}
            getAuthHeaders={buildAdminFetchHeaders}
            onTotpChanged={() => void checkAdminStatus()}
            onTokenRotated={(nextToken) => setAdminToken(nextToken)}
          />
        )}

        {/* TAB 6: M-PESA & WHATSAPP INTEGRATIONS (OWNER ONLY) */}
        {isOwner && activeTab === 'integrations' && (
          <CpanelIntegrationsPanel
            buildHeaders={buildAdminFetchHeaders}
            onSuccess={(msg) => {
              setError('');
              setSuccessMsg(msg);
            }}
            onError={(msg) => setError(msg)}
          />
        )}

        {/* TAB 7: AUDIT LOG (OWNER ONLY) */}
        {isOwner && activeTab === 'audit' && (
          <CpanelAuditLogPanel
            buildHeaders={buildAdminFetchHeaders}
            onError={(msg) => setError(msg)}
          />
        )}
      </div>

      {/* Private cPanel Passcode Challenge & Personal TOTP Setup Modal */}
      <AdminPasscodeChallengeModal
        isOpen={challengeModalOpen}
        onClose={() => setChallengeModalOpen(false)}
        needsSetup={needsSetup}
        sessionToken={sessionToken}
        initialStep={challengeModalStep}
        initialPendingSession={
          isUnlocked
            ? {
                adminToken: adminToken || '',
                actor: unlockedActor || 'owner-admin',
                role: adminRole,
              }
            : null
        }
        onAuthenticated={(result) => {
          setChallengeModalOpen(false);
          handleExternalAuthSuccess(result);
        }}
      />
    </div>
  );
}
