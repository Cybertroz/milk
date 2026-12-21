import React from 'react';
import { Globe, Mail, MapPin, MessageCircle, Phone, Send, ShieldCheck } from 'lucide-react';
import type { ContactTopic, PageRoute } from '../types/dairy';
import { useSiteContent } from '../context/SiteContentContext';
import { buildBrowserUrl } from '../utils/routing';
import { getResolvedPageSections } from '../utils/siteContent';
import { LimuruDairyLogo } from './BrandMark';
import type { LegalPolicyTab } from './LegalPolicyModal';

interface FooterProps {
  onNavigate: (page: PageRoute) => void;
  onOpenContact?: (topic?: ContactTopic) => void;
  onOpenLegal?: (tab: LegalPolicyTab) => void;
}

export function Footer({ onNavigate, onOpenContact, onOpenLegal }: FooterProps) {
  const { siteContent } = useSiteContent();
  const f = siteContent.footer;
  const resolvedSections = getResolvedPageSections(siteContent);

  return (
    <footer
      id="footer-contact"
      className="bg-[#eef8fe] text-[#0d2433] border-t border-[#c3e8fb]"
    >
      <div className="site-container py-10 sm:py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          {/* Column 1: Brand & Follow Us */}
          <div className="space-y-5">
            <LimuruDairyLogo />
            <p className="text-xs sm:text-sm text-[#0d2433]/80 leading-relaxed">
              {f.summary}
            </p>
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#0a74b5] mb-3">
                Follow us
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="https://www.facebook.com/LimuruDairy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold bg-white border border-[#c3e8fb] hover:bg-[#8fd5f7] transition-colors"
                >
                  Facebook
                </a>
                <a
                  href="https://x.com/LimuruDairy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold bg-white border border-[#c3e8fb] hover:bg-[#8fd5f7] transition-colors"
                >
                  X (Twitter)
                </a>
                <a
                  href="https://wa.me/254713833814"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white border border-[#c3e8fb] hover:bg-[#8fd5f7] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#0a74b5]" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href="https://maps.google.com/?q=Maziwa+House+Limuru+Kenya"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-white border border-[#c3e8fb] hover:bg-[#8fd5f7] transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#0a74b5]" aria-hidden="true" />
                  <span>Map</span>
                </a>
              </div>
            </div>
          </div>

          {/* Column 2: Quick Navigation */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#0a74b5] mb-4">
              Explore
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('home');
                  }}
                  className="hover:text-[#0a74b5] transition-colors"
                >
                  Home
                </a>
              </li>
              <li>
                <a
                  href="/about"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('about');
                  }}
                  className="hover:text-[#0a74b5] transition-colors"
                >
                  About us
                </a>
              </li>
              <li>
                <a
                  href="/farmer-services"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('farmer-services');
                  }}
                  className="hover:text-[#0a74b5] transition-colors"
                >
                  {resolvedSections.farmerServices.heading}
                </a>
              </li>
              <li>
                <a
                  href="/shop"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('shop');
                  }}
                  className="hover:text-[#0a74b5] transition-colors"
                >
                  Shop Limuru Fresh &amp; Relish
                </a>
              </li>
              <li>
                <a
                  href="/gallery"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('gallery');
                  }}
                  className="hover:text-[#0a74b5] transition-colors"
                >
                  {resolvedSections.gallery.heading}
                </a>
              </li>
              <li>
                <a
                  href="/media"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('media');
                  }}
                  className="hover:text-[#0a74b5] transition-colors"
                >
                  {resolvedSections.media.heading}
                </a>
              </li>
              <li>
                <a
                  href={buildBrowserUrl('admin-login')}
                  rel="nofollow"
                  data-testid="footer-explore-dispatch-login"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('admin-login');
                  }}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#0a74b5] hover:text-[#0d2433] transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Dispatch &amp; cPanel Login</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Head Office Location */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#0a74b5] mb-4">
              Location
            </h2>
            <address className="not-italic text-sm space-y-2 text-[#0d2433]/85">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#0a74b5] shrink-0 mt-1" aria-hidden="true" />
                <div>
                  <strong className="block text-[#0d2433]">{f.addressLine1}</strong>
                  <span>{f.addressLine2}</span>
                  <span className="block">{f.addressLine3}</span>
                </div>
              </div>
            </address>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => onNavigate('farmer-services')}
                className="text-xs font-bold text-[#0a74b5] hover:text-[#0d2433] underline underline-offset-4 cursor-pointer"
              >
                Find Nearest Collection Centre &amp; Stockist →
              </button>
            </div>
          </div>

          {/* Column 4: Direct Contact */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[#0a74b5] mb-4">
              Contact Us
            </h2>
            <ul className="space-y-2.5 text-sm text-[#0d2433]/85">
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#0a74b5] shrink-0" aria-hidden="true" />
                <a href={`tel:${f.phoneLabel.replace(/[^+\d]/g, '')}`} className="hover:text-[#0a74b5] tabular-nums">
                  Tel: {f.phoneLabel}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#0a74b5] shrink-0" aria-hidden="true" />
                <a href={`tel:${f.cellLabel.replace(/[^+\d]/g, '')}`} className="hover:text-[#0a74b5] tabular-nums">
                  Cell: {f.cellLabel}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#0a74b5] shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${f.emailPrimary}`}
                  className="hover:text-[#0a74b5] break-all"
                >
                  {f.emailPrimary}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#0a74b5] shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${f.emailSecondary}`}
                  className="hover:text-[#0a74b5] break-all"
                >
                  {f.emailSecondary}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-[#0a74b5] shrink-0" aria-hidden="true" />
                <a
                  href={`https://${f.websiteLabel.replace(/^https?:\/\//i, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#0a74b5]"
                >
                  {f.websiteLabel}
                </a>
              </li>
              <li className="flex items-center gap-2.5 pt-1">
                <Globe className="w-4 h-4 text-[#16a34a] shrink-0" aria-hidden="true" />
                <a
                  href="https://www.bluehost.com/wordpress/wordpress-hosting"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-[#0a74b5] hover:underline"
                >
                  WordPress Hosting Hub →
                </a>
              </li>
            </ul>
            {onOpenContact && (
              <button
                type="button"
                data-testid="footer-open-contact-btn"
                onClick={() => onOpenContact('stockist-application')}
                className="mt-4 inline-flex items-center gap-1.5 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-[11px] font-bold uppercase tracking-wider px-4 py-2.5 rounded-lg transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-[#8fd5f7]" aria-hidden="true" />
                <span>Send Message / Stockist Inquiry</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="bg-[#8fd5f7] border-t border-[#27a8ec]/30 pt-4 safe-footer-bottom">
        <div className="site-container flex flex-col md:flex-row items-center justify-between gap-3 text-xs font-medium text-[#0d2433]">
          <span>
            © {new Date().getFullYear()} Limuru Dairy Farmers’ Co-operative Society
            Ltd. All rights reserved.
          </span>
          <div className="flex flex-wrap items-center justify-center gap-4 font-bold">
            {onOpenLegal ? (
              <>
                <button
                  type="button"
                  data-testid="footer-legal-privacy"
                  onClick={() => onOpenLegal('privacy')}
                  className="hover:underline cursor-pointer"
                >
                  Privacy Policy (DPA 2019)
                </button>
                <button
                  type="button"
                  data-testid="footer-legal-terms"
                  onClick={() => onOpenLegal('terms')}
                  className="hover:underline cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>
                <button
                  type="button"
                  data-testid="footer-legal-returns"
                  onClick={() => onOpenLegal('returns')}
                  className="hover:underline cursor-pointer"
                >
                  Cold-Chain Returns
                </button>
              </>
            ) : (
              <span>Together for quality, growth &amp; sustainability</span>
            )}
            <a
              href={buildBrowserUrl('admin-login')}
              rel="nofollow"
              data-testid="footer-dispatch-login"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('admin-login');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d2433] hover:bg-[#0a74b5] text-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#8fd5f7] shrink-0" aria-hidden="true" />
              <span>Dispatch Login</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

