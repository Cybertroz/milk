import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type Variants,
} from 'framer-motion';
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
  SHOWCASE_PRODUCTS,
  getSiblingSizesForProduct,
} from '../utils/catalog';
import {
  CooperativeTrustMarksStrip,
  ProductStudioVisual,
} from './BrandMark';
import { HeroShowcase } from './HeroShowcase';
import { SectionPageBreak } from './SectionPageBreak';
import { auth, saveNewsletterToFirestore } from '../lib/firebase';
import { buildApiHeaders, resolveApiUrl } from '../utils/wpConfig';

const SIGNATURE_GRID_VARIANTS: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.11,
      delayChildren: 0.06,
    },
  },
};

const SIGNATURE_CARD_VARIANTS: Variants = {
  hidden: {
    opacity: 0,
    y: 36,
    scale: 0.97,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.58,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

function SignatureTiltProductCard({
  product,
  idx,
  recentlyAddedIds,
  prefersReducedMotion,
  onAddToCart,
  onQuickView,
}: {
  product: Product;
  idx: number;
  recentlyAddedIds: Record<string, boolean>;
  prefersReducedMotion: boolean;
  onAddToCart: (
    product: Product,
    sourceEl?: HTMLElement | null,
    quantity?: number
  ) => void;
  onQuickView: (product: Product) => void;
}) {
  const siblings = useMemo(() => getSiblingSizesForProduct(product), [product]);
  const [selectedSku, setSelectedSku] = useState<Product>(product);
  const cardRef = useRef<HTMLElement | null>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  useEffect(() => {
    setSelectedSku(product);
  }, [product]);

  const springConfig = { stiffness: 260, damping: 22, mass: 0.5 };
  const smoothX = useSpring(pointerX, springConfig);
  const smoothY = useSpring(pointerY, springConfig);

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [6, -6]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-7, 7]);
  const glareX = useTransform(smoothX, [-0.5, 0.5], [15, 85]);
  const glareY = useTransform(smoothY, [-0.5, 0.5], [15, 85]);
  const glareBackground = useMotionTemplate`radial-gradient(240px circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.58) 0%, rgba(255,255,255,0) 70%)`;
  const [isHovered, setIsHovered] = useState(false);

  const isAdded = Boolean(recentlyAddedIds[selectedSku.id]);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (prefersReducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  return (
    <motion.article
      ref={cardRef}
      variants={SIGNATURE_CARD_VARIANTS}
      whileHover={
        prefersReducedMotion
          ? undefined
          : { y: -6, scale: 1.01, transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } }
      }
      onMouseMove={handleMouseMove}
      onMouseEnter={() => {
        if (!prefersReducedMotion) setIsHovered(true);
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        pointerX.set(0);
        pointerY.set(0);
      }}
      style={
        prefersReducedMotion
          ? undefined
          : {
              rotateX,
              rotateY,
              transformPerspective: 1100,
              transformStyle: 'preserve-3d',
            }
      }
      data-testid={`signature-card-${product.id}`}
      className="group relative z-0 hover:z-20 rounded-2xl border border-[#c3e8fb] hover:border-[#27a8ec] overflow-hidden bg-[#eef8fe] flex flex-col justify-between shadow-[0_14px_34px_-22px_rgba(13,36,51,0.18)] hover:shadow-[0_24px_48px_-20px_rgba(10,116,181,0.26)] transition-[border-color,box-shadow] duration-300 will-change-transform"
    >
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
          style={{
            opacity: isHovered ? 0.5 : 0,
            background: glareBackground,
            mixBlendMode: 'soft-light',
          }}
        />
      )}

      {/* Top Spec Header */}
      <div className="relative z-10 px-4 pt-3.5 flex items-center justify-between gap-2">
        <span className="font-mono text-xs font-extrabold text-[#0a74b5] tabular-nums">
          {String(idx + 1).padStart(2, '0')}
        </span>
        <span className="text-xs font-bold text-[#1b394d]">
          {selectedSku.size}
        </span>
      </div>

      {/* Product Pack Visual */}
      <div
        onClick={() => onQuickView(selectedSku)}
        style={prefersReducedMotion ? undefined : { transform: 'translateZ(16px)' }}
        className="relative flex items-center justify-center px-3 py-2 cursor-pointer"
      >
        <div className="w-full h-44 sm:h-48 transition-transform duration-500 ease-out group-hover:scale-[1.06]">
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
        className="relative z-10 bg-[#0d2433] text-white p-4 flex-1 flex flex-col justify-between gap-3"
      >
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8fd5f7]">
              {selectedSku.brand}
            </span>
            <span className="text-base font-extrabold text-[#8fd5f7] tabular-nums shrink-0">
              KES {selectedSku.priceKes}
            </span>
          </div>

          <h3 className="text-base font-bold text-white leading-snug">
            {selectedSku.flavourLabel}
          </h3>

          <p className="text-xs text-white/90 leading-relaxed line-clamp-2">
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
                  onClick={() => setSelectedSku(sib)}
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
          <button
            type="button"
            onClick={(e) => onAddToCart(selectedSku, e.currentTarget, 1)}
            className={`flex-1 rounded-lg py-2.5 px-3 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              isAdded
                ? 'bg-[#16a34a] text-white'
                : 'bg-[#27a8ec] hover:bg-white text-[#0d2433]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isAdded ? 'Added ✓' : 'Add'}</span>
          </button>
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
    </motion.article>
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
  const prefersReducedMotion = useReducedMotion();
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
      if (auth.currentUser?.emailVerified) {
        void saveNewsletterToFirestore(trimmed).catch(() => {});
      }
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
      {/* 1. HERO (Includes Shop / Farmers / Wholesale Audience Routing) */}
      <HeroShowcase
        isActive={isActivePage}
        onShopNow={() => handleSelectAudience('shop')}
        onQuickView={onQuickView}
        onOrderProduct={onAddToCart}
        onSelectAudience={handleSelectAudience}
      />

      {/* Cooperative Impact Glass Bar - Animated */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
        className="relative z-30 max-w-3xl mx-auto px-4 mt-4 sm:mt-5 lg:-mt-7 xl:-mt-8 mb-6"
      >
        <motion.div
          animate={prefersReducedMotion ? undefined : { y: [0, -4, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          className="bg-[#072a44]/92 backdrop-blur-xl border border-white/25 rounded-2xl p-5 sm:p-7 shadow-[0_20px_50px_rgba(5,22,36,0.38)] grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6 text-white text-center sm:text-left"
        >
          <div className="flex items-center gap-4 justify-center sm:justify-start">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 text-[#8fd5f7]">
              <Users className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#bae6fd]">Farmer Owners</div>
              <div className="text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight">
                <AnimatedMetricCounter target={11850} suffix="+" />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 justify-center sm:justify-start border-t sm:border-t-0 sm:border-l border-white/20 pt-4 sm:pt-0 sm:pl-6">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 text-[#8fd5f7]">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#bae6fd]">Fresh Shelf Life</div>
              <div className="text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight">
                90 Days Pure
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>

      <div className="flex flex-col">
        {/* 2. TRUST BAR (Reordered below Shop on mobile so products appear first!) */}
        <section
          data-reveal="up"
          aria-label="Co-op delivery and safety promises"
          className="order-2 min-[861px]:order-1 relative z-20 bg-white overflow-x-clip"
        >
          <div className="site-container">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-px sm:bg-[#0a74b5]/10 lg:gap-0 lg:bg-transparent lg:divide-x divide-[#0a74b5]/10">
              <div className="flex items-start gap-3.5 sm:gap-4 py-5 sm:py-6 sm:px-5 lg:py-7 lg:px-6 lg:first:pl-0 bg-white">
                <div className="w-11 h-11 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5 text-[#0a74b5]" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0d2433]">
                    Free delivery ≥ KES 1,500
                  </h2>
                  <p className="text-sm sm:text-base text-[#1b394d] mt-1 leading-relaxed">
                    Bundles and crates ship free across Limuru, Kiambu &amp; Nairobi.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 sm:gap-4 py-5 sm:py-6 sm:px-5 lg:py-7 lg:px-6 bg-white">
                <div className="w-11 h-11 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 text-[#0a74b5]" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0d2433]">
                    KEBS &amp; Dairy Board Certified
                  </h2>
                  <p className="text-sm sm:text-base text-[#1b394d] mt-1 leading-relaxed">
                    90-day long life milk needs no preservatives; yoghurts travel chilled below 4°C.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 sm:gap-4 py-5 sm:py-6 sm:px-5 lg:py-7 lg:px-6 bg-white">
                <div className="w-11 h-11 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-[#0a74b5]" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0d2433]">
                    M-Pesa, WhatsApp or Cash
                  </h2>
                  <p className="text-sm sm:text-base text-[#1b394d] mt-1 leading-relaxed">
                    Instant M-Pesa phone prompt, WhatsApp basket, or pay on delivery.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 sm:gap-4 py-5 sm:py-6 sm:px-5 lg:py-7 lg:px-6 lg:last:pr-0 bg-white">
                <div className="w-11 h-11 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] flex items-center justify-center shrink-0">
                  <PhoneCall className="w-5 h-5 text-[#0a74b5]" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0d2433]">
                    <a
                      href="tel:0202010611"
                      className="hover:text-[#0a74b5] underline decoration-[#27a8ec]/50 underline-offset-4"
                    >
                      Call 020-2010611
                    </a>
                  </h2>
                  <p className="text-sm sm:text-base text-[#1b394d] mt-1 leading-relaxed">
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
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. SHOP SECTION: FIVE SIGNATURES + CURATED BUNDLES & WEEKLY PLAN */}
        <section
          id="home-shop-section"
          data-testid="home-signature-collection"
          className="order-1 min-[861px]:order-2 relative z-20 bg-white py-9 sm:py-16 overflow-x-clip"
        >
          <div className="site-container space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                  Shop Direct from Maziwa House
                </div>
                <h2 className="heading-underline fluid-h2 font-bold tracking-tight text-[#0d2433] mt-1 max-w-3xl [text-wrap:balance]">
                  Fresh Cultured Yoghurt &amp;{' '}
                  <span className="sm:whitespace-nowrap">90-Day Highland Milk</span>
                </h2>
                <p className="text-base text-[#1b394d] mt-3 max-w-2xl">
                  Sealed in sterile packs for 90-day pantry milk with no preservatives,
                  or kept chilled below 4°C for live-culture Relish yoghurts. Choose a
                  pack size below or pick a bundle to unlock free delivery.
                </p>
              </div>

              <div className="bg-[#eef8fe] border border-[#c3e8fb] rounded-2xl p-3.5 sm:p-4 max-w-md lg:max-w-sm shrink-0">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0a74b5] mb-2">
                  Quick Shop by Flavour
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Jump to shop by flavour">
                  {FLAVOUR_TABS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => onNavigateShop(tab.key)}
                      className="rounded-lg bg-white hover:bg-[#0d2433] text-[#0d2433] hover:text-white border border-[#c3e8fb] px-3 py-1.5 min-h-[36px] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0a74b5]"
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 5 Signature Flavour Cards with Pack Size Selector & Descriptors */}
            <motion.div
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 sm:gap-5"
              variants={SIGNATURE_GRID_VARIANTS}
              initial={prefersReducedMotion ? false : 'hidden'}
              whileInView="visible"
              viewport={{ once: true, amount: 0.08 }}
            >
              {SHOWCASE_PRODUCTS.map((product, idx) => (
                <SignatureTiltProductCard
                  key={product.id}
                  product={product}
                  idx={idx}
                  recentlyAddedIds={recentlyAddedIds}
                  prefersReducedMotion={Boolean(prefersReducedMotion)}
                  onAddToCart={onAddToCart}
                  onQuickView={onQuickView}
                />
              ))}
            </motion.div>

          </div>
        </section>
      </div>

      <SectionPageBreak
        variant="cream-arch"
        fromBg="#ffffff"
        toBg="#0d2433"
        ribbonColor="rgba(39, 168, 236, 0.25)"
      />

      {/* 9. NEWSLETTER SIGN-UP BAND */}
      <section className="cv-section bg-gradient-to-b from-[#0d2433] via-[#0b3e63] to-[#0a74b5] text-white py-12 sm:py-16">
        <div className="site-container">
          <div className="layout-split-6-6 gap-6 sm:gap-8 items-center">
            <div>
              <h2 className="fluid-h2 font-bold tracking-tight text-white">
                Join our journey
              </h2>
              <p className="text-base text-white/90 mt-2 leading-relaxed">
                Receive seasonal Relish flavour launches, cooperative farmer updates,
                and Kiambu &amp; Nairobi stockist news.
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

      {/* Visual Certification Seals & Cooperative Brands Bar */}
      <CooperativeTrustMarksStrip
        onSelectCertifications={
          onNavigate ? () => onNavigate('certifications') : undefined
        }
      />
    </div>
  );
}
