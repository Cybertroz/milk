import React, { useRef } from 'react';
import milkSplashCrown from '../assets/images/milk_splash_crown_navy_1797839777321.jpg';
import milkFlowWave from '../assets/images/milk_flow_wave_blue_1797839776780.jpg';
import milkPourRibbon from '../assets/images/milk_pour_ribbon_light_1797839779827.jpg';
import { MilkFluidCanvas, type MilkFluidCanvasHandle } from './MilkFluidCanvas';

type MilkVariant = 'crown' | 'wave';

interface PageHeaderBannerProps {
  eyebrow?: string;
  heading: string;
  description?: string;
  hideIntro?: boolean;
  variant?: MilkVariant;
  bottomWaveTo?: string;
  children?: React.ReactNode;
  className?: string;
  compactMobile?: boolean;
}

const FLOATING_DROPLETS: Array<{
  right: string;
  bottom: string;
  size: number;
  dx: string;
  dy: string;
  dur: string;
  delay: string;
}> = [
  { right: '11%', bottom: '28%', size: 8, dx: '-34px', dy: '-58px', dur: '4.4s', delay: '0s' },
  { right: '18%', bottom: '36%', size: 5, dx: '-22px', dy: '-44px', dur: '3.9s', delay: '0.9s' },
  { right: '26%', bottom: '22%', size: 7, dx: '-40px', dy: '-50px', dur: '5.1s', delay: '1.7s' },
  { right: '8%', bottom: '42%', size: 6, dx: '-18px', dy: '-40px', dur: '4.7s', delay: '2.4s' },
  { right: '32%', bottom: '30%', size: 4, dx: '-30px', dy: '-36px', dur: '4.2s', delay: '3.1s' },
  { right: '15%', bottom: '18%', size: 9, dx: '-44px', dy: '-64px', dur: '5.4s', delay: '1.2s' },
  { right: '23%', bottom: '48%', size: 5, dx: '-28px', dy: '-32px', dur: '4.1s', delay: '2.8s' },
];

/**
 * Rich deep Limuru Dairy ocean-blue page header band featuring animated
 * photorealistic studio milk splash / flowing milk imagery, drifting droplets,
 * glossy sheen, and dual-layer scrolling milk-wave crests.
 */
export function PageHeaderBanner({
  eyebrow,
  heading,
  description,
  hideIntro = false,
  variant = 'crown',
  bottomWaveTo,
  children,
  className = '',
  compactMobile = false,
}: PageHeaderBannerProps) {
  const bannerSectionRef = useRef<HTMLElement | null>(null);
  const bannerCanvasRef = useRef<MilkFluidCanvasHandle | null>(null);
  const lastBannerBurstAtRef = useRef<number>(0);

  const artworkSrc = variant === 'wave' ? milkFlowWave : milkSplashCrown;
  const artworkPosition =
    variant === 'wave'
      ? 'object-right-bottom sm:object-right'
      : 'object-right-center';
  const artworkAnimClass =
    variant === 'wave' ? 'animate-milk-flow-live' : 'animate-milk-splash-live';

  const handleBannerPointer = (e: React.PointerEvent<HTMLElement>, force = false) => {
    if (!force && e.pointerType === 'touch') return;
    const now = Date.now();
    if (!force && now - lastBannerBurstAtRef.current < 260) return;
    const sec = bannerSectionRef.current;
    if (!sec || !bannerCanvasRef.current) return;
    lastBannerBurstAtRef.current = now;
    const rect = sec.getBoundingClientRect();
    bannerCanvasRef.current.triggerBurst(
      Math.max(16, Math.min(rect.width - 16, e.clientX - rect.left)),
      Math.max(16, Math.min(rect.height - 16, e.clientY - rect.top)),
      variant === 'wave' ? '#8fd5f7' : '#e0f2fe',
      force ? 22 : 10
    );
  };

  return (
    <section
      ref={bannerSectionRef}
      onPointerMove={(e) => handleBannerPointer(e, false)}
      onPointerDown={(e) => handleBannerPointer(e, true)}
      className={`relative overflow-hidden isolate bg-gradient-to-br from-[#06243c] via-[#0a4a78] to-[#0a649d] text-white ${
        compactMobile ? 'py-7 sm:py-14 lg:py-16' : 'py-11 sm:py-16 lg:py-20'
      } ${className}`}
    >
      {/* Animated photorealistic studio milk splash / flow backdrop */}
      <img
        src={artworkSrc}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        decoding="async"
        className={`pointer-events-none select-none absolute inset-0 w-full h-full object-cover ${artworkPosition} opacity-85 sm:opacity-92 ${artworkAnimClass}`}
      />

      {/* GPU-accelerated milk splash & drifting mist particles */}
      <MilkFluidCanvas
        ref={bannerCanvasRef}
        mode="banner-field"
        accentTint={variant === 'wave' ? '#8fd5f7' : '#e0f2fe'}
        data-testid="banner-milk-canvas"
        className="pointer-events-none absolute inset-0 z-[2] w-full h-full"
      />

      {/* Glossy liquid sheen sweeping across the milk flow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-milk-sheen"
      />

      {/* Subtle floating creamy milk droplets drifting off the splash crest */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden sm:block overflow-hidden"
      >
        {FLOATING_DROPLETS.map((d, idx) => (
          <span
            key={idx}
            className="animate-milk-drop-drift absolute rounded-full bg-gradient-to-br from-white via-[#f2f9fd] to-[#b9e4fa] shadow-[0_0_8px_rgba(255,255,255,0.65)]"
            style={
              {
                right: d.right,
                bottom: d.bottom,
                width: `${d.size}px`,
                height: `${d.size}px`,
                '--drop-x': d.dx,
                '--drop-y': d.dy,
                '--drop-dur': d.dur,
                '--drop-delay': d.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Measured contrast scrim so white copy remains crisp across viewports */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            variant === 'wave'
              ? 'linear-gradient(100deg, rgba(6,36,60,0.92) 0%, rgba(8,56,92,0.78) 46%, rgba(10,92,145,0.20) 100%)'
              : 'linear-gradient(96deg, rgba(6,36,60,0.94) 0%, rgba(8,56,92,0.82) 48%, rgba(10,92,145,0.16) 100%)',
        }}
      />

      {/* Subtle bottom depth vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#06243c]/45 to-transparent"
      />

      <div
        className={`relative z-10 site-container ${
          children
            ? 'flex flex-col xl:flex-row xl:items-end justify-between gap-5 sm:gap-7'
            : ''
        }`}
      >
        {!hideIntro && (
          <div className="max-w-3xl">
            {eyebrow && (
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9be0fb]">
                {eyebrow}
              </div>
            )}
            <h1 className="fluid-page-h1 font-bold tracking-tight text-white mt-2 [text-wrap:balance] drop-shadow-[0_2px_10px_rgba(0,0,0,0.25)]">
              {heading}
            </h1>
            <div
              aria-hidden="true"
              className="mt-3 h-1 w-16 rounded-full bg-[#4dc3f7]"
            />
            {description && (
              <p
                className={`${
                  compactMobile ? 'hidden sm:block' : ''
                } text-sm sm:text-lg font-medium leading-relaxed text-white/90 mt-5 max-w-2xl`}
              >
                {description}
              </p>
            )}
          </div>
        )}

        {children && <div className="relative z-10 shrink-0 w-full xl:w-auto">{children}</div>}
      </div>

      {/* Continuous flowing dual-layer milk wave crest transitioning cleanly into the next section */}
      {bottomWaveTo && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 leading-none select-none overflow-hidden h-9 sm:h-14"
        >
          {/* Back translucent flowing sky-milk crest */}
          <svg
            viewBox="0 0 1440 56"
            preserveAspectRatio="none"
            className="milk-flow-wave-track-slow absolute left-0 -bottom-2 h-[calc(100%+8px)]"
          >
            <path
              d="M0,26 Q180,6 360,26 T720,26 T1080,26 T1440,26 L1440,56 L0,56 Z"
              fill="rgba(143, 213, 247, 0.42)"
            />
          </svg>
          {/* Front silky milk wave streaming continuously */}
          <svg
            viewBox="0 0 1440 56"
            preserveAspectRatio="none"
            className="milk-flow-wave-track absolute left-0 -bottom-2 h-[calc(100%+8px)]"
          >
            <path
              d="M0,32 Q180,50 360,32 T720,32 T1080,32 T1440,32 L1440,56 L0,56 Z"
              fill={bottomWaveTo}
            />
          </svg>
        </div>
      )}
    </section>
  );
}

/**
 * Animated photorealistic flowing milk ribbon divider blending smoothly from a
 * white background into the section below, with continuous live wave crests.
 */
export function MilkFlowDivider({
  toBg = '#d4e9f7',
  className = '',
}: {
  toBg?: string;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`relative w-full overflow-hidden leading-none select-none bg-white ${className}`}
    >
      <div className="relative w-full h-24 sm:h-36 lg:h-44 overflow-hidden">
        <img
          src={milkPourRibbon}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          decoding="async"
          className="w-full h-full object-cover object-bottom animate-milk-ribbon-drift"
        />
        {/* GPU-composited mist droplets drifting above the milk pour */}
        <MilkFluidCanvas
          mode="divider-mist"
          accentTint="#ffffff"
          data-testid="divider-milk-canvas"
          className="pointer-events-none absolute inset-0 w-full h-full z-[1]"
        />
        {/* Glossy liquid sheen drifting gently across the milk ribbon */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/55 to-transparent animate-milk-sheen"
        />
        {/* Soft top fade into white above */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-10 sm:h-14"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(255,255,255,0) 100%)',
          }}
        />
        {/* Live streaming dual-layer wave edge into the tinted section below */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-7 sm:h-10 overflow-hidden">
          <svg
            viewBox="0 0 1440 44"
            preserveAspectRatio="none"
            className="milk-flow-wave-track-slow absolute left-0 -bottom-2 h-[calc(100%+8px)]"
          >
            <path
              d="M0,18 Q180,38 360,18 T720,18 T1080,18 T1440,18 L1440,44 L0,44 Z"
              fill="rgba(255, 255, 255, 0.55)"
            />
          </svg>
          <svg
            viewBox="0 0 1440 44"
            preserveAspectRatio="none"
            className="milk-flow-wave-track absolute left-0 -bottom-2 h-[calc(100%+8px)]"
          >
            <path
              d="M0,24 Q180,8 360,24 T720,24 T1080,24 T1440,24 L1440,44 L0,44 Z"
              fill={toBg}
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
