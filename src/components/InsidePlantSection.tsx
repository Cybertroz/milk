import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Clapperboard, Film, Pause, Play, Sparkles } from 'lucide-react';
import { ASSET_IMAGES } from '../content/dairyContent';
import type { PageRoute } from '../types/dairy';
import {
  HIGGSFIELD_CAMERA_MOTIONS,
  HIGGSFIELD_SCENES,
  type HiggsfieldMotionId,
} from '../utils/higgsfield';
import { buildApiHeaders, resolveApiUrl, resolveAssetUrl } from '../utils/wpConfig';
import { ResilientImage, isWhiteBackgroundAsset } from './BrandMark';

interface InsidePlantSectionProps {
  onNavigate?: (page: PageRoute) => void;
  active?: boolean;
}

const PLANT_CARDS = [
  {
    id: 'reception',
    step: '01 · Platform Intake',
    title: 'Lab Screening & Rapid Chilling',
    description:
      'Every milk tanker from village collection centres undergoes density, acidity, and butterfat laboratory verification before entering jacketed stainless silos.',
    image: ASSET_IMAGES.plantInspection,
    alt: 'Quality inspection inside Limuru Dairy milk reception and processing floor',
  },
  {
    id: 'pasteurization',
    step: '02 · Gentle Thermal Line',
    title: 'Automated ESL & Probiotic Culture',
    description:
      'Closed-loop plate pasteurizers and cultured fermentation vats preserve natural creamy nutrition for 90-day Limuru Fresh milk and live-culture Relish yoghurt.',
    image: ASSET_IMAGES.plantTanks,
    alt: 'Stainless steel fermentation and pasteurization tanks at Limuru Dairy',
  },
  {
    id: 'cip-piping',
    step: '03 · Clean-In-Place Assurance',
    title: 'Closed Sanitary Piping & Bottling',
    description:
      'Automated CIP valve manifolds sanitize stainless lines between production runs prior to aseptic ESL cartoning and chilled retail bottle sealing.',
    image: ASSET_IMAGES.plantPiping,
    alt: 'Sanitary stainless steel valve piping inside the Limuru Dairy plant',
  },
];

export function InsidePlantSection({
  onNavigate,
  active = true,
}: InsidePlantSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cardsVisible, setCardsVisible] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  // Higgsfield AI Cinema Studio interactive state
  const [stageMode, setStageMode] = useState<'plant-film' | 'cinema-scene'>('plant-film');
  const [selectedSceneId, setSelectedSceneId] = useState<string>(HIGGSFIELD_SCENES[0].id);
  const [selectedMotionId, setSelectedMotionId] = useState<HiggsfieldMotionId>(
    HIGGSFIELD_SCENES[0].defaultMotionId
  );
  const [cinemaPaused, setCinemaPaused] = useState(false);
  const [higgsfieldConfigured, setHiggsfieldConfigured] = useState(false);
  const [renderState, setRenderState] = useState<'idle' | 'submitting' | 'polling' | 'ready' | 'preview-only'>('idle');
  const [renderMessage, setRenderMessage] = useState('');
  const [generatedVideos, setGeneratedVideos] = useState<Record<string, string>>({});

  const activeScene =
    HIGGSFIELD_SCENES.find((s) => s.id === selectedSceneId) ?? HIGGSFIELD_SCENES[0];
  const activeMotion =
    HIGGSFIELD_CAMERA_MOTIONS.find((m) => m.id === selectedMotionId) ??
    HIGGSFIELD_CAMERA_MOTIONS[0];
  const activeClipKey = `${activeScene.id}:${activeMotion.id}`;
  const generatedVideoUrl = generatedVideos[activeClipKey] ?? '';

  // Check server capability for Higgsfield cloud rendering (boolean flag only)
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
        // Default safely to GPU Cinema Studio preview mode
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Staggered fade-in for the 3 plant cards when section enters viewport
  useEffect(() => {
    if (!active) return;
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setCardsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setCardsVisible(true);
            observer.disconnect();
          }
        });
      },
      { threshold: 0.05, rootMargin: '60px 0px' }
    );

    observer.observe(el);
    const fallbackTimer = window.setTimeout(() => {
      setCardsVisible(true);
    }, 500);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, [active]);

  // Quietly play video while visible in viewport and pause when scrolled away or page hidden
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (!active || (stageMode === 'cinema-scene' && !generatedVideoUrl)) {
      if (!videoEl.paused) {
        videoEl.pause();
      }
      setIsPlaying(false);
      return;
    }

    if (typeof IntersectionObserver === 'undefined') return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const syncPlay = () => {
      if (reducedMotion || !active) return;
      videoEl.muted = true;
      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      } else {
        setIsPlaying(!videoEl.paused);
      }
    };

    const syncPause = () => {
      if (!videoEl.paused) {
        videoEl.pause();
      }
      setIsPlaying(false);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.25) {
          syncPlay();
        } else {
          syncPause();
        }
      },
      { threshold: [0, 0.25, 0.5] }
    );

    observer.observe(videoEl);
    return () => {
      observer.disconnect();
      syncPause();
    };
  }, [active, stageMode, generatedVideoUrl]);

  // Clean up polling timers when component unmounts
  const pollTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
      }
    };
  }, []);

  const handleSelectScene = (sceneId: string) => {
    const found = HIGGSFIELD_SCENES.find((s) => s.id === sceneId);
    setSelectedSceneId(sceneId);
    if (found) {
      setSelectedMotionId(found.defaultMotionId);
    }
    setStageMode('cinema-scene');
    setCinemaPaused(false);
    setRenderMessage('');
    if (renderState === 'preview-only') {
      setRenderState('idle');
    }
  };

  const handleRenderWithHiggsfield = async () => {
    setStageMode('cinema-scene');
    setCinemaPaused(false);

    if (generatedVideoUrl) {
      setRenderState('ready');
      setRenderMessage('Playing rendered Higgsfield AI clip for this camera move.');
      return;
    }

    if (!higgsfieldConfigured) {
      setRenderState('preview-only');
      setRenderMessage(
        `Playing ${activeMotion.label} (${activeMotion.lens}) motion preview. Add HIGGSFIELD_API_KEY and HIGGSFIELD_API_SECRET in server secrets to render cloud MP4 reels.`
      );
      return;
    }

    setRenderState('submitting');
    setRenderMessage(`Submitting ${activeMotion.label} choreography to Higgsfield AI...`);

    try {
      const res = await fetch(resolveApiUrl('/api/creative/higgsfield/animate'), {
        method: 'POST',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          sceneId: activeScene.id,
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
          data.error ?? 'Using live Cinema Studio GPU preview right now.'
        );
        return;
      }

      const requestId = data.requestId;
      const clipKeySnapshot = activeClipKey;
      setRenderState('polling');
      setRenderMessage('Rendering cloud motion reel...');

      let attempts = 0;
      const pollStatus = async () => {
        attempts += 1;
        if (attempts > 36) {
          setRenderState('preview-only');
          setRenderMessage('Render queued longer than expected—showing interactive motion preview.');
          return;
        }
        try {
          const statusRes = await fetch(
            resolveApiUrl(`/api/creative/higgsfield/status/${encodeURIComponent(requestId)}`),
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
            setRenderMessage('Higgsfield AI video reel ready.');
            return;
          }

          if (statusData.status === 'failed' || statusData.status === 'nsfw') {
            setRenderState('preview-only');
            setRenderMessage('Could not finalize cloud render; showing live camera preview.');
            return;
          }

          pollTimerRef.current = window.setTimeout(() => {
            void pollStatus();
          }, 3000);
        } catch {
          setRenderState('preview-only');
          setRenderMessage('Connection interrupted during render; showing live camera preview.');
        }
      };

      pollTimerRef.current = window.setTimeout(() => {
        void pollStatus();
      }, 2500);
    } catch {
      setRenderState('preview-only');
      setRenderMessage('Showing interactive Cinema Studio GPU camera preview.');
    }
  };

  const activeVideoSrc =
    stageMode === 'cinema-scene' && generatedVideoUrl
      ? generatedVideoUrl
      : resolveAssetUrl('/assets/media/inside-our-plant.mp4');

  const isCutoutScene = isWhiteBackgroundAsset(activeScene.imagePath);

  return (
    <section
      ref={sectionRef}
      id="inside-our-plant"
      data-testid="inside-our-plant"
      className="py-12 sm:py-16 lg:py-22 bg-[#f4fafe] border-t border-[#c3e8fb]"
    >
      <div className="site-container">
        <div
          data-reveal="up"
          className="flex flex-col min-[861px]:flex-row min-[861px]:items-end justify-between gap-5 sm:gap-6 mb-8 sm:mb-12"
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#0a74b5]">
              Limuru Processing Facility · Maziwa House
            </div>
            <h2 className="heading-underline fluid-h2 font-bold tracking-tight text-[#0d2433] mt-1">
              Inside our plant
            </h2>
            <p className="text-sm sm:text-base text-[#0d2433]/75 mt-4 max-w-2xl">
              Step onto our sanitary stainless-steel processing floor—equipped with
              World Bank NARIGP-backed ESL packaging lines and directed Higgsfield AI
              cinema camera reels.
            </p>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('certifications')}
              className="btn-shine inline-flex items-center gap-2 bg-[#eef8fe] hover:bg-[#dff1fb] border border-[#c3e8fb] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#0d2433] transition-colors cursor-pointer self-start min-[861px]:self-auto shrink-0 rounded-xl"
            >
              <span>Inspect certifications</span>
              <ArrowRight className="w-4 h-4 text-[#0a74b5]" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="layout-split-6-6 gap-6 sm:gap-8 items-stretch">
          {/* Interactive Plant Video + Higgsfield AI Directed Camera Viewport */}
          <div className="flex flex-col" data-reveal="up">
            <div className="bg-white rounded-2xl border border-[#c3e8fb] p-3 sm:p-4 shadow-[0_22px_54px_-24px_rgba(13,36,51,0.16)] flex-1 flex flex-col justify-between gap-3.5">
              {/* Viewport Frame */}
              <div className="relative aspect-[16/10] rounded-xl bg-gradient-to-br from-[#e7f5fd] to-[#cfeafd] overflow-hidden border border-[#dff1fb]">
                {stageMode === 'plant-film' || generatedVideoUrl ? (
                  <video
                    ref={videoRef}
                    key={activeVideoSrc}
                    data-testid="inside-plant-video"
                    data-playing={isPlaying ? 'true' : 'false'}
                    src={activeVideoSrc}
                    poster={resolveAssetUrl(
                      stageMode === 'cinema-scene'
                        ? activeScene.imagePath
                        : ASSET_IMAGES.plantEquipment
                    )}
                    muted
                    playsInline
                    loop
                    preload="metadata"
                    aria-label="Walkthrough inside Limuru Dairy milk pasteurization and stainless packaging plant"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    data-testid="higgsfield-motion-stage"
                    className="w-full h-full flex items-center justify-center overflow-hidden"
                  >
                    <ResilientImage
                      key={`${activeScene.id}-${activeMotion.id}`}
                      src={activeScene.imagePath}
                      alt={activeScene.alt}
                      loading="eager"
                      className={`${
                        isCutoutScene
                          ? 'w-4/5 h-4/5 object-contain drop-shadow-[0_24px_34px_rgba(13,36,51,0.22)]'
                          : 'w-full h-full object-cover'
                      } ${activeMotion.cssClass} ${cinemaPaused ? 'cinema-is-paused' : ''}`}
                    />
                  </div>
                )}

                {/* Quiet Play/Pause button when previewing directed camera motion */}
                {stageMode === 'cinema-scene' && !generatedVideoUrl && (
                  <button
                    type="button"
                    onClick={() => setCinemaPaused((p) => !p)}
                    aria-label={cinemaPaused ? 'Resume camera motion' : 'Pause camera motion'}
                    className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-lg bg-[#0d2433]/85 hover:bg-[#0d2433] text-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider backdrop-blur-sm transition-colors cursor-pointer"
                  >
                    {cinemaPaused ? (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Play</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pause</span>
                      </>
                    )}
                  </button>
                )}

                {/* Subtle lens metadata caption bottom-left */}
                <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-[#0d2433]/80 backdrop-blur-sm px-3 py-1.5 text-white">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8fd5f7]">
                    {stageMode === 'plant-film'
                      ? 'Maziwa House Reel'
                      : `${activeMotion.label} · ${activeMotion.lens}`}
                  </div>
                  <div className="text-xs font-semibold leading-tight">
                    {stageMode === 'plant-film'
                      ? 'Pasteurization & ESL Packaging Hall'
                      : activeScene.label}
                  </div>
                </div>
              </div>

              {/* Directed Scene & Higgsfield Camera Controls */}
              <div className="space-y-2.5 pt-1 border-t border-[#eef8fe]">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Choose showcase film or scene">
                  <button
                    type="button"
                    aria-pressed={stageMode === 'plant-film'}
                    onClick={() => {
                      setStageMode('plant-film');
                      setRenderMessage('');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      stageMode === 'plant-film'
                        ? 'bg-[#0d2433] text-white'
                        : 'bg-[#eef8fe] text-[#0d2433]/80 hover:bg-[#dff1fb]'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Plant Reel</span>
                  </button>

                  {HIGGSFIELD_SCENES.map((scene) => {
                    const isSelected =
                      stageMode === 'cinema-scene' && activeScene.id === scene.id;
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleSelectScene(scene.id)}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          isSelected
                            ? 'bg-[#0a74b5] text-white'
                            : 'bg-[#eef8fe] text-[#0d2433]/80 hover:bg-[#dff1fb]'
                        }`}
                      >
                        {scene.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#f4fafe] rounded-xl p-2.5 border border-[#dff1fb]">
                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="group"
                    aria-label="Higgsfield AI camera motion presets"
                  >
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#0a74b5] mr-1">
                      <Clapperboard className="w-3.5 h-3.5" aria-hidden="true" />
                      Camera
                    </span>
                    {HIGGSFIELD_CAMERA_MOTIONS.map((motion) => {
                      const activePreset =
                        stageMode === 'cinema-scene' && activeMotion.id === motion.id;
                      return (
                        <button
                          key={motion.id}
                          type="button"
                          aria-pressed={activePreset}
                          onClick={() => {
                            setStageMode('cinema-scene');
                            setSelectedMotionId(motion.id);
                            setCinemaPaused(false);
                            setRenderMessage('');
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                            activePreset
                              ? 'bg-[#0d2433] text-white'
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
                    data-testid="higgsfield-animate-btn"
                    disabled={renderState === 'submitting' || renderState === 'polling'}
                    onClick={handleRenderWithHiggsfield}
                    className="btn-shine inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0d2433] hover:bg-[#0a74b5] disabled:opacity-60 text-white px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#8fd5f7]" aria-hidden="true" />
                    <span>
                      {renderState === 'submitting' || renderState === 'polling'
                        ? 'Animating...'
                        : higgsfieldConfigured
                        ? 'Generate Higgsfield Clip'
                        : 'Preview Camera Motion'}
                    </span>
                  </button>
                </div>

                {renderMessage && (
                  <p className="text-xs text-[#0d2433]/75 px-1" role="status">
                    {renderMessage}
                  </p>
                )}

                <div className="px-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[#0d2433]/70">
                  <span className="font-semibold text-[#0d2433]">
                    {stageMode === 'cinema-scene'
                      ? activeMotion.description
                      : 'Pasteurization, Fermentation & ESL Cartoning Hall'}
                  </span>
                  <span className="font-bold uppercase tracking-[0.14em] text-[#0a74b5] text-[11px]">
                    KEBS · Kenya Dairy Board
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Three Plant Cards Fading In Turn-by-Turn */}
          <div className="flex flex-col justify-between gap-3.5 sm:gap-4">
            {PLANT_CARDS.map((card, idx) => (
              <article
                key={card.id}
                data-testid={`inside-plant-card-${idx + 1}`}
                className={`bg-white rounded-2xl border border-[#c3e8fb] p-3.5 sm:p-5 flex items-center gap-3 sm:gap-4 shadow-[0_12px_32px_-22px_rgba(13,36,51,0.16)] transition-all duration-700 ease-out hover:-translate-y-0.5 hover:border-[#27a8ec] ${
                  cardsVisible
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-6'
                }`}
                style={{ transitionDelay: `${idx * 170}ms` }}
              >
                <div className="w-20 h-20 sm:w-28 sm:h-24 rounded-xl shrink-0 overflow-hidden border border-[#c3e8fb] bg-[#eef8fe]">
                  <ResilientImage
                    src={card.image}
                    alt={card.alt}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                    {card.step}
                  </div>
                  <h3 className="text-base font-bold text-[#0d2433] mt-0.5">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#0d2433]/75 mt-1 leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
