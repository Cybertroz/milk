export type FlavourKey =
  | 'all'
  | 'strawberry'
  | 'vanilla'
  | 'lemon-biscuit'
  | 'passion'
  | 'long-life-milk'
  | 'lala-plain';

export type SizeLabel =
  | '100ml'
  | '150ml'
  | '250ml'
  | '500ml'
  | '1L'
  | '2L'
  | '3L'
  | '5L';

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';

export type PageRoute =
  | 'home'
  | 'about'
  | 'shop'
  | 'farmer-services'
  | 'gallery'
  | 'media'
  | 'admin'
  | 'admin-login';

export type DeliveryZoneId =
  | 'limuru-tigoni'
  | 'kiambu-ruaka'
  | 'nairobi-cbd-westlands'
  | 'thika-juja'
  | (string & {});

export interface DeliveryZone {
  id: DeliveryZoneId;
  label: string;
  region: string;
  feeKes: number;
  freeOverKes: number;
  eta: string;
  visible?: boolean;
  isCustom?: boolean;
  deleted?: boolean;
}

export type DeliveryWindowId = 'morning' | 'afternoon' | 'evening';

export interface DeliveryWindowOption {
  id: DeliveryWindowId;
  label: string;
  timeRange: string;
  cutoffTime: string;
  description: string;
  etaBadge: string;
}

export interface ProductNutritionStorage {
  servingBasis: string;
  energyKcal: number;
  proteinG: string;
  carbsG: string;
  fatG: string;
  calciumMg: number;
  shelfLife: string;
  storageTemp: string;
  storageCare: string;
  ingredients: string;
  certifications: string[];
}

export interface Product {
  id: string;
  name: string;
  brand: 'Relish' | 'Limuru Fresh';
  flavour: Exclude<FlavourKey, 'all'>;
  flavourLabel: string;
  size: SizeLabel;
  litres: number;
  priceKes: number;
  image: string;
  description: string;
  showcaseOrder?: number;
  glowColor?: string;
  visible?: boolean;
  inStock?: boolean;
  isCustom?: boolean;
  deleted?: boolean;
}

export interface WholesalePack {
  id: string;
  productId: string;
  name: string;
  packLabel: string;
  unitsPerCrate: number;
  retailTotalKes: number;
  wholesalePriceKes: number;
  savingsKes: number;
  savingsPct: number;
  minCrates: number;
  image: string;
  brand: 'Relish' | 'Limuru Fresh';
  visible?: boolean;
  isCustom?: boolean;
  deleted?: boolean;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface DairyBundle {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  contentsSummary: string;
  items: CartItem[];
  totalKes: number;
  frequencyLabel?: string;
  image: string;
  visible?: boolean;
  isCustom?: boolean;
  deleted?: boolean;
}

export interface AuthUser {
  email: string;
  displayName: string;
  signedInAt: string;
  verified: boolean;
  uid?: string;
  provider?: 'email-otp' | 'google';
}

export interface CheckoutFormData {
  fullName: string;
  email?: string;
  phone: string;
  address: string;
  paymentMethod: 'mpesa' | 'cash';
  deliveryZoneId?: DeliveryZoneId;
  deliveryWindowId?: DeliveryWindowId;
  orderFrequency?: 'one-time' | 'weekly';
  promoCode?: string;
}

export interface NotificationDispatchEvent {
  channel: 'sms' | 'whatsapp' | 'email';
  status: 'sent' | 'queued_whatsapp_link' | 'skipped_unconfigured' | 'failed';
  provider: string;
  recipientMasked?: string;
  summary: string;
  sentAt: string;
}

export interface OrderReceipt {
  orderNumber: string;
  customerName: string;
  customerEmail?: string;
  phone: string;
  address: string;
  deliveryZoneId?: DeliveryZoneId;
  deliveryZoneLabel?: string;
  deliveryWindowId?: DeliveryWindowId;
  deliveryWindowLabel?: string;
  status?: 'confirmed' | 'packing' | 'dispatched' | 'delivered';
  statusUpdatedAt?: string;
  estimatedDelivery?: string;
  paymentMethod: 'mpesa' | 'cash';
  paymentStatus?: 'pending' | 'paid' | 'failed' | 'cancelled';
  mpesaCheckoutRequestId?: string;
  mpesaMerchantRequestId?: string;
  mpesaReceiptNumber?: string;
  mpesaTransactionDate?: string;
  mpesaCallbackReceivedAt?: string;
  mpesaResultCode?: number;
  autoDispatchedByScheduler?: boolean;
  paymentMessage?: string;
  notificationLog?: NotificationDispatchEvent[];
  items: Array<{
    name: string;
    size: SizeLabel;
    quantity: number;
    lineTotalKes: number;
  }>;
  subtotalKes: number;
  promoCode?: string;
  discountKes?: number;
  deliveryFeeKes: number;
  totalKes: number;
  placedAt: string;
  persisted?: boolean;
  assignedSalesUserId?: string;
  assignedSalesName?: string;
  assignedSalesPhone?: string;
  assignedAt?: string;
  assignedBy?: string;
  trackingNotes?: string;
}

export interface DispatchAutomationConfig {
  autoPackingOnPaid: boolean;
  autoProgressEnabled: boolean;
  packAfterMinutes: number;
  dispatchAfterMinutes: number;
  deliverAfterMinutes: number;
}

export interface BulkQuoteLineInput {
  packId: string;
  crates: number;
}

export interface BulkQuoteRequest {
  organizationName: string;
  contactName: string;
  phone: string;
  deliveryZoneId: DeliveryZoneId;
  notes?: string;
  items: BulkQuoteLineInput[];
}

export interface BulkQuoteReceipt {
  quoteNumber: string;
  organizationName: string;
  contactName: string;
  phone: string;
  deliveryZoneId: DeliveryZoneId;
  deliveryZoneLabel: string;
  estimatedDelivery: string;
  items: Array<{
    packId: string;
    packName: string;
    packLabel: string;
    crates: number;
    unitCrateKes: number;
    lineTotalKes: number;
  }>;
  retailEquivalentKes: number;
  estimatedTotalKes: number;
  totalSavingsKes: number;
  notes: string;
  createdAt: string;
}

export type FarmerServiceType =
  | 'vet-dispatch'
  | 'ai-breeding'
  | 'limda-feeds'
  | 'membership';

export interface FarmerServiceRequestRecord {
  requestId: string;
  memberNumber?: string;
  farmerName: string;
  phone: string;
  routeArea: string;
  serviceType: FarmerServiceType;
  quantityOrHerdSize?: string;
  notes?: string;
  status: 'submitted' | 'assigned' | 'completed';
  createdAt: string;
}

export type ContactTopic =
  | 'order-support'
  | 'stockist-application'
  | 'wholesale'
  | 'farmer-desk'
  | 'media-general';

export interface ContactInquiryRecord {
  inquiryId: string;
  name: string;
  email: string;
  phone?: string;
  topic: ContactTopic;
  message: string;
  status: 'open' | 'responded';
  createdAt: string;
}

export interface QuizAnswers {
  mood: 'fruity' | 'classic' | 'indulgent' | 'everyday' | null;
  quantity: 'single' | 'medium' | 'family' | null;
}

export type CmsPageTarget = Exclude<PageRoute, 'admin' | 'admin-login'>;

export type CmsModuleLayout = 'feature-split' | 'banner-callout' | 'spotlight-card';

export type CmsModulePlacement = 'top' | 'bottom';

export interface CustomPageModule {
  id: string;
  page: CmsPageTarget;
  placement: CmsModulePlacement;
  layout: CmsModuleLayout;
  eyebrow: string;
  title: string;
  body: string;
  image?: string;
  imageCaption?: string;
  ctaLabel?: string;
  ctaRoute?: PageRoute;
  visible: boolean;
  order: number;
}

export interface CmsGalleryItem {
  id: string;
  title: string;
  category: string;
  image: string;
  caption: string;
  visible: boolean;
  isCustom?: boolean;
  deleted?: boolean;
}

export interface CmsMediaArticle {
  id: string;
  date: string;
  category: string;
  title: string;
  summary: string;
  body: string[];
  image: string;
  visible: boolean;
  isCustom?: boolean;
  deleted?: boolean;
}

export interface CmsUploadedImage {
  id: string;
  url: string;
  label: string;
  uploadedAt: string;
}

export interface CmsTrustPromiseItem {
  title: string;
  body: string;
  visible?: boolean;
  deleted?: boolean;
}

export interface CmsPageSectionsContent {
  farmerServices: {
    eyebrow: string;
    heading: string;
    intro: string;
    pillarsHeading: string;
    pillarsDescription: string;
    pillars: Array<{
      eyebrow: string;
      title: string;
      description: string;
    }>;
    dispatchEyebrow: string;
    dispatchHeading: string;
    dispatchDescription: string;
  };
  shop: {
    heading: string;
    description: string;
  };
  gallery: {
    heading: string;
    description: string;
  };
  media: {
    heading: string;
    description: string;
    enquiriesHeading: string;
    enquiriesDescription: string;
  };
}

export type BuiltInModuleKey =
  | 'home-shop-showcase'
  | 'home-newsletter'
  | 'fs-hero'
  | 'fs-pillars'
  | 'fs-pillar-0'
  | 'fs-pillar-1'
  | 'fs-pillar-2'
  | 'fs-pillar-3'
  | 'fs-dispatch'
  | 'shop-intro'
  | 'gallery-intro'
  | 'media-intro'
  | 'media-enquiries'
  | 'about-intro'
  | 'about-vision-mission';

export interface BuiltInModuleState {
  visible: boolean;
  deleted?: boolean;
}

export interface SiteEditableContent {
  version: number;
  updatedAt: string;
  updatedBy?: string;
  home: {
    farmersLabel: string;
    farmersTarget: number;
    shelfLifeLabel: string;
    shelfLifeValue: string;
    trustItems: CmsTrustPromiseItem[];
    shopEyebrow: string;
    shopHeading: string;
    shopDescription: string;
    newsletterHeading: string;
    newsletterDescription: string;
  };
  about: {
    intro: string;
    managerEyebrow: string;
    managerName: string;
    managerHeading: string;
    managerQuote: string;
    managerParagraphs: string[];
    managerRole: string;
    managerImage: string;
    managerImageAlt: string;
    managerCaption: string;
    whoWeAreHeading: string;
    whoWeAreParagraphs: string[];
    whoWeAreImage1: string;
    whoWeAreImage1Caption: string;
    whoWeAreImage2: string;
    whoWeAreImage2Caption: string;
    visionStatement: string;
    missionStatement: string;
  };
  footer: {
    summary: string;
    addressLine1: string;
    addressLine2: string;
    addressLine3: string;
    phoneLabel: string;
    cellLabel: string;
    emailPrimary: string;
    emailSecondary: string;
    websiteLabel: string;
  };
  sections?: CmsPageSectionsContent;
  builtInModules?: Partial<Record<BuiltInModuleKey, BuiltInModuleState>>;
  galleryItems: CmsGalleryItem[];
  deletedGalleryIds?: string[];
  mediaArticles: CmsMediaArticle[];
  deletedMediaIds?: string[];
  products?: Product[];
  deletedProductIds?: string[];
  wholesalePacks?: WholesalePack[];
  deletedWholesalePackIds?: string[];
  bundles?: DairyBundle[];
  deletedBundleIds?: string[];
  deliveryZones?: DeliveryZone[];
  deletedDeliveryZoneIds?: string[];
  freeDeliveryThresholdKes?: number;
  customModules: CustomPageModule[];
  uploadedImages: CmsUploadedImage[];
}

export type AdminRole = 'owner' | 'dispatcher' | 'tracker' | 'sales';

export interface UserTotpStatus {
  enabled: boolean;
  source: 'env' | 'cpanel' | 'none';
  issuer: string;
  requireDispatcher: boolean;
  remainingRecoveryCodes: number;
  enabledAt?: string;
  userKey?: string;
}

export interface PublicCpanelUser {
  id: string;
  name: string;
  username: string;
  email?: string;
  phone: string;
  role: AdminRole;
  active: boolean;
  requireTotp: boolean;
  totpEnabled: boolean;
  remainingRecoveryCodes: number;
  createdAt: string;
  createdBy: string;
  lastLoginAt?: string;
}

export interface SalesRosterMember {
  id: string;
  name: string;
  username?: string;
  phone: string;
  role: AdminRole;
  active?: boolean;
}

export interface PromoCode {
  id: string;
  code: string;
  label: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrderKes: number;
  maxUses?: number;
  usedCount: number;
  startsAt?: string;
  expiresAt?: string;
  active: boolean;
  showAsBanner?: boolean;
}

export interface PublicPromoDeal {
  code: string;
  label: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrderKes: number;
  expiresAt?: string;
}

export interface AuditLogEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  summary: string;
}

