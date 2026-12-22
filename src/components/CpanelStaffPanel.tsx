import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  PauseCircle,
  PlayCircle,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AdminRole, PublicCpanelUser, UserTotpStatus } from '../types/dairy';
import { getAdminRoleLabel } from '../utils/whatsappDispatch';
import { resolveApiUrl } from '../utils/wpConfig';

interface CpanelStaffPanelProps {
  role: AdminRole;
  actor: string;
  getAuthHeaders: () => Record<string, string>;
  onTotpChanged?: () => void;
  onTokenRotated?: (adminToken: string) => void;
}

interface StaffAccessStatus {
  dispatcherConfigured: boolean;
  dispatcherSource: 'env' | 'cpanel' | 'none';
  ownerSource: 'env' | 'cpanel';
}

export const CpanelStaffPanel: React.FC<CpanelStaffPanelProps> = ({
  role,
  actor,
  getAuthHeaders,
  onTotpChanged,
  onTokenRotated,
}) => {
  const isOwner = role === 'owner';

  // Per-user independent Google Authenticator (TOTP 2FA) state
  const [myUserKey, setMyUserKey] = useState('');
  const [totpStatus, setTotpStatus] = useState<UserTotpStatus | null>(null);
  const [setupQrDataUrl, setSetupQrDataUrl] = useState<string | null>(null);
  const [setupManualKey, setSetupManualKey] = useState('');
  const [setupAccountName, setSetupAccountName] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [rotateCurrentCode, setRotateCurrentCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [disableCode, setDisableCode] = useState('');
  const [totpBusy, setTotpBusy] = useState(false);

  // Assigned Users CRUD (Owner Admin ONLY)
  const [users, setUsers] = useState<PublicCpanelUser[]>([]);
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('sales');
  const [newPasscode, setNewPasscode] = useState('');
  const [newRequireTotp, setNewRequireTotp] = useState(true);
  const [userBusy, setUserBusy] = useState(false);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [editingPasscodeUserId, setEditingPasscodeUserId] = useState<string | null>(null);
  const [nextUserPasscode, setNextUserPasscode] = useState('');

  // Legacy shared Dispatch Staff passcode (optional Owner control)
  const [legacyStatus, setLegacyStatus] = useState<StaffAccessStatus | null>(null);
  const [legacyPasscode, setLegacyPasscode] = useState('');
  const [busy, setBusy] = useState(false);

  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadPanelData = useCallback(async () => {
    try {
      const mePromise = fetch(resolveApiUrl('/api/admin/totp/me'), {
        headers: getAuthHeaders(),
        credentials: 'same-origin',
      });

      if (isOwner) {
        const [meRes, usersRes, staffRes] = await Promise.all([
          mePromise,
          fetch(resolveApiUrl('/api/admin/users'), {
            headers: getAuthHeaders(),
            credentials: 'same-origin',
          }),
          fetch(resolveApiUrl('/api/admin/staff-access'), {
            headers: getAuthHeaders(),
            credentials: 'same-origin',
          }),
        ]);

        const meData = await meRes.json().catch(() => ({}));
        if (meRes.ok && meData?.totp) {
          setTotpStatus(meData.totp);
          setMyUserKey(meData.userKey || '');
        }
        const usersData = await usersRes.json().catch(() => ({}));
        if (usersRes.ok && Array.isArray(usersData.users)) {
          setUsers(usersData.users);
        }
        const staffData = await staffRes.json().catch(() => ({}));
        if (staffRes.ok) {
          setLegacyStatus({
            dispatcherConfigured: Boolean(staffData.dispatcherConfigured),
            dispatcherSource: staffData.dispatcherSource || 'none',
            ownerSource: staffData.ownerSource || 'cpanel',
          });
        }
      } else {
        const meRes = await mePromise;
        const meData = await meRes.json().catch(() => ({}));
        if (meRes.ok && meData?.totp) {
          setTotpStatus(meData.totp);
          setMyUserKey(meData.userKey || '');
        }
      }
    } catch {
      setMsg({ kind: 'err', text: 'Unable to load user access and 2FA settings.' });
    }
  }, [getAuthHeaders, isOwner]);

  useEffect(() => {
    void loadPanelData();
  }, [loadPanelData]);

  // --- Independent Personal 2FA Actions ---
  const handleStartTotpSetup = async (currentCode?: string) => {
    setTotpBusy(true);
    setMsg(null);
    setRecoveryCodes(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/totp/setup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify({
          issuer: 'Limuru Dairy cPanel',
          ...(currentCode?.trim() ? { currentCode: currentCode.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.qrDataUrl) {
        setMsg({ kind: 'err', text: data.error || 'Unable to generate Google Authenticator QR code.' });
        return;
      }
      setSetupQrDataUrl(data.qrDataUrl);
      setSetupManualKey(data.manualKey || '');
      setSetupAccountName(data.accountName || actor);
      setSetupCode('');
    } finally {
      setTotpBusy(false);
    }
  };

  const handleVerifyTotpSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = setupCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setMsg({ kind: 'err', text: 'Enter the 6-digit code displayed in Google Authenticator.' });
      return;
    }
    setTotpBusy(true);
    setMsg(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/totp/verify-setup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify({
          code: cleanCode,
          ...(rotateCurrentCode.trim() ? { currentCode: rotateCurrentCode.trim() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ kind: 'err', text: data.error || 'Verification failed. Retry with a fresh 6-digit code.' });
        return;
      }
      if (typeof data.adminToken === 'string' && data.adminToken) {
        onTokenRotated?.(data.adminToken);
      }
      setSetupQrDataUrl(null);
      setSetupManualKey('');
      setSetupCode('');
      setRotateCurrentCode('');
      if (Array.isArray(data.recoveryCodes)) {
        setRecoveryCodes(data.recoveryCodes);
      }
      if (data.totp) {
        setTotpStatus(data.totp);
      }
      onTotpChanged?.();
      void loadPanelData();
      setMsg({
        kind: 'ok',
        text: `Personal Google Authenticator 2FA enabled for ${actor}. Earlier sessions were signed out. Save your 8 backup codes below.`,
      });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disableCode.trim()) {
      setMsg({ kind: 'err', text: 'Enter your current 6-digit Authenticator code or recovery code.' });
      return;
    }
    setTotpBusy(true);
    setMsg(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/totp/disable'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify({ code: disableCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ kind: 'err', text: data.error || 'Could not disable Google Authenticator 2FA.' });
        return;
      }
      if (typeof data.adminToken === 'string' && data.adminToken) {
        onTokenRotated?.(data.adminToken);
      }
      setDisableCode('');
      setRecoveryCodes(null);
      if (data.totp) setTotpStatus(data.totp);
      onTotpChanged?.();
      void loadPanelData();
      setMsg({ kind: 'ok', text: 'Your personal Google Authenticator 2FA has been removed and earlier sessions were signed out.' });
    } finally {
      setTotpBusy(false);
    }
  };

  // --- Owner Admin User Assignment Actions ---
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2 || newUsername.trim().length < 3 || !newPhone.trim() || newPasscode.trim().length < 8) {
      setMsg({
        kind: 'err',
        text: 'Fill in Full Name, Username (3+ chars), Kenyan WhatsApp Phone, and Passcode (8+ chars).',
      });
      return;
    }
    setUserBusy(true);
    setMsg(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/users'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify({
          name: newName.trim(),
          username: newUsername.trim(),
          phone: newPhone.trim(),
          email: newEmail.trim() || undefined,
          role: newRole,
          passcode: newPasscode.trim(),
          requireTotp: newRequireTotp,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.user) {
        setMsg({ kind: 'err', text: data.error || 'Could not create user account.' });
        return;
      }
      setUsers((prev) => [data.user as PublicCpanelUser, ...prev]);
      setNewName('');
      setNewUsername('');
      setNewPhone('');
      setNewEmail('');
      setNewPasscode('');
      setMsg({
        kind: 'ok',
        text: `Created ${getAdminRoleLabel(data.user.role)} account for ${data.user.name} (@${data.user.username}). They can now enroll their own Google Authenticator when signing in.`,
      });
    } finally {
      setUserBusy(false);
    }
  };

  const handlePatchUser = async (
    userId: string,
    patch: Record<string, unknown>,
    successText: string
  ) => {
    setUserBusy(true);
    setMsg(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/users/${encodeURIComponent(userId)}`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.user) {
        setMsg({ kind: 'err', text: data.error || 'Could not update user.' });
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === userId ? (data.user as PublicCpanelUser) : u)));
      setEditingPasscodeUserId(null);
      setNextUserPasscode('');
      setMsg({ kind: 'ok', text: successText });
    } finally {
      setUserBusy(false);
    }
  };

  const handleDeleteUser = async (userId: string, userName: string) => {
    setUserBusy(true);
    setMsg(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/users/${encodeURIComponent(userId)}`), {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ kind: 'err', text: data.error || 'Could not remove user.' });
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      setConfirmDeleteUserId(null);
      setMsg({ kind: 'ok', text: `Removed cPanel access for ${userName}.` });
    } finally {
      setUserBusy(false);
    }
  };

  const handleSetLegacyDispatcher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (legacyPasscode.trim().length < 8) {
      setMsg({ kind: 'err', text: 'Use at least 8 characters for the shared Dispatch passcode.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/staff-access'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify({ dispatcherPasscode: legacyPasscode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ kind: 'err', text: data.error || 'Could not save shared Dispatch passcode.' });
        return;
      }
      setLegacyPasscode('');
      setLegacyStatus({
        dispatcherConfigured: true,
        dispatcherSource: 'cpanel',
        ownerSource: legacyStatus?.ownerSource || 'cpanel',
      });
      setMsg({ kind: 'ok', text: 'Shared Dispatch Staff passcode updated.' });
    } finally {
      setBusy(false);
    }
  };

  const handleClearLegacyDispatcher = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/staff-access'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify({ clearDispatcher: true }),
      });
      if (res.ok) {
        setLegacyStatus({
          dispatcherConfigured: false,
          dispatcherSource: 'none',
          ownerSource: legacyStatus?.ownerSource || 'cpanel',
        });
        setMsg({ kind: 'ok', text: 'Shared Dispatch Staff passcode disabled.' });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#0a74b5]/15 pb-4">
        <h2 className="text-xl font-extrabold text-[#0d2433] flex items-center gap-2">
          <Users className="w-5 h-5 text-[#0a74b5]" />
          {isOwner
            ? 'Assigned Users & Independent Google Authenticator (2FA)'
            : 'My Independent Google Authenticator (2FA)'}
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          {isOwner
            ? 'Create Order Tracker & Salesperson accounts, manage access, and configure your own independent Google Authenticator secret.'
            : `Signed in as ${actor} (${getAdminRoleLabel(role)}). Your 2FA key is stored independently from all other users.`}
        </p>
      </div>

      {msg && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold border ${
            msg.kind === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* SECTION 1 (ALL ROLES): My Independent Google Authenticator 2FA */}
      <div
        data-testid="cmd-totp-panel"
        className="rounded-2xl border border-[#0a74b5]/25 bg-white p-5 sm:p-6 space-y-4 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#0a74b5]/10 pb-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] flex items-center justify-center text-[#0a74b5] shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#0d2433]">
                My Google Authenticator 2FA ({actor || 'Current User'})
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Independent TOTP key bound exclusively to your login (
                <span className="font-mono text-[11px]">{myUserKey || actor}</span>
                ). Other staff accounts keep their own separate QR codes &amp; secrets.
              </p>
            </div>
          </div>
          <span
            data-testid="cmd-totp-status-badge"
            className={`rounded-lg text-[11px] font-bold uppercase px-2.5 py-1 ${
              totpStatus?.enabled
                ? 'bg-emerald-700 text-white'
                : 'bg-amber-100 text-amber-900 border border-amber-200'
            }`}
          >
            {totpStatus?.enabled
              ? totpStatus.source === 'env'
                ? '2FA Active · Server Env'
                : 'Personal 2FA Active'
              : 'Personal 2FA Not Set'}
          </span>
        </div>

        {recoveryCodes && recoveryCodes.length > 0 && (
          <div
            data-testid="totp-recovery-codes-box"
            className="rounded-xl bg-[#eef8fe] border border-[#0a74b5]/30 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0d2433]">
                  Save Your 8 Single-Use Recovery Codes
                </h4>
                <p className="text-[11px] text-slate-600">
                  Keep these offline. Each code unlocks your account once if you lose your phone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (navigator.clipboard?.writeText) {
                    void navigator.clipboard.writeText(recoveryCodes.join('\n'));
                  }
                  setCopiedRecovery(true);
                  window.setTimeout(() => setCopiedRecovery(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 bg-[#0d2433] text-white text-[11px] font-bold uppercase tracking-wider cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedRecovery ? 'Copied Codes' : 'Copy All Codes'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs font-bold text-[#0d2433]">
              {recoveryCodes.map((rc) => (
                <div
                  key={rc}
                  className="rounded-lg bg-white border border-[#c3e8fb] px-2.5 py-1.5 text-center tabular-nums"
                >
                  {rc}
                </div>
              ))}
            </div>
          </div>
        )}

        {!totpStatus?.enabled ? (
          !setupQrDataUrl ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                Scan a unique 160-bit QR key with Google Authenticator or Authy on your own phone.
              </p>
              <button
                type="button"
                disabled={totpBusy}
                data-testid="start-totp-setup-btn"
                onClick={() => void handleStartTotpSetup()}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                <QrCode className="w-4 h-4" />
                <span>{totpBusy ? 'Generating QR...' : 'Set Up My Google Authenticator'}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center rounded-xl bg-[#f8fcff] border border-[#c3e8fb] p-4">
              <div className="md:col-span-4 flex flex-col items-center justify-center rounded-xl bg-white border border-[#c3e8fb] p-3">
                <img
                  src={setupQrDataUrl}
                  alt="Scan with Google Authenticator app"
                  data-testid="totp-qr-image"
                  className="w-44 h-44 object-contain"
                />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mt-1.5 text-center">
                  {setupAccountName || actor}
                </span>
              </div>

              <form onSubmit={(e) => void handleVerifyTotpSetup(e)} className="md:col-span-8 space-y-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#0a74b5]">
                    Step 1 · Scan QR or Copy Personal Setup Key
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <code
                      data-testid="totp-manual-secret"
                      className="rounded-lg px-2.5 py-1 bg-white border border-[#c3e8fb] font-mono text-xs font-bold text-[#0d2433] select-all"
                    >
                      {setupManualKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(setupManualKey)}
                      className="text-[11px] font-bold text-[#0a74b5] hover:underline cursor-pointer"
                    >
                      Copy Key
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="totp-setup-verify-code"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#0d2433] mb-1"
                  >
                    Step 2 · Enter 6-Digit Code to Activate
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      id="totp-setup-verify-code"
                      data-testid="totp-setup-verify-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={8}
                      placeholder="123456"
                      value={setupCode}
                      onChange={(e) => setSetupCode(e.target.value)}
                      className="w-full sm:w-44 rounded-lg px-3 py-2 text-sm font-mono tracking-[0.2em] border border-slate-300 bg-white text-[#0d2433]"
                    />
                    <button
                      type="submit"
                      disabled={totpBusy}
                      data-testid="totp-verify-enable-btn"
                      className="rounded-lg px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                    >
                      {totpBusy ? 'Verifying...' : 'Verify & Enable My 2FA'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSetupQrDataUrl(null);
                        setSetupManualKey('');
                        setSetupCode('');
                      }}
                      className="rounded-lg px-3 py-2 border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )
        ) : (
          <div className="space-y-3 rounded-xl bg-[#f0fdf4]/70 border border-emerald-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
              <div className="flex items-center gap-2 font-semibold text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Personal 2FA active ({totpStatus.issuer}) ·{' '}
                  <strong className="tabular-nums">{totpStatus.remainingRecoveryCodes}</strong> backup codes left
                </span>
              </div>
            </div>

            {totpStatus.source === 'env' ? (
              <p className="text-[11px] text-slate-600 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                Primary Owner 2FA is locked via <code className="font-mono">CMD_TOTP_SECRET</code> environment config. Assigned staff still use their own personal 2FA keys.
              </p>
            ) : (
              <div className="space-y-2.5 pt-2 border-t border-emerald-200/80">
                {setupQrDataUrl ? (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center rounded-xl bg-white border border-[#c3e8fb] p-4">
                    <div className="md:col-span-4 flex flex-col items-center justify-center rounded-xl bg-white border border-[#c3e8fb] p-3">
                      <img
                        src={setupQrDataUrl}
                        alt="Scan replacement key with Google Authenticator app"
                        className="w-40 h-40 object-contain"
                      />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mt-1 text-center">
                        {setupAccountName || actor}
                      </span>
                    </div>
                    <form onSubmit={(e) => void handleVerifyTotpSetup(e)} className="md:col-span-8 space-y-2.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#0a74b5]">
                        New Replacement Key
                      </div>
                      <code className="inline-block rounded-lg px-2.5 py-1 bg-[#eef8fe] border border-[#c3e8fb] font-mono text-xs font-bold text-[#0d2433] select-all">
                        {setupManualKey}
                      </code>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={8}
                          placeholder="New 6-digit code"
                          value={setupCode}
                          onChange={(e) => setSetupCode(e.target.value)}
                          className="w-full sm:w-44 rounded-lg px-3 py-1.5 text-xs font-mono border border-slate-300 bg-white"
                        />
                        <button
                          type="submit"
                          disabled={totpBusy}
                          className="rounded-lg px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          Confirm New 2FA Key
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSetupQrDataUrl(null);
                            setSetupManualKey('');
                            setSetupCode('');
                            setRotateCurrentCode('');
                          }}
                          className="rounded-lg px-3 py-1.5 border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleStartTotpSetup(rotateCurrentCode);
                    }}
                    className="flex flex-col sm:flex-row sm:items-center gap-2"
                  >
                    <span className="text-[11px] font-bold text-slate-600">Replace 2FA Key:</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Current 6-digit code or backup code"
                      value={rotateCurrentCode}
                      onChange={(e) => setRotateCurrentCode(e.target.value)}
                      className="flex-1 max-w-xs rounded-lg px-3 py-1.5 text-xs font-mono border border-slate-300 bg-white"
                    />
                    <button
                      type="submit"
                      disabled={totpBusy || !rotateCurrentCode.trim()}
                      className="rounded-lg px-3 py-1.5 border border-[#0a74b5]/40 text-[#0a74b5] hover:bg-[#eef8fe] text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      Verify &amp; Rotate Key
                    </button>
                  </form>
                )}

                <form
                  onSubmit={(e) => void handleDisableTotp(e)}
                  className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-emerald-200/80"
                >
                  <span className="text-[11px] font-bold text-slate-600">Disable My 2FA:</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Enter 6-digit code or backup code"
                    value={disableCode}
                    onChange={(e) => setDisableCode(e.target.value)}
                    className="flex-1 max-w-xs rounded-lg px-3 py-1.5 text-xs font-mono border border-slate-300 bg-white"
                  />
                  <button
                    type="submit"
                    disabled={totpBusy}
                    className="rounded-lg px-3 py-1.5 border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    Disable My 2FA
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>

      {/* SECTION 2 (OWNER ONLY): Assign Order Trackers & Salespeople */}
      {isOwner && (
        <>
          <form
            onSubmit={(e) => void handleCreateUser(e)}
            data-testid="create-cpanel-user-form"
            className="rounded-2xl border border-[#c3e8fb] bg-white p-5 sm:p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#eef8fe] pb-3">
              <UserPlus className="w-5 h-5 text-[#0a74b5]" />
              <div>
                <h3 className="text-sm font-extrabold text-[#0d2433]">
                  Assign New User (Order Tracker or Salesperson)
                </h3>
                <p className="text-xs text-slate-600">
                  Order Trackers view Orders, Dispatched Orders &amp; Payments Made and assign orders to Salespeople. Salespeople sign in to deliver their assigned orders via WhatsApp. Each user gets their own Google Authenticator 2FA.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <label className="block">
                <span className="text-xs font-bold text-[#0d2433]">Full Name</span>
                <input
                  type="text"
                  required
                  data-testid="new-user-name-input"
                  placeholder="e.g. Jane Wanjiku"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm text-[#0d2433]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#0d2433]">Username</span>
                <input
                  type="text"
                  required
                  data-testid="new-user-username-input"
                  placeholder="e.g. sales.jane or tracker.john"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm font-mono text-[#0d2433]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#0d2433]">WhatsApp Phone (Kenya)</span>
                <input
                  type="tel"
                  required
                  data-testid="new-user-phone-input"
                  placeholder="0712 345 678"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm text-[#0d2433]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#0d2433]">Email (Optional · for Google Sign-In)</span>
                <input
                  type="email"
                  data-testid="new-user-email-input"
                  placeholder="staff@limurudairy.co.ke"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm text-[#0d2433]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#0d2433]">Assigned Role</span>
                <select
                  data-testid="new-user-role-select"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as AdminRole)}
                  className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm font-semibold text-[#0d2433]"
                >
                  <option value="sales">Salesperson (WhatsApp Delivery Only)</option>
                  <option value="tracker">Order Tracker (Orders, Dispatches &amp; Payments)</option>
                  <option value="dispatcher">Dispatch Clerk</option>
                  <option value="owner">Co-Owner Admin (Full Access)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#0d2433]">Passcode (≥ 8 chars)</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  data-testid="new-user-passcode-input"
                  placeholder="Minimum 8 characters"
                  value={newPasscode}
                  onChange={(e) => setNewPasscode(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm text-[#0d2433]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0d2433] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newRequireTotp}
                  onChange={(e) => setNewRequireTotp(e.target.checked)}
                />
                <span>Prompt user to enroll their personal Google Authenticator 2FA on first sign-in</span>
              </label>

              <button
                type="submit"
                disabled={userBusy}
                data-testid="create-cpanel-user-submit-btn"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0a74b5] hover:bg-[#0d2433] text-white px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                <UserPlus className="w-4 h-4" />
                <span>{userBusy ? 'Assigning...' : 'Assign User Account'}</span>
              </button>
            </div>
          </form>

          {/* Assigned Staff Roster Table */}
          <div className="rounded-2xl border border-[#c3e8fb] bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#0d2433]">
                Assigned Order Trackers &amp; Salespeople ({users.length})
              </h3>
              <span className="text-[11px] font-semibold text-slate-500">
                Each user maintains an independent encrypted Google Authenticator key
              </span>
            </div>

            {users.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No individual Order Trackers or Salespeople assigned yet. Add your first user above.
              </p>
            ) : (
              <div className="divide-y divide-[#eef8fe]">
                {users.map((u) => (
                  <div
                    key={u.id}
                    data-testid={`cpanel-user-row-${u.username}`}
                    className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#0d2433]">{u.name}</span>
                        <code className="rounded bg-[#eef8fe] px-2 py-0.5 text-[11px] font-bold text-[#0a74b5]">
                          @{u.username}
                        </code>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            u.role === 'sales'
                              ? 'bg-emerald-100 text-emerald-800'
                              : u.role === 'tracker'
                                ? 'bg-sky-100 text-sky-900'
                                : 'bg-[#0d2433] text-white'
                          }`}
                        >
                          {getAdminRoleLabel(u.role)}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            u.totpEnabled
                              ? 'bg-emerald-700 text-white'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {u.totpEnabled ? '2FA Enrolled' : '2FA Pending'}
                        </span>
                        {!u.active && (
                          <span className="rounded px-2 py-0.5 text-[10px] font-bold uppercase bg-rose-100 text-rose-800">
                            Paused
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3">
                        <span>WhatsApp: {u.phone}</span>
                        {u.email && <span>Email: {u.email}</span>}
                        {u.lastLoginAt && <span>Last active: {new Date(u.lastLoginAt).toLocaleString()}</span>}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Change role for ${u.name}`}
                        value={u.role}
                        disabled={userBusy}
                        onChange={(e) =>
                          void handlePatchUser(
                            u.id,
                            { role: e.target.value },
                            `Updated role for ${u.name} to ${getAdminRoleLabel(e.target.value as AdminRole)}.`
                          )
                        }
                        className="rounded-lg border border-[#c3e8fb] bg-[#eef8fe]/50 px-2.5 py-1.5 text-xs font-bold text-[#0d2433]"
                      >
                        <option value="sales">Salesperson</option>
                        <option value="tracker">Order Tracker</option>
                        <option value="dispatcher">Dispatch Clerk</option>
                        <option value="owner">Owner Admin</option>
                      </select>

                      <button
                        type="button"
                        disabled={userBusy}
                        onClick={() =>
                          void handlePatchUser(
                            u.id,
                            { active: !u.active },
                            u.active ? `Paused access for ${u.name}.` : `Re-activated access for ${u.name}.`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-[#0d2433] cursor-pointer"
                      >
                        {u.active ? <PauseCircle className="w-3.5 h-3.5 text-amber-700" /> : <PlayCircle className="w-3.5 h-3.5 text-emerald-700" />}
                        <span>{u.active ? 'Pause' : 'Activate'}</span>
                      </button>

                      {u.totpEnabled && (
                        <button
                          type="button"
                          disabled={userBusy}
                          onClick={() =>
                            void handlePatchUser(
                              u.id,
                              { resetTotp: true },
                              `Cleared Google Authenticator key for ${u.name}. They will enroll a fresh QR code on next login.`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 px-2.5 py-1.5 text-xs font-bold text-amber-900 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Reset 2FA</span>
                        </button>
                      )}

                      {editingPasscodeUserId === u.id ? (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="password"
                            minLength={8}
                            placeholder="New 8+ passcode"
                            value={nextUserPasscode}
                            onChange={(e) => setNextUserPasscode(e.target.value)}
                            className="w-32 rounded-lg border border-[#c3e8fb] px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            disabled={userBusy || nextUserPasscode.trim().length < 8}
                            onClick={() =>
                              void handlePatchUser(
                                u.id,
                                { passcode: nextUserPasscode.trim() },
                                `Rotated passcode for ${u.name}.`
                              )
                            }
                            className="rounded-lg bg-[#0a74b5] text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPasscodeUserId(null);
                              setNextUserPasscode('');
                            }}
                            className="text-[11px] font-bold text-slate-500 px-1.5 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPasscodeUserId(u.id);
                            setNextUserPasscode('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#c3e8fb] bg-[#eef8fe] hover:bg-[#dff1fb] px-2.5 py-1.5 text-xs font-bold text-[#0a74b5] cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Passcode</span>
                        </button>
                      )}

                      {confirmDeleteUserId === u.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={userBusy}
                            onClick={() => void handleDeleteUser(u.id, u.name)}
                            className="rounded-lg bg-rose-600 text-white px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUserId(null)}
                            className="rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-bold text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUserId(u.id)}
                          className="rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 p-1.5 cursor-pointer"
                          aria-label={`Remove user ${u.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Optional Legacy Shared Dispatch Passcode */}
          <form
            onSubmit={(e) => void handleSetLegacyDispatcher(e)}
            className="rounded-2xl border border-[#0a74b5]/20 bg-white p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#0d2433] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0a74b5]" />
                <span>Optional Shared Dispatch Clerk Passcode (No Username)</span>
              </h3>
              <span className="text-[11px] font-bold text-slate-500">
                {legacyStatus?.dispatcherConfigured ? 'Configured' : 'Not Set (Recommended: use per-user accounts above)'}
              </span>
            </div>
            {legacyStatus?.dispatcherSource === 'env' ? (
              <p className="text-xs text-slate-600">
                Managed by <code className="font-mono">DISPATCHER_PASSCODE</code> in server environment variables.
              </p>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="password"
                  minLength={8}
                  placeholder="Optional shared Dispatch Clerk passcode (8+ chars)"
                  value={legacyPasscode}
                  onChange={(e) => setLegacyPasscode(e.target.value)}
                  className="flex-1 rounded-xl px-3 py-2 text-sm border border-slate-300"
                />
                <button
                  type="submit"
                  disabled={busy}
                  data-testid="save-dispatcher-passcode-btn"
                  className="rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-wider bg-[#0a74b5] text-white hover:bg-[#085f96] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  Save Shared Passcode
                </button>
                {legacyStatus?.dispatcherConfigured && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleClearLegacyDispatcher()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Disable</span>
                  </button>
                )}
              </div>
            )}
          </form>
        </>
      )}
    </div>
  );
};
