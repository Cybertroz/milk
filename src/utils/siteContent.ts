import {
  ASSET_IMAGES,
  GALLERY_ITEMS,
  MANAGERS_MESSAGE,
  MEDIA_ARTICLES,
  MISSION_STATEMENT,
  VISION_STATEMENT,
} from '../content/dairyContent.ts';
import type {
  CmsGalleryItem,
  CmsMediaArticle,
  CmsModuleLayout,
  CmsModulePlacement,
  CmsPageTarget,
  CmsUploadedImage,
  CustomPageModule,
  PageRoute,
  SiteEditableContent,
} from '../types/dairy.ts';
import { sanitizeTextInput } from './security.ts';

const ALLOWED_CMS_PAGES = new Set<CmsPageTarget>([
  'home',
  'about',
  'shop',
  'farmer-services',
  'certifications',
  'gallery',
  'media',
]);

const ALLOWED_ROUTES = new Set<PageRoute>([
  'home',
  'about',
  'shop',
  'farmer-services',
  'certifications',
  'gallery',
  'media',
  'admin',
]);

const ALLOWED_LAYOUTS = new Set<CmsModuleLayout>([
  'feature-split',
  'banner-callout',
  'spotlight-card',
]);

const ALLOWED_PLACEMENTS = new Set<CmsModulePlacement>(['top', 'bottom']);

export const COOP_STOCK_IMAGE_LIBRARY: Array<{ label: string; url: string }> = [
  { label: 'General Manager Portrait (Veronica Gichane)', url: ASSET_IMAGES.managerPortrait },
  { label: 'Maziwa House Cooperative HQ', url: ASSET_IMAGES.maziwaHouse },
  { label: 'Processing Plant Reception', url: ASSET_IMAGES.plantReception },
  { label: '134M ESL Milk Cartons Dispatch', url: ASSET_IMAGES.milkCartons },
  { label: 'Limuru Chilled Fleet Van', url: ASSET_IMAGES.maziwaFleet },
  { label: 'Cold-Chain Milk Silos & Tanks', url: ASSET_IMAGES.plantTanks },
  { label: 'Tigoni Chilling Centre Tank', url: ASSET_IMAGES.coolingCentre },
  { label: 'Village Digital Milk Weighing', url: ASSET_IMAGES.digitalScale },
  { label: 'Veterinary Herd Care', url: ASSET_IMAGES.scrollingVet },
  { label: 'LIMDA Feeds Lineup', url: ASSET_IMAGES.limdaFeeds },
  { label: 'World Bank NARIGP Group', url: ASSET_IMAGES.ushirikaGroup },
  { label: 'Deputy President Stage Handshake', url: ASSET_IMAGES.stageHandshake },
  { label: 'Hero Product Lineup Poster', url: '/assets/aistudio/hero_lineup_poster.webp' },
  { label: 'Relish Strawberry 1L Bottle', url: ASSET_IMAGES.strawberry1L },
  { label: 'Limuru Fresh Lala Plain 1L', url: ASSET_IMAGES.lalaPlain1L },
  { label: 'Limuru Fresh Long Life 500ml', url: ASSET_IMAGES.longLifeMilk },
];

export function sanitizeCmsImageUrl(value: unknown, fallback = ''): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(raw) || raw.includes('..')) {
    return fallback;
  }
  if (raw.startsWith('/assets/') || raw.startsWith('/api/uploads/')) {
    return raw.slice(0, 320);
  }
  if (/^https:\/\/[a-zA-Z0-9.-]+/.test(raw)) {
    return raw.slice(0, 480);
  }
  return fallback;
}

export function createDefaultSiteContent(): SiteEditableContent {
  return {
    version: 1,
    updatedAt: '',
    home: {
      farmersLabel: 'Farmer Owners',
      farmersTarget: 11850,
      shelfLifeLabel: 'Fresh Shelf Life',
      shelfLifeValue: '90 Days Pure',
      trustItems: [
        {
          title: 'Free delivery ≥ KES 1,500',
          body: 'Bundles and crates ship free across Limuru, Kiambu & Nairobi.',
        },
        {
          title: 'KEBS & Dairy Board Certified',
          body: '90-day long life milk needs no preservatives; yoghurts travel chilled below 4°C.',
        },
        {
          title: 'M-Pesa Pay to Till & Cash',
          body: 'Automated Buy Goods Till prompt, WhatsApp basket, or pay on delivery.',
        },
        {
          title: 'Call 020-2010611',
          body: 'Or WhatsApp 0713-833814 for household or school orders.',
        },
      ],
      shopEyebrow: 'Shop Direct from Maziwa House',
      shopHeading: 'Fresh Cultured Yoghurt & 90-Day Highland Milk',
      shopDescription:
        'Sealed in sterile packs for 90-day pantry milk with no preservatives, or kept chilled below 4°C for live-culture Relish yoghurts. Choose a pack size below or pick a flavour to order.',
      newsletterHeading: 'Join our journey',
      newsletterDescription:
        'Receive seasonal Relish flavour launches, cooperative farmer updates, and Kiambu & Nairobi stockist news.',
    },
    about: {
      intro:
        'Limuru Dairy Farmers’ Co-operative Society is wholly owned by smallholder farmer members across the lush Limuru and Kiambu highlands—uniting 11,850 dedicated households to deliver pure Kenyan dairy while maximizing returns back to the farm.',
      managerEyebrow: MANAGERS_MESSAGE.eyebrow,
      managerName: MANAGERS_MESSAGE.name,
      managerHeading: MANAGERS_MESSAGE.heading,
      managerQuote: MANAGERS_MESSAGE.quote,
      managerParagraphs: [...MANAGERS_MESSAGE.paragraphs],
      managerRole: MANAGERS_MESSAGE.role,
      managerImage: MANAGERS_MESSAGE.image,
      managerImageAlt: MANAGERS_MESSAGE.imageAlt,
      managerCaption: MANAGERS_MESSAGE.caption,
      whoWeAreHeading: 'Who we are',
      whoWeAreParagraphs: [
        'Registered as a farmer-owned dairy cooperative in 1962, Limuru Dairy serves as the vital link between Kiambu County’s smallholder dairy farmers and families across Kenya.',
        'With 11,850 active member farmers, our society collects, chills, tests, pasteurizes, and packages fresh milk and cultured Relish yoghurt daily—ensuring transparent farm-gate payouts, veterinary stewardship, and affordable quality nutrition.',
      ],
      whoWeAreImage1: ASSET_IMAGES.maziwaHouse,
      whoWeAreImage1Caption: 'Maziwa House · Cooperative HQ, Limuru Town',
      whoWeAreImage2: ASSET_IMAGES.plantReception,
      whoWeAreImage2Caption: 'Processing Plant Reception · Limuru Dairy Farmers Coop Operations',
      visionStatement: VISION_STATEMENT.statement,
      missionStatement: MISSION_STATEMENT.statement,
    },
    footer: {
      summary:
        'Limuru Dairy Farmers’ Co-operative Society Ltd. Wholly owned by 11,850 smallholder dairy farmers in Kiambu County since 1962.',
      addressLine1: 'Maziwa House, 4th Floor',
      addressLine2: 'P.O. Box 8-00217, Limuru',
      addressLine3: 'Kiambu County, Kenya',
      phoneLabel: '020-2010611',
      cellLabel: '0713-833814',
      emailPrimary: 'limurudairy@gmail.com',
      emailSecondary: 'info@limurudairy.co.ke',
      websiteLabel: 'www.limurudairy.co.ke',
    },
    galleryItems: GALLERY_ITEMS.map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      image: item.image,
      caption: item.caption,
      visible: true,
      isCustom: false,
    })),
    mediaArticles: MEDIA_ARTICLES.map((item) => ({
      id: item.id,
      date: item.date,
      category: item.category,
      title: item.title,
      summary: item.summary,
      body: [...item.body],
      image: item.image,
      visible: true,
      isCustom: false,
    })),
    customModules: [],
    uploadedImages: [],
  };
}

export function sanitizeSiteContentInput(
  raw: unknown,
  actor?: string
): SiteEditableContent {
  const defaults = createDefaultSiteContent();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return defaults;
  }
  const src = raw as Partial<SiteEditableContent>;

  const rawHome = (src.home && typeof src.home === 'object' ? src.home : {}) as Partial<
    SiteEditableContent['home']
  >;
  const farmersTargetNum = Number(rawHome.farmersTarget);
  const sanitizedTrustItems = defaults.home.trustItems.map((defItem, idx) => {
    const incoming = Array.isArray(rawHome.trustItems) ? rawHome.trustItems[idx] : undefined;
    return {
      title:
        sanitizeTextInput(incoming?.title, 100) || defItem.title,
      body:
        sanitizeTextInput(incoming?.body, 220) || defItem.body,
    };
  });

  const rawAbout = (src.about && typeof src.about === 'object' ? src.about : {}) as Partial<
    SiteEditableContent['about']
  >;
  const sanitizedManagerParagraphs = (
    Array.isArray(rawAbout.managerParagraphs) && rawAbout.managerParagraphs.length > 0
      ? rawAbout.managerParagraphs.slice(0, 6)
      : defaults.about.managerParagraphs
  )
    .map((p) => sanitizeTextInput(p, 800))
    .filter(Boolean);

  const sanitizedWhoParagraphs = (
    Array.isArray(rawAbout.whoWeAreParagraphs) && rawAbout.whoWeAreParagraphs.length > 0
      ? rawAbout.whoWeAreParagraphs.slice(0, 6)
      : defaults.about.whoWeAreParagraphs
  )
    .map((p) => sanitizeTextInput(p, 800))
    .filter(Boolean);

  const rawFooter = (src.footer && typeof src.footer === 'object' ? src.footer : {}) as Partial<
    SiteEditableContent['footer']
  >;

  const sanitizeGalleryItem = (
    item: Partial<CmsGalleryItem>,
    fallback?: CmsGalleryItem
  ): CmsGalleryItem | null => {
    const id = sanitizeTextInput(item.id, 64) || fallback?.id || '';
    const title = sanitizeTextInput(item.title, 140) || fallback?.title || '';
    const image = sanitizeCmsImageUrl(item.image, fallback?.image || '');
    if (!id || !title || !image) return null;
    return {
      id,
      title,
      category:
        sanitizeTextInput(item.category, 60) || fallback?.category || 'Cooperative Events',
      image,
      caption: sanitizeTextInput(item.caption, 320) || fallback?.caption || '',
      visible: item.visible !== false,
      isCustom: Boolean(item.isCustom ?? fallback?.isCustom),
    };
  };

  let nextGallery = defaults.galleryItems;
  if (Array.isArray(src.galleryItems) && src.galleryItems.length > 0) {
    const incomingById = new Map<string, Partial<CmsGalleryItem>>();
    const customEntries: CmsGalleryItem[] = [];
    for (const rawItem of src.galleryItems.slice(0, 120)) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const itemId = sanitizeTextInput(rawItem.id, 64);
      if (!itemId) continue;
      if (rawItem.isCustom) {
        const cleanCustom = sanitizeGalleryItem({ ...rawItem, isCustom: true });
        if (cleanCustom) customEntries.push(cleanCustom);
      } else {
        incomingById.set(itemId, rawItem);
      }
    }
    const mergedBuiltIns = defaults.galleryItems.map((defItem) => {
      const override = incomingById.get(defItem.id);
      return (override && sanitizeGalleryItem(override, defItem)) || defItem;
    });
    nextGallery = [...customEntries, ...mergedBuiltIns];
  }

  const sanitizeMediaArticle = (
    item: Partial<CmsMediaArticle>,
    fallback?: CmsMediaArticle
  ): CmsMediaArticle | null => {
    const id = sanitizeTextInput(item.id, 64) || fallback?.id || '';
    const title = sanitizeTextInput(item.title, 180) || fallback?.title || '';
    const image = sanitizeCmsImageUrl(item.image, fallback?.image || '');
    if (!id || !title || !image) return null;
    const bodyList = (
      Array.isArray(item.body) && item.body.length > 0
        ? item.body.slice(0, 10)
        : fallback?.body ?? []
    )
      .map((p) => sanitizeTextInput(p, 1200))
      .filter(Boolean);
    return {
      id,
      date: sanitizeTextInput(item.date, 60) || fallback?.date || 'Today',
      category:
        sanitizeTextInput(item.category, 60) || fallback?.category || 'Cooperative News',
      title,
      summary: sanitizeTextInput(item.summary, 360) || fallback?.summary || '',
      body: bodyList.length > 0 ? bodyList : ['Updated by Limuru Dairy Communications Desk.'],
      image,
      visible: item.visible !== false,
      isCustom: Boolean(item.isCustom ?? fallback?.isCustom),
    };
  };

  let nextMedia = defaults.mediaArticles;
  if (Array.isArray(src.mediaArticles) && src.mediaArticles.length > 0) {
    const incomingById = new Map<string, Partial<CmsMediaArticle>>();
    const customArticles: CmsMediaArticle[] = [];
    for (const rawItem of src.mediaArticles.slice(0, 40)) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const itemId = sanitizeTextInput(rawItem.id, 64);
      if (!itemId) continue;
      if (rawItem.isCustom) {
        const cleanCustom = sanitizeMediaArticle({ ...rawItem, isCustom: true });
        if (cleanCustom) customArticles.push(cleanCustom);
      } else {
        incomingById.set(itemId, rawItem);
      }
    }
    const mergedBuiltIns = defaults.mediaArticles.map((defItem) => {
      const override = incomingById.get(defItem.id);
      return (override && sanitizeMediaArticle(override, defItem)) || defItem;
    });
    nextMedia = [...customArticles, ...mergedBuiltIns];
  }

  const nextModules: CustomPageModule[] = [];
  if (Array.isArray(src.customModules)) {
    src.customModules.slice(0, 40).forEach((mod, idx) => {
      if (!mod || typeof mod !== 'object') return;
      const id = sanitizeTextInput(mod.id, 64);
      const title = sanitizeTextInput(mod.title, 140);
      const body = sanitizeTextInput(mod.body, 1500);
      const page = ALLOWED_CMS_PAGES.has(mod.page as CmsPageTarget)
        ? (mod.page as CmsPageTarget)
        : 'home';
      const layout = ALLOWED_LAYOUTS.has(mod.layout as CmsModuleLayout)
        ? (mod.layout as CmsModuleLayout)
        : 'feature-split';
      const placement = ALLOWED_PLACEMENTS.has(mod.placement as CmsModulePlacement)
        ? (mod.placement as CmsModulePlacement)
        : 'bottom';
      const ctaRoute = ALLOWED_ROUTES.has(mod.ctaRoute as PageRoute)
        ? (mod.ctaRoute as PageRoute)
        : undefined;
      if (!id || !title || !body) return;
      nextModules.push({
        id,
        page,
        placement,
        layout,
        eyebrow: sanitizeTextInput(mod.eyebrow, 80) || 'Cooperative Highlight',
        title,
        body,
        image: sanitizeCmsImageUrl(mod.image, '') || undefined,
        imageCaption: sanitizeTextInput(mod.imageCaption, 140) || undefined,
        ctaLabel: sanitizeTextInput(mod.ctaLabel, 60) || undefined,
        ctaRoute,
        visible: mod.visible !== false,
        order: Number.isFinite(Number(mod.order)) ? Number(mod.order) : idx,
      });
    });
    nextModules.sort((a, b) => a.order - b.order);
  }

  const nextUploads: CmsUploadedImage[] = [];
  if (Array.isArray(src.uploadedImages)) {
    for (const img of src.uploadedImages.slice(0, 80)) {
      if (!img || typeof img !== 'object') continue;
      const id = sanitizeTextInput(img.id, 64);
      const url = sanitizeCmsImageUrl(img.url, '');
      const label = sanitizeTextInput(img.label, 120) || 'Uploaded photo';
      if (!id || !url) continue;
      nextUploads.push({
        id,
        url,
        label,
        uploadedAt: sanitizeTextInput(img.uploadedAt, 64) || new Date().toISOString(),
      });
    }
  }

  return {
    version: Math.max(1, Math.floor(Number(src.version) || 1)),
    updatedAt: new Date().toISOString(),
    updatedBy: actor ? sanitizeTextInput(actor, 120) : defaults.updatedBy,
    home: {
      farmersLabel: sanitizeTextInput(rawHome.farmersLabel, 60) || defaults.home.farmersLabel,
      farmersTarget:
        Number.isFinite(farmersTargetNum) && farmersTargetNum >= 100 && farmersTargetNum <= 9999999
          ? Math.round(farmersTargetNum)
          : defaults.home.farmersTarget,
      shelfLifeLabel: sanitizeTextInput(rawHome.shelfLifeLabel, 60) || defaults.home.shelfLifeLabel,
      shelfLifeValue: sanitizeTextInput(rawHome.shelfLifeValue, 60) || defaults.home.shelfLifeValue,
      trustItems: sanitizedTrustItems,
      shopEyebrow: sanitizeTextInput(rawHome.shopEyebrow, 80) || defaults.home.shopEyebrow,
      shopHeading: sanitizeTextInput(rawHome.shopHeading, 140) || defaults.home.shopHeading,
      shopDescription:
        sanitizeTextInput(rawHome.shopDescription, 420) || defaults.home.shopDescription,
      newsletterHeading:
        sanitizeTextInput(rawHome.newsletterHeading, 100) || defaults.home.newsletterHeading,
      newsletterDescription:
        sanitizeTextInput(rawHome.newsletterDescription, 280) ||
        defaults.home.newsletterDescription,
    },
    about: {
      intro: sanitizeTextInput(rawAbout.intro, 600) || defaults.about.intro,
      managerEyebrow:
        sanitizeTextInput(rawAbout.managerEyebrow, 80) || defaults.about.managerEyebrow,
      managerName: sanitizeTextInput(rawAbout.managerName, 100) || defaults.about.managerName,
      managerHeading:
        sanitizeTextInput(rawAbout.managerHeading, 120) || defaults.about.managerHeading,
      managerQuote: sanitizeTextInput(rawAbout.managerQuote, 500) || defaults.about.managerQuote,
      managerParagraphs:
        sanitizedManagerParagraphs.length > 0
          ? sanitizedManagerParagraphs
          : defaults.about.managerParagraphs,
      managerRole: sanitizeTextInput(rawAbout.managerRole, 120) || defaults.about.managerRole,
      managerImage: sanitizeCmsImageUrl(rawAbout.managerImage, defaults.about.managerImage),
      managerImageAlt:
        sanitizeTextInput(rawAbout.managerImageAlt, 160) || defaults.about.managerImageAlt,
      managerCaption:
        sanitizeTextInput(rawAbout.managerCaption, 140) || defaults.about.managerCaption,
      whoWeAreHeading:
        sanitizeTextInput(rawAbout.whoWeAreHeading, 100) || defaults.about.whoWeAreHeading,
      whoWeAreParagraphs:
        sanitizedWhoParagraphs.length > 0
          ? sanitizedWhoParagraphs
          : defaults.about.whoWeAreParagraphs,
      whoWeAreImage1: sanitizeCmsImageUrl(
        rawAbout.whoWeAreImage1,
        defaults.about.whoWeAreImage1
      ),
      whoWeAreImage1Caption:
        sanitizeTextInput(rawAbout.whoWeAreImage1Caption, 140) ||
        defaults.about.whoWeAreImage1Caption,
      whoWeAreImage2: sanitizeCmsImageUrl(
        rawAbout.whoWeAreImage2,
        defaults.about.whoWeAreImage2
      ),
      whoWeAreImage2Caption:
        sanitizeTextInput(rawAbout.whoWeAreImage2Caption, 140) ||
        defaults.about.whoWeAreImage2Caption,
      visionStatement:
        sanitizeTextInput(rawAbout.visionStatement, 260) || defaults.about.visionStatement,
      missionStatement:
        sanitizeTextInput(rawAbout.missionStatement, 420) || defaults.about.missionStatement,
    },
    footer: {
      summary: sanitizeTextInput(rawFooter.summary, 280) || defaults.footer.summary,
      addressLine1: sanitizeTextInput(rawFooter.addressLine1, 80) || defaults.footer.addressLine1,
      addressLine2: sanitizeTextInput(rawFooter.addressLine2, 80) || defaults.footer.addressLine2,
      addressLine3: sanitizeTextInput(rawFooter.addressLine3, 80) || defaults.footer.addressLine3,
      phoneLabel: sanitizeTextInput(rawFooter.phoneLabel, 40) || defaults.footer.phoneLabel,
      cellLabel: sanitizeTextInput(rawFooter.cellLabel, 40) || defaults.footer.cellLabel,
      emailPrimary: sanitizeTextInput(rawFooter.emailPrimary, 100) || defaults.footer.emailPrimary,
      emailSecondary:
        sanitizeTextInput(rawFooter.emailSecondary, 100) || defaults.footer.emailSecondary,
      websiteLabel: sanitizeTextInput(rawFooter.websiteLabel, 100) || defaults.footer.websiteLabel,
    },
    galleryItems: nextGallery,
    mediaArticles: nextMedia,
    customModules: nextModules,
    uploadedImages: nextUploads,
  };
}

function matchesImageMagicBytes(ext: string, buffer: Buffer): boolean {
  if (ext === 'png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (ext === 'jpg') {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }
  if (ext === 'gif') {
    if (buffer.length < 6) return false;
    const sig = buffer.subarray(0, 6).toString('ascii');
    return sig === 'GIF87a' || sig === 'GIF89a';
  }
  if (ext === 'webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function validateUploadedImageDataUrl(
  dataUrl: unknown,
  maxBytes = 5 * 1024 * 1024
):
  | { ok: true; mime: string; ext: string; buffer: Buffer }
  | { ok: false; error: string } {
  if (typeof dataUrl !== 'string') {
    return { ok: false, error: 'Image data URL is required.' };
  }
  const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    dataUrl.trim()
  );
  if (!match) {
    return { ok: false, error: 'Only PNG, JPG, WebP, or GIF images are supported.' };
  }
  const rawSubtype = match[1].toLowerCase();
  const ext = rawSubtype === 'jpeg' ? 'jpg' : rawSubtype;
  const mime = rawSubtype === 'jpg' ? 'image/jpeg' : `image/${rawSubtype}`;
  const b64 = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(b64, 'base64');
  if (buffer.length === 0 || buffer.length > maxBytes) {
    return { ok: false, error: 'Image must be between 1 byte and 5 MB.' };
  }
  if (!matchesImageMagicBytes(ext, buffer)) {
    return { ok: false, error: 'Uploaded file signature does not match the image type.' };
  }
  return { ok: true, mime, ext, buffer };
}
