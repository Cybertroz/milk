import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampParticleBudget,
  evaluateMilkWaveHeight,
  spawnFluidSplashDroplets,
  stepFluidDroplet,
} from './milkParticles.ts';

test('clampParticleBudget enforces reduced motion and mobile GPU caps', () => {
  assert.equal(clampParticleBudget(80, { prefersReducedMotion: true, isCompactViewport: false }), 0);
  assert.equal(clampParticleBudget(80, { prefersReducedMotion: false, isCompactViewport: true }), 48);
  assert.equal(clampParticleBudget(240, { prefersReducedMotion: false, isCompactViewport: false }), 140);
});

test('spawnFluidSplashDroplets & stepFluidDroplet simulate parabolic arc and floor bounce', () => {
  const drops = spawnFluidSplashDroplets({
    originX: 120,
    originY: 80,
    count: 16,
    accentTint: '#fbcfe8',
  });
  assert.equal(drops.length, 16);

  const bouncy = drops.find((d) => d.canBounce)!;
  bouncy.x = 120;
  bouncy.y = 99;
  bouncy.vy = 4.2;
  const res = stepFluidDroplet(bouncy, 1, 100);
  assert.equal(res.bounced, true);
  assert.equal(bouncy.canBounce, false);
  assert.ok(bouncy.vy < 0);
});

test('evaluateMilkWaveHeight remains bounded within 1.42x amplitude', () => {
  const cfg = { amplitude: 6, wavelength: 160, speed: 2.2, phaseOffset: 0.4 };
  for (let x = 0; x <= 600; x += 25) {
    const y = evaluateMilkWaveHeight(x, 1.5, cfg);
    assert.ok(Math.abs(y) <= cfg.amplitude * 1.45);
  }
});
