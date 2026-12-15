import React from 'react';
import type { Product } from '../types/dairy';

interface HeroShowcaseProps {
  isActive?: boolean;
  onShopNow: () => void;
  onQuickView: (product: Product) => void;
  onOrderProduct?: (product: Product, sourceEl?: HTMLElement | null) => void;
  onSelectAudience?: (target: 'shop' | 'farmers' | 'wholesale') => void;
}

export function HeroShowcase({
  isActive = true,
  onShopNow,
  onQuickView,
  onOrderProduct,
  onSelectAudience,
}: HeroShowcaseProps) {
  return (
    <section
      className="relative overflow-hidden isolate w-full h-[85vh] sm:h-[90vh] bg-[#072a44]"
      aria-label="Limuru Dairy Hero Video"
    >
      {/* Full-Page Background Cinematic Video Layer - Previous Video with Top Logo Mask */}
      <div className="absolute inset-0 overflow-hidden z-0">
        <video
          src="/assets/aistudio/gemini_generated_video_547af1de_ecbe1b35.mp4"
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover scale-110 object-top filter brightness-105"
        />
        {/* Top gradient mask to cleanly hide the 2 top logos */}
        <div
          className="absolute top-0 inset-x-0 h-32 pointer-events-none z-10"
          style={{
            background:
              'linear-gradient(180deg, #072a44 0%, rgba(7,42,68,0.85) 50%, transparent 100%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(5,22,36,0.1) 0%, rgba(5,22,36,0.02) 50%, rgba(5,22,36,0.15) 100%)',
          }}
        />
      </div>

      {/* Seamless Video-to-Catalog Transition Floating Action Button */}
      <div className="absolute bottom-6 inset-x-0 flex justify-center z-20">
        <button
          type="button"
          onClick={() => {
            const shopSec = document.getElementById('home-shop-section');
            if (shopSec) {
              shopSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else {
              onShopNow();
            }
          }}
          className="btn-shine inline-flex items-center gap-2 rounded-full bg-[#0d2433]/90 hover:bg-[#0d2433] text-white font-bold px-6 py-3 text-xs tracking-wider uppercase border border-white/30 backdrop-blur-md shadow-[0_10px_30px_rgba(0,0,0,0.5)] transition-all hover:scale-105 cursor-pointer"
        >
          <span>Explore Fresh Catalog</span>
          <span className="text-[#bae6fd] animate-bounce">↓</span>
        </button>
      </div>
    </section>
  );
}
