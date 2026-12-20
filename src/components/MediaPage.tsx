import React from 'react';
import { Mail } from 'lucide-react';
import { useSiteContent } from '../context/SiteContentContext';
import { getResolvedPageSections, isBuiltInModuleVisible } from '../utils/siteContent';
import { ResilientImage } from './BrandMark';
import { CustomModulesSection } from './CustomModulesSection';
import type { PageRoute } from '../types/dairy';

interface MediaPageProps {
  onNavigate?: (page: PageRoute) => void;
}

export function MediaPage({ onNavigate }: MediaPageProps) {
  const { siteContent } = useSiteContent();
  const mediaContent = getResolvedPageSections(siteContent).media;
  const visibleArticles = siteContent.mediaArticles.filter((a) => a.visible !== false);

  return (
    <div className="animate-page-in bg-white">
      {isBuiltInModuleVisible(siteContent, 'media-intro') && (
        <section className="bg-[#eef8fe] py-10 sm:py-14">
          <div className="site-container">
            <h1 className="heading-underline fluid-page-h1 font-bold tracking-tight text-[#0d2433]">
              {mediaContent.heading}
            </h1>
            <p className="text-sm sm:text-base text-[#0d2433]/75 mt-4 max-w-2xl">
              {mediaContent.description}
            </p>
          </div>
        </section>
      )}

      <CustomModulesSection page="media" placement="top" onNavigate={onNavigate} />

      <section className="py-10 sm:py-14 lg:py-16">
        <div className="site-container space-y-8 sm:space-y-12">
          {visibleArticles.map((article) => (
            <article
              key={article.id}
              className="cv-section group layout-split-5-7 gap-6 sm:gap-8 rounded-2xl border border-[#c3e8fb] bg-[#f7fbff] hover:border-[#27a8ec] p-4 sm:p-8 lg:p-9 shadow-[0_18px_48px_-28px_rgba(13,36,51,0.16)] transition-all duration-300"
            >
              <div>
                <div className="aspect-[3/2] rounded-xl bg-white p-1.5 border border-[#c3e8fb] overflow-hidden shadow-xs">
                  <ResilientImage
                    src={article.image}
                    alt={article.title}
                    loading="lazy"
                    className="w-full h-full rounded-lg object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                    <span>{article.date}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.category}</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[#0d2433] mt-2 leading-snug">
                    {article.title}
                  </h2>
                  <p className="text-sm font-semibold text-[#0d2433]/85 mt-3">
                    {article.summary}
                  </p>
                  <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#0d2433]/75">
                    {article.body.map((paragraph, idx) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          ))}

          {/* Media Enquiries Block */}
          {isBuiltInModuleVisible(siteContent, 'media-enquiries') && (
            <div className="rounded-2xl bg-gradient-to-r from-[#0d2433] to-[#0a4d7a] text-white p-6 sm:p-8 lg:p-10 flex flex-col md:flex-row md:items-center justify-between gap-5 sm:gap-6 shadow-[0_24px_60px_-24px_rgba(13,36,51,0.35)]">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-white">
                  {mediaContent.enquiriesHeading}
                </h2>
                <p className="text-sm text-white/80 mt-1.5 max-w-xl">
                  {mediaContent.enquiriesDescription}
                </p>
              </div>
              <a
                href="mailto:info@limurudairy.co.ke?subject=Media%20Enquiry%20-%20Limuru%20Dairy"
                className="btn-shine inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#8fd5f7] hover:bg-white text-[#0d2433] text-[11px] sm:text-xs font-bold uppercase tracking-wider px-5 sm:px-6 py-3.5 sm:py-4 transition-colors shrink-0 break-all"
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>info@limurudairy.co.ke</span>
              </a>
            </div>
          )}
        </div>
      </section>
      <CustomModulesSection page="media" placement="bottom" onNavigate={onNavigate} />
    </div>
  );
}
