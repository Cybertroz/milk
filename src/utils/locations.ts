export type LocationCategory = 'collection-centre' | 'stockist' | 'hq';

export interface CooperativeLocation {
  id: string;
  name: string;
  category: LocationCategory;
  region: 'Limuru Highlands' | 'Kiambu Corridor' | 'Nairobi Metro';
  town: string;
  address: string;
  hours: string;
  services: string[];
  contactPhone: string;
  mapsUrl: string;
  mapCoords: { x: number; y: number };
}

export const LIMURU_LOCATIONS: CooperativeLocation[] = [
  {
    id: 'maziwa-house-hq',
    name: 'Maziwa House HQ & Processing Plant',
    category: 'hq',
    region: 'Limuru Highlands',
    town: 'Limuru Town',
    address: 'Maziwa House, 4th Floor · P.O. Box 8-00217, Limuru',
    hours: 'Mon–Sat · 6:00 AM – 6:00 PM',
    services: [
      'Direct Intake Plant',
      'Wholesale Crates Desk',
      'Member Welfare & Admin',
      'Cold-Chain Dispatch Hub',
    ],
    contactPhone: '020-2010611',
    mapsUrl: 'https://maps.google.com/?q=Maziwa+House+Limuru+Kenya',
    mapCoords: { x: 195, y: 120 },
  },
  {
    id: 'tigoni-cooling',
    name: 'Tigoni Farmers Cooling Centre',
    category: 'collection-centre',
    region: 'Limuru Highlands',
    town: 'Tigoni',
    address: 'Tigoni Tea Zone Junction, Limuru-Banana Road',
    hours: 'Daily · 5:30 AM – 1:00 PM & 3:30 PM – 6:00 PM',
    services: ['Chilled Milk Intake', 'Freshness & Density Grading', 'LIMDA Feeds Check-Off'],
    contactPhone: '0713-833814',
    mapsUrl: 'https://maps.google.com/?q=Tigoni+Limuru+Kenya',
    mapCoords: { x: 245, y: 148 },
  },
  {
    id: 'uplands-centre',
    name: 'Uplands Collection & Agrovet Depot',
    category: 'collection-centre',
    region: 'Limuru Highlands',
    town: 'Uplands / Lari',
    address: 'Uplands Trading Centre, Old Naivasha Road',
    hours: 'Daily · 5:30 AM – 2:00 PM',
    services: ['Milk Cooling Tanks', 'AI Breeding & Vet Desk', '70kg LIMDA Dairy Meal'],
    contactPhone: '0713-833814',
    mapsUrl: 'https://maps.google.com/?q=Uplands+Lari+Kiambu+Kenya',
    mapCoords: { x: 145, y: 82 },
  },
  {
    id: 'ndeiya-centre',
    name: 'Ndeiya Village Collection Hub',
    category: 'collection-centre',
    region: 'Limuru Highlands',
    town: 'Ndeiya / Nguirubi',
    address: 'Ndeiya Centre, Limuru West',
    hours: 'Daily · 5:45 AM – 12:30 PM',
    services: ['Morning Raw Milk Weighing', 'Mineral Supplements', 'Extension Visits'],
    contactPhone: '0713-833814',
    mapsUrl: 'https://maps.google.com/?q=Ndeiya+Limuru+Kenya',
    mapCoords: { x: 112, y: 158 },
  },
  {
    id: 'limuru-town-stockist',
    name: 'Limuru Town Fresh Mart Stockist',
    category: 'stockist',
    region: 'Limuru Highlands',
    town: 'Limuru Town',
    address: 'Opposite Limuru Main Bus Stage, Biashara Street',
    hours: 'Daily · 7:00 AM – 8:30 PM',
    services: ['All Relish Flavours', '90-Day Limuru Fresh 500ml', '5L Catering Packs'],
    contactPhone: '020-2010611',
    mapsUrl: 'https://maps.google.com/?q=Limuru+Town+Kenya',
    mapCoords: { x: 205, y: 136 },
  },
  {
    id: 'ruaka-two-rivers-stockist',
    name: 'Ruaka & Northern Bypass Chilled Stockist',
    category: 'stockist',
    region: 'Kiambu Corridor',
    town: 'Ruaka',
    address: 'Ruaka Shopping Arcade, Limuru Road',
    hours: 'Daily · 7:30 AM – 9:00 PM',
    services: ['Relish 250ml–5L', '90-Day Whole Milk Packs', 'Tray Pickups'],
    contactPhone: '0713-833814',
    mapsUrl: 'https://maps.google.com/?q=Ruaka+Kiambu+Kenya',
    mapCoords: { x: 292, y: 186 },
  },
  {
    id: 'kiambu-town-stockist',
    name: 'Kiambu Town Dairy & Bakery Depot',
    category: 'stockist',
    region: 'Kiambu Corridor',
    town: 'Kiambu Town',
    address: 'Biashara Plaza, Kiambu Road',
    hours: 'Daily · 7:00 AM – 8:30 PM',
    services: ['Retail Packs', 'School & Parlor Trays', 'M-Pesa Express Pickup'],
    contactPhone: '0713-833814',
    mapsUrl: 'https://maps.google.com/?q=Kiambu+Town+Kenya',
    mapCoords: { x: 330, y: 150 },
  },
  {
    id: 'westlands-stockist',
    name: 'Westlands & Parklands Chilled Outlet',
    category: 'stockist',
    region: 'Nairobi Metro',
    town: 'Westlands',
    address: 'Mpaka Road Dairy Corner, Westlands',
    hours: 'Daily · 8:00 AM – 9:00 PM',
    services: ['Relish Lemon Biscuit & Passion', 'Office Pantry Cartons', 'Same-Day Cold Van'],
    contactPhone: '0713-833814',
    mapsUrl: 'https://maps.google.com/?q=Westlands+Nairobi+Kenya',
    mapCoords: { x: 356, y: 232 },
  },
  {
    id: 'roysambu-thika-rd',
    name: 'Thika Road / Roysambu Wholesale Point',
    category: 'stockist',
    region: 'Nairobi Metro',
    town: 'Roysambu / Garden City',
    address: 'Kamiti Road Junction, Off Thika Superhighway',
    hours: 'Daily · 7:30 AM – 8:30 PM',
    services: ['Wholesale Cartons', 'Relish 2L & 5L Jerrycans', 'Estate Mini-Mart Resupply'],
    contactPhone: '0713-833814',
    mapsUrl: 'https://maps.google.com/?q=Roysambu+Thika+Road+Nairobi',
    mapCoords: { x: 406, y: 196 },
  },
];

export function filterCooperativeLocations(
  query: string,
  category: LocationCategory | 'all' = 'all'
): CooperativeLocation[] {
  const cleaned = query.trim().toLowerCase();
  return LIMURU_LOCATIONS.filter((loc) => {
    if (category !== 'all' && loc.category !== category) return false;
    if (!cleaned) return true;
    return (
      loc.name.toLowerCase().includes(cleaned) ||
      loc.town.toLowerCase().includes(cleaned) ||
      loc.region.toLowerCase().includes(cleaned) ||
      loc.address.toLowerCase().includes(cleaned) ||
      loc.services.some((svc) => svc.toLowerCase().includes(cleaned))
    );
  });
}
