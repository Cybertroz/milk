import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  clampParticleBudget,
  evaluateMilkWaveHeight,
  spawnFluidSplashDroplets,
  stepFluidDroplet,
  type FluidDroplet,
} from '../utils/milkParticles';

export type MilkCanvasMode = 'header-ribbon' | 'banner-field' | 'divider-mist' | 'showcase-overlay';

export interface MilkFluidCanvasHandle {
  triggerBurst: (localX: number, localY: number, accentTint?: string, count?: number) => void;
  triggerElementBurst: (el: HTMLElement | null | undefined, accentTint?: string, count?: number) => void;
}

interface MilkFluidCanvasProps {
  mode: MilkCanvasMode;
  accentTint?: string;
  pulseKey?: number;
  className?: string;
  'data-testid'?: string;
}

interface BurstRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export const MilkFluidCanvas = React.forwardRef<MilkFluidCanvasHandle, MilkFluidCanvasProps>(
  function MilkFluidCanvas(
    { mode, accentTint = '#8fd5f7', pulseKey = 0, className = '', 'data-testid': dataTestId },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const dropletsRef = useRef<FluidDroplet[]>([]);
    const ringsRef = useRef<BurstRing[]>([]);
    const rafRef = useRef<number | null>(null);
    const lastTimeRef = useRef<number | null>(null);
    const isVisibleRef = useRef(true);
    const sizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
    const prevPulseRef = useRef<number>(pulseKey);

    const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
      if (typeof window === 'undefined') return false;
      return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    });

    useEffect(() => {
      if (typeof window === 'undefined' || !window.matchMedia) return;
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onChange = () => setPrefersReducedMotion(mq.matches);
      mq.addEventListener?.('change', onChange);
      return () => mq.removeEventListener?.('change', onChange);
    }, []);

    const isContinuousMode = mode !== 'showcase-overlay';

    const ensureLoopRunning = React.useCallback(() => {
      if (prefersReducedMotion || !isVisibleRef.current) return;
      if (rafRef.current !== null) return;

      const tick = (now: number) => {
        const canvas = canvasRef.current;
        if (!canvas || !isVisibleRef.current || prefersReducedMotion) {
          rafRef.current = null;
          lastTimeRef.current = null;
          return;
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          rafRef.current = null;
          return;
        }

        const { w, h } = sizeRef.current;
        if (w <= 0 || h <= 0) {
          rafRef.current = window.requestAnimationFrame(tick);
          return;
        }

        const prev = lastTimeRef.current ?? now;
        lastTimeRef.current = now;
        const dt = Math.max(0.5, Math.min(2.2, (now - prev) / 16.6667));
        const timeSec = now * 0.001;
        const isCompactViewport = w < 640;

        ctx.clearRect(0, 0, w, h);

        // Ambient liquid ribbon wave for header / banner / divider modes
        if (mode === 'header-ribbon') {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(0, h);
          const step = Math.max(12, Math.round(w / 32));
          for (let x = 0; x <= w + step; x += step) {
            const waveY =
              h -
              4.5 +
              evaluateMilkWaveHeight(x, timeSec, {
                amplitude: 2.3,
                wavelength: 240,
                speed: 2.1,
                phaseOffset: 0.4,
              });
            ctx.lineTo(x, waveY);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          const grad = ctx.createLinearGradient(0, Math.max(0, h - 10), 0, h);
          grad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
          grad.addColorStop(1, 'rgba(143, 213, 247, 0.14)');
          ctx.fillStyle = grad;
          ctx.fill();

          // Specular liquid crest highlight line
          ctx.beginPath();
          for (let x = 0; x <= w + step; x += step) {
            const crestY =
              h -
              4.5 +
              evaluateMilkWaveHeight(x, timeSec, {
                amplitude: 2.3,
                wavelength: 240,
                speed: 2.1,
                phaseOffset: 0.4,
              });
            if (x === 0) ctx.moveTo(x, crestY);
            else ctx.lineTo(x, crestY);
          }
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.lineWidth = 1.1;
          ctx.stroke();
          ctx.restore();

          // Occasional micro mist bubble drifting softly off wave crest
          const ambientBudget = clampParticleBudget(14, { prefersReducedMotion, isCompactViewport });
          if (dropletsRef.current.length < ambientBudget && Math.random() < 0.08 * dt) {
            dropletsRef.current.push({
              x: Math.random() * w,
              y: h - 3,
              vx: (Math.random() - 0.5) * 0.6,
              vy: -(0.35 + Math.random() * 0.55),
              gravity: -0.008,
              drag: 0.99,
              radius: 1.1 + Math.random() * 1.5,
              alpha: 0.55,
              decay: 0.015,
              color: Math.random() > 0.3 ? '#ffffff' : '#bae6fd',
              stretch: 0.18,
              trail: [],
              canBounce: false,
            });
          }
        } else if (mode === 'banner-field' || mode === 'divider-mist') {
          const ambientBudget = clampParticleBudget(isCompactViewport ? 16 : 34, {
            prefersReducedMotion,
            isCompactViewport,
          });
          if (dropletsRef.current.length < ambientBudget && Math.random() < 0.18 * dt) {
            const xRatio = mode === 'banner-field' ? 0.55 + Math.random() * 0.42 : Math.random();
            dropletsRef.current.push({
              x: w * xRatio,
              y: h * (mode === 'banner-field' ? 0.62 + Math.random() * 0.25 : 0.72 + Math.random() * 0.2),
              vx: (Math.random() - 0.5) * 0.7 - (mode === 'banner-field' ? 0.35 : 0),
              vy: -(0.45 + Math.random() * 0.75),
              gravity: 0.004,
              drag: 0.992,
              radius: 1.4 + Math.random() * 2.2,
              alpha: 0.62,
              decay: 0.009,
              color: Math.random() > 0.25 ? '#ffffff' : '#b9e4fa',
              stretch: 0.22,
              trail: [],
              canBounce: false,
            });
          }
        }

        // Expanding creamy ripple rings
        const nextRings: BurstRing[] = [];
        for (const ring of ringsRef.current) {
          ring.radius += (ring.maxRadius - ring.radius) * (1 - Math.pow(0.78, dt));
          ring.alpha *= Math.pow(0.88, dt);
          if (ring.alpha > 0.03) {
            ctx.save();
            ctx.globalAlpha = ring.alpha;
            ctx.strokeStyle = ring.color;
            ctx.lineWidth = Math.max(0.8, 2.4 * ring.alpha);
            ctx.beginPath();
            ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            nextRings.push(ring);
          }
        }
        ringsRef.current = nextRings;

        // Parabolic droplet arcs & specular glints
        const nextDroplets: FluidDroplet[] = [];
        const floorY = mode === 'header-ribbon' ? h - 1 : h * 0.94;
        for (const p of dropletsRef.current) {
          const { alive, bounced } = stepFluidDroplet(p, dt, floorY);
          if (bounced && ringsRef.current.length < 16) {
            ringsRef.current.push({
              x: p.x,
              y: floorY,
              radius: 2,
              maxRadius: 16,
              alpha: Math.min(0.6, p.alpha),
              color: p.color,
            });
          }
          if (!alive) continue;

          if (p.trail.length >= 2) {
            ctx.save();
            ctx.lineCap = 'round';
            for (let t = 1; t < p.trail.length; t += 1) {
              const a = p.trail[t - 1];
              const b = p.trail[t];
              const prog = t / p.trail.length;
              ctx.globalAlpha = Math.max(0, p.alpha * prog * 0.5);
              ctx.strokeStyle = p.color;
              ctx.lineWidth = Math.max(0.7, p.radius * 1.25 * prog);
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
            ctx.restore();
          }

          const speed = Math.hypot(p.vx, p.vy);
          const angle = Math.atan2(p.vy, p.vx);
          const rx = Math.max(p.radius, p.radius + speed * p.stretch * 0.35);
          const ry = Math.max(1.2, p.radius * 0.85);

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(angle);
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          if (p.radius >= 2.2) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
            ctx.beginPath();
            ctx.ellipse(rx * 0.2, -ry * 0.2, rx * 0.32, ry * 0.28, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          nextDroplets.push(p);
        }
        dropletsRef.current = nextDroplets;

        const hasActiveParticles =
          dropletsRef.current.length > 0 || ringsRef.current.length > 0;
        if (isContinuousMode || hasActiveParticles) {
          rafRef.current = window.requestAnimationFrame(tick);
        } else {
          ctx.clearRect(0, 0, w, h);
          rafRef.current = null;
          lastTimeRef.current = null;
        }
      };

      rafRef.current = window.requestAnimationFrame(tick);
    }, [isContinuousMode, mode, prefersReducedMotion]);

    const triggerBurst = React.useCallback(
      (localX: number, localY: number, burstAccent = accentTint, count = 20) => {
        if (prefersReducedMotion) return;
        const { w } = sizeRef.current;
        const isCompactViewport = w > 0 ? w < 640 : false;
        const safeCount = clampParticleBudget(count, {
          prefersReducedMotion,
          isCompactViewport,
        });
        if (safeCount <= 0) return;

        const spawned = spawnFluidSplashDroplets({
          originX: localX,
          originY: localY,
          count: safeCount,
          accentTint: burstAccent,
          upwardBias: mode === 'header-ribbon' ? 1.1 : 2.3,
        });
        const maxPool = clampParticleBudget(90, {
          prefersReducedMotion,
          isCompactViewport,
        });
        dropletsRef.current = [...dropletsRef.current, ...spawned].slice(-maxPool);

        ringsRef.current.push({
          x: localX,
          y: localY,
          radius: 4,
          maxRadius: mode === 'header-ribbon' ? 28 : 54,
          alpha: 0.78,
          color: burstAccent,
        });
        if (ringsRef.current.length > 14) {
          ringsRef.current = ringsRef.current.slice(-14);
        }
        ensureLoopRunning();
      },
      [accentTint, ensureLoopRunning, mode, prefersReducedMotion]
    );

    useImperativeHandle(
      ref,
      () => ({
        triggerBurst,
        triggerElementBurst: (el, burstAccent = accentTint, count = 22) => {
          const canvas = canvasRef.current;
          if (!canvas || !el) return;
          const cRect = canvas.getBoundingClientRect();
          const eRect = el.getBoundingClientRect();
          const localX = Math.max(8, Math.min(cRect.width - 8, eRect.left - cRect.left + eRect.width * 0.5));
          const localY = Math.max(8, Math.min(cRect.height - 8, eRect.top - cRect.top + eRect.height * 0.45));
          triggerBurst(localX, localY, burstAccent, count);
        },
      }),
      [accentTint, triggerBurst]
    );

    // Sync canvas resolution with DPR and watch intersection visibility
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || typeof window === 'undefined') return;

      const resizeCanvas = () => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        sizeRef.current = { w: rect.width, h: rect.height };
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      };

      resizeCanvas();
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resizeCanvas) : null;
      ro?.observe(canvas);
      window.addEventListener('resize', resizeCanvas);

      const io =
        typeof IntersectionObserver !== 'undefined'
          ? new IntersectionObserver(
              (entries) => {
                const entry = entries[0];
                isVisibleRef.current = Boolean(entry?.isIntersecting);
                if (isVisibleRef.current && (isContinuousMode || dropletsRef.current.length > 0)) {
                  ensureLoopRunning();
                } else if (!isVisibleRef.current && rafRef.current !== null) {
                  window.cancelAnimationFrame(rafRef.current);
                  rafRef.current = null;
                  lastTimeRef.current = null;
                }
              },
              { threshold: 0.02 }
            )
          : null;
      io?.observe(canvas);

      const onVisibility = () => {
        if (document.hidden && rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
          lastTimeRef.current = null;
        } else if (!document.hidden && isVisibleRef.current && isContinuousMode) {
          ensureLoopRunning();
        }
      };
      document.addEventListener('visibilitychange', onVisibility);

      if (isContinuousMode && !prefersReducedMotion) {
        ensureLoopRunning();
      }

      return () => {
        ro?.disconnect();
        io?.disconnect();
        window.removeEventListener('resize', resizeCanvas);
        document.removeEventListener('visibilitychange', onVisibility);
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }, [ensureLoopRunning, isContinuousMode, prefersReducedMotion]);

    // Trigger burst when external pulseKey increments (e.g., item added to cart from Header pulse)
    useEffect(() => {
      if (pulseKey > prevPulseRef.current && !prefersReducedMotion) {
        const { w, h } = sizeRef.current;
        if (w > 0 && h > 0) {
          triggerBurst(w * 0.88, Math.max(4, h - 5), accentTint, 16);
        }
      }
      prevPulseRef.current = pulseKey;
    }, [accentTint, prefersReducedMotion, pulseKey, triggerBurst]);

    if (prefersReducedMotion) {
      return null;
    }

    return (
      <canvas
        ref={canvasRef}
        data-testid={dataTestId}
        aria-hidden="true"
        style={{
          transform: 'translate3d(0, 0, 0)',
          willChange: 'transform',
        }}
        className={`pointer-events-none select-none ${className}`}
      />
    );
  }
);
