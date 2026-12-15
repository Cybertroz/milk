import React, { useEffect, useRef } from 'react';

interface MilkFlowCanvasProps {
  activeFlavour?: string;
  isActive?: boolean;
}

const FLAVOUR_ACCENT_RGB: Record<string, string> = {
  strawberry: '252, 231, 243',
  vanilla: '224, 242, 254',
  'lemon-biscuit': '254, 249, 195',
  passion: '243, 232, 255',
  'long-life-milk': '219, 234, 254',
};

interface CreamPearl {
  xRatio: number;
  yOffset: number;
  radius: number;
  speed: number;
  phase: number;
}

const CREAM_PEARLS: CreamPearl[] = [
  { xRatio: 0.14, yOffset: -18, radius: 2.5, speed: 0.9, phase: 0.4 },
  { xRatio: 0.24, yOffset: -34, radius: 3.4, speed: 0.75, phase: 1.7 },
  { xRatio: 0.36, yOffset: -14, radius: 2.2, speed: 1.05, phase: 2.8 },
  { xRatio: 0.48, yOffset: -42, radius: 4.0, speed: 0.8, phase: 0.9 },
  { xRatio: 0.56, yOffset: -24, radius: 2.8, speed: 1.1, phase: 3.9 },
  { xRatio: 0.65, yOffset: -48, radius: 4.4, speed: 0.72, phase: 2.1 },
  { xRatio: 0.73, yOffset: -22, radius: 3.0, speed: 0.95, phase: 4.7 },
  { xRatio: 0.82, yOffset: -36, radius: 4.8, speed: 0.85, phase: 1.2 },
  { xRatio: 0.91, yOffset: -16, radius: 3.2, speed: 1.0, phase: 5.1 },
];

export function MilkFlowCanvas({
  activeFlavour = 'strawberry',
  isActive = true,
}: MilkFlowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const flavourTintRef = useRef<string>(
    FLAVOUR_ACCENT_RGB[activeFlavour] ?? '224, 242, 254'
  );
  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    flavourTintRef.current =
      FLAVOUR_ACCENT_RGB[activeFlavour] ?? '224, 242, 254';
    redrawRef.current?.();
  }, [activeFlavour]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let isVisible = true;
    const startTime = performance.now();

    const drawWaveBand = (
      t: number,
      baseYRatio: number,
      amplitude: number,
      wavelength: number,
      speed: number,
      fillStyle: CanvasGradient | string,
      strokeColor?: string,
      strokeWidth = 0
    ) => {
      const baseY = height * baseYRatio;
      const step = Math.max(14, Math.round(width / 54));

      ctx.beginPath();
      let firstY = baseY;
      for (let x = 0; x <= width + step; x += step) {
        const clampedX = Math.min(x, width);
        const normX = clampedX / Math.max(width, 1);
        // Gentle tilt rising smoothly toward the right showcase stage
        const stageLift = -height * 0.14 * Math.pow(normX, 1.35);
        const primary =
          Math.sin(clampedX / wavelength - t * speed) * amplitude;
        const secondary =
          Math.cos(clampedX / (wavelength * 0.56) + t * (speed * 0.65)) *
          (amplitude * 0.36);
        const y = baseY + stageLift + primary + secondary;
        if (x === 0) {
          firstY = y;
          ctx.moveTo(0, firstY);
        } else {
          ctx.lineTo(clampedX, y);
        }
      }

      if (strokeColor && strokeWidth > 0) {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeWidth;
        ctx.stroke();
      }

      ctx.lineTo(width, height + 4);
      ctx.lineTo(0, height + 4);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
    };

    const drawRibbonStream = (t: number, accentRgb: string) => {
      const step = Math.max(16, Math.round(width / 48));
      const ribbonBase = height * 0.62;
      const thicknessBase = Math.max(26, height * 0.085);

      const topPoints: Array<{ x: number; y: number }> = [];
      const bottomPoints: Array<{ x: number; y: number }> = [];

      for (let x = -step; x <= width + step; x += step) {
        const norm = Math.max(0, Math.min(1, x / Math.max(width, 1)));
        const arcSlope = -height * 0.22 * Math.sin(norm * Math.PI * 0.85);
        const swell =
          Math.sin(norm * 6.5 - t * 0.58) * (height * 0.032) +
          Math.cos(norm * 3.4 + t * 0.42) * (height * 0.018);
        const centerY = ribbonBase + arcSlope + swell;
        const halfThick =
          thicknessBase *
          (0.45 + 0.55 * Math.sin(norm * Math.PI)) *
          (0.88 + 0.12 * Math.sin(norm * 4 - t * 0.7));

        topPoints.push({ x, y: centerY - halfThick });
        bottomPoints.push({ x, y: centerY + halfThick });
      }

      const ribbonGrad = ctx.createLinearGradient(0, 0, width, height);
      ribbonGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
      ribbonGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.72)');
      ribbonGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0.94)');
      ribbonGrad.addColorStop(1, 'rgba(255, 255, 255, 0.52)');

      ctx.beginPath();
      topPoints.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      for (let i = bottomPoints.length - 1; i >= 0; i -= 1) {
        ctx.lineTo(bottomPoints[i].x, bottomPoints[i].y);
      }
      ctx.closePath();
      ctx.fillStyle = ribbonGrad;
      ctx.fill();

      // Specular white gloss line along top edge of milk stream
      ctx.beginPath();
      topPoints.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Pure milk pearl droplets gliding gently along stream crest
      for (const pearl of CREAM_PEARLS) {
        const px = pearl.xRatio * width;
        const norm = pearl.xRatio;
        const arcSlope = -height * 0.22 * Math.sin(norm * Math.PI * 0.85);
        const swell =
          Math.sin(norm * 6.5 - t * 0.58) * (height * 0.032) +
          Math.cos(norm * 3.4 + t * 0.42) * (height * 0.018);
        const py =
          ribbonBase +
          arcSlope +
          swell +
          pearl.yOffset +
          Math.sin(t * pearl.speed + pearl.phase) * 7;

        ctx.beginPath();
        ctx.arc(px, py, pearl.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    };

    const renderFrame = (now: number) => {
      if (width <= 0 || height <= 0) return;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const elapsedSec = prefersReducedMotion ? 1.2 : (now - startTime) * 0.001;
      void flavourTintRef.current;

      // Full-container silky milk-white upper mist wave
      const upperMistGrad = ctx.createLinearGradient(0, height * 0.16, 0, height * 0.78);
      upperMistGrad.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
      upperMistGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.26)');
      upperMistGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      drawWaveBand(
        elapsedSec,
        0.34,
        16,
        280,
        0.28,
        upperMistGrad,
        'rgba(255, 255, 255, 0.35)',
        1.25
      );

      // Mid-stage creamy milk-white swell wave
      const backGrad = ctx.createLinearGradient(0, height * 0.45, 0, height);
      backGrad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      backGrad.addColorStop(1, 'rgba(255, 255, 255, 0.56)');
      drawWaveBand(
        elapsedSec,
        0.72,
        18,
        220,
        0.42,
        backGrad,
        'rgba(255, 255, 255, 0.58)',
        1.5
      );

      // Silky floating poured-milk ribbon stream sweeping toward the product showcase
      drawRibbonStream(elapsedSec, '255, 255, 255');

      // Front glossy pure whole-milk stream along lower horizon
      const frontGrad = ctx.createLinearGradient(0, height * 0.68, 0, height);
      frontGrad.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
      frontGrad.addColorStop(1, 'rgba(255, 255, 255, 0.84)');
      drawWaveBand(
        elapsedSec,
        0.84,
        14,
        180,
        0.64,
        frontGrad,
        'rgba(255, 255, 255, 0.96)',
        2.2
      );

      ctx.restore();
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const parentRect = canvas.parentElement?.getBoundingClientRect();
      const nextWidth = rect.width > 0 ? rect.width : parentRect?.width ?? 0;
      const nextHeight = rect.height > 0 ? rect.height : parentRect?.height ?? 0;
      if (nextWidth <= 0 || nextHeight <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = nextWidth;
      height = nextHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      renderFrame(performance.now());
    };

    resize();

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(resize)
        : null;
    ro?.observe(canvas);
    if (canvas.parentElement) {
      ro?.observe(canvas.parentElement);
    }

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isVisible = Boolean(entries[0]?.isIntersecting);
            },
            { threshold: 0.01 }
          )
        : null;
    io?.observe(canvas);
    redrawRef.current = () => renderFrame(performance.now());

    if (prefersReducedMotion || !isActive) {
      return () => {
        redrawRef.current = null;
        ro?.disconnect();
        io?.disconnect();
      };
    }

    const loop = (now: number) => {
      if (isVisible && !document.hidden) {
        renderFrame(now);
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      redrawRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
    };
  }, [isActive]);

  return (
    <div
      data-testid="milk-flow-container"
      className="milk-flow-stage-canvas animate-milk-flow-in pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        data-testid="milk-flow-canvas"
        className="w-full h-full block"
      />
    </div>
  );
}
