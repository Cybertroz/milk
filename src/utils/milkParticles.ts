export interface FluidDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  radius: number;
  alpha: number;
  decay: number;
  color: string;
  stretch: number;
  trail: Array<{ x: number; y: number }>;
  canBounce: boolean;
}

export interface FluidWaveConfig {
  amplitude: number;
  wavelength: number;
  speed: number;
  phaseOffset: number;
}

/**
 * Clamps GPU canvas particle counts according to device viewport and reduced-motion preferences
 * to maintain smooth 60fps compositor performance on mobile & software-rendered sandboxes.
 */
export function clampParticleBudget(
  requested: number,
  options: { prefersReducedMotion: boolean; isCompactViewport: boolean }
): number {
  if (options.prefersReducedMotion || requested <= 0) return 0;
  const maxAllowed = options.isCompactViewport ? 48 : 140;
  return Math.max(1, Math.min(maxAllowed, Math.round(requested)));
}

/**
 * Generates an organic fan of parabolic creamy droplets & sparkling mist particles
 * around an impact origin (header ribbon pulse, banner burst, or product showcase hover/click).
 */
export function spawnFluidSplashDroplets(options: {
  originX: number;
  originY: number;
  count: number;
  accentTint: string;
  upwardBias?: number;
  spreadRadians?: number;
}): FluidDroplet[] {
  const palette = ['#ffffff', '#ffffff', '#f8fcff', '#e0f2fe', options.accentTint || '#8fd5f7'];
  const count = Math.max(0, Math.min(64, Math.round(options.count)));
  const spread = options.spreadRadians ?? Math.PI;
  const startAngle = -Math.PI * 0.5 - spread * 0.5;
  const upward = options.upwardBias ?? 2.2;
  const droplets: FluidDroplet[] = [];

  for (let i = 0; i < count; i += 1) {
    const isMist = i >= Math.floor(count * 0.65);
    const angle =
      startAngle + (spread * (i + 0.5)) / Math.max(1, count) + (Math.random() - 0.5) * 0.28;
    const speed = isMist ? 1.8 + Math.random() * 3.4 : 3.6 + Math.random() * 5.6;

    droplets.push({
      x: options.originX + (Math.random() - 0.5) * 12,
      y: options.originY + (Math.random() - 0.5) * 8,
      vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 2.4,
      vy: Math.sin(angle) * speed - upward * (isMist ? 0.55 : 1),
      gravity: isMist ? 0.14 : 0.34,
      drag: isMist ? 0.988 : 0.982,
      radius: isMist ? 1.2 + Math.random() * 1.6 : 2.4 + Math.random() * 3.8,
      alpha: isMist ? 0.85 : 0.96,
      decay: isMist ? 0.022 + Math.random() * 0.01 : 0.016 + Math.random() * 0.01,
      color: palette[i % palette.length],
      stretch: isMist ? 0.25 : 0.55 + Math.random() * 0.45,
      trail: [],
      canBounce: !isMist && i % 2 === 0,
    });
  }

  return droplets;
}

/**
 * Advances one droplet particle by normalized frame delta `dt` with liquid drag, gravity,
 * trail capture, and tabletop rebound. Mutates `p` cleanly for zero-allocation 60fps loops.
 */
export function stepFluidDroplet(
  p: FluidDroplet,
  dt: number,
  floorY: number
): { alive: boolean; bounced: boolean } {
  p.trail.push({ x: p.x, y: p.y });
  if (p.trail.length > 5) {
    p.trail.shift();
  }

  p.vx *= Math.pow(p.drag, dt);
  p.vy = p.vy * Math.pow(0.988, dt) + p.gravity * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.alpha -= p.decay * dt;

  let bounced = false;
  if (p.canBounce && p.vy > 1.6 && p.y >= floorY) {
    p.y = floorY;
    p.vy *= -0.34;
    p.vx *= 0.72;
    p.canBounce = false;
    bounced = true;
  }

  const alive = p.alpha > 0.02 && p.y <= floorY + 36;
  return { alive, bounced };
}

/**
 * Evaluates smooth dual-harmonic liquid crest height along a horizontal ribbon.
 */
export function evaluateMilkWaveHeight(
  x: number,
  timeSec: number,
  config: FluidWaveConfig
): number {
  const k = (Math.PI * 2) / Math.max(40, config.wavelength);
  const primary = Math.sin(x * k - timeSec * config.speed + config.phaseOffset);
  const harmonic = Math.sin(x * k * 1.9 + timeSec * config.speed * 0.7 - config.phaseOffset) * 0.42;
  return (primary + harmonic) * config.amplitude;
}
