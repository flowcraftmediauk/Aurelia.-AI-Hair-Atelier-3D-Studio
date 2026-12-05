export type HairSilhouetteId = 'waves' | 'lob' | 'bob' | 'updo';

export interface ServiceCategory {
  id: 'hairdressing' | 'color-artistry' | 'scalp-ritual' | 'editorial-styling';
  title: string;
  shortLabel: string;
  image: string;
  imageAlt: string;
  startingPrice: string;
  duration: string;
  summary: string;
  treatments: Array<{
    name: string;
    duration: string;
    price: string;
    detail: string;
  }>;
}

export interface HairShadePreset {
  id: string;
  name: string;
  toneFamily: string;
  silhouette: HairSilhouetteId;
  baseHex: string;
  highlightHex: string;
  sheenLevel: number;
  waveFrequency: number;
  waveAmplitude: number;
  formulaNote: string;
  finishLabel: string;
}

export interface StylistProfile {
  id: string;
  name: string;
  role: string;
  experience: string;
  specialty: string;
  branchId: string;
  bio: string;
  avatarImage: string;
}

export interface StudioBranch {
  id: string;
  district: string;
  address: string;
  phone: string;
  hours: string;
  email: string;
}

export interface LookbookEntry {
  id: string;
  title: string;
  clientQuote: string;
  clientName: string;
  clientRole: string;
  formulaUsed: string;
  outcomeMetric: string;
  image: string;
  silhouette: HairSilhouetteId;
  baseHex: string;
  highlightHex: string;
  sheenLevel: number;
  waveFrequency: number;
  waveAmplitude: number;
  serviceId: ServiceCategory['id'];
  stylistName: string;
}

export interface AIConsultationResult {
  lookTitle: string;
  silhouetteStyle: HairSilhouetteId;
  cutArchitecture: string;
  colorFormula: string;
  baseHex: string;
  highlightHex: string;
  sheenLevel: number;
  waveFrequency: number;
  waveAmplitude: number;
  recommendedServiceId: 'hairdressing' | 'color-artistry' | 'scalp-ritual' | 'editorial-styling';
  recommendedStylist: string;
  stylistRationale: string;
  ritualSteps: string[];
  estimatedDuration: string;
  estimatedPrice: string;
}

export const HERO_PORTRAIT_IMAGE = '/src/assets/images/hero_salon_portrait_1796454759806.jpg';
export const STUDIO_INTERIOR_IMAGE = '/src/assets/images/studio_atelier_interior_1796454762461.jpg';

export const SILHOUETTE_OPTIONS: Array<{
  id: HairSilhouetteId;
  label: string;
  description: string;
}> = [
  {
    id: 'waves',
    label: 'Cascading Waves',
    description: 'Long layered S-waves with sunlit ribbon separation',
  },
  {
    id: 'lob',
    label: 'Clavicle Lob',
    description: 'Collarbone-skimming architectural movement',
  },
  {
    id: 'bob',
    label: 'French Bob',
    description: 'Jawline sculpted frame with satin polish',
  },
  {
    id: 'updo',
    label: 'Editorial Chignon',
    description: 'Twisted couture updo anchored by brass pin',
  },
];

export const STUDIO_BRANCHES: StudioBranch[] = [
  {
    id: 'mayfair',
    district: 'Mayfair Atelier',
    address: '42 Mount Street, Mayfair, London W1K 2TH',
    phone: '+44 20 7946 0812',
    hours: 'Tue – Sat · 09:30 – 20:00',
    email: 'mayfair@aurelia-atelier.com',
  },
  {
    id: 'chelsea',
    district: 'Chelsea Sanctuary',
    address: '118 Pavilion Road, Chelsea, London SW1X 0AX',
    phone: '+44 20 7946 0495',
    hours: 'Tue – Sun · 10:00 – 19:30',
    email: 'chelsea@aurelia-atelier.com',
  },
];

export const ATELIER_SERVICES: ServiceCategory[] = [
  {
    id: 'hairdressing',
    title: 'Architectural Cut & Finish',
    shortLabel: 'Hairdressing',
    image: '/src/assets/images/service_hairdressing_1796454761054.jpg',
    imageAlt: 'Woman with precision layered caramel-brunette hairstyle',
    startingPrice: '£125',
    duration: '75 mins',
    summary:
      'Bespoke dry-and-wet structural cutting calibrated to bone structure, natural wave movement, and effortless grow-out.',
    treatments: [
      {
        name: 'Signature 3D Mapped Cut & Blowout',
        duration: '75 mins',
        price: '£125',
        detail: 'Proportion analysis, custom wet/dry sculptural cut, and silk brush finish.',
      },
      {
        name: 'Editorial Fringe & Face-Frame Restyle',
        duration: '45 mins',
        price: '£75',
        detail: 'Precision curtain framing and internal weight removal for airy movement.',
      },
      {
        name: 'Director Transformation Cut',
        duration: '90 mins',
        price: '£165',
        detail: 'Full silhouette reinvention with Creative Director Camille Laurent.',
      },
    ],
  },
  {
    id: 'color-artistry',
    title: 'Dimensional Balayage & Gloss',
    shortLabel: 'Color Artistry',
    image: '/src/assets/images/service_color_artistry_1796454761846.jpg',
    imageAlt: 'Lustrous honey-champagne dimensional balayage hair waves',
    startingPrice: '£210',
    duration: '150 mins',
    summary:
      'Hand-painted ribbon highlights and ammonia-free botanical glosses formulated with AI pigment mapping for sunlit radiance.',
    treatments: [
      {
        name: 'Aurelia Lived-In Balayage',
        duration: '165 mins',
        price: '£245',
        detail: 'Seamless micro-ribbon hand painting, root shadow melt, and bond-building glaze.',
      },
      {
        name: 'Mirror Silk Acidic Gloss',
        duration: '60 mins',
        price: '£110',
        detail: 'pH-balanced luminous tone refresh that seals the cuticle for 6 weeks.',
      },
      {
        name: 'Full Custom Dimensional Color',
        duration: '180 mins',
        price: '£285',
        detail: 'Multi-tonal formulation tailored to undertone and seasonal light.',
      },
    ],
  },
  {
    id: 'scalp-ritual',
    title: 'Botanical Scalp & Silk Ritual',
    shortLabel: 'Scalp Ritual',
    image: '/src/assets/images/service_scalp_ritual_1796454762155.jpg',
    imageAlt: 'Serene guest enjoying botanical hair and scalp spa treatment',
    startingPrice: '£140',
    duration: '65 mins',
    summary:
      'Micro-camera follicular diagnostics paired with warm camellia oil steam, lymphatic massage, and peptide keratin infusion.',
    treatments: [
      {
        name: 'Japanese Head Spa & Micro-Mist',
        duration: '65 mins',
        price: '£140',
        detail: 'Ultrasonic scalp detox, herbal hydro-waterfall, and acupressure release.',
      },
      {
        name: 'Cashmere Peptide Silk Infusion',
        duration: '75 mins',
        price: '£160',
        detail: 'Deep amino-acid lipid reconstruction for glass-like tensile elasticity.',
      },
      {
        name: 'Restorative Post-Color Therapy',
        duration: '45 mins',
        price: '£95',
        detail: 'Ceramide-rich lamellar seal to lock pigment vibrancy and tame frizz.',
      },
    ],
  },
  {
    id: 'editorial-styling',
    title: 'Editorial & Bridal Sculpting',
    shortLabel: 'Styling',
    image: '/src/assets/images/service_editorial_styling_1796454762084.jpg',
    imageAlt: 'Architectural twisted chignon updo with brushed brass hairpin',
    startingPrice: '£155',
    duration: '90 mins',
    summary:
      'Runway-grade chignons, sculptural waves, and bespoke bridal styling engineered for 14-hour photographic poise.',
    treatments: [
      {
        name: 'Bridal Couture Trial & 3D Preview',
        duration: '105 mins',
        price: '£205',
        detail: 'Full veil/pin placement choreography with multi-angle studio lighting check.',
      },
      {
        name: 'Red Carpet Sculpted Chignon',
        duration: '75 mins',
        price: '£155',
        detail: 'Clean architectural twist or modern French knot with humidity shield.',
      },
      {
        name: 'Atelier Velvet Blowout',
        duration: '50 mins',
        price: '£80',
        detail: 'Bouncy round-brush volume finished with cold-air cuticle polish.',
      },
    ],
  },
];

export const HAIR_SHADE_PRESETS: HairShadePreset[] = [
  {
    id: 'sienna-bronze',
    name: 'Chestnut Bronze Silk',
    toneFamily: 'Warm Medium Brunette',
    silhouette: 'waves',
    baseHex: '#5E3824',
    highlightHex: '#C28A5B',
    sheenLevel: 0.86,
    waveFrequency: 2.3,
    waveAmplitude: 0.25,
    formulaNote: '6.34 + 7.43 demi-glaze with honey-bronze micro-ribbons',
    finishLabel: 'Velvet Sheen',
  },
  {
    id: 'champagne-blonde',
    name: 'Champagne Cashmere',
    toneFamily: 'Beige & Pearl Blonde',
    silhouette: 'waves',
    baseHex: '#B69168',
    highlightHex: '#EFE0C6',
    sheenLevel: 0.92,
    waveFrequency: 2.0,
    waveAmplitude: 0.22,
    formulaNote: '9.13 beige pearl toner over feathered babylights',
    finishLabel: 'Luminous Glass',
  },
  {
    id: 'espresso-gloss',
    name: 'Roasted Espresso Mirror',
    toneFamily: 'Deep Cool Brunette',
    silhouette: 'lob',
    baseHex: '#281B15',
    highlightHex: '#6F4E3C',
    sheenLevel: 0.95,
    waveFrequency: 1.4,
    waveAmplitude: 0.13,
    formulaNote: '3.0 + 4.1 acidic mirror glaze for liquid-silk reflection',
    finishLabel: 'Liquid Mirror',
  },
  {
    id: 'spiced-copper',
    name: 'Spiced Terracotta Amber',
    toneFamily: 'Dimensional Copper',
    silhouette: 'waves',
    baseHex: '#7A351C',
    highlightHex: '#D9864C',
    sheenLevel: 0.84,
    waveFrequency: 2.9,
    waveAmplitude: 0.31,
    formulaNote: '7.44 pure copper veil softened with golden apricot lengths',
    finishLabel: 'Satin Copper',
  },
  {
    id: 'pearl-ash',
    name: 'Nordic Sand & Linen',
    toneFamily: 'Cool Neutral Blonde',
    silhouette: 'updo',
    baseHex: '#9A8B7A',
    highlightHex: '#E5DDD2',
    sheenLevel: 0.8,
    waveFrequency: 1.8,
    waveAmplitude: 0.18,
    formulaNote: '9.12 violet-ash neutralize + root smudge shadow',
    finishLabel: 'Cashmere Matte',
  },
  {
    id: 'obsidian-noir',
    name: 'Obsidian Silk Noir',
    toneFamily: 'Blue-Black Gloss',
    silhouette: 'bob',
    baseHex: '#151316',
    highlightHex: '#433D4A',
    sheenLevel: 0.96,
    waveFrequency: 1.2,
    waveAmplitude: 0.1,
    formulaNote: '1.10 midnight sapphire sheen seal with zero-brass undertone',
    finishLabel: 'High-Gloss Noir',
  },
];

export const STYLIST_PROFILES: StylistProfile[] = [
  {
    id: 'camille',
    name: 'Camille Laurent',
    role: 'Creative Director · Dry-Cut Architect',
    experience: '14 Years · Paris & London',
    specialty: 'Bone-structure framing, French bobs & editorial chignons',
    branchId: 'mayfair',
    bio: 'Trained in Paris haute couture ateliers, Camille combines classical dry-cutting with 3D proportion mapping so every silhouette falls naturally without heavy styling.',
    avatarImage: '/src/assets/images/service_hairdressing_1796454761054.jpg',
  },
  {
    id: 'soren',
    name: 'Soren Lindqvist',
    role: 'Master Color Chemist · AI Pigment Lead',
    experience: '11 Years · Stockholm & Mayfair',
    specialty: 'Lived-in Champagne Balayage & multi-dimensional glossing',
    branchId: 'mayfair',
    bio: 'Pioneered Aurelia’s spectrophotometric pigment engine, crafting zero-damage dimensional color formulas that age gracefully over 12–16 weeks.',
    avatarImage: '/src/assets/images/service_color_artistry_1796454761846.jpg',
  },
  {
    id: 'elena',
    name: 'Elena Vance',
    role: 'Trichology & Texture Director',
    experience: '9 Years · Tokyo & Chelsea',
    specialty: 'Follicular head spa, curl sculpting & peptide silk repair',
    branchId: 'chelsea',
    bio: 'Merges Japanese botanical scalp hydro-therapy with lamellar protein science to restore mirror shine and resilient bounce across all curl patterns.',
    avatarImage: '/src/assets/images/service_scalp_ritual_1796454762155.jpg',
  },
];

export const LOOKBOOK_ENTRIES: LookbookEntry[] = [
  {
    id: 'look-1',
    title: 'Chestnut Bronze Curtain Layers',
    clientQuote:
      'The 3D preview showed me exact face-framing movement before a single scissor touched my hair. Six weeks later the grow-out still looks effortlessly intentional.',
    clientName: 'Clara Moreau',
    clientRole: 'Architectural Editor, Wallpaper* Contributor',
    formulaUsed: 'Chestnut Bronze Silk · 3D Mapped Clavicle Cut',
    outcomeMetric: '12-week seamless grow-out · 0 heat damage',
    image: HERO_PORTRAIT_IMAGE,
    silhouette: 'waves',
    baseHex: '#5E3824',
    highlightHex: '#C28A5B',
    sheenLevel: 0.88,
    waveFrequency: 2.3,
    waveAmplitude: 0.25,
    serviceId: 'hairdressing',
    stylistName: 'Camille Laurent',
  },
  {
    id: 'look-2',
    title: 'Honey-Champagne Ribbon Melt',
    clientQuote:
      'Soren calibrated my warm olive undertone with the AI color studio and shifted my balayage two shades softer. My hair has never felt this silky.',
    clientName: 'Nadia Al-Mansoor',
    clientRole: 'Gallery Curator, Kensington Fine Art',
    formulaUsed: 'Champagne Cashmere · Acidic Silk Glaze',
    outcomeMetric: '+94% cuticle reflection · 150-min session',
    image: '/src/assets/images/service_color_artistry_1796454761846.jpg',
    silhouette: 'lob',
    baseHex: '#B69168',
    highlightHex: '#EFE0C6',
    sheenLevel: 0.93,
    waveFrequency: 2.0,
    waveAmplitude: 0.22,
    serviceId: 'color-artistry',
    stylistName: 'Soren Lindqvist',
  },
  {
    id: 'look-3',
    title: 'Bridal Sculpted Chignon',
    clientQuote:
      'We tested three updo silhouettes in the 3D studio and refined the brass pin placement during my trial. It held cleanly through 14 hours of photographs.',
    clientName: 'Beatrice Sterling',
    clientRole: 'Classical Cellist, Royal Albert Ensemble',
    formulaUsed: 'Nordic Sand Gloss · Architectural Low Twist',
    outcomeMetric: '14-hour structural hold · Zero flyaways',
    image: '/src/assets/images/service_editorial_styling_1796454762084.jpg',
    silhouette: 'updo',
    baseHex: '#9A8B7A',
    highlightHex: '#E5DDD2',
    sheenLevel: 0.85,
    waveFrequency: 1.8,
    waveAmplitude: 0.16,
    serviceId: 'editorial-styling',
    stylistName: 'Camille Laurent',
  },
];
