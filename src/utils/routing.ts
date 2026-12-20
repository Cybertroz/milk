import type { CmsPageSectionsContent, PageRoute } from '../types/dairy';

export interface ParsedHashRoute {
  page?: PageRoute;
  sectionId?: string;
  scrollFooter?: boolean;
}

const ABOUT_SECTION_ALIASES: Record<string, string> = {
  'managers-message': 'managers-message',
  'manager-message': 'managers-message',
  'who-we-are': 'who-we-are',
  'vision-values': 'vision-values',
  vision: 'vision-values',
  values: 'vision-values',
  'farm-to-cup': 'farm-to-cup',
  partnerships: 'partnerships',
  partners: 'partnerships',
};

export const DEFAULT_CMD_ROUTE_SLUG = 'maziwa-cmd-9k4p';

const VALID_CMD_SLUG_RE = /^[a-z0-9][a-z0-9-]{4,48}$/;

export function getCmdRouteSlug(): string {
  try {
    const meta = import.meta as unknown as {
      env?: { VITE_CMD_ROUTE_SLUG?: string };
    };
    const fromVite = meta?.env?.VITE_CMD_ROUTE_SLUG?.trim().toLowerCase();
    if (fromVite && VALID_CMD_SLUG_RE.test(fromVite)) {
      return fromVite;
    }
  } catch {
    // Non-Vite runtime (e.g., node:test or Express)
  }
  try {
    const fromNode =
      typeof process !== 'undefined'
        ? process.env?.CMD_ROUTE_SLUG?.trim().toLowerCase() ||
          process.env?.VITE_CMD_ROUTE_SLUG?.trim().toLowerCase()
        : undefined;
    if (fromNode && VALID_CMD_SLUG_RE.test(fromNode)) {
      return fromNode;
    }
  } catch {
    // Browser environment without process
  }
  return DEFAULT_CMD_ROUTE_SLUG;
}

export function getCmdRoutePath(): string {
  return `/${getCmdRouteSlug()}`;
}

export function getCmdHashUrl(): string {
  return `#${getCmdRouteSlug()}`;
}

function safeDecodeRouteSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return '';
  }
}

export function isCmdRoutePath(
  pathname: string,
  cmdPath: string = getCmdRoutePath()
): boolean {
  const decoded = safeDecodeRouteSegment(pathname);
  if (!decoded) return false;
  const normalized = decoded
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/\/+$/, '')
    .toLowerCase();
  const target = cmdPath.replace(/\/+$/, '').toLowerCase();
  return normalized === target || normalized.startsWith(`${target}/`);
}

export function parseHashRoute(hash: string): ParsedHashRoute {
  const decoded = safeDecodeRouteSegment(hash);
  if (!decoded && hash) {
    return { page: 'home' };
  }
  const cleaned = decoded
    .replace(/^#\/?/, '')
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/\/+$/, '')
    .trim()
    .toLowerCase();

  if (!cleaned || cleaned === 'home') {
    return { page: 'home' };
  }

  if (cleaned === 'footer-contact' || cleaned === 'contact') {
    return { scrollFooter: true };
  }

  if (cleaned === 'about') {
    return { page: 'about' };
  }

  if (cleaned.startsWith('about/')) {
    const [, rawSection] = cleaned.split('/');
    const resolved = rawSection ? ABOUT_SECTION_ALIASES[rawSection] ?? rawSection : undefined;
    return { page: 'about', sectionId: resolved };
  }

  if (ABOUT_SECTION_ALIASES[cleaned]) {
    return { page: 'about', sectionId: ABOUT_SECTION_ALIASES[cleaned] };
  }

  if (cleaned === 'farmer-services') {
    return { page: 'farmer-services' };
  }

  if (cleaned === 'shop') {
    return { page: 'shop' };
  }

  if (cleaned === 'gallery') {
    return { page: 'gallery' };
  }

  if (cleaned === 'media') {
    return { page: 'media' };
  }

  if (cleaned === getCmdRouteSlug()) {
    return { page: 'admin' };
  }

  return { page: 'home' };
}

export function buildHashUrl(page: PageRoute, sectionId?: string): string {
  if (page === 'admin') {
    return getCmdHashUrl();
  }
  if (sectionId && ABOUT_SECTION_ALIASES[sectionId]) {
    return `#${ABOUT_SECTION_ALIASES[sectionId]}`;
  }
  if (sectionId) {
    return `#${page}/${sectionId}`;
  }
  return `#${page}`;
}

export function parseBrowserRoute(pathname: string, hash: string): ParsedHashRoute {
  if (hash && hash !== '#') {
    return parseHashRoute(hash);
  }
  const decoded = safeDecodeRouteSegment(pathname);
  if (!decoded && pathname) {
    return { page: 'home' };
  }
  const cleanPath = decoded
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/+/g, '/')
    .trim()
    .toLowerCase();
  if (!cleanPath || cleanPath === 'home' || cleanPath === 'index.html') {
    return { page: 'home' };
  }
  return parseHashRoute(`#${cleanPath}`);
}

export function buildBrowserUrl(page: PageRoute, sectionId?: string): string {
  if (page === 'admin') {
    return getCmdRoutePath();
  }
  if (sectionId && ABOUT_SECTION_ALIASES[sectionId]) {
    return `/about#${ABOUT_SECTION_ALIASES[sectionId]}`;
  }
  if (sectionId) {
    return `/${page}#${sectionId}`;
  }
  return page === 'home' ? '/' : `/${page}`;
}

export function getPageMetadata(
  page: PageRoute,
  sections?: Partial<CmsPageSectionsContent>
): { title: string } {
  const farmerServicesTitle = sections?.farmerServices?.heading || 'Farmer Services';
  const galleryTitle = sections?.gallery?.heading || 'Gallery';
  const mediaTitle = sections?.media?.heading || 'Media Centre';

  switch (page) {
    case 'shop':
      return { title: 'Shop Limuru Fresh & Relish Yoghurt | Limuru Dairy Co-op' };
    case 'about':
      return { title: 'About Us & Heritage Since 1962 | Limuru Dairy Co-op' };
    case 'farmer-services':
      return { title: `${farmerServicesTitle}, Collection Centres & Stockists | Limuru Dairy` };
    case 'gallery':
      return { title: `Cooperative Photo ${galleryTitle} | Limuru Dairy Co-op` };
    case 'media':
      return { title: `${mediaTitle} & Releases | Limuru Dairy Co-op` };
    case 'admin':
      return { title: 'Site cPanel & CMD Console | Limuru Dairy Co-op' };
    default:
      return { title: "Limuru Dairy Farmers' Co-operative Society | Limuru Fresh & Relish" };
  }
}

