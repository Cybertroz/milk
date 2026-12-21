import React, { useState } from 'react';
import { Eye, EyeOff, Plus, RotateCcw, Save, Trash2, Truck } from 'lucide-react';
import type { DeliveryZone, SiteEditableContent } from '../types/dairy';
import { DELIVERY_ZONES, FREE_DELIVERY_THRESHOLD_KES } from '../utils/catalog';
import {
  getFreeDeliveryThresholdKes,
  getResolvedDeliveryZones,
} from '../utils/siteContent';

interface CpanelDeliveryPanelProps {
  draft: SiteEditableContent;
  onUpdateDraft: (updater: (prev: SiteEditableContent) => SiteEditableContent) => void;
  onSaveDraft: (override?: SiteEditableContent) => Promise<void>;
  saving: boolean;
}

export const CpanelDeliveryPanel: React.FC<CpanelDeliveryPanelProps> = ({
  draft,
  onUpdateDraft,
  onSaveDraft,
  saving,
}) => {
  const zones = getResolvedDeliveryZones(draft);
  const thresholdKes = getFreeDeliveryThresholdKes(draft);
  const deletedIds = new Set(draft.deletedDeliveryZoneIds ?? []);

  const [newZoneLabel, setNewZoneLabel] = useState('');
  const [newZoneRegion, setNewZoneRegion] = useState('Kiambu County');
  const [newZoneFee, setNewZoneFee] = useState('250');
  const [newZoneFreeOver, setNewZoneFreeOver] = useState(String(thresholdKes));
  const [newZoneEta, setNewZoneEta] = useState('Same-day chilled route');
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const handleThresholdChange = (val: string) => {
    const parsed = Math.max(0, Math.min(500000, Math.round(Number(val) || 0)));
    onUpdateDraft((prev) => ({
      ...prev,
      freeDeliveryThresholdKes: parsed,
    }));
  };

  const handleApplyThresholdToAll = () => {
    onUpdateDraft((prev) => {
      const currentThreshold = getFreeDeliveryThresholdKes(prev);
      const nextZones = getResolvedDeliveryZones(prev).map((z) => ({
        ...z,
        freeOverKes: currentThreshold,
      }));
      return {
        ...prev,
        deliveryZones: nextZones,
      };
    });
    setFormMsg(`Applied KES ${thresholdKes.toLocaleString('en-KE')} threshold to all zones. Remember to Save.`);
  };

  const handleUpdateZone = (zoneId: string, patch: Partial<DeliveryZone>) => {
    onUpdateDraft((prev) => ({
      ...prev,
      deliveryZones: getResolvedDeliveryZones(prev).map((z) =>
        z.id === zoneId ? { ...z, ...patch } : z
      ),
    }));
  };

  const handleDeleteZone = (zone: DeliveryZone) => {
    if (zones.length <= 1) {
      setFormMsg('At least one delivery zone must remain active.');
      return;
    }
    onUpdateDraft((prev) => {
      const remaining = getResolvedDeliveryZones(prev).filter((z) => z.id !== zone.id);
      const nextDeleted = new Set(prev.deletedDeliveryZoneIds ?? []);
      if (!zone.isCustom) {
        nextDeleted.add(zone.id);
      }
      return {
        ...prev,
        deliveryZones: remaining,
        deletedDeliveryZoneIds: Array.from(nextDeleted),
      };
    });
    setFormMsg(`Removed zone "${zone.label}". Click Save Delivery Settings to publish.`);
  };

  const handleRestoreDefaults = () => {
    onUpdateDraft((prev) => {
      const current = getResolvedDeliveryZones(prev);
      const customZones = current.filter((z) => z.isCustom);
      const thr = getFreeDeliveryThresholdKes(prev);
      const builtIns = DELIVERY_ZONES.map((z) => ({
        ...z,
        freeOverKes: thr,
        visible: true,
        isCustom: false,
      }));
      return {
        ...prev,
        deliveryZones: [...builtIns, ...customZones],
        deletedDeliveryZoneIds: [],
      };
    });
    setFormMsg('Restored default delivery zones. Click Save Delivery Settings to publish.');
  };

  const handleAddZone = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newZoneLabel.trim();
    if (label.length < 3) {
      setFormMsg('Enter a delivery area name (e.g. Nakuru Town & Naivasha).');
      return;
    }
    const slug = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);
    const id = `${slug || 'zone'}-${Date.now().toString(36).slice(-4)}`;
    const feeKes = Math.max(0, Math.min(50000, Math.round(Number(newZoneFee) || 0)));
    const freeOverKes = Math.max(0, Math.min(500000, Math.round(Number(newZoneFreeOver) || thresholdKes)));
    const newZone: DeliveryZone = {
      id,
      label,
      region: newZoneRegion.trim() || 'Kiambu County',
      feeKes,
      freeOverKes,
      eta: newZoneEta.trim() || 'Daily chilled dispatch',
      visible: true,
      isCustom: true,
    };
    onUpdateDraft((prev) => ({
      ...prev,
      deliveryZones: [...getResolvedDeliveryZones(prev), newZone],
    }));
    setNewZoneLabel('');
    setFormMsg(`Added "${label}". Click Save Delivery Settings to publish.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#0a74b5]/15 pb-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0d2433] flex items-center gap-2">
            <Truck className="w-5 h-5 text-[#0a74b5]" />
            Delivery Zones &amp; Free-Delivery Minimum
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Adjust Kiambu &amp; Nairobi fees, ETAs, and free-delivery thresholds live—used by both the cart and server-side checkout.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {deletedIds.size > 0 && (
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold border border-[#0a74b5]/25 text-[#0a74b5] bg-white hover:bg-[#f0f9ff] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Default Zones ({deletedIds.size})
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSaveDraft()}
            data-testid="save-delivery-zones-btn"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold uppercase tracking-wider bg-[#0a74b5] text-white hover:bg-[#085f96] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Delivery Settings'}
          </button>
        </div>
      </div>

      {formMsg && (
        <div className="px-3.5 py-2.5 text-xs font-semibold bg-[#eef8fe] border border-[#0a74b5]/25 text-[#0d2433]">
          {formMsg}
        </div>
      )}

      {/* Global Free-Delivery Threshold */}
      <div className="bg-[#f4fafe] border border-[#0a74b5]/20 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <label
            htmlFor="global-free-delivery-threshold"
            className="block text-xs font-extrabold uppercase tracking-wider text-[#0a74b5]"
          >
            Global Free-Delivery Minimum (KES)
          </label>
          <p className="text-xs text-slate-600">
            Default was KES {FREE_DELIVERY_THRESHOLD_KES.toLocaleString('en-KE')}. Applies to cart progress bar and new zones.
          </p>
          <input
            id="global-free-delivery-threshold"
            type="number"
            min={0}
            max={500000}
            step={50}
            value={thresholdKes}
            onChange={(e) => handleThresholdChange(e.target.value)}
            className="mt-1 w-48 px-3 py-2 text-sm font-bold border border-[#0a74b5]/30 bg-white text-[#0d2433]"
          />
        </div>
        <button
          type="button"
          onClick={handleApplyThresholdToAll}
          className="px-3.5 py-2 text-xs font-bold border border-[#0a74b5] text-[#0a74b5] bg-white hover:bg-[#e8f5fc] cursor-pointer whitespace-nowrap"
        >
          Apply to All Zones
        </button>
      </div>

      {/* Existing Zones Editor */}
      <div className="space-y-3">
        {zones.map((zone) => (
          <div
            key={zone.id}
            className={`border p-4 bg-white transition-colors ${
              zone.visible === false ? 'border-slate-300 opacity-75' : 'border-[#0a74b5]/20'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono bg-[#eef8fe] text-[#0a74b5] px-2 py-0.5 font-bold">
                  {zone.id}
                </span>
                {zone.isCustom && (
                  <span className="text-[11px] font-bold uppercase text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5">
                    Custom
                  </span>
                )}
                {zone.visible === false && (
                  <span className="text-[11px] font-bold uppercase text-slate-600 bg-slate-100 px-2 py-0.5">
                    Hidden
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleUpdateZone(zone.id, { visible: zone.visible === false })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {zone.visible === false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {zone.visible === false ? 'Show' : 'Hide'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteZone(zone)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <label className="block text-[11px] font-bold text-slate-600 lg:col-span-2">
                Area Label
                <input
                  type="text"
                  value={zone.label}
                  onChange={(e) => handleUpdateZone(zone.id, { label: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 text-sm border border-slate-300 text-[#0d2433]"
                />
              </label>
              <label className="block text-[11px] font-bold text-slate-600">
                Region
                <input
                  type="text"
                  value={zone.region}
                  onChange={(e) => handleUpdateZone(zone.id, { region: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 text-sm border border-slate-300 text-[#0d2433]"
                />
              </label>
              <label className="block text-[11px] font-bold text-slate-600">
                Delivery Fee (KES)
                <input
                  type="number"
                  min={0}
                  max={50000}
                  value={zone.feeKes}
                  onChange={(e) =>
                    handleUpdateZone(zone.id, {
                      feeKes: Math.max(0, Math.round(Number(e.target.value) || 0)),
                    })
                  }
                  className="mt-1 w-full px-2.5 py-1.5 text-sm border border-slate-300 text-[#0d2433]"
                />
              </label>
              <label className="block text-[11px] font-bold text-slate-600">
                Free Over (KES)
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={zone.freeOverKes}
                  onChange={(e) =>
                    handleUpdateZone(zone.id, {
                      freeOverKes: Math.max(0, Math.round(Number(e.target.value) || 0)),
                    })
                  }
                  className="mt-1 w-full px-2.5 py-1.5 text-sm border border-slate-300 text-[#0d2433]"
                />
              </label>
              <label className="block text-[11px] font-bold text-slate-600 sm:col-span-2 lg:col-span-5">
                Estimated Delivery (ETA)
                <input
                  type="text"
                  value={zone.eta}
                  onChange={(e) => handleUpdateZone(zone.id, { eta: e.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 text-sm border border-slate-300 text-[#0d2433]"
                />
              </label>
            </div>
          </div>
        ))}
      </div>

      {/* Add New Zone */}
      <form
        onSubmit={handleAddZone}
        className="bg-[#f8fbfe] border border-[#0a74b5]/20 p-4 sm:p-5 space-y-3"
      >
        <h3 className="text-sm font-extrabold text-[#0d2433] flex items-center gap-1.5">
          <Plus className="w-4 h-4 text-[#0a74b5]" />
          Add New Delivery Zone
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            placeholder="Area name (e.g. Karen & Langata)"
            value={newZoneLabel}
            onChange={(e) => setNewZoneLabel(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 bg-white lg:col-span-2"
          />
          <input
            type="text"
            placeholder="Region"
            value={newZoneRegion}
            onChange={(e) => setNewZoneRegion(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 bg-white"
          />
          <input
            type="number"
            min={0}
            placeholder="Fee (KES)"
            value={newZoneFee}
            onChange={(e) => setNewZoneFee(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 bg-white"
          />
          <input
            type="number"
            min={0}
            placeholder="Free Over (KES)"
            value={newZoneFreeOver}
            onChange={(e) => setNewZoneFreeOver(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 bg-white"
          />
          <input
            type="text"
            placeholder="ETA (e.g. Next-day morning van)"
            value={newZoneEta}
            onChange={(e) => setNewZoneEta(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 bg-white sm:col-span-2 lg:col-span-4"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-extrabold uppercase tracking-wider bg-[#0d2433] text-white hover:bg-[#0a74b5] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Zone
          </button>
        </div>
      </form>
    </div>
  );
};
