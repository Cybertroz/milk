import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBrowserUrl,
  buildHashUrl,
  getPageMetadata,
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
  assert.deepEqual(parseHashRoute('#certifications'), { page: 'certifications' });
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
  assert.equal(buildBrowserUrl('about', 'partnerships'), '/about#partnerships');
  assert.match(getPageMetadata('shop').title, /Shop Limuru Fresh/i);
});

test('filterCooperativeLocations filters collection centres and retail stockists', () => {
  const tigoni = filterCooperativeLocations('Tigoni', 'collection-centre');
  assert.equal(tigoni.length, 1);
  assert.equal(tigoni[0].id, 'tigoni-cooling');

  const stockists = filterCooperativeLocations('', 'stockist');
  assert.ok(stockists.length >= 4);
  assert.ok(stockists.every((loc) => loc.category === 'stockist'));
});

