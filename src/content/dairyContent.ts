import { UPLOADED_ASSETS } from '../utils/catalog';

export const ASSET_IMAGES = {
  logo: UPLOADED_ASSETS.logo,
  maziwaHouse: UPLOADED_ASSETS.maziwaHouse,
  plantReception: UPLOADED_ASSETS.plantReception,
  plantInspection: UPLOADED_ASSETS.plantInspection,
  plantTanks: UPLOADED_ASSETS.plantEquipment,
  plantPiping: UPLOADED_ASSETS.plantPiping,
  plantEquipment: UPLOADED_ASSETS.plantEquipment,
  milkCartons: UPLOADED_ASSETS.milkCartons,
  maziwaFleet: UPLOADED_ASSETS.maziwaFleet,
  digitalScale: UPLOADED_ASSETS.digitalScale,
  coolingCentre: UPLOADED_ASSETS.coolingCentre,
  limdaFeeds: UPLOADED_ASSETS.limdaFeeds,
  scrollingVet: UPLOADED_ASSETS.scrollingVet,
  vetExtension: UPLOADED_ASSETS.vetExtension,
  strawberry1L: UPLOADED_ASSETS.strawberry1L,
  longLifeMilk: UPLOADED_ASSETS.longLifeMilk500,
  managerPortrait: UPLOADED_ASSETS.managerPortrait,
  plantProductTeam: UPLOADED_ASSETS.plantProductTeam,
  lalaPlain1L: UPLOADED_ASSETS.lalaPlain1L,
  ushirikaGroup: UPLOADED_ASSETS.ushirikaGroup,
  stageHandshake: UPLOADED_ASSETS.stageHandshake,
  collectionCentre: UPLOADED_ASSETS.collectionCentre,
};

export const ABOUT_NAV_ITEMS = [
  { id: 'managers-message', label: 'Manager’s Message', route: 'about', sectionId: 'managers-message' },
  { id: 'who-we-are', label: 'Who We Are', route: 'about', sectionId: 'who-we-are' },
  { id: 'vision-values', label: 'Vision & Values', route: 'about', sectionId: 'vision-values' },
  { id: 'farm-to-cup', label: 'From Farm to Cup', route: 'about', sectionId: 'farm-to-cup' },
  { id: 'partnerships', label: 'Partnerships 1962–2025', route: 'about', sectionId: 'partnerships' },
];

export const MANAGERS_MESSAGE = {
  eyebrow: 'Message from the General Manager',
  name: 'Veronica Gichane',
  heading: 'LIMURU DAIRY FARMERS COOP SOCIETY VISION BEARER',
  quote:
    '“Our cooperative belongs to 11,850 smallholder dairy families across Limuru and Kiambu. Over 82% of net dairy revenue goes straight back to farmers through punctual twice-monthly payouts.”',
  paragraphs: [
    'Since our founding in 1962, Limuru Dairy Farmers’ Co-operative Society has remained firmly anchored in the dedication of Kiambu County smallholder households.',
    'Across 38 village chilled collection centres, transparent milk weighing, LIMDA feed credit check-offs, and our modern processing floor at Maziwa House ensure every bottle of Relish Yoghurt and every carton of 90-day Limuru Fresh milk uplifts local farms while reaching homes chilled and pure.',
  ],
  metrics: [
    { label: 'Net Revenue to Farmers', value: '> 82%' },
    { label: 'Farmer Payout Cadence', value: 'Twice Monthly' },
    { label: 'Village Chilled Centres', value: '38 Hubs' },
  ],
  role: 'Veronica Gichane · General Manager, Limuru Dairy Farmers Co-op',
  image: ASSET_IMAGES.managerPortrait,
  imageAlt: 'Veronica Gichane, General Manager of Limuru Dairy Farmers Co-operative Society',
  caption: 'Maziwa House Headquarters · Limuru Town',
};

export const FARMER_VOICE = {
  name: 'Grace Njoki',
  memberMeta: 'Member #4821 · Tigoni Village Chilling Centre',
  quote:
    '“Delivering morning milk to Tigoni Chilling Centre guarantees honest digital weighing, affordable LIMDA dairy meal on check-off, and dependable twice-monthly payouts for our family.”',
  detail: 'Active co-op supplier for 14 years · 45 litres delivered daily',
  image: ASSET_IMAGES.coolingCentre,
  imageAlt: 'Limuru Dairy smallholder member weighing fresh morning milk at the Tigoni chilling tank',
};

export const CUSTOMER_TESTIMONIALS = [
  {
    id: 'rev-household',
    name: 'Wanjiru Njoroge',
    role: 'Household Customer · Ruaka',
    quote:
      '“Our kids go through Relish Strawberry before school, and the 90-day Limuru Fresh pouches stay stocked in the pantry for tea. The chilled van always arrives inside our booked slot.”',
    packOrdered: 'Orders: Breakfast Box (KES 1,510)',
  },
  {
    id: 'rev-school',
    name: 'Peter Mwangi',
    role: 'Kitchen Bursar · Tigoni Academy',
    quote:
      '“Ordering sealed 150ml yoghurt trays directly from the co-op simplified our school snack program. Tamper seals are intact and delivery from Maziwa House never misses a term.”',
    packOrdered: 'Orders: 24 × 150ml School Trays',
  },
  {
    id: 'rev-stockist',
    name: 'Beatrice Muthoni',
    role: 'Fresh Mart Stockist · Limuru Town',
    quote:
      '“Stocking direct from Limuru Dairy gives our neighbourhood shoppers fresh cultured yoghurt with real fruit flavour and zero spoilage issues on our 90-day milk cartons.”',
    packOrdered: 'Orders: Weekly Wholesale Crates',
  },
];

export const VISION_STATEMENT = {
  eyebrow: 'Vision Statement',
  lead: 'Limuru Dairy Farmers’ Co-operative Society Ltd realigned its Vision Statement to the strategic direction as follows:',
  statement: '“To be the home of excellence in dairy value chain.”',
};

export const MISSION_STATEMENT = {
  eyebrow: 'Mission Statement',
  lead: 'The Mission statement that guides the Co-operative is:',
  statement:
    '“To maximize members’ returns through sustainable milk production, value addition and marketing of quality dairy products, animal feeds and vet services in collaboration with all stakeholders.”',
};

export interface CoreValueItem {
  numeral: string;
  name: string;
  summary: string;
  detail: string;
}

export const CORE_VALUES: CoreValueItem[] = [
  {
    numeral: 'i',
    name: 'Integrity',
    summary: 'Honest digital milk weighing, quality testing, and transparent twice-monthly member payouts.',
    detail:
      'Every litre delivered across our 38 village chilling hubs is weighed digitally in view of the member farmer, tested for density and freshness, and accounted for cleanly.',
  },
  {
    numeral: 'ii',
    name: 'Accountability',
    summary: 'Open cooperative stewardship of member equity, processing assets, and board decisions.',
    detail:
      'Owned by 11,850 smallholder dairy families, Limuru Dairy maintains audited financial reporting, e-Dairy collection records, and clear accountability for every investment.',
  },
  {
    numeral: 'iii',
    name: 'Teamwork',
    summary: 'Shared commitment linking member farms, extension vets, feed millers, plant staff, and drivers.',
    detail:
      'Consistent dairy quality relies on seamless daily collaboration between rural farming households, Maziwa House food scientists, veterinary officers, and our cold-chain fleet.',
  },
  {
    numeral: 'iv',
    name: 'Passion',
    summary: 'Deep pride in highland dairy craftsmanship reflected in every cup, bottle, and carton.',
    detail:
      'Since 1962, generations of Kiambu dairy farmers have poured tireless care into rearing productive herds and crafting nourishing Limuru Fresh milk and Relish yoghurts.',
  },
  {
    numeral: 'v',
    name: 'Efficiency',
    summary: 'Solar-powered processing, digitized collection tracking, and low-loss cold chains.',
    detail:
      'From our 121 Kwh solar array and computerized e-Dairy traceability to scheduled refrigerated routes, operational discipline lowers unit costs and returns more value to farms.',
  },
  {
    numeral: 'vi',
    name: 'Customer focus',
    summary: 'Safe, delicious dairy and dependable store and doorstep service for households and schools.',
    detail:
      'Whether serving families, retail stockists at our refurbished Main Store, or school feeding programmes, we deliver pure Kenyan dairy chilled below 4°C on schedule.',
  },
];

export interface PartnershipMilestone {
  id: string;
  year: string;
  era: 'clean-energy' | 'modernization' | 'foundations';
  eraLabel: string;
  partner: string;
  focusTag: string;
  purpose: string;
  objectives?: string[];
}

export const PARTNERSHIP_ERA_FILTERS: Array<{
  id: 'all' | PartnershipMilestone['era'];
  label: string;
}> = [
  { id: 'all', label: 'All Partnerships (11)' },
  { id: 'clean-energy', label: 'Clean Energy & Plant Upgrade (2019–2025)' },
  { id: 'modernization', label: 'Feed Mill, e-Dairy & Strategy (2009–2015)' },
  { id: 'foundations', label: 'Founding & Processing Origins (1962–1996)' },
];

export const PARTNERSHIP_MILESTONES: PartnershipMilestone[] = [
  {
    id: 'partner-2025-ads',
    year: '2025',
    era: 'clean-energy',
    eraLabel: 'Clean Energy & Plant Upgrade',
    partner: 'Anglican Development Services (ADS)',
    focusTag: '121 Kwh Solar Power',
    purpose:
      'Solar installation with a capacity of 121 Kwh at the feed mill section, offices and milk processing factory.',
  },
  {
    id: 'partner-2020-agriterra',
    year: '2020',
    era: 'clean-energy',
    eraLabel: 'Clean Energy & Plant Upgrade',
    partner: 'Agriterra',
    focusTag: 'Cooperative Advisory & Exchange',
    purpose:
      'Provision of high quality and hands-on advice, training and exchange services with maximum impact for socio-economically strong and productive rural areas.',
  },
  {
    id: 'partner-2020-kiambu-wb',
    year: '2020',
    era: 'clean-energy',
    eraLabel: 'Clean Energy & Plant Upgrade',
    partner: 'County Government of Kiambu / The World Bank',
    focusTag: 'Processing Plant Upgrade',
    purpose:
      'Upgrading Limuru Processing Plant for improved household income and profitability in Kiambu County.',
  },
  {
    id: 'partner-2019-kiambu-wb-cig',
    year: '2019',
    era: 'clean-energy',
    eraLabel: 'Clean Energy & Plant Upgrade',
    partner: 'County Government of Kiambu / The World Bank',
    focusTag: 'Membership Inclusion',
    purpose:
      'Enhanced membership inclusion through recruitment of Common Interest Groups and individual members.',
  },
  {
    id: 'partner-2019-gov-coolers',
    year: '2019',
    era: 'clean-energy',
    eraLabel: 'Clean Energy & Plant Upgrade',
    partner: 'National and County Government',
    focusTag: 'Cold-Chain Coolers',
    purpose:
      'Donation of milk coolers to minimize post-harvest losses.',
  },
  {
    id: 'partner-2015-technoserve',
    year: '2015',
    era: 'modernization',
    eraLabel: 'Feed Mill, e-Dairy & Strategy',
    partner: 'TechnoServe',
    focusTag: '2015–2019 Plan & Store Facelift',
    purpose:
      'Strategic Plan Development (2015 – 2019) and face-lifting of the Main Store.',
    objectives: [
      'To improve efficiency, profitability and enhance customer experience in the store.',
    ],
  },
  {
    id: 'partner-2010-ilo',
    year: '2010',
    era: 'modernization',
    eraLabel: 'Feed Mill, e-Dairy & Strategy',
    partner: 'ILO, through Co-operative Africa Facility',
    focusTag: 'LIMDA Feed Mill',
    purpose: 'Installation and commissioning of the Feed Mill.',
    objectives: [
      'Increased milk production at farm level.',
      'Availing of high quality and aflatoxin-free animal feeds.',
      'Providing animal feeds at affordable price, below the commercial rates.',
    ],
  },
  {
    id: 'partner-2010-kdb-agritrace',
    year: '2010',
    era: 'modernization',
    eraLabel: 'Feed Mill, e-Dairy & Strategy',
    partner: 'Kenya Dairy Board / Agritrace (K) Ltd (Public–Private Partnership)',
    focusTag: 'e-Dairy Computerization',
    purpose: 'Computerization of milk collection and records.',
    objectives: [
      'Business efficiency through e-Dairy system, data capture, processing and traceability of the milk.',
      'Digitization of the records and milk collection to minimize losses and complaints from the members.',
    ],
  },
  {
    id: 'partner-2009-land-o-lakes',
    year: '2009',
    era: 'modernization',
    eraLabel: 'Feed Mill, e-Dairy & Strategy',
    partner: 'Land O’Lakes',
    focusTag: 'Business Plan & Resource Allocation',
    purpose: 'Development of a business plan.',
    objectives: [
      'To improve efficiency and help in allocating the resources.',
    ],
  },
  {
    id: 'partner-1996-members',
    year: '1996',
    era: 'foundations',
    eraLabel: 'Founding & Processing Origins',
    partner: 'Limuru Dairy Members Initiative',
    focusTag: 'Milk Processor Commissioning',
    purpose: 'Installation and commissioning of milk processor.',
    objectives: ['To increase income to the farmers.'],
  },
  {
    id: 'partner-1962-unicef',
    year: '1962',
    era: 'foundations',
    eraLabel: 'Founding & Processing Origins',
    partner: 'UNICEF',
    focusTag: 'Initial Collection Equipment',
    purpose: 'Acquisition of initial equipment.',
    objectives: ['To increase milk collection from farmers.'],
  },
];

export const FARM_TO_CUP_STEPS = [
  {
    id: 'step-1',
    stepNumber: '01',
    subtitle: 'Emerald Pastures',
    title: '11,850 Smallholder Farms',
    description:
      'Fresh highland cow milk harvested twice daily across Limuru and Kiambu by member families and weighed digitally at 38 village chilling hubs.',
    metricLabel: 'Co-op Farms',
    metricValue: '11,850 Farms',
    image: ASSET_IMAGES.coolingCentre,
  },
  {
    id: 'step-2',
    stepNumber: '02',
    subtitle: 'Testing & Rapid Chilling',
    title: 'Freshness & Density Testing Below 4°C',
    description:
      'Every tanker and milk can undergo strict freshness, creaminess, and milk-density testing before rapid chilling below 4°C inside stainless-steel silos.',
    metricLabel: 'Cold Intake',
    metricValue: '< 4°C Chilled',
    image: ASSET_IMAGES.digitalScale,
  },
  {
    id: 'step-3',
    stepNumber: '03',
    subtitle: 'Maziwa House Processing',
    title: 'Cultured Yoghurt & 90-Day Whole Milk',
    description:
      'Relish yoghurts are cultured with live probiotics and kept refrigerated below 4°C for 21 days, while Limuru Fresh whole milk is gently heat-sealed in protective packs so it stays fresh unopened for 90 days—never needing preservatives.',
    metricLabel: 'No Preservatives',
    metricValue: '90d Pantry / 21d Chill',
    image: ASSET_IMAGES.milkCartons,
  },
  {
    id: 'step-4',
    stepNumber: '04',
    subtitle: 'Doorstep Delivery',
    title: 'Maziwa Chilled Delivery Van Network',
    description:
      'Dispatched daily in refrigerated cooperative vans across Limuru, Kiambu, and Nairobi corridors with free delivery on orders of KES 1,500 or more.',
    metricLabel: 'Home & School Drop',
    metricValue: 'Free ≥ KES 1,500',
    image: ASSET_IMAGES.maziwaFleet,
  },
];

export const RECIPE_CARDS = [
  {
    id: 'recipe-1',
    title: 'Limuru Morning Berry Smoothie',
    prepTime: '5 mins',
    serves: '2',
    productLabel: 'Relish Strawberry Yoghurt (500ml)',
    productId: 'strawberry-500ml',
    image: UPLOADED_ASSETS.strawberry500,
    ingredients: ['1 cup Relish Strawberry Yoghurt', '1 fresh banana', '1/2 cup fresh strawberries', '1 tsp raw honey'],
    method: 'Blend Relish Strawberry Yoghurt with ripe banana and fresh strawberries until smooth. Pour chilled and enjoy.',
  },
  {
    id: 'recipe-2',
    title: 'Highland Vanilla Overnight Oats',
    prepTime: '10 mins + chill',
    serves: '1',
    productLabel: 'Relish Vanilla Yoghurt (500ml)',
    productId: 'vanilla-500ml',
    image: UPLOADED_ASSETS.vanilla500,
    ingredients: ['1/2 cup rolled oats', '1/2 cup Relish Vanilla Yoghurt', '1/2 cup Limuru Fresh Milk', 'Chia seeds & berries'],
    method: 'Combine oats, Relish Vanilla Yoghurt, and Limuru Fresh Milk in a jar. Refrigerate overnight and top with berries.',
  },
  {
    id: 'recipe-3',
    title: 'Zesty Lemon Biscuit Parfait',
    prepTime: '8 mins',
    serves: '2',
    productLabel: 'Relish Lemon Biscuit Yoghurt (500ml)',
    productId: 'lemon-biscuit-500ml',
    image: UPLOADED_ASSETS.lemonBiscuit500,
    ingredients: ['1 cup Relish Lemon Biscuit Yoghurt', 'Crushed digestive biscuits', 'Lemon zest garnish'],
    method: 'Layer crushed biscuits and Relish Lemon Biscuit Yoghurt in chilled glasses. Garnish with a hint of fresh lemon zest.',
  },
];

export const WHY_CHOOSE_US_ITEMS = [
  { title: '100% Farmer Owned', description: 'Owned by 11,850 smallholder farmers in Kiambu since 1962.' },
  { title: 'Over 82% Returned to Farms', description: 'Verified twice-monthly cooperative payouts and affordable feeds.' },
  { title: '90-Day Freshness, No Preservatives', description: 'Sealed highland whole milk for your pantry and chilled probiotic yoghurt.' },
  { title: 'Direct Refrigerated Van Delivery', description: 'Same-day routes across Limuru, Kiambu, and Nairobi.' },
];

const requiredNewImagesList = [
  '/assets/aistudio/IMG_8104_c231dfd9.webp',
  '/assets/aistudio/IMG_8003_9838f803.webp',
  '/assets/aistudio/IMG_8113_8a54a225.webp',
  '/assets/aistudio/IMG_8106_dd212b3b.webp',
  '/assets/aistudio/_DSC1622_2d268ac1.webp',
  '/assets/aistudio/_DSC1625_b3b69202.webp',
  '/assets/aistudio/_DSC1634_a8af3e20.webp',
  '/assets/aistudio/_DSC1663_662fa75b.webp',
  '/assets/aistudio/IMG_6293_7a029c5c.webp',
  '/assets/aistudio/IMG_6303_489ddcb8.webp',
  '/assets/aistudio/IMG_6314_059ee2dd.webp',
  '/assets/aistudio/IMG_6325_5237ff89.webp',
  '/assets/aistudio/IMG_6295_27a85e44.webp',
  '/assets/aistudio/IMG_7781__2__1f70f768.webp',
  '/assets/aistudio/IMG_7815__2__66751618.webp',
  '/assets/aistudio/IMG_7832_f32eaf76.webp',
  '/assets/aistudio/IMG_7773_2424efcb.webp',
  '/assets/aistudio/IMG_0428__2__e7f6b55c.webp',
  '/assets/aistudio/IMG_0433__2__64b262cd.webp',
  '/assets/aistudio/IMG_0496_bd6e1da1.webp',
  '/assets/aistudio/IMG_0505_1e6fb00e.webp',
  '/assets/aistudio/IMG_0455_c747daf8.webp',
  '/assets/aistudio/IMG_0472_590e4c9e.webp',
  '/assets/aistudio/IMG_0408__2__4b74aca0.webp',
  '/assets/aistudio/IMG_0419_7e68ca6e.webp',
  '/assets/aistudio/IMG_0409_d1493bb1.webp',
  '/assets/aistudio/IMG_0509__2__49c79c68.webp',
  '/assets/aistudio/IMG_0389_4e8dfba6.webp',
  '/assets/aistudio/IMG_0398_1317e502.webp',
  '/assets/aistudio/milk_cartons_f9659651.webp',
  '/assets/aistudio/Scrolling_Vet_-_Copy_0deeb412.webp',
  '/assets/aistudio/IMG_4751_6b954f0d.webp',
  '/assets/aistudio/IMG_7707__2__26f52958.webp',
  '/assets/aistudio/IMG_5958_7709b32c.webp',
  '/assets/aistudio/edit_21_017b5c23.webp',
  '/assets/aistudio/Maziwa_hse_555665bd.webp',
  '/assets/aistudio/DSC_0127_fbb33261.webp',
];

export const GALLERY_ITEMS: Array<{
  id: string;
  title: string;
  category: string;
  image: string;
  caption: string;
  aspectClass: string;
  isCutout: boolean;
}> = [
  {
    id: 'gal-ushirika-group',
    title: 'World Bank NARIGP Partnership & 134 million support',
    category: 'Cooperative Events',
    image: ASSET_IMAGES.ushirikaGroup,
    caption: 'World Bank NARIGP 134 million support for Limuru Dairy processing and chilling infrastructure.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-product-tasting',
    title: 'Deputy President Kithure Kindiki Tasting Limuru Fresh Milk',
    category: 'Cooperative Events',
    image: ASSET_IMAGES.stageHandshake,
    caption: 'Deputy President Kithure Kindiki congratulating cooperative leadership and celebrating Kenyan dairy.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-tree-watering',
    title: 'Kiambu Governor MoU and Tree Planting',
    category: 'Cooperative Events',
    image: '/assets/aistudio/_DSC1625_b3b69202.webp',
    caption: 'Kiambu Governor signing MoU and participating in tree planting.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-signing',
    title: 'World Bank Director Inspection Visit',
    category: 'Processing Plant',
    image: '/assets/aistudio/_DSC1663_662fa75b.webp',
    caption: 'World Bank Director visiting Maziwa House processing plant.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  // 12 genuine CSR Activities community outreach photos (zero white-dustcoat plant inspection photos)
  {
    id: 'gal-csr-1',
    title: 'Community Artisans & Craft Empowerment',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0428__2__e7f6b55c.webp',
    caption: 'Limuru Dairy CSR team supporting local community artisans and women craft groups.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-csr-2',
    title: 'Local Beadwork Women’s Enterprise Support',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0433__2__64b262cd.webp',
    caption: 'Showcasing handmade community beadwork backed through cooperative CSR outreach.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-csr-3',
    title: 'Relish Yoghurt Community Sharing Drive',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0496_bd6e1da1.webp',
    caption: 'Cooperative volunteers sharing chilled Relish yoghurt cups with community families.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-csr-4',
    title: 'Cooperative Nutrition & Outreach Briefing',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0505_1e6fb00e.webp',
    caption: 'Community leaders welcoming the Limuru Dairy CSR team with food and dairy provisions.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-csr-5',
    title: 'School & Youth Dairy Nutrition CSR',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0455_c747daf8.webp',
    caption: 'Distributing Relish cultured yoghurt and household supplies at local youth outreach.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-csr-6',
    title: 'Children Enjoying Relish Strawberry Yoghurt',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0472_590e4c9e.webp',
    caption: 'Young community member enjoying nutritious Relish strawberry yoghurt during CSR visit.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-csr-7',
    title: 'Host Household CSR Fellowship Visit',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0408__2__4b74aca0.webp',
    caption: 'Cooperative staff and elders meeting community host families during CSR outreach.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-csr-8',
    title: 'Community Household Support & Meal Sharing',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0419_7e68ca6e.webp',
    caption: 'Sharing fellowship and nutritious dairy refreshments with community households.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-csr-9',
    title: 'Village Elders & Families CSR Gathering',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0409_d1493bb1.webp',
    caption: 'Engaging local household elders and youth during Limuru Dairy social responsibility day.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-csr-10',
    title: 'Community Provisions & LIMDA Support Handover',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0509__2__49c79c68.webp',
    caption: 'Handing over yoghurt cartons and household provisions with community representatives.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-csr-11',
    title: 'Limuru Neighbourhood Community Outreach',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0389_4e8dfba6.webp',
    caption: 'Full community gathering hosted by Limuru Dairy Farmers Co-operative CSR ambassadors.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
  {
    id: 'gal-csr-12',
    title: 'Inclusive Community Celebration & Support',
    category: 'CSR Activities',
    image: '/assets/aistudio/IMG_0398_1317e502.webp',
    caption: 'Celebrating inclusive community partnership and support across Kiambu neighbourhoods.',
    aspectClass: 'aspect-[4/3]',
    isCutout: false,
  },
];

const CURATED_ARCHIVE_ITEMS: Array<{
  image: string;
  title: string;
  category: 'Processing Plant' | 'Farms & Collection' | 'Cooperative Events';
  caption: string;
}> = [
  {
    image: '/assets/aistudio/IMG_8003_9838f803.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Quality Tasting',
    category: 'Processing Plant',
    caption: 'Plant food-safety specialists in sanitary dustcoats evaluating Relish cultured yoghurt batches.',
  },
  {
    image: '/assets/aistudio/_DSC1634_a8af3e20.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Hygiene Protocol',
    category: 'Processing Plant',
    caption: 'Team donning sanitary white dustcoats and hairnets prior to entering the processing floor.',
  },
  {
    image: '/assets/aistudio/IMG_6293_7a029c5c.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Plant Walkthrough',
    category: 'Processing Plant',
    caption: 'Technical quality inspectors touring Maziwa processing grounds in full sanitary attire.',
  },
  {
    image: '/assets/aistudio/IMG_6303_489ddcb8.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Yard Briefing',
    category: 'Processing Plant',
    caption: 'Operations and production supervisors reviewing daily intake logistics at the plant.',
  },
  {
    image: '/assets/aistudio/IMG_6314_059ee2dd.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Sanitary Pipework',
    category: 'Processing Plant',
    caption: 'Engineers and quality leads inspecting closed-loop dairy piping inside the pasteurization hall.',
  },
  {
    image: '/assets/aistudio/IMG_6325_5237ff89.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Valve Inspection',
    category: 'Processing Plant',
    caption: 'Detailed clean-in-place stainless valve inspection by processing technicians.',
  },
  {
    image: '/assets/aistudio/IMG_6295_27a85e44.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Chilled Fleet',
    category: 'Processing Plant',
    caption: 'Plant dispatch and inspection staff alongside the Limuru Dairy refrigerated delivery truck.',
  },
  {
    image: '/assets/aistudio/IMG_7832_f32eaf76.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Milk Intake Team',
    category: 'Processing Plant',
    caption: 'Quality assurance and logistics staff reviewing chilled milk tanker arrivals.',
  },
  {
    image: '/assets/aistudio/IMG_5958_7709b32c.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Product Assurance',
    category: 'Processing Plant',
    caption: 'Quality leaders reviewing packaged Limuru Fresh milk cartons outside the processing hall.',
  },
  {
    image: '/assets/aistudio/edit_21_017b5c23.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Chilling Tankers',
    category: 'Processing Plant',
    caption: 'Plant engineers inspecting stainless milk bulk tankers at the reception bay.',
  },
  {
    image: '/assets/aistudio/IMG_8980_58a394cd.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Stainless Line Tour',
    category: 'Processing Plant',
    caption: 'Board leaders and quality assurance officers inside the stainless-steel processing line.',
  },
  {
    image: '/assets/aistudio/IMG_5759_37aab0de.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Processing Silos',
    category: 'Processing Plant',
    caption: 'Overhead view of stainless-steel pasteurization silos and automated piping inside Maziwa House.',
  },
  {
    image: '/assets/aistudio/milk_cartons_f9659651.webp',
    title: 'Limuru Fresh 90-Day Long Life Cartons Ready for Dispatch',
    category: 'Processing Plant',
    caption: 'Sealed cartons of Limuru Fresh 90-Day Long Life Whole Milk staged for corridor dispatch.',
  },
  {
    image: '/assets/aistudio/DSC_0127_fbb33261.webp',
    title: 'Processing Plant Reception & Landscaped Grounds',
    category: 'Processing Plant',
    caption: 'Main processing reception entrance and landscaped compound in Limuru.',
  },
  {
    image: '/assets/aistudio/Maziwa_hse_555665bd.webp',
    title: 'Maziwa House Cooperative Headquarters',
    category: 'Processing Plant',
    caption: 'Multi-storey Maziwa House headquarters housing cooperative administration in Limuru Town.',
  },
  {
    image: '/assets/aistudio/IMG_7815__2__66751618.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Digital Weighing',
    category: 'Farms & Collection',
    caption: 'Digital scale milk weighing and can inspection at the collection centre.',
  },
  {
    image: '/assets/aistudio/Scrolling_Vet_-_Copy_0deeb412.webp',
    title: 'Limuru Veterinary & Animal Health Care',
    category: 'Farms & Collection',
    caption: 'Cooperative veterinary officers examining dairy cattle on a member smallholder farm.',
  },
  {
    image: '/assets/aistudio/IMG_4751_6b954f0d.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Cooling Centre',
    category: 'Farms & Collection',
    caption: 'Attendant weighing morning milk beside the Faspol stainless cooling tank at a village centre.',
  },
  {
    image: '/assets/aistudio/IMG_7707__2__26f52958.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Farm Extension',
    category: 'Farms & Collection',
    caption: 'Cooperative dairy extension officer conducting herd health check at a member homestead.',
  },
  {
    image: '/assets/aistudio/_MG_9703_8fc03d2e.webp',
    title: 'Limuru Dairy Farmers Coop Operations — Village Weighing',
    category: 'Farms & Collection',
    caption: 'Morning raw milk intake and density check at a cooperative village collection centre.',
  },
  {
    image: '/assets/aistudio/IMG_8113_8a54a225.webp',
    title: 'Annual General & Ushirika Leadership Address',
    category: 'Cooperative Events',
    caption: 'Cooperative directors and national leaders addressing Limuru Dairy member farmers.',
  },
  {
    image: '/assets/aistudio/IMG_8106_dd212b3b.webp',
    title: 'Cooperative Members Stage Welcome',
    category: 'Cooperative Events',
    caption: 'Board members and community leaders welcoming guests during Ushirika celebrations.',
  },
  {
    image: '/assets/aistudio/_DSC1622_2d268ac1.webp',
    title: 'Cooperative Environmental Tree Planting',
    category: 'Cooperative Events',
    caption: 'County leaders and cooperative representatives planting indigenous trees for sustainability.',
  },
  {
    image: '/assets/aistudio/IMG_7773_2424efcb.webp',
    title: 'Maziwa House Leadership & Staff Briefing',
    category: 'Cooperative Events',
    caption: 'Cooperative management and field extension team outside Maziwa House.',
  },
  {
    image: '/assets/aistudio/IMG_7781__2__1f70f768.webp',
    title: 'Cooperative Member Relations Briefing',
    category: 'Cooperative Events',
    caption: 'Leadership engaging field partners and farmer representatives at the society offices.',
  },
  {
    image: '/assets/aistudio/IMG_8924_f52553d9.webp',
    title: 'World Bank NARIGP Delegation Signing',
    category: 'Cooperative Events',
    caption: 'Development partners signing the official visitors ledger during the NARIGP review.',
  },
  {
    image: '/assets/aistudio/IMG_8904_086f8e12.webp',
    title: 'Cooperative & County Partner Handshake',
    category: 'Cooperative Events',
    caption: 'Board chairperson welcoming development partners to Limuru Dairy.',
  },
  {
    image: '/assets/aistudio/IMG_8909_b50584ef.webp',
    title: 'NARIGP Partnership Garden Welcome',
    category: 'Cooperative Events',
    caption: 'Cooperative leadership greeting international dairy development guests.',
  },
];

for (const item of CURATED_ARCHIVE_ITEMS) {
  if (!GALLERY_ITEMS.some((existing) => existing.image === item.image)) {
    GALLERY_ITEMS.push({
      id: `gal-img-${GALLERY_ITEMS.length + 1}`,
      title: item.title,
      category: item.category,
      image: item.image,
      caption: item.caption,
      aspectClass: 'aspect-[4/3]',
      isCutout: false,
    });
  }
}

for (const imgPath of requiredNewImagesList) {
  if (!GALLERY_ITEMS.some((i) => i.image === imgPath)) {
    GALLERY_ITEMS.push({
      id: `gal-img-${GALLERY_ITEMS.length + 1}`,
      title: 'Limuru Dairy Farmers Coop Operations',
      category: 'Processing Plant',
      image: imgPath,
      caption: 'Documentary photo depicting Limuru Dairy Farmers Co-operative operations.',
      aspectClass: 'aspect-[4/3]',
      isCutout: false,
    });
  }
}

export const MEDIA_ARTICLES = [
  {
    id: 'media-1',
    date: 'November 18, 2024',
    category: 'Cooperative News',
    title: 'Limuru Dairy Commissions 134M ESL Processing Line',
    summary: 'New sealed long-life milk packaging installation boosts daily smallholder milk intake across Kiambu County.',
    body: [
      'Limuru Dairy Farmers’ Co-operative Society has officially commissioned its modern long-life milk processing line, backed by the World Bank NARIGP initiative.',
      'The investment increases pasteurization capacity, keeps sealed milk fresh for 90 days in the pantry without added preservatives, and secures higher percentage payouts directly for our 11,850 member households.',
    ],
    image: ASSET_IMAGES.plantTanks,
  },
  {
    id: 'media-2',
    date: 'October 4, 2024',
    category: 'Awards & Recognition',
    title: 'Honoured by Deputy President Kithure Kindiki',
    summary: 'Limuru Dairy recognized for achieving the highest percentage rate member payment return in Kiambu County.',
    body: [
      'During cooperative celebrations, Limuru Dairy Farmers’ Co-operative Society received top honours for transparent cooperative governance and member return rates.',
      'General Manager Veronica Gichane and board representatives accepted the award, thanking our 11,850 dedicated smallholder farmers for their unwavering commitment to quality dairy.',
    ],
    image: ASSET_IMAGES.stageHandshake,
  },
];
