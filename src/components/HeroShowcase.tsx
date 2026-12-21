import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Eye,
  Pause,
  Play,
  ShoppingBag,
  Sprout,
  Store,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Product } from '../types/dairy';
import { useSiteContent } from '../context/SiteContentContext';
import { getVisibleProducts } from '../utils/siteContent';
import { resolveAssetUrl } from '../utils/wpConfig';
import { ResilientImage } from './BrandMark';

interface HeroShowcaseProps {
  isActive?: boolean;
  onShopNow: () => void;
  onQuickView?: (product: Product) => void;
  onOrderProduct?: (product: Product, sourceEl?: HTMLElement | null) => void;
  onSelectAudience?: (target: 'shop' | 'farmers' | 'wholesale') => void;
}

interface SplashParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  radius: number;
  alpha: number;
  decay: number;
  color: string;
  stretch: number;
  trail: Array<{ x: number; y: number }>;
  canBounce: boolean;
}

interface SplashRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  lineWidth: number;
  color: string;
  delay: number;
  scaleY: number;
}

interface SplashCrownArc {
  x: number;
  y: number;
  angle: number;
  spread: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  thickness: number;
  color: string;
}

interface HeroBottleHotspot {
  productId: string;
  shortLabel: string;
  stageXRatio: number;
  splashTint: string;
}

const HERO_BOTTLE_HOTSPOTS: HeroBottleHotspot[] = [
  {
    productId: 'strawberry-2l',
    shortLabel: 'Strawberry 2L',
    stageXRatio: 0.24,
    splashTint: '#fbcfe8',
  },
  {
    productId: 'vanilla-3l',
    shortLabel: 'Vanilla 3L',
    stageXRatio: 0.39,
    splashTint: '#e0f2fe',
  },
  {
    productId: 'lala-plain-1l',
    shortLabel: 'Lala Plain 1L',
    stageXRatio: 0.54,
    splashTint: '#bae6fd',
  },
  {
    productId: 'lemon-biscuit-500ml',
    shortLabel: 'Lemon Biscuit',
    stageXRatio: 0.72,
    splashTint: '#dcfce7',
  },
  {
    productId: 'passion-500ml',
    shortLabel: 'Passion 500ml',
    stageXRatio: 0.87,
    splashTint: '#f3e8ff',
  },
];

function resolveNearestHeroBottle(xRatio: number): HeroBottleHotspot {
  let closest = HERO_BOTTLE_HOTSPOTS[2];
  let minDistance = Infinity;
  for (const spot of HERO_BOTTLE_HOTSPOTS) {
    const distance = Math.abs(spot.stageXRatio - xRatio);
    if (distance < minDistance) {
      minDistance = distance;
      closest = spot;
    }
  }
  return closest;
}

export function HeroShowcase({
  isActive = true,
  onShopNow,
  onQuickView,
  onOrderProduct,
  onSelectAudience,
}: HeroShowcaseProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<SplashParticle[]>([]);
  const ringsRef = useRef<SplashRing[]>([]);
  const crownArcsRef = useRef<SplashCrownArc[]>([]);
  const lastFrameTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const [isInView, setIsInView] = useState(true);
  const [prefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });
  const [isPausedByUser, setIsPausedByUser] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });
  const [isActuallyPlaying, setIsActuallyPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [isSlowConnection] = useState(() => {
    if (typeof navigator === 'undefined') return false;
    const conn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (!conn) return false;
    if (conn.saveData) return true;
    const et = String(conn.effectiveType ?? '').toLowerCase();
    return et === 'slow-2g' || et === '2g' || et === '3g';
  });
  const [videoEnabled, setVideoEnabled] = useState(() => {
    if (typeof navigator === 'undefined') return true;
    const conn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (!conn) return true;
    if (conn.saveData) return false;
    const et = String(conn.effectiveType ?? '').toLowerCase();
    return et !== 'slow-2g' && et !== '2g' && et !== '3g';
  });
  const [selectedBottleId, setSelectedBottleId] = useState<string | null>(null);
  const [addedBottleId, setAddedBottleId] = useState<string | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [reducedRingSpot, setReducedRingSpot] = useState<{
    x: number;
    y: number;
    key: number;
  } | null>(null);

  const { siteContent } = useSiteContent();
  const liveProducts = useMemo(() => getVisibleProducts(siteContent), [siteContent]);

  const bottleCatalogEntries = useMemo(() => {
    if (liveProducts.length === 0) return [];
    return HERO_BOTTLE_HOTSPOTS.map((spot) => {
      const product = liveProducts.find((p) => p.id === spot.productId) ?? liveProducts[0];
      return { ...spot, product };
    });
  }, [liveProducts]);

  const selectedProduct = useMemo(() => {
    if (!selectedBottleId) return null;
    return liveProducts.find((p) => p.id === selectedBottleId) ?? null;
  }, [selectedBottleId, liveProducts]);

  const videoSrc = resolveAssetUrl(
    '/assets/aistudio/limuru-fresh-hero-1080p__1__956875e4.mp4'
  );
  const posterSrc = resolveAssetUrl('/assets/aistudio/hero_lineup_poster_v2.webp');

  // Sync high-DPI canvas overlay sizing with hero stage dimensions
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas || typeof window === 'undefined') return;

    const updateCanvasSize = () => {
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    updateCanvasSize();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateCanvasSize)
        : null;
    ro?.observe(stage);
    window.addEventListener('resize', updateCanvasSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateCanvasSize);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const runParticleLoop = useCallback(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tick = (now: number) => {
      const prevTime = lastFrameTimeRef.current ?? now;
      lastFrameTimeRef.current = now;
      const dt = Math.max(0.5, Math.min(2.2, (now - prevTime) / 16.6667));

      const rect = stage.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);

      // 1. Dynamic Staggered Multi-Wave Ripple Rings (circular shockwaves + tabletop perspective ellipses)
      const nextRings: SplashRing[] = [];
      for (const ring of ringsRef.current) {
        if (ring.delay > 0) {
          ring.delay -= dt;
          nextRings.push(ring);
          continue;
        }
        const expandFactor = 1 - Math.pow(0.76, dt);
        ring.radius += (ring.maxRadius - ring.radius) * expandFactor;
        ring.alpha *= Math.pow(0.89, dt);
        if (ring.alpha > 0.025) {
          ctx.save();
          ctx.translate(ring.x, ring.y);
          ctx.scale(1, ring.scaleY);

          // Crisp creamy outer crest
          ctx.beginPath();
          ctx.arc(0, 0, ring.radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 255, 255, ${ring.alpha.toFixed(3)})`;
          ctx.lineWidth = Math.max(0.8, ring.lineWidth * ring.alpha);
          ctx.stroke();

          // Inner flavour-tinted secondary harmonic ring
          if (ring.radius > 10) {
            ctx.beginPath();
            ctx.arc(0, 0, ring.radius * 0.68, 0, Math.PI * 2);
            ctx.strokeStyle = ring.color;
            ctx.globalAlpha = ring.alpha * 0.8;
            ctx.lineWidth = Math.max(0.6, ring.lineWidth * 0.55 * ring.alpha);
            ctx.stroke();
          }
          ctx.restore();
          nextRings.push(ring);
        }
      }
      ringsRef.current = nextRings;

      // 2. Blooming Liquid Crown Arcs at Splash Core
      const nextArcs: SplashCrownArc[] = [];
      for (const arc of crownArcsRef.current) {
        arc.radius += (arc.maxRadius - arc.radius) * (1 - Math.pow(0.74, dt));
        arc.alpha *= Math.pow(0.85, dt);
        if (arc.alpha > 0.03) {
          ctx.save();
          ctx.globalAlpha = arc.alpha;
          ctx.strokeStyle = arc.color;
          ctx.lineCap = 'round';
          ctx.lineWidth = Math.max(1, arc.thickness * arc.alpha);
          ctx.shadowColor = 'rgba(255, 255, 255, 0.55)';
          ctx.shadowBlur = 5;
          ctx.beginPath();
          ctx.arc(
            arc.x,
            arc.y,
            arc.radius,
            arc.angle - arc.spread * 0.5,
            arc.angle + arc.spread * 0.5
          );
          ctx.stroke();
          ctx.restore();
          nextArcs.push(arc);
        }
      }
      crownArcsRef.current = nextArcs;

      // 3. Parabolic Milk Droplet Arcs with Tapered Velocity Trails & Countertop Micro-Splats
      const nextParticles: SplashParticle[] = [];
      const tableFloorY = rect.height * 0.9;
      for (const p of particlesRef.current) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 5) {
          p.trail.shift();
        }

        const drag = Math.pow(0.982, dt);
        p.vx *= drag;
        p.vy = p.vy * Math.pow(0.988, dt) + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha -= p.decay * dt;

        // Subtle chilled tabletop splash bounce for heavy droplets
        if (p.canBounce && p.vy > 1.8 && p.y >= tableFloorY) {
          p.y = tableFloorY;
          p.vy *= -0.34;
          p.vx *= 0.72;
          p.canBounce = false;
          if (ringsRef.current.length < 18) {
            ringsRef.current.push({
              x: p.x,
              y: tableFloorY,
              radius: 2,
              maxRadius: 22,
              alpha: Math.min(0.65, p.alpha),
              lineWidth: 2,
              color: p.color,
              delay: 0,
              scaleY: 0.36,
            });
          }
        }

        if (p.alpha > 0.02 && p.y <= rect.height + 28) {
          // Draw tapered liquid droplet arc ribbon behind droplet head
          if (p.trail.length >= 2) {
            ctx.save();
            ctx.lineCap = 'round';
            for (let t = 1; t < p.trail.length; t += 1) {
              const prevPt = p.trail[t - 1];
              const currPt = p.trail[t];
              const progress = t / p.trail.length;
              ctx.globalAlpha = Math.max(0, p.alpha * progress * 0.58);
              ctx.strokeStyle = p.color;
              ctx.lineWidth = Math.max(0.8, p.radius * 1.45 * progress);
              ctx.beginPath();
              ctx.moveTo(prevPt.x, prevPt.y);
              ctx.lineTo(currPt.x, currPt.y);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Velocity-aligned creamy teardrop head
          const speed = Math.hypot(p.vx, p.vy);
          const angle = Math.atan2(p.vy, p.vx);
          const rx = Math.max(p.radius, p.radius + speed * p.stretch * 0.45);
          const ry = Math.max(1.5, p.radius * 0.84);

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(angle);
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.shadowColor = 'rgba(13, 36, 51, 0.16)';
          ctx.shadowBlur = 4;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();

          // Glossy specular milk highlight
          if (p.radius >= 3) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
            ctx.beginPath();
            ctx.ellipse(rx * 0.22, -ry * 0.24, rx * 0.35, ry * 0.28, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          nextParticles.push(p);
        }
      }
      particlesRef.current = nextParticles;

      if (
        particlesRef.current.length > 0 ||
        ringsRef.current.length > 0 ||
        crownArcsRef.current.length > 0
      ) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, rect.width, rect.height);
        lastFrameTimeRef.current = null;
        rafRef.current = null;
      }
    };

    if (rafRef.current === null) {
      lastFrameTimeRef.current = null;
      rafRef.current = window.requestAnimationFrame(tick);
    }
  }, []);

  const triggerMilkSplashAtStagePoint = useCallback(
    (localX: number, localY: number, accentTint: string) => {
      if (prefersReducedMotion) {
        setReducedRingSpot({ x: localX, y: localY, key: Date.now() });
        return;
      }

      // Staggered 3-wave ripple cascade (impact shockwave + flavour echo + wide tabletop ellipse)
      ringsRef.current.push(
        {
          x: localX,
          y: localY,
          radius: 8,
          maxRadius: 68,
          alpha: 0.95,
          lineWidth: 3.6,
          color: accentTint,
          delay: 0,
          scaleY: 1,
        },
        {
          x: localX,
          y: localY,
          radius: 10,
          maxRadius: 96,
          alpha: 0.82,
          lineWidth: 2.6,
          color: '#ffffff',
          delay: 4,
          scaleY: 0.92,
        },
        {
          x: localX,
          y: localY + 14,
          radius: 14,
          maxRadius: 112,
          alpha: 0.72,
          lineWidth: 2.2,
          color: accentTint,
          delay: 6,
          scaleY: 0.42,
        }
      );

      if (ringsRef.current.length > 18) {
        ringsRef.current = ringsRef.current.slice(-18);
      }

      // Blooming liquid crown arcs fanning upward & outward from impact center
      const crownCount = 7;
      for (let c = 0; c < crownCount; c += 1) {
        const baseAngle =
          -Math.PI + (Math.PI * (c + 0.5)) / crownCount + (Math.random() - 0.5) * 0.2;
        crownArcsRef.current.push({
          x: localX,
          y: localY,
          angle: baseAngle,
          spread: 0.42 + Math.random() * 0.28,
          radius: 10,
          maxRadius: 42 + Math.random() * 24,
          alpha: 0.9,
          thickness: 4.5 + Math.random() * 2.5,
          color: c % 3 === 0 ? accentTint : '#ffffff',
        });
      }
      if (crownArcsRef.current.length > 24) {
        crownArcsRef.current = crownArcsRef.current.slice(-24);
      }

      // Parabolic droplet arcs: hero cream droplets + fine sparkling dairy mist
      const palette = ['#ffffff', '#ffffff', '#f8fcff', '#eef8fe', accentTint];
      const count = 30;
      for (let i = 0; i < count; i += 1) {
        const isMist = i >= 20;
        const fanAngle =
          -Math.PI + (Math.PI * (i + 0.5)) / count + (Math.random() - 0.5) * 0.34;
        const launchSpeed = isMist
          ? 2.2 + Math.random() * 4.2
          : 4.4 + Math.random() * 6.8;
        const lateralBoost = (Math.random() - 0.5) * (isMist ? 2.6 : 4.2);

        particlesRef.current.push({
          x: localX + (Math.random() - 0.5) * 14,
          y: localY + (Math.random() - 0.5) * 10,
          vx: Math.cos(fanAngle) * launchSpeed + lateralBoost,
          vy:
            Math.sin(fanAngle) * launchSpeed -
            (isMist ? 1.1 + Math.random() * 1.6 : 2.1 + Math.random() * 2.8),
          gravity: isMist ? 0.16 : 0.35,
          radius: isMist ? 1.4 + Math.random() * 1.8 : 2.8 + Math.random() * 4.4,
          alpha: 0.94 + Math.random() * 0.06,
          decay: isMist ? 0.02 + Math.random() * 0.012 : 0.015 + Math.random() * 0.011,
          color: palette[i % palette.length],
          stretch: isMist ? 0.25 : 0.52 + Math.random() * 0.55,
          trail: [],
          canBounce: !isMist && Math.random() > 0.45,
        });
      }

      if (particlesRef.current.length > 180) {
        particlesRef.current = particlesRef.current.slice(-180);
      }

      runParticleLoop();
    },
    [prefersReducedMotion, runParticleLoop]
  );

  // Track viewport visibility so offscreen video pauses cleanly on phones & tablets
  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsInView(entry.isIntersecting);
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Keep DOM video.muted synced reliably across browsers (required for React <video muted>)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = isMuted;
    if (!isMuted) {
      video.volume = 1;
    }
  }, [isMuted]);

  // Synchronize playback cleanly with visibility, page route state, and user preference
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = isMuted;

    if (!videoEnabled || !isActive || !isInView || isPausedByUser) {
      video.pause();
      setIsActuallyPlaying(false);
      return;
    }

    const playPromise = video.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          setIsActuallyPlaying(true);
        })
        .catch(() => {
          setIsActuallyPlaying(false);
        });
    }
  }, [videoEnabled, isActive, isInView, isPausedByUser, isMuted]);

  const handleScrollToCatalog = () => {
    const shopSec = document.getElementById('home-shop-section');
    if (shopSec) {
      shopSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onShopNow();
    }
  };

  const handleTogglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      setIsPausedByUser(false);
      video
        .play()
        .then(() => setIsActuallyPlaying(true))
        .catch(() => setIsActuallyPlaying(false));
    } else {
      setIsPausedByUser(true);
      video.pause();
      setIsActuallyPlaying(false);
    }
  };

  const handleToggleSound = () => {
    const video = videoRef.current;
    const nextMuted = !isMuted;
    if (video) {
      video.muted = nextMuted;
      if (!nextMuted) {
        video.volume = 1;
        if (video.paused && !isPausedByUser) {
          video
            .play()
            .then(() => setIsActuallyPlaying(true))
            .catch(() => setIsActuallyPlaying(false));
        }
      }
    }
    setIsMuted(nextMuted);
  };

  const handleStageBottlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a')) return;

    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const localX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const localY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    const xRatio = rect.width > 0 ? localX / rect.width : 0.5;

    const matchedSpot = resolveNearestHeroBottle(xRatio);
    triggerMilkSplashAtStagePoint(localX, localY, matchedSpot.splashTint);
    setSelectedBottleId(matchedSpot.productId);
  };

  const handleSelectBottleChip = (spot: HeroBottleHotspot) => {
    const stage = stageRef.current;
    if (stage) {
      const rect = stage.getBoundingClientRect();
      triggerMilkSplashAtStagePoint(
        rect.width * spot.stageXRatio,
        rect.height * 0.56,
        spot.splashTint
      );
    }
    setSelectedBottleId(spot.productId);
  };

  const handleQuickAddSelected = (
    product: Product,
    buttonEl: HTMLButtonElement
  ) => {
    const stage = stageRef.current;
    if (stage) {
      const btnRect = buttonEl.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      if (btnRect.top <= stageRect.bottom) {
        triggerMilkSplashAtStagePoint(
          Math.max(24, Math.min(stageRect.width - 24, btnRect.left - stageRect.left + btnRect.width / 2)),
          Math.max(24, Math.min(stageRect.height - 24, btnRect.top - stageRect.top)),
          '#bae6fd'
        );
      }
    }
    onOrderProduct?.(product, buttonEl);
    setAddedBottleId(product.id);
    window.setTimeout(() => {
      setAddedBottleId((curr) => (curr === product.id ? null : curr));
    }, 1500);
  };

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden isolate w-full bg-[#eef6fa] py-0"
      aria-label="Limuru Fresh and Relish Dairy Showcase Video"
    >
      {/* Outer responsive hero canvas wrapper */}
      <div className="relative w-full px-0">
        {/* Responsive Full-Bleed 16:9 Video Stage filling Page 1 edge-to-edge */}
        <div
          ref={stageRef}
          data-testid="hero-video-stage"
          onPointerDown={handleStageBottlePointerDown}
          className="relative w-full aspect-video overflow-hidden bg-[#eef6fa] cursor-pointer select-none"
        >
          {/* Instant-paint opening-frame poster for fast mobile first render */}
          <img
            src={posterSrc}
            width={1280}
            height={720}
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            decoding="async"
            className={`pointer-events-none absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
              videoReady ? 'opacity-0' : 'opacity-100'
            }`}
          />

          <video
            ref={videoRef}
            src={videoEnabled ? videoSrc : undefined}
            poster={posterSrc}
            autoPlay={videoEnabled && !isPausedByUser}
            loop
            muted={isMuted}
            playsInline
            disablePictureInPicture
            preload={videoEnabled ? 'metadata' : 'none'}
            onLoadedData={() => setVideoReady(true)}
            onPlay={() => setIsActuallyPlaying(true)}
            onPause={() => setIsActuallyPlaying(false)}
            onVolumeChange={(e) => {
              const vid = e.currentTarget;
              setIsMuted(vid.muted || vid.volume === 0);
            }}
            aria-label="Interactive showcase video — click or tap any product bottle for a splash preview and quick shop"
            className={`relative w-full h-full object-cover transform-gpu ${
              videoEnabled ? '' : 'opacity-0 pointer-events-none'
            }`}
          />

        {/* High-DPI Milk Splash Particle Canvas Overlay */}
        <canvas
          ref={canvasRef}
          data-testid="hero-milk-splash-canvas"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 w-full h-full"
        />

        {prefersReducedMotion && reducedRingSpot && (
          <div
            key={reducedRingSpot.key}
            aria-hidden="true"
            style={{
              left: reducedRingSpot.x,
              top: reducedRingSpot.y,
            }}
            className="pointer-events-none absolute z-10 w-16 h-16 -ml-8 -mt-8 rounded-full border-4 border-white/90 bg-white/30 transition-opacity duration-300"
          />
        )}

        {/* Subtle desktop bottom vignette only behind interactive controls */}
        <div
          aria-hidden="true"
          className="hidden lg:block absolute inset-x-0 bottom-0 h-24 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,42,68,0) 0%, rgba(7,42,68,0.58) 100%)',
          }}
        />

        {/* Unified Non-Overlapping Hero Control Bar across Desktop, Laptop & Phone */}
        <div className="pointer-events-none absolute inset-x-2 sm:inset-x-3 bottom-2 sm:bottom-3 z-20 flex items-center justify-end lg:justify-between gap-2">
          {/* Desktop & Laptop Interactive Bottle Selector Dock (Triggers Milk Splash on Stage) */}
          <div
            data-testid="hero-bottle-dock"
            className="pointer-events-auto hidden lg:flex items-center gap-1 rounded-xl bg-[#0d2433]/88 border border-white/25 backdrop-blur-md p-1 shadow-xl min-w-0"
            role="group"
            aria-label="Interactive showcase bottles — click for milk splash and quick order"
          >
            {bottleCatalogEntries.map((entry) => {
              const active = selectedBottleId === entry.product.id;
              const compactLabel =
                entry.product.id === 'strawberry-2l'
                  ? 'Strawberry'
                  : entry.product.id === 'vanilla-3l'
                    ? 'Vanilla'
                    : entry.product.id === 'lala-plain-1l'
                      ? 'Lala 1L'
                      : entry.product.id === 'lemon-biscuit-500ml'
                        ? 'Lemon'
                        : 'Passion';
              return (
                <button
                  key={entry.product.id}
                  type="button"
                  data-testid={`hero-bottle-btn-${entry.product.id}`}
                  onClick={() => handleSelectBottleChip(entry)}
                  title={`${entry.product.name} ${entry.product.size} — KES ${entry.product.priceKes}`}
                  className={`group flex items-center gap-1.5 rounded-lg px-1.5 xl:px-2 py-1 min-h-[32px] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8fd5f7] ${
                    active
                      ? 'bg-white text-[#0d2433] shadow-sm'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  <span className="w-5 h-6 rounded bg-white/95 p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                    <ResilientImage
                      src={entry.product.image}
                      alt={entry.shortLabel}
                      loading="lazy"
                      className="w-full h-full object-contain group-hover:scale-110 transition-transform"
                    />
                  </span>
                  <span className="hidden xl:inline text-[10.5px] font-bold whitespace-nowrap pr-0.5">
                    {compactLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Accessible Right-Side Hero Action & Media Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleScrollToCatalog}
              className="hidden lg:inline-flex btn-shine items-center gap-1.5 rounded-full bg-[#27a8ec] hover:bg-white text-[#0d2433] font-extrabold px-3 py-1.5 min-h-[36px] text-[10.5px] tracking-wider uppercase shadow-[0_10px_24px_rgba(0,0,0,0.38)] transition-transform hover:scale-[1.03] cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span>Explore Catalog</span>
              <ArrowDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="hero-video-sound-toggle"
              onClick={handleToggleSound}
              aria-pressed={!isMuted}
              aria-label={isMuted ? 'Unmute showcase video sound' : 'Mute showcase video sound'}
              title={isMuted ? 'Turn sound on' : 'Mute sound'}
              className={`inline-flex items-center justify-center gap-1.5 min-w-[40px] min-h-[40px] lg:min-h-[36px] px-0 sm:px-2.5 rounded-full border backdrop-blur-md shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8fd5f7] ${
                isMuted
                  ? 'bg-[#0d2433]/88 hover:bg-[#0d2433] text-white border-white/30'
                  : 'bg-[#27a8ec] hover:bg-white text-[#0d2433] border-white/60'
              }`}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-[#8fd5f7] shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#0d2433] shrink-0" aria-hidden="true" />
              )}
              <span className="hidden sm:inline text-[10.5px] font-bold uppercase tracking-wider">
                {isMuted ? 'Sound Off' : 'Sound On'}
              </span>
            </button>

            {!videoEnabled ? (
              <button
                type="button"
                data-testid="hero-load-video-btn"
                onClick={() => {
                  setVideoEnabled(true);
                  setIsPausedByUser(false);
                }}
                aria-label="Load HD showcase video"
                title={
                  isSlowConnection
                    ? 'Data saver active — tap to load HD video'
                    : 'Tap to load HD showcase video'
                }
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] lg:min-h-[36px] px-3 rounded-full bg-[#0d2433]/90 hover:bg-[#0d2433] text-white border border-white/30 backdrop-blur-md shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8fd5f7]"
              >
                <Play className="w-4 h-4 text-[#8fd5f7] shrink-0" aria-hidden="true" />
                <span className="text-[10.5px] font-bold uppercase tracking-wider">
                  Load HD Video
                </span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="hero-video-toggle"
                onClick={handleTogglePlayback}
                aria-label={isActuallyPlaying ? 'Pause showcase video' : 'Play showcase video'}
                title={isActuallyPlaying ? 'Pause video' : 'Play video'}
                className="inline-flex items-center justify-center gap-1.5 min-w-[40px] min-h-[40px] lg:min-h-[36px] px-0 sm:px-2.5 rounded-full bg-[#0d2433]/88 hover:bg-[#0d2433] text-white border border-white/30 backdrop-blur-md shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8fd5f7]"
              >
                {isActuallyPlaying ? (
                  <Pause className="w-4 h-4 text-[#8fd5f7] shrink-0" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 text-[#8fd5f7] shrink-0" aria-hidden="true" />
                )}
                <span className="hidden sm:inline text-[10.5px] font-bold uppercase tracking-wider">
                  {isActuallyPlaying ? 'Pause' : 'Play'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Selected Bottle Quick-Shop Card: flows below video on phones (<640px), floats cleanly on tablet/laptop/desktop */}
      {selectedProduct && (
        <div
          data-testid="hero-bottle-quick-card"
          className="relative mx-3 my-2.5 sm:m-0 sm:absolute sm:bottom-3.5 sm:left-8 lg:bottom-16 lg:left-10 z-20 sm:max-w-xs rounded-2xl bg-[#0d2433]/92 backdrop-blur-md border border-white/25 p-3 shadow-[0_18px_42px_rgba(0,0,0,0.45)] text-white flex items-center gap-3"
        >
          <div className="w-12 h-14 rounded-xl bg-white p-1 shrink-0 overflow-hidden">
            <ResilientImage
              src={selectedProduct.image}
              alt={selectedProduct.name}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold text-[#8fd5f7] truncate">
              {selectedProduct.brand} · {selectedProduct.size}
            </div>
            <div className="text-xs sm:text-sm font-extrabold text-white truncate">
              {selectedProduct.flavourLabel} · KES {selectedProduct.priceKes}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              {onOrderProduct && (
                selectedProduct.inStock === false ? (
                  <span className="inline-flex items-center rounded-lg bg-white/15 border border-white/25 px-2.5 py-1.5 min-h-[34px] text-[10px] font-extrabold uppercase tracking-wider text-white/75">
                    Out of Stock
                  </span>
                ) : (
                  <button
                    type="button"
                    data-testid="hero-bottle-add-btn"
                    onClick={(e) =>
                      handleQuickAddSelected(selectedProduct, e.currentTarget)
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 min-h-[34px] text-[11px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                      addedBottleId === selectedProduct.id
                        ? 'bg-[#16a34a] text-white'
                        : 'bg-[#27a8ec] hover:bg-white text-[#0d2433]'
                    }`}
                  >
                    <ShoppingBag className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{addedBottleId === selectedProduct.id ? 'Added ✓' : 'Add'}</span>
                  </button>
                )
              )}
              {onQuickView && (
                <button
                  type="button"
                  onClick={() => onQuickView(selectedProduct)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1.5 min-h-[34px] text-[11px] font-bold text-white cursor-pointer transition-colors"
                >
                  <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>View</span>
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedBottleId(null)}
            aria-label="Close bottle preview"
            className="self-start w-7 h-7 rounded-full bg-white/15 hover:bg-white/30 text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>

      {/* Mobile & Tablet Action Bar (<1024px) */}
      <div className="lg:hidden bg-[#072a44] border-t border-white/15 px-3 sm:px-6 py-2.5 sm:py-3">
        <div className="site-container !px-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleScrollToCatalog}
            className="btn-shine flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-[#27a8ec] hover:bg-white text-[#0d2433] font-extrabold px-5 py-2.5 min-h-[44px] text-xs tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span>Explore Fresh Catalog</span>
            <ArrowDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>

          {onSelectAudience && (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onSelectAudience('farmers')}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/20 font-bold px-3.5 py-2.5 min-h-[44px] text-xs transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8fd5f7]"
              >
                <Sprout className="w-3.5 h-3.5 text-[#8fd5f7] shrink-0" aria-hidden="true" />
                <span>Farmers</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectAudience('wholesale')}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/20 font-bold px-3.5 py-2.5 min-h-[44px] text-xs transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8fd5f7]"
              >
                <Store className="w-3.5 h-3.5 text-[#8fd5f7] shrink-0" aria-hidden="true" />
                <span>Wholesale</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
