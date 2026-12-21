import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  PhoneCall,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Truck,
  Users,
} from 'lucide-react';
import type {
  FlavourKey,
  PageRoute,
  Product,
} from '../types/dairy';
import {
  FLAVOUR_TABS,
  getSiblingSizesForProduct,
} from '../utils/catalog';
import {
  CooperativeTrustMarksStrip,
  ProductStudioVisual,
} from './BrandMark';
import { HeroShowcase } from './HeroShowcase';
import { CustomModulesSection } from './CustomModulesSection';
import { MilkFlowDivider } from './PageHeaderBanner';
import { MilkFluidCanvas, type MilkFluidCanvasHandle } from './MilkFluidCanvas';
import milkFlowWave from '../assets/images/milk_flow_wave_blue_1797839776780.jpg';
import { useSiteContent } from '../context/SiteContentContext';
import {
  getVisibleProducts,
  getVisibleShowcaseProducts,
  isBuiltInModuleVisible,
} from '../utils/siteContent';
import { buildApiHeaders, resolveApiUrl } from '../utils/wpConfig';

function SignatureTiltProductCard({
  product,
  catalogProducts,
  idx,
  recentlyAddedIds,
  prefersReducedMotion,
  onAddToCart,
  onQuickView,
  onSplashAtEl,
}: {
  product: Product;
  catalogProducts: Product[];
  idx: number;
  recentlyAddedIds: Record<string, boolean>;
  prefersReducedMotion: boolean;
  onAddToCart: (
    product: Product,
    sourceEl?: HTMLElement | null,
    quantity?: number
  ) => void;
  onQuickView: (product: Product) => void;
  onSplashAtEl?: (el: HTMLElement | null, accentTint?: string) => void;
}) {
  const siblings = useMemo(
    () => getSiblingSizesForProduct(product, catalogProducts),
    [product, catalogProducts]
  );
  const [selectedSku, setSelectedSku] = useState<Product>(product);
  const cardRef = useRef<HTMLElement | null>(null);
  const rafMoveRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedSku(product);
  }, [product]);

  useEffect(() => {
    return () => {
      if (rafMoveRef.current !== null) {
        window.cancelAnimationFrame(rafMoveRef.current);
      }
    };
  }, []);

  const isAdded = Boolean(recentlyAddedIds[selectedSku.id]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (prefersReducedMotion || !cardRef.current) return;
      const clientX = e.clientX;
      const clientY = e.clientY;
      if (rafMoveRef.current !== null) {
        window.cancelAnimationFrame(rafMoveRef.current);
      }
      rafMoveRef.current = window.requestAnimationFrame(() => {
        const el = cardRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const nx = (clientX - rect.left) / rect.width - 0.5;
        const ny = (clientY - rect.top) / rect.height - 0.5;
        el.style.setProperty('--tilt-rx', `${(-ny * 10).toFixed(2)}deg`);
        el.style.setProperty('--tilt-ry', `${(nx * 12).toFixed(2)}deg`);
        el.style.setProperty('--tilt-px', `${(nx * 6).toFixed(1)}px`);
        el.style.setProperty('--tilt-py', `${(ny * 6).toFixed(1)}px`);
        el.style.setProperty('--glare-x', `${(15 + (nx + 0.5) * 70).toFixed(1)}%`);
        el.style.setProperty('--glare-y', `${(15 + (ny + 0.5) * 70).toFixed(1)}%`);
        el.style.setProperty('--glare-o', '0.5');
      });
    },
    [prefersReducedMotion]
  );

  const handleMouseLeave = useCallback(() => {
    if (rafMoveRef.current !== null) {
      window.cancelAnimationFrame(rafMoveRef.current);
      rafMoveRef.current = null;
    }
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--tilt-rx', '0deg');
    el.style.setProperty('--tilt-ry', '0deg');
    el.style.setProperty('--tilt-px', '0px');
    el.style.setProperty('--tilt-py', '0px');
    el.style.setProperty('--glare-o', '0');
  }, []);

  return (
    <article
      ref={cardRef}
      data-reveal="up"
      style={{ transitionDelay: `${idx * 65}ms` }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      data-testid={`signature-card-${product.id}`}
      className="product-tilt-card group relative z-0 hover:z-20 rounded-2xl border border-[#c3e8fb] hover:border-[#27a8ec] overflow-hidden bg-[#eef8fe] flex flex-col justify-between shadow-[0_14px_34px_-22px_rgba(13,36,51,0.18)] hover:shadow-[0_24px_48px_-20px_rgba(10,116,181,0.26)]"
    >
      {!prefersReducedMotion && (
        <div
          aria-hidden="true"
          className="product-tilt-glare"
        />
      )}

      {/* Top Spec Header */}
      <div className="relative z-10 px-3.5 pt-2.5 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-extrabold text-[#0a74b5] tabular-nums">
          {String(idx + 1).padStart(2, '0')}
        </span>
        <span className="text-[11px] font-bold text-[#1b394d]">
          {selectedSku.size}
        </span>
      </div>

      {/* Product Pack Visual */}
      <div
        onClick={() => onQuickView(selectedSku)}
        style={prefersReducedMotion ? undefined : { transform: 'translateZ(16px)' }}
        className="relative flex items-center justify-center px-2.5 py-1.5 cursor-pointer"
      >
        <div className="w-full h-32 sm:h-36 transition-transform duration-500 ease-out group-hover:scale-[1.06]">
          <ProductStudioVisual
            src={selectedSku.image}
            alt={`${selectedSku.name} ${selectedSku.size}`}
            glowColor={selectedSku.glowColor}
            loading="lazy"
            className="w-full h-full rounded-xl"
          />
        </div>
      </div>

      {/* Lower Details & Inline Pack Switcher */}
      <div
        style={prefersReducedMotion ? undefined : { transform: 'translateZ(10px)' }}
        className="relative z-10 bg-[#0d2433] text-white p-3.5 flex-1 flex flex-col justify-between gap-2.5"
      >
        <div className="space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#8fd5f7]">
              {selectedSku.brand}
            </span>
            <span className="text-sm font-extrabold text-[#8fd5f7] tabular-nums shrink-0">
              KES {selectedSku.priceKes}
            </span>
          </div>

          <h3 className="text-[15px] font-bold text-white leading-snug">
            {selectedSku.flavourLabel}
          </h3>

          <p className="text-xs text-white/85 leading-snug line-clamp-2">
            {selectedSku.description}
          </p>
        </div>

        {/* Inline Pack Size Options */}
        {siblings.length > 1 && (
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label={`Select pack size for ${selectedSku.flavourLabel}`}
          >
            {siblings.map((sib) => {
              const active = sib.id === selectedSku.id;
              return (
                <button
                  key={sib.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedSku(sib);
                    onSplashAtEl?.(cardRef.current, sib.glowColor || '#8fd5f7');
                  }}
                  className={`rounded-md px-2.5 py-1.5 sm:px-2 sm:py-1 min-h-[36px] sm:min-h-[30px] text-[11px] font-bold tabular-nums transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8fd5f7] ${
                    active
                      ? 'bg-[#27a8ec] text-[#0d2433]'
                      : 'bg-white/12 text-white hover:bg-white/25'
                  }`}
                >
                  {sib.size}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2 pt-0.5">
          {selectedSku.inStock === false ? (
            <button
              type="button"
              disabled
              className="flex-1 rounded-lg py-2.5 px-3 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 bg-white/15 text-white/70 border border-white/20 cursor-not-allowed min-h-[44px]"
            >
              <span>Out of Stock</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                onSplashAtEl?.(e.currentTarget, selectedSku.glowColor || '#8fd5f7');
                onAddToCart(selectedSku, e.currentTarget, 1);
              }}
              className={`flex-1 rounded-lg py-2.5 px-3 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                isAdded
                  ? 'bg-[#16a34a] text-white'
                  : 'bg-[#27a8ec] hover:bg-white text-[#0d2433]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAdded ? 'Added ✓' : 'Add'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onQuickView(selectedSku)}
            className="rounded-lg bg-white/15 hover:bg-white hover:text-[#0d2433] text-white inline-flex items-center justify-center gap-1 px-3 py-2.5 text-xs font-bold cursor-pointer transition-colors shrink-0 min-h-[44px] whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8fd5f7]"
          >
            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Quick view</span>
          </button>
        </div>
      </div>
    </article>
  );
}

function AnimatedMetricCounter({
  target,
  suffix = '',
  prefix = '',
}: {
  target: number;
  suffix?: string;
  prefix?: string;
}) {
  const [displayValue, setDisplayValue] = useState(target);
  const elRef = useRef<HTMLSpanElement | null>(null);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    const node = elRef.current;
    if (!node || typeof window === 'undefined') return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof IntersectionObserver === 'undefined'
    ) {
      setDisplayValue(target);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || hasAnimatedRef.current) return;
        hasAnimatedRef.current = true;
        observer.disconnect();
        const duration = 900;
        const start = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setDisplayValue(Math.round(target * eased));
          if (t < 1) {
            window.requestAnimationFrame(step);
          } else {
            setDisplayValue(target);
          }
        };
        window.requestAnimationFrame(step);
      },
      { threshold: 0.2 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [target]);

  return (
    <span ref={elRef} className="tabular-nums">
      {prefix}
      {displayValue.toLocaleString()}
      {suffix}
    </span>
  );
}

interface HomePageProps {
  isActivePage?: boolean;
  onNavigate?: (page: PageRoute, sectionId?: string) => void;
  onNavigateShop: (flavour?: FlavourKey) => void;
  onNavigateWholesale?: () => void;
  onAddToCart: (
    product: Product,
    sourceEl?: HTMLElement | null,
    quantity?: number
  ) => void;
  onQuickView: (product: Product) => void;
  recentlyAddedIds?: Record<string, boolean>;
}

export function HomePage({
  isActivePage = true,
  onNavigate,
  onNavigateShop,
  onNavigateWholesale,
  onAddToCart,
  onQuickView,
  recentlyAddedIds = {},
}: HomePageProps) {
  const { siteContent } = useSiteContent();
  const showcaseSplashRef = useRef<MilkFluidCanvasHandle | null>(null);
  const [prefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterSuccess, setNewsletterSuccess] = useState('');
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);

  const handleSelectAudience = (target: 'shop' | 'farmers' | 'wholesale') => {
    if (target === 'farmers') {
      onNavigate?.('farmer-services');
      return;
    }
    if (target === 'wholesale') {
      if (onNavigateWholesale) {
        onNavigateWholesale();
      } else {
        onNavigateShop('all');
      }
      return;
    }
    const shopSection = document.getElementById('home-shop-section');
    if (shopSection) {
      shopSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onNavigateShop('all');
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterError('Please enter a valid email address.');
      setNewsletterSuccess('');
      return;
    }
    setNewsletterError('');
    setNewsletterSubmitting(true);
    try {
      const res = await fetch(resolveApiUrl('/api/newsletter'), {
        method: 'POST',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ email: trimmed }),
      });
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        setNewsletterSuccess(
          'Thank you for joining the Limuru Dairy cooperative community.'
        );
        setNewsletterEmail('');
        return;
      }
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setNewsletterError(data.error ?? 'Unable to subscribe right now.');
        setNewsletterSuccess('');
        return;
      }
      setNewsletterSuccess(
        data.message ?? 'Thank you for joining the Limuru Dairy cooperative community.'
      );
      void import('../lib/firebase')
        .then(({ auth, saveNewsletterToFirestore }) => {
          if (auth.currentUser?.emailVerified) {
            return saveNewsletterToFirestore(trimmed);
          }
        })
        .catch(() => {});
      setNewsletterEmail('');
    } catch {
      setNewsletterError('Network error while subscribing. Please try again.');
      setNewsletterSuccess('');
    } finally {
      setNewsletterSubmitting(false);
    }
  };

  return (
    <div className="animate-page-in">
      {/* SCREEN 1 (HOMEPAGE FOLD 1): Hero Showcase Video + Cooperative Impact Glass Bar ONLY */}
      <div
        data-testid="home-first-fold"
        className="flex flex-col bg-[#072a44] pb-3 sm:pb-5"
      >
        <HeroShowcase
          isActive={isActivePage}
          onShopNow={() => handleSelectAudience('shop')}
          onQuickView={onQuickView}
          onOrderProduct={onAddToCart}
          onSelectAudience={handleSelectAudience}
        />

        {/* Cooperative Impact Bar: sits cleanly below the video controls across phones, tablets, laptops & desktops with zero overlap */}
        <div className="relative z-20 w-full max-w-4xl mx-auto px-3 sm:px-6 mt-3 sm:mt-4 mb-2 sm:mb-3">
          <div className="animate-overlay-rise">
            <div className="relative overflow-hidden backdrop-blur-xl bg-[#0d2433]/92 border border-[#27a8ec]/60 rounded-2xl p-3.5 sm:p-5 shadow-[0_24px_70px_rgba(4,18,30,0.65)] grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-white">
              <div className="sm:col-span-2 flex justify-between sm:justify-end items-center">
                <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold text-[#bae6fd]">
                  <span className="w-2 h-2 rounded-full bg-[#16a34a] animate-pulse" />
                  <span>Live Kiambu Collection</span>
                </div>
              </div>

              <div
                onClick={() => onNavigate?.('farmer-services')}
                className="group flex items-center gap-3.5 p-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer text-left"
              >
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#27a8ec] to-[#0a74b5] text-white flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
                  <Users className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#bae6fd] uppercase tracking-wider">
                    {siteContent.home.farmersLabel}
                  </div>
                  <div className="text-xl sm:text-2xl font-black tabular-nums tracking-tight text-white mt-0.5">
                    <AnimatedMetricCounter target={siteContent.home.farmersTarget} suffix="+" />
                  </div>
                  <div className="text-[10px] text-[#8fd5f7] mt-0.5 group-hover:underline">
                    38 Village Collection Centres →
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3.5 p-2 rounded-xl text-center sm:text-left border-t sm:border-t-0 sm:border-l border-white/15 sm:pl-4">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#27a8ec] to-[#0a74b5] text-white flex items-center justify-center shrink-0 shadow-md">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#bae6fd] uppercase tracking-wider">
                    {siteContent.home.shelfLifeLabel}
                  </div>
                  <div className="text-xl sm:text-2xl font-black tabular-nums tracking-tight text-white mt-0.5">
                    {siteContent.home.shelfLifeValue}
                  </div>
                  <div className="text-[10px] text-[#8fd5f7] mt-0.5">
                    KEBS &amp; Dairy Board Certified
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <CustomModulesSection page="home" placement="top" onNavigate={onNavigate} />

      <div className="flex flex-col">
        {/* 2. TRUST BAR (Reordered below Shop on mobile so products appear first!) */}
        {(() => {
          const trustDefs = [
            { idx: 0, icon: Truck },
            { idx: 1, icon: ShieldCheck },
            { idx: 2, icon: Smartphone },
            { idx: 3, icon: PhoneCall },
          ].filter(({ idx }) => {
            const item = siteContent.home.trustItems[idx];
            return item && item.visible !== false && !item.deleted;
          });
          if (trustDefs.length === 0) return null;
          const colsClass =
            trustDefs.length === 1
              ? 'sm:grid-cols-1 lg:grid-cols-1'
              : trustDefs.length === 2
                ? 'sm:grid-cols-2 lg:grid-cols-2'
                : trustDefs.length === 3
                  ? 'sm:grid-cols-2 lg:grid-cols-3'
                  : 'sm:grid-cols-2 lg:grid-cols-4';
          return (
            <section
              data-reveal="up"
              aria-label="Co-op delivery and safety promises"
              className="order-2 min-[861px]:order-1 relative z-20 bg-white overflow-x-clip border-y border-[#0a74b5]/10"
            >
              <div className="site-container">
                <div className={`grid grid-cols-1 ${colsClass} divide-y sm:divide-y-0 sm:gap-px sm:bg-[#0a74b5]/10 lg:gap-0 lg:bg-transparent lg:divide-x divide-[#0a74b5]/10`}>
                  {trustDefs.map(({ idx, icon: Icon }) => {
                    const item = siteContent.home.trustItems[idx];
                    const isPhoneCard = idx === 3;
                    return (
                      <div
                        key={idx}
                        className="flex items-start gap-3 py-3.5 sm:py-4 sm:px-4 lg:py-4.5 lg:px-5 lg:first:pl-0 lg:last:pr-0 bg-white"
                      >
                        <div className="w-9 h-9 rounded-lg bg-[#eef8fe] border border-[#c3e8fb] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-[#0a74b5]" aria-hidden="true" />
                        </div>
                        <div>
                          <h2 className="text-sm font-bold text-[#0d2433]">
                            {isPhoneCard ? (
                              <a
                                href="tel:0202010611"
                                className="hover:text-[#0a74b5] underline decoration-[#27a8ec]/50 underline-offset-4"
                              >
                                {item.title}
                              </a>
                            ) : (
                              item.title
                            )}
                          </h2>
                          <p className="text-xs sm:text-[13px] text-[#1b394d] mt-0.5 leading-snug">
                            {isPhoneCard && item.body.includes('0713-833814') ? (
                              <>
                                Or{' '}
                                <a
                                  href="https://wa.me/254713833814"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-bold text-[#0a74b5] hover:underline"
                                >
                                  WhatsApp 0713-833814
                                </a>{' '}
                                for household or school orders.
                              </>
                            ) : (
                              item.body
                            )}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })()}

        {/* 3. SHOP SECTION: FIVE SIGNATURES */}
        {isBuiltInModuleVisible(siteContent, 'home-shop-showcase') && (
        <section
          id="home-shop-section"
          data-testid="home-signature-collection"
          className="order-1 min-[861px]:order-2 relative z-20 bg-white py-7 sm:py-10 overflow-x-clip"
        >
          <div className="site-container space-y-6 sm:space-y-7">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                  {siteContent.home.shopEyebrow}
                </div>
                <h2 className="heading-underline fluid-h2 font-bold tracking-tight text-[#0d2433] mt-1 max-w-2xl [text-wrap:balance]">
                  {siteContent.home.shopHeading}
                </h2>
                <p className="text-sm sm:text-[15px] text-[#1b394d] mt-2.5 max-w-2xl">
                  {siteContent.home.shopDescription}
                </p>
              </div>

              <div className="bg-[#d6ebf8] border border-[#84c8f0] rounded-2xl p-3 sm:p-3.5 max-w-md lg:max-w-sm shrink-0">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0a74b5] mb-1.5">
                  Quick Shop by Flavour
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Jump to shop by flavour">
                  {FLAVOUR_TABS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => onNavigateShop(tab.key)}
                      className="rounded-lg bg-white hover:bg-[#0d2433] text-[#0d2433] hover:text-white border border-[#c3e8fb] px-2.5 py-1 min-h-[32px] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0a74b5]"
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Signature Flavour Cards with Pack Size Selector & Descriptors */}
            <div className="relative product-tilt-outer grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5 sm:gap-4">
              <MilkFluidCanvas
                ref={showcaseSplashRef}
                mode="showcase-overlay"
                accentTint="#8fd5f7"
                data-testid="home-showcase-milk-canvas"
                className="pointer-events-none absolute inset-0 w-full h-full z-30"
              />
              {getVisibleShowcaseProducts(siteContent).map((product, idx) => (
                <SignatureTiltProductCard
                  key={product.id}
                  product={product}
                  catalogProducts={getVisibleProducts(siteContent)}
                  idx={idx}
                  recentlyAddedIds={recentlyAddedIds}
                  prefersReducedMotion={prefersReducedMotion}
                  onAddToCart={onAddToCart}
                  onQuickView={onQuickView}
                  onSplashAtEl={(el, tint) =>
                    showcaseSplashRef.current?.triggerElementBurst(el, tint || '#8fd5f7', 20)
                  }
                />
              ))}
            </div>

          </div>
        </section>
        )}
      </div>

      <CustomModulesSection page="home" placement="bottom" onNavigate={onNavigate} />

      {isBuiltInModuleVisible(siteContent, 'home-newsletter') && (
        <>
          <MilkFlowDivider toBg="#072b46" />

          {/* 9. NEWSLETTER SIGN-UP BAND */}
          <section
            data-testid="home-newsletter-section"
            className="cv-section relative overflow-hidden isolate bg-gradient-to-b from-[#072b46] via-[#0b3e63] to-[#0a6ea9] text-white py-12 sm:py-16"
          >
            <img
              src={milkFlowWave}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              decoding="async"
              className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-right-bottom opacity-35 animate-milk-flow-live"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#072b46]/90 via-[#0a436c]/75 to-[#0a6ea9]/45"
            />
            <div className="relative z-10 site-container">
              <div className="layout-split-6-6 gap-6 sm:gap-8 items-center">
                <div>
                  <h2 className="fluid-h2 font-bold tracking-tight text-white">
                    {siteContent.home.newsletterHeading}
                  </h2>
                  <p className="text-base text-white/90 mt-2 leading-relaxed">
                    {siteContent.home.newsletterDescription}
                  </p>
                </div>

                <div>
                  <form
                    onSubmit={handleNewsletterSubmit}
                    noValidate
                    className="flex flex-col sm:flex-row gap-2.5"
                  >
                    <label htmlFor="journey-email" className="sr-only">
                      Email address
                    </label>
                    <input
                      id="journey-email"
                      type="email"
                      maxLength={160}
                      autoComplete="email"
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder="Enter your email address"
                      className="flex-1 rounded-xl bg-white px-4 py-3.5 text-base text-[#0d2433] placeholder:text-[#1b394d]/65 focus:outline-none focus:ring-2 focus:ring-[#8fd5f7]"
                    />
                    <button
                      type="submit"
                      disabled={newsletterSubmitting}
                      className="btn-shine rounded-xl bg-[#8fd5f7] hover:bg-white disabled:opacity-60 text-[#0d2433] text-xs font-bold uppercase tracking-[0.16em] px-7 py-4 transition-colors cursor-pointer shrink-0 min-h-[48px]"
                    >
                      {newsletterSubmitting ? 'Saving...' : 'Subscribe'}
                    </button>
                  </form>
                  {newsletterError && (
                    <p className="text-sm font-semibold text-[#fecaca] mt-2" role="alert">
                      {newsletterError}
                    </p>
                  )}
                  {newsletterSuccess && (
                    <p
                      data-testid="newsletter-success"
                      className="text-sm font-semibold text-[#8fd5f7] mt-2"
                      role="status"
                    >
                      {newsletterSuccess}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Visual Cooperative Brands & Standards Bar */}
      <CooperativeTrustMarksStrip />
    </div>
  );
}
