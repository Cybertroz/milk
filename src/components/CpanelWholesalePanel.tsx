import React, { useMemo, useState } from 'react';
import {
  Boxes,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  DairyBundle,
  Product,
  SiteEditableContent,
  WholesalePack,
} from '../types/dairy';
import { HOME_BUNDLES, WHOLESALE_PACKS } from '../utils/catalog';
import {
  COOP_STOCK_IMAGE_LIBRARY,
  getResolvedBundles,
  getResolvedProducts,
  getResolvedWholesalePacks,
} from '../utils/siteContent';
import { ResilientImage } from './BrandMark';

interface CpanelWholesalePanelProps {
  draft: SiteEditableContent;
  savingCms: boolean;
  onCommitSiteContent: (
    next: SiteEditableContent,
    successMessage: string
  ) => Promise<boolean>;
  onOpenImagePicker: (label: string, onSelect: (url: string) => void) => void;
  onError: (msg: string) => void;
}

export function CpanelWholesalePanel({
  draft,
  savingCms,
  onCommitSiteContent,
  onOpenImagePicker,
  onError,
}: CpanelWholesalePanelProps) {
  const [subView, setSubView] = useState<'packs' | 'bundles'>('packs');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [showDeletedPacks, setShowDeletedPacks] = useState(false);
  const [showDeletedBundles, setShowDeletedBundles] = useState(false);

  const allProducts: Product[] = useMemo(() => getResolvedProducts(draft), [draft]);
  const allPacks: WholesalePack[] = useMemo(
    () => getResolvedWholesalePacks(draft),
    [draft]
  );
  const allBundles: DairyBundle[] = useMemo(
    () => getResolvedBundles(draft),
    [draft]
  );
  const deletedPackIds = draft.deletedWholesalePackIds ?? [];
  const deletedBundleIds = draft.deletedBundleIds ?? [];

  // Wholesale pack editor state
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [packName, setPackName] = useState('');
  const [packBrand, setPackBrand] = useState<WholesalePack['brand']>('Relish');
  const [packLabel, setPackLabel] = useState('12 × 500ml Chilled Crate');
  const [packProductId, setPackProductId] = useState('long-life-milk-500ml');
  const [packUnits, setPackUnits] = useState('12');
  const [packRetailKes, setPackRetailKes] = useState('1080');
  const [packWholesaleKes, setPackWholesaleKes] = useState('950');
  const [packMinCrates, setPackMinCrates] = useState('1');
  const [packImage, setPackImage] = useState(COOP_STOCK_IMAGE_LIBRARY[3].url);

  // Bundle editor state
  const [editingBundleId, setEditingBundleId] = useState<string | null>(null);
  const [bundleTitle, setBundleTitle] = useState('');
  const [bundleSubtitle, setBundleSubtitle] = useState('');
  const [bundleBadge, setBundleBadge] = useState('Free Delivery · Value Bundle');
  const [bundleSummary, setBundleSummary] = useState('');
  const [bundleFrequency, setBundleFrequency] = useState('');
  const [bundleTotalKes, setBundleTotalKes] = useState('1500');
  const [bundleImage, setBundleImage] = useState(COOP_STOCK_IMAGE_LIBRARY[3].url);

  const resetPackForm = () => {
    setEditingPackId(null);
    setPackName('');
    setPackBrand('Relish');
    setPackLabel('12 × 500ml Chilled Crate');
    setPackProductId(allProducts[0]?.id ?? 'long-life-milk-500ml');
    setPackUnits('12');
    setPackRetailKes('1080');
    setPackWholesaleKes('950');
    setPackMinCrates('1');
    setPackImage(COOP_STOCK_IMAGE_LIBRARY[3].url);
  };

  const resetBundleForm = () => {
    setEditingBundleId(null);
    setBundleTitle('');
    setBundleSubtitle('');
    setBundleBadge('Free Delivery · Value Bundle');
    setBundleSummary('');
    setBundleFrequency('');
    setBundleTotalKes('1500');
    setBundleImage(COOP_STOCK_IMAGE_LIBRARY[3].url);
  };

  const handleSavePack = async () => {
    const cleanName = packName.trim();
    const wholesaleNum = Math.round(Number(packWholesaleKes) || 0);
    const retailNum = Math.max(wholesaleNum, Math.round(Number(packRetailKes) || wholesaleNum));
    const unitsNum = Math.max(1, Math.round(Number(packUnits) || 12));
    const minNum = Math.max(1, Math.round(Number(packMinCrates) || 1));

    if (!cleanName || wholesaleNum < 1) {
      onError('Enter a wholesale pack name and valid wholesale price in KES.');
      return;
    }

    const savingsKes = Math.max(0, retailNum - wholesaleNum);
    const savingsPct = retailNum > 0 ? Math.round((savingsKes / retailNum) * 100) : 0;

    let nextPacks: WholesalePack[];
    if (editingPackId) {
      nextPacks = allPacks.map((p) =>
        p.id === editingPackId
          ? {
              ...p,
              name: cleanName,
              brand: packBrand,
              packLabel: packLabel.trim() || 'Wholesale Crate',
              productId: packProductId,
              unitsPerCrate: unitsNum,
              retailTotalKes: retailNum,
              wholesalePriceKes: wholesaleNum,
              savingsKes,
              savingsPct,
              minCrates: minNum,
              image: packImage,
            }
          : p
      );
    } else {
      const slug = cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 30);
      const newPack: WholesalePack = {
        id: `crate-${slug || 'pack'}-${Date.now().toString(36).slice(-4)}`,
        productId: packProductId,
        name: cleanName,
        brand: packBrand,
        packLabel: packLabel.trim() || 'Wholesale Crate',
        unitsPerCrate: unitsNum,
        retailTotalKes: retailNum,
        wholesalePriceKes: wholesaleNum,
        savingsKes,
        savingsPct,
        minCrates: minNum,
        image: packImage,
        visible: true,
        isCustom: true,
      };
      nextPacks = [newPack, ...allPacks];
    }

    const ok = await onCommitSiteContent(
      { ...draft, wholesalePacks: nextPacks },
      editingPackId
        ? `Updated wholesale pack "${cleanName}".`
        : `Added wholesale pack "${cleanName}".`
    );
    if (ok) resetPackForm();
  };

  const handleDeletePack = async (pack: WholesalePack) => {
    const isBuiltIn = !pack.isCustom && WHOLESALE_PACKS.some((p) => p.id === pack.id);
    const nextPacks = allPacks.filter((p) => p.id !== pack.id);
    const nextDeleted = isBuiltIn
      ? Array.from(new Set([...deletedPackIds, pack.id]))
      : deletedPackIds;
    setConfirmDeleteKey(null);
    if (editingPackId === pack.id) resetPackForm();
    await onCommitSiteContent(
      { ...draft, wholesalePacks: nextPacks, deletedWholesalePackIds: nextDeleted },
      `Removed wholesale pack "${pack.name}".`
    );
  };

  const handleRestorePack = async (packId: string) => {
    const builtIn = WHOLESALE_PACKS.find((p) => p.id === packId);
    if (!builtIn) return;
    const nextPacks = [...allPacks, { ...builtIn, visible: true, isCustom: false }];
    const nextDeleted = deletedPackIds.filter((id) => id !== packId);
    await onCommitSiteContent(
      { ...draft, wholesalePacks: nextPacks, deletedWholesalePackIds: nextDeleted },
      `Restored wholesale pack "${builtIn.name}".`
    );
  };

  const handleSaveBundle = async () => {
    const cleanTitle = bundleTitle.trim();
    const totalNum = Math.round(Number(bundleTotalKes) || 0);
    if (!cleanTitle || totalNum < 1) {
      onError('Enter a starter bundle title and valid total price in KES.');
      return;
    }

    let nextBundles: DairyBundle[];
    if (editingBundleId) {
      nextBundles = allBundles.map((b) =>
        b.id === editingBundleId
          ? {
              ...b,
              title: cleanTitle,
              subtitle: bundleSubtitle.trim(),
              badge: bundleBadge.trim() || 'Value Bundle',
              contentsSummary: bundleSummary.trim(),
              frequencyLabel: bundleFrequency.trim() || undefined,
              totalKes: totalNum,
              image: bundleImage,
            }
          : b
      );
    } else {
      const slug = cleanTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 30);
      const newBundle: DairyBundle = {
        id: `bundle-${slug || 'pack'}-${Date.now().toString(36).slice(-4)}`,
        title: cleanTitle,
        subtitle: bundleSubtitle.trim(),
        badge: bundleBadge.trim() || 'Value Bundle',
        contentsSummary: bundleSummary.trim(),
        items: [],
        totalKes: totalNum,
        ...(bundleFrequency.trim() ? { frequencyLabel: bundleFrequency.trim() } : {}),
        image: bundleImage,
        visible: true,
        isCustom: true,
      };
      nextBundles = [newBundle, ...allBundles];
    }

    const ok = await onCommitSiteContent(
      { ...draft, bundles: nextBundles },
      editingBundleId
        ? `Updated bundle "${cleanTitle}".`
        : `Added bundle "${cleanTitle}".`
    );
    if (ok) resetBundleForm();
  };

  const handleDeleteBundle = async (bundle: DairyBundle) => {
    const isBuiltIn = !bundle.isCustom && HOME_BUNDLES.some((b) => b.id === bundle.id);
    const nextBundles = allBundles.filter((b) => b.id !== bundle.id);
    const nextDeleted = isBuiltIn
      ? Array.from(new Set([...deletedBundleIds, bundle.id]))
      : deletedBundleIds;
    setConfirmDeleteKey(null);
    if (editingBundleId === bundle.id) resetBundleForm();
    await onCommitSiteContent(
      { ...draft, bundles: nextBundles, deletedBundleIds: nextDeleted },
      `Removed bundle "${bundle.title}".`
    );
  };

  const handleRestoreBundle = async (bundleId: string) => {
    const builtIn = HOME_BUNDLES.find((b) => b.id === bundleId);
    if (!builtIn) return;
    const nextBundles = [...allBundles, { ...builtIn, visible: true, isCustom: false }];
    const nextDeleted = deletedBundleIds.filter((id) => id !== bundleId);
    await onCommitSiteContent(
      { ...draft, bundles: nextBundles, deletedBundleIds: nextDeleted },
      `Restored bundle "${builtIn.title}".`
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#c3e8fb] rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] text-[#0a74b5] flex items-center justify-center">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0d2433]">
                Wholesale Packs &amp; Starter Bundles
              </h2>
              <p className="text-xs text-[#0d2433]/65">
                Adjust bulk school, hotel, and distributor crate pricing synced live to the Wholesale Quote Estimator and server quotes API.
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-[#eef8fe] p-1 border border-[#c3e8fb] self-start">
            <button
              type="button"
              onClick={() => setSubView('packs')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                subView === 'packs'
                  ? 'bg-[#0d2433] text-white'
                  : 'text-[#0d2433] hover:bg-white/70'
              }`}
            >
              Wholesale Crates ({allPacks.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('bundles')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                subView === 'bundles'
                  ? 'bg-[#0d2433] text-white'
                  : 'text-[#0d2433] hover:bg-white/70'
              }`}
            >
              Starter Bundles ({allBundles.length})
            </button>
          </div>
        </div>

        {subView === 'packs' ? (
          <div className="space-y-6">
            {/* Add/Edit Wholesale Pack Form */}
            <div className="bg-[#f7fbff] border border-[#c3e8fb] rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0a74b5]">
                  {editingPackId ? 'Edit Wholesale Crate' : 'Add New Wholesale Crate'}
                </h3>
                {editingPackId && (
                  <button
                    type="button"
                    onClick={resetPackForm}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0d2433]/70 hover:text-[#0d2433] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel Edit</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Pack Name</span>
                  <input
                    type="text"
                    value={packName}
                    onChange={(e) => setPackName(e.target.value)}
                    placeholder="e.g. Relish Vanilla Yoghurt"
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Crate Label</span>
                  <input
                    type="text"
                    value={packLabel}
                    onChange={(e) => setPackLabel(e.target.value)}
                    placeholder="12 × 500ml Chilled Crate"
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Brand</span>
                  <select
                    value={packBrand}
                    onChange={(e) => setPackBrand(e.target.value as WholesalePack['brand'])}
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  >
                    <option value="Relish">Relish</option>
                    <option value="Limuru Fresh">Limuru Fresh</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Linked Retail Product</span>
                  <select
                    value={packProductId}
                    onChange={(e) => setPackProductId(e.target.value)}
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  >
                    {allProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.size})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Units / Crate</span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={packUnits}
                    onChange={(e) => setPackUnits(e.target.value)}
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Retail Equivalent (KES)</span>
                  <input
                    type="number"
                    min={1}
                    value={packRetailKes}
                    onChange={(e) => setPackRetailKes(e.target.value)}
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Wholesale Price (KES)</span>
                  <input
                    type="number"
                    min={1}
                    value={packWholesaleKes}
                    onChange={(e) => setPackWholesaleKes(e.target.value)}
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Min Crates</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={packMinCrates}
                    onChange={(e) => setPackMinCrates(e.target.value)}
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#c3e8fb] p-1 overflow-hidden">
                    <ResilientImage src={packImage} alt="" className="w-full h-full object-contain" />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenImagePicker('Select Wholesale Pack Image', (url) => setPackImage(url))
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#c3e8fb] px-3 py-2 text-xs font-bold text-[#0d2433] hover:bg-[#eef8fe] cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#0a74b5]" />
                    <span>Pick Image</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={savingCms}
                  onClick={() => void handleSavePack()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0d2433] hover:bg-[#0a74b5] text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                >
                  {editingPackId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>{editingPackId ? 'Save Crate Changes' : 'Add Wholesale Crate'}</span>
                </button>
              </div>
            </div>

            {/* List of Wholesale Packs */}
            <div className="divide-y divide-[#eef8fe] border border-[#c3e8fb] rounded-xl overflow-hidden">
              {allPacks.map((pack) => {
                const isVisible = pack.visible !== false;
                return (
                  <div
                    key={pack.id}
                    className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-lg bg-[#f4fafe] border border-[#c3e8fb] p-1 shrink-0">
                        <ResilientImage src={pack.image} alt={pack.name} className="w-full h-full object-contain" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-[#0d2433] truncate">
                            {pack.name}
                          </span>
                          <span className="rounded bg-[#eef8fe] px-1.5 py-0.5 text-[10px] font-bold text-[#0a74b5]">
                            {pack.brand}
                          </span>
                          <span className="rounded bg-[#f0fdf4] px-1.5 py-0.5 text-[10px] font-bold text-[#15803d]">
                            Save {pack.savingsPct}%
                          </span>
                        </div>
                        <div className="text-[11px] text-[#0d2433]/65 mt-0.5 tabular-nums">
                          {pack.packLabel} · Wholesale <strong>KES {pack.wholesalePriceKes}</strong> (Retail KES {pack.retailTotalKes})
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPackId(pack.id);
                          setPackName(pack.name);
                          setPackBrand(pack.brand);
                          setPackLabel(pack.packLabel);
                          setPackProductId(pack.productId);
                          setPackUnits(String(pack.unitsPerCrate));
                          setPackRetailKes(String(pack.retailTotalKes));
                          setPackWholesaleKes(String(pack.wholesalePriceKes));
                          setPackMinCrates(String(pack.minCrates));
                          setPackImage(pack.image);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#eef8fe] text-[#0d2433] text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = allPacks.map((p) =>
                            p.id === pack.id ? { ...p, visible: !isVisible } : p
                          );
                          void onCommitSiteContent(
                            { ...draft, wholesalePacks: next },
                            `Wholesale pack "${pack.name}" is now ${!isVisible ? 'visible' : 'hidden'}.`
                          );
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                          isVisible ? 'bg-[#f0fdf4] text-[#15803d]' : 'bg-[#fef2f2] text-[#991b1b]'
                        }`}
                      >
                        {isVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{isVisible ? 'Shown' : 'Hidden'}</span>
                      </button>

                      {confirmDeleteKey === `pack:${pack.id}` ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeletePack(pack)}
                            className="px-2 py-1.5 rounded-lg bg-[#dc2626] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-2 py-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0d2433] text-[11px] font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(`pack:${pack.id}`)}
                          aria-label={`Delete wholesale pack ${pack.name}`}
                          className="p-1.5 rounded-lg bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {allPacks.length === 0 && (
                <p className="p-5 text-center text-xs text-[#0d2433]/65">
                  No wholesale packs configured yet.
                </p>
              )}
            </div>

            {deletedPackIds.length > 0 && (
              <div className="border border-rose-200 rounded-xl bg-rose-50/40 p-3 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowDeletedPacks((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-bold text-rose-800 cursor-pointer"
                >
                  <span>Restore Removed Built-In Crates ({deletedPackIds.length})</span>
                  <span>{showDeletedPacks ? 'Hide' : 'Show'}</span>
                </button>
                {showDeletedPacks && (
                  <div className="divide-y divide-rose-100 pt-1">
                    {deletedPackIds.map((pid) => {
                      const builtIn = WHOLESALE_PACKS.find((p) => p.id === pid);
                      if (!builtIn) return null;
                      return (
                        <div key={pid} className="py-2 flex items-center justify-between gap-2">
                          <span className="text-xs text-[#0d2433] truncate">
                            {builtIn.name} · KES {builtIn.wholesalePriceKes}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleRestorePack(pid)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#c3e8fb] text-[#0a74b5] text-[11px] font-bold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Add/Edit Bundle Form */}
            <div className="bg-[#f7fbff] border border-[#c3e8fb] rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0a74b5]">
                  {editingBundleId ? 'Edit Starter Bundle' : 'Add New Starter Bundle'}
                </h3>
                {editingBundleId && (
                  <button
                    type="button"
                    onClick={resetBundleForm}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0d2433]/70 hover:text-[#0d2433] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel Edit</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Bundle Title</span>
                  <input
                    type="text"
                    value={bundleTitle}
                    onChange={(e) => setBundleTitle(e.target.value)}
                    placeholder="e.g. Breakfast Box"
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Badge</span>
                  <input
                    type="text"
                    value={bundleBadge}
                    onChange={(e) => setBundleBadge(e.target.value)}
                    placeholder="Free Delivery · Most Popular"
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Total Price (KES)</span>
                  <input
                    type="number"
                    min={1}
                    value={bundleTotalKes}
                    onChange={(e) => setBundleTotalKes(e.target.value)}
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>

                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-bold text-[#0d2433]">Subtitle</span>
                  <input
                    type="text"
                    value={bundleSubtitle}
                    onChange={(e) => setBundleSubtitle(e.target.value)}
                    placeholder="Built for school mornings, tea & parfaits"
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0d2433]">Frequency Note (Optional)</span>
                  <input
                    type="text"
                    value={bundleFrequency}
                    onChange={(e) => setBundleFrequency(e.target.value)}
                    placeholder="Weekly van drop"
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>

                <label className="block space-y-1 sm:col-span-2 lg:col-span-3">
                  <span className="text-[11px] font-bold text-[#0d2433]">Contents Summary</span>
                  <input
                    type="text"
                    value={bundleSummary}
                    onChange={(e) => setBundleSummary(e.target.value)}
                    placeholder="12 × 500ml Long Life Milk · 1 × 2L Vanilla · 1 × 1L Strawberry"
                    className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#c3e8fb] p-1 overflow-hidden">
                    <ResilientImage src={bundleImage} alt="" className="w-full h-full object-contain" />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenImagePicker('Select Bundle Image', (url) => setBundleImage(url))
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#c3e8fb] px-3 py-2 text-xs font-bold text-[#0d2433] hover:bg-[#eef8fe] cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#0a74b5]" />
                    <span>Pick Image</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={savingCms}
                  onClick={() => void handleSaveBundle()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0d2433] hover:bg-[#0a74b5] text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                >
                  {editingBundleId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>{editingBundleId ? 'Save Bundle Changes' : 'Add Starter Bundle'}</span>
                </button>
              </div>
            </div>

            {/* List of Bundles */}
            <div className="divide-y divide-[#eef8fe] border border-[#c3e8fb] rounded-xl overflow-hidden">
              {allBundles.map((bundle) => {
                const isVisible = bundle.visible !== false;
                return (
                  <div
                    key={bundle.id}
                    className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-lg bg-[#f4fafe] border border-[#c3e8fb] p-1 shrink-0">
                        <ResilientImage src={bundle.image} alt={bundle.title} className="w-full h-full object-contain" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-[#0d2433] truncate">
                            {bundle.title}
                          </span>
                          <span className="rounded bg-[#eef8fe] px-1.5 py-0.5 text-[10px] font-bold text-[#0a74b5]">
                            KES {bundle.totalKes}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#0d2433]/65 mt-0.5 truncate">
                          {bundle.contentsSummary || bundle.subtitle}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBundleId(bundle.id);
                          setBundleTitle(bundle.title);
                          setBundleSubtitle(bundle.subtitle);
                          setBundleBadge(bundle.badge);
                          setBundleSummary(bundle.contentsSummary);
                          setBundleFrequency(bundle.frequencyLabel ?? '');
                          setBundleTotalKes(String(bundle.totalKes));
                          setBundleImage(bundle.image);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#eef8fe] text-[#0d2433] text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = allBundles.map((b) =>
                            b.id === bundle.id ? { ...b, visible: !isVisible } : b
                          );
                          void onCommitSiteContent(
                            { ...draft, bundles: next },
                            `Bundle "${bundle.title}" is now ${!isVisible ? 'visible' : 'hidden'}.`
                          );
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                          isVisible ? 'bg-[#f0fdf4] text-[#15803d]' : 'bg-[#fef2f2] text-[#991b1b]'
                        }`}
                      >
                        {isVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{isVisible ? 'Shown' : 'Hidden'}</span>
                      </button>

                      {confirmDeleteKey === `bundle:${bundle.id}` ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteBundle(bundle)}
                            className="px-2 py-1.5 rounded-lg bg-[#dc2626] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-2 py-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0d2433] text-[11px] font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(`bundle:${bundle.id}`)}
                          aria-label={`Delete bundle ${bundle.title}`}
                          className="p-1.5 rounded-lg bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {deletedBundleIds.length > 0 && (
              <div className="border border-rose-200 rounded-xl bg-rose-50/40 p-3 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowDeletedBundles((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-bold text-rose-800 cursor-pointer"
                >
                  <span>Restore Removed Built-In Bundles ({deletedBundleIds.length})</span>
                  <span>{showDeletedBundles ? 'Hide' : 'Show'}</span>
                </button>
                {showDeletedBundles && (
                  <div className="divide-y divide-rose-100 pt-1">
                    {deletedBundleIds.map((bid) => {
                      const builtIn = HOME_BUNDLES.find((b) => b.id === bid);
                      if (!builtIn) return null;
                      return (
                        <div key={bid} className="py-2 flex items-center justify-between gap-2">
                          <span className="text-xs text-[#0d2433] truncate">
                            {builtIn.title} · KES {builtIn.totalKes}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleRestoreBundle(bid)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#c3e8fb] text-[#0a74b5] text-[11px] font-bold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </button>
                        </div>
                      );
                    })}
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
