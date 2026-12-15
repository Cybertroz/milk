import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Film } from 'lucide-react';
import {
  ASSET_IMAGES,
  CORE_VALUES,
  FARM_TO_CUP_STEPS,
  MANAGERS_MESSAGE,
  MISSION_STATEMENT,
  PARTNERSHIP_ERA_FILTERS,
  PARTNERSHIP_MILESTONES,
  VISION_STATEMENT,
  type PartnershipMilestone,
} from '../content/dairyContent';
import type { PageRoute } from '../types/dairy';
import { resolveAssetUrl } from '../utils/wpConfig';
import { ResilientImage } from './BrandMark';
import { SectionPageBreak } from './SectionPageBreak';

interface AboutPageProps {
  onNavigate?: (page: PageRoute, sectionId?: string) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [showPlantVideo, setShowPlantVideo] = useState(false);
  const [activeValueIndex, setActiveValueIndex] = useState(0);
  const [activeEra, setActiveEra] = useState<'all' | PartnershipMilestone['era']>('all');
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(
    PARTNERSHIP_MILESTONES[0].id
  );
  const stepRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute('data-step-index'));
            if (!Number.isNaN(idx)) {
              setActiveStepIndex(idx);
            }
          }
        });
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: 0.1 }
    );

    stepRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const activeStep = FARM_TO_CUP_STEPS[activeStepIndex] ?? FARM_TO_CUP_STEPS[0];
  const activeValue = CORE_VALUES[activeValueIndex] ?? CORE_VALUES[0];

  const visiblePartnerships = useMemo(
    () =>
      activeEra === 'all'
        ? PARTNERSHIP_MILESTONES
        : PARTNERSHIP_MILESTONES.filter((item) => item.era === activeEra),
    [activeEra]
  );

  const spotlightIndex = useMemo(() => {
    const idx = visiblePartnerships.findIndex((item) => item.id === selectedPartnerId);
    return idx >= 0 ? idx : 0;
  }, [visiblePartnerships, selectedPartnerId]);

  const spotlightPartner = visiblePartnerships[spotlightIndex] ?? visiblePartnerships[0];

  const handleSelectEra = (nextEra: 'all' | PartnershipMilestone['era']) => {
    setActiveEra(nextEra);
    const nextList =
      nextEra === 'all'
        ? PARTNERSHIP_MILESTONES
        : PARTNERSHIP_MILESTONES.filter((item) => item.era === nextEra);
    if (nextList[0]) {
      setSelectedPartnerId(nextList[0].id);
    }
  };

  const handleStepSpotlight = (delta: -1 | 1) => {
    if (visiblePartnerships.length === 0) return;
    const nextIdx =
      (spotlightIndex + delta + visiblePartnerships.length) %
      visiblePartnerships.length;
    setSelectedPartnerId(visiblePartnerships[nextIdx].id);
  };

  return (
    <div data-testid="about-page" className="animate-page-in">
      {/* Opening Band (Pale Sky) */}
      <section className="bg-[#eef8fe] py-10 sm:py-14 lg:py-16">
        <div className="site-container">
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#0a74b5]">
            Limuru Dairy Farmers’ Co-operative Society Ltd.
          </div>
          <h1 className="heading-underline fluid-page-h1 font-bold tracking-tight text-[#0d2433] mt-2">
            About Us
          </h1>
          <p className="text-base sm:text-xl font-medium leading-relaxed text-[#0d2433]/90 mt-6 max-w-3xl">
            Limuru Dairy Farmers’ Co-operative Society is wholly owned by
            smallholder farmer members across the lush Limuru and Kiambu
            highlands—uniting 11,850 dedicated households to deliver pure Kenyan
            dairy while maximizing returns back to the farm.
          </p>
        </div>
      </section>

      <SectionPageBreak
        variant="cream-arch"
        fromBg="#eef8fe"
        toBg="#ffffff"
        ribbonColor="rgba(143, 213, 247, 0.35)"
      />

      {/* 1. Manager's Message (White - First section in About Us) */}
      <section id="managers-message" className="scroll-mt-36 lg:scroll-mt-24 bg-white py-12 sm:py-16 lg:py-20">
        <div className="site-container">
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#0a74b5]">
            {MANAGERS_MESSAGE.eyebrow}
          </div>
          <h2 className="heading-underline fluid-h2 font-bold tracking-tight text-[#0d2433] mt-1">
            {MANAGERS_MESSAGE.heading}
          </h2>

          <div className="mt-10 layout-split-5-7 gap-10 items-center">
            <div>
              <div className="bg-[#eef8fe] rounded-2xl p-3 border border-[#c3e8fb] shadow-[0_20px_50px_-24px_rgba(13,36,51,0.16)]">
                <ResilientImage
                  src={MANAGERS_MESSAGE.image}
                  alt={MANAGERS_MESSAGE.imageAlt}
                  loading="lazy"
                  className="w-full rounded-xl aspect-[4/3] object-cover object-[50%_18%]"
                />
                <div className="pt-3 px-1 text-xs font-semibold text-[#0d2433]/70">
                  {MANAGERS_MESSAGE.caption}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <blockquote className="bg-[#eef8fe]/60 border border-[#c3e8fb] p-5 text-lg sm:text-xl font-semibold text-[#0d2433] leading-relaxed">
                {MANAGERS_MESSAGE.quote}
              </blockquote>
              {MANAGERS_MESSAGE.paragraphs.map((para, idx) => (
                <p
                  key={idx}
                  className="text-sm sm:text-base leading-[1.75] text-[#0d2433]/80"
                >
                  {para}
                </p>
              ))}
              <div className="pt-2 text-xs font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                {MANAGERS_MESSAGE.role}
              </div>
            </div>
          </div>
        </div>
      </section>

      <SectionPageBreak
        variant="horizon-wave"
        fromBg="#ffffff"
        toBg="#eef8fe"
        ribbonColor="rgba(143, 213, 247, 0.34)"
        printBreakBefore
      />

      {/* 2. Who We Are (Pale Sky) */}
      <section id="who-we-are" className="cv-section scroll-mt-36 lg:scroll-mt-24 bg-[#eef8fe] py-12 sm:py-16 lg:py-20">
        <div className="site-container">
          <h2 className="heading-underline fluid-h2 font-bold tracking-tight text-[#0d2433]">
            Who we are
          </h2>
          <div className="mt-10 layout-split-6-6 gap-10 items-center">
            <div className="space-y-4 text-sm sm:text-base leading-[1.75] text-[#0d2433]/80">
              <p>
                Registered as a farmer-owned dairy cooperative in 1962, Limuru Dairy
                serves as the vital link between Kiambu County’s smallholder dairy
                farmers and families across Kenya.
              </p>
              <p>
                With 11,850 active member farmers, our society collects, chills,
                tests, pasteurizes, and packages fresh milk and cultured Relish
                yoghurt daily—ensuring transparent farm-gate payouts, veterinary
                stewardship, and affordable quality nutrition.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl p-3 border border-[#c3e8fb] shadow-[0_20px_50px_-24px_rgba(13,36,51,0.16)]">
                <ResilientImage
                  src={ASSET_IMAGES.maziwaHouse}
                  alt="Maziwa House headquarters of Limuru Dairy Farmers Co-operative Society Ltd"
                  loading="lazy"
                  className="w-full rounded-xl aspect-[4/3] object-cover object-top"
                />
                <div className="pt-3 px-1 text-xs font-semibold text-[#0d2433]/70">
                  Maziwa House · Cooperative HQ, Limuru Town
                </div>
              </div>
              <div className="bg-white rounded-2xl p-3 border border-[#c3e8fb] shadow-[0_20px_50px_-24px_rgba(13,36,51,0.16)]">
                <ResilientImage
                  src={ASSET_IMAGES.plantReception}
                  alt="Limuru Dairy processing plant Reception building and landscaped grounds"
                  loading="lazy"
                  className="w-full rounded-xl aspect-[4/3] object-cover"
                />
                <div className="pt-3 px-1 text-xs font-semibold text-[#0d2433]/70">
                  Processing Plant Reception · Limuru Dairy Farmers Coop Operations
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <SectionPageBreak
        variant="cream-arch"
        fromBg="#eef8fe"
        toBg="#ffffff"
        ribbonColor="rgba(143, 213, 247, 0.34)"
      />

      {/* 2. Vision, Mission & Interactive Core Values (White) */}
      <section id="vision-values" className="cv-section scroll-mt-36 lg:scroll-mt-24 bg-white py-12 sm:py-16 lg:py-20">
        <div className="site-container space-y-8 sm:space-y-12">
          <div>
            <h2 className="heading-underline fluid-h2 font-bold tracking-tight text-[#0d2433]">
              Vision, mission &amp; core values
            </h2>
            <p className="text-sm sm:text-base text-[#1b394d] mt-4 max-w-2xl leading-relaxed">
              Strategic ideals and enduring principles that guide Limuru Dairy Farmers’ Co-operative Society Ltd across farm extension, processing, and doorstep delivery.
            </p>
          </div>

          <div className="layout-split-2 gap-5 sm:gap-6 items-stretch">
            <div className="bg-[#0d2433] text-white p-6 sm:p-9 flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold tracking-wide text-[#8fd5f7]">
                  {VISION_STATEMENT.eyebrow}
                </div>
                <p className="text-xs sm:text-sm text-white/75 mt-2 leading-relaxed">
                  {VISION_STATEMENT.lead}
                </p>
                <p className="text-2xl sm:text-3xl font-bold text-white mt-5 leading-snug text-balance">
                  {VISION_STATEMENT.statement}
                </p>
              </div>
              <div className="mt-8 pt-4 border-t border-white/15 flex items-center justify-between text-xs text-[#8fd5f7]">
                <span>Cooperative Direction</span>
                <span>11,850 Member Households</span>
              </div>
            </div>

            <div className="bg-[#eef8fe] p-6 sm:p-9 border border-[#c3e8fb] flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold tracking-wide text-[#0a74b5]">
                  {MISSION_STATEMENT.eyebrow}
                </div>
                <p className="text-xs sm:text-sm text-[#1b394d] mt-2 leading-relaxed">
                  {MISSION_STATEMENT.lead}
                </p>
                <p className="text-base sm:text-lg font-semibold text-[#0d2433] mt-5 leading-relaxed">
                  {MISSION_STATEMENT.statement}
                </p>
              </div>
              <div className="mt-8 pt-4 border-t border-[#c3e8fb] flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#0a74b5] font-semibold">
                <span>Sustainable Milk</span>
                <span aria-hidden="true">·</span>
                <span>Value Addition</span>
                <span aria-hidden="true">·</span>
                <span>Animal Feeds &amp; Vet Care</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <h3 className="text-lg font-bold text-[#0d2433]">
                Six Core Values
              </h3>
              <p className="text-xs text-[#1b394d]">
                Select any value below to see how it shapes daily cooperative practice.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {CORE_VALUES.map((val, idx) => {
                const isSelected = idx === activeValueIndex;
                return (
                  <button
                    key={val.name}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setActiveValueIndex(idx)}
                    data-testid={`core-value-${val.name.toLowerCase().replace(/\s+/g, '-')}`}
                    className={`text-left p-5 sm:p-6 border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0a74b5] ${
                      isSelected
                        ? 'bg-[#0d2433] text-white border-[#0d2433] shadow-[0_14px_32px_-16px_rgba(13,36,51,0.35)]'
                        : 'bg-[#eef8fe]/65 text-[#0d2433] border-[#c3e8fb] hover:bg-[#eef8fe]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-sm font-bold ${
                          isSelected ? 'text-[#8fd5f7]' : 'text-[#0a74b5]'
                        }`}
                      >
                        {val.numeral}. {val.name}
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          isSelected ? 'text-white/75' : 'text-[#1b394d]/60'
                        }`}
                      >
                        0{idx + 1} / 06
                      </span>
                    </div>
                    <p
                      className={`text-xs sm:text-sm leading-relaxed mt-2.5 ${
                        isSelected ? 'text-white/85' : 'text-[#1b394d]'
                      }`}
                    >
                      {val.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            <div
              data-testid="core-value-spotlight"
              className="bg-[#f4faff] border border-[#c3e8fb] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1 max-w-3xl">
                <div className="text-xs font-semibold text-[#0a74b5]">
                  In Practice · {activeValue.numeral}. {activeValue.name}
                </div>
                <p className="text-sm sm:text-base text-[#0d2433] leading-relaxed">
                  {activeValue.detail}
                </p>
              </div>
              <div className="text-xs font-semibold text-[#0a74b5] shrink-0 tabular-nums">
                Core Principle 0{activeValueIndex + 1} of 06
              </div>
            </div>
          </div>
        </div>
      </section>

      <SectionPageBreak
        variant="horizon-wave"
        fromBg="#ffffff"
        toBg="#eef8fe"
        ribbonColor="rgba(39, 168, 236, 0.24)"
      />

      {/* 3. From Farm to Cup (Pale Sky) */}
      <section id="farm-to-cup" className="cv-section scroll-mt-36 lg:scroll-mt-24 bg-[#eef8fe] py-12 sm:py-16 lg:py-20">
        <div className="site-container">
          <div className="mb-8 sm:mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <h2 className="heading-underline fluid-h2 font-bold tracking-tight text-[#0d2433]">
                From farm to cup
              </h2>
              <p className="text-base text-[#1b394d] mt-4 max-w-2xl leading-relaxed">
                Every drop is collected from 11,850 member farms across Limuru, tested
                for density and freshness below 4°C inside Maziwa House, and dispatched
                in our own chilled fleet.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setShowPlantVideo((prev) => !prev)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer min-h-[44px] ${
                  showPlantVideo
                    ? 'bg-[#0d2433] text-white border-[#0d2433]'
                    : 'bg-white text-[#0d2433] border-[#c3e8fb] hover:bg-[#dff1fb]'
                }`}
              >
                <Film className="w-4 h-4 text-[#0a74b5]" aria-hidden="true" />
                <span>{showPlantVideo ? 'View Step Photos' : 'Watch Maziwa House Film'}</span>
              </button>
            </div>
          </div>

          <div className="layout-split-6-6 gap-7 sm:gap-10 lg:gap-12 items-start">
            {/* Sticky Real Photo / Plant Tour Frame */}
            <div className="min-[861px]:sticky min-[861px]:top-24">
              <div className="bg-white rounded-2xl border border-[#c3e8fb] p-3 sm:p-4 shadow-[0_24px_60px_-24px_rgba(13,36,51,0.14)]">
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#dff1fb]">
                  {showPlantVideo ? (
                    <video
                      src={resolveAssetUrl('/assets/media/inside-our-plant.mp4')}
                      controls
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      poster={resolveAssetUrl('/assets/aistudio/Maziwa_hse_555665bd.webp')}
                      aria-label="Walkthrough of Maziwa House processing floor and packaging in Limuru"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ResilientImage
                      key={activeStep.id}
                      src={activeStep.image}
                      alt={`${activeStep.title} — ${activeStep.subtitle}`}
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  )}

                  {!showPlantVideo && (
                    <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:bottom-4 sm:left-4 sm:right-4 rounded-xl bg-[#0d2433]/92 backdrop-blur-md border border-white/20 p-3 sm:p-4 flex items-center justify-between gap-3 shadow-lg text-white">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-xl sm:text-3xl font-extrabold text-[#8fd5f7] tabular-nums leading-none shrink-0">
                          {activeStep.stepNumber}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold uppercase tracking-[0.12em] text-[#8fd5f7] truncate">
                            {activeStep.subtitle}
                          </div>
                          <div className="text-sm sm:text-base font-bold text-white truncate">
                            {activeStep.title}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[11px] font-semibold text-white/80 uppercase tracking-wider">
                          {activeStep.metricLabel}
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-[#8fd5f7] tabular-nums">
                          {activeStep.metricValue}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 4-Step Selector Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mt-3">
                  {FARM_TO_CUP_STEPS.map((step, idx) => {
                    const isActive = !showPlantVideo && idx === activeStepIndex;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => {
                          setShowPlantVideo(false);
                          setActiveStepIndex(idx);
                        }}
                        className={`rounded-lg p-2.5 text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0a74b5] ${
                          isActive
                            ? 'bg-[#0d2433] text-white'
                            : 'bg-[#eef8fe] text-[#0d2433] hover:bg-[#dff1fb]'
                        }`}
                      >
                        <div className="text-xs font-extrabold tabular-nums">
                          {step.stepNumber}
                        </div>
                        <div className="text-xs font-semibold truncate mt-0.5">
                          {step.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 4 Concise Narrative Steps */}
            <div className="relative sm:pl-9">
              <div
                aria-hidden="true"
                className="hidden sm:block absolute left-3 top-6 bottom-6 w-[3px] bg-[#c3e8fb] overflow-hidden"
              >
                <div
                  className="w-full h-full bg-[#0a74b5] transition-transform duration-500 ease-out"
                  style={{
                    transform: `scaleY(${(activeStepIndex + 1) / FARM_TO_CUP_STEPS.length})`,
                    transformOrigin: 'top',
                  }}
                />
              </div>

              <div className="space-y-4">
                {FARM_TO_CUP_STEPS.map((step, idx) => {
                  const isActive = idx === activeStepIndex;
                  const isPassed = idx <= activeStepIndex;
                  return (
                    <div
                      key={step.id}
                      ref={(el) => {
                        stepRefs.current[idx] = el;
                      }}
                      data-step-index={idx}
                      onClick={() => {
                        setShowPlantVideo(false);
                        setActiveStepIndex(idx);
                      }}
                      className={`relative rounded-2xl p-5 sm:p-6 border transition-all duration-200 cursor-pointer ${
                        isActive
                          ? 'bg-white border-[#27a8ec] shadow-[0_16px_40px_-20px_rgba(13,36,51,0.16)]'
                          : 'bg-white/85 border-[#c3e8fb] hover:bg-white'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`hidden sm:block absolute -left-[29px] top-8 w-3 h-3 rounded-full border-2 transition-colors duration-300 ${
                          isPassed
                            ? 'bg-[#0a74b5] border-[#0a74b5]'
                            : 'bg-white border-[#c3e8fb]'
                        }`}
                      />

                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2.5 min-w-0">
                          <span className="text-2xl sm:text-3xl font-extrabold tabular-nums leading-none tracking-tight text-[#0a74b5] shrink-0">
                            {step.stepNumber}
                          </span>
                          <span className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#0a74b5]">
                            {step.subtitle}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-[#1b394d] tabular-nums shrink-0">
                          {step.metricValue}
                        </span>
                      </div>
                      <h3 className="text-xl font-bold text-[#0d2433] mt-2">
                        {step.title}
                      </h3>
                      <p className="text-base leading-relaxed text-[#1b394d] mt-2">
                        {step.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <SectionPageBreak
        variant="cream-arch"
        fromBg="#eef8fe"
        toBg="#ffffff"
        ribbonColor="rgba(143, 213, 247, 0.34)"
      />

      {/* 4. Strategic Partnerships Interactive Timeline 1962–2025 (White) */}
      <section
        id="partnerships"
        data-testid="partnerships-section"
        className="cv-section scroll-mt-36 lg:scroll-mt-24 bg-white py-14 sm:py-20 lg:py-24"
      >
        <div className="site-container space-y-10 sm:space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#0a74b5]/15 pb-8">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#eef8fe] border border-[#c3e8fb] text-xs font-bold uppercase tracking-[0.18em] text-[#0a74b5]">
                Institutional Alliances · 1962 – 2025
              </div>
              <h2 className="heading-underline fluid-h2 font-bold tracking-tight text-[#0d2433] mt-3">
                Partnerships powering the value chain
              </h2>
              <p className="text-base text-[#1b394d] mt-4 max-w-2xl leading-relaxed">
                From UNICEF’s founding collection gear in 1962 to the 121 Kwh solar
                array in 2025, every strategic alliance expands milk capacity, lowers
                farm costs, and uplifts Kiambu dairy households.
              </p>
            </div>
            <div className="flex items-center gap-3 bg-[#f4fafe] border border-[#c3e8fb] px-4 py-3 rounded-2xl shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0a74b5] animate-pulse" aria-hidden="true" />
              <span className="text-xs font-extrabold text-[#0d2433] uppercase tracking-wider tabular-nums">
                {visiblePartnerships.length} Recorded Milestones
              </span>
            </div>
          </div>

          {/* Interactive Era Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter cooperative partnerships by era"
            className="flex flex-wrap gap-2.5"
          >
            {PARTNERSHIP_ERA_FILTERS.map((era) => {
              const isActive = activeEra === era.id;
              return (
                <button
                  key={era.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSelectEra(era.id)}
                  data-testid={`partner-filter-${era.id}`}
                  className={`min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold tracking-wider uppercase transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0a74b5] ${
                    isActive
                      ? 'bg-[#0d2433] text-white shadow-md scale-[1.02]'
                      : 'bg-[#eef8fe]/80 text-[#0d2433] border border-[#c3e8fb] hover:bg-[#eef8fe] hover:border-[#0a74b5]/40'
                  }`}
                >
                  {era.label}
                </button>
              );
            })}
          </div>

          <div className="layout-split-5-7 gap-8 lg:gap-10 items-start">
            {/* Sticky Interactive Spotlight Panel with Glassmorphism & Accent Glow */}
            {spotlightPartner && (
              <div className="min-[861px]:sticky min-[861px]:top-24">
                <div
                  data-testid="partnership-spotlight"
                  className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#072a44] via-[#0d2433] to-[#0a74b5] text-white p-7 sm:p-9 space-y-6 shadow-[0_28px_64px_-20px_rgba(7,42,68,0.45)] border border-white/20"
                >
                  <div
                    aria-hidden="true"
                    className="absolute -right-10 -bottom-10 text-[140px] font-black text-white/[0.04] pointer-events-none tabular-nums select-none"
                  >
                    {spotlightPartner.year}
                  </div>

                  <div className="relative z-10 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-bold text-[#8fd5f7] tracking-wider uppercase">
                      {spotlightPartner.eraLabel}
                    </span>
                    <span className="text-xs font-semibold text-[#8fd5f7]/80 truncate">
                      {spotlightPartner.focusTag}
                    </span>
                  </div>

                  <div className="relative z-10">
                    <div className="text-5xl sm:text-6xl font-black text-[#8fd5f7] tabular-nums tracking-tight">
                      {spotlightPartner.year}
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-white mt-2 leading-tight">
                      {spotlightPartner.partner}
                    </h3>
                  </div>

                  <p className="relative z-10 text-sm sm:text-base text-white/90 leading-relaxed font-medium">
                    {spotlightPartner.purpose}
                  </p>

                  {spotlightPartner.objectives &&
                    spotlightPartner.objectives.length > 0 && (
                      <div className="relative z-10 pt-4 border-t border-white/15 space-y-3">
                        <div className="text-xs font-bold uppercase tracking-[0.14em] text-[#8fd5f7]">
                          Key Partnership Objectives
                        </div>
                        <ul className="space-y-2.5 text-xs sm:text-sm text-white/90">
                          {spotlightPartner.objectives.map((obj, oIdx) => (
                            <li key={oIdx} className="flex items-start gap-2.5 leading-relaxed">
                              <span
                                aria-hidden="true"
                                className="w-5 h-5 rounded-full bg-[#27a8ec]/20 border border-[#8fd5f7]/40 flex items-center justify-center text-[#8fd5f7] font-black text-[11px] shrink-0 mt-0.5"
                              >
                                {oIdx + 1}
                              </span>
                              <span>{obj}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                  <div className="relative z-10 pt-4 border-t border-white/15 flex items-center justify-between gap-3">
                    <span className="text-xs text-white/70 font-semibold tabular-nums">
                      Milestone {spotlightIndex + 1} of {visiblePartnerships.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleStepSpotlight(-1)}
                        aria-label="Previous partnership milestone"
                        className="min-h-[42px] min-w-[42px] rounded-xl inline-flex items-center justify-center bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStepSpotlight(1)}
                        aria-label="Next partnership milestone"
                        className="min-h-[42px] min-w-[42px] rounded-xl inline-flex items-center justify-center bg-[#27a8ec] hover:bg-white hover:text-[#0d2433] text-white border border-[#27a8ec] transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Complete Interactive Chronological Partner Ledger with Timeline Rail */}
            <div className="relative space-y-4 sm:pl-6" data-testid="partnerships-ledger">
              <div
                aria-hidden="true"
                className="hidden sm:block absolute left-2 top-4 bottom-4 w-0.5 bg-gradient-to-b from-[#0a74b5] via-[#27a8ec] to-[#c3e8fb]"
              />

              {visiblePartnerships.map((item) => {
                const isSelected = spotlightPartner?.id === item.id;
                return (
                  <div key={item.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={`hidden sm:block absolute -left-[27px] top-6 w-3.5 h-3.5 rounded-full border-2 transition-all duration-300 ${
                        isSelected
                          ? 'bg-[#0a74b5] border-white ring-4 ring-[#27a8ec]/30 scale-125'
                          : 'bg-white border-[#0a74b5]/40 hover:border-[#0a74b5]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedPartnerId(item.id)}
                      aria-pressed={isSelected}
                      data-testid={`partner-row-${item.id}`}
                      className={`w-full text-left p-6 sm:p-7 rounded-2xl border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0a74b5] ${
                        isSelected
                          ? 'bg-gradient-to-r from-[#eef8fe] to-[#f4fafe] border-[#0a74b5] shadow-[0_18px_45px_-18px_rgba(10,116,181,0.22)] ring-1 ring-[#0a74b5]/20'
                          : 'bg-[#fafdfd] border-[#c3e8fb]/70 hover:bg-[#eef8fe]/60 hover:border-[#0a74b5]/40'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="text-xl sm:text-2xl font-black text-[#0a74b5] tabular-nums tracking-tight">
                            {item.year}
                          </span>
                          <h3 className="text-base sm:text-lg font-bold text-[#0d2433]">
                            {item.partner}
                          </h3>
                        </div>
                        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#eef8fe] border border-[#c3e8fb] text-[11px] font-bold text-[#0a74b5] tracking-wider uppercase">
                          {item.focusTag}
                        </span>
                      </div>

                      <p className="text-sm sm:text-base text-[#1b394d] mt-3 leading-relaxed font-normal">
                        {item.purpose}
                      </p>

                      {item.objectives && item.objectives.length > 0 && (
                        <ul className="mt-4 pt-4 border-t border-[#c3e8fb]/60 space-y-2 text-xs sm:text-sm text-[#0d2433]">
                          {item.objectives.map((obj, oIdx) => (
                            <li key={oIdx} className="flex items-start gap-2.5 leading-relaxed">
                              <span aria-hidden="true" className="text-[#0a74b5] font-bold mt-0.5">
                                •
                              </span>
                              <span className="text-[#1b394d]/90">{obj}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Clean Closing CTA to Shop & Gallery (White above Pale-Sky Footer) */}
      {onNavigate && (
        <section className="bg-white py-14 border-t border-[#c3e8fb]">
          <div className="site-container flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0a74b5]">
                From Our Farms To Your Table
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0d2433] mt-1">
                Experience Limuru Fresh &amp; Relish Today
              </h2>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('gallery')}
                className="inline-flex items-center gap-2 bg-[#eef8fe] hover:bg-[#dff1fb] border border-[#c3e8fb] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#0d2433] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>View Photo Gallery</span>
                <ArrowRight className="w-4 h-4 text-[#0a74b5]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="inline-flex items-center gap-2 bg-[#0a74b5] hover:bg-[#0d2433] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Shop Dairy Range</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
