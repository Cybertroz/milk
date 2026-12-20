import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  BuiltInModuleKey,
  CmsModuleLayout,
  CmsModulePlacement,
  CmsPageSectionsContent,
  CmsPageTarget,
  CustomPageModule,
  PageRoute,
  SiteEditableContent,
} from '../types/dairy';
import {
  BUILT_IN_MODULE_LABELS,
  getBuiltInModuleState,
  getResolvedPageSections,
} from '../utils/siteContent';
import { resolveAssetUrl } from '../utils/wpConfig';

function BuiltInModuleControls({
  moduleKey,
  label,
  visible,
  saving,
  onToggleVisible,
  onDelete,
}: {
  moduleKey: BuiltInModuleKey;
  label: string;
  visible: boolean;
  saving: boolean;
  onToggleVisible: (key: BuiltInModuleKey) => void;
  onDelete: (key: BuiltInModuleKey) => void;
}) {
  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        disabled={saving}
        data-testid={`cpanel-builtin-toggle-${moduleKey}`}
        aria-label={`${visible ? 'Hide' : 'Show'} ${label}`}
        onClick={() => onToggleVisible(moduleKey)}
        className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 transition-colors disabled:opacity-50 ${
          visible
            ? 'bg-[#f0fdf4] text-[#15803d] border border-[#bbf7d0] hover:bg-[#dcfce7]'
            : 'bg-[#fef3c7] text-[#92400e] border border-[#fde68a] hover:bg-[#fde68a]'
        }`}
      >
        {visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
        <span>{visible ? 'Shown' : 'Hidden'}</span>
      </button>
      <button
        type="button"
        disabled={saving}
        data-testid={`cpanel-builtin-delete-${moduleKey}`}
        aria-label={`Delete ${label}`}
        title={`Delete ${label}`}
        onClick={() => onDelete(moduleKey)}
        className="px-2 py-1 rounded-md bg-[#fef2f2] hover:bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 transition-colors disabled:opacity-50"
      >
        <Trash2 className="w-3 h-3" />
        <span>Delete</span>
      </button>
    </div>
  );
}


const LAYOUT_OPTIONS: Array<{ value: CmsModuleLayout; label: string }> = [
  { value: 'feature-split', label: 'Split Story & Photo' },
  { value: 'banner-callout', label: 'Deep Navy Callout Banner' },
  { value: 'spotlight-card', label: 'Spotlight Card' },
];

type BuiltInPageFilter = 'all' | CmsPageTarget;

interface CpanelModulesPanelProps {
  draft: SiteEditableContent;
  isDirty: boolean;
  savingCms: boolean;
  onUpdateDraft: React.Dispatch<React.SetStateAction<SiteEditableContent>>;
  onMarkDirty: () => void;
  onCommitSiteContent: (
    nextContent: SiteEditableContent,
    message?: string
  ) => Promise<boolean>;
  onError: (msg: string) => void;
  onNavigate: (page: PageRoute) => void;
  onOpenImagePicker: (label: string, onSelect: (url: string) => void) => void;
}

export function CpanelModulesPanel({
  draft,
  isDirty,
  savingCms,
  onUpdateDraft,
  onMarkDirty,
  onCommitSiteContent,
  onError,
  onNavigate,
  onOpenImagePicker,
}: CpanelModulesPanelProps) {
  const formRef = useRef<HTMLDivElement | null>(null);

  // Custom Page Module Form state
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [modPage, setModPage] = useState<CmsPageTarget>('home');
  const [modPlacement, setModPlacement] = useState<CmsModulePlacement>('bottom');
  const [modLayout, setModLayout] = useState<CmsModuleLayout>('feature-split');
  const [modEyebrow, setModEyebrow] = useState('Cooperative Update');
  const [modTitle, setModTitle] = useState('');
  const [modBody, setModBody] = useState('');
  const [modImage, setModImage] = useState('');
  const [modImageCaption, setModImageCaption] = useState('');
  const [modCtaLabel, setModCtaLabel] = useState('');
  const [modCtaRoute, setModCtaRoute] = useState<PageRoute>('shop');

  // Inline quick-wording editor for an existing custom module card
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineEyebrow, setInlineEyebrow] = useState('');
  const [inlineTitle, setInlineTitle] = useState('');
  const [inlineBody, setInlineBody] = useState('');
  const [inlineImageCaption, setInlineImageCaption] = useState('');
  const [inlineCtaLabel, setInlineCtaLabel] = useState('');

  // Built-in page module wording filter & optional collapsed restore drawer
  const [pageFilter, setPageFilter] = useState<BuiltInPageFilter>('all');
  const [showRestoreDrawer, setShowRestoreDrawer] = useState(false);

  const resolvedSections = useMemo(() => getResolvedPageSections(draft), [draft]);

  const pageTargetOptions = useMemo<Array<{ value: CmsPageTarget; label: string }>>(
    () => [
      { value: 'home', label: 'Homepage' },
      { value: 'about', label: 'About Us & Leadership' },
      { value: 'farmer-services', label: resolvedSections.farmerServices.heading || 'Farmer Services' },
      { value: 'shop', label: 'Shop & Wholesale' },
      { value: 'gallery', label: resolvedSections.gallery.heading || 'Photo Gallery' },
      { value: 'media', label: resolvedSections.media.heading || 'Media Centre' },
    ],
    [resolvedSections]
  );

  const ctaRouteOptions = useMemo<Array<{ value: PageRoute; label: string }>>(
    () => [
      { value: 'shop', label: 'Shop Catalog' },
      { value: 'about', label: 'About Us' },
      { value: 'farmer-services', label: resolvedSections.farmerServices.heading || 'Farmer Services' },
      { value: 'gallery', label: resolvedSections.gallery.heading || 'Photo Gallery' },
      { value: 'media', label: resolvedSections.media.heading || 'Media Centre' },
      { value: 'home', label: 'Homepage' },
    ],
    [resolvedSections]
  );

  const updateSection = (
    updater: (prev: CmsPageSectionsContent) => CmsPageSectionsContent
  ) => {
    onUpdateDraft((prev) => {
      const curr = getResolvedPageSections(prev);
      return {
        ...prev,
        sections: updater(curr),
      };
    });
    onMarkDirty();
  };

  const resetModuleForm = () => {
    setEditingModuleId(null);
    setModPage('home');
    setModPlacement('bottom');
    setModLayout('feature-split');
    setModEyebrow('Cooperative Update');
    setModTitle('');
    setModBody('');
    setModImage('');
    setModImageCaption('');
    setModCtaLabel('');
    setModCtaRoute('shop');
  };

  const handleSaveCustomModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modTitle.trim() || !modBody.trim()) {
      onError('Module heading and body text are required.');
      return;
    }

    let nextModules: CustomPageModule[];
    if (editingModuleId) {
      nextModules = draft.customModules.map((m) =>
        m.id === editingModuleId
          ? {
              ...m,
              page: modPage,
              placement: modPlacement,
              layout: modLayout,
              eyebrow: modEyebrow.trim() || 'Cooperative Highlight',
              title: modTitle.trim(),
              body: modBody.trim(),
              image: modImage.trim() || undefined,
              imageCaption: modImageCaption.trim() || undefined,
              ctaLabel: modCtaLabel.trim() || undefined,
              ctaRoute: modCtaLabel.trim() ? modCtaRoute : undefined,
            }
          : m
      );
    } else {
      const nextOrder =
        draft.customModules.reduce((max, m) => Math.max(max, m.order), -1) + 1;
      const created: CustomPageModule = {
        id: `mod-${Date.now()}`,
        page: modPage,
        placement: modPlacement,
        layout: modLayout,
        eyebrow: modEyebrow.trim() || 'Cooperative Highlight',
        title: modTitle.trim(),
        body: modBody.trim(),
        image: modImage.trim() || undefined,
        imageCaption: modImageCaption.trim() || undefined,
        ctaLabel: modCtaLabel.trim() || undefined,
        ctaRoute: modCtaLabel.trim() ? modCtaRoute : undefined,
        visible: true,
        order: nextOrder,
      };
      nextModules = [...draft.customModules, created];
    }

    const targetLabel =
      pageTargetOptions.find((p) => p.value === modPage)?.label ?? modPage;
    const ok = await onCommitSiteContent(
      { ...draft, customModules: nextModules },
      editingModuleId
        ? `Updated module wording & settings on ${targetLabel}.`
        : `Published new module onto ${targetLabel}!`
    );
    if (ok) {
      resetModuleForm();
    }
  };

  const handleMoveModule = async (idx: number, delta: -1 | 1) => {
    const swapIdx = idx + delta;
    if (swapIdx < 0 || swapIdx >= draft.customModules.length) return;
    const next = [...draft.customModules];
    const tmp = next[idx];
    next[idx] = next[swapIdx];
    next[swapIdx] = tmp;
    const reindexed = next.map((m, i) => ({ ...m, order: i }));
    await onCommitSiteContent({ ...draft, customModules: reindexed }, 'Module order updated.');
  };

  const openInlineWording = (mod: CustomPageModule) => {
    setInlineEditId(mod.id);
    setInlineEyebrow(mod.eyebrow);
    setInlineTitle(mod.title);
    setInlineBody(mod.body);
    setInlineImageCaption(mod.imageCaption || '');
    setInlineCtaLabel(mod.ctaLabel || '');
  };

  const handleSaveInlineWording = async (modId: string) => {
    if (!inlineTitle.trim() || !inlineBody.trim()) {
      onError('Module heading and body wording cannot be empty.');
      return;
    }
    const nextModules = draft.customModules.map((m) =>
      m.id === modId
        ? {
            ...m,
            eyebrow: inlineEyebrow.trim() || 'Cooperative Highlight',
            title: inlineTitle.trim(),
            body: inlineBody.trim(),
            imageCaption: inlineImageCaption.trim() || undefined,
            ctaLabel: inlineCtaLabel.trim() || undefined,
            ctaRoute: inlineCtaLabel.trim() ? m.ctaRoute || 'shop' : undefined,
          }
        : m
    );
    const ok = await onCommitSiteContent(
      { ...draft, customModules: nextModules },
      `Updated wording for "${inlineTitle.trim()}".`
    );
    if (ok) {
      setInlineEditId(null);
    }
  };

  const showPage = (target: CmsPageTarget) =>
    pageFilter === 'all' || pageFilter === target;

  const builtInState = (key: BuiltInModuleKey) => getBuiltInModuleState(draft, key);

  const activeBuiltInPages = useMemo(() => {
    const s = (key: BuiltInModuleKey) => !getBuiltInModuleState(draft, key).deleted;
    const fsActive =
      s('fs-hero') ||
      (s('fs-pillars') &&
        (s('fs-pillar-0') || s('fs-pillar-1') || s('fs-pillar-2') || s('fs-pillar-3'))) ||
      s('fs-dispatch');
    return {
      home: s('home-shop-showcase') || s('home-newsletter'),
      'farmer-services': fsActive,
      shop: s('shop-intro'),
      gallery: s('gallery-intro'),
      media: s('media-intro') || s('media-enquiries'),
      about: s('about-intro') || s('about-vision-mission'),
    } satisfies Record<CmsPageTarget, boolean>;
  }, [draft]);

  const anyActiveBuiltIn = Object.values(activeBuiltInPages).some(Boolean);

  const deletedBuiltInKeys = useMemo(
    () =>
      (Object.keys(BUILT_IN_MODULE_LABELS) as BuiltInModuleKey[]).filter(
        (key) => getBuiltInModuleState(draft, key).deleted
      ),
    [draft]
  );

  const handleToggleBuiltInModule = (key: BuiltInModuleKey) => {
    const current = getBuiltInModuleState(draft, key);
    const nextVisible = !current.visible;
    const nextMap = {
      ...(draft.builtInModules ?? {}),
      [key]: { visible: nextVisible, deleted: false },
    };
    void onCommitSiteContent(
      { ...draft, builtInModules: nextMap },
      `${nextVisible ? 'Shown' : 'Hidden'} "${BUILT_IN_MODULE_LABELS[key]}" live on site.`
    );
  };

  const handleDeleteBuiltInModule = (key: BuiltInModuleKey) => {
    const nextMap = {
      ...(draft.builtInModules ?? {}),
      [key]: { visible: false, deleted: true },
    };
    void onCommitSiteContent(
      { ...draft, builtInModules: nextMap },
      `Deleted "${BUILT_IN_MODULE_LABELS[key]}" from cPanel and live website.`
    );
  };

  const handleRestoreBuiltInModule = (key: BuiltInModuleKey) => {
    const nextMap = { ...(draft.builtInModules ?? {}) };
    delete nextMap[key];
    void onCommitSiteContent(
      {
        ...draft,
        builtInModules: Object.keys(nextMap).length > 0 ? nextMap : undefined,
      },
      `Restored "${BUILT_IN_MODULE_LABELS[key]}" back to the live website.`
    );
  };

  const handleRestoreAllBuiltInModules = () => {
    const nextMap = { ...(draft.builtInModules ?? {}) };
    for (const key of deletedBuiltInKeys) {
      delete nextMap[key];
    }
    void onCommitSiteContent(
      {
        ...draft,
        builtInModules: Object.keys(nextMap).length > 0 ? nextMap : undefined,
      },
      'Restored all removed built-in modules to the live website.'
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. BUILT-IN PAGE MODULES WORDING EDITOR (ALL SITE PAGES) */}
      <div
        data-testid="cpanel-builtin-modules-editor"
        className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#eef8fe] pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] text-[#0a74b5] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0d2433]">
                Built-in Page Modules Wording (All Website Pages)
              </h2>
              <p className="text-xs text-[#0d2433]/70 mt-0.5">
                {activeBuiltInPages['farmer-services']
                  ? `Edit headings, eyebrows, callouts, and ${resolvedSections.farmerServices.heading} pillars shown across live pages.`
                  : 'Edit headings, eyebrows, and callouts for the active modules shown across live pages.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {deletedBuiltInKeys.length > 0 && (
              <button
                type="button"
                data-testid="cpanel-manage-deleted-btn"
                onClick={() => setShowRestoreDrawer((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#eef8fe] hover:bg-[#dff1fb] border border-[#c3e8fb] px-3.5 py-2.5 text-xs font-bold text-[#0d2433] cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#0a74b5]" />
                <span>{showRestoreDrawer ? 'Close Restore' : 'Restore Defaults'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={savingCms}
              data-testid="cpanel-save-modules-wording-btn"
              onClick={() =>
                void onCommitSiteContent(
                  draft,
                  'Saved page modules wording live across the website.'
                )
              }
              className="btn-shine inline-flex items-center gap-2 rounded-xl bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-extrabold uppercase tracking-wider px-5 py-2.5 cursor-pointer disabled:opacity-60 shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>
                {savingCms
                  ? 'Saving...'
                  : isDirty
                    ? 'Save Module Wording'
                    : 'Save Wording'}
              </span>
            </button>
          </div>
        </div>

        {/* Page Filter Bar (only lists pages with active built-in modules) */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter built-in page modules by page">
          <button
            type="button"
            onClick={() => setPageFilter('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
              pageFilter === 'all'
                ? 'bg-[#0d2433] text-white'
                : 'bg-[#eef8fe] text-[#0d2433] hover:bg-[#dff1fb]'
            }`}
          >
            All Pages
          </button>
          {pageTargetOptions
            .filter((opt) => activeBuiltInPages[opt.value])
            .map((opt) => (
              <button
                key={opt.value}
                type="button"
                data-testid={`cpanel-modules-filter-${opt.value}`}
                onClick={() => setPageFilter(opt.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                  pageFilter === opt.value
                    ? 'bg-[#0a74b5] text-white'
                    : 'bg-[#eef8fe] text-[#0d2433] hover:bg-[#dff1fb]'
                }`}
              >
                {opt.label}
              </button>
            ))}
        </div>

        <div className="space-y-6">
          {!anyActiveBuiltIn ? (
            <p className="text-xs text-[#0d2433]/65 py-6 text-center bg-[#eef8fe]/40 rounded-xl border border-dashed border-[#c3e8fb]">
              All built-in modules have been removed from the site. Use Custom Modules below or click Restore Defaults above to bring sections back.
            </p>
          ) : pageFilter !== 'all' && !activeBuiltInPages[pageFilter] ? (
            <p className="text-xs text-[#0d2433]/65 py-6 text-center bg-[#eef8fe]/40 rounded-xl border border-dashed border-[#c3e8fb]">
              All built-in modules on this page have been removed. Select another page above or click Restore Defaults to bring sections back.
            </p>
          ) : null}
          {/* Homepage Modules */}
          {showPage('home') && activeBuiltInPages.home && (
              <div className="rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/35 p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0d2433]">
                    Homepage Modules
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('home')}
                    className="text-[11px] font-bold text-[#0a74b5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Preview Homepage</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>

                {!builtInState('home-shop-showcase').deleted && (
                  <div
                    className={`rounded-lg border border-[#c3e8fb] bg-white/90 p-3.5 space-y-3 transition-opacity ${
                      builtInState('home-shop-showcase').visible ? '' : 'opacity-65'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0a74b5]">
                        Shop Showcase Module
                      </span>
                      <BuiltInModuleControls
                        moduleKey="home-shop-showcase"
                        label="Homepage Shop Showcase Module"
                        visible={builtInState('home-shop-showcase').visible}
                        saving={savingCms}
                        onToggleVisible={handleToggleBuiltInModule}
                        onDelete={handleDeleteBuiltInModule}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Showcase Eyebrow
                        </span>
                        <input
                          type="text"
                          value={draft.home.shopEyebrow}
                          onChange={(e) => {
                            onUpdateDraft((prev) => ({
                              ...prev,
                              home: { ...prev.home, shopEyebrow: e.target.value },
                            }));
                            onMarkDirty();
                          }}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-semibold text-[#0d2433]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Showcase Module Heading
                        </span>
                        <input
                          type="text"
                          value={draft.home.shopHeading}
                          onChange={(e) => {
                            onUpdateDraft((prev) => ({
                              ...prev,
                              home: { ...prev.home, shopHeading: e.target.value },
                            }));
                            onMarkDirty();
                          }}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-semibold text-[#0d2433]"
                        />
                      </label>
                      <label className="block md:col-span-2">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Showcase Description Wording
                        </span>
                        <textarea
                          rows={2}
                          value={draft.home.shopDescription}
                          onChange={(e) => {
                            onUpdateDraft((prev) => ({
                              ...prev,
                              home: { ...prev.home, shopDescription: e.target.value },
                            }));
                            onMarkDirty();
                          }}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {!builtInState('home-newsletter').deleted && (
                  <div
                    className={`rounded-lg border border-[#c3e8fb] bg-white/90 p-3.5 space-y-3 transition-opacity ${
                      builtInState('home-newsletter').visible ? '' : 'opacity-65'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0a74b5]">
                        Newsletter Sign-Up Module
                      </span>
                      <BuiltInModuleControls
                        moduleKey="home-newsletter"
                        label="Homepage Newsletter Module"
                        visible={builtInState('home-newsletter').visible}
                        saving={savingCms}
                        onToggleVisible={handleToggleBuiltInModule}
                        onDelete={handleDeleteBuiltInModule}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Newsletter Heading
                        </span>
                        <input
                          type="text"
                          value={draft.home.newsletterHeading}
                          onChange={(e) => {
                            onUpdateDraft((prev) => ({
                              ...prev,
                              home: { ...prev.home, newsletterHeading: e.target.value },
                            }));
                            onMarkDirty();
                          }}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-semibold text-[#0d2433]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Newsletter Subtext
                        </span>
                        <input
                          type="text"
                          value={draft.home.newsletterDescription}
                          onChange={(e) => {
                            onUpdateDraft((prev) => ({
                              ...prev,
                              home: {
                                ...prev.home,
                                newsletterDescription: e.target.value,
                              },
                            }));
                            onMarkDirty();
                          }}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Farmer Services Modules */}
          {showPage('farmer-services') && activeBuiltInPages['farmer-services'] && (
              <div className="rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/35 p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0d2433]">
                    {resolvedSections.farmerServices.heading} Modules
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('farmer-services')}
                    className="text-[11px] font-bold text-[#0a74b5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Preview {resolvedSections.farmerServices.heading}</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>

                {!builtInState('fs-hero').deleted && (
                  <div
                    className={`rounded-lg border border-[#c3e8fb] bg-white/90 p-3.5 space-y-3 transition-opacity ${
                      builtInState('fs-hero').visible ? '' : 'opacity-65'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0a74b5]">
                        Opening Header &amp; Nav Module
                      </span>
                      <BuiltInModuleControls
                        moduleKey="fs-hero"
                        label={`${resolvedSections.farmerServices.heading} Header Band`}
                        visible={builtInState('fs-hero').visible}
                        saving={savingCms}
                        onToggleVisible={handleToggleBuiltInModule}
                        onDelete={handleDeleteBuiltInModule}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Hero Eyebrow</span>
                        <input
                          type="text"
                          value={resolvedSections.farmerServices.eyebrow}
                          onChange={(e) =>
                            updateSection((s) => ({
                              ...s,
                              farmerServices: {
                                ...s.farmerServices,
                                eyebrow: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Navigation &amp; Page Heading
                        </span>
                        <input
                          type="text"
                          data-testid="cpanel-fs-heading-input"
                          value={resolvedSections.farmerServices.heading}
                          onChange={(e) =>
                            updateSection((s) => ({
                              ...s,
                              farmerServices: {
                                ...s.farmerServices,
                                heading: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-semibold text-[#0d2433]"
                        />
                      </label>
                      <label className="block md:col-span-2">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Opening Intro Wording
                        </span>
                        <textarea
                          rows={2}
                          value={resolvedSections.farmerServices.intro}
                          onChange={(e) =>
                            updateSection((s) => ({
                              ...s,
                              farmerServices: { ...s.farmerServices, intro: e.target.value },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {!builtInState('fs-pillars').deleted && (
                  <div
                    className={`rounded-lg border border-[#c3e8fb] bg-white/90 p-3.5 space-y-3.5 transition-opacity ${
                      builtInState('fs-pillars').visible ? '' : 'opacity-65'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0a74b5]">
                        Four Member Pillars Section
                      </span>
                      <BuiltInModuleControls
                        moduleKey="fs-pillars"
                        label="Member Pillars Section"
                        visible={builtInState('fs-pillars').visible}
                        saving={savingCms}
                        onToggleVisible={handleToggleBuiltInModule}
                        onDelete={handleDeleteBuiltInModule}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Pillars Section Heading
                        </span>
                        <input
                          type="text"
                          value={resolvedSections.farmerServices.pillarsHeading}
                          onChange={(e) =>
                            updateSection((s) => ({
                              ...s,
                              farmerServices: {
                                ...s.farmerServices,
                                pillarsHeading: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-semibold text-[#0d2433]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Pillars Section Subtext
                        </span>
                        <input
                          type="text"
                          value={resolvedSections.farmerServices.pillarsDescription}
                          onChange={(e) =>
                            updateSection((s) => ({
                              ...s,
                              farmerServices: {
                                ...s.farmerServices,
                                pillarsDescription: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {resolvedSections.farmerServices.pillars.map((pillar, idx) => {
                        const pillarKey = `fs-pillar-${idx}` as BuiltInModuleKey;
                        const pillarState = builtInState(pillarKey);
                        if (pillarState.deleted) return null;
                        return (
                          <div
                            key={idx}
                            data-testid={`cpanel-builtin-card-${pillarKey}`}
                            className={`rounded-lg border border-[#c3e8fb] bg-white p-3 space-y-2 transition-opacity ${
                              pillarState.visible ? '' : 'opacity-65'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-[#0a74b5]">
                                Pillar Module #{idx + 1}
                              </div>
                              <BuiltInModuleControls
                                moduleKey={pillarKey}
                                label={`Pillar Module #${idx + 1}`}
                                visible={pillarState.visible}
                                saving={savingCms}
                                onToggleVisible={handleToggleBuiltInModule}
                                onDelete={handleDeleteBuiltInModule}
                              />
                            </div>
                            <input
                              type="text"
                              aria-label={`Pillar ${idx + 1} eyebrow`}
                              value={pillar.eyebrow}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateSection((s) => ({
                                  ...s,
                                  farmerServices: {
                                    ...s.farmerServices,
                                    pillars: s.farmerServices.pillars.map((p, i) =>
                                      i === idx ? { ...p, eyebrow: val } : p
                                    ),
                                  },
                                }));
                              }}
                              className="w-full rounded border border-[#c3e8fb] px-2.5 py-1.5 text-[11px] text-[#0a74b5] font-semibold"
                            />
                            <input
                              type="text"
                              aria-label={`Pillar ${idx + 1} heading`}
                              data-testid={`cpanel-fs-pillar-title-${idx}`}
                              value={pillar.title}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateSection((s) => ({
                                  ...s,
                                  farmerServices: {
                                    ...s.farmerServices,
                                    pillars: s.farmerServices.pillars.map((p, i) =>
                                      i === idx ? { ...p, title: val } : p
                                    ),
                                  },
                                }));
                              }}
                              className="w-full rounded border border-[#c3e8fb] px-2.5 py-1.5 text-xs font-bold text-[#0d2433]"
                            />
                            <textarea
                              rows={2}
                              aria-label={`Pillar ${idx + 1} description`}
                              value={pillar.description}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateSection((s) => ({
                                  ...s,
                                  farmerServices: {
                                    ...s.farmerServices,
                                    pillars: s.farmerServices.pillars.map((p, i) =>
                                      i === idx ? { ...p, description: val } : p
                                    ),
                                  },
                                }));
                              }}
                              className="w-full rounded border border-[#c3e8fb] px-2.5 py-1.5 text-xs text-[#0d2433]"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {!builtInState('fs-dispatch').deleted && (
                  <div
                    className={`rounded-lg border border-[#c3e8fb] bg-white/90 p-3.5 space-y-3 transition-opacity ${
                      builtInState('fs-dispatch').visible ? '' : 'opacity-65'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0a74b5]">
                        Field Dispatch Request Form Module
                      </span>
                      <BuiltInModuleControls
                        moduleKey="fs-dispatch"
                        label="Field Dispatch Form Module"
                        visible={builtInState('fs-dispatch').visible}
                        saving={savingCms}
                        onToggleVisible={handleToggleBuiltInModule}
                        onDelete={handleDeleteBuiltInModule}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Field Dispatch Form Eyebrow
                        </span>
                        <input
                          type="text"
                          value={resolvedSections.farmerServices.dispatchEyebrow}
                          onChange={(e) =>
                            updateSection((s) => ({
                              ...s,
                              farmerServices: {
                                ...s.farmerServices,
                                dispatchEyebrow: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Field Dispatch Form Heading
                        </span>
                        <input
                          type="text"
                          value={resolvedSections.farmerServices.dispatchHeading}
                          onChange={(e) =>
                            updateSection((s) => ({
                              ...s,
                              farmerServices: {
                                ...s.farmerServices,
                                dispatchHeading: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-semibold text-[#0d2433]"
                        />
                      </label>
                      <label className="block md:col-span-2">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Field Dispatch Description
                        </span>
                        <textarea
                          rows={2}
                          value={resolvedSections.farmerServices.dispatchDescription}
                          onChange={(e) =>
                            updateSection((s) => ({
                              ...s,
                              farmerServices: {
                                ...s.farmerServices,
                                dispatchDescription: e.target.value,
                              },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Shop, Gallery & Media Modules */}
          {((showPage('shop') && !builtInState('shop-intro').deleted) ||
            (showPage('gallery') && !builtInState('gallery-intro').deleted) ||
            (showPage('media') &&
              (!builtInState('media-intro').deleted ||
                !builtInState('media-enquiries').deleted))) && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {showPage('shop') && !builtInState('shop-intro').deleted && (
                <div
                  className={`rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/35 p-4 space-y-2.5 transition-opacity ${
                    builtInState('shop-intro').visible ? '' : 'opacity-65'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#0a74b5]">
                      Shop Page Module
                    </h3>
                    <button
                      type="button"
                      onClick={() => onNavigate('shop')}
                      className="text-[11px] font-bold text-[#0a74b5] hover:underline cursor-pointer"
                    >
                      View
                    </button>
                  </div>
                  <BuiltInModuleControls
                    moduleKey="shop-intro"
                    label="Shop Header Banner"
                    visible={builtInState('shop-intro').visible}
                    saving={savingCms}
                    onToggleVisible={handleToggleBuiltInModule}
                    onDelete={handleDeleteBuiltInModule}
                  />
                  <label className="block">
                    <span className="text-[11px] font-semibold text-[#0d2433]">Shop Heading</span>
                    <input
                      type="text"
                      value={resolvedSections.shop.heading}
                      onChange={(e) =>
                        updateSection((s) => ({
                          ...s,
                          shop: { ...s.shop, heading: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-2.5 py-1.5 text-xs font-bold"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-[#0d2433]">
                      Shop Intro Wording
                    </span>
                    <textarea
                      rows={3}
                      value={resolvedSections.shop.description}
                      onChange={(e) =>
                        updateSection((s) => ({
                          ...s,
                          shop: { ...s.shop, description: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </label>
                </div>
              )}

              {showPage('gallery') && !builtInState('gallery-intro').deleted && (
                <div
                  className={`rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/35 p-4 space-y-2.5 transition-opacity ${
                    builtInState('gallery-intro').visible ? '' : 'opacity-65'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#0a74b5]">
                      Gallery Page Module
                    </h3>
                    <button
                      type="button"
                      onClick={() => onNavigate('gallery')}
                      className="text-[11px] font-bold text-[#0a74b5] hover:underline cursor-pointer"
                    >
                      View
                    </button>
                  </div>
                  <BuiltInModuleControls
                    moduleKey="gallery-intro"
                    label="Gallery Header Banner"
                    visible={builtInState('gallery-intro').visible}
                    saving={savingCms}
                    onToggleVisible={handleToggleBuiltInModule}
                    onDelete={handleDeleteBuiltInModule}
                  />
                  <label className="block">
                    <span className="text-[11px] font-semibold text-[#0d2433]">Gallery Heading</span>
                    <input
                      type="text"
                      value={resolvedSections.gallery.heading}
                      onChange={(e) =>
                        updateSection((s) => ({
                          ...s,
                          gallery: { ...s.gallery, heading: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-2.5 py-1.5 text-xs font-bold"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-[#0d2433]">
                      Gallery Description
                    </span>
                    <textarea
                      rows={3}
                      value={resolvedSections.gallery.description}
                      onChange={(e) =>
                        updateSection((s) => ({
                          ...s,
                          gallery: { ...s.gallery, description: e.target.value },
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </label>
                </div>
              )}

              {showPage('media') &&
                (!builtInState('media-intro').deleted ||
                  !builtInState('media-enquiries').deleted) && (
                  <div className="rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/35 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#0a74b5]">
                        Media Centre Modules
                      </h3>
                      <button
                        type="button"
                        onClick={() => onNavigate('media')}
                        className="text-[11px] font-bold text-[#0a74b5] hover:underline cursor-pointer"
                      >
                        View
                      </button>
                    </div>
                    {!builtInState('media-intro').deleted && (
                      <div
                        className={`space-y-2 border-b border-[#c3e8fb] pb-2.5 transition-opacity ${
                          builtInState('media-intro').visible ? '' : 'opacity-65'
                        }`}
                      >
                        <BuiltInModuleControls
                          moduleKey="media-intro"
                          label="Media Centre Header Banner"
                          visible={builtInState('media-intro').visible}
                          saving={savingCms}
                          onToggleVisible={handleToggleBuiltInModule}
                          onDelete={handleDeleteBuiltInModule}
                        />
                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#0d2433]">
                            Media Heading
                          </span>
                          <input
                            type="text"
                            value={resolvedSections.media.heading}
                            onChange={(e) =>
                              updateSection((s) => ({
                                ...s,
                                media: { ...s.media, heading: e.target.value },
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-2.5 py-1.5 text-xs font-bold"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#0d2433]">
                            Media Intro
                          </span>
                          <textarea
                            rows={2}
                            value={resolvedSections.media.description}
                            onChange={(e) =>
                              updateSection((s) => ({
                                ...s,
                                media: { ...s.media, description: e.target.value },
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-2.5 py-1.5 text-xs"
                          />
                        </label>
                      </div>
                    )}
                    {!builtInState('media-enquiries').deleted && (
                      <div
                        className={`space-y-2 transition-opacity ${
                          builtInState('media-enquiries').visible ? '' : 'opacity-65'
                        }`}
                      >
                        <BuiltInModuleControls
                          moduleKey="media-enquiries"
                          label="Media Enquiries Callout Box"
                          visible={builtInState('media-enquiries').visible}
                          saving={savingCms}
                          onToggleVisible={handleToggleBuiltInModule}
                          onDelete={handleDeleteBuiltInModule}
                        />
                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#0d2433]">
                            Enquiries Callout Title
                          </span>
                          <input
                            type="text"
                            value={resolvedSections.media.enquiriesHeading}
                            onChange={(e) =>
                              updateSection((s) => ({
                                ...s,
                                media: { ...s.media, enquiriesHeading: e.target.value },
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-2.5 py-1.5 text-xs font-semibold"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#0d2433]">
                            Enquiries Callout Description
                          </span>
                          <textarea
                            rows={2}
                            value={resolvedSections.media.enquiriesDescription}
                            onChange={(e) =>
                              updateSection((s) => ({
                                ...s,
                                media: { ...s.media, enquiriesDescription: e.target.value },
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-2.5 py-1.5 text-xs"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )}
            </div>
          )}

          {/* About Us Quick Module Wording */}
          {showPage('about') && activeBuiltInPages.about && (
              <div className="rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/35 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0d2433]">
                    About Us Modules
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('about')}
                    className="text-[11px] font-bold text-[#0a74b5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Preview About Us</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>

                {!builtInState('about-intro').deleted && (
                  <div
                    className={`rounded-lg border border-[#c3e8fb] bg-white/90 p-3.5 space-y-2.5 transition-opacity ${
                      builtInState('about-intro').visible ? '' : 'opacity-65'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0a74b5]">
                        Opening Cooperative Intro Banner
                      </span>
                      <BuiltInModuleControls
                        moduleKey="about-intro"
                        label="About Us Intro Banner"
                        visible={builtInState('about-intro').visible}
                        saving={savingCms}
                        onToggleVisible={handleToggleBuiltInModule}
                        onDelete={handleDeleteBuiltInModule}
                      />
                    </div>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">
                        Opening Cooperative Intro
                      </span>
                      <textarea
                        rows={2}
                        value={draft.about.intro}
                        onChange={(e) => {
                          onUpdateDraft((prev) => ({
                            ...prev,
                            about: { ...prev.about, intro: e.target.value },
                          }));
                          onMarkDirty();
                        }}
                        className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                      />
                    </label>
                  </div>
                )}

                {!builtInState('about-vision-mission').deleted && (
                  <div
                    className={`rounded-lg border border-[#c3e8fb] bg-white/90 p-3.5 space-y-2.5 transition-opacity ${
                      builtInState('about-vision-mission').visible ? '' : 'opacity-65'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0a74b5]">
                        Vision &amp; Mission Statements Module
                      </span>
                      <BuiltInModuleControls
                        moduleKey="about-vision-mission"
                        label="Vision & Mission Statements"
                        visible={builtInState('about-vision-mission').visible}
                        saving={savingCms}
                        onToggleVisible={handleToggleBuiltInModule}
                        onDelete={handleDeleteBuiltInModule}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Vision Statement
                        </span>
                        <textarea
                          rows={2}
                          value={draft.about.visionStatement}
                          onChange={(e) => {
                            onUpdateDraft((prev) => ({
                              ...prev,
                              about: { ...prev.about, visionStatement: e.target.value },
                            }));
                            onMarkDirty();
                          }}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Mission Statement
                        </span>
                        <textarea
                          rows={2}
                          value={draft.about.missionStatement}
                          onChange={(e) => {
                            onUpdateDraft((prev) => ({
                              ...prev,
                              about: { ...prev.about, missionStatement: e.target.value },
                            }));
                            onMarkDirty();
                          }}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

          {showRestoreDrawer && deletedBuiltInKeys.length > 0 && (
            <div
              data-testid="cpanel-deleted-builtin-modules"
              className="rounded-xl border border-dashed border-[#c3e8fb] bg-[#eef8fe]/50 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#0d2433]">
                    Restore Removed Modules ({deletedBuiltInKeys.length})
                  </h3>
                  <p className="text-[11px] text-[#0d2433]/70">
                    Optional recovery if you decide to bring back a previously deleted module.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingCms}
                  data-testid="cpanel-builtin-restore-all"
                  onClick={() => {
                    handleRestoreAllBuiltInModules();
                    setShowRestoreDrawer(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d2433] hover:bg-[#0a74b5] text-white text-[11px] font-bold px-3 py-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Restore All</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {deletedBuiltInKeys.map((key) => (
                  <div
                    key={key}
                    className="inline-flex items-center gap-2 rounded-lg bg-white border border-[#c3e8fb] px-3 py-1.5 text-xs text-[#0d2433]"
                  >
                    <span className="font-semibold">{BUILT_IN_MODULE_LABELS[key]}</span>
                    <button
                      type="button"
                      disabled={savingCms}
                      data-testid={`cpanel-builtin-restore-${key}`}
                      onClick={() => handleRestoreBuiltInModule(key)}
                      className="inline-flex items-center gap-1 rounded bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white text-[#0a74b5] font-bold px-2 py-0.5 text-[11px] cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restore</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. CUSTOM PAGE MODULES BUILDER */}
      <div
        ref={formRef}
        className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] text-[#0a74b5] flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0d2433]">
                {editingModuleId
                  ? 'Edit Custom Page Module'
                  : 'Add a New Custom Module to Any Page'}
              </h2>
              <p className="text-xs text-[#0d2433]/70 mt-0.5">
                Create announcements, seasonal highlights, or photo-and-story sections and place them at the top or bottom of any page.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveCustomModule} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#0d2433]">Target Page</span>
              <select
                data-testid="cpanel-module-page-select"
                value={modPage}
                onChange={(e) => setModPage(e.target.value as CmsPageTarget)}
                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2.5 text-sm font-semibold text-[#0d2433]"
              >
                {pageTargetOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-[#0d2433]">Placement</span>
              <select
                value={modPlacement}
                onChange={(e) => setModPlacement(e.target.value as CmsModulePlacement)}
                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2.5 text-sm font-semibold text-[#0d2433]"
              >
                <option value="bottom">Below Main Page Content</option>
                <option value="top">Near Top of Page</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-[#0d2433]">Module Layout</span>
              <select
                value={modLayout}
                onChange={(e) => setModLayout(e.target.value as CmsModuleLayout)}
                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2.5 text-sm font-semibold text-[#0d2433]"
              >
                {LAYOUT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#0d2433]">Eyebrow Label</span>
              <input
                type="text"
                value={modEyebrow}
                onChange={(e) => setModEyebrow(e.target.value)}
                placeholder="e.g. Seasonal Launch"
                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#0d2433]">Module Heading</span>
              <input
                type="text"
                data-testid="cpanel-module-title-input"
                value={modTitle}
                onChange={(e) => setModTitle(e.target.value)}
                placeholder="e.g. New Tigoni Cold-Chain Collection Schedule"
                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-[#0d2433]">Module Body Copy</span>
            <textarea
              rows={3}
              data-testid="cpanel-module-body-input"
              value={modBody}
              onChange={(e) => setModBody(e.target.value)}
              placeholder="Write the message or announcement displayed inside this section..."
              className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#0d2433]">
                Image URL (Optional — shown on Split &amp; Spotlight cards)
              </span>
              <div className="mt-1 flex gap-2">
                <input
                  type="text"
                  value={modImage}
                  onChange={(e) => setModImage(e.target.value)}
                  placeholder="/assets/... or /api/uploads/..."
                  className="flex-1 rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() =>
                    onOpenImagePicker('Custom Module Image', (url) => setModImage(url))
                  }
                  className="px-3 py-2 rounded-xl bg-[#0d2433] text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Pick Photo
                </button>
              </div>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#0d2433]">Image Caption (Optional)</span>
              <input
                type="text"
                value={modImageCaption}
                onChange={(e) => setModImageCaption(e.target.value)}
                placeholder="e.g. Chilled fleet dispatch bay"
                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#0d2433]">
                Action Button Label (Optional)
              </span>
              <input
                type="text"
                value={modCtaLabel}
                onChange={(e) => setModCtaLabel(e.target.value)}
                placeholder="e.g. Explore Shop"
                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#0d2433]">Button Links To</span>
              <select
                value={modCtaRoute}
                onChange={(e) => setModCtaRoute(e.target.value as PageRoute)}
                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2.5 text-sm"
              >
                {ctaRouteOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            {editingModuleId && (
              <button
                type="button"
                onClick={resetModuleForm}
                className="rounded-xl bg-[#eef8fe] border border-[#c3e8fb] px-4 py-2.5 text-xs font-bold text-[#0d2433] cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="submit"
              disabled={savingCms}
              data-testid="cpanel-add-module-btn"
              className="btn-shine inline-flex items-center gap-2 rounded-xl bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-extrabold uppercase tracking-wider px-5 py-3 cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{editingModuleId ? 'Update Page Module' : 'Add Module to Page'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* 3. ACTIVE CUSTOM MODULES WITH INLINE WORDING EDITING */}
      <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#0d2433]">
            Custom Added Page Modules ({draft.customModules.length})
          </h3>
        </div>

        {draft.customModules.length === 0 ? (
          <p className="text-xs text-[#0d2433]/65 py-6 text-center bg-[#eef8fe]/40 rounded-xl border border-dashed border-[#c3e8fb]">
            No custom modules created yet. Add one above, or edit any existing website module wording in the section at the top.
          </p>
        ) : (
          <div className="space-y-3">
            {draft.customModules.map((mod, idx) => {
              const isEditingInline = inlineEditId === mod.id;
              return (
                <div
                  key={mod.id}
                  data-testid={`cpanel-custom-module-row-${mod.id}`}
                  className="rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/35 p-4 space-y-3"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      {mod.image && (
                        <img
                          src={resolveAssetUrl(mod.image)}
                          alt={mod.title}
                          className="w-16 h-12 rounded-lg object-cover border border-[#c3e8fb] shrink-0"
                        />
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                          <span className="px-2 py-0.5 rounded bg-[#0d2433] text-[#8fd5f7]">
                            {mod.page}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-[#c3e8fb] text-[#0a74b5]">
                            {mod.placement}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-[#c3e8fb] text-[#0d2433]/75">
                            {mod.layout}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-[#0d2433]">{mod.title}</div>
                        <p className="text-xs text-[#0d2433]/70 line-clamp-2">{mod.body}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onNavigate(mod.page)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0a74b5] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>View</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void handleMoveModule(idx, -1)}
                        aria-label="Move module up"
                        className="p-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0d2433] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.customModules.length - 1}
                        onClick={() => void handleMoveModule(idx, 1)}
                        aria-label="Move module down"
                        className="p-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0d2433] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid={`cpanel-inline-edit-wording-${mod.id}`}
                        onClick={() =>
                          isEditingInline ? setInlineEditId(null) : openInlineWording(mod)
                        }
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                          isEditingInline
                            ? 'bg-[#0a74b5] border-[#0a74b5] text-white'
                            : 'bg-white border-[#c3e8fb] text-[#0d2433]'
                        }`}
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{isEditingInline ? 'Close Wording' : 'Edit Wording'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingModuleId(mod.id);
                          setModPage(mod.page);
                          setModPlacement(mod.placement);
                          setModLayout(mod.layout);
                          setModEyebrow(mod.eyebrow);
                          setModTitle(mod.title);
                          setModBody(mod.body);
                          setModImage(mod.image || '');
                          setModImageCaption(mod.imageCaption || '');
                          setModCtaLabel(mod.ctaLabel || '');
                          setModCtaRoute(mod.ctaRoute || 'shop');
                          formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0d2433] text-[11px] font-bold cursor-pointer"
                      >
                        Layout &amp; Photo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = draft.customModules.map((m) =>
                            m.id === mod.id ? { ...m, visible: !m.visible } : m
                          );
                          void onCommitSiteContent(
                            { ...draft, customModules: next },
                            `Updated visibility for "${mod.title}".`
                          );
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                          mod.visible
                            ? 'bg-[#f0fdf4] text-[#15803d]'
                            : 'bg-[#fef2f2] text-[#991b1b]'
                        }`}
                      >
                        {mod.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{mod.visible ? 'Shown' : 'Hidden'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = draft.customModules.filter((m) => m.id !== mod.id);
                          void onCommitSiteContent(
                            { ...draft, customModules: next },
                            `Deleted module "${mod.title}".`
                          );
                        }}
                        aria-label={`Delete module ${mod.title}`}
                        className="p-1.5 rounded-lg bg-[#fef2f2] text-[#991b1b] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditingInline && (
                    <div className="bg-white rounded-xl border border-[#27a8ec] p-4 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#0d2433]">
                            Eyebrow Label
                          </span>
                          <input
                            type="text"
                            data-testid={`cpanel-inline-eyebrow-${mod.id}`}
                            value={inlineEyebrow}
                            onChange={(e) => setInlineEyebrow(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-[#c3e8fb] px-3 py-1.5 text-xs"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#0d2433]">
                            Module Heading
                          </span>
                          <input
                            type="text"
                            data-testid={`cpanel-inline-title-${mod.id}`}
                            value={inlineTitle}
                            onChange={(e) => setInlineTitle(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-[#c3e8fb] px-3 py-1.5 text-xs font-bold"
                          />
                        </label>
                      </div>
                      <label className="block">
                        <span className="text-[11px] font-semibold text-[#0d2433]">
                          Module Body Wording
                        </span>
                        <textarea
                          rows={3}
                          data-testid={`cpanel-inline-body-${mod.id}`}
                          value={inlineBody}
                          onChange={(e) => setInlineBody(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] px-3 py-1.5 text-xs"
                        />
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#0d2433]">
                            Button Label (Optional)
                          </span>
                          <input
                            type="text"
                            value={inlineCtaLabel}
                            onChange={(e) => setInlineCtaLabel(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-[#c3e8fb] px-3 py-1.5 text-xs"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[11px] font-semibold text-[#0d2433]">
                            Image Caption (Optional)
                          </span>
                          <input
                            type="text"
                            value={inlineImageCaption}
                            onChange={(e) => setInlineImageCaption(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-[#c3e8fb] px-3 py-1.5 text-xs"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setInlineEditId(null)}
                          className="rounded-lg border border-[#c3e8fb] px-3 py-1.5 text-xs font-bold text-[#0d2433] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingCms}
                          data-testid={`cpanel-inline-save-${mod.id}`}
                          onClick={() => void handleSaveInlineWording(mod.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a74b5] hover:bg-[#0d2433] text-white px-4 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save Wording</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
