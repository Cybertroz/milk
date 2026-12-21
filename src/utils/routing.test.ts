import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CMD_ROUTE_SLUG,
  buildBrowserUrl,
  buildHashUrl,
  getCmdHashUrl,
  getCmdLoginHashUrl,
  getCmdLoginRoutePath,
  getCmdRoutePath,
  getPageMetadata,
  isCmdRoutePath,
  parseBrowserRoute,
  parseHashRoute,
} from './routing';
import { filterCooperativeLocations } from './locations';

test('parseHashRoute maps top-level menu hashes cleanly', () => {
  assert.deepEqual(parseHashRoute(''), { page: 'home' });
  assert.deepEqual(parseHashRoute('#home'), { page: 'home' });
  assert.deepEqual(parseHashRoute('#about'), { page: 'about' });
  assert.deepEqual(parseHashRoute('#shop'), { page: 'shop' });
  assert.deepEqual(parseHashRoute('#gallery'), { page: 'gallery' });
  assert.deepEqual(parseHashRoute('#media'), { page: 'media' });
  assert.deepEqual(parseHashRoute('#farmer-services'), { page: 'farmer-services' });
  assert.deepEqual(parseHashRoute('#certifications'), { page: 'home' });
  assert.deepEqual(parseHashRoute('#admin'), { page: 'home' });
  assert.deepEqual(parseHashRoute('#cmd'), { page: 'home' });
  assert.deepEqual(parseHashRoute(getCmdHashUrl()), { page: 'admin' });
  assert.deepEqual(parseHashRoute(getCmdLoginHashUrl()), { page: 'admin-login' });
  assert.deepEqual(parseHashRoute('#cpanel-login'), { page: 'admin-login' });
});

test('parseHashRoute resolves short and prefixed About Us section links', () => {
  assert.deepEqual(parseHashRoute('#partnerships'), {
    page: 'about',
    sectionId: 'partnerships',
  });
  assert.deepEqual(parseHashRoute('#about/partnerships'), {
    page: 'about',
    sectionId: 'partnerships',
  });
  assert.deepEqual(parseHashRoute('#managers-message'), {
    page: 'about',
    sectionId: 'managers-message',
  });
  assert.deepEqual(parseHashRoute('#who-we-are'), {
    page: 'about',
    sectionId: 'who-we-are',
  });
  assert.deepEqual(parseHashRoute('#vision'), {
    page: 'about',
    sectionId: 'vision-values',
  });
});

test('parseHashRoute keeps active page when footer contact anchor is requested', () => {
  assert.deepEqual(parseHashRoute('#footer-contact'), { scrollFooter: true });
  assert.deepEqual(parseHashRoute('#contact'), { scrollFooter: true });
});

test('buildHashUrl creates clean short hashes for pages and About sections', () => {
  assert.equal(buildHashUrl('shop'), '#shop');
  assert.equal(buildHashUrl('about'), '#about');
  assert.equal(buildHashUrl('about', 'farm-to-cup'), '#farm-to-cup');
  assert.equal(buildHashUrl('about', 'vision-values'), '#vision-values');
  assert.equal(buildHashUrl('about', 'partnerships'), '#partnerships');
  assert.equal(buildHashUrl('admin-login'), `#${DEFAULT_CMD_ROUTE_SLUG}-login`);
});

test('parseBrowserRoute and buildBrowserUrl support clean SEO paths and fallback hashes', () => {
  assert.deepEqual(parseBrowserRoute('/', ''), { page: 'home' });
  assert.deepEqual(parseBrowserRoute('/shop', ''), { page: 'shop' });
  assert.deepEqual(parseBrowserRoute('/farmer-services', ''), { page: 'farmer-services' });
  assert.deepEqual(parseBrowserRoute('/about', '#partnerships'), {
    page: 'about',
    sectionId: 'partnerships',
  });
  assert.equal(buildBrowserUrl('home'), '/');
  assert.equal(buildBrowserUrl('shop'), '/shop');
  assert.equal(buildBrowserUrl('admin'), getCmdRoutePath());
  assert.equal(buildBrowserUrl('admin-login'), getCmdLoginRoutePath());
  assert.equal(buildHashUrl('admin'), `#${DEFAULT_CMD_ROUTE_SLUG}`);
  assert.deepEqual(parseBrowserRoute('/admin', ''), { page: 'home' });
  assert.deepEqual(parseBrowserRoute('/cmd', ''), { page: 'home' });
  assert.deepEqual(parseBrowserRoute('/%61dmin', ''), { page: 'home' });
  assert.deepEqual(parseBrowserRoute('/%E0%A4%A', ''), { page: 'home' });
  assert.deepEqual(parseBrowserRoute(getCmdRoutePath(), ''), { page: 'admin' });
  assert.deepEqual(parseBrowserRoute(getCmdLoginRoutePath(), ''), { page: 'admin-login' });
  assert.deepEqual(parseBrowserRoute('/cpanel-login', ''), { page: 'admin-login' });
  assert.deepEqual(parseBrowserRoute(`/${DEFAULT_CMD_ROUTE_SLUG.toUpperCase()}/`, ''), {
    page: 'admin',
  });
  assert.deepEqual(parseHashRoute('#maziwa-cmd%2d9k4p'), { page: 'admin' });
  assert.equal(isCmdRoutePath('/maziwa-cmd%2d9k4p', getCmdRoutePath()), true);
  assert.equal(isCmdRoutePath('/Maziwa-Cmd-9K4P///', getCmdRoutePath()), true);
  assert.equal(isCmdRoutePath('/maziwa-cmd-9k4p/sub', getCmdRoutePath()), true);
  assert.equal(isCmdRoutePath('/admin', getCmdRoutePath()), false);
  assert.equal(isCmdRoutePath('/%E0%A4%A', getCmdRoutePath()), false);
  assert.equal(buildBrowserUrl('about', 'partnerships'), '/about#partnerships');
  assert.match(getPageMetadata('shop').title, /Shop Limuru Fresh/i);
  assert.match(getPageMetadata('admin-login').title, /Site cPanel, CMD & Dispatch Admin/i);
});

test('filterCooperativeLocations filters collection centres and retail stockists', () => {
  const tigoni = filterCooperativeLocations('Tigoni', 'collection-centre');
  assert.equal(tigoni.length, 1);
  assert.equal(tigoni[0].id, 'tigoni-cooling');

  const stockists = filterCooperativeLocations('', 'stockist');
  assert.ok(stockists.length >= 4);
  assert.ok(stockists.every((loc) => loc.category === 'stockist'));
});

test('getPageMetadata uses custom cPanel page headings in browser document titles', async () => {
  const { createDefaultSiteContent, getResolvedPageSections } = await import('./siteContent');
  const baseSections = getResolvedPageSections(createDefaultSiteContent());
  const sections = {
    ...baseSections,
    farmerServices: {
      ...baseSections.farmerServices,
      heading: 'Extension Services',
    },
  };

  assert.equal(
    getPageMetadata('farmer-services', sections).title,
    'Extension Services, Collection Centres & Stockists | Limuru Dairy'
  );
});

