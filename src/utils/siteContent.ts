import {
  ASSET_IMAGES,
  GALLERY_ITEMS,
  MANAGERS_MESSAGE,
  MEDIA_ARTICLES,
  MISSION_STATEMENT,
  VISION_STATEMENT,
} from '../content/dairyContent.ts';
import siteContentOverrides from '../content/siteContentOverrides.json' with { type: 'json' };
import type {
  BuiltInModuleKey,
  BuiltInModuleState,
  CmsGalleryItem,
  CmsMediaArticle,
  CmsModuleLayout,
  CmsModulePlacement,
  CmsPageSectionsContent,
  CmsPageTarget,
  CmsUploadedImage,
  CustomPageModule,
  DairyBundle,
  DeliveryZone,
  FlavourKey,
  PageRoute,
  Product,
  SiteEditableContent,
  SizeLabel,
  WholesalePack,
} from '../types/dairy.ts';
import {
  DELIVERY_ZONES,
  FREE_DELIVERY_THRESHOLD_KES,
  HOME_BUNDLES,
  PRODUCTS,
  WHOLESALE_PACKS,
} from './catalog.ts';
import { sanitizeTextInput } from './security.ts';

const ALLOWED_CMS_PAGES = new Set<CmsPageTarget>([
  'home',
  'about',
  'shop',
  'farmer-services',
  'gallery',
  'media',
]);

const ALLOWED_ROUTES = new Set<PageRoute>([
  'home',
  'about',
  'shop',
  'farmer-services',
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

const ALLOWED_FLAVOURS = new Set<Exclude<FlavourKey, 'all'>>([
  'strawberry',
  'vanilla',
  'lemon-biscuit',
  'passion',
  'long-life-milk',
  'lala-plain',
]);

const ALLOWED_SIZES = new Set<SizeLabel>([
  '100ml',
  '150ml',
  '250ml',
  '500ml',
  '1L',
  '2L',
  '3L',
  '5L',
]);

const ALLOWED_BRANDS = new Set<Product['brand']>(['Relish', 'Limuru Fresh']);

const FLAVOUR_DEFAULT_LABELS: Record<Exclude<FlavourKey, 'all'>, string> = {
  strawberry: 'Strawberry',
  vanilla: 'Vanilla',
  'lemon-biscuit': 'Lemon Biscuit',
  passion: 'Passion',
  'long-life-milk': 'Long Life Milk',
  'lala-plain': 'Lala Plain',
};

const SIZE_DEFAULT_LITRES: Record<SizeLabel, number> = {
  '100ml': 0.1,
  '150ml': 0.15,
  '250ml': 0.25,
  '500ml': 0.5,
  '1L': 1,
  '2L': 2,
  '3L': 3,
  '5L': 5,
};

export function getResolvedProducts(
  content?: Partial<SiteEditableContent> | null
): Product[] {
  const deletedSet = new Set(
    Array.isArray(content?.deletedProductIds) ? content!.deletedProductIds : []
  );
  if (Array.isArray(content?.products)) {
    return content!.products.filter((p) => p && !p.deleted && !deletedSet.has(p.id));
  }
  return PRODUCTS.filter((p) => !deletedSet.has(p.id));
}

export function getVisibleProducts(
  content?: Partial<SiteEditableContent> | null
): Product[] {
  return getResolvedProducts(content).filter((p) => p.visible !== false);
}

export function getVisibleShowcaseProducts(
  content?: Partial<SiteEditableContent> | null
): Product[] {
  const visible = getVisibleProducts(content);
  const flagged = visible
    .filter((p) => p.showcaseOrder !== undefined && Number.isFinite(Number(p.showcaseOrder)))
    .sort((a, b) => (a.showcaseOrder ?? 0) - (b.showcaseOrder ?? 0));
  if (flagged.length > 0) return flagged;
  return visible.slice(0, 5);
}

export function getResolvedWholesalePacks(
  content?: Partial<SiteEditableContent> | null
): WholesalePack[] {
  const deletedSet = new Set(
    Array.isArray(content?.deletedWholesalePackIds) ? content!.deletedWholesalePackIds : []
  );
  if (Array.isArray(content?.wholesalePacks)) {
    return content!.wholesalePacks.filter((p) => p && !p.deleted && !deletedSet.has(p.id));
  }
  return WHOLESALE_PACKS.filter((p) => !deletedSet.has(p.id));
}

export function getVisibleWholesalePacks(
  content?: Partial<SiteEditableContent> | null
): WholesalePack[] {
  return getResolvedWholesalePacks(content).filter((p) => p.visible !== false);
}

export function getResolvedBundles(
  content?: Partial<SiteEditableContent> | null
): DairyBundle[] {
  const deletedSet = new Set(
    Array.isArray(content?.deletedBundleIds) ? content!.deletedBundleIds : []
  );
  if (Array.isArray(content?.bundles)) {
    return content!.bundles.filter((b) => b && !b.deleted && !deletedSet.has(b.id));
  }
  return HOME_BUNDLES.filter((b) => !deletedSet.has(b.id));
}

export function getVisibleBundles(
  content?: Partial<SiteEditableContent> | null
): DairyBundle[] {
  return getResolvedBundles(content).filter((b) => b.visible !== false);
}

export function getFreeDeliveryThresholdKes(
  content?: Partial<SiteEditableContent> | null
): number {
  const num = Number(content?.freeDeliveryThresholdKes);
  if (Number.isFinite(num) && num >= 0 && num <= 500000) {
    return Math.round(num);
  }
  return FREE_DELIVERY_THRESHOLD_KES;
}

export function getResolvedDeliveryZones(
  content?: Partial<SiteEditableContent> | null
): DeliveryZone[] {
  const deletedSet = new Set(
    Array.isArray(content?.deletedDeliveryZoneIds) ? content!.deletedDeliveryZoneIds : []
  );
  if (Array.isArray(content?.deliveryZones)) {
    const active = content!.deliveryZones.filter((z) => z && !z.deleted && !deletedSet.has(z.id));
    if (active.length > 0) return active;
  }
  const threshold = getFreeDeliveryThresholdKes(content);
  return DELIVERY_ZONES.filter((z) => !deletedSet.has(z.id)).map((z) => ({
    ...z,
    freeOverKes: threshold,
    visible: true,
    isCustom: false,
  }));
}

export function getVisibleDeliveryZones(
  content?: Partial<SiteEditableContent> | null
): DeliveryZone[] {
  const visible = getResolvedDeliveryZones(content).filter((z) => z.visible !== false);
  if (visible.length > 0) return visible;
  return DELIVERY_ZONES.map((z) => ({ ...z, visible: true, isCustom: false }));
}

export const BUILT_IN_MODULE_LABELS: Record<BuiltInModuleKey, string> = {
  'home-shop-showcase': 'Homepage · Shop Showcase Module',
  'home-newsletter': 'Homepage · Newsletter Sign-Up Module',
  'fs-hero': 'Extension Services · Opening Header Band',
  'fs-pillars': 'Extension Services · Four Pillars Grid',
  'fs-pillar-0': 'Extension Services · Pillar #1 Card',
  'fs-pillar-1': 'Extension Services · Pillar #2 Card',
  'fs-pillar-2': 'Extension Services · Pillar #3 Card',
  'fs-pillar-3': 'Extension Services · Pillar #4 Card',
  'fs-dispatch': 'Extension Services · Field Dispatch Form Box',
  'shop-intro': 'Shop · Opening Header Banner',
  'gallery-intro': 'Gallery · Opening Header Banner',
  'media-intro': 'Media Centre · Opening Header Banner',
  'media-enquiries': 'Media Centre · Enquiries Callout Box',
  'about-intro': 'About Us · Opening Cooperative Intro Banner',
  'about-vision-mission': 'About Us · Vision & Mission Statements',
};

const ALLOWED_BUILTIN_MODULE_KEYS = new Set<BuiltInModuleKey>(
  Object.keys(BUILT_IN_MODULE_LABELS) as BuiltInModuleKey[]
);

export function getBuiltInModuleState(
  content: Partial<SiteEditableContent> | null | undefined,
  key: BuiltInModuleKey
): BuiltInModuleState {
  const entry = content?.builtInModules?.[key];
  if (!entry || typeof entry !== 'object') {
    return { visible: true, deleted: false };
  }
  const deleted = entry.deleted === true;
  return {
    visible: deleted ? false : entry.visible !== false,
    deleted,
  };
}

export function isBuiltInModuleVisible(
  content: Partial<SiteEditableContent> | null | undefined,
  key: BuiltInModuleKey
): boolean {
  const state = getBuiltInModuleState(content, key);
  return state.visible && !state.deleted;
}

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

export function createDefaultPageSections(): CmsPageSectionsContent {
  return {
    farmerServices: {
      eyebrow: 'Limuru Dairy Cooperative · Beyond Milk',
      heading: 'Farmer Services',
      intro:
        'Every morning harvest is backed by village milk collection centres, cooperative-milled LIMDA dairy rations, field veterinary care, and modern pasteurization—built to uplift returns across 11,850 member households.',
      pillarsHeading: 'Four Pillars of Member Support',
      pillarsDescription:
        'Integrated farm-to-plant services delivered through transparent cooperative check-off accounts and trained field personnel.',
      pillars: [
        {
          eyebrow: 'Collection Centre Level',
          title: 'Farmers’ Collection Centres',
          description:
            'Community collection centres across Limuru and Kiambu where trained clerks weigh, strain, and grade every farmer’s morning milk cleanly and transparently.',
        },
        {
          eyebrow: 'Nutrition',
          title: 'LIMDA Feeds',
          description:
            'High-yield dairy meal, calf pellets, and mineral supplements formulated in-house and supplied on affordable check-off terms to members.',
        },
        {
          eyebrow: 'Field Advisory & Herd Health',
          title: 'Extension & Veterinary Services',
          description:
            'On-farm training in clean milking hygiene and fodder conservation, paired with cooperative veterinary care, AI breeding, vaccinations, and mastitis control.',
        },
        {
          eyebrow: 'Milk Processing',
          title: 'Milk Processing & Pasteurization',
          description:
            'Inside our hygienic stainless-steel processing plant in Limuru, raw milk is clarified, homogenized, and gently pasteurized under strict KEBS and Kenya Dairy Board quality controls.',
        },
      ],
      dispatchEyebrow: 'Cooperative Field Dispatch',
      dispatchHeading: 'Book Vet Visit, AI Breeding or LIMDA Feeds Delivery',
      dispatchDescription:
        'Submit your route and member details below to schedule on-farm veterinary assistance, AI insemination, or check-off dairy meal delivery along your collection route.',
    },
    shop: {
      heading: 'Shop Dairy Products',
      description:
        'Order directly from Limuru Dairy Farmers’ Co-operative Society. Free delivery on orders over KES 1,500 across Limuru, Kiambu & Nairobi.',
    },
    gallery: {
      heading: 'Gallery',
      description:
        'Documentary scenes from our Limuru highland farms, village farmers’ collection centres, stainless-steel pasteurization lines, leadership engagements, and Ushirika community milestones.',
    },
    media: {
      heading: 'Media Centre',
      description:
        'Cooperative announcements, farmer payout milestones, and community highlights from Limuru Dairy Farmers’ Co-operative Society.',
      enquiriesHeading: 'Media Enquiries',
      enquiriesDescription:
        'For press releases, cooperative leadership interviews, and official brand assets, contact our communications desk at Maziwa House.',
    },
  };
}

export function getResolvedPageSections(
  content?: Partial<SiteEditableContent> | null
): CmsPageSectionsContent {
  const def = createDefaultPageSections();
  const s = content?.sections;
  if (!s) return def;
  return {
    farmerServices: {
      ...def.farmerServices,
      ...s.farmerServices,
      pillars:
        Array.isArray(s.farmerServices?.pillars) && s.farmerServices.pillars.length === 4
          ? s.farmerServices.pillars
          : def.farmerServices.pillars,
    },
    shop: { ...def.shop, ...s.shop },
    gallery: { ...def.gallery, ...s.gallery },
    media: { ...def.media, ...s.media },
  };
}

export function createFactorySiteContent(): SiteEditableContent {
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
    sections: createDefaultPageSections(),
    galleryItems: GALLERY_ITEMS.map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      image: item.image,
      caption: item.caption,
      visible: true,
      isCustom: false,
    })),
    deletedGalleryIds: [],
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
    deletedMediaIds: [],
    products: PRODUCTS.map((item) => ({
      ...item,
      visible: true,
      inStock: true,
      isCustom: false,
    })),
    deletedProductIds: [],
    wholesalePacks: WHOLESALE_PACKS.map((item) => ({
      ...item,
      visible: true,
      isCustom: false,
    })),
    deletedWholesalePackIds: [],
    bundles: HOME_BUNDLES.map((item) => ({
      ...item,
      items: item.items.map((it) => ({ ...it })),
      visible: true,
      isCustom: false,
    })),
    deletedBundleIds: [],
    freeDeliveryThresholdKes: FREE_DELIVERY_THRESHOLD_KES,
    deliveryZones: DELIVERY_ZONES.map((z) => ({
      ...z,
      visible: true,
      isCustom: false,
    })),
    deletedDeliveryZoneIds: [],
    customModules: [],
    uploadedImages: [],
  };
}

export function mergeSiteContentWithOverrides(
  base: SiteEditableContent,
  rawOverrides: unknown,
  actor?: string
): SiteEditableContent {
  return sanitizeSiteContentAgainstBase(rawOverrides, base, actor);
}

export function createDefaultSiteContent(): SiteEditableContent {
  const factory = createFactorySiteContent();
  if (
    siteContentOverrides &&
    typeof siteContentOverrides === 'object' &&
    !Array.isArray(siteContentOverrides) &&
    Object.keys(siteContentOverrides).length > 0
  ) {
    return sanitizeSiteContentAgainstBase(siteContentOverrides, factory);
  }
  return factory;
}

export function sanitizeSiteContentInput(
  raw: unknown,
  actor?: string
): SiteEditableContent {
  return sanitizeSiteContentAgainstBase(raw, createFactorySiteContent(), actor);
}

function sanitizeSiteContentAgainstBase(
  raw: unknown,
  defaults: SiteEditableContent,
  actor?: string
): SiteEditableContent {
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
    const deleted = incoming?.deleted === true;
    const visible = deleted ? false : incoming?.visible !== false;
    return {
      title: sanitizeTextInput(incoming?.title, 100) || defItem.title,
      body: sanitizeTextInput(incoming?.body, 220) || defItem.body,
      visible,
      ...(deleted ? { deleted: true } : {}),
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

  const sanitizeIdList = (input: unknown, max = 160): string[] => {
    if (!Array.isArray(input)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const rawId of input.slice(0, max)) {
      const clean = sanitizeTextInput(rawId, 64);
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    }
    return out;
  };

  const deletedGallerySet = new Set<string>(sanitizeIdList(src.deletedGalleryIds, 160));
  const defaultGalleryIdSet = new Set(defaults.galleryItems.map((g) => g.id));

  let nextGallery = defaults.galleryItems.filter((item) => !deletedGallerySet.has(item.id));
  if (Array.isArray(src.galleryItems)) {
    const incomingById = new Map<string, Partial<CmsGalleryItem>>();
    const customEntries: CmsGalleryItem[] = [];
    for (const rawItem of src.galleryItems.slice(0, 120)) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const itemId = sanitizeTextInput(rawItem.id, 64);
      if (!itemId) continue;
      if (rawItem.deleted === true) {
        if (defaultGalleryIdSet.has(itemId)) {
          deletedGallerySet.add(itemId);
        }
        continue;
      }
      if (rawItem.isCustom) {
        if (deletedGallerySet.has(itemId)) continue;
        const cleanCustom = sanitizeGalleryItem({ ...rawItem, isCustom: true });
        if (cleanCustom) customEntries.push(cleanCustom);
      } else {
        incomingById.set(itemId, rawItem);
      }
    }
    const mergedBuiltIns = defaults.galleryItems
      .filter((defItem) => !deletedGallerySet.has(defItem.id))
      .map((defItem) => {
        const override = incomingById.get(defItem.id);
        return (override && sanitizeGalleryItem(override, defItem)) || defItem;
      });
    nextGallery = [...customEntries, ...mergedBuiltIns];
  }
  const nextDeletedGalleryIds = [...deletedGallerySet].filter((id) => defaultGalleryIdSet.has(id));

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

  const deletedMediaSet = new Set<string>(sanitizeIdList(src.deletedMediaIds, 100));
  const defaultMediaIdSet = new Set(defaults.mediaArticles.map((m) => m.id));

  let nextMedia = defaults.mediaArticles.filter((item) => !deletedMediaSet.has(item.id));
  if (Array.isArray(src.mediaArticles)) {
    const incomingById = new Map<string, Partial<CmsMediaArticle>>();
    const customArticles: CmsMediaArticle[] = [];
    for (const rawItem of src.mediaArticles.slice(0, 60)) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const itemId = sanitizeTextInput(rawItem.id, 64);
      if (!itemId) continue;
      if (rawItem.deleted === true) {
        if (defaultMediaIdSet.has(itemId)) {
          deletedMediaSet.add(itemId);
        }
        continue;
      }
      if (rawItem.isCustom) {
        if (deletedMediaSet.has(itemId)) continue;
        const cleanCustom = sanitizeMediaArticle({ ...rawItem, isCustom: true });
        if (cleanCustom) customArticles.push(cleanCustom);
      } else {
        incomingById.set(itemId, rawItem);
      }
    }
    const mergedBuiltIns = defaults.mediaArticles
      .filter((defItem) => !deletedMediaSet.has(defItem.id))
      .map((defItem) => {
        const override = incomingById.get(defItem.id);
        return (override && sanitizeMediaArticle(override, defItem)) || defItem;
      });
    nextMedia = [...customArticles, ...mergedBuiltIns];
  }
  const nextDeletedMediaIds = [...deletedMediaSet].filter((id) => defaultMediaIdSet.has(id));

  const sanitizeProductItem = (
    item: Partial<Product>,
    fallback?: Product
  ): Product | null => {
    const rawId = sanitizeTextInput(item.id, 64) || fallback?.id || '';
    const id = rawId.toLowerCase().replace(/[^a-z0-9-_]/g, '');
    const name = sanitizeTextInput(item.name, 120) || fallback?.name || '';
    const image = sanitizeCmsImageUrl(item.image, fallback?.image || '');
    const priceNum = Number(item.priceKes);
    const priceKes =
      Number.isFinite(priceNum) && priceNum >= 1 && priceNum <= 100000
        ? Math.round(priceNum)
        : fallback?.priceKes ?? 0;
    if (!id || !name || !image || priceKes < 1) return null;

    const brand = ALLOWED_BRANDS.has(item.brand as Product['brand'])
      ? (item.brand as Product['brand'])
      : fallback?.brand ?? 'Relish';
    const flavour = ALLOWED_FLAVOURS.has(item.flavour as Exclude<FlavourKey, 'all'>)
      ? (item.flavour as Exclude<FlavourKey, 'all'>)
      : fallback?.flavour ?? 'vanilla';
    const size = ALLOWED_SIZES.has(item.size as SizeLabel)
      ? (item.size as SizeLabel)
      : fallback?.size ?? '500ml';
    const litresNum = Number(item.litres);
    const litres =
      Number.isFinite(litresNum) && litresNum > 0 && litresNum <= 100
        ? Math.round(litresNum * 100) / 100
        : fallback?.litres ?? SIZE_DEFAULT_LITRES[size] ?? 0.5;
    const showcaseOrderNum = Number(item.showcaseOrder);
    const showcaseOrder =
      item.showcaseOrder !== undefined &&
      item.showcaseOrder !== null &&
      Number.isFinite(showcaseOrderNum) &&
      showcaseOrderNum >= 1 &&
      showcaseOrderNum <= 99
        ? Math.round(showcaseOrderNum)
        : fallback?.showcaseOrder;
    const rawGlow = typeof item.glowColor === 'string' ? item.glowColor.trim() : '';
    const glowColor =
      /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(rawGlow) ||
      /^#[0-9a-fA-F]{3,8}$/.test(rawGlow)
        ? rawGlow
        : fallback?.glowColor;

    return {
      id,
      name,
      brand,
      flavour,
      flavourLabel:
        sanitizeTextInput(item.flavourLabel, 40) ||
        fallback?.flavourLabel ||
        FLAVOUR_DEFAULT_LABELS[flavour],
      size,
      litres,
      priceKes,
      image,
      description:
        sanitizeTextInput(item.description, 320) ||
        fallback?.description ||
        'Fresh highland dairy from Limuru Dairy Farmers’ Co-operative Society.',
      ...(showcaseOrder !== undefined ? { showcaseOrder } : {}),
      ...(glowColor ? { glowColor } : {}),
      visible: item.visible !== false,
      inStock: item.inStock !== false,
      isCustom: Boolean(item.isCustom ?? fallback?.isCustom),
    };
  };

  const defaultProductsList = defaults.products ?? PRODUCTS.map((p) => ({ ...p, visible: true, isCustom: false }));
  const defaultProductIdSet = new Set(defaultProductsList.map((p) => p.id));
  const deletedProductSet = new Set<string>(sanitizeIdList(src.deletedProductIds, 120));

  let nextProducts = defaultProductsList.filter((item) => !deletedProductSet.has(item.id));
  if (Array.isArray(src.products)) {
    const incomingById = new Map<string, Partial<Product>>();
    const customProducts: Product[] = [];
    const seenCustomIds = new Set<string>();
    for (const rawItem of src.products.slice(0, 120)) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const itemId = sanitizeTextInput(rawItem.id, 64).toLowerCase().replace(/[^a-z0-9-_]/g, '');
      if (!itemId) continue;
      if (rawItem.deleted === true) {
        if (defaultProductIdSet.has(itemId)) {
          deletedProductSet.add(itemId);
        }
        continue;
      }
      if (rawItem.isCustom || !defaultProductIdSet.has(itemId)) {
        if (deletedProductSet.has(itemId) || seenCustomIds.has(itemId)) continue;
        const cleanCustom = sanitizeProductItem({ ...rawItem, id: itemId, isCustom: true });
        if (cleanCustom) {
          seenCustomIds.add(itemId);
          customProducts.push(cleanCustom);
        }
      } else {
        incomingById.set(itemId, rawItem);
      }
    }
    const mergedBuiltIns = defaultProductsList
      .filter((defItem) => !deletedProductSet.has(defItem.id))
      .map((defItem) => {
        const override = incomingById.get(defItem.id);
        return (override && sanitizeProductItem(override, defItem)) || defItem;
      });
    nextProducts = [...customProducts, ...mergedBuiltIns];
  }
  const nextDeletedProductIds = [...deletedProductSet].filter((id) =>
    defaultProductIdSet.has(id)
  );

  // Wholesale Packs sanitization
  const sanitizeWholesalePackItem = (
    item: Partial<WholesalePack>,
    fallback?: WholesalePack
  ): WholesalePack | null => {
    const rawId = sanitizeTextInput(item.id, 64) || fallback?.id || '';
    const id = rawId.toLowerCase().replace(/[^a-z0-9-_]/g, '');
    const name = sanitizeTextInput(item.name, 120) || fallback?.name || '';
    const packLabel = sanitizeTextInput(item.packLabel, 100) || fallback?.packLabel || 'Wholesale Crate';
    const image = sanitizeCmsImageUrl(item.image, fallback?.image || '');
    const unitsNum = Number(item.unitsPerCrate);
    const unitsPerCrate =
      Number.isFinite(unitsNum) && unitsNum >= 1 && unitsNum <= 500
        ? Math.round(unitsNum)
        : fallback?.unitsPerCrate ?? 12;
    const retailNum = Number(item.retailTotalKes);
    const retailTotalKes =
      Number.isFinite(retailNum) && retailNum >= 1 && retailNum <= 500000
        ? Math.round(retailNum)
        : fallback?.retailTotalKes ?? 0;
    const wholesaleNum = Number(item.wholesalePriceKes);
    const wholesalePriceKes =
      Number.isFinite(wholesaleNum) && wholesaleNum >= 1 && wholesaleNum <= 500000
        ? Math.round(wholesaleNum)
        : fallback?.wholesalePriceKes ?? 0;
    const minNum = Number(item.minCrates);
    const minCrates =
      Number.isFinite(minNum) && minNum >= 1 && minNum <= 100
        ? Math.round(minNum)
        : fallback?.minCrates ?? 1;
    if (!id || !name || !image || wholesalePriceKes < 1) return null;
    const safeRetail = Math.max(retailTotalKes, wholesalePriceKes);
    const savingsKes = Math.max(0, safeRetail - wholesalePriceKes);
    const savingsPct = safeRetail > 0 ? Math.round((savingsKes / safeRetail) * 100) : 0;
    const brand = ALLOWED_BRANDS.has(item.brand as WholesalePack['brand'])
      ? (item.brand as WholesalePack['brand'])
      : fallback?.brand ?? 'Relish';
    const productId =
      sanitizeTextInput(item.productId, 64).toLowerCase().replace(/[^a-z0-9-_]/g, '') ||
      fallback?.productId ||
      'long-life-milk-500ml';
    return {
      id,
      productId,
      name,
      packLabel,
      unitsPerCrate,
      retailTotalKes: safeRetail,
      wholesalePriceKes,
      savingsKes,
      savingsPct,
      minCrates,
      image,
      brand,
      visible: item.visible !== false,
      isCustom: Boolean(item.isCustom ?? fallback?.isCustom),
    };
  };

  const defaultWholesaleList =
    defaults.wholesalePacks ?? WHOLESALE_PACKS.map((p) => ({ ...p, visible: true, isCustom: false }));
  const defaultWholesaleIdSet = new Set(defaultWholesaleList.map((p) => p.id));
  const deletedWholesaleSet = new Set<string>(sanitizeIdList(src.deletedWholesalePackIds, 80));

  let nextWholesalePacks = defaultWholesaleList.filter((item) => !deletedWholesaleSet.has(item.id));
  if (Array.isArray(src.wholesalePacks)) {
    const incomingById = new Map<string, Partial<WholesalePack>>();
    const customPacks: WholesalePack[] = [];
    const seenCustomIds = new Set<string>();
    for (const rawItem of src.wholesalePacks.slice(0, 80)) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const itemId = sanitizeTextInput(rawItem.id, 64).toLowerCase().replace(/[^a-z0-9-_]/g, '');
      if (!itemId) continue;
      if (rawItem.deleted === true) {
        if (defaultWholesaleIdSet.has(itemId)) deletedWholesaleSet.add(itemId);
        continue;
      }
      if (rawItem.isCustom || !defaultWholesaleIdSet.has(itemId)) {
        if (deletedWholesaleSet.has(itemId) || seenCustomIds.has(itemId)) continue;
        const cleanCustom = sanitizeWholesalePackItem({ ...rawItem, id: itemId, isCustom: true });
        if (cleanCustom) {
          seenCustomIds.add(itemId);
          customPacks.push(cleanCustom);
        }
      } else {
        incomingById.set(itemId, rawItem);
      }
    }
    const mergedBuiltIns = defaultWholesaleList
      .filter((defItem) => !deletedWholesaleSet.has(defItem.id))
      .map((defItem) => {
        const override = incomingById.get(defItem.id);
        return (override && sanitizeWholesalePackItem(override, defItem)) || defItem;
      });
    nextWholesalePacks = [...customPacks, ...mergedBuiltIns];
  }
  const nextDeletedWholesalePackIds = [...deletedWholesaleSet].filter((id) =>
    defaultWholesaleIdSet.has(id)
  );

  // Bundles sanitization
  const sanitizeBundleItem = (
    item: Partial<DairyBundle>,
    fallback?: DairyBundle
  ): DairyBundle | null => {
    const rawId = sanitizeTextInput(item.id, 64) || fallback?.id || '';
    const id = rawId.toLowerCase().replace(/[^a-z0-9-_]/g, '');
    const title = sanitizeTextInput(item.title, 120) || fallback?.title || '';
    const image = sanitizeCmsImageUrl(item.image, fallback?.image || '');
    const totalNum = Number(item.totalKes);
    const totalKes =
      Number.isFinite(totalNum) && totalNum >= 1 && totalNum <= 500000
        ? Math.round(totalNum)
        : fallback?.totalKes ?? 0;
    if (!id || !title || !image || totalKes < 1) return null;
    const rawItems = Array.isArray(item.items) ? item.items : fallback?.items ?? [];
    const items = rawItems
      .slice(0, 20)
      .map((entry) => {
        const pid = sanitizeTextInput(entry?.productId, 64).toLowerCase().replace(/[^a-z0-9-_]/g, '');
        const qty = Math.floor(Number(entry?.quantity) || 0);
        if (!pid || qty <= 0 || qty > 500) return null;
        return { productId: pid, quantity: qty };
      })
      .filter((e): e is { productId: string; quantity: number } => e !== null);
    return {
      id,
      title,
      subtitle: sanitizeTextInput(item.subtitle, 180) || fallback?.subtitle || '',
      badge: sanitizeTextInput(item.badge, 80) || fallback?.badge || 'Value Bundle',
      contentsSummary:
        sanitizeTextInput(item.contentsSummary, 320) || fallback?.contentsSummary || '',
      items,
      totalKes,
      ...(item.frequencyLabel || fallback?.frequencyLabel
        ? { frequencyLabel: sanitizeTextInput(item.frequencyLabel, 120) || fallback?.frequencyLabel }
        : {}),
      image,
      visible: item.visible !== false,
      isCustom: Boolean(item.isCustom ?? fallback?.isCustom),
    };
  };

  const defaultBundleList =
    defaults.bundles ?? HOME_BUNDLES.map((b) => ({ ...b, visible: true, isCustom: false }));
  const defaultBundleIdSet = new Set(defaultBundleList.map((b) => b.id));
  const deletedBundleSet = new Set<string>(sanitizeIdList(src.deletedBundleIds, 60));

  let nextBundles = defaultBundleList.filter((item) => !deletedBundleSet.has(item.id));
  if (Array.isArray(src.bundles)) {
    const incomingById = new Map<string, Partial<DairyBundle>>();
    const customBundles: DairyBundle[] = [];
    const seenCustomIds = new Set<string>();
    for (const rawItem of src.bundles.slice(0, 60)) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const itemId = sanitizeTextInput(rawItem.id, 64).toLowerCase().replace(/[^a-z0-9-_]/g, '');
      if (!itemId) continue;
      if (rawItem.deleted === true) {
        if (defaultBundleIdSet.has(itemId)) deletedBundleSet.add(itemId);
        continue;
      }
      if (rawItem.isCustom || !defaultBundleIdSet.has(itemId)) {
        if (deletedBundleSet.has(itemId) || seenCustomIds.has(itemId)) continue;
        const cleanCustom = sanitizeBundleItem({ ...rawItem, id: itemId, isCustom: true });
        if (cleanCustom) {
          seenCustomIds.add(itemId);
          customBundles.push(cleanCustom);
        }
      } else {
        incomingById.set(itemId, rawItem);
      }
    }
    const mergedBuiltIns = defaultBundleList
      .filter((defItem) => !deletedBundleSet.has(defItem.id))
      .map((defItem) => {
        const override = incomingById.get(defItem.id);
        return (override && sanitizeBundleItem(override, defItem)) || defItem;
      });
    nextBundles = [...customBundles, ...mergedBuiltIns];
  }
  const nextDeletedBundleIds = [...deletedBundleSet].filter((id) => defaultBundleIdSet.has(id));

  // Delivery Zones & Free-Delivery Threshold sanitization
  const rawThresholdNum = Number(src.freeDeliveryThresholdKes);
  const nextFreeDeliveryThresholdKes =
    Number.isFinite(rawThresholdNum) && rawThresholdNum >= 0 && rawThresholdNum <= 500000
      ? Math.round(rawThresholdNum)
      : defaults.freeDeliveryThresholdKes ?? FREE_DELIVERY_THRESHOLD_KES;

  const sanitizeDeliveryZoneItem = (
    item: Partial<DeliveryZone>,
    fallback?: DeliveryZone
  ): DeliveryZone | null => {
    const rawId = sanitizeTextInput(item.id, 64) || fallback?.id || '';
    const id = rawId.toLowerCase().replace(/[^a-z0-9-_]/g, '');
    const label = sanitizeTextInput(item.label, 120) || fallback?.label || '';
    const region = sanitizeTextInput(item.region, 80) || fallback?.region || 'Kiambu County';
    const eta = sanitizeTextInput(item.eta, 100) || fallback?.eta || 'Daily chilled dispatch';
    const feeNum = Number(item.feeKes);
    const feeKes =
      Number.isFinite(feeNum) && feeNum >= 0 && feeNum <= 50000
        ? Math.round(feeNum)
        : fallback?.feeKes ?? 200;
    const freeOverNum = Number(item.freeOverKes);
    const freeOverKes =
      Number.isFinite(freeOverNum) && freeOverNum >= 0 && freeOverNum <= 500000
        ? Math.round(freeOverNum)
        : fallback?.freeOverKes ?? nextFreeDeliveryThresholdKes;
    if (!id || !label) return null;
    return {
      id,
      label,
      region,
      feeKes,
      freeOverKes,
      eta,
      visible: item.visible !== false,
      isCustom: Boolean(item.isCustom ?? fallback?.isCustom),
    };
  };

  const defaultZoneList =
    defaults.deliveryZones ??
    DELIVERY_ZONES.map((z) => ({ ...z, visible: true, isCustom: false }));
  const defaultZoneIdSet = new Set(defaultZoneList.map((z) => z.id));
  const deletedZoneSet = new Set<string>(sanitizeIdList(src.deletedDeliveryZoneIds, 60));

  let nextDeliveryZones = defaultZoneList.filter((item) => !deletedZoneSet.has(item.id));
  if (Array.isArray(src.deliveryZones)) {
    const incomingById = new Map<string, Partial<DeliveryZone>>();
    const customZones: DeliveryZone[] = [];
    const seenCustomIds = new Set<string>();
    for (const rawItem of src.deliveryZones.slice(0, 40)) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const itemId = sanitizeTextInput(rawItem.id, 64).toLowerCase().replace(/[^a-z0-9-_]/g, '');
      if (!itemId) continue;
      if (rawItem.deleted === true) {
        if (defaultZoneIdSet.has(itemId)) deletedZoneSet.add(itemId);
        continue;
      }
      if (rawItem.isCustom || !defaultZoneIdSet.has(itemId)) {
        if (deletedZoneSet.has(itemId) || seenCustomIds.has(itemId)) continue;
        const cleanCustom = sanitizeDeliveryZoneItem({ ...rawItem, id: itemId, isCustom: true });
        if (cleanCustom) {
          seenCustomIds.add(itemId);
          customZones.push(cleanCustom);
        }
      } else {
        incomingById.set(itemId, rawItem);
      }
    }
    const mergedBuiltIns = defaultZoneList
      .filter((defItem) => !deletedZoneSet.has(defItem.id))
      .map((defItem) => {
        const override = incomingById.get(defItem.id);
        return (override && sanitizeDeliveryZoneItem(override, defItem)) || defItem;
      });
    nextDeliveryZones = [...mergedBuiltIns, ...customZones];
  }
  const nextDeletedDeliveryZoneIds = [...deletedZoneSet].filter((id) =>
    defaultZoneIdSet.has(id)
  );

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
    updatedAt:
      !actor && typeof src.updatedAt === 'string' && src.updatedAt.trim()
        ? sanitizeTextInput(src.updatedAt, 64)
        : new Date().toISOString(),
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
    sections: (() => {
      const defSec = defaults.sections!;
      const rawSec =
        src.sections && typeof src.sections === 'object'
          ? (src.sections as Partial<CmsPageSectionsContent>)
          : {};
      const rawFs = rawSec.farmerServices;
      const rawShop = rawSec.shop;
      const rawGal = rawSec.gallery;
      const rawMedia = rawSec.media;
      return {
        farmerServices: {
          eyebrow: sanitizeTextInput(rawFs?.eyebrow, 90) || defSec.farmerServices.eyebrow,
          heading: sanitizeTextInput(rawFs?.heading, 120) || defSec.farmerServices.heading,
          intro: sanitizeTextInput(rawFs?.intro, 520) || defSec.farmerServices.intro,
          pillarsHeading:
            sanitizeTextInput(rawFs?.pillarsHeading, 120) || defSec.farmerServices.pillarsHeading,
          pillarsDescription:
            sanitizeTextInput(rawFs?.pillarsDescription, 320) ||
            defSec.farmerServices.pillarsDescription,
          pillars: defSec.farmerServices.pillars.map((defPillar, idx) => {
            const inc = Array.isArray(rawFs?.pillars) ? rawFs?.pillars[idx] : undefined;
            return {
              eyebrow: sanitizeTextInput(inc?.eyebrow, 80) || defPillar.eyebrow,
              title: sanitizeTextInput(inc?.title, 120) || defPillar.title,
              description: sanitizeTextInput(inc?.description, 420) || defPillar.description,
            };
          }),
          dispatchEyebrow:
            sanitizeTextInput(rawFs?.dispatchEyebrow, 80) ||
            defSec.farmerServices.dispatchEyebrow,
          dispatchHeading:
            sanitizeTextInput(rawFs?.dispatchHeading, 140) ||
            defSec.farmerServices.dispatchHeading,
          dispatchDescription:
            sanitizeTextInput(rawFs?.dispatchDescription, 420) ||
            defSec.farmerServices.dispatchDescription,
        },
        shop: {
          heading: sanitizeTextInput(rawShop?.heading, 120) || defSec.shop.heading,
          description: sanitizeTextInput(rawShop?.description, 360) || defSec.shop.description,
        },
        gallery: {
          heading: sanitizeTextInput(rawGal?.heading, 120) || defSec.gallery.heading,
          description: sanitizeTextInput(rawGal?.description, 420) || defSec.gallery.description,
        },
        media: {
          heading: sanitizeTextInput(rawMedia?.heading, 120) || defSec.media.heading,
          description: sanitizeTextInput(rawMedia?.description, 360) || defSec.media.description,
          enquiriesHeading:
            sanitizeTextInput(rawMedia?.enquiriesHeading, 120) ||
            defSec.media.enquiriesHeading,
          enquiriesDescription:
            sanitizeTextInput(rawMedia?.enquiriesDescription, 360) ||
            defSec.media.enquiriesDescription,
        },
      };
    })(),
    builtInModules: (() => {
      const rawBuiltIns = src.builtInModules;
      if (!rawBuiltIns || typeof rawBuiltIns !== 'object' || Array.isArray(rawBuiltIns)) {
        return defaults.builtInModules;
      }
      const next: Partial<Record<BuiltInModuleKey, BuiltInModuleState>> = {};
      for (const key of ALLOWED_BUILTIN_MODULE_KEYS) {
        if (!Object.prototype.hasOwnProperty.call(rawBuiltIns, key)) continue;
        const entry = rawBuiltIns[key];
        if (!entry || typeof entry !== 'object') continue;
        const deleted = entry.deleted === true;
        const visible = deleted ? false : entry.visible !== false;
        if (deleted || !visible) {
          next[key] = { visible, deleted };
        }
      }
      return Object.keys(next).length > 0 ? next : undefined;
    })(),
    galleryItems: nextGallery,
    deletedGalleryIds: nextDeletedGalleryIds,
    mediaArticles: nextMedia,
    deletedMediaIds: nextDeletedMediaIds,
    products: nextProducts,
    deletedProductIds: nextDeletedProductIds,
    wholesalePacks: nextWholesalePacks,
    deletedWholesalePackIds: nextDeletedWholesalePackIds,
    bundles: nextBundles,
    deletedBundleIds: nextDeletedBundleIds,
    freeDeliveryThresholdKes: nextFreeDeliveryThresholdKes,
    deliveryZones: nextDeliveryZones,
    deletedDeliveryZoneIds: nextDeletedDeliveryZoneIds,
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
