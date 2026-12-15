import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardList, MessageCircle, Phone, Send } from 'lucide-react';
import { ASSET_IMAGES } from '../content/dairyContent';
import type {
  FarmerServiceRequestRecord,
  FarmerServiceType,
  PageRoute,
} from '../types/dairy';
import { auth, saveFarmerRequestToFirestore } from '../lib/firebase';
import { buildApiHeaders, resolveApiUrl } from '../utils/wpConfig';
import { ProductStudioVisual, ResilientImage } from './BrandMark';
import { LocatorSection } from './LocatorSection';

interface FarmerServicesPageProps {
  onNavigate?: (page: PageRoute, sectionId?: string) => void;
  onApplyStockist?: () => void;
}

const SERVICE_OPTIONS: Array<{ id: FarmerServiceType; label: string }> = [
  { id: 'limda-feeds', label: 'LIMDA Feeds Check-Off Order' },
  { id: 'vet-dispatch', label: 'Field Veterinary & Herd Health Visit' },
  { id: 'ai-breeding', label: 'Artificial Insemination (AI) Dispatch' },
  { id: 'membership', label: 'Member Onboarding & Collection Centre Support' },
];

export function FarmerServicesPage({ onNavigate, onApplyStockist }: FarmerServicesPageProps) {
  const [farmerName, setFarmerName] = useState('');
  const [memberNumber, setMemberNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [routeArea, setRouteArea] = useState('');
  const [serviceType, setServiceType] = useState<FarmerServiceType>('limda-feeds');
  const [quantityOrHerdSize, setQuantityOrHerdSize] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [requestReceipt, setRequestReceipt] = useState<FarmerServiceRequestRecord | null>(null);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (farmerName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!phone.trim()) {
      setFormError('Please enter a valid Safaricom/Airtel mobile number.');
      return;
    }
    if (routeArea.trim().length < 2) {
      setFormError('Please enter your collection centre or village route.');
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const res = await fetch(resolveApiUrl('/api/farmer-requests'), {
        method: 'POST',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          farmerName: farmerName.trim(),
          memberNumber: memberNumber.trim(),
          phone: phone.trim(),
          routeArea: routeArea.trim(),
          serviceType,
          quantityOrHerdSize: quantityOrHerdSize.trim(),
          notes: notes.trim(),
        }),
      });
      const ct = res.headers.get('content-type') ?? '';
      if (!ct.includes('application/json')) {
        setFormError('Farmer dispatch desk unavailable on static host. Call 020-2010611.');
        return;
      }
      const data = (await res.json()) as {
        request?: FarmerServiceRequestRecord;
        error?: string;
        fieldErrors?: Record<string, string>;
      };
      if (!res.ok || !data.request) {
        const firstErr = data.fieldErrors ? Object.values(data.fieldErrors)[0] : undefined;
        setFormError(firstErr || data.error || 'Could not log farmer service request.');
        return;
      }

      setRequestReceipt(data.request);
      if (auth.currentUser?.emailVerified) {
        void saveFarmerRequestToFirestore(data.request).catch(() => {});
      }
      setNotes('');
      setQuantityOrHerdSize('');
    } catch {
      setFormError('Network error while submitting request. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div data-testid="farmer-services-page" className="animate-page-in">
      {/* Opening Band (Pale Sky) */}
      <section className="bg-[#eef8fe] py-10 sm:py-14 lg:py-16">
        <div className="site-container">
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#0a74b5]">
            Limuru Dairy Cooperative · Beyond Milk
          </div>
          <h1 className="heading-underline fluid-page-h1 font-bold tracking-tight text-[#0d2433] mt-2">
            Farmer Services
          </h1>
          <p className="text-base sm:text-xl font-medium leading-relaxed text-[#0d2433]/90 mt-6 max-w-3xl">
            Every morning harvest is backed by village milk collection centres,
            cooperative-milled LIMDA dairy rations, field veterinary care, and modern
            pasteurization—built to uplift returns across 11,850 member households.
          </p>
        </div>
      </section>

      {/* Core Farmer Services 2x2 Architectural Grid (White) */}
      <section className="bg-white py-12 sm:py-16 lg:py-20">
        <div className="site-container">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="heading-underline fluid-h2 font-bold tracking-tight text-[#0d2433]">
                Four Pillars of Member Support
              </h2>
              <p className="text-sm sm:text-base text-[#0d2433]/75 mt-4 max-w-2xl">
                Integrated farm-to-plant services delivered through transparent
                cooperative check-off accounts and trained field personnel.
              </p>
            </div>
          </div>

          <div className="mt-10 layout-split-2 gap-6">
            <article className="rounded-2xl bg-white border border-[#c3e8fb] overflow-hidden shadow-[0_12px_36px_-24px_rgba(13,36,51,0.14)] flex flex-col">
              <div className="h-60 overflow-hidden border-b border-[#c3e8fb]">
                <ResilientImage
                  src={ASSET_IMAGES.coolingCentre}
                  alt="Attendant weighing morning milk beside the Faspol stainless cooling tank at a Limuru Dairy Milk Collection and Cooling Centre"
                  loading="lazy"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="p-7 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                  Collection Centre Level
                </div>
                <h3 className="text-lg font-bold text-[#0d2433] mt-1">
                  Farmers’ Collection Centres
                </h3>
                <p className="text-sm text-[#0d2433]/75 mt-2.5 leading-relaxed">
                  Community collection centres across Limuru and Kiambu where trained
                  clerks weigh, strain, and grade every farmer’s morning milk cleanly
                  and transparently.
                </p>
              </div>
            </article>

            <article className="rounded-2xl bg-white border border-[#c3e8fb] overflow-hidden shadow-[0_12px_36px_-24px_rgba(13,36,51,0.14)] flex flex-col">
              <ProductStudioVisual
                src={ASSET_IMAGES.limdaFeeds}
                alt="LIMDA Feeds 70kg High Yield Dairy Meal bag"
                loading="lazy"
                glowColor="rgba(39, 168, 236, 0.22)"
                className="h-60 p-1.5 border-b border-[#c3e8fb]"
              />
              <div className="p-7 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                  Nutrition
                </div>
                <h3 className="text-lg font-bold text-[#0d2433] mt-1">LIMDA Feeds</h3>
                <p className="text-sm text-[#0d2433]/75 mt-2.5 leading-relaxed">
                  High-yield dairy meal, calf pellets, and mineral supplements
                  formulated in-house and supplied on affordable check-off terms to
                  members.
                </p>
              </div>
            </article>

            <article className="rounded-2xl bg-white border border-[#c3e8fb] overflow-hidden shadow-[0_12px_36px_-24px_rgba(13,36,51,0.14)] flex flex-col">
              <div className="h-60 overflow-hidden border-b border-[#c3e8fb]">
                <ResilientImage
                  src={ASSET_IMAGES.scrollingVet}
                  alt="LIMDA Feeds veterinary field team examining a dairy cow on a member farm"
                  loading="lazy"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="p-7 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                  Field Advisory &amp; Herd Health
                </div>
                <h3 className="text-lg font-bold text-[#0d2433] mt-1">
                  Extension &amp; Veterinary Services
                </h3>
                <p className="text-sm text-[#0d2433]/75 mt-2.5 leading-relaxed">
                  On-farm training in clean milking hygiene and fodder conservation,
                  paired with cooperative veterinary care, AI breeding, vaccinations,
                  and mastitis control.
                </p>
              </div>
            </article>

            <article className="rounded-2xl bg-white border border-[#c3e8fb] overflow-hidden shadow-[0_12px_36px_-24px_rgba(13,36,51,0.14)] flex flex-col">
              <div className="h-60 overflow-hidden border-b border-[#c3e8fb]">
                <ResilientImage
                  src={ASSET_IMAGES.plantEquipment}
                  alt="Stainless steel milk processing and pasteurization equipment at Limuru Dairy"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-7 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                  Milk Processing
                </div>
                <h3 className="text-lg font-bold text-[#0d2433] mt-1">
                  Milk Processing &amp; Pasteurization
                </h3>
                <p className="text-sm text-[#0d2433]/75 mt-2.5 leading-relaxed">
                  Inside our hygienic stainless-steel processing plant in Limuru,
                  raw milk is clarified, homogenized, and gently pasteurized under
                  strict KEBS and Kenya Dairy Board quality controls.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Interactive Collection Centres & Retail Stockists Directory / Map */}
      <LocatorSection onApplyStockist={onApplyStockist} />

      {/* Field Veterinary, AI & LIMDA Feeds Dispatch Form + Member Stats (White) */}
      <section className="cv-section bg-white py-12 sm:py-16 lg:py-20">
        <div className="site-container space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            <div className="bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-2xl p-6">
              <div className="text-2xl font-extrabold text-[#0a74b5] tabular-nums">
                11,850
              </div>
              <div className="text-sm font-bold text-[#0d2433] mt-1">
                Active Smallholder Members
              </div>
              <p className="text-xs text-[#0d2433]/75 mt-1.5 leading-relaxed">
                Serving farmers across Limuru, Tigoni, Lari, and neighbouring Kiambu
                highland routes daily.
              </p>
            </div>
            <div className="bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-2xl p-6">
              <div className="text-2xl font-extrabold text-[#0a74b5]">
                Credit Check-Off
              </div>
              <div className="text-sm font-bold text-[#0d2433] mt-1">
                LIMDA Feeds &amp; Vet Access
              </div>
              <p className="text-xs text-[#0d2433]/75 mt-1.5 leading-relaxed">
                Registered members draw dairy rations, mineral licks, and AI services
                against monthly milk deliveries.
              </p>
            </div>
            <div className="bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-2xl p-6">
              <div className="text-2xl font-extrabold text-[#0a74b5]">
                Rate Leader
              </div>
              <div className="text-sm font-bold text-[#0d2433] mt-1">
                102nd Ushirika Award
              </div>
              <p className="text-xs text-[#0d2433]/75 mt-1.5 leading-relaxed">
                Honoured for Highest in Percentage Rate Payment returned directly back
                to cooperative members.
              </p>
            </div>
          </div>

          <div className="layout-split-5-7 gap-8 lg:gap-10 items-start bg-[#eef8fe]/45 border border-[#c3e8fb] rounded-2xl p-6 sm:p-8 lg:p-10">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#0a74b5]">
                <ClipboardList className="w-4 h-4" aria-hidden="true" />
                <span>Cooperative Field Dispatch</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0d2433]">
                Book Vet Visit, AI Breeding or LIMDA Feeds Delivery
              </h2>
              <p className="text-sm text-[#0d2433]/75 leading-relaxed">
                Submit your route and member details below to schedule on-farm veterinary
                assistance, AI insemination, or check-off dairy meal delivery along your
                collection route.
              </p>
              <div className="w-full aspect-[4/3] rounded-xl overflow-hidden border border-[#c3e8fb] bg-white">
                <ResilientImage
                  src={ASSET_IMAGES.vetExtension}
                  alt="Limuru Fresh veterinary extension officer consulting with dairy farmers"
                  loading="lazy"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>

            <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm">
              {requestReceipt ? (
                <div
                  data-testid="farmer-request-receipt"
                  className="bg-[#eef8fe] border border-[#8fd5f7] rounded-xl p-6 space-y-3"
                >
                  <div className="flex items-center gap-2.5 text-[#0a74b5]">
                    <CheckCircle2 className="w-6 h-6 shrink-0" />
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider">
                        Field Dispatch Ticket Created
                      </div>
                      <div className="text-base font-extrabold text-[#0d2433] font-mono">
                        Ref #{requestReceipt.requestId}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-[#0d2433]/80 leading-relaxed">
                    Logged for <strong>{requestReceipt.farmerName}</strong> ({requestReceipt.routeArea}).
                    Our Maziwa House extension clerk will contact <strong>{requestReceipt.phone}</strong> shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRequestReceipt(null)}
                    className="px-4 py-2 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Submit Another Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitRequest} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="farmer-name" className="block text-xs font-semibold text-[#0d2433] mb-1">
                        Farmer Full Name *
                      </label>
                      <input
                        id="farmer-name"
                        type="text"
                        maxLength={120}
                        value={farmerName}
                        onChange={(e) => setFarmerName(e.target.value)}
                        placeholder="e.g. Peter Njoroge"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      />
                    </div>
                    <div>
                      <label htmlFor="farmer-member-no" className="block text-xs font-semibold text-[#0d2433] mb-1">
                        Co-op Member # (Optional)
                      </label>
                      <input
                        id="farmer-member-no"
                        type="text"
                        maxLength={40}
                        value={memberNumber}
                        onChange={(e) => setMemberNumber(e.target.value)}
                        placeholder="e.g. LDF-4812"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="farmer-phone" className="block text-xs font-semibold text-[#0d2433] mb-1">
                        Mobile Phone *
                      </label>
                      <input
                        id="farmer-phone"
                        type="tel"
                        maxLength={32}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0713833814"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      />
                    </div>
                    <div>
                      <label htmlFor="farmer-route" className="block text-xs font-semibold text-[#0d2433] mb-1">
                        Collection Centre / Route *
                      </label>
                      <input
                        id="farmer-route"
                        type="text"
                        maxLength={120}
                        value={routeArea}
                        onChange={(e) => setRouteArea(e.target.value)}
                        placeholder="e.g. Tigoni Cooling Centre"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="farmer-service-type" className="block text-xs font-semibold text-[#0d2433] mb-1">
                        Service Required *
                      </label>
                      <select
                        id="farmer-service-type"
                        value={serviceType}
                        onChange={(e) => setServiceType(e.target.value as FarmerServiceType)}
                        className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      >
                        {SERVICE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="farmer-qty" className="block text-xs font-semibold text-[#0d2433] mb-1">
                        Bags / Herd Size (Optional)
                      </label>
                      <input
                        id="farmer-qty"
                        type="text"
                        maxLength={80}
                        value={quantityOrHerdSize}
                        onChange={(e) => setQuantityOrHerdSize(e.target.value)}
                        placeholder="e.g. 3 × 70kg Bags or 4 Cows"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="farmer-notes" className="block text-xs font-semibold text-[#0d2433] mb-1">
                      Additional Notes (Optional)
                    </label>
                    <textarea
                      id="farmer-notes"
                      rows={3}
                      maxLength={500}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Preferred visit time, gate directions, or animal symptoms..."
                      className="w-full px-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                    />
                  </div>

                  {formError && (
                    <p className="text-xs font-semibold text-[#991b1b]" role="alert">
                      {formError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    data-testid="farmer-request-submit-btn"
                    className="btn-shine w-full rounded-xl inline-flex items-center justify-center gap-2 bg-[#0a74b5] hover:bg-[#0d2433] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider py-3.5 px-5 cursor-pointer transition-colors"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>{submitting ? 'Submitting Ticket...' : 'Request Dispatch'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Member Helpdesk & Related Modules (Pale Sky for clean contrast with Footer) */}
      <section className="cv-section bg-[#dff1fb]/60 border-t border-[#c3e8fb] py-14">
        <div className="site-container flex flex-col min-[861px]:flex-row min-[861px]:items-center justify-between gap-8">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0a74b5]">
              Direct Member Desk · Maziwa House, 4th Floor
            </div>
            <h2 className="text-2xl font-bold text-[#0d2433] mt-1">
              Need Immediate Intake or Emergency Vet Hotline?
            </h2>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href="tel:0202010611"
                className="inline-flex items-center gap-2 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider px-5 py-3 transition-colors"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>Call 020-2010611</span>
              </a>
              <a
                href="https://wa.me/254713833814"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-white hover:bg-[#eef8fe] border border-[#c3e8fb] text-[#0d2433] text-xs font-bold uppercase tracking-wider px-5 py-3 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#0a74b5]" aria-hidden="true" />
                <span>WhatsApp 0713-833814</span>
              </a>
            </div>
          </div>

          {onNavigate && (
            <div className="flex flex-wrap lg:flex-col gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('certifications')}
                className="inline-flex items-center justify-between gap-3 bg-white hover:bg-[#eef8fe] border border-[#c3e8fb] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#0d2433] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>View Certifications</span>
                <ArrowRight className="w-4 h-4 text-[#0a74b5]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="inline-flex items-center justify-between gap-3 bg-[#0a74b5] hover:bg-[#0d2433] px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Shop Dairy Products</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

