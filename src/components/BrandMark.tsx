import React, { useState } from 'react';
import { Milk } from 'lucide-react';

import { UPLOADED_ASSETS } from '../utils/catalog';
import { getImageDimensions } from '../utils/imageDimensions';
import { resolveAssetUrl } from '../utils/wpConfig';

const WHITE_BG_ASSET_FRAGMENTS = ['lemon_design_b', 'passion_design_b'];

export function isWhiteBackgroundAsset(src: string): boolean {
  return WHITE_BG_ASSET_FRAGMENTS.some((frag) => src.includes(frag));
}

export function LimuruDairyLogo({
  compact = false,
}: {
  compact?: boolean;
}) {
  const [logoFailed, setLogoFailed] = useState(false);
  const logoUrl = resolveAssetUrl(UPLOADED_ASSETS.logo);

  if (compact) {
    return (
      <div className="inline-flex items-center justify-center py-0.5 transition-transform duration-300 hover:scale-[1.03]">
        {!logoFailed ? (
          <img
            src={logoUrl}
            alt="Limuru Fresh Co-operative logo"
            width={1844}
            height={1141}
            decoding="async"
            loading="eager"
            fetchPriority="high"
            onError={() => setLogoFailed(true)}
            className="h-10 sm:h-12 lg:h-14 w-auto object-contain shrink-0 drop-shadow-[0_4px_12px_rgba(13,36,51,0.18)]"
          />
        ) : (
          <svg
            width={44}
            height={44}
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M24 6C24 6 12 19.5 12 28.5C12 35.1274 17.3726 40.5 24 40.5C30.6274 40.5 36 35.1274 36 28.5C36 19.5 24 6 24 6Z"
              fill="#0a74b5"
            />
            <path
              d="M15.5 30.5C18.5 27.5 21.5 27.5 24 29.5C26.5 31.5 29.5 31.5 32.5 28.5"
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-3.5 py-1">
      {!logoFailed ? (
        <img
          src={logoUrl}
          alt="Limuru Fresh Co-operative mark"
          width={1844}
          height={1141}
          decoding="async"
          loading="lazy"
          onError={() => setLogoFailed(true)}
          className="h-12 sm:h-13 w-auto object-contain shrink-0 drop-shadow-[0_4px_10px_rgba(13,36,51,0.14)]"
        />
      ) : (
        <svg
          width={44}
          height={44}
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M24 6C24 6 12 19.5 12 28.5C12 35.1274 17.3726 40.5 24 40.5C30.6274 40.5 36 35.1274 36 28.5C36 19.5 24 6 24 6Z"
            fill="#0a74b5"
          />
          <path
            d="M15.5 30.5C18.5 27.5 21.5 27.5 24 29.5C26.5 31.5 29.5 31.5 32.5 28.5"
            stroke="#ffffff"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      )}
      <div className="leading-tight text-left border-l border-[#0a74b5]/25 pl-3.5">
        <span className="block font-bold tracking-wider uppercase text-[#0d2433] whitespace-nowrap text-[13px]">
          Limuru Dairy
        </span>
        <span className="block font-semibold uppercase text-[#0a74b5] whitespace-nowrap text-[10px] tracking-[0.16em]">
          Limuru Fresh · Relish
        </span>
      </div>
    </div>
  );
}

export function KebsBadge() {
  return (
    <div className="flex items-center gap-4 bg-white rounded-2xl border border-[#c3e8fb] p-5 shadow-[0_12px_30px_-22px_rgba(13,36,51,0.18)]">
      <svg
        width="56"
        height="56"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 rounded-xl"
      >
        <rect x="2" y="2" width="60" height="60" rx="10" fill="#eef8fe" stroke="#0a74b5" strokeWidth="2.5" />
        <circle cx="32" cy="32" r="21" stroke="#27a8ec" strokeWidth="2.5" fill="#ffffff" />
        <path
          d="M23 32.5L29 38.5L42 25.5"
          stroke="#0a74b5"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div>
        <div className="text-xs font-semibold tracking-[0.16em] uppercase text-[#0a74b5]">
          Standardization Mark
        </div>
        <div className="text-lg font-bold text-[#0d2433]">KEBS Certified</div>
        <p className="text-xs text-[#0d2433]/75 mt-0.5">
          Kenya Bureau of Standards quality &amp; food safety compliance across every batch.
        </p>
      </div>
    </div>
  );
}

export function KdbBadge() {
  return (
    <div className="flex items-center gap-4 bg-white rounded-2xl border border-[#c3e8fb] p-5 shadow-[0_12px_30px_-22px_rgba(13,36,51,0.18)]">
      <svg
        width="56"
        height="56"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 rounded-xl"
      >
        <rect x="2" y="2" width="60" height="60" rx="10" fill="#dff1fb" stroke="#0a74b5" strokeWidth="2.5" />
        <path
          d="M32 12L48 20V33C48 43 41 49.5 32 53C23 49.5 16 43 16 33V20L32 12Z"
          fill="#ffffff"
          stroke="#27a8ec"
          strokeWidth="2.5"
        />
        <path
          d="M32 22C32 22 25.5 29 25.5 33.5C25.5 37.09 28.41 40 32 40C35.59 40 38.5 37.09 38.5 33.5C38.5 29 32 22 32 22Z"
          fill="#0a74b5"
        />
      </svg>
      <div>
        <div className="text-xs font-semibold tracking-[0.16em] uppercase text-[#0a74b5]">
          Regulatory Licensed
        </div>
        <div className="text-lg font-bold text-[#0d2433]">Kenya Dairy Board</div>
        <p className="text-xs text-[#0d2433]/75 mt-0.5">
          Licensed dairy processor meeting strict national cold-chain hygiene regulations.
        </p>
      </div>
    </div>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
  width,
  height,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
  width?: number;
  height?: number;
}) {
  const [failed, setFailed] = useState(false);
  const intrinsic = getImageDimensions(src);
  const resolvedWidth = width ?? intrinsic.width;
  const resolvedHeight = height ?? intrinsic.height;

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#eef8fe] border border-[#c3e8fb] text-[#0a74b5] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Milk className="w-8 h-8 mb-2 stroke-[1.75]" aria-hidden="true" />
        <span className="text-xs font-semibold uppercase tracking-wider text-[#0d2433]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolveAssetUrl(src)}
      alt={alt}
      width={resolvedWidth}
      height={resolvedHeight}
      referrerPolicy="no-referrer"
      decoding={decoding}
      loading={loading}
      fetchPriority={fetchPriority}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

const STUDIO_CUTOUT_RE = /(removebg|design_b|LIMURU_FRESH_LOGO)/i;
const OPAQUE_PHOTO_EXT = /\.(jpe?g|webp)(\?.*)?$/i;

export const ProductStudioVisual = React.memo(function ProductStudioVisual({
  src,
  alt,
  className = '',
  imgClassName = '',
  glowColor,
  loading = 'lazy',
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  glowColor?: string;
  loading?: 'eager' | 'lazy';
}) {
  const whiteBg = isWhiteBackgroundAsset(src);
  const isPhotoAsset = OPAQUE_PHOTO_EXT.test(src) && !STUDIO_CUTOUT_RE.test(src);

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${className}`}
      style={{
        background:
          'radial-gradient(ellipse at 50% 38%, #ffffff 0%, #eef8fe 48%, #dcf0fc 82%, #cae8fa 100%)',
      }}
    >
      {glowColor && !isPhotoAsset && (
        <div
          className="pointer-events-none absolute left-1/2 top-[45%] -translate-x-1/2 -translate-y-1/2 w-[92%] h-[92%] rounded-full opacity-85"
          style={{
            background: `radial-gradient(circle, ${glowColor} 0%, ${glowColor} 18%, rgba(223,241,251,0) 68%)`,
          }}
          aria-hidden="true"
        />
      )}

      {!isPhotoAsset && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[28%] opacity-80"
          style={{
            background:
              'linear-gradient(180deg, rgba(223,241,251,0) 0%, rgba(195,232,251,0.5) 100%)',
          }}
          aria-hidden="true"
        />
      )}

      {!isPhotoAsset && (
        <div
          className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-[64%] h-4 rounded-full"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(13,36,51,0.28) 0%, rgba(10,116,181,0.14) 48%, transparent 74%)',
          }}
          aria-hidden="true"
        />
      )}

      {isPhotoAsset ? (
        <div className="product-tilt-pack relative z-10 w-[86%] h-[82%] rounded-xl overflow-hidden border border-[#c3e8fb] shadow-[0_14px_30px_-14px_rgba(13,36,51,0.28)] bg-[#eef8fe] transition-transform duration-300">
          <ResilientImage
            src={src}
            alt={alt}
            loading={loading}
            className={`w-full h-full object-cover object-center ${imgClassName}`}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(238,248,254,0) 58%, rgba(10,116,181,0.18) 100%)',
            }}
            aria-hidden="true"
          />
        </div>
      ) : (
        <ResilientImage
          src={src}
          alt={alt}
          loading={loading}
          className={`product-tilt-pack relative z-10 w-full h-full object-contain p-1 sm:p-1.5 scale-[1.08] brightness-[1.02] contrast-[1.04] saturate-[1.05] transition-transform duration-300 ${
            whiteBg
              ? 'mix-blend-multiply [mask-image:radial-gradient(ellipse_68%_84%_at_50%_50%,#000_64%,transparent_92%)]'
              : 'drop-shadow-[0_18px_28px_rgba(13,36,51,0.24)]'
          } ${imgClassName}`}
        />
      )}
    </div>
  );
});

export function CooperativeTrustMarksStrip({
  onSelectCertifications,
}: {
  onSelectCertifications?: () => void;
}) {
  const logoUrl = resolveAssetUrl(UPLOADED_ASSETS.logo);

  return (
    <section
      data-testid="cooperative-trust-marks"
      aria-label="Certified cooperative marks and brands"
      className="cv-section bg-[#eef8fe]/80 border-y border-[#c3e8fb] py-8 sm:py-10"
    >
      <div className="site-container space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
            Official Standards, Brands &amp; Farmer Ownership Marks
          </div>
          {onSelectCertifications && (
            <button
              type="button"
              onClick={onSelectCertifications}
              className="text-xs font-bold text-[#0a74b5] hover:text-[#0d2433] underline underline-offset-4 cursor-pointer self-start sm:self-auto"
            >
              Inspect Laboratory &amp; Regulatory Records →
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {/* 1. Official Limuru Fresh Co-op Wordmark */}
          <div className="bg-white rounded-xl border border-[#c3e8fb] p-3.5 flex items-center gap-3">
            <img
              src={logoUrl}
              alt="Limuru Fresh Official Logo"
              width={1844}
              height={1141}
              loading="lazy"
              decoding="async"
              className="h-9 w-auto object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#0d2433] leading-tight">
                Limuru Fresh
              </div>
              <div className="text-[11px] font-medium text-[#1b394d]">
                Co-op Milk Brand
              </div>
            </div>
          </div>

          {/* 2. KEBS Diamond Standardization Mark (S#11894) */}
          <div className="bg-white rounded-xl border border-[#c3e8fb] p-3.5 flex items-center gap-3">
            <svg
              width="38"
              height="38"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                d="M24 3L45 24L24 45L3 24L24 3Z"
                fill="#eef8fe"
                stroke="#0a74b5"
                strokeWidth="2.5"
              />
              <circle cx="24" cy="24" r="10.5" fill="#ffffff" stroke="#0d2433" strokeWidth="2" />
              <path
                d="M19.5 24.5L22.5 27.5L29 20.5"
                stroke="#0a74b5"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#0d2433] leading-tight">
                KEBS Mark
              </div>
              <div className="text-[11px] font-semibold text-[#0a74b5] tabular-nums">
                Permit S#11894
              </div>
            </div>
          </div>

          {/* 3. Kenya Dairy Board Shield Seal */}
          <div className="bg-white rounded-xl border border-[#c3e8fb] p-3.5 flex items-center gap-3">
            <svg
              width="38"
              height="38"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                d="M24 4L39 10.5V22.5C39 32.5 32.5 40 24 44C15.5 40 9 32.5 9 22.5V10.5L24 4Z"
                fill="#dff1fb"
                stroke="#0a74b5"
                strokeWidth="2.4"
              />
              <path
                d="M24 14C24 14 18.5 20.5 18.5 24.8C18.5 28.05 20.96 30.5 24 30.5C27.04 30.5 29.5 28.05 29.5 24.8C29.5 20.5 24 14 24 14Z"
                fill="#0d2433"
              />
            </svg>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#0d2433] leading-tight">
                Kenya Dairy Board
              </div>
              <div className="text-[11px] font-medium text-[#1b394d]">
                Licensed Processor
              </div>
            </div>
          </div>

          {/* 4. Relish Probiotic Yoghurt Seal */}
          <div className="bg-white rounded-xl border border-[#c3e8fb] p-3.5 flex items-center gap-3">
            <svg
              width="38"
              height="38"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <circle cx="24" cy="24" r="20" fill="#fff5f8" stroke="#e11d74" strokeWidth="2.2" />
              <circle cx="24" cy="24" r="13" fill="#ffffff" stroke="#0a74b5" strokeWidth="1.6" strokeDasharray="3 3" />
              <text
                x="24"
                y="27"
                textAnchor="middle"
                fill="#0d2433"
                fontSize="10"
                fontWeight="800"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                R+
              </text>
            </svg>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#0d2433] leading-tight">
                Relish Yoghurt
              </div>
              <div className="text-[11px] font-medium text-[#1b394d]">
                Live Probiotics
              </div>
            </div>
          </div>

          {/* 5. LIMDA Feeds Seal */}
          <div className="bg-white rounded-xl border border-[#c3e8fb] p-3.5 flex items-center gap-3">
            <svg
              width="38"
              height="38"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="4" y="4" width="40" height="40" rx="10" fill="#eef8fe" stroke="#16a34a" strokeWidth="2.2" />
              <path
                d="M15 31C19 20 28 15 34 15C33 23 28 31 15 31Z"
                fill="#16a34a"
                fillOpacity="0.2"
                stroke="#15803d"
                strokeWidth="2"
              />
            </svg>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#0d2433] leading-tight">
                LIMDA Feeds
              </div>
              <div className="text-[11px] font-medium text-[#1b394d]">
                Check-off Nutrition
              </div>
            </div>
          </div>

          {/* 6. Since 1962 Heritage Seal */}
          <div className="bg-white rounded-xl border border-[#c3e8fb] p-3.5 flex items-center gap-3">
            <svg
              width="38"
              height="38"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <circle cx="24" cy="24" r="20" fill="#0d2433" />
              <circle cx="24" cy="24" r="16" stroke="#8fd5f7" strokeWidth="1.5" />
              <text
                x="24"
                y="27"
                textAnchor="middle"
                fill="#8fd5f7"
                fontSize="10.5"
                fontWeight="800"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                1962
              </text>
            </svg>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#0d2433] leading-tight">
                Since 1962
              </div>
              <div className="text-[11px] font-medium text-[#1b394d]">
                11,850 Co-op Farms
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

