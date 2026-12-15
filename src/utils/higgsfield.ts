export type HiggsfieldMotionId =
  | 'dolly-in'
  | 'orbital-arc'
  | 'crane-sweep'
  | 'macro-tilt';

export interface HiggsfieldCameraMotion {
  id: HiggsfieldMotionId;
  label: string;
  lens: string;
  cssClass: string;
  prompt: string;
  description: string;
}

export interface HiggsfieldSceneAsset {
  id: string;
  label: string;
  location: string;
  imagePath: string;
  alt: string;
  defaultMotionId: HiggsfieldMotionId;
}

export interface HiggsfieldConfig {
  apiKey: string;
  apiSecret: string;
  baseUrl: string;
  isConfigured: boolean;
}

export const HIGGSFIELD_CAMERA_MOTIONS: HiggsfieldCameraMotion[] = [
  {
    id: 'dolly-in',
    label: 'Dolly Push',
    lens: '50mm Prime',
    cssClass: 'cinema-preset-dolly',
    prompt:
      'Smooth cinema dolly push-in towards crisp Limuru Dairy scene with natural highland daylight highlights and steady architectural depth.',
    description: 'Steady forward track drawing focus into stainless dairy craft.',
  },
  {
    id: 'orbital-arc',
    label: 'Orbital Arc',
    lens: '35mm Anamorphic',
    cssClass: 'cinema-preset-orbit',
    prompt:
      'Graceful 360-degree orbital camera arc around the dairy subject with clean studio specular reflections and silky parallax.',
    description: 'Curved studio orbit revealing pack contours and gloss reflections.',
  },
  {
    id: 'crane-sweep',
    label: 'Crane Sweep',
    lens: '24mm Wide',
    cssClass: 'cinema-preset-crane',
    prompt:
      'Elevated cinema crane tilt-up across Limuru Dairy operations and Kiambu highlands greenery with composed horizontal glide.',
    description: 'Rising architectural crane glide capturing full cooperative scale.',
  },
  {
    id: 'macro-tilt',
    label: 'Macro Drift',
    lens: '85mm Macro',
    cssClass: 'cinema-preset-macro',
    prompt:
      'Intimate macro handheld drift highlighting chilled condensation, velvety Relish yoghurt texture, and crisp print detail.',
    description: 'Close tactile lens float tuned for chilled texture and branding.',
  },
];

export const HIGGSFIELD_SCENES: HiggsfieldSceneAsset[] = [
  {
    id: 'esl-pasteurization',
    label: 'Stainless Pasteurizers',
    location: 'Processing Hall · Maziwa House',
    imagePath: '/assets/aistudio/IMG_5759_37aab0de.webp',
    alt: 'Stainless steel pasteurization silos inside Limuru Dairy plant',
    defaultMotionId: 'dolly-in',
  },
  {
    id: 'relish-strawberry',
    label: 'Relish Strawberry 500ml',
    location: 'Chilled Studio Edition',
    imagePath: '/assets/aistudio/500_straw-removebg-preview__1__9f36e748.webp',
    alt: 'Relish Strawberry cultured yoghurt 500ml studio bottle',
    defaultMotionId: 'orbital-arc',
  },
  {
    id: 'maziwa-dawn',
    label: 'Maziwa House HQ',
    location: 'Limuru Town · Since 1962',
    imagePath: '/assets/aistudio/Maziwa_hse_555665bd.webp',
    alt: 'Maziwa House headquarters of Limuru Dairy Farmers Co-operative Society',
    defaultMotionId: 'crane-sweep',
  },
  {
    id: 'collection-tank',
    label: 'Village Chilling Centre',
    location: 'Kiambu Collection Network',
    imagePath: '/assets/aistudio/IMG_4751_6b954f0d.webp',
    alt: 'Morning milk intake beside stainless steel cooling tank in Limuru',
    defaultMotionId: 'macro-tilt',
  },
  {
    id: 'limuru-esl-cartons',
    label: '90-Day Long Life Line',
    location: 'Boxed & Sealed Dispatch',
    imagePath: '/assets/aistudio/milk_cartons_f9659651.webp',
    alt: 'Boxes of Limuru Fresh 90-day long life milk cartons ready for dispatch',
    defaultMotionId: 'dolly-in',
  },
];

export const HIGGSFIELD_TOUR_SCENES: HiggsfieldSceneAsset[] = [
  {
    id: 'relish-strawberry',
    label: 'Relish Strawberry 500ml',
    location: 'Chilled Studio Edition',
    imagePath: '/assets/aistudio/500_straw-removebg-preview__1__9f36e748.webp',
    alt: 'Relish Strawberry cultured yoghurt 500ml studio bottle',
    defaultMotionId: 'orbital-arc',
  },
  {
    id: 'relish-vanilla',
    label: 'Relish Vanilla 500ml',
    location: 'Cultured Probiotic Yoghurt',
    imagePath: '/assets/aistudio/500-removebg-preview__5__bfe74132.webp',
    alt: 'Relish Vanilla cultured yoghurt 500ml studio bottle',
    defaultMotionId: 'dolly-in',
  },
  {
    id: 'relish-lemon-biscuit',
    label: 'Relish Lemon Biscuit 500ml',
    location: 'Signature Dessert Yoghurt',
    imagePath: '/assets/aistudio/lemon_design_b_0ba95b62.webp',
    alt: 'Relish Lemon Biscuit yoghurt 500ml studio bottle',
    defaultMotionId: 'macro-tilt',
  },
  {
    id: 'relish-passion',
    label: 'Relish Passion 500ml',
    location: 'Tropical Fruit Blend',
    imagePath: '/assets/aistudio/passion_design_b_4ff26a5f.webp',
    alt: 'Relish Passion fruit cultured yoghurt 500ml studio bottle',
    defaultMotionId: 'orbital-arc',
  },
  {
    id: 'limuru-fresh-milk',
    label: 'Limuru Fresh Long Life 500ml',
    location: '90-Day Shelf-Stable Whole Milk',
    imagePath: '/assets/aistudio/maziwa-1__2_-removebg-preview__5__ef5427d8.webp',
    alt: 'Limuru Fresh 90-day Long Life Milk 500ml pack',
    defaultMotionId: 'crane-sweep',
  },
];

const ALLOWED_MOTION_MAP = new Map<string, HiggsfieldCameraMotion>(
  HIGGSFIELD_CAMERA_MOTIONS.map((m) => [m.id, m])
);

const ALLOWED_SCENE_MAP = new Map<string, HiggsfieldSceneAsset>(
  [...HIGGSFIELD_SCENES, ...HIGGSFIELD_TOUR_SCENES].map((s) => [s.id, s])
);

export function resolveHiggsfieldConfig(
  env: Record<string, string | undefined> = process.env
): HiggsfieldConfig {
  const apiKey = (env.HIGGSFIELD_API_KEY ?? '').trim();
  const apiSecret = (env.HIGGSFIELD_API_SECRET ?? '').trim();
  return {
    apiKey,
    apiSecret,
    baseUrl: 'https://api.higgsfield.ai',
    isConfigured: Boolean(apiKey && apiSecret),
  };
}

export function resolveSafeHiggsfieldRequest(options: {
  sceneId: unknown;
  motionId: unknown;
  publicOrigin: string;
}):
  | {
      ok: true;
      scene: HiggsfieldSceneAsset;
      motion: HiggsfieldCameraMotion;
      imageUrl: string;
      prompt: string;
    }
  | { ok: false; error: string } {
  const sceneId = typeof options.sceneId === 'string' ? options.sceneId.trim() : '';
  const motionId =
    typeof options.motionId === 'string' ? options.motionId.trim() : '';

  const scene = ALLOWED_SCENE_MAP.get(sceneId);
  if (!scene) {
    return { ok: false, error: 'Please choose a valid Limuru Dairy scene.' };
  }

  const motion = ALLOWED_MOTION_MAP.get(motionId);
  if (!motion) {
    return { ok: false, error: 'Please choose a valid camera motion preset.' };
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(options.publicOrigin);
  } catch {
    return {
      ok: false,
      error: 'A valid public application URL (APP_URL) is required for cloud rendering.',
    };
  }

  if (parsedOrigin.protocol !== 'https:' && parsedOrigin.protocol !== 'http:') {
    return { ok: false, error: 'Unsupported public origin protocol.' };
  }

  const imageUrl = new URL(scene.imagePath, parsedOrigin).toString();
  const prompt = `${motion.prompt} Subject: ${scene.label} (${scene.location}) for Limuru Dairy Farmers Co-operative Society.`;

  return {
    ok: true,
    scene,
    motion,
    imageUrl,
    prompt,
  };
}

const TRUSTED_HIGGSFIELD_MEDIA_HOSTS = [
  '.higgsfield.ai',
  '.higgsfield.com',
  '.cloudfront.net',
];

export function extractSafeHiggsfieldVideoUrl(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as {
    video?: { url?: unknown };
    output?: { url?: unknown } | unknown;
    results?: Array<{ url?: unknown; video_url?: unknown }>;
  };

  const candidates: unknown[] = [
    obj.video?.url,
    typeof obj.output === 'object' && obj.output !== null
      ? (obj.output as { url?: unknown }).url
      : obj.output,
    Array.isArray(obj.results) ? obj.results[0]?.url : undefined,
    Array.isArray(obj.results) ? obj.results[0]?.video_url : undefined,
  ];

  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue;
    const trimmed = candidate.trim();
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') continue;
      const host = parsed.hostname.toLowerCase();
      if (
        TRUSTED_HIGGSFIELD_MEDIA_HOSTS.some(
          (suffix) => host === suffix.slice(1) || host.endsWith(suffix)
        )
      ) {
        return parsed.toString();
      }
    } catch {
      continue;
    }
  }
  return null;
}
