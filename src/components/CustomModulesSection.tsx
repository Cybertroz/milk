import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { CmsModulePlacement, CmsPageTarget, PageRoute } from '../types/dairy';
import { useSiteContent } from '../context/SiteContentContext';
import { ResilientImage } from './BrandMark';

interface CustomModulesSectionProps {
  page: CmsPageTarget;
  placement: CmsModulePlacement;
  onNavigate?: (page: PageRoute) => void;
}

export function CustomModulesSection({
  page,
  placement,
  onNavigate,
}: CustomModulesSectionProps) {
  const { siteContent } = useSiteContent();

  const modules = siteContent.customModules.filter(
    (m) => m.visible && m.page === page && m.placement === placement
  );

  if (modules.length === 0) return null;

  return (
    <div data-testid={`custom-modules-${page}-${placement}`} className="space-y-4">
      {modules.map((mod) => {
        if (mod.layout === 'banner-callout') {
          return (
            <section
              key={mod.id}
              data-testid={`custom-module-${mod.id}`}
              className="bg-gradient-to-r from-[#072a44] via-[#0d2433] to-[#0a4d7a] text-white py-6 sm:py-8 border-y border-white/15"
            >
              <div className="site-container flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8fd5f7]">
                    {mod.eyebrow}
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
                    {mod.title}
                  </h2>
                  <p className="text-sm text-white/85 leading-relaxed">{mod.body}</p>
                </div>

                {mod.ctaLabel && mod.ctaRoute && onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate(mod.ctaRoute!)}
                    className="btn-shine inline-flex items-center gap-2 rounded-xl bg-[#27a8ec] hover:bg-white text-[#0d2433] text-xs font-extrabold uppercase tracking-wider px-5 py-3 transition-colors cursor-pointer shrink-0 self-start md:self-auto"
                  >
                    <span>{mod.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </div>
            </section>
          );
        }

        if (mod.layout === 'spotlight-card') {
          return (
            <section
              key={mod.id}
              data-testid={`custom-module-${mod.id}`}
              className="bg-[#eef8fe]/70 py-8 sm:py-10 border-y border-[#c3e8fb]"
            >
              <div className="site-container">
                <div className="bg-white rounded-2xl border border-[#c3e8fb] p-5 sm:p-8 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  <div className={mod.image ? 'md:col-span-7 space-y-2.5' : 'md:col-span-12 space-y-2.5'}>
                    <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0a74b5]">
                      {mod.eyebrow}
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#0d2433]">
                      {mod.title}
                    </h2>
                    <p className="text-sm sm:text-base text-[#1b394d] leading-relaxed">
                      {mod.body}
                    </p>
                    {mod.ctaLabel && mod.ctaRoute && onNavigate && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => onNavigate(mod.ctaRoute!)}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider px-4 py-2.5 transition-colors cursor-pointer"
                        >
                          <span>{mod.ctaLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                  {mod.image && (
                    <div className="md:col-span-5">
                      <div className="rounded-xl overflow-hidden border border-[#c3e8fb] bg-[#eef8fe] p-1.5">
                        <ResilientImage
                          src={mod.image}
                          alt={mod.imageCaption || mod.title}
                          loading="lazy"
                          className="w-full rounded-lg aspect-[4/3] object-cover"
                        />
                        {mod.imageCaption && (
                          <div className="px-2 pt-2 pb-1 text-xs font-semibold text-[#0d2433]/70">
                            {mod.imageCaption}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        }

        return (
          <section
            key={mod.id}
            data-testid={`custom-module-${mod.id}`}
            className="bg-white py-8 sm:py-12 border-y border-[#0a74b5]/10"
          >
            <div className="site-container">
              <div className="layout-split-6-6 gap-6 sm:gap-10 items-center">
                {mod.image && (
                  <div className="bg-[#eef8fe] rounded-2xl p-2.5 border border-[#c3e8fb] shadow-sm">
                    <ResilientImage
                      src={mod.image}
                      alt={mod.imageCaption || mod.title}
                      loading="lazy"
                      className="w-full rounded-xl aspect-[4/3] object-cover"
                    />
                    {mod.imageCaption && (
                      <div className="pt-2 px-1 text-xs font-semibold text-[#0d2433]/75">
                        {mod.imageCaption}
                      </div>
                    )}
                  </div>
                )}
                <div className={`space-y-3 ${!mod.image ? 'col-span-full max-w-3xl' : ''}`}>
                  <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0a74b5]">
                    {mod.eyebrow}
                  </div>
                  <h2 className="heading-underline fluid-h2 font-bold tracking-tight text-[#0d2433]">
                    {mod.title}
                  </h2>
                  <p className="text-sm sm:text-base text-[#1b394d] leading-relaxed">
                    {mod.body}
                  </p>
                  {mod.ctaLabel && mod.ctaRoute && onNavigate && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => onNavigate(mod.ctaRoute!)}
                        className="btn-shine inline-flex items-center gap-2 rounded-xl bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-bold uppercase tracking-wider px-5 py-3 transition-colors cursor-pointer"
                      >
                        <span>{mod.ctaLabel}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
