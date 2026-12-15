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
  ArrowRight,
  Check,
  Clock,
  Eye,
  Film,
  MapPin,
  MessageCircle,
  PhoneCall,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Truck,
} from 'lucide-react';
import {
  FARM_TO_CUP_STEPS,
} from '../content/dairyContent';
import type {
  CartItem,
  DeliveryWindowId,
  DeliveryZoneId,
  FlavourKey,
  PageRoute,
  Product,
} from '../types/dairy';
import {
  DELIVERY_WINDOWS,
  DELIVERY_ZONES,
  HOME_BUNDLES,
  PRODUCTS,
  SHOWCASE_PRODUCTS,
  buildWhatsAppOrderUrl,
  getDeliveryWindowById,
  getDeliveryZoneById,
  getSiblingSizesForProduct,
} from '../utils/catalog';
import { resolveAssetUrl } from '../utils/wpConfig';
import {
  CooperativeTrustMarksStrip,
  ProductStudioVisual,
  ResilientImage,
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
                  className={`rounded-md px-2 py-1 text-[11px] font-bold tabular-nums transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8fd5f7] ${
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
            className={`flex-1 rounded-lg py-2.5 px-3 text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors min-h-[40px] focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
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
            className="rounded-lg bg-white/15 hover:bg-white hover:text-[#0d2433] text-white inline-flex items-center justify-center gap-1 px-2.5 py-2.5 text-xs font-bold cursor-pointer transition-colors shrink-0 min-h-[40px] whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8fd5f7]"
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
  onAddBundle?: (
    items: CartItem[],
    bundleLabel: string,
    sourceEl?: HTMLElement | null
  ) => void;
  onSelectCorridorAndOrder?: (
    zoneId: DeliveryZoneId,
    windowId: DeliveryWindowId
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
  onAddBundle,
  onSelectCorridorAndOrder,
  onQuickView,
  recentlyAddedIds = {},
}: HomePageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [showPlantVideo, setShowPlantVideo] = useState(false);
  const stepRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [bundleAddedId, setBundleAddedId] = useState<string | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterSuccess, setNewsletterSuccess] = useState('');
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const [selectedZoneId, setSelectedZoneId] =
    useState<DeliveryZoneId>('limuru-tigoni');
  const [selectedWindowId, setSelectedWindowId] =
    useState<DeliveryWindowId>('morning');

  const activeCorridorZone = getDeliveryZoneById(selectedZoneId);
  const activeCorridorWindow = getDeliveryWindowById(selectedWindowId);

  useEffect(() => {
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

  const handleTriggerAddBundle = (
    bundleId: string,
    items: CartItem[],
    title: string,
    sourceEl: HTMLElement | null
  ) => {
    if (onAddBundle) {
      onAddBundle(items, title, sourceEl);
    } else {
      items.forEach((item) => {
        const prod = PRODUCTS.find((p) => p.id === item.productId);
        if (prod) onAddToCart(prod, sourceEl, item.quantity);
      });
    }
    setBundleAddedId(bundleId);
    window.setTimeout(() => {
      setBundleAddedId((curr) => (curr === bundleId ? null : curr));
    }, 1800);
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

  const activeStep = FARM_TO_CUP_STEPS[activeStepIndex] ?? FARM_TO_CUP_STEPS[0];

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
        initial={{ opacity: 0, y: 28, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
        className="relative z-30 max-w-3xl mx-auto px-4 -mt-12 mb-6"
      >
        <motion.div
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          className="bg-[#072a44]/90 backdrop-blur-xl border border-white/25 rounded-2xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(5,22,36,0.5)] grid grid-cols-1 sm:grid-cols-2 gap-6 text-white text-center sm:text-left"
        >
          <div className="flex items-center gap-4 justify-center sm:justify-start">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 text-[#bae6fd] font-extrabold text-lg">
              👥
            </div>
            <div>
              <div className="text-xs font-semibold text-[#bae6fd]">Farmer Owners</div>
              <div className="text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight">
                <AnimatedMetricCounter target={11850} suffix="+" />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 justify-center sm:justify-start border-t sm:border-t-0 sm:border-l border-white/20 pt-4 sm:pt-0 sm:pl-6">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 text-[#bae6fd] font-extrabold text-lg">
              🥛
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
                  <span className="whitespace-nowrap">90-Day Highland Milk</span>
                </h2>
                <p className="text-base text-[#1b394d] mt-3 max-w-2xl">
                  Sealed in sterile packs for 90-day pantry milk with no preservatives,
                  or kept chilled below 4°C for live-culture Relish yoghurts. Choose a
                  pack size below or pick a bundle to unlock free delivery.
                </p>
              </div>

              <dl className="grid grid-cols-3 gap-5 sm:gap-8 bg-[#eef8fe] border border-[#c3e8fb] rounded-2xl px-5 py-3.5 shrink-0">
                <div>
                  <dt className="text-xs font-bold text-[#1b394d]">Farmers</dt>
                  <dd className="text-lg sm:text-xl font-extrabold text-[#0d2433]">
                    <AnimatedMetricCounter target={11850} />
                  </dd>
                </div>
                <div className="border-l border-[#c3e8fb] pl-4 sm:pl-5">
                  <dt className="text-xs font-bold text-[#1b394d]">Pantry Shelf</dt>
                  <dd className="text-lg sm:text-xl font-extrabold text-[#0a74b5] tabular-nums">
                    90 Days
                  </dd>
                </div>
                <div className="border-l border-[#c3e8fb] pl-4 sm:pl-5">
                  <dt className="text-xs font-bold text-[#1b394d]">Co-op Heritage</dt>
                  <dd className="text-lg sm:text-xl font-extrabold text-[#0d2433] whitespace-nowrap">
                    Since 1962
                  </dd>
                </div>
              </dl>
            </div>

            {/* 5 Signature Flavour Cards with Pack Size Selector & Descriptors */}
            <motion.div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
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

            {/* Curated Bundles & Weekly Milk Subscription (hits ≥ KES 1,500 Free Delivery naturally) */}
            <div
              data-testid="home-bundles-section"
              className="pt-8 border-t border-[#c3e8fb]"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                <div>
                  <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                    Free Delivery Unlocked Automatically (≥ KES 1,500)
                  </div>
                  <h3 className="text-2xl font-bold text-[#0d2433] mt-1 [text-wrap:balance]">
                    Household Value Bundles &amp; Weekly Milk Plan
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateShop('all')}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0a74b5] hover:text-[#0d2433] cursor-pointer self-start sm:self-auto"
                >
                  <span>Browse all 17 pack sizes</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <motion.div
                className="grid grid-cols-1 md:grid-cols-3 gap-5"
                variants={SIGNATURE_GRID_VARIANTS}
                initial={prefersReducedMotion ? false : 'hidden'}
                whileInView="visible"
                viewport={{ once: true, amount: 0.08 }}
              >
                {HOME_BUNDLES.map((bundle) => {
                  const isBundleAdded = bundleAddedId === bundle.id;
                  const waBundleUrl = buildWhatsAppOrderUrl(bundle.items);
                  return (
                    <motion.article
                      key={bundle.id}
                      variants={SIGNATURE_CARD_VARIANTS}
                      whileHover={
                        prefersReducedMotion
                          ? undefined
                          : { y: -4, transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } }
                      }
                      data-testid={`bundle-card-${bundle.id}`}
                      className="rounded-2xl bg-[#eef8fe]/70 border border-[#c3e8fb] p-5 flex flex-col justify-between gap-4 will-change-transform"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0a74b5]">
                              {bundle.badge}
                            </div>
                            <h4 className="text-lg font-extrabold text-[#0d2433] mt-0.5">
                              {bundle.title}
                            </h4>
                            <p className="text-sm text-[#1b394d] mt-0.5">
                              {bundle.subtitle}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xl font-extrabold text-[#0d2433] tabular-nums">
                              KES {bundle.totalKes.toLocaleString()}
                            </div>
                            <div className="text-xs font-bold text-[#15803d]">
                              Free Van Drop
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl bg-white border border-[#c3e8fb] p-3 text-sm text-[#1b394d] leading-relaxed">
                          <strong className="text-[#0d2433]">Includes:</strong>{' '}
                          {bundle.contentsSummary}
                        </div>

                        {bundle.frequencyLabel && (
                          <div className="text-xs font-bold text-[#0a74b5]">
                            {bundle.frequencyLabel}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          data-testid={`add-bundle-${bundle.id}`}
                          onClick={(e) =>
                            handleTriggerAddBundle(
                              bundle.id,
                              bundle.items,
                              bundle.title,
                              e.currentTarget
                            )
                          }
                          className={`btn-shine flex-1 rounded-xl inline-flex items-center justify-center gap-2 text-white text-xs font-bold uppercase tracking-wider py-3 px-4 transition-colors cursor-pointer min-h-[44px] ${
                            isBundleAdded
                              ? 'bg-[#16a34a]'
                              : 'bg-[#0d2433] hover:bg-[#0a74b5]'
                          }`}
                        >
                          <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{isBundleAdded ? 'Bundle Added ✓' : 'Add Bundle'}</span>
                        </button>
                        <a
                          href={waBundleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Order ${bundle.title} on WhatsApp`}
                          className="rounded-xl inline-flex items-center justify-center gap-1.5 bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold px-3.5 py-3 min-h-[44px] transition-colors shrink-0"
                        >
                          <MessageCircle className="w-4 h-4" aria-hidden="true" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </motion.article>
                  );
                })}
              </motion.div>
            </div>
          </div>
        </section>
      </div>

      <SectionPageBreak
        variant="horizon-wave"
        fromBg="#ffffff"
        toBg="#0d2433"
        ribbonColor="rgba(39, 168, 236, 0.24)"
      />

      {/* 4. DELIVERY CHECKER (Corridor & Cutoff Sync Into Cart + WhatsApp) */}
      <section
        data-testid="home-corridor-estimator"
        className="cv-section py-12 sm:py-16 bg-gradient-to-b from-[#0d2433] via-[#0b3e63] to-[#0a74b5] text-white"
      >
        <div className="site-container">
          <div className="layout-split-7-5 gap-8 lg:gap-12 items-start">
            <div className="space-y-6">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#8fd5f7]">
                  Refrigerated Van Dispatch · Direct from Limuru
                </div>
                <h2 className="fluid-h2 font-bold tracking-tight text-white mt-2 [text-wrap:balance]">
                  Plan your doorstep cold-chain delivery
                </h2>
                <p className="text-base text-white/90 mt-3 max-w-xl leading-relaxed">
                  Select your neighbourhood corridor and dispatch slot. Your chosen
                  area and delivery window carry straight into checkout.
                </p>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-[0.14em] text-[#8fd5f7] mb-3">
                  1. Choose delivery corridor
                </div>
                <div
                  role="group"
                  aria-label="Delivery corridors"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  {DELIVERY_ZONES.map((zone) => {
                    const active = zone.id === selectedZoneId;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedZoneId(zone.id)}
                        className={`rounded-xl px-4 py-3.5 text-left border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8fd5f7] ${
                          active
                            ? 'bg-white text-[#0d2433] border-white shadow-sm'
                            : 'bg-white/12 text-white border-white/25 hover:bg-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-[0.1em]">
                            {zone.region}
                          </span>
                          <span className="text-xs font-extrabold tabular-nums">
                            KES {zone.feeKes}
                          </span>
                        </div>
                        <div className="text-sm font-semibold mt-1">
                          {zone.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-[0.14em] text-[#8fd5f7] mb-3">
                  2. Choose dispatch window &amp; cut-off
                </div>
                <div
                  role="group"
                  aria-label="Delivery dispatch windows"
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                >
                  {DELIVERY_WINDOWS.map((win) => {
                    const active = win.id === selectedWindowId;
                    return (
                      <button
                        key={win.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedWindowId(win.id)}
                        className={`rounded-xl px-4 py-3 text-left border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                          active
                            ? 'bg-[#8fd5f7] text-[#0d2433] border-[#8fd5f7]'
                            : 'bg-white/12 text-white border-white/25 hover:bg-white/20'
                        }`}
                      >
                        <div className="text-sm font-bold">{win.label}</div>
                        <div className="text-xs font-semibold tabular-nums mt-0.5">
                          {win.timeRange}
                        </div>
                        <div
                          className={`text-xs mt-1 font-medium ${
                            active ? 'text-[#0d2433]' : 'text-[#8fd5f7]'
                          }`}
                        >
                          {win.cutoffTime}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div
              data-testid="corridor-summary-card"
              className="rounded-2xl bg-white text-[#0d2433] p-6 sm:p-8 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.35)] border border-[#c3e8fb] space-y-5"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#eef8fe] pb-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-[0.14em] text-[#0a74b5] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{activeCorridorZone.region}</span>
                  </div>
                  <h3 className="text-xl font-bold text-[#0d2433] mt-1">
                    {activeCorridorZone.label}
                  </h3>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-bold text-[#1b394d]">
                    Dispatch fee
                  </div>
                  <div className="text-2xl font-extrabold text-[#0a74b5] tabular-nums">
                    KES {activeCorridorZone.feeKes}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-base">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#1b394d]">Order cut-off</span>
                  <span className="font-bold text-[#0d2433] text-right">
                    {activeCorridorWindow.cutoffTime}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#1b394d]">Arrival window</span>
                  <span className="font-bold text-[#0d2433] text-right tabular-nums">
                    {activeCorridorWindow.timeRange}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#1b394d]">Free delivery</span>
                  <span className="font-bold text-[#0a74b5] text-right tabular-nums">
                    Orders KES {activeCorridorZone.freeOverKes.toLocaleString()}+
                  </span>
                </div>
              </div>

              <p className="text-sm text-[#1b394d] leading-relaxed bg-[#eef8fe] rounded-xl p-3.5 border border-[#c3e8fb]">
                {activeCorridorZone.eta}. Relish yoghurts travel chilled below 4°C
                straight from Maziwa House in Limuru.
              </p>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="corridor-order-btn"
                  onClick={() => {
                    if (onSelectCorridorAndOrder) {
                      onSelectCorridorAndOrder(selectedZoneId, selectedWindowId);
                    } else {
                      onNavigateShop();
                    }
                  }}
                  className="btn-shine flex-1 rounded-xl inline-flex items-center justify-center gap-2 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider py-3.5 px-5 transition-colors cursor-pointer min-h-[44px]"
                >
                  <span>Order for {activeCorridorZone.region}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <a
                  href={`https://wa.me/254713833814?text=${encodeURIComponent(
                    `Hello Limuru Dairy, I would like chilled delivery to ${activeCorridorZone.label} during ${activeCorridorWindow.label} (${activeCorridorWindow.timeRange}).`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl inline-flex items-center justify-center gap-1.5 bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold uppercase tracking-wider py-3.5 px-4 transition-colors whitespace-nowrap min-h-[44px]"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>WhatsApp Dispatch</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <SectionPageBreak
        variant="cream-arch"
        fromBg="#0a74b5"
        toBg="#eef8fe"
        ribbonColor="rgba(143, 213, 247, 0.35)"
      />

      {/* 5. MERGED "FROM FARM TO CUP" STORY (4 Concise Steps + Maziwa House Video Toggle) */}
      <section className="cv-section py-12 sm:py-16 lg:py-20 bg-[#eef8fe]">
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
