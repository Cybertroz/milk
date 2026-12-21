import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { ABOUT_NAV_ITEMS } from '../content/dairyContent';
import type { AuthUser, FlavourKey, PageRoute, Product } from '../types/dairy';
import {
  getFlavourAccentColor,
  getFlavourCardGroups,
} from '../utils/catalog';
import { buildBrowserUrl, buildHashUrl } from '../utils/routing';
import { useSiteContent } from '../context/SiteContentContext';
import {
  getResolvedPageSections,
  getVisibleProducts,
} from '../utils/siteContent';
import { LimuruDairyLogo, ResilientImage } from './BrandMark';
import { MilkFluidCanvas, type MilkFluidCanvasHandle } from './MilkFluidCanvas';

interface HeaderProps {
  activePage: PageRoute;
  cartCount: number;
  cartSubtotalKes?: number;
  orderCount?: number;
  authUser?: AuthUser | null;
  cartBtnRef: React.RefObject<HTMLButtonElement | null>;
  onNavigate: (page: PageRoute, sectionId?: string) => void;
  onSelectFlavour?: (flavour: FlavourKey) => void;
  onQuickViewProduct?: (product: Product) => void;
  onAddToCart?: (product: Product, sourceEl?: HTMLElement | null) => void;
  onScrollToFooter: () => void;
  onOpenCart: () => void;
  onOpenProfile?: () => void;
}

export function Header({
  activePage,
  cartCount,
  cartSubtotalKes = 0,
  orderCount = 0,
  authUser = null,
  cartBtnRef,
  onNavigate,
  onSelectFlavour,
  onQuickViewProduct,
  onAddToCart,
  onScrollToFooter,
  onOpenCart,
  onOpenProfile,
}: HeaderProps) {
  const { siteContent } = useSiteContent();
  const resolvedSections = useMemo(() => getResolvedPageSections(siteContent), [siteContent]);
  const farmerServicesLabel = resolvedSections.farmerServices.heading || 'Farmer Services';
  const galleryLabel = resolvedSections.gallery.heading || 'Gallery';
  const mediaLabel = resolvedSections.media.heading || 'Media Centre';

  const quickPages = useMemo<Array<{ label: string; subtitle: string; page: PageRoute }>>(
    () => [
      { label: 'Shop Dairy Packs', subtitle: 'Relish Yoghurts, 90-Day Milk & Wholesale', page: 'shop' },
      { label: farmerServicesLabel, subtitle: 'LIMDA Feeds, AI & Vet Extension', page: 'farmer-services' },
      { label: `Photo ${galleryLabel}`, subtitle: 'CSR, Processing Plant & Farms', page: 'gallery' },
      { label: mediaLabel, subtitle: 'Cooperative News & Awards', page: 'media' },
      { label: 'Dispatch & cPanel Login', subtitle: 'Dispatch Staff, Owner CMD & 2FA Gate', page: 'admin-login' },
    ],
    [farmerServicesLabel, galleryLabel, mediaLabel]
  );

  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [cartPulseKey, setCartPulseKey] = useState(0);
  const [aboutMenuOpen, setAboutMenuOpen] = useState(false);
  const [shopMenuOpen, setShopMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const headerRef = useRef<HTMLElement | null>(null);
  const headerMilkRef = useRef<MilkFluidCanvasHandle | null>(null);
  const lastHeaderSplashAtRef = useRef<number>(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const hoverOpenedAtRef = useRef<number>(0);
  const shopHoverOpenedAtRef = useRef<number>(0);
  const prevCartCountRef = useRef(cartCount);

  const liveProducts = useMemo(() => getVisibleProducts(siteContent), [siteContent]);
  const flavourGroups = useMemo(
    () => getFlavourCardGroups(liveProducts, 'all'),
    [liveProducts]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return liveProducts.filter((p) => p.size === '500ml').slice(0, 5);
    }
    return liveProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.flavourLabel.toLowerCase().includes(q) ||
        p.size.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [searchQuery, liveProducts]);

  const matchingPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return quickPages.filter(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q)
    );
  }, [searchQuery, quickPages]);

  useEffect(() => {
    if (cartCount > prevCartCountRef.current) {
      setCartPulseKey((k) => k + 1);
    }
    prevCartCountRef.current = cartCount;
  }, [cartCount]);

  // Global "/" or Cmd/Ctrl+K shortcut to toggle interactive header search
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setAboutMenuOpen(false);
        setShopMenuOpen(false);
        setSearchOpen((prev) => !prev);
      } else if (e.key === '/' && !inInput) {
        e.preventDefault();
        setAboutMenuOpen(false);
        setShopMenuOpen(false);
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      const id = window.setTimeout(() => searchInputRef.current?.focus(), 40);
      return () => window.clearTimeout(id);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!aboutMenuOpen && !shopMenuOpen && !mobileMenuOpen && !searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAboutMenuOpen(false);
        setShopMenuOpen(false);
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const onClickOutside = (e: PointerEvent | MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setAboutMenuOpen(false);
        setShopMenuOpen(false);
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onClickOutside);
    };
  }, [aboutMenuOpen, shopMenuOpen, mobileMenuOpen, searchOpen]);

  useEffect(() => {
    const updateProgress = () => {
      const scrollTop = window.scrollY;
      setIsScrolled(scrollTop > 12);
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(100, Math.round((scrollTop / docHeight) * 100)));
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    return () => window.removeEventListener('scroll', updateProgress);
  }, [activePage]);

  useEffect(() => {
    setAboutMenuOpen(false);
    setShopMenuOpen(false);
    setSearchOpen(false);
    setMobileMenuOpen(false);
  }, [activePage]);

  const handleNavClick = (page: PageRoute, sectionId?: string) => {
    setAboutMenuOpen(false);
    setShopMenuOpen(false);
    setSearchOpen(false);
    setMobileMenuOpen(false);
    onNavigate(page, sectionId);
  };

  const navPillClass = (isActive: boolean) =>
    `whitespace-nowrap shrink-0 rounded-lg px-2 2xl:px-2.5 py-1 text-[11.5px] 2xl:text-[12.5px] font-semibold transition-all duration-200 active:scale-[0.97] min-h-[36px] md:min-h-[30px] inline-flex items-center ${
      isActive
        ? 'bg-[#27a8ec] text-[#0d2433] shadow-xs font-bold'
        : 'text-white/90 hover:bg-white/15 hover:text-white'
    }`;

  const handleHeaderPointerSplash = React.useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch') return;
    const now = Date.now();
    if (now - lastHeaderSplashAtRef.current < 180) return;
    const el = headerRef.current;
    if (!el || !headerMilkRef.current) return;
    lastHeaderSplashAtRef.current = now;
    const rect = el.getBoundingClientRect();
    const localX = Math.max(12, Math.min(rect.width - 12, e.clientX - rect.left));
    headerMilkRef.current.triggerBurst(localX, 16, '#bae6fd', 8);
  }, []);

  return (
    <header
      ref={headerRef}
      onPointerMove={handleHeaderPointerSplash}
      className={`safe-header sticky top-0 z-40 text-white border-b border-white/20 transition-all duration-200 animate-header-in ${
        isScrolled
          ? 'bg-[#072a44]/95 backdrop-blur-md shadow-[0_12px_32px_-14px_rgba(5,22,36,0.6)]'
          : 'bg-[#072a44]/85 backdrop-blur-md shadow-[0_8px_28px_-14px_rgba(5,22,36,0.4)]'
      }`}
    >
      {/* Interactive scroll progress indicator */}
      <div
        data-testid="scroll-progress-bar"
        className="h-[3px] bg-gradient-to-r from-[#27a8ec] via-[#0a74b5] to-[#0d2433] transition-[width] duration-150 ease-out"
        style={{ width: `${scrollProgress}%` }}
        aria-hidden="true"
      />

      {/* GPU-composited flowing milk liquid crest along the lower header seam */}
      <MilkFluidCanvas
        ref={headerMilkRef}
        mode="header-ribbon"
        pulseKey={cartPulseKey}
        accentTint="#8fd5f7"
        data-testid="header-milk-canvas"
        className="absolute inset-x-0 bottom-0 h-5 w-full z-0 pointer-events-none"
      />

      <div className="site-container relative z-10">
        <div className="flex flex-nowrap md:flex-wrap lg:flex-nowrap items-center justify-between gap-x-1.5 lg:gap-x-2 xl:gap-x-2.5 gap-y-1 py-1.5 sm:py-2 lg:h-[62px] lg:py-0">
          {/* Left: Clean Cooperative Logo */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('home');
            }}
            className="order-1 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0a74b5] transition-transform duration-300 hover:scale-[1.04] active:scale-[0.98]"
            aria-label="Limuru Dairy Home"
          >
            <LimuruDairyLogo compact />
          </a>

          {/* Center: Interactive Frosted Pill Navigation Track */}
          <nav
            id="primary-navigation-drawer"
            aria-label="Primary navigation"
            data-testid="primary-nav"
            className={`${
              mobileMenuOpen
                ? 'grid grid-cols-2 gap-1.5 absolute left-0 right-0 top-full z-50 bg-[#072a44]/98 backdrop-blur-xl px-4 pt-3 pb-4 border-t border-white/15 shadow-[0_24px_54px_-14px_rgba(5,22,36,0.6)]'
                : 'hidden md:flex md:items-center md:justify-between md:w-full lg:w-auto lg:justify-center lg:gap-0.5 xl:gap-1 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl p-1'
            } order-3 lg:order-2 max-h-[75dvh] md:max-h-none overflow-y-auto md:overflow-visible`}
          >
            <a
              href="#home"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('home');
              }}
              className={navPillClass(activePage === 'home')}
            >
              Home
            </a>

            {/* Interactive About us trigger + section dropdown */}
            <div
              className={`relative inline-flex items-center justify-between md:justify-start shrink-0 rounded-lg transition-all duration-200 ${
                activePage === 'about'
                  ? 'bg-[#27a8ec] text-[#0d2433] shadow-xs font-bold'
                  : 'text-white/90 hover:bg-white/15 hover:text-white'
              }`}
              onMouseEnter={() => {
                if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
                  if (!aboutMenuOpen) {
                    hoverOpenedAtRef.current = Date.now();
                  }
                  setShopMenuOpen(false);
                  setSearchOpen(false);
                  setAboutMenuOpen(true);
                }
              }}
              onMouseLeave={() => {
                if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
                  setAboutMenuOpen(false);
                }
              }}
            >
              <a
                href="#about"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick('about');
                }}
                className="whitespace-nowrap shrink-0 pl-2 2xl:pl-2.5 pr-0.5 py-1 text-[11.5px] 2xl:text-[12.5px] font-semibold"
              >
                About us
              </a>
              <button
                type="button"
                aria-expanded={aboutMenuOpen}
                aria-haspopup="true"
                aria-label="Toggle About us sections"
                onClick={() => {
                  setShopMenuOpen(false);
                  setSearchOpen(false);
                  setAboutMenuOpen((prev) => {
                    if (prev && Date.now() - hoverOpenedAtRef.current < 450) {
                      return true;
                    }
                    return !prev;
                  });
                }}
                className="pr-2 pl-1 py-1.5 cursor-pointer min-w-[28px] inline-flex items-center justify-center"
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    aboutMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {aboutMenuOpen && (
                <div
                  className="hidden xl:block animate-dropdown-in absolute left-0 top-full pt-3 w-64 z-50"
                  role="menu"
                  aria-label="About us sections"
                >
                  <div className="bg-white/98 backdrop-blur-xl rounded-2xl shadow-[0_24px_54px_-14px_rgba(13,36,51,0.24)] border border-[#c3e8fb] p-2 overflow-hidden text-[#0d2433]">
                    <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#0a74b5]">
                      Inside Limuru Dairy
                    </div>
                    {ABOUT_NAV_ITEMS.map((item) => (
                      <a
                        key={item.id}
                        href={buildHashUrl(item.route as PageRoute, item.sectionId)}
                        role="menuitem"
                        onClick={(e) => {
                          e.preventDefault();
                          handleNavClick(item.route as PageRoute, item.sectionId);
                        }}
                        className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold text-[#0d2433] hover:bg-[#eef8fe] hover:text-[#0a74b5] transition-colors"
                      >
                        <span>{item.label}</span>
                        <ArrowRight className="w-3.5 h-3.5 opacity-45" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {mobileMenuOpen && aboutMenuOpen && (
              <div className="col-span-2 md:hidden grid grid-cols-2 gap-1.5 bg-white/10 border border-white/15 rounded-xl p-2">
                {ABOUT_NAV_ITEMS.map((item) => (
                  <a
                    key={item.id}
                    href={buildHashUrl(item.route as PageRoute, item.sectionId)}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(item.route as PageRoute, item.sectionId);
                    }}
                    className="rounded-lg px-2.5 py-2 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white truncate"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            )}

            <a
              href="#farmer-services"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('farmer-services');
              }}
              className={navPillClass(activePage === 'farmer-services')}
            >
              {farmerServicesLabel}
            </a>

            {/* Interactive Shop Quick-Browse Mega-Dropdown */}
            <div
              className={`relative inline-flex items-center justify-between md:justify-start shrink-0 rounded-lg transition-all duration-200 ${
                activePage === 'shop'
                  ? 'bg-[#27a8ec] text-[#0d2433] shadow-xs font-bold'
                  : 'text-white/90 hover:bg-white/15 hover:text-white'
              }`}
              onMouseEnter={() => {
                if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
                  if (!shopMenuOpen) {
                    shopHoverOpenedAtRef.current = Date.now();
                  }
                  setAboutMenuOpen(false);
                  setSearchOpen(false);
                  setShopMenuOpen(true);
                }
              }}
              onMouseLeave={() => {
                if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
                  setShopMenuOpen(false);
                }
              }}
            >
              <a
                href="#shop"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick('shop');
                }}
                className="whitespace-nowrap shrink-0 pl-2 2xl:pl-2.5 pr-0.5 py-1 text-[11.5px] 2xl:text-[12.5px] font-semibold"
              >
                Shop
              </a>
              <button
                type="button"
                aria-expanded={shopMenuOpen}
                aria-haspopup="true"
                aria-label="Toggle Shop quick menu"
                onClick={() => {
                  setAboutMenuOpen(false);
                  setSearchOpen(false);
                  setShopMenuOpen((prev) => {
                    if (prev && Date.now() - shopHoverOpenedAtRef.current < 450) {
                      return true;
                    }
                    return !prev;
                  });
                }}
                className="pr-2 pl-1 py-1.5 cursor-pointer min-w-[28px] inline-flex items-center justify-center"
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    shopMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {shopMenuOpen && (
                <div
                  data-testid="shop-mega-menu"
                  className="hidden xl:block animate-dropdown-in absolute left-1/2 -translate-x-1/2 top-full pt-3 w-[372px] z-50"
                  role="menu"
                  aria-label="Quick shop by flavour"
                >
                  <div className="bg-white/98 backdrop-blur-xl rounded-2xl shadow-[0_26px_60px_-14px_rgba(13,36,51,0.26)] border border-[#c3e8fb] p-3 overflow-hidden space-y-2 text-[#0d2433]">
                    <div className="flex items-center justify-between gap-2 px-2 pt-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0a74b5] whitespace-nowrap">
                        Signature 500ml &amp; Family Packs
                      </span>
                      <button
                        type="button"
                        onClick={() => handleNavClick('shop')}
                        className="text-[10px] font-bold uppercase tracking-wider text-[#0d2433] hover:text-[#0a74b5] cursor-pointer whitespace-nowrap"
                      >
                        Full Catalogue →
                      </button>
                    </div>

                    <div className="space-y-1">
                      {flavourGroups.map((group) => {
                        const prod = group.defaultProduct;
                        const accent = getFlavourAccentColor(group.flavour);
                        return (
                          <div
                            key={group.flavour}
                            className="flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-[#eef8fe] transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setShopMenuOpen(false);
                                if (onSelectFlavour) {
                                  onSelectFlavour(group.flavour);
                                } else {
                                  handleNavClick('shop');
                                }
                              }}
                              className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: accent }}
                                aria-hidden="true"
                              />
                              <div className="w-9 h-9 rounded-lg bg-[#eef8fe] border border-[#c3e8fb] p-0.5 shrink-0 flex items-center justify-center">
                                <ResilientImage
                                  src={prod.image}
                                  alt={prod.name}
                                  loading="lazy"
                                  className="w-full h-full object-contain"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#0d2433] truncate">
                                  {prod.flavourLabel}
                                </div>
                                <div className="text-[11px] font-semibold text-[#0a74b5] tabular-nums">
                                  KES {prod.priceKes} · {group.variants.length} pack{group.variants.length > 1 ? 's' : ''}
                                </div>
                              </div>
                            </button>

                            {onAddToCart && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  onAddToCart(prod, e.currentTarget);
                                }}
                                aria-label={`Quick add ${prod.name}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0d2433] hover:bg-[#0a74b5] text-white px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
                              >
                                <Plus className="w-3 h-3" aria-hidden="true" />
                                <span>Add</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {mobileMenuOpen && shopMenuOpen && (
              <div className="col-span-2 md:hidden grid grid-cols-2 gap-1.5 bg-white/10 border border-white/15 rounded-xl p-2">
                {flavourGroups.map((group) => {
                  const prod = group.defaultProduct;
                  return (
                    <button
                      key={group.flavour}
                      type="button"
                      onClick={() => {
                        setShopMenuOpen(false);
                        setMobileMenuOpen(false);
                        if (onSelectFlavour) {
                          onSelectFlavour(group.flavour);
                        } else {
                          handleNavClick('shop');
                        }
                      }}
                      className="rounded-lg px-2.5 py-2 text-left bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    >
                      <div className="text-xs font-bold truncate">{prod.flavourLabel}</div>
                      <div className="text-[10.5px] text-[#8fd5f7] tabular-nums">
                        KES {prod.priceKes} · {prod.size}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <a
              href="#gallery"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('gallery');
              }}
              className={navPillClass(activePage === 'gallery')}
            >
              {galleryLabel}
            </a>

            <a
              href="#media"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('media');
              }}
              className={navPillClass(activePage === 'media')}
            >
              {mediaLabel}
            </a>

            <a
              href="#footer-contact"
              onClick={(e) => {
                e.preventDefault();
                setAboutMenuOpen(false);
                setShopMenuOpen(false);
                setSearchOpen(false);
                setMobileMenuOpen(false);
                onScrollToFooter();
              }}
              className={navPillClass(false)}
            >
              Contact us
            </a>

            {mobileMenuOpen && (
              <a
                href={buildBrowserUrl('admin-login')}
                rel="nofollow"
                data-testid="mobile-dispatch-login-btn"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick('admin-login');
                }}
                className="col-span-2 md:hidden mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#27a8ec]/20 hover:bg-[#27a8ec]/30 border border-[#8fd5f7]/40 px-3 py-2.5 text-xs font-bold text-white transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-[#8fd5f7] shrink-0" aria-hidden="true" />
                <span>Dispatch &amp; cPanel Login</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#8fd5f7]" aria-hidden="true" />
              </a>
            )}
          </nav>

          {/* Right: Interactive Search Toggle, Dispatch Login, Profile, Cart & Mobile Toggle */}
          <div className="order-2 lg:order-3 flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="header-search-toggle"
              onClick={() => {
                setAboutMenuOpen(false);
                setShopMenuOpen(false);
                setMobileMenuOpen(false);
                setSearchOpen((prev) => !prev);
              }}
              aria-expanded={searchOpen}
              aria-label="Search dairy products and pages"
              title="Quick Search (Press /)"
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold border transition-all cursor-pointer min-h-[38px] min-w-[38px] sm:min-h-[36px] sm:min-w-[36px] ${
                searchOpen
                  ? 'bg-[#27a8ec] text-[#0d2433] border-[#27a8ec]'
                  : 'bg-white/12 hover:bg-white/20 text-white border-white/25 hover:border-white/40'
              }`}
            >
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden 2xl:inline text-[11px] uppercase tracking-wider">
                Search
              </span>
            </button>

            <a
              href={buildBrowserUrl('admin-login')}
              rel="nofollow"
              data-testid="header-dispatch-login-btn"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('admin-login');
              }}
              aria-label="Dispatch and Site cPanel Login"
              title="Dispatch & Site cPanel Login"
              className={`hidden md:inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.05em] border transition-all cursor-pointer min-h-[38px] min-w-[38px] sm:min-h-[36px] whitespace-nowrap ${
                activePage === 'admin-login'
                  ? 'bg-[#27a8ec] text-[#0d2433] border-[#27a8ec]'
                  : 'bg-white/12 hover:bg-white/20 text-white border-white/25 hover:border-white/40'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#8fd5f7] shrink-0" aria-hidden="true" />
              <span className="hidden md:inline lg:hidden xl:inline">Dispatch Login</span>
            </a>

            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                data-testid="header-profile-btn"
                aria-label={
                  authUser
                    ? `Signed in as ${authUser.email}. Open User Profile and My Orders`
                    : 'Sign in or view My Orders'
                }
                title={authUser ? `Signed in: ${authUser.email}` : 'Sign in via Email & My Orders'}
                className="inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-lg bg-white/12 hover:bg-white/20 text-white px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.05em] border border-white/25 hover:border-white/40 transition-all cursor-pointer min-h-[38px] min-w-[38px] sm:min-h-[36px]"
              >
                <span className="relative inline-flex items-center">
                  <User className="w-3.5 h-3.5 text-[#8fd5f7]" aria-hidden="true" />
                  {authUser && (
                    <span
                      data-testid="header-auth-dot"
                      className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#16a34a] border border-white"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className="hidden min-[520px]:inline lg:hidden xl:inline max-w-[84px] truncate whitespace-nowrap">
                  {authUser ? authUser.displayName.split(' ')[0] : 'My Orders'}
                </span>
                {orderCount > 0 && (
                  <span
                    data-testid="header-order-count"
                    className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded bg-[#27a8ec] text-[#0d2433] text-[10px] font-black tabular-nums"
                  >
                    {orderCount}
                  </span>
                )}
              </button>
            )}

            <button
              ref={cartBtnRef}
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping cart with ${cartCount} items`}
              className="btn-shine inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#27a8ec] hover:bg-white text-[#0d2433] px-2.5 xl:px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] shadow-[0_8px_20px_-8px_rgba(13,36,51,0.4)] hover:-translate-y-0.5 transition-all cursor-pointer min-h-[38px] sm:min-h-[36px] whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#0d2433]" aria-hidden="true" />
              <span className="hidden sm:inline lg:hidden xl:inline tabular-nums">
                {cartCount > 0 && cartSubtotalKes > 0
                  ? `KES ${cartSubtotalKes}`
                  : 'Cart'}
              </span>
              <span
                key={cartPulseKey}
                data-testid="cart-count"
                className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded bg-[#0d2433] text-white text-[10px] font-extrabold tabular-nums ${
                  cartPulseKey > 0 ? 'animate-cart-pop' : ''
                }`}
              >
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              data-testid="mobile-menu-toggle"
              aria-expanded={mobileMenuOpen}
              aria-controls="primary-navigation-drawer"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => {
                setMobileMenuOpen((prev) => !prev);
                setAboutMenuOpen(false);
                setShopMenuOpen(false);
                setSearchOpen(false);
              }}
              className="md:hidden inline-flex items-center justify-center rounded-lg bg-white/12 hover:bg-white/20 text-white border border-white/25 w-[42px] h-[42px] cursor-pointer transition-colors"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Interactive Header Search & Quick Jump Overlay */}
      {searchOpen && (
        <div
          data-testid="header-search-panel"
          className="animate-dropdown-in absolute left-0 right-0 top-full z-50 bg-white/98 backdrop-blur-xl border-t border-b border-[#c3e8fb] shadow-[0_24px_60px_-16px_rgba(13,36,51,0.28)] max-h-[80dvh] overflow-y-auto"
        >
          <div className="site-container py-4 space-y-3">
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-[#0a74b5] absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search Relish yoghurt, 500ml, Long Life Milk, ${farmerServicesLabel}...`}
                aria-label="Search Limuru Dairy catalogue and pages"
                className="w-full rounded-xl pl-10 pr-10 py-2.5 text-sm bg-[#eef8fe]/70 border border-[#c3e8fb] text-[#0d2433] focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="absolute right-2.5 p-1 rounded-lg text-[#0d2433]/60 hover:text-[#0d2433] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {matchingPages.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {matchingPages.map((pg) => (
                  <button
                    key={pg.page}
                    type="button"
                    onClick={() => handleNavClick(pg.page)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#eef8fe] hover:bg-[#dff1fb] border border-[#c3e8fb] px-3 py-1.5 text-xs font-bold text-[#0d2433] cursor-pointer transition-colors"
                  >
                    <span>{pg.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#0a74b5]" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {searchResults.map((prod) => (
                <div
                  key={prod.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl bg-[#f7fbff] hover:bg-[#eef8fe] border border-[#c3e8fb] p-2.5 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      if (onQuickViewProduct) {
                        onQuickViewProduct(prod);
                      } else {
                        handleNavClick('shop');
                      }
                    }}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-lg bg-white border border-[#c3e8fb] p-1 shrink-0 flex items-center justify-center">
                      <ResilientImage
                        src={prod.image}
                        alt={prod.name}
                        loading="lazy"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0d2433] truncate">
                        {prod.name}
                      </div>
                      <div className="text-[11px] font-semibold text-[#0a74b5] tabular-nums">
                        {prod.size} · KES {prod.priceKes}
                      </div>
                    </div>
                  </button>

                  {onAddToCart && (
                    <button
                      type="button"
                      onClick={(e) => onAddToCart(prod, e.currentTarget)}
                      className="rounded-lg bg-[#0d2433] hover:bg-[#0a74b5] text-white px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
                    >
                      + Cart
                    </button>
                  )}
                </div>
              ))}
              {searchResults.length === 0 && matchingPages.length === 0 && (
                <div className="col-span-full text-xs text-[#0d2433]/65 py-2">
                  No matching packs found. Try searching &ldquo;Strawberry&rdquo;, &ldquo;Vanilla&rdquo;, &ldquo;500ml&rdquo;, or &ldquo;Long Life&rdquo;.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tablet About Us Section Sub-Row (768px–1279px) */}
      {aboutMenuOpen && (
        <div
          className="hidden md:block xl:hidden absolute left-0 right-0 top-full z-50 bg-white border-t border-[#c3e8fb] shadow-lg"
          role="menu"
          aria-label="About us sections"
        >
          <div className="site-container py-2.5 flex items-center gap-2 overflow-x-auto">
            {ABOUT_NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={buildHashUrl(item.route as PageRoute, item.sectionId)}
                role="menuitem"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.route as PageRoute, item.sectionId);
                }}
                className="shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold bg-[#eef8fe] text-[#0d2433] hover:text-[#0a74b5] border border-[#c3e8fb]"
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Tablet Shop Quick-Browse Sub-Row (768px–1279px) */}
      {shopMenuOpen && (
        <div
          className="hidden md:block xl:hidden absolute left-0 right-0 top-full z-50 bg-white border-t border-[#c3e8fb] shadow-lg"
          role="menu"
          aria-label="Quick shop by flavour"
        >
          <div className="site-container py-2.5 flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => handleNavClick('shop')}
              className="shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold bg-[#0d2433] text-white cursor-pointer"
            >
              Full Catalogue →
            </button>
            {flavourGroups.map((group) => {
              const prod = group.defaultProduct;
              return (
                <button
                  key={group.flavour}
                  type="button"
                  onClick={() => {
                    setShopMenuOpen(false);
                    if (onSelectFlavour) {
                      onSelectFlavour(group.flavour);
                    } else {
                      handleNavClick('shop');
                    }
                  }}
                  className="shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold bg-[#eef8fe] text-[#0d2433] hover:text-[#0a74b5] border border-[#c3e8fb] cursor-pointer"
                >
                  {prod.flavourLabel} · KES {prod.priceKes}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
