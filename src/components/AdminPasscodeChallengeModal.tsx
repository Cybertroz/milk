import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import type { AdminRole } from '../types/dairy';
import { buildApiHeaders, resolveApiUrl } from '../utils/wpConfig';

export type ChallengeModalStep =
  | 'passcode'
  | 'totp-verify'
  | 'totp-setup'
  | 'totp-recovery';

export interface AuthenticatedAdminResult {
  adminToken: string;
  actor: string;
  role: AdminRole;
  totpJustEnabled?: boolean;
}

export interface PendingTotpChallenge {
  challengeToken: string;
  actor: string;
  role: AdminRole;
}

interface AdminPasscodeChallengeModalProps {
  isOpen: boolean;
  onClose: () => void;
  needsSetup?: boolean;
  sessionToken?: string | null;
  initialStep?: ChallengeModalStep;
  initialChallenge?: PendingTotpChallenge | null;
  initialPendingSession?: AuthenticatedAdminResult | null;
  onAuthenticated: (result: AuthenticatedAdminResult) => void;
}

export function normalizeAdminRole(role?: unknown): AdminRole {
  if (role === 'dispatcher' || role === 'tracker' || role === 'sales') {
    return role;
  }
  return 'owner';
}

export function AdminPasscodeChallengeModal({
  isOpen,
  onClose,
  needsSetup = false,
  sessionToken = null,
  initialStep = 'passcode',
  initialChallenge = null,
  initialPendingSession = null,
  onAuthenticated,
}: AdminPasscodeChallengeModalProps) {
  const [step, setStep] = useState<ChallengeModalStep>(initialStep);
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const [challenge, setChallenge] = useState<PendingTotpChallenge | null>(initialChallenge);
  const [pendingSession, setPendingSession] = useState<AuthenticatedAdminResult | null>(
    initialPendingSession
  );

  // TOTP Verify (2FA active)
  const [verifyCode, setVerifyCode] = useState('');
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  // TOTP Enrollment Setup (inside passcode challenge modal — independent per user)
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [otpAuthUri, setOtpAuthUri] = useState('');
  const [manualKey, setManualKey] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [requireDispatcher2fa, setRequireDispatcher2fa] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [copiedManual, setCopiedManual] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  // Live UTC 30-second Google Authenticator countdown sync
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [cycleSecondsLeft, setCycleSecondsLeft] = useState(
    () => 30 - (Math.floor(Date.now() / 1000) % 30)
  );

  const [busy, setBusy] = useState(false);
  const [setupLoading, setSetupLoading] = useState(false);
  const [error, setError] = useState('');

  const buildHeaders = useCallback(
    (tokenOverride?: string | null, extra: Record<string, string> = {}) => {
      const headers: Record<string, string> = { ...extra };
      if (tokenOverride) headers['x-admin-token'] = tokenOverride;
      if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;
      return buildApiHeaders(headers);
    },
    [sessionToken]
  );

  const loadTotpEnrollment = useCallback(
    async (adminTokenOverride?: string | null) => {
      setSetupLoading(true);
      setError('');
      try {
        const res = await fetch(resolveApiUrl('/api/admin/totp/setup'), {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildHeaders(adminTokenOverride, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ issuer: 'Limuru Dairy cPanel' }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          qrDataUrl?: string;
          otpAuthUri?: string;
          manualKey?: string;
          serverEpochMs?: number;
          error?: string;
        };
        if (!res.ok || !data.qrDataUrl) {
          setQrDataUrl(null);
          setOtpAuthUri('');
          setManualKey('');
          setError(data.error || 'Could not generate Google Authenticator setup QR.');
          return;
        }
        if (typeof data.serverEpochMs === 'number' && Number.isFinite(data.serverEpochMs)) {
          setClockOffsetMs(data.serverEpochMs - Date.now());
        }
        setQrDataUrl(data.qrDataUrl);
        setOtpAuthUri(data.otpAuthUri || '');
        setManualKey(data.manualKey || '');
        setSetupCode('');
      } catch {
        setError('Network error preparing Google Authenticator setup.');
      } finally {
        setSetupLoading(false);
      }
    },
    [buildHeaders]
  );

  // Sync incoming initial props whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setStep(initialStep);
    setChallenge(initialChallenge);
    setPendingSession(initialPendingSession);
    setUsername('');
    setPasscode('');
    setVerifyCode('');
    setSetupCode('');
    setRecoveryCodes([]);
    setError('');
    setUseRecoveryCode(false);

    if (initialStep === 'totp-setup') {
      void loadTotpEnrollment(initialPendingSession?.adminToken || null);
    } else {
      setQrDataUrl(null);
      setOtpAuthUri('');
      setManualKey('');
    }
  }, [isOpen, initialStep, initialChallenge, initialPendingSession, loadTotpEnrollment]);

  // Live 1s countdown synchronized to Google Authenticator's 30-second UTC window
  useEffect(() => {
    if (!isOpen || (step !== 'totp-setup' && step !== 'totp-verify')) return;
    const updateCountdown = () => {
      const syncedSec = Math.floor((Date.now() + clockOffsetMs) / 1000);
      setCycleSecondsLeft(30 - (syncedSec % 30));
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 500);
    return () => window.clearInterval(timer);
  }, [isOpen, step, clockOffsetMs]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPasscode('');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = passcode.trim();
    const cleanedUser = username.trim();
    if (!cleaned) {
      setError('Enter your staff passcode.');
      return;
    }
    setBusy(true);
    setError('');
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
        ok?: boolean;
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
        setError(data.error || 'Incorrect cPanel credentials.');
        return;
      }

      const resolvedRole = normalizeAdminRole(data.role);

      if (data.requiresTotp && data.challengeToken) {
        setChallenge({
          challengeToken: data.challengeToken,
          actor: data.actor || cleanedUser || 'owner-admin',
          role: resolvedRole,
        });
        setVerifyCode('');
        setUseRecoveryCode(false);
        setStep('totp-verify');
        return;
      }

      if (!data.adminToken) {
        setError(data.error || 'Authentication failed.');
        return;
      }

      const actor = data.actor || cleanedUser || (resolvedRole === 'dispatcher' ? 'dispatch-staff' : 'owner-admin');
      const sessionResult: AuthenticatedAdminResult = {
        adminToken: data.adminToken,
        actor,
        role: resolvedRole,
      };

      // Prompt user to enroll their OWN independent Google Authenticator 2FA when not enabled yet
      if (!data.totpEnabled && (resolvedRole === 'owner' || data.requiresTotpSetup)) {
        setPendingSession(sessionResult);
        setStep('totp-setup');
        void loadTotpEnrollment(data.adminToken);
        return;
      }

      onAuthenticated(sessionResult);
    } catch {
      setPasscode('');
      setError('Network error during cPanel verification.');
    } finally {
      setBusy(false);
    }
  };

  const handleTotpVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    const cleaned = verifyCode.trim();
    if (!cleaned) {
      setError(
        useRecoveryCode
          ? 'Enter an 8-character single-use backup code.'
          : 'Enter the 6-digit code from Google Authenticator.'
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await fetch(resolveApiUrl('/api/admin/login/verify-totp'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          challengeToken: challenge.challengeToken,
          ...(useRecoveryCode ? { recoveryCode: cleaned } : { code: cleaned }),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        adminToken?: string;
        actor?: string;
        role?: AdminRole;
        error?: string;
      };
      if (!res.ok || !data.adminToken) {
        setError(data.error || 'Verification failed. Check your code and try again.');
        return;
      }
      onAuthenticated({
        adminToken: data.adminToken,
        actor: data.actor || challenge.actor,
        role: normalizeAdminRole(data.role ?? challenge.role),
      });
    } catch {
      setError('Network error verifying 2-step code.');
    } finally {
      setBusy(false);
    }
  };

  const handleTotpSetupVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = setupCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Enter the 6-digit code shown in Google Authenticator.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await fetch(resolveApiUrl('/api/admin/totp/verify-setup'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildHeaders(pendingSession?.adminToken || null, {
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({
          code: cleanCode,
          ...(pendingSession?.role === 'owner'
            ? { requireDispatcher: requireDispatcher2fa }
            : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        recoveryCodes?: string[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Invalid 6-digit code. Check device clock & try the current code.');
        return;
      }
      setRecoveryCodes(Array.isArray(data.recoveryCodes) ? data.recoveryCodes : []);
      setSetupCode('');
      setStep('totp-recovery');
    } catch {
      setError('Network error activating Google Authenticator 2FA.');
    } finally {
      setBusy(false);
    }
  };

  const handleSkipTotpSetup = () => {
    if (pendingSession) {
      onAuthenticated(pendingSession);
    } else {
      onClose();
    }
  };

  const stepSubtitle =
    step === 'passcode'
      ? needsSetup
        ? 'First-Run Admin Claim'
        : 'Step 1 of 2 · User & Passcode Challenge'
      : step === 'totp-verify'
        ? 'Step 2 of 2 · Google Authenticator Challenge'
        : step === 'totp-setup'
          ? 'Step 2 of 2 · Personal Google Authenticator Setup'
          : '2FA Active · Backup Recovery Codes';

  return (
    <div
      className="safe-overlay-pad fixed inset-0 z-[85] flex items-center justify-center bg-[#061e30]/75 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setPasscode('');
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cpanel-challenge-modal-title"
        data-testid="cpanel-passcode-challenge-modal"
        className="relative w-full max-w-xl bg-white border border-[#8fd5f7]/60 rounded-2xl shadow-[0_28px_72px_-16px_rgba(4,24,42,0.55)] overflow-hidden my-auto"
      >
        {/* Top dark navy command bar */}
        <div className="bg-[#072a44] text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-white/15">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0a74b5] border border-[#8fd5f7]/40 flex items-center justify-center shrink-0">
              {step === 'totp-setup' || step === 'totp-recovery' ? (
                <QrCode className="w-5 h-5 text-white" />
              ) : step === 'totp-verify' ? (
                <Smartphone className="w-5 h-5 text-white" />
              ) : (
                <Lock className="w-5 h-5 text-white" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#8fd5f7] truncate">
                {stepSubtitle}
              </div>
              <h2
                id="cpanel-challenge-modal-title"
                className="text-base sm:text-lg font-extrabold text-white truncate"
              >
                Dispatch cPanel Sign-In &amp; 2FA Challenge
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPasscode('');
              onClose();
            }}
            aria-label="Close admin passcode challenge modal"
            data-testid="modal-challenge-close-btn"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* STEP 1: Passcode Challenge / First-Run Setup */}
          {step === 'passcode' && (
            <form
              onSubmit={(e) => void handlePasscodeSubmit(e)}
              data-testid="modal-passcode-form"
              className="space-y-4"
            >
              <p className="text-xs sm:text-sm text-[#0d2433]/80 leading-relaxed">
                {needsSetup
                  ? 'Initialize your Owner Admin passcode (at least 8 characters). Right after verification, bind Google Authenticator 2FA to protect dispatch & payment records.'
                  : 'Order Trackers and Salespeople enter their assigned username + passcode. Owner Admin may leave username blank.'}
              </p>

              {!needsSetup && (
                <div>
                  <label
                    htmlFor="modal-cpanel-username"
                    className="block text-xs font-bold uppercase tracking-wider text-[#0d2433] mb-1.5"
                  >
                    Username or Email (Trackers / Salespeople)
                  </label>
                  <input
                    id="modal-cpanel-username"
                    data-testid="modal-username-input"
                    type="text"
                    autoComplete="username"
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Optional for Owner · e.g. tracker.jane or sales.peter"
                    className="w-full rounded-xl px-4 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="modal-cpanel-passcode"
                  className="block text-xs font-bold uppercase tracking-wider text-[#0d2433] mb-1.5"
                >
                  {needsSetup ? 'Create Owner Passcode (≥ 8 chars)' : 'Staff / Admin Passcode'}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#0a74b5] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="modal-cpanel-passcode"
                    data-testid="modal-passcode-input"
                    type="password"
                    autoFocus
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    minLength={needsSetup ? 8 : undefined}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder={needsSetup ? 'Choose cPanel passcode...' : 'Enter passcode...'}
                    className="w-full rounded-xl pl-10 pr-4 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-[#991b1b] flex items-center gap-2"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPasscode('');
                    onClose();
                  }}
                  className="rounded-xl px-4 py-2.5 border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  data-testid="modal-passcode-submit-btn"
                  className="btn-shine inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <span>
                    {busy
                      ? 'Verifying...'
                      : needsSetup
                        ? 'Create Passcode & Continue'
                        : 'Verify Credentials'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 2A: 6-Digit Google Authenticator Challenge */}
          {step === 'totp-verify' && challenge && (
            <form
              onSubmit={(e) => void handleTotpVerifySubmit(e)}
              data-testid="modal-totp-verify-form"
              className="space-y-4"
            >
              <div className="rounded-xl bg-[#eef8fe] border border-[#c3e8fb] px-4 py-3 flex items-center justify-between gap-2 text-xs text-[#0d2433]">
                <div>
                  <span className="font-bold text-[#0a74b5]">Personal 2-Step Verification:</span> Enter your Google Authenticator code for{' '}
                  <strong className="font-mono">{challenge.actor}</strong>.
                </div>
                <span className="px-2 py-0.5 rounded bg-[#0d2433] text-white text-[10px] font-bold uppercase shrink-0">
                  {challenge.role}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="modal-totp-verify-code"
                    className="block text-xs font-bold text-[#0d2433]"
                  >
                    {useRecoveryCode
                      ? 'Single-Use Backup Recovery Code (XXXX-XXXX)'
                      : '6-Digit Google Authenticator Code'}
                  </label>
                  {!useRecoveryCode && (
                    <span
                      data-testid="totp-cycle-countdown"
                      className={`text-[11px] font-bold tabular-nums ${
                        cycleSecondsLeft <= 6 ? 'text-amber-700' : 'text-[#0a74b5]'
                      }`}
                    >
                      Live cycle · {cycleSecondsLeft}s left
                    </span>
                  )}
                </div>
                {!useRecoveryCode && (
                  <div className="w-full h-1 rounded-full bg-[#dff1fb] overflow-hidden mb-2">
                    <div
                      className={`h-full transition-all duration-300 ${
                        cycleSecondsLeft <= 6 ? 'bg-amber-500' : 'bg-[#0a74b5]'
                      }`}
                      style={{ width: `${Math.max(4, Math.round((cycleSecondsLeft / 30) * 100))}%` }}
                    />
                  </div>
                )}
                <input
                  id="modal-totp-verify-code"
                  data-testid="modal-totp-verify-input"
                  type="text"
                  autoFocus
                  inputMode={useRecoveryCode ? 'text' : 'numeric'}
                  autoComplete="one-time-code"
                  maxLength={useRecoveryCode ? 16 : 8}
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder={useRecoveryCode ? 'ABCD-EFGH' : '123456'}
                  className="w-full rounded-xl px-4 py-3 text-base font-mono tracking-[0.22em] bg-[#eef8fe]/60 border border-[#c3e8fb] text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-[#991b1b] flex items-center gap-2"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setUseRecoveryCode((prev) => !prev);
                    setVerifyCode('');
                    setError('');
                  }}
                  className="font-semibold text-[#0a74b5] hover:underline cursor-pointer"
                >
                  {useRecoveryCode
                    ? 'Use 6-digit Authenticator code instead'
                    : 'Lost phone? Use backup recovery code'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChallenge(null);
                    setVerifyCode('');
                    setError('');
                    setStep('passcode');
                  }}
                  className="font-semibold text-slate-600 hover:text-[#0d2433] cursor-pointer"
                >
                  ← Re-enter credentials
                </button>
              </div>

              <button
                type="submit"
                disabled={busy}
                data-testid="modal-totp-verify-submit-btn"
                className="btn-shine w-full rounded-xl py-3 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-60 transition-colors"
              >
                {busy ? 'Checking 2FA Code...' : 'Verify & Unlock Dispatch Desk'}
              </button>
            </form>
          )}

          {/* STEP 2B: Personal Google Authenticator TOTP Setup Inside Challenge Modal */}
          {step === 'totp-setup' && (
            <div data-testid="modal-totp-setup-screen" className="space-y-4">
              <div className="rounded-xl bg-[#f0fdf4] border border-emerald-200 px-3.5 py-2.5 space-y-2 text-xs text-emerald-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      Verified ({pendingSession?.actor || 'staff'}). Scan this personal QR in Google Authenticator to lock your own login.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void loadTotpEnrollment(pendingSession?.adminToken || null);
                    }}
                    disabled={setupLoading}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0a74b5] hover:underline cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${setupLoading ? 'animate-spin' : ''}`} />
                    <span>New QR</span>
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums text-emerald-800">
                  <span data-testid="totp-cycle-countdown">
                    Live 30s Google Authenticator cycle · {cycleSecondsLeft}s left
                  </span>
                  <div className="w-24 h-1.5 rounded-full bg-emerald-200 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        cycleSecondsLeft <= 6 ? 'bg-amber-500' : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.max(5, Math.round((cycleSecondsLeft / 30) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>

              {setupLoading ? (
                <div className="py-10 text-center text-xs font-semibold text-slate-500">
                  Generating your independent encrypted 160-bit TOTP key &amp; QR code...
                </div>
              ) : qrDataUrl ? (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-[#f8fcff] border border-[#c3e8fb] rounded-xl p-4">
                  <div className="sm:col-span-5 flex flex-col items-center justify-center bg-white border border-[#c3e8fb] rounded-xl p-3">
                    <img
                      src={qrDataUrl}
                      alt="Scan in Google Authenticator app"
                      data-testid="modal-totp-qr-image"
                      className="w-40 h-40 object-contain"
                    />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mt-1.5 text-center">
                      Scan with Google Authenticator
                    </span>
                    {otpAuthUri && otpAuthUri.startsWith('otpauth://') && (
                      <div className="mt-2 flex items-center gap-1.5">
                        <a
                          href={otpAuthUri}
                          className="rounded-md bg-[#eef8fe] hover:bg-[#dff1fb] border border-[#c3e8fb] px-2 py-1 text-[10px] font-bold text-[#0a74b5] transition-colors"
                        >
                          Open App
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            if (navigator.clipboard?.writeText) {
                              void navigator.clipboard.writeText(otpAuthUri);
                            }
                            setCopiedUri(true);
                            window.setTimeout(() => setCopiedUri(false), 1800);
                          }}
                          className="rounded-md bg-white hover:bg-slate-50 border border-[#c3e8fb] px-2 py-1 text-[10px] font-bold text-slate-600 cursor-pointer"
                        >
                          {copiedUri ? 'URI Copied' : 'Copy URI'}
                        </button>
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => void handleTotpSetupVerify(e)}
                    className="sm:col-span-7 space-y-3"
                  >
                    <div>
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#0a74b5]">
                        Step 1 · Your Personal Setup Key
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <code
                          data-testid="modal-totp-manual-secret"
                          className="flex-1 truncate px-2.5 py-1.5 rounded-lg bg-white border border-[#c3e8fb] font-mono text-[11px] font-bold text-[#0d2433] select-all"
                        >
                          {manualKey}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            if (navigator.clipboard?.writeText && manualKey) {
                              void navigator.clipboard.writeText(manualKey);
                            }
                            setCopiedManual(true);
                            window.setTimeout(() => setCopiedManual(false), 1800);
                          }}
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 bg-white border border-[#c3e8fb] text-[11px] font-bold text-[#0a74b5] hover:bg-[#eef8fe] cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedManual ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    {pendingSession?.role === 'owner' && (
                      <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={requireDispatcher2fa}
                          onChange={(e) => setRequireDispatcher2fa(e.target.checked)}
                          className="mt-0.5 rounded border-slate-300"
                        />
                        <span>Also require 2FA on shared Dispatch Staff passcode</span>
                      </label>
                    )}

                    <div>
                      <label
                        htmlFor="modal-totp-setup-code"
                        className="block text-[10.5px] font-bold uppercase tracking-wider text-[#0d2433] mb-1"
                      >
                        Step 2 · Enter 6-Digit Verification Code
                      </label>
                      <input
                        id="modal-totp-setup-code"
                        data-testid="modal-totp-setup-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={8}
                        value={setupCode}
                        onChange={(e) => setSetupCode(e.target.value)}
                        placeholder="123456"
                        className="w-full rounded-xl px-3.5 py-2 text-base font-mono tracking-[0.22em] bg-white border border-[#c3e8fb] text-[#0d2433] focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      />
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-[#991b1b] flex items-center gap-1.5"
                      >
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}

                    <div className="flex flex-col gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={busy}
                        data-testid="modal-totp-verify-enable-btn"
                        className="w-full rounded-xl py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        {busy ? 'Activating 2FA...' : 'Verify & Activate Personal 2FA'}
                      </button>
                      <button
                        type="button"
                        data-testid="modal-totp-skip-btn"
                        onClick={handleSkipTotpSetup}
                        className="w-full rounded-xl py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                      >
                        Skip 2FA Setup for Now &amp; Enter →
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="space-y-3">
                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-semibold text-amber-900"
                    >
                      {error}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleSkipTotpSetup}
                    className="w-full rounded-xl py-2.5 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                  >
                    Continue to Dispatch cPanel →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Backup Recovery Codes after Enabling TOTP */}
          {step === 'totp-recovery' && (
            <div data-testid="modal-totp-recovery-screen" className="space-y-4">
              <div className="rounded-xl bg-[#f0fdf4] border border-emerald-200 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-extrabold text-emerald-950">
                    Your Personal Google Authenticator 2FA Is Active!
                  </h3>
                  <p className="text-xs text-emerald-900/80 mt-0.5">
                    Save these 8 single-use backup codes offline in case you replace or lose your phone.
                  </p>
                </div>
              </div>

              {recoveryCodes.length > 0 && (
                <div className="bg-[#eef8fe] border border-[#c3e8fb] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0d2433]">
                      Single-Use Backup Recovery Codes
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (navigator.clipboard?.writeText) {
                          void navigator.clipboard.writeText(recoveryCodes.join('\n'));
                        }
                        setCopiedRecovery(true);
                        window.setTimeout(() => setCopiedRecovery(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 bg-[#0d2433] text-white text-[11px] font-bold cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedRecovery ? 'Copied All' : 'Copy Codes'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs font-bold text-[#0d2433]">
                    {recoveryCodes.map((rc) => (
                      <div
                        key={rc}
                        className="rounded-lg bg-white border border-[#c3e8fb] px-2 py-1.5 text-center tabular-nums"
                      >
                        {rc}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                data-testid="modal-totp-finish-btn"
                onClick={() => {
                  if (pendingSession) {
                    onAuthenticated({ ...pendingSession, totpJustEnabled: true });
                  } else {
                    onClose();
                  }
                }}
                className="btn-shine w-full rounded-xl py-3 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
              >
                Enter Dispatch &amp; Payments cPanel →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
