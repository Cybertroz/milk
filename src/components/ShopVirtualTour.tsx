import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Compass,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import type { Product } from '../types/dairy';
import {
  getFlavourAccentColor,
  getPricePerLitre,
  getProductNutritionStorage,
} from '../utils/catalog';
import {
  HIGGSFIELD_CAMERA_MOTIONS,
  type HiggsfieldMotionId,
} from '../utils/higgsfield';
import { useSiteContent } from '../context/SiteContentContext';
import { getVisibleProducts } from '../utils/siteContent';
import { buildApiHeaders, resolveApiUrl } from '../utils/wpConfig';
import { ResilientImage, isWhiteBackgroundAsset } from './BrandMark';

interface TourHotspot {
  id: string;
  label: string;
  summary: string;
  specLabel: string;
  specValue: string;
  /** Pin coordinates (% inside product visual stage) */
  xPct: number;
  yPct: number;
  /** Tooltip anchor placement inside frame */
  tooltipAlign: 'top-right' | 'bottom-left' | 'top-left';
  /** Guided camera pan transform targeting this hotspot */
  cameraPan: {
    tx: string;
    ty: string;
    scale: number;
    rotateY: string;
  };
}

interface TourProductConfig {
  productId: string;
  sceneId: string;
  defaultMotionId: HiggsfieldMotionId;
  tagline: string;
  hotspots: TourHotspot[];
}

const TOUR_CONFIGS: TourProductConfig[] = [
  {
    productId: 'strawberry-500ml',
    sceneId: 'relish-strawberry',
    defaultMotionId: 'orbital-arc',
    tagline: 'Velvety highland probiotic yoghurt blended with sun-ripened strawberry puree.',
    hotspots: [
      {
        id: 'seal',
        label: 'Tamper-Evident Foil Seal',
        summary:
          'Induction-sealed closure protects live probiotic cultures and cold-chain freshness from bottling to doorstep.',
        specLabel: 'Dispatch Temp',
        specValue: '< 4°C Chilled',
        xPct: 50,
        yPct: 21,
        tooltipAlign: 'top-right',
        cameraPan: { tx: '-3%', ty: '18%', scale: 1.48, rotateY: '-3deg' },
      },
      {
        id: 'puree',
        label: 'Natural Strawberry Puree',
        summary:
          'Cultured highland cow milk swirled with real strawberry puree and zero artificial preservatives.',
        specLabel: 'Energy',
        specValue: '88 kcal / 100g',
        xPct: 52,
        yPct: 51,
        tooltipAlign: 'bottom-left',
        cameraPan: { tx: '-4%', ty: '0%', scale: 1.58, rotateY: '4deg' },
      },
      {
        id: 'origin',
        label: '11,850 Farmer-Owned Farms',
        summary:
          'Crafted from fresh highland milk weighed twice daily at Limuru & Kiambu village chilling centres.',
        specLabel: 'Standard Tray',
        specValue: '6 pcs · KES 540',
        xPct: 49,
        yPct: 79,
        tooltipAlign: 'top-left',
        cameraPan: { tx: '3%', ty: '-18%', scale: 1.5, rotateY: '-4deg' },
      },
    ],
  },
  {
    productId: 'vanilla-500ml',
    sceneId: 'relish-vanilla',
    defaultMotionId: 'dolly-in',
    tagline: 'Smooth cultured dairy yoghurt infused with aromatic highland vanilla.',
    hotspots: [
      {
        id: 'spout',
        label: 'Fluted Pour Neck',
        summary:
          'Ergonomic bottle neck calibrated for clean pours over breakfast granola, berries, and overnight oats.',
        specLabel: 'Available Sizes',
        specValue: '100ml – 5L',
        xPct: 50,
        yPct: 21,
        tooltipAlign: 'top-right',
        cameraPan: { tx: '-2%', ty: '17%', scale: 1.48, rotateY: '3deg' },
      },
      {
        id: 'culture',
        label: 'Smooth Probiotic Culture',
        summary:
          'Slow-cultured fermentation creates a creamy, balanced spoonful rich in bioavailable dairy calcium.',
        specLabel: 'Calcium',
        specValue: '120 mg / 100g',
        xPct: 51,
        yPct: 50,
        tooltipAlign: 'bottom-left',
        cameraPan: { tx: '-3%', ty: '0%', scale: 1.6, rotateY: '-4deg' },
      },
      {
        id: 'quality',
        label: 'KEBS & KDB Batch Verified',
        summary:
          'Every batch clears milk-density, acidity, and cold-chain microbiology checks inside Maziwa House.',
        specLabel: 'Chilled Shelf Life',
        specValue: '21 Days (< 4°C)',
        xPct: 49,
        yPct: 78,
        tooltipAlign: 'top-left',
        cameraPan: { tx: '3%', ty: '-17%', scale: 1.5, rotateY: '3deg' },
      },
    ],
  },
  {
    productId: 'lemon-biscuit-500ml',
    sceneId: 'relish-lemon-biscuit',
    defaultMotionId: 'macro-tilt',
    tagline: 'Zesty lemon cultured yoghurt balanced with subtle golden biscuit dessert notes.',
    hotspots: [
      {
        id: 'aroma',
        label: 'Aroma-Lock Chill Closure',
        summary:
          'Seals bright citrus top notes immediately after automated sanitary filling at the Limuru plant.',
        specLabel: 'Chilled Transit',
        specValue: '2–4 hrs Van',
        xPct: 50,
        yPct: 22,
        tooltipAlign: 'top-right',
        cameraPan: { tx: '-3%', ty: '17%', scale: 1.46, rotateY: '-3deg' },
      },
      {
        id: 'blend',
        label: 'Citrus-Biscuit Dessert Profile',
        summary:
          'Creamy cultured base harmonized with crisp lemon zest and warm golden biscuit character.',
        specLabel: 'Protein',
        specValue: '3.6 g / 100g',
        xPct: 52,
        yPct: 52,
        tooltipAlign: 'bottom-left',
        cameraPan: { tx: '-4%', ty: '-1%', scale: 1.58, rotateY: '5deg' },
      },
      {
        id: 'pairing',
        label: 'Parfait & Dessert Ready',
        summary:
          'Ideal chilled straight from the fridge or layered with crushed biscuits and fresh highland berries.',
        specLabel: 'Tray Pack',
        specValue: '6 pcs · KES 540',
        xPct: 48,
        yPct: 79,
        tooltipAlign: 'top-left',
        cameraPan: { tx: '3%', ty: '-17%', scale: 1.5, rotateY: '-3deg' },
      },
    ],
  },
  {
    productId: 'passion-500ml',
    sceneId: 'relish-passion',
    defaultMotionId: 'orbital-arc',
    tagline: 'Creamy cultured yoghurt swirled with tangy Kenyan passion fruit.',
    hotspots: [
      {
        id: 'cap',
        label: 'Pressurized Cold-Chain Cap',
        summary:
          'Heavy-duty resealable cap retains tangy passion fruit bouquet across multiple servings.',
        specLabel: 'Seal Standard',
        specValue: 'Food-Grade HDPE',
        xPct: 50,
        yPct: 21,
        tooltipAlign: 'top-right',
        cameraPan: { tx: '-2%', ty: '17%', scale: 1.48, rotateY: '4deg' },
      },
      {
        id: 'fruit',
        label: 'Tangy Kenyan Passion Swirl',
        summary:
          'Sun-grown purple passion fruit nectar balanced against mellow highland cultured dairy.',
        specLabel: 'Energy',
        specValue: '90 kcal / 100g',
        xPct: 51,
        yPct: 52,
        tooltipAlign: 'bottom-left',
        cameraPan: { tx: '-3%', ty: '0%', scale: 1.6, rotateY: '-4deg' },
      },
      {
        id: 'corridor',
        label: 'Direct Highland Dispatch',
        summary:
          'Delivered cold to Limuru, Kiambu & Nairobi corridors—free delivery when baskets exceed KES 1,500.',
        specLabel: 'Value per Litre',
        specValue: 'KES 180 / L',
        xPct: 49,
        yPct: 79,
        tooltipAlign: 'top-left',
        cameraPan: { tx: '3%', ty: '-18%', scale: 1.5, rotateY: '3deg' },
      },
    ],
  },
  {
    productId: 'long-life-milk-500ml',
    sceneId: 'limuru-fresh-milk',
    defaultMotionId: 'crane-sweep',
    tagline: 'Pure homogenized whole milk that stays fresh unopened for 90 days—no preservatives.',
    hotspots: [
      {
        id: 'narigp',
        label: 'Protective Pantry-Safe Seal',
        summary:
          'Multi-layer sterile packaging blocks light and oxygen so whole milk stays pure with zero preservatives.',
        specLabel: 'Shelf Grade',
        specValue: '90-Day Long Life',
        xPct: 50,
        yPct: 20,
        tooltipAlign: 'top-right',
        cameraPan: { tx: '-3%', ty: '18%', scale: 1.48, rotateY: '-3deg' },
      },
      {
        id: 'pantry',
        label: '90-Day Pantry Shelf Life',
        summary:
          'Stores safely in cool dry pantries without refrigeration prior to opening—ideal for homes and schools.',
        specLabel: 'Unopened Shelf',
        specValue: '90 Days Pantry',
        xPct: 51,
        yPct: 50,
        tooltipAlign: 'bottom-left',
        cameraPan: { tx: '-3%', ty: '0%', scale: 1.58, rotateY: '4deg' },
      },
      {
        id: 'nutrition',
        label: 'Whole Highland Milk Nutrition',
        summary:
          'Delivers natural butterfat creaminess alongside essential calcium and high-grade dairy protein.',
        specLabel: 'Calcium',
        specValue: '120 mg / 100ml',
        xPct: 49,
        yPct: 78,
        tooltipAlign: 'top-left',
        cameraPan: { tx: '3%', ty: '-16%', scale: 1.5, rotateY: '-4deg' },
      },
    ],
  },
];

interface ShopVirtualTourProps {
  onAddToCart: (
    product: Product,
    sourceEl?: HTMLElement | null,
    quantity?: number
  ) => void;
  onOpenQuickView: (product: Product) => void;
  recentlyAddedIds?: Record<string, boolean>;
  onBackToRetail: () => void;
}

export function ShopVirtualTour({
  onAddToCart,
  onOpenQuickView,
  recentlyAddedIds = {},
  onBackToRetail,
}: ShopVirtualTourProps) {
  const [stopIndex, setStopIndex] = useState(0);
  const [activeHotspotIndex, setActiveHotspotIndex] = useState<number | null>(0);
  const [selectedMotionId, setSelectedMotionId] = useState<HiggsfieldMotionId>(
    TOUR_CONFIGS[0].defaultMotionId
  );
  const [isAutoTour, setIsAutoTour] = useState(false);
  const [quantity, setQuantity] = useState(1);

  const [higgsfieldConfigured, setHiggsfieldConfigured] = useState(false);
  const [renderState, setRenderState] = useState<
    'idle' | 'submitting' | 'polling' | 'ready' | 'preview-only'
  >('idle');
  const [renderMessage, setRenderMessage] = useState('');
  const [generatedVideos, setGeneratedVideos] = useState<Record<string, string>>({});

  const pollTimerRef = useRef<number | null>(null);

  const { siteContent } = useSiteContent();
  const liveProducts = useMemo(() => getVisibleProducts(siteContent), [siteContent]);

  const tourItems = useMemo(
    () =>
      TOUR_CONFIGS.map((cfg) => ({
        ...cfg,
        product: liveProducts.find((p) => p.id === cfg.productId) ?? liveProducts[0],
      })).filter((entry) => Boolean(entry.product)),
    [liveProducts]
  );

  const currentItem = tourItems[stopIndex] ?? tourItems[0];
  const product = currentItem.product;
  const specs = getProductNutritionStorage(product);
  const activeMotion =
    HIGGSFIELD_CAMERA_MOTIONS.find((m) => m.id === selectedMotionId) ??
    HIGGSFIELD_CAMERA_MOTIONS[0];
  const activeHotspot =
    activeHotspotIndex !== null
      ? currentItem.hotspots[activeHotspotIndex] ?? null
      : null;

  const clipKey = `${currentItem.sceneId}:${activeMotion.id}`;
  const generatedVideoUrl = generatedVideos[clipKey] ?? '';
  const showingVideo = Boolean(generatedVideoUrl) && activeHotspotIndex === null;
  const whiteBg = isWhiteBackgroundAsset(product.image);
  const isAdded = Boolean(recentlyAddedIds[product.id]);

  // Discover server studio rendering availability cleanly (boolean flag only)
  useEffect(() => {
    let cancelled = false;
    fetch(resolveApiUrl('/api/system/capabilities'), {
      headers: buildApiHeaders(),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { higgsfieldConfigured?: boolean } | null) => {
        if (!cancelled && data && typeof data.higgsfieldConfigured === 'boolean') {
          setHiggsfieldConfigured(data.higgsfieldConfigured);
        }
      })
      .catch(() => {
        // Default safely to local guided camera animations
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
      }
    };
  }, []);

  // Guided Auto-Pan Tour timer: cycles hotspots smoothly and advances stops
  useEffect(() => {
    if (!isAutoTour) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const timer = window.setInterval(() => {
      setActiveHotspotIndex((currHotspot) => {
        const count = currentItem.hotspots.length;
        if (currHotspot === null) {
          return 0;
        }
        if (currHotspot + 1 < count) {
          return currHotspot + 1;
        }
        // Advance to wide view then next stop
        setStopIndex((currStop) => {
          const nextStop = (currStop + 1) % tourItems.length;
          setSelectedMotionId(tourItems[nextStop].defaultMotionId);
          return nextStop;
        });
        return 0;
      });
    }, 4200);

    return () => window.clearInterval(timer);
  }, [isAutoTour, currentItem.hotspots.length, tourItems]);

  const selectStop = (nextIdx: number) => {
    const normalized = ((nextIdx % tourItems.length) + tourItems.length) % tourItems.length;
    setStopIndex(normalized);
    setSelectedMotionId(tourItems[normalized].defaultMotionId);
    setActiveHotspotIndex(0);
    setQuantity(1);
    setRenderMessage('');
  };

  const handleSelectHotspot = (index: number | null) => {
    setIsAutoTour(false);
    setActiveHotspotIndex(index);
  };

  const handleNextHotspot = () => {
    setIsAutoTour(false);
    if (activeHotspotIndex === null) {
      setActiveHotspotIndex(0);
      return;
    }
    const next = activeHotspotIndex + 1;
    if (next < currentItem.hotspots.length) {
      setActiveHotspotIndex(next);
    } else {
      selectStop(stopIndex + 1);
    }
  };

  const handleRenderHiggsfield = async () => {
    setIsAutoTour(false);
    setActiveHotspotIndex(null);

    if (generatedVideoUrl) {
      setRenderState('ready');
      setRenderMessage(`Playing ${activeMotion.label} studio showcase clip.`);
      return;
    }

    if (!higgsfieldConfigured) {
      setRenderState('preview-only');
      setRenderMessage(
        `Playing ${activeMotion.label} (${activeMotion.lens}) interactive pack view.`
      );
      return;
    }

    setRenderState('submitting');
    setRenderMessage(`Preparing ${product.name} ${activeMotion.label} view...`);

    try {
      const res = await fetch(resolveApiUrl('/api/creative/higgsfield/animate'), {
        method: 'POST',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          sceneId: currentItem.sceneId,
          motionId: activeMotion.id,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        requestId?: string;
        error?: string;
      };

      if (!res.ok || !data.requestId) {
        setRenderState('preview-only');
        setRenderMessage(
          data.error ?? 'Using live interactive camera view.'
        );
        return;
      }

      const reqId = data.requestId;
      const clipKeySnapshot = clipKey;
      setRenderState('polling');
      setRenderMessage('Loading studio pack showcase clip...');

      let attempts = 0;
      const poll = async () => {
        attempts += 1;
        if (attempts > 36) {
          setRenderState('preview-only');
          setRenderMessage('Playing interactive camera view.');
          return;
        }
        try {
          const statusRes = await fetch(
            resolveApiUrl(`/api/creative/higgsfield/status/${encodeURIComponent(reqId)}`),
            { headers: buildApiHeaders() }
          );
          const statusData = (await statusRes.json()) as {
            status?: string;
            videoUrl?: string | null;
          };
          if (statusData.status === 'completed' && statusData.videoUrl) {
            const safeUrl = statusData.videoUrl;
            setGeneratedVideos((prev) => ({
              ...prev,
              [clipKeySnapshot]: safeUrl,
            }));
            setRenderState('ready');
            setRenderMessage('Studio showcase clip ready.');
            return;
          }
          if (statusData.status === 'failed' || statusData.status === 'nsfw') {
            setRenderState('preview-only');
            setRenderMessage('Showing interactive camera pack view.');
            return;
          }
          pollTimerRef.current = window.setTimeout(() => {
            void poll();
          }, 3000);
        } catch {
          setRenderState('preview-only');
          setRenderMessage('Showing interactive camera pack view.');
        }
      };

      pollTimerRef.current = window.setTimeout(() => {
        void poll();
      }, 2500);
    } catch {
      setRenderState('preview-only');
      setRenderMessage('Playing interactive camera pack view.');
    }
  };

  // Compute guided camera pan transform when a hotspot is focused
  const cameraRigStyle: React.CSSProperties = activeHotspot
    ? {
        transform: `perspective(1350px) translate3d(${activeHotspot.cameraPan.tx}, ${activeHotspot.cameraPan.ty}, 0) scale(${activeHotspot.cameraPan.scale}) rotateY(${activeHotspot.cameraPan.rotateY})`,
      }
    : {
        transform: 'perspective(1350px) translate3d(0%, 0%, 0) scale(1) rotateY(0deg)',
      };

  return (
    <section
      data-testid="shop-virtual-tour"
      className="py-10 sm:py-14 bg-white"
    >
      <div className="site-container space-y-8">
        {/* Tour Header & Return */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#0a74b5]/15">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0a74b5] flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Interactive Product Inspection · Guided Pack View</span>
            </div>
            <h2 className="fluid-h2 font-bold tracking-tight text-[#0d2433] mt-1">
              Limuru Dairy Virtual Tour
            </h2>
            <p className="text-base text-[#1b394d] mt-1.5 max-w-2xl">
              Inspect tamper seals, live yoghurt cultures, and 90-day shelf-stable packaging
              across our flagship packs with guided camera pans and interactive tooltips.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
            <button
              type="button"
              data-testid="tour-autoplay-btn"
              onClick={() => setIsAutoTour((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer whitespace-nowrap ${
                isAutoTour
                  ? 'bg-[#0a74b5] text-white border-[#0a74b5]'
                  : 'bg-[#eef8fe] text-[#0d2433] border-[#c3e8fb] hover:bg-[#dff1fb]'
              }`}
            >
              {isAutoTour ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pause Guided Pan</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Auto-Guide Tour</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBackToRetail}
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0a74b5] hover:text-[#0d2433] px-3 py-2 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retail Grid</span>
            </button>
          </div>
        </div>

        {/* Main Split Viewport (Left: Guided Camera Stage, Right: Contiguous Purchase & Feature Ledger) */}
        <div className="layout-split-7-5 gap-7 lg:gap-10 items-stretch">
          {/* Left 7 cols: Guided Camera & Motion Stage */}
          <div className="flex flex-col gap-3.5">
            <div
              className="relative aspect-[16/11] sm:aspect-[16/10] min-h-[340px] sm:min-h-[430px] rounded-2xl border border-[#c3e8fb] overflow-hidden shadow-[0_22px_54px_-24px_rgba(13,36,51,0.18)] flex items-center justify-center"
              style={{
                background:
                  'radial-gradient(circle at 50% 42%, #ffffff 0%, #eaf6fd 58%, #cdeafc 100%)',
              }}
            >
              {/* Subtle flavour aura behind bottle (smooth gradient without heavy offscreen blur pass) */}
              <div
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[82%] h-[82%] rounded-full transition-colors duration-700"
                style={{
                  background: `radial-gradient(circle, ${
                    product.glowColor ?? 'rgba(39,168,236,0.28)'
                  } 0%, ${
                    product.glowColor ?? 'rgba(39,168,236,0.14)'
                  } 26%, transparent 70%)`,
                }}
                aria-hidden="true"
              />

              {/* Subtle ambient sweep */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                <div
                  className="animate-hero-glint w-32 h-[150%] -top-[25%] left-0 absolute"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.45) 50%, rgba(255,255,255,0) 100%)',
                  }}
                />
              </div>

              {showingVideo ? (
                <video
                  key={generatedVideoUrl}
                  data-testid="tour-higgsfield-video"
                  src={generatedVideoUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  aria-label={`Studio product showcase of ${product.name}`}
                  className="w-full h-full object-contain relative z-10"
                />
              ) : (
                /* Guided Camera Rig wrapping Product Cutout + Synchronized Hotspots */
                <div
                  data-testid="tour-camera-rig"
                  className={`tour-camera-rig relative w-[min(78%,360px)] sm:w-[min(64%,390px)] aspect-square flex items-center justify-center z-10 ${
                    activeHotspot === null ? activeMotion.cssClass : ''
                  }`}
                  style={cameraRigStyle}
                >
                  <ResilientImage
                    key={product.id}
                    src={product.image}
                    alt={`${product.name} ${product.size}`}
                    loading="eager"
                    className={`w-full h-full object-contain ${
                      whiteBg
                        ? 'mix-blend-multiply [mask-image:radial-gradient(ellipse_66%_80%_at_50%_50%,#000_58%,transparent_92%)]'
                        : 'drop-shadow-[0_26px_38px_rgba(13,36,51,0.24)]'
                    }`}
                  />

                  {/* Interactive Feature Hotspot Pins positioned over product geometry */}
                  {currentItem.hotspots.map((spot, idx) => {
                    const isFocused = activeHotspotIndex === idx;
                    return (
                      <button
                        key={spot.id}
                        type="button"
                        data-testid={`tour-hotspot-${idx}`}
                        aria-label={`Inspect feature ${idx + 1}: ${spot.label}`}
                        aria-expanded={isFocused}
                        onClick={() =>
                          handleSelectHotspot(isFocused ? null : idx)
                        }
                        style={{
                          left: `${spot.xPct}%`,
                          top: `${spot.yPct}%`,
                        }}
                        className={`-translate-x-1/2 -translate-y-1/2 absolute z-20 inline-flex items-center justify-center rounded-full font-extrabold text-xs tabular-nums transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0a74b5] shadow-md ${
                          isFocused
                            ? 'w-8 h-8 bg-[#0a74b5] text-white ring-4 ring-white scale-110'
                            : 'w-7 h-7 bg-[#0d2433]/90 hover:bg-[#0a74b5] text-white ring-2 ring-white/90 hover:scale-110'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Top-left Stop Marker & Reset Wide View Button */}
              <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
                <div className="pointer-events-auto rounded-lg bg-white/90 backdrop-blur-sm border border-[#c3e8fb] px-3 py-1.5 text-[11px] font-bold text-[#0d2433] shadow-xs">
                  <span className="text-[#0a74b5] tabular-nums mr-1.5">
                    0{stopIndex + 1} / 0{tourItems.length}
                  </span>
                  <span aria-hidden="true" className="text-[#0d2433]/35 mr-1.5">
                    ·
                  </span>
                  <span>
                    {activeHotspot
                      ? `Focused: ${activeHotspot.label}`
                      : `${activeMotion.label} (${activeMotion.lens})`}
                  </span>
                </div>

                {activeHotspot && (
                  <button
                    type="button"
                    data-testid="tour-wide-view-btn"
                    onClick={() => handleSelectHotspot(null)}
                    className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg bg-[#0d2433] hover:bg-[#0a74b5] text-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider shadow-sm transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" aria-hidden="true" />
                    <span>Wide View</span>
                  </button>
                )}
              </div>

              {/* Interactive Floating Feature Tooltip Card when Hotspot is Active */}
              {activeHotspot && (
                <div
                  role="dialog"
                  aria-label={activeHotspot.label}
                  data-testid="tour-active-tooltip"
                  className={`animate-view-fade absolute z-30 w-[calc(100%-1.5rem)] sm:w-80 rounded-xl bg-[#0d2433]/94 text-white backdrop-blur-md border border-[#8fd5f7]/35 p-4 shadow-2xl bottom-3 left-3 sm:bottom-4 ${
                    activeHotspot.tooltipAlign === 'top-right'
                      ? 'sm:left-auto sm:right-4'
                      : 'sm:left-4'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8fd5f7]">
                      Feature 0{(activeHotspotIndex ?? 0) + 1} · {activeHotspot.specLabel}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectHotspot(null)}
                      aria-label="Close feature tooltip"
                      className="text-white/70 hover:text-white cursor-pointer p-0.5"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-white mt-1">
                    {activeHotspot.label}
                  </h3>
                  <p className="text-xs text-white/80 leading-relaxed mt-1.5">
                    {activeHotspot.summary}
                  </p>

                  <div className="mt-3 pt-2.5 border-t border-white/15 flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#8fd5f7] tabular-nums">
                      {activeHotspot.specValue}
                    </span>
                    <button
                      type="button"
                      data-testid="tour-next-feature-btn"
                      onClick={handleNextHotspot}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#27a8ec] hover:bg-white text-[#0d2433] px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      <span>Next Feature</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Camera Motion Controls Bar */}
            <div className="rounded-xl bg-[#f4fafe] border border-[#c3e8fb] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Guided camera angle presets"
              >
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#0a74b5] mr-1">
                  <Clapperboard className="w-3.5 h-3.5" aria-hidden="true" />
                  Guided Angle
                </span>
                {HIGGSFIELD_CAMERA_MOTIONS.map((motion) => {
                  const selected = selectedMotionId === motion.id && activeHotspotIndex === null;
                  return (
                    <button
                      key={motion.id}
                      type="button"
                      aria-pressed={selectedMotionId === motion.id}
                      onClick={() => {
                        setIsAutoTour(false);
                        setSelectedMotionId(motion.id);
                        setActiveHotspotIndex(null);
                        setRenderMessage('');
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-[#0d2433] text-white'
                          : selectedMotionId === motion.id
                          ? 'bg-[#dff1fb] text-[#0d2433] border border-[#27a8ec]'
                          : 'bg-white text-[#0d2433]/80 border border-[#c3e8fb] hover:border-[#27a8ec]'
                      }`}
                    >
                      {motion.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="tour-higgsfield-render-btn"
                disabled={renderState === 'submitting' || renderState === 'polling'}
                onClick={handleRenderHiggsfield}
                className="btn-shine inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0d2433] hover:bg-[#0a74b5] disabled:opacity-60 text-white px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#8fd5f7]" aria-hidden="true" />
                <span>
                  {renderState === 'submitting' || renderState === 'polling'
                    ? 'Animating...'
                    : 'Animate Camera Pan'}
                </span>
              </button>
            </div>

            {renderMessage && (
              <p className="text-xs text-[#0d2433]/75 px-1" role="status">
                {renderMessage}
              </p>
            )}
          </div>

          {/* Right 5 cols: Synchronized Guided Feature Checklist & Direct Purchase Module */}
          <div className="rounded-2xl bg-[#f4fafe] border border-[#c3e8fb] p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="border-b border-[#c3e8fb] pb-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                    {product.brand} · {product.size}
                  </span>
                  <span
                    className="h-2.5 w-8 rounded-full shrink-0"
                    style={{ backgroundColor: getFlavourAccentColor(product.flavour) }}
                    aria-hidden="true"
                  />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-[#0d2433] mt-1">
                  {product.name}
                </h3>
                <div className="flex items-baseline gap-2.5 mt-1.5">
                  <span className="text-2xl font-extrabold text-[#0d2433] tabular-nums">
                    KES {product.priceKes}
                  </span>
                  <span className="text-xs font-semibold text-[#0d2433]/60 tabular-nums">
                    KES {Math.round(getPricePerLitre(product))}/L
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#0d2433]/75 mt-2 leading-relaxed">
                  {currentItem.tagline}
                </p>
              </div>

              {/* Synchronized Feature Tour List */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                  Guided Feature Stops
                </div>
                {currentItem.hotspots.map((spot, idx) => {
                  const active = activeHotspotIndex === idx;
                  return (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => handleSelectHotspot(active ? null : idx)}
                      className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer flex items-start gap-3 ${
                        active
                          ? 'bg-white border-[#0a74b5] shadow-xs'
                          : 'bg-white/75 border-[#c3e8fb] hover:bg-white hover:border-[#27a8ec]'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-[11px] font-extrabold tabular-nums shrink-0 mt-0.5 ${
                          active
                            ? 'bg-[#0a74b5] text-white'
                            : 'bg-[#eef8fe] text-[#0d2433]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-[#0d2433]">
                            {spot.label}
                          </span>
                          <span className="text-[11px] font-bold text-[#0a74b5] tabular-nums shrink-0">
                            {spot.specValue}
                          </span>
                        </div>
                        <p className="text-xs text-[#0d2433]/70 mt-0.5 line-clamp-2">
                          {spot.summary}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Compact Tabular Spec Strip */}
              <dl className="grid grid-cols-3 gap-2 rounded-xl bg-white border border-[#c3e8fb] p-3 text-center">
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-[#0d2433]/55">
                    Protein
                  </dt>
                  <dd className="text-xs font-extrabold text-[#0d2433] tabular-nums mt-0.5">
                    {specs.proteinG}
                  </dd>
                </div>
                <div className="border-x border-[#eef8fe]">
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-[#0d2433]/55">
                    Calcium
                  </dt>
                  <dd className="text-xs font-extrabold text-[#0a74b5] tabular-nums mt-0.5">
                    {specs.calciumMg} mg
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-[#0d2433]/55">
                    Shelf Life
                  </dt>
                  <dd className="text-xs font-extrabold text-[#0d2433] tabular-nums mt-0.5 truncate px-1">
                    {specs.shelfLife.split(' ')[0]} {specs.shelfLife.split(' ')[1]}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Direct Add-to-Cart & Quick View Actions */}
            <div className="pt-3 border-t border-[#c3e8fb] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center rounded-xl bg-white border border-[#c3e8fb] overflow-hidden">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 inline-flex items-center justify-center hover:bg-[#eef8fe] text-[#0d2433] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <span className="w-10 text-center text-xs font-extrabold tabular-nums text-[#0d2433]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(200, q + 1))}
                    className="w-9 h-9 inline-flex items-center justify-center hover:bg-[#eef8fe] text-[#0d2433] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenQuickView(product)}
                  className="text-xs font-bold uppercase tracking-wider text-[#0a74b5] hover:text-[#0d2433] cursor-pointer whitespace-nowrap"
                >
                  All Sizes &amp; Nutrition →
                </button>
              </div>

              <button
                type="button"
                data-testid="tour-add-to-cart-btn"
                onClick={(e) => onAddToCart(product, e.currentTarget, quantity)}
                className={`btn-shine w-full rounded-xl inline-flex items-center justify-center gap-2 text-white text-xs font-bold uppercase tracking-wider py-3.5 px-4 transition-colors cursor-pointer ${
                  isAdded ? 'bg-[#0d2433]' : 'bg-[#0a74b5] hover:bg-[#0d2433]'
                }`}
              >
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isAdded
                    ? 'Added to Basket ✓'
                    : `Add ${quantity} to Cart · KES ${product.priceKes * quantity}`}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Stop Navigator Strip across 5 Flagship Limuru Products */}
        <div className="pt-2 border-t border-[#eef8fe] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="Virtual tour product stops"
          >
            {tourItems.map((item, idx) => {
              const active = idx === stopIndex;
              return (
                <button
                  key={item.product.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`tour-stop-${item.product.id}`}
                  onClick={() => selectStop(idx)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0d2433] text-white'
                      : 'bg-[#eef8fe] text-[#0d2433]/80 hover:bg-[#dff1fb]'
                  }`}
                >
                  {item.product.flavourLabel}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => selectStop(stopIndex - 1)}
              aria-label="Previous tour product"
              className="w-9 h-9 rounded-lg border border-[#c3e8fb] bg-white hover:bg-[#eef8fe] text-[#0d2433] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => selectStop(stopIndex + 1)}
              aria-label="Next tour product"
              className="w-9 h-9 rounded-lg border border-[#c3e8fb] bg-white hover:bg-[#eef8fe] text-[#0d2433] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
