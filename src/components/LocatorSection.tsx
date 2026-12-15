import React, { useMemo, useState } from 'react';
import {
  Building2,
  Clock,
  ExternalLink,
  MapPin,
  Milk,
  Phone,
  Search,
  Store,
} from 'lucide-react';
import {
  LIMURU_LOCATIONS,
  filterCooperativeLocations,
  type CooperativeLocation,
  type LocationCategory,
} from '../utils/locations';

interface LocatorSectionProps {
  onApplyStockist?: () => void;
}

const CATEGORY_TABS: Array<{ id: LocationCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Locations' },
  { id: 'collection-centre', label: 'Collection Centres' },
  { id: 'stockist', label: 'Retail Stockists' },
  { id: 'hq', label: 'Plant & HQ' },
];

function getCategoryLabel(category: LocationCategory): string {
  if (category === 'hq') return 'Plant & Head Office';
  if (category === 'collection-centre') return 'Farmer Collection Centre';
  return 'Retail & Wholesale Stockist';
}

export function LocatorSection({ onApplyStockist }: LocatorSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<LocationCategory | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string>(LIMURU_LOCATIONS[0].id);

  const filteredLocations = useMemo(
    () => filterCooperativeLocations(searchQuery, category),
    [searchQuery, category]
  );

  const activeLocation: CooperativeLocation = useMemo(() => {
    return (
      filteredLocations.find((l) => l.id === selectedId) ??
      filteredLocations[0] ??
      LIMURU_LOCATIONS[0]
    );
  }, [filteredLocations, selectedId]);

  return (
    <section
      id="stockist-locator"
      data-testid="stockist-locator"
      className="cv-section bg-[#eef8fe] border-y border-[#c3e8fb] py-12 sm:py-16 lg:py-20"
    >
      <div className="site-container space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#0a74b5]">
              Kiambu Highlands &amp; Nairobi Cold-Chain Network
            </div>
            <h2 className="heading-underline fluid-h2 font-bold tracking-tight text-[#0d2433] mt-1">
              Collection Centres &amp; Retail Stockists
            </h2>
            <p className="text-sm sm:text-base text-[#0d2433]/75 mt-4 max-w-2xl">
              Find your nearest Limuru Dairy milk cooling centre for morning farm drops or
              locate chilled Relish &amp; Limuru Fresh retail stockists across Kiambu and Nairobi.
            </p>
          </div>
          {onApplyStockist && (
            <button
              type="button"
              onClick={onApplyStockist}
              className="btn-shine inline-flex items-center gap-2 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider px-5 py-3 cursor-pointer shrink-0 transition-colors"
            >
              <Store className="w-4 h-4 text-[#8fd5f7]" aria-hidden="true" />
              <span>Apply as a Stockist</span>
            </button>
          )}
        </div>

        {/* Search & Category Controls */}
        <div className="bg-white border border-[#c3e8fb] rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Location type filter">
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(tab.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0d2433] text-white'
                      : 'bg-[#eef8fe] text-[#0d2433]/80 hover:bg-[#dff1fb]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 lg:max-w-sm">
            <label htmlFor="locator-search-input" className="sr-only">
              Search towns, estates, or collection centres
            </label>
            <Search
              className="w-4 h-4 text-[#0a74b5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="locator-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search town, e.g. Tigoni, Ruaka, Westlands..."
              className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] rounded-xl text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
            />
          </div>
        </div>

        {/* Interactive Map + Searchable Directory Split */}
        <div className="layout-split-6-6 gap-6 lg:gap-8 items-start">
          {/* Left: Stylized Interactive Highland-to-Metro Route Map + Selected Pin Card */}
          <div className="bg-white border border-[#c3e8fb] rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                  Interactive Route Map
                </div>
                <div className="text-sm font-bold text-[#0d2433]">
                  Tap any node to inspect hours &amp; directions
                </div>
              </div>
              <span className="text-xs font-bold tabular-nums text-[#0a74b5]">
                {filteredLocations.length} / {LIMURU_LOCATIONS.length} shown
              </span>
            </div>

            <div className="relative rounded-xl overflow-hidden border border-[#c3e8fb] bg-gradient-to-br from-[#0d2433] via-[#0b3b5d] to-[#0a639c]">
              <svg
                viewBox="0 0 480 280"
                className="w-full h-auto block select-none"
                role="img"
                aria-label="Map of Limuru Dairy collection centres and stockists across Kiambu and Nairobi"
              >
                {/* Highland Contour Lines */}
                <path
                  d="M0 70 Q130 35 260 85 T480 65"
                  fill="none"
                  stroke="rgba(143, 213, 247, 0.14)"
                  strokeWidth="1.5"
                />
                <path
                  d="M0 155 Q160 110 310 165 T480 140"
                  fill="none"
                  stroke="rgba(143, 213, 247, 0.12)"
                  strokeWidth="1.5"
                />
                {/* Cold-Chain Highways */}
                <path
                  d="M112 158 L145 82 L195 120 L245 148 L292 186 L356 232"
                  fill="none"
                  stroke="rgba(143, 213, 247, 0.48)"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
                <path
                  d="M195 120 L330 150 L406 196"
                  fill="none"
                  stroke="rgba(39, 168, 236, 0.4)"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />

                {/* Region Watermarks */}
                <text x="26" y="34" fill="rgba(143,213,247,0.75)" fontSize="10" fontWeight="700" letterSpacing="1.5">
                  LIMURU HIGHLANDS
                </text>
                <text x="255" y="114" fill="rgba(143,213,247,0.65)" fontSize="9.5" fontWeight="700" letterSpacing="1.3">
                  KIAMBU CORRIDOR
                </text>
                <text x="342" y="264" fill="rgba(143,213,247,0.75)" fontSize="10" fontWeight="700" letterSpacing="1.5">
                  NAIROBI METRO
                </text>

                {LIMURU_LOCATIONS.map((loc) => {
                  const isVisible = filteredLocations.some((f) => f.id === loc.id);
                  const isSelected = activeLocation.id === loc.id;
                  const fill =
                    loc.category === 'hq'
                      ? '#facc15'
                      : loc.category === 'collection-centre'
                        ? '#8fd5f7'
                        : '#ffffff';

                  return (
                    <g
                      key={loc.id}
                      transform={`translate(${loc.mapCoords.x}, ${loc.mapCoords.y})`}
                      style={{ cursor: 'pointer', opacity: isVisible ? 1 : 0.28 }}
                      onClick={() => setSelectedId(loc.id)}
                    >
                      {isSelected && (
                        <circle r="15" fill="rgba(143, 213, 247, 0.3)" stroke="#ffffff" strokeWidth="1.5" />
                      )}
                      <circle
                        r={isSelected ? 7.5 : 5.5}
                        fill={fill}
                        stroke="#0d2433"
                        strokeWidth="2"
                      />
                      <text
                        y={-11}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize={isSelected ? '10' : '8.5'}
                        fontWeight={isSelected ? '800' : '600'}
                      >
                        {loc.town.split(' / ')[0]}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Map Legend */}
              <div className="px-4 py-2.5 bg-[#091b27] text-white/80 text-[10px] flex flex-wrap items-center gap-4 border-t border-white/10">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#facc15] inline-block" />
                  Maziwa House HQ
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#8fd5f7] inline-block" />
                  Collection Centre
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-white inline-block" />
                  Chilled Stockist
                </span>
              </div>
            </div>

            {/* Active Location Detail Spotlight */}
            <div
              data-testid="active-location-card"
              className="rounded-xl bg-[#eef8fe]/70 border border-[#c3e8fb] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                    {getCategoryLabel(activeLocation.category)} · {activeLocation.region}
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-[#0d2433] mt-0.5">
                    {activeLocation.name}
                  </h3>
                </div>
                <a
                  href={activeLocation.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-[11px] font-bold uppercase tracking-wider px-3 py-2 rounded-lg transition-colors shrink-0"
                >
                  <span>Directions</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#0d2433]/85">
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#0a74b5] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{activeLocation.address}</span>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-[#0a74b5] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{activeLocation.hours}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#c3e8fb] text-xs">
                <span className="text-[#0d2433]/75">
                  <strong>Services:</strong> {activeLocation.services.join(' · ')}
                </span>
                <a
                  href={`tel:${activeLocation.contactPhone.replace(/[^+\d]/g, '')}`}
                  className="inline-flex items-center gap-1 font-bold text-[#0a74b5] hover:text-[#0d2433] tabular-nums shrink-0"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{activeLocation.contactPhone}</span>
                </a>
              </div>
            </div>
          </div>

          {/* Right: Scrollable Directory List */}
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
            {filteredLocations.length === 0 ? (
              <div className="bg-white border border-[#c3e8fb] rounded-2xl p-8 text-center space-y-2">
                <p className="text-sm font-bold text-[#0d2433]">
                  No centres or stockists matched &ldquo;{searchQuery}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategory('all');
                  }}
                  className="text-xs font-bold uppercase tracking-wider text-[#0a74b5] hover:text-[#0d2433] cursor-pointer"
                >
                  Reset Search
                </button>
              </div>
            ) : (
              filteredLocations.map((loc) => {
                const selected = loc.id === activeLocation.id;
                const Icon =
                  loc.category === 'hq'
                    ? Building2
                    : loc.category === 'collection-centre'
                      ? Milk
                      : Store;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setSelectedId(loc.id)}
                    data-testid={`locator-item-${loc.id}`}
                    className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer flex items-start gap-3.5 ${
                      selected
                        ? 'bg-white border-[#0a74b5] shadow-[0_12px_28px_-16px_rgba(10,116,181,0.35)]'
                        : 'bg-white/90 border-[#c3e8fb] hover:bg-white hover:border-[#27a8ec]'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-[#0d2433] text-[#8fd5f7]'
                          : 'bg-[#eef8fe] text-[#0a74b5] border border-[#c3e8fb]'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0a74b5]">
                          {loc.town} · {getCategoryLabel(loc.category)}
                        </span>
                        <span className="text-[10px] font-semibold text-[#0d2433]/55 shrink-0">
                          {loc.region}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-[#0d2433] mt-0.5 truncate">
                        {loc.name}
                      </h3>
                      <p className="text-xs text-[#0d2433]/70 mt-0.5 truncate">
                        {loc.address}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
