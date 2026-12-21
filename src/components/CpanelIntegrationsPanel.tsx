import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Mail,
  MessageSquare,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { resolveApiUrl } from '../utils/wpConfig';

interface MaskedSecret {
  configured: boolean;
  hint: string;
  source: 'cpanel' | 'env' | 'none';
}

interface IntegrationsStatus {
  mpesa: {
    env: 'sandbox' | 'production';
    transactionType: 'CustomerBuyGoodsOnline' | 'CustomerPayBillOnline';
    shortCode: string;
    tillNumber: string;
    partyB: string;
    callbackUrl: string;
    consumerKey: MaskedSecret;
    consumerSecret: MaskedSecret;
    passkey: MaskedSecret;
    callbackSecret: MaskedSecret;
    isConfigured: boolean;
  };
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    from: string;
    pass: MaskedSecret;
    isConfigured: boolean;
  };
  whatsapp: {
    phoneNumberId: string;
    notifyDispatchTo: string;
    cloudToken: MaskedSecret;
    verifyToken: MaskedSecret;
    appSecret: MaskedSecret;
    isConfigured: boolean;
  };
  sms: {
    atUsername: string;
    atSenderId: string;
    twilioAccountSid: string;
    twilioSmsFrom: string;
    twilioWhatsappFrom: string;
    atApiKey: MaskedSecret;
    twilioAuthToken: MaskedSecret;
    isConfigured: boolean;
  };
  updatedAt?: string;
  updatedBy?: string;
}

interface CpanelIntegrationsPanelProps {
  buildHeaders: (extra?: Record<string, string>) => Record<string, string>;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

function SecretBadge({ field }: { field: MaskedSecret }) {
  if (!field.configured) {
    return (
      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
        Not Set
      </span>
    );
  }
  return (
    <span className="rounded bg-[#f0fdf4] border border-[#bbf7d0] px-1.5 py-0.5 text-[10px] font-bold text-[#15803d]">
      {field.source === 'env' ? 'Server Env' : 'Saved'} · {field.hint}
    </span>
  );
}

export function CpanelIntegrationsPanel({
  buildHeaders,
  onSuccess,
  onError,
}: CpanelIntegrationsPanelProps) {
  const [status, setStatus] = useState<IntegrationsStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingMpesa, setTestingMpesa] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // M-Pesa fields
  const [mpesaEnv, setMpesaEnv] = useState<'sandbox' | 'production'>('sandbox');
  const [mpesaTxType, setMpesaTxType] = useState<
    'CustomerBuyGoodsOnline' | 'CustomerPayBillOnline'
  >('CustomerBuyGoodsOnline');
  const [mpesaShortCode, setMpesaShortCode] = useState('');
  const [mpesaTill, setMpesaTill] = useState('');
  const [mpesaPartyB, setMpesaPartyB] = useState('');
  const [mpesaCallbackUrl, setMpesaCallbackUrl] = useState('');
  const [mpesaConsumerKey, setMpesaConsumerKey] = useState('');
  const [mpesaConsumerSecret, setMpesaConsumerSecret] = useState('');
  const [mpesaPasskey, setMpesaPasskey] = useState('');
  const [mpesaCallbackSecret, setMpesaCallbackSecret] = useState('');

  // SMTP fields
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');
  const [smtpPass, setSmtpPass] = useState('');

  // WhatsApp fields
  const [waPhoneId, setWaPhoneId] = useState('');
  const [waDispatchTo, setWaDispatchTo] = useState('');
  const [waCloudToken, setWaCloudToken] = useState('');
  const [waVerifyToken, setWaVerifyToken] = useState('');
  const [waAppSecret, setWaAppSecret] = useState('');

  // SMS fields
  const [atUsername, setAtUsername] = useState('');
  const [atSenderId, setAtSenderId] = useState('');
  const [atApiKey, setAtApiKey] = useState('');
  const [twilioSid, setTwilioSid] = useState('');
  const [twilioSmsFrom, setTwilioSmsFrom] = useState('');
  const [twilioWaFrom, setTwilioWaFrom] = useState('');
  const [twilioToken, setTwilioToken] = useState('');

  const hydrateFromStatus = (data: IntegrationsStatus) => {
    setStatus(data);
    setMpesaEnv(data.mpesa.env);
    setMpesaTxType(data.mpesa.transactionType);
    setMpesaShortCode(data.mpesa.shortCode);
    setMpesaTill(data.mpesa.tillNumber);
    setMpesaPartyB(data.mpesa.partyB);
    setMpesaCallbackUrl(data.mpesa.callbackUrl);
    setSmtpHost(data.smtp.host);
    setSmtpPort(String(data.smtp.port || 587));
    setSmtpSecure(Boolean(data.smtp.secure));
    setSmtpUser(data.smtp.user);
    setSmtpFrom(data.smtp.from);
    setWaPhoneId(data.whatsapp.phoneNumberId);
    setWaDispatchTo(data.whatsapp.notifyDispatchTo);
    setAtUsername(data.sms.atUsername);
    setAtSenderId(data.sms.atSenderId);
    setTwilioSid(data.sms.twilioAccountSid);
    setTwilioSmsFrom(data.sms.twilioSmsFrom);
    setTwilioWaFrom(data.sms.twilioWhatsappFrom);
  };

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/integrations'), {
        headers: buildHeaders(),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        integrations?: IntegrationsStatus;
        error?: string;
      };
      if (!res.ok || !json.integrations) {
        onError(json.error || 'Unable to load payment & notification settings.');
        return;
      }
      hydrateFromStatus(json.integrations);
    } catch {
      onError('Network error while loading integrations vault.');
    } finally {
      setLoading(false);
    }
  }, [buildHeaders, onError]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const clearSecretInputs = () => {
    setMpesaConsumerKey('');
    setMpesaConsumerSecret('');
    setMpesaPasskey('');
    setMpesaCallbackSecret('');
    setSmtpPass('');
    setWaCloudToken('');
    setWaVerifyToken('');
    setWaAppSecret('');
    setAtApiKey('');
    setTwilioToken('');
  };

  const savePayload = async (payload: Record<string, unknown>, label: string) => {
    setSaving(true);
    setTestResult(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/integrations'), {
        method: 'PUT',
        headers: buildHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        integrations?: IntegrationsStatus;
        error?: string;
      };
      if (!res.ok || !json.integrations) {
        onError(json.error || 'Could not save encrypted credentials.');
        return;
      }
      hydrateFromStatus(json.integrations);
      clearSecretInputs();
      onSuccess(`${label} encrypted & saved securely. Secret inputs were cleared from this browser.`);
    } catch {
      onError('Network error while saving encrypted credentials.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestMpesa = async () => {
    setTestingMpesa(true);
    setTestResult(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/integrations/test-mpesa'), {
        method: 'POST',
        headers: buildHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      setTestResult({
        ok: Boolean(res.ok && json.ok),
        message: json.message || (res.ok ? 'Connected!' : 'Connection failed.'),
      });
    } catch {
      setTestResult({ ok: false, message: 'Network error while testing Daraja connection.' });
    } finally {
      setTestingMpesa(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#0d2433] text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#8fd5f7]" />
          </div>
          <div>
            <h2 className="text-base font-bold">Encrypted Sandbox &amp; Live Credentials Vault</h2>
            <p className="text-xs text-white/75 mt-0.5 max-w-2xl">
              Keys entered here are encrypted with AES-256-GCM on the server and never sent back to the browser in plaintext. Leave any secret input blank to keep the currently saved key.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void fetchStatus()}
          className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-bold cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Status</span>
        </button>
      </div>

      {/* M-Pesa Daraja Card */}
      <div className="bg-white border border-[#c3e8fb] rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#eef8fe] pb-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-[#16a34a]" />
            <div>
              <h3 className="text-sm font-bold text-[#0d2433]">Safaricom M-Pesa Daraja (STK Push)</h3>
              <p className="text-xs text-[#0d2433]/65">
                Start in Sandbox to test prompts safely, then switch to Production with your live Till/PayBill keys.
              </p>
            </div>
          </div>
          <span
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${
              status?.mpesa.isConfigured
                ? 'bg-[#f0fdf4] text-[#15803d] border border-[#bbf7d0]'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {status?.mpesa.isConfigured
              ? `Ready · ${status.mpesa.env}`
              : 'Preview Mode'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Environment</span>
            <select
              value={mpesaEnv}
              onChange={(e) => setMpesaEnv(e.target.value as 'sandbox' | 'production')}
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-semibold text-[#0d2433]"
            >
              <option value="sandbox">Sandbox (Testing)</option>
              <option value="production">Production (Live M-Pesa)</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Transaction Type</span>
            <select
              value={mpesaTxType}
              onChange={(e) =>
                setMpesaTxType(
                  e.target.value as 'CustomerBuyGoodsOnline' | 'CustomerPayBillOnline'
                )
              }
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-semibold text-[#0d2433]"
            >
              <option value="CustomerBuyGoodsOnline">Buy Goods Till</option>
              <option value="CustomerPayBillOnline">PayBill</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Business ShortCode</span>
            <input
              type="text"
              inputMode="numeric"
              value={mpesaShortCode}
              onChange={(e) => setMpesaShortCode(e.target.value)}
              placeholder="e.g. 174379 (sandbox)"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Buy Goods Till Number</span>
            <input
              type="text"
              inputMode="numeric"
              value={mpesaTill}
              onChange={(e) => setMpesaTill(e.target.value)}
              placeholder="Till # (optional for PayBill)"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Party B (Optional)</span>
            <input
              type="text"
              inputMode="numeric"
              value={mpesaPartyB}
              onChange={(e) => setMpesaPartyB(e.target.value)}
              placeholder="Defaults to Till or ShortCode"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Callback URL (Optional)</span>
            <input
              type="url"
              value={mpesaCallbackUrl}
              onChange={(e) => setMpesaCallbackUrl(e.target.value)}
              placeholder="https://yourdomain.co.ke/api/mpesa/callback"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0d2433]">Consumer Key</span>
              {status && <SecretBadge field={status.mpesa.consumerKey} />}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={mpesaConsumerKey}
              onChange={(e) => setMpesaConsumerKey(e.target.value)}
              placeholder="Enter to set or replace"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0d2433]">Consumer Secret</span>
              {status && <SecretBadge field={status.mpesa.consumerSecret} />}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={mpesaConsumerSecret}
              onChange={(e) => setMpesaConsumerSecret(e.target.value)}
              placeholder="Enter to set or replace"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0d2433]">Daraja Passkey</span>
              {status && <SecretBadge field={status.mpesa.passkey} />}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={mpesaPasskey}
              onChange={(e) => setMpesaPasskey(e.target.value)}
              placeholder="Enter to set or replace"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>

          <label className="block space-y-1 sm:col-span-2 lg:col-span-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0d2433]">Callback Signing Secret (Optional)</span>
              {status && <SecretBadge field={status.mpesa.callbackSecret} />}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={mpesaCallbackSecret}
              onChange={(e) => setMpesaCallbackSecret(e.target.value)}
              placeholder="Leave blank to use automatic ephemeral HMAC key"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
        </div>

        {testResult && (
          <div
            className={`rounded-xl p-3 text-xs font-semibold flex items-center gap-2 border ${
              testResult.ok
                ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]'
                : 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{testResult.message}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={testingMpesa || saving}
            onClick={() => void handleTestMpesa()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#eef8fe] hover:bg-[#dff1fb] border border-[#c3e8fb] text-[#0d2433] px-4 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Wifi className={`w-4 h-4 text-[#0a74b5] ${testingMpesa ? 'animate-pulse' : ''}`} />
            <span>{testingMpesa ? 'Testing Daraja...' : 'Test M-Pesa Connection'}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void savePayload(
                {
                  mpesa: {
                    env: mpesaEnv,
                    transactionType: mpesaTxType,
                    shortCode: mpesaShortCode,
                    tillNumber: mpesaTill,
                    partyB: mpesaPartyB,
                    callbackUrl: mpesaCallbackUrl,
                    consumerKey: mpesaConsumerKey,
                    consumerSecret: mpesaConsumerSecret,
                    passkey: mpesaPasskey,
                    callbackSecret: mpesaCallbackSecret,
                  },
                },
                'M-Pesa Daraja credentials'
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[#0d2433] hover:bg-[#0a74b5] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save M-Pesa Settings</span>
          </button>
        </div>
      </div>

      {/* SMTP Email Card */}
      <div className="bg-white border border-[#c3e8fb] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-[#eef8fe] pb-3">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-[#0a74b5]" />
            <h3 className="text-sm font-bold text-[#0d2433]">SMTP Email Notifications &amp; OTP</h3>
          </div>
          <span
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${
              status?.smtp.isConfigured
                ? 'bg-[#f0fdf4] text-[#15803d] border border-[#bbf7d0]'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {status?.smtp.isConfigured ? 'Configured' : 'Not Configured'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">SMTP Host</span>
            <input
              type="text"
              value={smtpHost}
              onChange={(e) => setSmtpHost(e.target.value)}
              placeholder="smtp.gmail.com"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Port</span>
            <input
              type="number"
              value={smtpPort}
              onChange={(e) => setSmtpPort(e.target.value)}
              placeholder="587"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Username / Email</span>
            <input
              type="text"
              value={smtpUser}
              onChange={(e) => setSmtpUser(e.target.value)}
              placeholder="orders@limurudairy.co.ke"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0d2433]">SMTP Password / App Pass</span>
              {status && <SecretBadge field={status.smtp.pass} />}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={smtpPass}
              onChange={(e) => setSmtpPass(e.target.value)}
              placeholder="Enter to set or replace"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">From Address</span>
            <input
              type="text"
              value={smtpFrom}
              onChange={(e) => setSmtpFrom(e.target.value)}
              placeholder="Limuru Dairy <info@limurudairy.co.ke>"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="flex items-center gap-2 pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={smtpSecure}
              onChange={(e) => setSmtpSecure(e.target.checked)}
              className="rounded border-[#c3e8fb]"
            />
            <span className="text-xs font-semibold text-[#0d2433]">Use SSL/TLS (port 465)</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void savePayload(
                {
                  smtp: {
                    host: smtpHost,
                    port: Number(smtpPort) || 587,
                    secure: smtpSecure,
                    user: smtpUser,
                    from: smtpFrom,
                    pass: smtpPass,
                  },
                },
                'SMTP Email settings'
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[#0d2433] hover:bg-[#0a74b5] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save SMTP Settings</span>
          </button>
        </div>
      </div>

      {/* WhatsApp Cloud API Card */}
      <div className="bg-white border border-[#c3e8fb] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-[#eef8fe] pb-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#16a34a]" />
            <h3 className="text-sm font-bold text-[#0d2433]">WhatsApp Business Cloud API</h3>
          </div>
          <span
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${
              status?.whatsapp.isConfigured
                ? 'bg-[#f0fdf4] text-[#15803d] border border-[#bbf7d0]'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {status?.whatsapp.isConfigured ? 'Configured' : 'Link Mode'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Phone Number ID</span>
            <input
              type="text"
              value={waPhoneId}
              onChange={(e) => setWaPhoneId(e.target.value)}
              placeholder="Meta WhatsApp Phone ID"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Dispatch Alert Number</span>
            <input
              type="text"
              value={waDispatchTo}
              onChange={(e) => setWaDispatchTo(e.target.value)}
              placeholder="0713833814"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0d2433]">Cloud Access Token</span>
              {status && <SecretBadge field={status.whatsapp.cloudToken} />}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={waCloudToken}
              onChange={(e) => setWaCloudToken(e.target.value)}
              placeholder="Enter to set or replace"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0d2433]">Webhook Verify Token</span>
              {status && <SecretBadge field={status.whatsapp.verifyToken} />}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={waVerifyToken}
              onChange={(e) => setWaVerifyToken(e.target.value)}
              placeholder="Enter to set or replace"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0d2433]">Meta App Secret (HMAC)</span>
              {status && <SecretBadge field={status.whatsapp.appSecret} />}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={waAppSecret}
              onChange={(e) => setWaAppSecret(e.target.value)}
              placeholder="Enter to set or replace"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void savePayload(
                {
                  whatsapp: {
                    phoneNumberId: waPhoneId,
                    notifyDispatchTo: waDispatchTo,
                    cloudToken: waCloudToken,
                    verifyToken: waVerifyToken,
                    appSecret: waAppSecret,
                  },
                },
                'WhatsApp Cloud API credentials'
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[#0d2433] hover:bg-[#0a74b5] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save WhatsApp Settings</span>
          </button>
        </div>
      </div>

      {/* SMS Gateway Card */}
      <div className="bg-white border border-[#c3e8fb] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-[#eef8fe] pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#0a74b5]" />
            <h3 className="text-sm font-bold text-[#0d2433]">SMS Gateway (Africa&apos;s Talking / Twilio)</h3>
          </div>
          <span
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase ${
              status?.sms.isConfigured
                ? 'bg-[#f0fdf4] text-[#15803d] border border-[#bbf7d0]'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {status?.sms.isConfigured ? 'Configured' : 'Not Configured'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Africa&apos;s Talking Username</span>
            <input
              type="text"
              value={atUsername}
              onChange={(e) => setAtUsername(e.target.value)}
              placeholder="sandbox or live username"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">AT Sender ID (Optional)</span>
            <input
              type="text"
              value={atSenderId}
              onChange={(e) => setAtSenderId(e.target.value)}
              placeholder="LIMURU"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0d2433]">AT API Key</span>
              {status && <SecretBadge field={status.sms.atApiKey} />}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={atApiKey}
              onChange={(e) => setAtApiKey(e.target.value)}
              placeholder="Enter to set or replace"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Twilio Account SID</span>
            <input
              type="text"
              value={twilioSid}
              onChange={(e) => setTwilioSid(e.target.value)}
              placeholder="AC..."
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-[#0d2433]">Twilio SMS From</span>
            <input
              type="text"
              value={twilioSmsFrom}
              onChange={(e) => setTwilioSmsFrom(e.target.value)}
              placeholder="+1..."
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0d2433]">Twilio Auth Token</span>
              {status && <SecretBadge field={status.sms.twilioAuthToken} />}
            </div>
            <input
              type="password"
              autoComplete="new-password"
              value={twilioToken}
              onChange={(e) => setTwilioToken(e.target.value)}
              placeholder="Enter to set or replace"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2 lg:col-span-3">
            <span className="text-[11px] font-bold text-[#0d2433]">Twilio WhatsApp From (Optional)</span>
            <input
              type="text"
              value={twilioWaFrom}
              onChange={(e) => setTwilioWaFrom(e.target.value)}
              placeholder="whatsapp:+14155238886"
              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void savePayload(
                {
                  sms: {
                    atUsername,
                    atSenderId,
                    atApiKey,
                    twilioAccountSid: twilioSid,
                    twilioSmsFrom,
                    twilioWhatsappFrom: twilioWaFrom,
                    twilioAuthToken: twilioToken,
                  },
                },
                'SMS gateway settings'
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[#0d2433] hover:bg-[#0a74b5] text-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save SMS Settings</span>
          </button>
        </div>
      </div>

      {status?.updatedAt && (
        <p className="text-[11px] text-[#0d2433]/60 text-right">
          Last vault update: {new Date(status.updatedAt).toLocaleString('en-KE')}
          {status.updatedBy ? ` by ${status.updatedBy}` : ''}
        </p>
      )}
    </div>
  );
}
