import React, { useCallback, useEffect, useState } from 'react';
import { Pause, Play, Plus, RefreshCw, Tag, Trash2 } from 'lucide-react';
import type { PromoCode } from '../types/dairy';
import { resolveApiUrl } from '../utils/wpConfig';

interface CpanelPromosPanelProps {
  getAuthHeaders: () => Record<string, string>;
}

export const CpanelPromosPanel: React.FC<CpanelPromosPanelProps> = ({ getAuthHeaders }) => {
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [type, setType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState('10');
  const [minOrderKes, setMinOrderKes] = useState('500');
  const [maxUses, setMaxUses] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [showAsBanner, setShowAsBanner] = useState(true);

  const loadPromos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/promos'), {
        headers: getAuthHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ kind: 'err', text: data.error || 'Unable to load promo codes.' });
        return;
      }
      setPromos(Array.isArray(data.promos) ? data.promos : []);
    } catch {
      setStatusMsg({ kind: 'err', text: 'Network error loading promo codes.' });
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    void loadPromos();
  }, [loadPromos]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/promos'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify({
          code,
          label,
          type,
          value: Number(value),
          minOrderKes: Number(minOrderKes || 0),
          ...(maxUses.trim() ? { maxUses: Number(maxUses) } : {}),
          ...(startsAt ? { startsAt } : {}),
          ...(expiresAt ? { expiresAt } : {}),
          active: true,
          showAsBanner,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ kind: 'err', text: data.error || 'Could not create promo code.' });
        return;
      }
      setPromos(Array.isArray(data.promos) ? data.promos : []);
      setCode('');
      setLabel('');
      setMaxUses('');
      setStartsAt('');
      setExpiresAt('');
      setStatusMsg({ kind: 'ok', text: `Created promo code ${data.promo?.code || ''}.` });
    } catch {
      setStatusMsg({ kind: 'err', text: 'Network error creating promo code.' });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (promo: PromoCode) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/promos/${encodeURIComponent(promo.id)}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'same-origin',
        body: JSON.stringify({ ...promo, active: !promo.active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ kind: 'err', text: data.error || 'Could not update promo code.' });
        return;
      }
      setPromos(Array.isArray(data.promos) ? data.promos : []);
      setStatusMsg({
        kind: 'ok',
        text: `${promo.code} is now ${!promo.active ? 'active' : 'paused'}.`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (promo: PromoCode) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/promos/${encodeURIComponent(promo.id)}`), {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ kind: 'err', text: data.error || 'Could not delete promo code.' });
        return;
      }
      setPromos(Array.isArray(data.promos) ? data.promos : []);
      setStatusMsg({ kind: 'ok', text: `Deleted promo code ${promo.code}.` });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#0a74b5]/15 pb-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0d2433] flex items-center gap-2">
            <Tag className="w-5 h-5 text-[#0a74b5]" />
            Promo Codes &amp; Scheduled Deals
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Server-validated coupon codes with minimum spend, expiry schedule, usage limits, and optional storefront banner display.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadPromos()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold border border-[#0a74b5]/25 text-[#0a74b5] bg-white hover:bg-[#f0f9ff] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {statusMsg && (
        <div
          className={`px-3.5 py-2.5 text-xs font-semibold border ${
            statusMsg.kind === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Create Promo Form */}
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="bg-[#f4fafe] border border-[#0a74b5]/20 p-4 sm:p-5 space-y-3"
      >
        <h3 className="text-sm font-extrabold text-[#0d2433] flex items-center gap-1.5">
          <Plus className="w-4 h-4 text-[#0a74b5]" />
          Create Promo Code or Scheduled Deal
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block text-[11px] font-bold text-slate-600">
            Code (e.g. FRESH10)
            <input
              type="text"
              required
              placeholder="FRESH10"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="mt-1 w-full px-3 py-2 text-sm font-mono font-bold border border-slate-300 bg-white uppercase"
            />
          </label>
          <label className="block text-[11px] font-bold text-slate-600 lg:col-span-2">
            Deal Title / Label
            <input
              type="text"
              required
              placeholder="Weekend Yoghurt Offer"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 bg-white"
            />
          </label>
          <label className="block text-[11px] font-bold text-slate-600">
            Discount Type
            <select
              value={type}
              onChange={(e) => setType(e.target.value === 'fixed' ? 'fixed' : 'percent')}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 bg-white"
            >
              <option value="percent">Percentage (%)</option>
              <option value="fixed">Fixed Amount (KES)</option>
            </select>
          </label>
          <label className="block text-[11px] font-bold text-slate-600">
            Value ({type === 'percent' ? '%' : 'KES'})
            <input
              type="number"
              required
              min={1}
              max={type === 'percent' ? 90 : 50000}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 bg-white"
            />
          </label>
          <label className="block text-[11px] font-bold text-slate-600">
            Min Order (KES)
            <input
              type="number"
              min={0}
              value={minOrderKes}
              onChange={(e) => setMinOrderKes(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 bg-white"
            />
          </label>
          <label className="block text-[11px] font-bold text-slate-600">
            Max Uses (optional)
            <input
              type="number"
              min={1}
              placeholder="Unlimited"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 bg-white"
            />
          </label>
          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0d2433] cursor-pointer">
              <input
                type="checkbox"
                checked={showAsBanner}
                onChange={(e) => setShowAsBanner(e.target.checked)}
                className="w-4 h-4 accent-[#0a74b5]"
              />
              Show in Shop Deal Banner
            </label>
          </div>
          <label className="block text-[11px] font-bold text-slate-600 lg:col-span-2">
            Starts At (optional)
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 bg-white"
            />
          </label>
          <label className="block text-[11px] font-bold text-slate-600 lg:col-span-2">
            Expires At (optional)
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 bg-white"
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={busy}
          data-testid="create-promo-btn"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold uppercase tracking-wider bg-[#0a74b5] text-white hover:bg-[#085f96] disabled:opacity-60 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Save Promo Code
        </button>
      </form>

      {/* Active & Saved Promos List */}
      {loading ? (
        <div className="text-sm text-slate-500 py-8 text-center">Loading promo codes...</div>
      ) : promos.length === 0 ? (
        <div className="border border-dashed border-[#0a74b5]/30 p-8 text-center text-sm text-slate-600">
          No promo codes yet. Create one above to run a weekend deal, school discount, or loyalty coupon.
        </div>
      ) : (
        <div className="overflow-x-auto border border-[#0a74b5]/15 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0d2433] text-white uppercase tracking-wider">
              <tr>
                <th className="px-3 py-2.5">Code</th>
                <th className="px-3 py-2.5">Offer</th>
                <th className="px-3 py-2.5">Rules</th>
                <th className="px-3 py-2.5">Usage</th>
                <th className="px-3 py-2.5">Schedule</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {promos.map((p) => (
                <tr key={p.id} className={!p.active ? 'bg-slate-50 text-slate-500' : ''}>
                  <td className="px-3 py-2.5 font-mono font-extrabold text-[#0a74b5]">
                    {p.code}
                    {p.showAsBanner && (
                      <span className="ml-1.5 font-sans text-[10px] font-bold bg-[#eef8fe] text-[#0a74b5] px-1.5 py-0.5">
                        BANNER
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-bold text-[#0d2433]">{p.label}</div>
                    <div className="text-slate-600">
                      {p.type === 'percent' ? `${p.value}% off` : `KES ${p.value.toLocaleString('en-KE')} off`}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    Min KES {p.minOrderKes.toLocaleString('en-KE')}
                  </td>
                  <td className="px-3 py-2.5 font-bold">
                    {p.usedCount}
                    {p.maxUses ? ` / ${p.maxUses}` : ' / ∞'}
                  </td>
                  <td className="px-3 py-2.5 text-[11px]">
                    {p.startsAt ? `From ${new Date(p.startsAt).toLocaleDateString('en-KE')}` : 'Immediate'}
                    <br />
                    {p.expiresAt ? `Until ${new Date(p.expiresAt).toLocaleDateString('en-KE')}` : 'No expiry'}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleActive(p)}
                      className="inline-flex items-center gap-1 px-2 py-1 mr-1.5 border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold cursor-pointer"
                    >
                      {p.active ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      {p.active ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(p)}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-rose-200 text-rose-700 hover:bg-rose-50 font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
