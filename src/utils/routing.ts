import type { PageRoute } from '../types/dairy';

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
  'strategic-plan': 'strategic-plan',
  objectives: 'strategic-plan',
  strategy: 'strategic-plan',
  history: 'history',
};

export function parseHashRoute(hash: string): ParsedHashRoute {
  const cleaned = hash.replace(/^#\/?/, '').trim().toLowerCase();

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

  if (cleaned === 'certifications') {
    return { page: 'certifications' };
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

  if (cleaned === 'admin') {
    return { page: 'admin' };
  }

  return { page: 'home' };
}

export function buildHashUrl(page: PageRoute, sectionId?: string): string {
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
  const cleanPath = pathname.replace(/^\/+|\/+$/g, '').trim().toLowerCase();
  if (!cleanPath || cleanPath === 'home' || cleanPath === 'index.html') {
    return { page: 'home' };
  }
  return parseHashRoute(`#${cleanPath}`);
}

export function buildBrowserUrl(page: PageRoute, sectionId?: string): string {
  if (sectionId && ABOUT_SECTION_ALIASES[sectionId]) {
    return `/about#${ABOUT_SECTION_ALIASES[sectionId]}`;
  }
  if (sectionId) {
    return `/${page}#${sectionId}`;
  }
  return page === 'home' ? '/' : `/${page}`;
}

export function getPageMetadata(page: PageRoute): { title: string } {
  switch (page) {
    case 'shop':
      return { title: 'Shop Limuru Fresh & Relish Yoghurt | Limuru Dairy Co-op' };
    case 'about':
      return { title: 'About Us & Heritage Since 1962 | Limuru Dairy Co-op' };
    case 'farmer-services':
      return { title: 'Farmer Services, Collection Centres & Stockists | Limuru Dairy' };
    case 'certifications':
      return { title: 'KEBS & Kenya Dairy Board Certifications | Limuru Dairy' };
    case 'gallery':
      return { title: 'Cooperative Photo Gallery | Limuru Dairy Co-op' };
    case 'media':
      return { title: 'Media Centre & Releases | Limuru Dairy Co-op' };
    case 'admin':
      return { title: 'Dispatch Admin Portal | Limuru Dairy Co-op' };
    default:
      return { title: "Limuru Dairy Farmers' Co-operative Society | Limuru Fresh & Relish" };
  }
}

