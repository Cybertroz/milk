import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, MessageCircle, ShoppingBag, X } from 'lucide-react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { CustomModulesSection } from './components/CustomModulesSection';
import { MilkClickRipple } from './components/MilkClickRipple';
import { SiteContentProvider, useSiteContent } from './context/SiteContentContext';
import { getResolvedPageSections } from './utils/siteContent';
import type {
  AuthUser,
  CartItem,
  ContactTopic,
  DeliveryWindowId,
  DeliveryZoneId,
  FlavourKey,
  PageRoute,
  Product,
} from './types/dairy';
import type { LegalPolicyTab } from './components/LegalPolicyModal';

const AboutPage = lazy(() =>
  import('./components/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const AdminDispatchPage = lazy(() =>
  import('./components/AdminDispatchPage').then((m) => ({ default: m.AdminDispatchPage }))
);
const AdminLoginPage = lazy(() =>
  import('./components/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
import type { AuthenticatedAdminResult } from './components/AdminPasscodeChallengeModal';
const CartDrawer = lazy(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const ContactInquiryModal = lazy(() =>
  import('./components/ContactInquiryModal').then((m) => ({ default: m.ContactInquiryModal }))
);
const FarmerServicesPage = lazy(() =>
  import('./components/FarmerServicesPage').then((m) => ({ default: m.FarmerServicesPage }))
);
const GalleryPage = lazy(() =>
  import('./components/GalleryPage').then((m) => ({ default: m.GalleryPage }))
);
const LegalPolicyModal = lazy(() =>
  import('./components/LegalPolicyModal').then((m) => ({ default: m.LegalPolicyModal }))
);
const MediaPage = lazy(() =>
  import('./components/MediaPage').then((m) => ({ default: m.MediaPage }))
);
const ShopPage = lazy(() =>
  import('./components/ShopPage').then((m) => ({ default: m.ShopPage }))
);
const QuickViewModal = lazy(() =>
  import('./components/ShopPage').then((m) => ({ default: m.QuickViewModal }))
);
const UserProfileModal = lazy(() =>
  import('./components/UserProfileModal').then((m) => ({ default: m.UserProfileModal }))
);
import {
  buildWhatsAppOrderUrl,
  calculateCartSummary,
  getCartQuantityMap,
} from './utils/catalog';
import {
  getFreeDeliveryThresholdKes,
  getVisibleDeliveryZones,
  getVisibleProducts,
} from './utils/siteContent';
import { getStoredOrderHistory, SEED_PAST_ORDERS } from './utils/orderStorage';
import { loadDeliveryPrefs, saveDeliveryPrefs } from './utils/deliveryPrefs';
import { MAX_ITEM_QUANTITY } from './utils/security';
import {
  buildBrowserUrl,
  buildHashUrl,
  getPageMetadata,
  parseBrowserRoute,
} from './utils/routing';
import { buildApiHeaders, getRuntimeConfig, resolveApiUrl, resolveAssetUrl } from './utils/wpConfig';

const SEED_ORDER_NUMS = new Set(SEED_PAST_ORDERS.map((o) => o.orderNumber));

const CART_STORAGE_KEY = 'limuru_dairy_cart_v1';

interface FlyingToken {
  id: number;
  image: string;
  startX: number;
  startY: number;
  deltaX: number;
  deltaY: number;
}

function DocumentTitleSync({ activePage }: { activePage: PageRoute }) {
  const { siteContent } = useSiteContent();
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const meta = getPageMetadata(activePage, getResolvedPageSections(siteContent));
    document.title = meta.title;
    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector<HTMLMetaElement>(selector);
      if (el) el.setAttribute('content', content);
    };
    setMeta('meta[name="description"]', meta.description);
    setMeta('meta[property="og:title"]', meta.title);
    setMeta('meta[property="og:description"]', meta.description);
    setMeta('meta[name="twitter:title"]', meta.title);
    setMeta('meta[name="twitter:description"]', meta.description);
    if (activePage !== 'admin' && activePage !== 'admin-login' && typeof window !== 'undefined') {
      const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
      setMeta('meta[property="og:url"]', canonicalUrl);
      const canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (canonicalLink) canonicalLink.setAttribute('href', canonicalUrl);
    }
  }, [activePage, siteContent]);
  return null;
}

function PageRouteFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20" aria-busy="true">
      <div className="h-4 w-32 bg-[#e8f5fc] mb-4" />
      <div className="h-10 w-72 max-w-full bg-[#eef8fe] mb-8" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="h-64 bg-[#f4fafe] border border-[#0a74b5]/10" />
        <div className="h-64 bg-[#f4fafe] border border-[#0a74b5]/10 hidden sm:block" />
        <div className="h-64 bg-[#f4fafe] border border-[#0a74b5]/10 hidden lg:block" />
      </div>
    </div>
  );
}

function RouteRevealBoundary({
  routeKey,
  pendingSection,
  onSectionHandled,
  children,
}: {
  routeKey: PageRoute;
  pendingSection?: string;
  onSectionHandled: () => void;
  children: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;

    const targets = Array.from(
      container.querySelectorAll<HTMLElement>(
        '.heading-underline, [data-reveal="up"], [data-reveal="curtain"]'
      )
    );
    if (targets.length === 0) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '80px 0px 40px 0px' }
    );

    targets.forEach((el) => {
      el.classList.remove('is-visible');
      observer.observe(el);
    });

    const fallbackTimer = window.setTimeout(() => {
      targets.forEach((el) => el.classList.add('is-visible'));
    }, 450);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, [routeKey]);

  useEffect(() => {
    if (routeKey === 'about' && pendingSection) {
      const timer = window.setTimeout(() => {
        const target = document.getElementById(pendingSection);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        onSectionHandled();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [routeKey, pendingSection, onSectionHandled]);

  return (
    <div
      ref={containerRef}
      key={routeKey}
      id={`page-${routeKey}`}
      data-page-block={routeKey}
      className="page-block animate-page-in relative w-full overflow-x-clip"
    >
      {children}
    </div>
  );
}

function AppContent() {
  const { siteContent } = useSiteContent();
  const liveProducts = useMemo(() => getVisibleProducts(siteContent), [siteContent]);
  const liveZones = useMemo(() => getVisibleDeliveryZones(siteContent), [siteContent]);
  const freeDeliveryThresholdKes = useMemo(
    () => getFreeDeliveryThresholdKes(siteContent),
    [siteContent]
  );
  const initialRoute = (() => {
    const wpPage = getRuntimeConfig().initialPage;
    if (typeof window !== 'undefined') {
      const parsed = parseBrowserRoute(window.location.pathname, window.location.hash);
      if (parsed.scrollFooter) return { page: 'home' as PageRoute, scrollFooter: true };
      if (parsed.page && (parsed.page !== 'home' || parsed.sectionId || !wpPage)) {
        return { page: parsed.page, sectionId: parsed.sectionId, scrollFooter: false };
      }
    }
    return wpPage
      ? { page: wpPage, scrollFooter: false }
      : { page: 'home' as PageRoute, scrollFooter: false };
  })();
  const [activePage, setActivePage] = useState<PageRoute>(initialRoute.page);
  const [pendingSection, setPendingSection] = useState<string | undefined>(
    initialRoute.sectionId
  );
  const [shopFlavour, setShopFlavour] = useState<FlavourKey>('all');
  const [shopInitialMode, setShopInitialMode] = useState<'retail' | 'wholesale'>('retail');
  const [preferredZoneId, setPreferredZoneId] = useState<DeliveryZoneId>(
    () => loadDeliveryPrefs().zoneId
  );
  const [preferredWindowId, setPreferredWindowId] = useState<DeliveryWindowId>(
    () => loadDeliveryPrefs().windowId
  );
  const [hasScrolledPastHero, setHasScrolledPastHero] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (entry): entry is CartItem =>
            Boolean(entry) &&
            typeof entry.productId === 'string' &&
            entry.productId.trim().length > 0 &&
            Number.isFinite(Number(entry.quantity)) &&
            Number(entry.quantity) > 0
        )
        .map((entry) => ({
          productId: entry.productId.trim(),
          quantity: Math.min(MAX_ITEM_QUANTITY, Math.floor(Number(entry.quantity))),
        }));
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [hasOpenedCart, setHasOpenedCart] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [hasOpenedProfile, setHasOpenedProfile] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactTopic, setContactTopic] = useState<ContactTopic>('stockist-application');
  const [legalOpen, setLegalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalPolicyTab>('privacy');
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AuthenticatedAdminResult | null>(null);
  const [orderHistoryCount, setOrderHistoryCount] = useState<number>(() => {
    try {
      return getStoredOrderHistory().length;
    } catch {
      return 0;
    }
  });
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [flyingTokens, setFlyingTokens] = useState<FlyingToken[]>([]);
  const [recentlyAddedIds, setRecentlyAddedIds] = useState<Record<string, boolean>>({});
  const [revealReady, setRevealReady] = useState(false);
  const [cartToast, setCartToast] = useState<{
    id: number;
    name: string;
    size: string;
    priceKes: number;
    quantity: number;
  } | null>(null);

  const appRootRef = useRef<HTMLDivElement | null>(null);
  const cartBtnRef = useRef<HTMLButtonElement | null>(null);
  const flySeqRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const addedTimersRef = useRef<Record<string, number>>({});

  // Hydrate server-verified HttpOnly email session cleanly on mount (tokens never touch localStorage)
  useEffect(() => {
    let cancelled = false;
    fetch(resolveApiUrl('/api/auth/me'), {
      credentials: 'same-origin',
      headers: buildApiHeaders({}),
    })
      .then(async (res) => {
        const contentType = res.headers.get('content-type') ?? '';
        if (!res.ok || !contentType.includes('application/json')) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          user?: AuthUser | null;
        };
        if (!cancelled && data.authenticated && data.user) {
          setAuthUser(data.user);
        }
      })
      .catch(() => {
        // Static preview without backend route: fail open smoothly
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSignedIn = useCallback((user: AuthUser, token?: string) => {
    setAuthUser(user);
    setSessionToken(token ?? null);
  }, []);

  const refreshOrderBadgeCount = useCallback(async (user: AuthUser | null, token?: string | null) => {
    if (!user) {
      setOrderHistoryCount(getStoredOrderHistory().length);
      return;
    }
    const localNonSeed = getStoredOrderHistory().filter(
      (o) => !SEED_ORDER_NUMS.has(o.orderNumber)
    ).length;
    setOrderHistoryCount(localNonSeed);
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(resolveApiUrl('/api/orders/my'), {
        credentials: 'same-origin',
        headers: buildApiHeaders(headers),
      });
      if (!res.ok) return;
      const ct = res.headers.get('content-type') ?? '';
      if (!ct.includes('application/json')) return;
      const data = (await res.json()) as { orders?: unknown[] };
      if (Array.isArray(data.orders)) {
        setOrderHistoryCount(Math.max(data.orders.length, localNonSeed));
      }
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    void refreshOrderBadgeCount(authUser, sessionToken);
  }, [authUser, sessionToken, refreshOrderBadgeCount]);

  const handleSignOut = useCallback(() => {
    setAuthUser(null);
    setSessionToken(null);
    setAdminSession(null);
    fetch(resolveApiUrl('/api/auth/logout'), {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
    }).catch(() => {
      // Ignore network/static preview errors
    });
  }, []);

  // Sync cart to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  // Sync document.title fallback, search-engine robots directive, and referrer policy for private CMD/cPanel route
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = getPageMetadata(activePage).title;
    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.setAttribute('name', 'robots');
      document.head.appendChild(robotsMeta);
    }
    const isPrivateAdminPage = activePage === 'admin' || activePage === 'admin-login';
    robotsMeta.setAttribute(
      'content',
      isPrivateAdminPage ? 'noindex, nofollow, noarchive' : 'index, follow'
    );

    let referrerMeta = document.querySelector('meta[name="referrer"]');
    if (!referrerMeta) {
      referrerMeta = document.createElement('meta');
      referrerMeta.setAttribute('name', 'referrer');
      document.head.appendChild(referrerMeta);
    }
    referrerMeta.setAttribute(
      'content',
      isPrivateAdminPage ? 'no-referrer' : 'strict-origin-when-cross-origin'
    );
  }, [activePage]);

  // Listen to browser hash/history changes so Back/Forward, clean paths, and direct hashes switch blocks smoothly
  useEffect(() => {
    const applyBrowserRoute = () => {
      const next = parseBrowserRoute(window.location.pathname, window.location.hash);
      setCartOpen(false);
      setProfileOpen(false);
      setQuickViewProduct(null);

      if (next.scrollFooter) {
        const footer = document.getElementById('footer-contact');
        if (footer) {
          footer.scrollIntoView({ behavior: 'smooth' });
        }
        return;
      }

      if (next.page) {
        setActivePage(next.page);
        setPendingSection(next.sectionId);
        if (!next.sectionId) {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      }
    };

    window.addEventListener('hashchange', applyBrowserRoute);
    window.addEventListener('popstate', applyBrowserRoute);
    return () => {
      window.removeEventListener('hashchange', applyBrowserRoute);
      window.removeEventListener('popstate', applyBrowserRoute);
    };
  }, []);

  // Scroll to footer if initial URL targeted #footer-contact
  useEffect(() => {
    if (!initialRoute.scrollFooter) return;
    const timer = window.setTimeout(() => {
      document.getElementById('footer-contact')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clean up Added feedback timers on unmount
  useEffect(() => {
    return () => {
      Object.values(addedTimersRef.current).forEach((timerId) => {
        window.clearTimeout(timerId);
      });
    };
  }, []);

  // Enable scroll reveal animations once mounted
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setRevealReady(true);
    }
  }, []);

  // Show mobile sticky action bar only after scrolling past hero (or when cart has items / off-home)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => {
      setHasScrolledPastHero(window.scrollY > 240);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [activePage]);

  const handleSectionHandled = useCallback(() => {
    setPendingSection(undefined);
  }, []);

  const navigateTo = useCallback((page: PageRoute, sectionId?: string) => {
    setCartOpen(false);
    setQuickViewProduct(null);
    const runtimeCfg = getRuntimeConfig();
    const isWpEmbed = Boolean(runtimeCfg.assetBaseUrl || runtimeCfg.apiBaseUrl);

    if (isWpEmbed) {
      const targetHash = buildHashUrl(page, sectionId);
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    } else {
      const targetUrl = buildBrowserUrl(page, sectionId);
      const currentUrl = `${window.location.pathname}${window.location.hash}`;
      if (currentUrl !== targetUrl) {
        window.history.pushState(null, '', targetUrl);
      }
    }

    setActivePage(page);
    setPendingSection(sectionId);
    if (!sectionId) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleNavigateShop = useCallback(
    (flavour: FlavourKey = 'all') => {
      setShopFlavour(flavour);
      setShopInitialMode('retail');
      navigateTo('shop');
    },
    [navigateTo]
  );

  const handleNavigateWholesale = useCallback(() => {
    setShopFlavour('all');
    setShopInitialMode('wholesale');
    navigateTo('shop');
  }, [navigateTo]);

  const handleScrollToFooter = useCallback(() => {
    if (window.location.hash !== '#footer-contact') {
      window.location.hash = '#footer-contact';
    }
    const footer = document.getElementById('footer-contact');
    if (footer) {
      footer.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const triggerFlyToCart = useCallback(
    (image: string, sourceEl?: HTMLElement | null) => {
      if (typeof window === 'undefined') return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (!sourceEl || !cartBtnRef.current) return;

      // Prefer launching directly from the product photo inside the clicked card when available
      const cardPhoto = sourceEl
        .closest('article')
        ?.querySelector<HTMLElement>('img');
      const originEl = cardPhoto ?? sourceEl;

      const srcRect = originEl.getBoundingClientRect();
      const destRect = cartBtnRef.current.getBoundingClientRect();
      const startX = srcRect.left + srcRect.width / 2 - 24;
      const startY = srcRect.top + srcRect.height / 2 - 24;
      const deltaX = destRect.left + destRect.width / 2 - (startX + 24);
      const deltaY = destRect.top + destRect.height / 2 - (startY + 24);

      const id = ++flySeqRef.current;
      setFlyingTokens((prev) => [
        ...prev,
        { id, image: resolveAssetUrl(image), startX, startY, deltaX, deltaY },
      ]);

      window.setTimeout(() => {
        setFlyingTokens((prev) => prev.filter((item) => item.id !== id));
      }, 680);
    },
    []
  );

  const handleAddToCart = useCallback(
    (product: Product, sourceEl?: HTMLElement | null, quantity = 1) => {
      const safeQty = Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.floor(quantity)));
      setCart((prev) => {
        const existing = prev.find((item) => item.productId === product.id);
        if (existing) {
          return prev.map((item) =>
            item.productId === product.id
              ? {
                  ...item,
                  quantity: Math.min(MAX_ITEM_QUANTITY, item.quantity + safeQty),
                }
              : item
          );
        }
        return [...prev, { productId: product.id, quantity: safeQty }];
      });
      triggerFlyToCart(product.image, sourceEl);

      // Briefly flip clicked Add-to-cart buttons for this product to "Added ✓"
      if (addedTimersRef.current[product.id]) {
        window.clearTimeout(addedTimersRef.current[product.id]);
      }
      setRecentlyAddedIds((prev) => ({ ...prev, [product.id]: true }));
      addedTimersRef.current[product.id] = window.setTimeout(() => {
        setRecentlyAddedIds((prev) => {
          const next = { ...prev };
          delete next[product.id];
          return next;
        });
      }, 1600);

      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setCartToast({
        id: Date.now(),
        name: product.name,
        size: product.size,
        priceKes: product.priceKes * safeQty,
        quantity: safeQty,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setCartToast(null);
      }, 3200);
    },
    [triggerFlyToCart]
  );

  const handleUpdateQty = useCallback((productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? {
                ...item,
                quantity: Math.min(MAX_ITEM_QUANTITY, item.quantity + delta),
              }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const handleSetQty = useCallback((productId: string, quantity: number) => {
    const cleanQty = Math.min(MAX_ITEM_QUANTITY, Math.max(0, Math.floor(quantity || 0)));
    setCart((prev) => {
      const exists = prev.some((item) => item.productId === productId);
      if (cleanQty <= 0) {
        return prev.filter((item) => item.productId !== productId);
      }
      if (!exists) {
        return [...prev, { productId, quantity: cleanQty }];
      }
      return prev.map((item) =>
        item.productId === productId ? { ...item, quantity: cleanQty } : item
      );
    });
  }, []);

  const handleRemoveItem = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const handleClearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartQuantities = useMemo(() => getCartQuantityMap(cart), [cart]);
  const cartSummary = useMemo(
    () =>
      calculateCartSummary(cart, preferredZoneId, liveProducts, {
        deliveryZones: liveZones,
        freeDeliveryThresholdKes,
      }),
    [cart, preferredZoneId, liveProducts, liveZones, freeDeliveryThresholdKes]
  );
  const { itemCount } = cartSummary;

  const openCart = useCallback(() => {
    setHasOpenedCart(true);
    setCartOpen(true);
  }, []);

  const handleDeliveryPrefsChange = useCallback(
    (zoneId: DeliveryZoneId, windowId: DeliveryWindowId) => {
      setPreferredZoneId(zoneId);
      setPreferredWindowId(windowId);
      saveDeliveryPrefs({ zoneId, windowId });
    },
    []
  );

  const openProfile = useCallback(() => {
    void refreshOrderBadgeCount(authUser, sessionToken);
    setHasOpenedProfile(true);
    setProfileOpen(true);
  }, [authUser, sessionToken, refreshOrderBadgeCount]);

  const openContactModal = useCallback((topic: ContactTopic = 'stockist-application') => {
    setContactTopic(topic);
    setContactOpen(true);
  }, []);

  const openLegalModal = useCallback((tab: LegalPolicyTab = 'privacy') => {
    setLegalTab(tab);
    setLegalOpen(true);
  }, []);

  const handleQuickView = useCallback((product: Product) => {
    setQuickViewProduct(product);
  }, []);

  const handleCloseQuickView = useCallback(() => {
    setQuickViewProduct(null);
  }, []);

  const isStandaloneAdminScreen =
    activePage === 'admin-login' || (activePage === 'admin' && !adminSession);

  return (
    <>
    <DocumentTitleSync activePage={activePage} />
    <div
      ref={appRootRef}
      className={`limuru-dairy-app min-h-screen flex flex-col bg-white text-[#0d2433] ${
        revealReady ? 'reveal-ready' : ''
      }`}
    >
      {!isStandaloneAdminScreen && (
        <Header
          activePage={activePage}
          cartCount={itemCount}
          cartSubtotalKes={cartSummary.subtotalKes}
          orderCount={orderHistoryCount}
          authUser={authUser}
          cartBtnRef={cartBtnRef}
          onNavigate={navigateTo}
          onSelectFlavour={handleNavigateShop}
          onQuickViewProduct={handleQuickView}
          onAddToCart={handleAddToCart}
          onScrollToFooter={handleScrollToFooter}
          onOpenCart={openCart}
          onOpenProfile={openProfile}
        />
      )}

      <main className="relative z-10 flex-1 overflow-x-clip">
        <Suspense fallback={<PageRouteFallback />}>
          <RouteRevealBoundary
            routeKey={activePage}
            pendingSection={pendingSection}
            onSectionHandled={handleSectionHandled}
          >
            {activePage === 'home' && (
              <HomePage
                isActivePage={true}
                onNavigate={navigateTo}
                onNavigateShop={handleNavigateShop}
                onNavigateWholesale={handleNavigateWholesale}
                onAddToCart={handleAddToCart}
                onQuickView={handleQuickView}
                recentlyAddedIds={recentlyAddedIds}
              />
            )}

            {activePage === 'about' && <AboutPage onNavigate={navigateTo} />}

            {activePage === 'farmer-services' && (
              <>
                <CustomModulesSection page="farmer-services" placement="top" onNavigate={navigateTo} />
                <FarmerServicesPage
                  onNavigate={navigateTo}
                  onApplyStockist={() => openContactModal('stockist-application')}
                />
                <CustomModulesSection page="farmer-services" placement="bottom" onNavigate={navigateTo} />
              </>
            )}

            {activePage === 'shop' && (
              <>
                <CustomModulesSection page="shop" placement="top" onNavigate={navigateTo} />
                <ShopPage
                  initialFlavour={shopFlavour}
                  initialMode={shopInitialMode}
                  cartQuantities={cartQuantities}
                  onAddToCart={handleAddToCart}
                  onUpdateQty={handleUpdateQty}
                  onSetQty={handleSetQty}
                  onOpenCart={openCart}
                  recentlyAddedIds={recentlyAddedIds}
                  quickViewProduct={quickViewProduct}
                  onOpenQuickView={handleQuickView}
                  onCloseQuickView={handleCloseQuickView}
                />
                <CustomModulesSection page="shop" placement="bottom" onNavigate={navigateTo} />
              </>
            )}

            {activePage === 'gallery' && <GalleryPage onNavigate={navigateTo} />}

            {activePage === 'media' && <MediaPage onNavigate={navigateTo} />}

            {activePage === 'admin-login' && (
              <AdminLoginPage
                authUser={authUser}
                sessionToken={sessionToken}
                onAuthenticated={(session) => {
                  setAdminSession(session);
                  navigateTo('admin');
                }}
                onEmailSessionUpdated={handleSignedIn}
                onNavigate={navigateTo}
              />
            )}

            {activePage === 'admin' && (
              <AdminDispatchPage
                authUser={authUser}
                sessionToken={sessionToken}
                initialAdminSession={adminSession}
                onSessionChange={setAdminSession}
                onEmailSessionUpdated={handleSignedIn}
                onNavigate={navigateTo}
              />
            )}
          </RouteRevealBoundary>
        </Suspense>
      </main>

      {!isStandaloneAdminScreen && (
        <div className={!cartOpen ? 'pb-16 md:pb-20' : ''}>
          <Footer
            onNavigate={navigateTo}
            onOpenContact={openContactModal}
            onOpenLegal={openLegalModal}
          />
        </div>
      )}

      {/* Contact / Stockist Inquiry Modal */}
      {contactOpen && (
        <Suspense fallback={null}>
          <ContactInquiryModal
            isOpen={contactOpen}
            initialTopic={contactTopic}
            onClose={() => setContactOpen(false)}
          />
        </Suspense>
      )}

      {/* Legal Policy Modal (Privacy DPA 2019, Terms, Cold-Chain Returns) */}
      {legalOpen && (
        <Suspense fallback={null}>
          <LegalPolicyModal
            isOpen={legalOpen}
            initialTab={legalTab}
            onClose={() => setLegalOpen(false)}
          />
        </Suspense>
      )}

      {/* Global Quick View Modal when opened from Home Page */}
      {activePage !== 'shop' && quickViewProduct && (
        <Suspense fallback={null}>
          <QuickViewModal
            product={quickViewProduct}
            onClose={handleCloseQuickView}
            onSelectProduct={handleQuickView}
            onAddToCart={handleAddToCart}
          />
        </Suspense>
      )}

      {/* Slide-out Cart Drawer (lazy-mounted on first open) */}
      {(cartOpen || hasOpenedCart) && (
        <Suspense fallback={null}>
          <CartDrawer
            isOpen={cartOpen}
            cart={cart}
            authUser={authUser}
            sessionToken={sessionToken}
            initialZoneId={preferredZoneId}
            initialWindowId={preferredWindowId}
            onDeliveryPrefsChange={handleDeliveryPrefsChange}
            onSignedIn={handleSignedIn}
            onSignOut={handleSignOut}
            onClose={() => {
              setCartOpen(false);
              void refreshOrderBadgeCount(authUser, sessionToken);
            }}
            onUpdateQty={handleUpdateQty}
            onSetQty={handleSetQty}
            onRemoveItem={handleRemoveItem}
            onClearCart={() => {
              handleClearCart();
              void refreshOrderBadgeCount(authUser, sessionToken);
            }}
            onGoShop={() => handleNavigateShop('all')}
            onOpenProfile={() => {
              setCartOpen(false);
              openProfile();
            }}
          />
        </Suspense>
      )}

      {/* User Profile & Cached My Orders Modal (lazy-mounted on first open) */}
      {(profileOpen || hasOpenedProfile) && (
        <Suspense fallback={null}>
          <UserProfileModal
            isOpen={profileOpen}
            authUser={authUser}
            sessionToken={sessionToken}
            onSignedIn={handleSignedIn}
            onSignOut={handleSignOut}
            onClose={() => {
              setProfileOpen(false);
              void refreshOrderBadgeCount(authUser, sessionToken);
            }}
            onOrdersCleared={() => setOrderHistoryCount(0)}
            onReorder={(items) => {
              for (const item of items) {
                const product = liveProducts.find((p) => p.id === item.productId);
                if (product) {
                  handleAddToCart(product, null, item.quantity);
                }
              }
            }}
            onGoShop={() => handleNavigateShop('all')}
            onNavigateAdminLogin={() => navigateTo('admin-login')}
          />
        </Suspense>
      )}

      {/* Desktop Persistent Bottom Checkout Bar whenever basket has items */}
      {!isStandaloneAdminScreen && itemCount > 0 && !cartOpen && (
        <div
          data-testid="floating-checkout-bar"
          className="print-hide hidden md:flex fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[55] w-[calc(100vw-1.5rem)] max-w-lg bg-[#0d2433] text-white border border-[#27a8ec]/50 shadow-[0_18px_48px_-12px_rgba(13,36,51,0.55)] px-4 py-3 items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-[#27a8ec] text-[#0d2433] inline-flex items-center justify-center shrink-0 font-extrabold text-sm tabular-nums">
              {itemCount}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-white tabular-nums truncate">
                Basket: KES {cartSummary.subtotalKes}
              </div>
              <div className="text-[11px] text-[#8fd5f7] truncate">
                {cartSummary.qualifiesFreeDelivery
                  ? `Free delivery unlocked (≥ KES ${cartSummary.freeDeliveryThresholdKes})`
                  : `Add KES ${cartSummary.remainingForFreeDeliveryKes} for free delivery`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={buildWhatsAppOrderUrl(
                cart,
                {
                  deliveryZoneId: preferredZoneId,
                  deliveryWindowId: preferredWindowId,
                },
                liveProducts,
                { deliveryZones: liveZones, freeDeliveryThresholdKes }
              )}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Send basket directly on WhatsApp"
              className="w-9 h-9 inline-flex items-center justify-center bg-[#16a34a] hover:bg-[#15803d] text-white transition-colors"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={openCart}
              data-testid="floating-checkout-btn"
              className="btn-shine inline-flex items-center gap-1.5 bg-[#27a8ec] hover:bg-white text-[#0d2433] text-xs font-extrabold uppercase tracking-wider px-4 py-2.5 cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Checkout</span>
            </button>
          </div>
        </div>
      )}

      {/* Sleek Mobile Sticky Bottom Action Bar: Cart + WhatsApp (appears after hero scroll, off-home, or with items) */}
      {!isStandaloneAdminScreen && !cartOpen && (itemCount > 0 || activePage !== 'home' || hasScrolledPastHero) && (
        <div
          data-testid="mobile-bottom-bar"
          className="md:hidden print-hide fixed bottom-0 inset-x-0 z-[55] bg-[#0d2433] text-white border-t border-[#27a8ec]/40 px-3 py-1.5 flex items-center gap-2 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
        >
          <button
            type="button"
            onClick={openCart}
            data-testid="mobile-bar-cart-btn"
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#27a8ec] hover:bg-white text-[#0d2433] text-xs font-extrabold tracking-wide px-3 py-2 cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate tabular-nums">
              {itemCount > 0 ? `Cart (${itemCount}) · KES ${cartSummary.subtotalKes}` : 'View Cart'}
            </span>
          </button>
          <a
            href={
              itemCount > 0
                ? buildWhatsAppOrderUrl(
                    cart,
                    {
                      deliveryZoneId: preferredZoneId,
                      deliveryWindowId: preferredWindowId,
                    },
                    liveProducts,
                    { deliveryZones: liveZones, freeDeliveryThresholdKes }
                  )
                : 'https://wa.me/254713833814'
            }
            target="_blank"
            rel="noopener noreferrer"
            data-testid="mobile-bar-whatsapp-link"
            className="shrink-0 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold px-3.5 py-2 transition-colors"
          >
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>WhatsApp Order</span>
          </a>
        </div>
      )}

      {/* Top-right Add-to-Cart confirmation toast */}
      {cartToast && !cartOpen && (
        <div
          key={cartToast.id}
          role="status"
          aria-live="polite"
          data-testid="cart-toast"
          className="print-hide animate-toast-in fixed top-24 right-[max(1rem,env(safe-area-inset-right))] sm:right-[max(2rem,env(safe-area-inset-right))] z-[65] max-w-sm w-[calc(100vw-2rem)] sm:w-auto bg-white border border-[#27a8ec] shadow-[0_18px_44px_-16px_rgba(13,36,51,0.28)] p-3.5 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <CheckCircle2 className="w-5 h-5 text-[#0a74b5] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#0d2433] truncate">
                Added {cartToast.quantity > 1 ? `${cartToast.quantity}× ` : ''}
                {cartToast.name}
              </div>
              <div className="text-[11px] font-semibold text-[#0a74b5] tabular-nums mt-0.5">
                {cartToast.size} · KES {cartToast.priceKes}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCartToast(null);
                openCart();
              }}
              className="px-2.5 py-1.5 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              View cart
            </button>
            <button
              type="button"
              onClick={() => setCartToast(null)}
              aria-label="Dismiss notification"
              className="p-1 text-[#0d2433]/55 hover:text-[#0d2433] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Fly-to-cart visual particles */}
      {flyingTokens.map((token) => (
        <img
          key={token.id}
          src={token.image}
          alt=""
          width={48}
          height={48}
          loading="lazy"
          decoding="async"
          aria-hidden="true"
          className="animate-fly-cart pointer-events-none fixed z-[70] w-12 h-12 rounded-lg object-contain p-1 border border-[#27a8ec] bg-[#eef8fe] shadow-md"
          style={
            {
              left: `${token.startX}px`,
              top: `${token.startY}px`,
              '--fly-x': `${token.deltaX}px`,
              '--fly-y': `${token.deltaY}px`,
            } as React.CSSProperties
          }
        />
      ))}

      {/* Global interactive pointer milk splash overlay */}
      {!isStandaloneAdminScreen && <MilkClickRipple />}
    </div>
    </>
  );
}

export default function App() {
  return (
    <SiteContentProvider>
      <AppContent />
    </SiteContentProvider>
  );
}
