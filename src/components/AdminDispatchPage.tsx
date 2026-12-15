import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  KeyRound,
  Lock,
  Mail,
  Package,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  User,
  Users,
  Truck,
} from 'lucide-react';
import type {
  AuthUser,
  BulkQuoteReceipt,
  ContactInquiryRecord,
  FarmerServiceRequestRecord,
  OrderReceipt,
  PageRoute,
} from '../types/dairy';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  signInWithGoogleDrivePopup,
  subscribeAllOrdersForAdminFromFirestore,
  updateOrderDispatchStatusInFirestore,
} from '../lib/firebase';
import { buildApiHeaders, resolveApiUrl } from '../utils/wpConfig';

interface AdminDispatchPageProps {
  authUser: AuthUser | null;
  onNavigate: (page: PageRoute) => void;
}

export function AdminDispatchPage({ authUser, onNavigate }: AdminDispatchPageProps) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [passcode, setPasscode] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [firestoreOrders, setFirestoreOrders] = useState<OrderReceipt[]>([]);

  const [overview, setOverview] = useState<{
    orders: OrderReceipt[];
    quotes: BulkQuoteReceipt[];
    farmerRequests: FarmerServiceRequestRecord[];
    inquiries: ContactInquiryRecord[];
    newsletterCount: number;
  } | null>(null);

  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [driveUploading, setDriveUploading] = useState(false);
  const [driveMessage, setDriveMessage] = useState('');

  const currentUserEmail = (authUser?.email || auth.currentUser?.email || '').trim().toLowerCase();
  const isSoloAdminEmail = currentUserEmail === BOOTSTRAPPED_ADMIN_EMAIL;

  const fetchOverview = React.useCallback(async (token: string) => {
    try {
      const res = await fetch(resolveApiUrl('/api/admin/overview'), {
        headers: buildApiHeaders({ 'x-admin-token': token }),
      });
      if (!res.ok) {
        if (res.status === 403) {
          setAdminToken(null);
        }
        return;
      }
      const data = await res.json();
      setOverview(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetch(resolveApiUrl('/api/admin/status'))
      .then((res) => res.json())
      .then((data) => {
        setNeedsSetup(Boolean(data.needsSetup));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (adminToken) {
      void fetchOverview(adminToken);
    }
  }, [adminToken, fetchOverview]);

  useEffect(() => {
    if (!isSoloAdminEmail || !auth.currentUser?.emailVerified) return;
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = subscribeAllOrdersForAdminFromFirestore((orders) => {
        setFirestoreOrders(orders);
      });
    } catch {
      // Non-fatal if Firestore admin rules are not yet initialized
    }
    return () => {
      unsubscribe?.();
    };
  }, [isSoloAdminEmail, authUser?.email]);

  const mergedOrders = React.useMemo(() => {
    const byOrderNum = new Map<string, OrderReceipt>();
    for (const ord of firestoreOrders) {
      byOrderNum.set(ord.orderNumber, ord);
    }
    for (const ord of overview?.orders ?? []) {
      byOrderNum.set(ord.orderNumber, ord);
    }
    return Array.from(byOrderNum.values());
  }, [overview?.orders, firestoreOrders]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSoloAdminEmail) {
      setError(`Only solo admin (${BOOTSTRAPPED_ADMIN_EMAIL}) can access dispatch and Google Drive hosting.`);
      return;
    }
    if (!passcode) {
      setError('Enter admin password/passcode.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const endpoint = needsSetup ? '/api/admin/claim' : '/api/admin/login';
      const bodyKey = needsSetup ? 'passcode' : 'passcode';
      const res = await fetch(resolveApiUrl(endpoint), {
        method: 'POST',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ [bodyKey]: passcode }),
      });
      const data = await res.json();
      if (!res.ok || !data.adminToken) {
        setError(data.error ?? 'Authentication failed.');
        return;
      }
      setAdminToken(data.adminToken);
      setPasscode('');
      setNeedsSetup(false);
      setSuccessMsg('Successfully signed in as Solo Admin.');
      void fetchOverview(data.adminToken);
    } catch {
      setError('Network error during admin sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleDriveBackup = async () => {
    if (!overview) return;
    setDriveUploading(true);
    setDriveMessage('');
    try {
      let token = googleAccessToken;
      if (!token) {
        const result = await signInWithGoogleDrivePopup();
        if (!result || !result.accessToken) {
          setDriveMessage('Google sign-in required to access Google Drive.');
          setDriveUploading(false);
          return;
        }
        token = result.accessToken;
        setGoogleAccessToken(token);
      }

      const backupFileName = `limuru-dairy-coop-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const metadata = {
        name: backupFileName,
        mimeType: 'application/json',
      };
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', new Blob([JSON.stringify(overview, null, 2)], { type: 'application/json' }));

      const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: form,
      });

      if (!res.ok) {
        throw new Error('Google Drive API upload failed.');
      }

      const fileData = await res.json();
      setDriveMessage(`Successfully backed up store data to Google Drive as "${backupFileName}" (ID: ${fileData.id})!`);
    } catch (err) {
      setDriveMessage(err instanceof Error ? err.message : 'Google Drive backup failed.');
    } finally {
      setDriveUploading(false);
    }
  };

  const handleCreateSecretsConfigInDrive = async () => {
    setDriveUploading(true);
    setDriveMessage('');
    try {
      let token = googleAccessToken;
      if (!token) {
        const result = await signInWithGoogleDrivePopup();
        if (!result || !result.accessToken) {
          setDriveMessage('Google sign-in required to access Google Drive.');
          setDriveUploading(false);
          return;
        }
        token = result.accessToken;
        setGoogleAccessToken(token);
      }

      const envConfigContent = [
        `# Limuru Dairy Co-operative Society - Server Secrets Template`,
        `# Solo Admin Email: ${BOOTSTRAPPED_ADMIN_EMAIL}`,
        `# Set these ONLY in your server deployment environment variables (never in client code).`,
        ``,
        `# Admin Access`,
        `ADMIN_PASSCODE=__SET_IN_SERVER_ENV__`,
        `ADMIN_EMAILS=${BOOTSTRAPPED_ADMIN_EMAIL}`,
        ``,
        `# Safaricom Daraja M-Pesa (Production / Sandbox)`,
        `MPESA_ENV=production`,
        `MPESA_CONSUMER_KEY=__SET_IN_SERVER_ENV__`,
        `MPESA_CONSUMER_SECRET=__SET_IN_SERVER_ENV__`,
        `MPESA_SHORTCODE=__SET_IN_SERVER_ENV__`,
        `MPESA_PASSKEY=__SET_IN_SERVER_ENV__`,
        `MPESA_TRANSACTION_TYPE=CustomerPayBillOnline`,
        `MPESA_CALLBACK_SECRET=__SET_IN_SERVER_ENV__`,
        ``,
        `# SMTP Email OTP & Order Receipts`,
        `SMTP_HOST=smtp.gmail.com`,
        `SMTP_PORT=465`,
        `SMTP_SECURE=true`,
        `SMTP_USER=__SET_IN_SERVER_ENV__`,
        `SMTP_PASS=__SET_IN_SERVER_ENV__`,
        `SMTP_FROM=Limuru Dairy Co-op <dispatch@limurudairy.co.ke>`,
        ``,
        `# Higgsfield AI Motion Engine`,
        `HIGGSFIELD_API_KEY=__SET_IN_SERVER_ENV__`,
        `HIGGSFIELD_API_SECRET=__SET_IN_SERVER_ENV__`,
      ].join('\n');

      const fileName = 'Limuru_Dairy_Secrets_Template.env';
      const metadata = {
        name: fileName,
        mimeType: 'text/plain',
      };
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', new Blob([envConfigContent], { type: 'text/plain' }));

      const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: form,
      });

      if (!res.ok) {
        throw new Error('Google Drive API upload failed.');
      }

      const fileData = await res.json();
      setDriveMessage(`Created server secrets checklist "${fileName}" in Google Drive (ID: ${fileData.id}). Fill live values directly in deployment Secrets.`);
    } catch (err) {
      setDriveMessage(err instanceof Error ? err.message : 'Creating secrets template in Google Drive failed.');
    } finally {
      setDriveUploading(false);
    }
  };

  const handleOrderStatusUpdate = async (orderNumber: string, status: OrderReceipt['status']) => {
    if (!adminToken) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/orders/${orderNumber}/status`), {
        method: 'PATCH',
        headers: buildApiHeaders({
          'Content-Type': 'application/json',
          'x-admin-token': adminToken,
        }),
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          notificationEvents?: Array<{ channel: string; status: string }>;
        };
        const sentChannels = (data.notificationEvents ?? [])
          .filter((ev) => ev.status === 'sent')
          .map((ev) => ev.channel.toUpperCase());
        setSuccessMsg(
          sentChannels.length > 0
            ? `Order #${orderNumber} updated to "${status}". Automated alert sent via ${sentChannels.join(' & ')}.`
            : `Order #${orderNumber} updated to "${status}" & live-streamed to customer.`
        );
        if (auth.currentUser?.emailVerified && status) {
          void updateOrderDispatchStatusInFirestore(orderNumber, status).catch(() => {});
        }
        void fetchOverview(adminToken);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div data-testid="admin-dispatch-page" className="animate-page-in min-h-screen bg-[#eef8fe] py-10">
      <div className="site-container max-w-6xl space-y-8">
        {/* Header */}
        <div className="bg-white border border-[#c3e8fb] p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#0d2433] text-[#8fd5f7] flex items-center justify-center rounded-xl shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0a74b5]">
                Solo Admin Portal · Maziwa House
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#0d2433] mt-0.5">
                Dispatch Admin &amp; Google Drive Hosting
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {adminToken && (
              <button
                type="button"
                onClick={() => {
                  setAdminToken(null);
                  setOverview(null);
                  setSuccessMsg('');
                }}
                className="px-4 py-2 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Lock Admin
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-4 py-2 bg-[#eef8fe] hover:bg-[#dff1fb] text-[#0d2433] border border-[#c3e8fb] text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              ← Back to Store
            </button>
          </div>
        </div>

        {/* Solo Admin & Auth Check */}
        {!isSoloAdminEmail ? (
          <div className="bg-[#fee2e2] border border-[#fecaca] p-6 text-[#991b1b] space-y-3 rounded-2xl">
            <div className="flex items-center gap-2 font-bold text-sm">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span>Solo Admin Restricted Access</span>
            </div>
            <p className="text-xs leading-relaxed">
              You are currently signed in as <strong>{currentUserEmail || 'Guest'}</strong>. Only the designated solo admin (<strong>{BOOTSTRAPPED_ADMIN_EMAIL}</strong>) is authorized to access dispatch controls and Google Drive hosting.
            </p>
            <button
              type="button"
              onClick={() => {
                void signInWithGoogleDrivePopup();
              }}
              className="inline-flex items-center gap-2 bg-[#991b1b] hover:bg-[#7f1d1d] text-white text-xs font-bold uppercase tracking-wider px-4 py-2.5 cursor-pointer"
            >
              <User className="w-4 h-4" />
              <span>Sign in with Google as {BOOTSTRAPPED_ADMIN_EMAIL}</span>
            </button>
          </div>
        ) : !adminToken ? (
          <div className="bg-white border border-[#c3e8fb] p-8 max-w-lg mx-auto shadow-sm space-y-5 rounded-2xl">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 mx-auto bg-[#eef8fe] border border-[#c3e8fb] flex items-center justify-center text-[#0a74b5] rounded-xl">
                <Lock className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-[#0d2433]">
                {needsSetup ? 'Set Solo Admin Password' : 'Enter Admin Password'}
              </h2>
              <p className="text-xs text-[#0d2433]/70">
                Verified solo admin: <strong>{BOOTSTRAPPED_ADMIN_EMAIL}</strong>
              </p>
            </div>

            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0d2433] mb-1">
                  {needsSetup ? 'Create Secure Admin Password (≥ 8 chars)' : 'Admin Password / Passcode'}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#0a74b5] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder={needsSetup ? 'Enter new admin password' : 'Enter admin password'}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs font-semibold text-[#991b1b]" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-shine w-full py-3 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Verifying...' : needsSetup ? 'Set Password & Unlock' : 'Unlock Dispatch Admin'}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Google Drive Backup & Hosting Card */}
            <div className="bg-white border border-[#27a8ec] p-6 sm:p-8 rounded-2xl shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#eef8fe] text-[#0a74b5] flex items-center justify-center rounded-xl border border-[#c3e8fb]">
                    <CloudUpload className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#0d2433]">
                      Google Drive Cloud Backup &amp; Hosting Sync
                    </h2>
                    <p className="text-xs text-[#0d2433]/70">
                      Instantly backup all orders, wholesale quotes, farmer requests, and inquiries to your Google Drive.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={driveUploading}
                    onClick={() => void handleCreateSecretsConfigInDrive()}
                    className="btn-shine inline-flex items-center gap-2 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider px-4 py-3 cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4 text-[#8fd5f7]" />
                    <span>Export Server Env Checklist to Drive</span>
                  </button>

                  <button
                    type="button"
                    disabled={driveUploading || !overview}
                    onClick={() => void handleGoogleDriveBackup()}
                    className="btn-shine inline-flex items-center gap-2 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-bold uppercase tracking-wider px-5 py-3 cursor-pointer disabled:opacity-60"
                  >
                    <CloudUpload className={`w-4 h-4 ${driveUploading ? 'animate-bounce' : ''}`} />
                    <span>{driveUploading ? 'Uploading to Drive...' : 'Backup to Google Drive'}</span>
                  </button>
                </div>
              </div>

              <div className="bg-[#eef8fe]/70 border border-[#c3e8fb] p-3.5 rounded-xl text-xs text-[#0d2433]/80 leading-relaxed">
                <strong>Deployment Security Notice:</strong> Set live <code className="font-mono text-[11px]">MPESA_*</code>,{' '}
                <code className="font-mono text-[11px]">SMTP_*</code>, <code className="font-mono text-[11px]">HIGGSFIELD_API_KEY</code>,{' '}
                <code className="font-mono text-[11px]">HIGGSFIELD_API_SECRET</code>, and{' '}
                <code className="font-mono text-[11px]">ADMIN_PASSCODE</code> only inside your server host&apos;s Environment Secrets. Passcodes are never embedded in browser JS bundles.
              </div>

              {successMsg && (
                <div className="bg-[#f0fdf4] border border-[#bbf7d0] p-3 text-xs font-semibold text-[#15803d] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {driveMessage && (
                <div className="bg-[#eef8fe] border border-[#8fd5f7] p-3.5 text-xs font-semibold text-[#0d2433] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0a74b5] shrink-0" />
                  <span>{driveMessage}</span>
                </div>
              )}
            </div>

            {/* Overview Stats */}
            {overview && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                  <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                    {mergedOrders.length}
                  </div>
                  <div className="text-xs font-bold text-[#0d2433] mt-1">Orders Logged</div>
                </div>
                <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                  <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                    {overview.quotes.length}
                  </div>
                  <div className="text-xs font-bold text-[#0d2433] mt-1">Wholesale Quotes</div>
                </div>
                <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                  <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                    {overview.farmerRequests.length}
                  </div>
                  <div className="text-xs font-bold text-[#0d2433] mt-1">Farmer Requests</div>
                </div>
                <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                  <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                    {overview.newsletterCount}
                  </div>
                  <div className="text-xs font-bold text-[#0d2433] mt-1">Subscribers</div>
                </div>
              </div>
            )}

            {/* Orders Management Table */}
            {(overview || mergedOrders.length > 0) && (
              <div className="bg-white border border-[#c3e8fb] rounded-2xl shadow-sm overflow-hidden space-y-4 p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Truck className="w-5 h-5 text-[#0a74b5]" />
                    <h3 className="text-base font-bold text-[#0d2433]">Live Order Dispatches</h3>
                  </div>
                  <span className="text-xs text-[#0d2433]/60 font-semibold">{mergedOrders.length} orders</span>
                </div>

                {mergedOrders.length === 0 ? (
                  <p className="text-xs text-[#0d2433]/65 py-6 text-center">No orders placed yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#eef8fe] text-[#0d2433] font-bold border-b border-[#c3e8fb]">
                        <tr>
                          <th className="p-3">Order #</th>
                          <th className="p-3">Customer</th>
                          <th className="p-3">Phone</th>
                          <th className="p-3">Total (KES)</th>
                          <th className="p-3">Payment</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eef8fe]">
                        {mergedOrders.map((ord) => (
                          <tr key={ord.orderNumber} className="hover:bg-[#f7fbff]">
                            <td className="p-3 font-mono font-bold text-[#0a74b5]">#{ord.orderNumber}</td>
                            <td className="p-3 font-semibold text-[#0d2433]">{ord.customerName}</td>
                            <td className="p-3 text-[#0d2433]/80">{ord.phone}</td>
                            <td className="p-3 font-bold tabular-nums">KES {ord.totalKes}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#eef8fe] text-[#0a74b5]">
                                {ord.paymentMethod} ({ord.paymentStatus || 'pending'})
                              </span>
                            </td>
                            <td className="p-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  ord.status === 'delivered'
                                    ? 'bg-[#16a34a]/15 text-[#15803d]'
                                    : 'bg-[#0a74b5]/15 text-[#0a74b5]'
                                }`}
                              >
                                {ord.status || 'confirmed'}
                              </span>
                            </td>
                            <td className="p-3 text-right space-x-1 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => void handleOrderStatusUpdate(ord.orderNumber, 'confirmed')}
                                className="px-2 py-1 bg-white border border-[#c3e8fb] hover:bg-[#eef8fe] text-[#0d2433] font-bold text-[10px] cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleOrderStatusUpdate(ord.orderNumber, 'packing')}
                                className="px-2 py-1 bg-[#eef8fe] hover:bg-[#dff1fb] text-[#0d2433] font-bold text-[10px] cursor-pointer"
                              >
                                Pack
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleOrderStatusUpdate(ord.orderNumber, 'dispatched')}
                                className="px-2 py-1 bg-[#0a74b5] hover:bg-[#0d2433] text-white font-bold text-[10px] cursor-pointer"
                              >
                                Dispatch
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleOrderStatusUpdate(ord.orderNumber, 'delivered')}
                                className="px-2 py-1 bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-[10px] cursor-pointer"
                              >
                                Deliver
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
          </div>
        )}
      </div>
    </div>
  );
}
