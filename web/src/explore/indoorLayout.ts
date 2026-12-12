export type AmenityKind = 'toilet' | 'wastebin' | 'water' | 'entry' | 'exit' | 'firstaid' | 'ramp'

export interface IndoorRoom {
  label: string
  x: number
  y: number
  w: number
  h: number
}

export interface IndoorAmenity {
  id: string
  kind: AmenityKind
  short: string
  label: string
  zone: string
  note: string
  x: number
  y: number
}

export interface IndoorPlan {
  levelLabel: string
  rooms: IndoorRoom[]
  amenities: IndoorAmenity[]
}

export const AMENITY_META: Record<AmenityKind, { title: string; badge: string; color: string }> = {
  toilet: { title: 'Toilets', badge: 'WC', color: '#38bdf8' },
  wastebin: { title: 'Wastebin', badge: 'BIN', color: '#4ce6a6' },
  water: { title: 'Drinking Water', badge: 'H2O', color: '#69def5' },
  entry: { title: 'QR Entry Gate', badge: 'IN', color: '#8268ff' },
  exit: { title: 'QR Exit Gate', badge: 'OUT', color: '#ff7892' },
  firstaid: { title: 'First Aid / Desk', badge: '+', color: '#ffca65' },
  ramp: { title: 'Wheelchair Ramp', badge: 'ACC', color: '#b8adff' },
}

const PLANS: Record<string, IndoorPlan> = {
  napier: {
    levelLabel: 'Ground Floor · Schematic Museum Plan',
    rooms: [
      { label: 'West Carving Wing', x: 18, y: 34, w: 78, h: 120 },
      { label: 'Central Bronze Hall', x: 102, y: 24, w: 116, h: 130 },
      { label: 'East Natural History Wing', x: 224, y: 34, w: 78, h: 120 },
      { label: 'South Entry Portico', x: 118, y: 158, w: 84, h: 36 },
    ],
    amenities: [
      {
        id: 'nap-entry',
        kind: 'entry',
        short: 'IN',
        label: 'Main QR Entry Gate',
        zone: 'South Portico',
        note: 'Scan entry QR ticket here before entering Central Hall.',
        x: 160,
        y: 176,
      },
      {
        id: 'nap-exit',
        kind: 'exit',
        short: 'OUT',
        label: 'East Courtyard Exit Gate',
        zone: 'East Wing Exit',
        note: 'Scan exit QR ticket when leaving the museum building.',
        x: 286,
        y: 142,
      },
      {
        id: 'nap-wc-1',
        kind: 'toilet',
        short: 'WC',
        label: 'Accessible Restrooms (M / F)',
        zone: 'West Wing Rear',
        note: 'Wheelchair-accessible restrooms beside West Carving Wing.',
        x: 36,
        y: 52,
      },
      {
        id: 'nap-wc-2',
        kind: 'toilet',
        short: 'WC',
        label: 'Garden Annex Toilets',
        zone: 'East Veranda Path',
        note: 'Restroom block just outside the East Wing courtyard.',
        x: 284,
        y: 52,
      },
      {
        id: 'nap-bin-1',
        kind: 'wastebin',
        short: 'BIN',
        label: 'Wastebin & Recycling Station',
        zone: 'South Portico Lobby',
        note: 'Segregated dry & wet wastebins near cloakroom counter.',
        x: 128,
        y: 166,
      },
      {
        id: 'nap-bin-2',
        kind: 'wastebin',
        short: 'BIN',
        label: 'Hall Corridor Wastebin',
        zone: 'Central–East Junction',
        note: 'Covered wastebin between Bronze Hall and Natural History.',
        x: 212,
        y: 92,
      },
      {
        id: 'nap-bin-3',
        kind: 'wastebin',
        short: 'BIN',
        label: 'West Corridor Wastebin',
        zone: 'West–Central Junction',
        note: 'Covered wastebin outside West Carving Wing.',
        x: 98,
        y: 92,
      },
      {
        id: 'nap-water',
        kind: 'water',
        short: 'H2O',
        label: 'Filtered Drinking Water',
        zone: 'Central Hall North Arcade',
        note: 'Free drinking water cooler near North exit.',
        x: 160,
        y: 38,
      },
      {
        id: 'nap-aid',
        kind: 'firstaid',
        short: '+',
        label: 'Help Desk & First Aid',
        zone: 'Central Reception',
        note: 'Security desk, audio-guide help, and first-aid kit.',
        x: 160,
        y: 130,
      },
      {
        id: 'nap-ramp',
        kind: 'ramp',
        short: 'ACC',
        label: 'Step-Free Ramp Access',
        zone: 'West Portico Ramp',
        note: 'Step-free ramp connecting garden path to Main Hall.',
        x: 112,
        y: 176,
      },
    ],
  },
  gallery: {
    levelLabel: 'Gallery Floor · Sree Chithra Wings',
    rooms: [
      { label: 'Raja Ravi Varma Wing', x: 24, y: 28, w: 132, h: 112 },
      { label: 'Mural & Tanjore Hall', x: 164, y: 28, w: 132, h: 112 },
      { label: 'Foyer & Cloakroom', x: 86, y: 148, w: 148, h: 44 },
    ],
    amenities: [
      {
        id: 'gal-entry',
        kind: 'entry',
        short: 'IN',
        label: 'Gallery QR Entry Gate',
        zone: 'Main Foyer',
        note: 'Bag check & entry QR validation desk.',
        x: 136,
        y: 174,
      },
      {
        id: 'gal-exit',
        kind: 'exit',
        short: 'OUT',
        label: 'Gallery QR Exit Gate',
        zone: 'East Foyer Door',
        note: 'Scan exit QR ticket before stepping to the gardens.',
        x: 204,
        y: 174,
      },
      {
        id: 'gal-wc',
        kind: 'toilet',
        short: 'WC',
        label: 'Visitor Restrooms',
        zone: 'West Courtyard Annex',
        note: 'Clean restrooms accessible off the West wing corridor.',
        x: 42,
        y: 122,
      },
      {
        id: 'gal-bin-1',
        kind: 'wastebin',
        short: 'BIN',
        label: 'Foyer Wastebin Station',
        zone: 'Main Foyer',
        note: 'Wastebin & recycling near cloakroom.',
        x: 98,
        y: 168,
      },
      {
        id: 'gal-bin-2',
        kind: 'wastebin',
        short: 'BIN',
        label: 'Courtyard Wastebin',
        zone: 'East Gallery Corridor',
        note: 'Covered wastebin near garden veranda.',
        x: 278,
        y: 122,
      },
      {
        id: 'gal-water',
        kind: 'water',
        short: 'H2O',
        label: 'Drinking Water Point',
        zone: 'North Veranda',
        note: 'Drinking water kiosk outside Mural Hall.',
        x: 160,
        y: 42,
      },
      {
        id: 'gal-aid',
        kind: 'firstaid',
        short: '+',
        label: 'Curator & First Aid Desk',
        zone: 'Center Archway',
        note: 'Museum staff assistance and first aid.',
        x: 160,
        y: 118,
      },
    ],
  },
  palace: {
    levelLabel: 'Palace & Nishagandhi Grounds',
    rooms: [
      { label: 'Kanakakkunnu Palace Hall', x: 26, y: 26, w: 124, h: 92 },
      { label: 'Nishagandhi Amphitheatre', x: 162, y: 26, w: 132, h: 110 },
      { label: 'Main Lawn Promenade', x: 26, y: 126, w: 268, h: 64 },
    ],
    amenities: [
      {
        id: 'pal-wc',
        kind: 'toilet',
        short: 'WC',
        label: 'Public Restroom Block',
        zone: 'South-East Lawn Edge',
        note: 'Public restrooms near Nishagandhi seating entrance.',
        x: 270,
        y: 170,
      },
      {
        id: 'pal-bin-1',
        kind: 'wastebin',
        short: 'BIN',
        label: 'Lawn Wastebins (West)',
        zone: 'Palace Promenade',
        note: 'Twin segregated wastebins along the main walkway.',
        x: 52,
        y: 158,
      },
      {
        id: 'pal-bin-2',
        kind: 'wastebin',
        short: 'BIN',
        label: 'Amphitheatre Wastebins',
        zone: 'Nishagandhi Forecourt',
        note: 'Event wastebins beside amphitheatre steps.',
        x: 214,
        y: 122,
      },
      {
        id: 'pal-water',
        kind: 'water',
        short: 'H2O',
        label: 'Water Fountain Kiosk',
        zone: 'Central Lawn Path',
        note: 'Public drinking water station.',
        x: 150,
        y: 156,
      },
      {
        id: 'pal-aid',
        kind: 'firstaid',
        short: '+',
        label: 'Grounds Security & First Aid',
        zone: 'Palace Veranda',
        note: 'Tourism help desk & medical response point.',
        x: 88,
        y: 102,
      },
      {
        id: 'pal-ramp',
        kind: 'ramp',
        short: 'ACC',
        label: 'Lawn Walkway Access',
        zone: 'Main Gate Path',
        note: 'Paved ramp-friendly promenade from Museum Road.',
        x: 112,
        y: 178,
      },
    ],
  },
}

export function getIndoorPlan(spotId: string, title: string): IndoorPlan {
  if (PLANS[spotId]) return PLANS[spotId]
  return {
    levelLabel: `${title} · Visitor Facilities Map`,
    rooms: [
      { label: 'Main Visitor Hall', x: 24, y: 28, w: 172, h: 120 },
      { label: 'East Exhibition / Grounds', x: 204, y: 28, w: 92, h: 120 },
      { label: 'Entrance Concourse', x: 64, y: 156, w: 192, h: 36 },
    ],
    amenities: [
      {
        id: `${spotId}-wc`,
        kind: 'toilet',
        short: 'WC',
        label: 'Public Toilets',
        zone: 'West Concourse',
        note: 'Visitor restrooms inside/adjacent to main entrance.',
        x: 42,
        y: 126,
      },
      {
        id: `${spotId}-bin-1`,
        kind: 'wastebin',
        short: 'BIN',
        label: 'Entrance Wastebin',
        zone: 'Entrance Concourse',
        note: 'Segregated wastebin station at main gate.',
        x: 92,
        y: 174,
      },
      {
        id: `${spotId}-bin-2`,
        kind: 'wastebin',
        short: 'BIN',
        label: 'Gallery / Courtyard Bin',
        zone: 'East Wing',
        note: 'Covered wastebin near courtyard seating.',
        x: 274,
        y: 126,
      },
      {
        id: `${spotId}-water`,
        kind: 'water',
        short: 'H2O',
        label: 'Drinking Water',
        zone: 'Central Lobby',
        note: 'Refill drinking water bottles at the lobby cooler.',
        x: 146,
        y: 44,
      },
      {
        id: `${spotId}-aid`,
        kind: 'firstaid',
        short: '+',
        label: 'Help & First Aid Desk',
        zone: 'Main Reception',
        note: 'Visitor guidance & first-aid point.',
        x: 160,
        y: 174,
      },
    ],
  }
}
