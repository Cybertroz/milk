import React, { useEffect, useRef } from 'react';

interface SplashDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  decay: number;
  gravity: number;
  drag: number;
  stretch: number;
  trail: Array<{ x: number; y: number }>;
  tint: string;
}

interface SplashCrown {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  lineWidth: number;
  lobes: number;
  phase: number;
  delay: number;
  kind: 'crown' | 'ripple';
}

const INTERACTIVE_SELECTOR =
  'button, a, [role="button"], [role="tab"], [role="menuitem"], summary, label, input[type="checkbox"], input[type="radio"], select';

/**
 * Full-viewport pointer-transparent milk splash burst triggered whenever a user
 * selects or taps anything across the website. Uses dual-contrast creamy white
 * with subtle sky-blue liquid depth so splashes read clearly on both dark blue
 * banners and crisp white surfaces.
 */
export function MilkClickRipple() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dropsRef = useRef<SplashDrop[]>([]);
  const crownsRef = useRef<SplashCrown[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const activeSplashesRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    resize();
    window.addEventListener('resize', resize);

    const reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const drawFrame = (now: number) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafRef.current = null;
        return;
      }

      const prev = lastTimeRef.current ?? now;
      lastTimeRef.current = now;
      const dt = Math.max(0.5, Math.min(2.2, (now - prev) / 16.6667));
      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.clearRect(0, 0, w, h);

      // 1. Expanding milk crown arcs & delicate tension ripples
      const nextCrowns: SplashCrown[] = [];
      for (const c of crownsRef.current) {
        if (c.delay > 0) {
          c.delay -= dt;
          nextCrowns.push(c);
          continue;
        }
        const progress = c.radius / c.maxRadius;
        const speed = (c.kind === 'crown' ? 2.1 : 1.55) * (1.12 - progress * 0.62);
        c.radius += speed * dt;
        c.alpha -= (c.kind === 'crown' ? 0.024 : 0.019) * dt;
        c.lineWidth = Math.max(0.9, c.lineWidth * Math.pow(0.97, dt));

        if (c.alpha <= 0.015 || c.radius >= c.maxRadius) continue;

        ctx.save();
        ctx.translate(c.x, c.y);

        if (c.kind === 'crown') {
          // Subtle sky-blue outer liquid shadow so white reads on white backgrounds
          ctx.beginPath();
          const steps = 36;
          for (let i = 0; i <= steps; i++) {
            const angle = (i / steps) * Math.PI * 2;
            const wave =
              Math.sin(angle * c.lobes + c.phase) * (c.radius * 0.14) +
              Math.sin(angle * (c.lobes + 2) - c.phase) * (c.radius * 0.05);
            const r = Math.max(2, c.radius + wave);
            const px = Math.cos(angle) * r;
            const py = Math.sin(angle) * r * 0.88;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();

          // Soft cream fill inside the initial crown
          const fillAlpha = Math.max(0, c.alpha * 0.28 * (1 - progress));
          ctx.fillStyle = `rgba(255, 255, 255, ${fillAlpha})`;
          ctx.fill();

          // Crisp ocean-blue liquid rim for visibility on white/light surfaces
          ctx.strokeStyle = `rgba(10, 116, 181, ${c.alpha * 0.44})`;
          ctx.lineWidth = c.lineWidth + 2.6;
          ctx.stroke();

          // Glossy pure-white milk crown edge
          ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, c.alpha * 1.15)})`;
          ctx.lineWidth = c.lineWidth;
          ctx.stroke();
        } else {
          // Delicate concentric surface-tension ripple ring
          ctx.beginPath();
          ctx.ellipse(0, 0, c.radius, c.radius * 0.84, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(39, 168, 236, ${c.alpha * 0.48})`;
          ctx.lineWidth = c.lineWidth + 1.4;
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${c.alpha * 0.92})`;
          ctx.lineWidth = Math.max(0.8, c.lineWidth * 0.72);
          ctx.stroke();
        }

        ctx.restore();
        nextCrowns.push(c);
      }
      crownsRef.current = nextCrowns;

      // 2. Flying creamy milk droplets & tapered splash tails
      const nextDrops: SplashDrop[] = [];
      for (const d of dropsRef.current) {
        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 4) d.trail.shift();

        d.vx *= Math.pow(d.drag, dt);
        d.vy = d.vy * Math.pow(d.drag, dt) + d.gravity * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.alpha -= d.decay * dt;

        if (d.alpha <= 0.02 || d.y > h + 40) continue;

        const speed = Math.hypot(d.vx, d.vy);
        const angle = Math.atan2(d.vy, d.vx);

        // Tapered milky motion streak
        if (d.trail.length >= 2 && speed > 1.2) {
          ctx.beginPath();
          ctx.moveTo(d.trail[0].x, d.trail[0].y);
          ctx.lineTo(d.x, d.y);
          ctx.strokeStyle = `rgba(10, 116, 181, ${d.alpha * 0.22})`;
          ctx.lineWidth = d.radius * 1.45;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(d.trail[0].x, d.trail[0].y);
          ctx.lineTo(d.x, d.y);
          ctx.strokeStyle = `rgba(255, 255, 255, ${d.alpha * 0.85})`;
          ctx.lineWidth = d.radius * 0.95;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        // Glossy teardrop milk droplet with cool edge shadow
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(angle);
        const rx = d.radius * (1 + Math.min(0.9, speed * 0.08 * d.stretch));
        const ry = Math.max(1.2, d.radius * 0.85);

        // Soft contrast outline so white droplets stand out on white pages
        ctx.beginPath();
        ctx.ellipse(0, 0.5, rx + 0.9, ry + 0.9, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(10, 116, 181, ${d.alpha * 0.34})`;
        ctx.fill();

        // Pure creamy milk body
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle =
          d.tint === 'cream'
            ? `rgba(255, 255, 255, ${Math.min(1, d.alpha * 1.1)})`
            : `rgba(229, 245, 254, ${Math.min(1, d.alpha * 1.05)})`;
        ctx.fill();

        // Tiny bright specular highlight
        if (d.radius >= 2.2) {
          ctx.beginPath();
          ctx.arc(-rx * 0.25, -ry * 0.25, d.radius * 0.32, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, d.alpha * 1.2)})`;
          ctx.fill();
        }
        ctx.restore();

        nextDrops.push(d);
      }
      dropsRef.current = nextDrops;

      if (crownsRef.current.length > 0 || dropsRef.current.length > 0) {
        rafRef.current = window.requestAnimationFrame(drawFrame);
      } else {
        ctx.clearRect(0, 0, w, h);
        rafRef.current = null;
        lastTimeRef.current = null;
        activeSplashesRef.current = 0;
      }
    };

    const spawnSplash = (x: number, y: number, isInteractive: boolean) => {
      // Bound concurrent particle density for smooth 60fps under rapid clicks
      if (activeSplashesRef.current >= 8) {
        dropsRef.current = dropsRef.current.slice(-48);
        crownsRef.current = crownsRef.current.slice(-10);
      }
      activeSplashesRef.current += 1;

      const scale = isInteractive ? 1.0 : 0.72;
      const phase = Math.random() * Math.PI * 2;
      const lobes = 6 + Math.floor(Math.random() * 3);

      crownsRef.current.push(
        {
          x,
          y,
          radius: 5,
          maxRadius: (isInteractive ? 48 : 34) * (0.92 + Math.random() * 0.2),
          alpha: isInteractive ? 0.96 : 0.76,
          lineWidth: isInteractive ? 3.2 : 2.4,
          lobes,
          phase,
          delay: 0,
          kind: 'crown',
        },
        {
          x,
          y,
          radius: 3,
          maxRadius: (isInteractive ? 68 : 48) * (0.95 + Math.random() * 0.15),
          alpha: isInteractive ? 0.75 : 0.55,
          lineWidth: 2.0,
          lobes,
          phase,
          delay: 3.5,
          kind: 'ripple',
        }
      );

      if (!reducedMotion) {
        const dropCount = isInteractive ? 16 : 9;
        for (let i = 0; i < dropCount; i++) {
          const baseAngle = (i / dropCount) * Math.PI * 2;
          const jitter = (Math.random() - 0.5) * 0.42;
          const angle = baseAngle + jitter;
          const isBig = i % 3 === 0;
          const speed =
            (isBig ? 3.2 + Math.random() * 2.8 : 2.0 + Math.random() * 2.2) * scale;
          dropsRef.current.push({
            x: x + Math.cos(angle) * 4,
            y: y + Math.sin(angle) * 4,
            vx: Math.cos(angle) * speed,
            // Slight upward lift for an authentic liquid splash arc
            vy: Math.sin(angle) * speed - (isInteractive ? 1.55 : 0.95),
            radius: isBig ? 3.6 + Math.random() * 2.2 : 1.9 + Math.random() * 1.5,
            alpha: 0.98,
            decay: isBig ? 0.017 + Math.random() * 0.008 : 0.021 + Math.random() * 0.009,
            gravity: 0.17 + Math.random() * 0.06,
            drag: 0.948,
            stretch: isBig ? 1.15 : 0.88,
            trail: [],
            tint: Math.random() < 0.72 ? 'cream' : 'sky',
          });
        }
      }

      if (rafRef.current === null) {
        const now = performance.now();
        lastTimeRef.current = now;
        // Draw frame 0 synchronously for zero-latency splash feedback on click/tap
        drawFrame(now);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      // Avoid double-splashing inside the hero video stage (it has its own bottle splash)
      if (target.closest('[data-testid="hero-video-stage"]')) return;
      // Respect opt-out regions
      if (target.closest('[data-no-milk-splash="true"]')) return;

      const isInteractive = Boolean(target.closest(INTERACTIVE_SELECTOR));
      spawnSplash(e.clientX, e.clientY, isInteractive);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', resize);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="global-milk-splash-canvas"
      aria-hidden="true"
      className="pointer-events-none print-hide fixed inset-0 z-[9999]"
    />
  );
}
