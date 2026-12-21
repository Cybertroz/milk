import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  KeyRound,
  Lock,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  User,
} from 'lucide-react';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, signInWithGooglePopup } from '../lib/firebase';
import type { AdminRole, AuthUser, PageRoute } from '../types/dairy';
import { getCmdLoginRoutePath, getCmdRoutePath } from '../utils/routing';
import { buildApiHeaders, resolveApiUrl } from '../utils/wpConfig';
import { LimuruDairyLogo } from './BrandMark';
import {
  AdminPasscodeChallengeModal,
  normalizeAdminRole,
  type AuthenticatedAdminResult,
  type ChallengeModalStep,
  type PendingTotpChallenge,
} from './AdminPasscodeChallengeModal';

interface AdminLoginPageProps {
  authUser: AuthUser | null;
  sessionToken?: string | null;
  onAuthenticated: (result: AuthenticatedAdminResult) => void;
  onEmailSessionUpdated?: (user: AuthUser, token?: string) => void;
  onNavigate: (page: PageRoute, sectionId?: string) => void;
}

export function AdminLoginPage({
  authUser,
  sessionToken = null,
  onAuthenticated,
  onEmailSessionUpdated,
  onNavigate,
}: AdminLoginPageProps) {
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const [selectedRoleIntent, setSelectedRoleIntent] = useState<'owner' | 'dispatcher' | 'sales'>('owner');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [pendingEmailChallenge, setPendingEmailChallenge] =
    useState<PendingTotpChallenge | null>(null);

  const [challengeModalOpen, setChallengeModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<ChallengeModalStep>('passcode');
  const [modalChallenge, setModalChallenge] = useState<PendingTotpChallenge | null>(null);
  const [modalPendingSession, setModalPendingSession] =
    useState<AuthenticatedAdminResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const currentUserEmail = (authUser?.email || auth.currentUser?.email || '')
    .trim()
    .toLowerCase();
  const isOwnerEmail = currentUserEmail === BOOTSTRAPPED_ADMIN_EMAIL;

  const checkStatus = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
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
        requiresTotp?: boolean;
        challengeToken?: string;
        pendingActor?: string;
      };
      setNeedsSetup(Boolean(data.needsSetup));
      setTotpEnabled(Boolean(data.totpEnabled));

      if (data.authenticated) {
        onAuthenticated({
          adminToken: '',
          actor: data.actor || 'authorized-admin',
          role: normalizeAdminRole(data.role),
        });
        return;
      }

      if (data.requiresTotp && data.challengeToken) {
        setPendingEmailChallenge({
          challengeToken: data.challengeToken,
          actor: data.pendingActor || 'owner-admin',
          role: normalizeAdminRole(data.role),
        });
      } else {
        setPendingEmailChallenge(null);
      }
    } catch {
      // Non-fatal check
    }
  }, [sessionToken, onAuthenticated]);

  useEffect(() => {
    void checkStatus();
  }, [checkStatus, authUser?.email]);

  useEffect(() => {
    return () => {
      setPasscode('');
    };
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = passcode.trim();
    const cleanedUser = username.trim();
    if (!cleaned) {
      setError('Enter your staff or Owner Admin passcode.');
      return;
    }
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const endpoint = needsSetup ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(resolveApiUrl(endpoint), {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          passcode: cleaned,
          ...(cleanedUser && !needsSetup ? { username: cleanedUser } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        requiresTotp?: boolean;
        requiresTotpSetup?: boolean;
        challengeToken?: string;
        adminToken?: string;
        actor?: string;
        role?: AdminRole;
        totpEnabled?: boolean;
        error?: string;
      };
      setPasscode('');

      if (!res.ok) {
        setError(data.error ?? 'Authentication failed.');
        return;
      }

      const resolvedRole = normalizeAdminRole(data.role);

      if (data.requiresTotp && data.challengeToken) {
        setModalChallenge({
          challengeToken: data.challengeToken,
          actor: data.actor || cleanedUser || 'owner-admin',
          role: resolvedRole,
        });
        setModalPendingSession(null);
        setModalStep('totp-verify');
        setChallengeModalOpen(true);
        return;
      }

      if (!data.adminToken) {
        setError(data.error ?? 'Authentication failed.');
        return;
      }

      const actor =
        data.actor || cleanedUser || (resolvedRole === 'dispatcher' ? 'dispatch-staff' : 'owner-admin');
      const sessionObj: AuthenticatedAdminResult = {
        adminToken: data.adminToken,
        actor,
        role: resolvedRole,
      };

      // When user has 2FA required or is Owner Admin without 2FA yet, launch their own TOTP setup
      if (!data.totpEnabled && (resolvedRole === 'owner' || data.requiresTotpSetup)) {
        setModalPendingSession(sessionObj);
        setModalChallenge(null);
        setModalStep('totp-setup');
        setChallengeModalOpen(true);
        return;
      }

      onAuthenticated(sessionObj);
    } catch {
      setPasscode('');
      setError('Network error during cPanel sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAdminSignIn = async () => {
    setError('');
    setInfoMsg('');
    setGoogleLoading(true);
    try {
      await signInWithGooglePopup();
      const idToken = await auth.currentUser?.getIdToken(true);
      if (!idToken) {
        setError('Could not retrieve a verified Google ID token. Please try again.');
        return;
      }

      const res = await fetch(resolveApiUrl('/api/admin/google-auth'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ idToken }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        requiresTotp?: boolean;
        requiresTotpSetup?: boolean;
        challengeToken?: string;
        adminToken?: string;
        actor?: string;
        role?: AdminRole;
        totpEnabled?: boolean;
        user?: AuthUser;
        sessionToken?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || 'Authorized Google sign-in failed.');
        return;
      }

      if (data.user) {
        onEmailSessionUpdated?.(data.user, data.sessionToken);
      }

      const resolvedRole = normalizeAdminRole(data.role);

      if (data.requiresTotp && data.challengeToken) {
        const challengeObj: PendingTotpChallenge = {
          challengeToken: data.challengeToken,
          actor: data.actor || data.user?.email || BOOTSTRAPPED_ADMIN_EMAIL,
          role: resolvedRole,
        };
        setPendingEmailChallenge(challengeObj);
        setModalChallenge(challengeObj);
        setModalPendingSession(null);
        setModalStep('totp-verify');
        setChallengeModalOpen(true);
        return;
      }

      if (!data.adminToken) {
        setError(data.error || 'Unable to initialize dispatch session.');
        return;
      }

      const sessionObj: AuthenticatedAdminResult = {
        adminToken: data.adminToken,
        actor: data.actor || data.user?.email || BOOTSTRAPPED_ADMIN_EMAIL,
        role: resolvedRole,
      };

      if (!data.totpEnabled && (resolvedRole === 'owner' || data.requiresTotpSetup)) {
        setModalPendingSession(sessionObj);
        setModalChallenge(null);
        setModalStep('totp-setup');
        setChallengeModalOpen(true);
        return;
      }

      onAuthenticated(sessionObj);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('popup-closed-by-user')) {
        setInfoMsg('Google sign-in popup was closed before finishing.');
      } else {
        setError('Could not complete Google sign-in. Try your staff username & passcode above.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div
      data-testid="admin-login-page"
      className="min-h-screen flex flex-col bg-gradient-to-b from-[#eaf5fc] via-[#f4fafe] to-white text-[#0d2433]"
    >
      {/* Standalone Private Login Top Bar */}
      <header className="bg-[#072a44] text-white border-b border-white/15">
        <div className="site-container py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('home');
              }}
              aria-label="Limuru Dairy Home"
              className="shrink-0"
            >
              <LimuruDairyLogo compact />
            </a>
            <div className="hidden sm:block pl-3 border-l border-white/20 min-w-0">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#8fd5f7] truncate">
                Maziwa House Operations
              </div>
              <div className="text-xs font-semibold text-white/90 truncate">
                Orders, Dispatched Orders &amp; Payments cPanel
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const fullUrl = `${window.location.origin}${getCmdLoginRoutePath()}`;
                if (navigator.clipboard?.writeText) {
                  void navigator.clipboard.writeText(fullUrl);
                }
                setCopiedLink(true);
                window.setTimeout(() => setCopiedLink(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 px-3 py-2 text-xs font-bold text-white cursor-pointer transition-colors"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-[#8fd5f7]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#8fd5f7]" />
              )}
              <span className="hidden sm:inline">
                {copiedLink ? 'Login Link Copied' : 'Copy Login URL'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              data-testid="login-back-to-site-btn"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#27a8ec] hover:bg-white text-[#0d2433] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Storefront</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Login Experience */}
      <main className="flex-1 flex items-center py-8 sm:py-12">
        <div className="site-container max-w-5xl">
          <div className="mb-6 text-center sm:text-left">
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#dff1fb] border border-[#c3e8fb] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Orders, Dispatches &amp; Payments Desk · {getCmdRoutePath()}</span>
            </div>
            <h1 className="fluid-page-h1 font-extrabold text-[#0d2433] mt-3">
              Site cPanel &amp; Dispatch Login
            </h1>
            <p className="text-sm text-[#1b394d] mt-1.5 max-w-2xl">
              Sign in as Owner Admin, Order Tracker, or Salesperson to manage incoming orders, dispatched deliveries, M-Pesa/cash payments made, and WhatsApp delivery assignments—each protected by its own independent Google Authenticator 2FA.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Primary Sign-In Card */}
            <section className="lg:col-span-7 bg-white border border-[#c3e8fb] rounded-2xl p-6 sm:p-8 shadow-[0_18px_46px_-24px_rgba(10,116,181,0.28)] space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] flex items-center justify-center text-[#0a74b5] shrink-0">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#0d2433]">
                    {needsSetup
                      ? 'Initialize Owner Admin Passcode'
                      : 'Sign In to Orders & Dispatch cPanel'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#0d2433]/75 mt-1 leading-relaxed">
                    {needsSetup
                      ? 'Create your first Owner Admin passcode (minimum 8 characters) to claim the Dispatch & Payments cPanel and enroll Google Authenticator.'
                      : 'Assigned Order Trackers & Salespeople enter their username and passcode below. Owner Admin may leave username blank.'}
                  </p>
                </div>
              </div>

              {pendingEmailChallenge && (
                <div className="rounded-xl bg-[#eef8fe] border border-[#27a8ec]/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[#0d2433]">
                    <div className="font-extrabold text-[#0a74b5] flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4" />
                      <span>Authorized Account Detected</span>
                    </div>
                    <p className="mt-0.5 text-[#1b394d]">
                      Finish signing in as <strong>{pendingEmailChallenge.actor}</strong> using your personal 6-digit Google Authenticator code.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="email-pending-totp-btn"
                    onClick={() => {
                      setModalChallenge(pendingEmailChallenge);
                      setModalPendingSession(null);
                      setModalStep('totp-verify');
                      setChallengeModalOpen(true);
                    }}
                    className="shrink-0 rounded-xl bg-[#0a74b5] hover:bg-[#0d2433] text-white px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    Enter 2FA Code →
                  </button>
                </div>
              )}

              <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
                {!needsSetup && (
                  <div className="space-y-2">
                    <span className="block text-xs font-bold uppercase tracking-wider text-[#0d2433]">
                      Select Who is Signing In:
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRoleIntent('owner');
                          setUsername('');
                        }}
                        className={`py-2 px-2.5 rounded-xl text-xs font-extrabold cursor-pointer border transition-all text-center ${
                          selectedRoleIntent === 'owner'
                            ? 'bg-[#0a74b5] text-white border-[#0a74b5] shadow-sm'
                            : 'bg-[#eef8fe] text-[#0d2433] border-[#c3e8fb] hover:bg-[#dff1fb]'
                        }`}
                      >
                        👑 Owner Admin
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRoleIntent('dispatcher');
                          if (!username || username === 'salesperson') setUsername('dispatcher');
                        }}
                        className={`py-2 px-2.5 rounded-xl text-xs font-extrabold cursor-pointer border transition-all text-center ${
                          selectedRoleIntent === 'dispatcher'
                            ? 'bg-[#0a74b5] text-white border-[#0a74b5] shadow-sm'
                            : 'bg-[#eef8fe] text-[#0d2433] border-[#c3e8fb] hover:bg-[#dff1fb]'
                        }`}
                      >
                        📦 Dispatch Officer
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRoleIntent('sales');
                          if (!username || username === 'dispatcher') setUsername('salesperson');
                        }}
                        className={`py-2 px-2.5 rounded-xl text-xs font-extrabold cursor-pointer border transition-all text-center ${
                          selectedRoleIntent === 'sales'
                            ? 'bg-[#0a74b5] text-white border-[#0a74b5] shadow-sm'
                            : 'bg-[#eef8fe] text-[#0d2433] border-[#c3e8fb] hover:bg-[#dff1fb]'
                        }`}
                      >
                        💬 Salesperson
                      </button>
                    </div>
                  </div>
                )}

                {!needsSetup && (
                  <div>
                    <label
                      htmlFor="login-cpanel-username"
                      className="block text-xs font-bold uppercase tracking-wider text-[#0d2433] mb-1.5"
                    >
                      Username or Email {selectedRoleIntent === 'owner' ? '(Optional for Owner Admin)' : '(Required for Staff)'}
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#0a74b5] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-cpanel-username"
                        data-testid="cpanel-username-input"
                        type="text"
                        autoComplete="username"
                        spellCheck={false}
                        autoCapitalize="off"
                        autoCorrect="off"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={
                          selectedRoleIntent === 'owner'
                            ? 'Leave blank for Owner Admin'
                            : selectedRoleIntent === 'dispatcher'
                              ? 'dispatcher (or assigned username)'
                              : 'salesperson (or assigned username)'
                        }
                        className="w-full rounded-xl pl-10 pr-4 py-3 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-cpanel-passcode"
                    className="block text-xs font-bold uppercase tracking-wider text-[#0d2433] mb-1.5"
                  >
                    {needsSetup
                      ? 'New Owner Admin Passcode (≥ 8 characters)'
                      : 'Staff or Owner Passcode'}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#0a74b5] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-cpanel-passcode"
                      data-testid="cpanel-passcode-input"
                      type="password"
                      autoFocus
                      autoComplete={needsSetup ? 'new-password' : 'current-password'}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      minLength={needsSetup ? 8 : undefined}
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder={
                        needsSetup
                          ? 'Create Owner Admin passcode...'
                          : 'Enter your staff or Owner passcode...'
                      }
                      className="w-full rounded-xl pl-10 pr-4 py-3 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                    />
                  </div>
                </div>

                {error && (
                  <p
                    className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-[#991b1b] flex items-center gap-2"
                    role="alert"
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </p>
                )}

                {infoMsg && (
                  <p className="rounded-xl bg-[#eef8fe] border border-[#c3e8fb] px-3.5 py-2.5 text-xs font-semibold text-[#0a74b5]">
                    {infoMsg}
                  </p>
                )}

                <div className="space-y-2.5">
                  <button
                    type="submit"
                    data-testid="cpanel-unlock-btn"
                    disabled={loading}
                    className="btn-shine rounded-xl w-full py-3.5 px-5 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    <span>
                      {loading
                        ? 'Verifying Credentials...'
                        : needsSetup
                          ? 'Create Passcode & Set Up 2FA'
                          : 'Sign In to Dispatch Desk'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    data-testid="open-challenge-modal-btn"
                    onClick={() => {
                      if (pendingEmailChallenge) {
                        setModalStep('totp-verify');
                        setModalChallenge(pendingEmailChallenge);
                        setModalPendingSession(null);
                      } else {
                        setModalStep('passcode');
                        setModalChallenge(null);
                        setModalPendingSession(null);
                      }
                      setChallengeModalOpen(true);
                    }}
                    className="w-full rounded-xl py-2.5 px-4 bg-[#eef8fe] hover:bg-[#dff1fb] border border-[#c3e8fb] text-[#0d2433] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <QrCode className="w-4 h-4 text-[#0a74b5]" />
                    <span>
                      {pendingEmailChallenge
                        ? 'Open Live Google Authenticator Challenge'
                        : 'Open Passcode & Google Authenticator Modal'}
                    </span>
                  </button>
                </div>
              </form>
            </section>

            {/* Right Column: Focused Role Matrix, Per-User 2FA & Google Sign-In */}
            <aside className="lg:col-span-5 space-y-4">
              <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#0a74b5]">
                    Per-User Role &amp; 2FA Access
                  </span>
                  <span
                    data-testid="login-totp-status-badge"
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-[10.5px] font-bold uppercase ${
                      totpEnabled
                        ? 'bg-emerald-700 text-white'
                        : 'bg-amber-100 text-amber-900 border border-amber-200'
                    }`}
                  >
                    {totpEnabled && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                    )}
                    <span>{totpEnabled ? '2FA Enforced' : 'Per-User 2FA Ready'}</span>
                  </span>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="rounded-xl bg-[#f4fafe] border border-[#c3e8fb] p-3">
                    <div className="font-extrabold text-[#0d2433]">Owner Admin</div>
                    <p className="text-[#1b394d] mt-0.5">
                      Orders, Dispatched Orders, Payments Made, assign Order Trackers &amp; Salespeople, M-Pesa/WhatsApp keys, and independent 2FA.
                    </p>
                  </div>
                  <div className="rounded-xl bg-sky-50 border border-sky-200 p-3">
                    <div className="font-extrabold text-[#0d2433]">Order Tracker &amp; Dispatch</div>
                    <p className="text-[#1b394d] mt-0.5">
                      Track orders &amp; payments made, update dispatch stages, print invoices/pick-lists, and assign deliveries to Salespeople.
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 p-3">
                    <div className="font-extrabold text-[#0d2433]">Salesperson (WhatsApp Delivery)</div>
                    <p className="text-[#1b394d] mt-0.5">
                      Sees only assigned orders ready for delivery via WhatsApp, collects COD if unpaid, and marks orders Dispatched / Delivered.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-6 shadow-sm space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#0a74b5]">
                  Google Sign-In (Owner or Assigned Staff)
                </div>
                <p className="text-xs text-[#1b394d] leading-relaxed">
                  Session:{' '}
                  <strong>
                    {currentUserEmail
                      ? isOwnerEmail
                        ? `Verified Owner (${currentUserEmail})`
                        : currentUserEmail
                      : 'Guest'}
                  </strong>
                  . Owner Admin (<span className="font-mono text-[11px]">{BOOTSTRAPPED_ADMIN_EMAIL}</span>) or any staff email registered in Users &amp; 2FA can sign in with Google + their own Authenticator code.
                </p>
                <button
                  type="button"
                  data-testid="google-owner-signin-btn"
                  disabled={googleLoading}
                  onClick={() => void handleGoogleAdminSignIn()}
                  className="w-full rounded-xl inline-flex items-center justify-center gap-2 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider px-4 py-3 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <User className="w-4 h-4 text-[#8fd5f7]" />
                  <span>
                    {googleLoading
                      ? 'Verifying Google Account...'
                      : 'Sign In with Google Account'}
                  </span>
                </button>
              </div>
            </aside>
          </div>
        </div>
      </main>

      <AdminPasscodeChallengeModal
        isOpen={challengeModalOpen}
        onClose={() => setChallengeModalOpen(false)}
        needsSetup={needsSetup}
        sessionToken={sessionToken}
        initialStep={modalStep}
        initialChallenge={modalChallenge}
        initialPendingSession={modalPendingSession}
        onAuthenticated={(result) => {
          setChallengeModalOpen(false);
          onAuthenticated(result);
        }}
      />
    </div>
  );
}
