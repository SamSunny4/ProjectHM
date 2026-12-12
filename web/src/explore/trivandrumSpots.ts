import type { Level, StopId } from '../contracts'

export type SpotCategory =
  | 'Museum Walk'
  | 'Heritage'
  | 'Museums & Science'
  | 'Coast & Lakes'
  | 'Sacred'

export type Monument3DKind =
  | 'napier'
  | 'gallery'
  | 'palace'
  | 'gopuram'
  | 'lighthouse'
  | 'dome'
  | 'secretariat'
  | 'cathedral'
  | 'pavilion'

export interface TrivandrumSpot {
  id: string
  name: string
  category: SpotCategory
  lng: number
  lat: number
  area: string
  era: string
  summary: string
  syntheticOccupancy: number
  syntheticLevel: Level
  syntheticWaitMin: number
  coreStopId?: StopId
  model3d: Monument3DKind
  elevationM: number
  sourceTitle: string
  timings?: string
  closedDay?: string
  officialFee?: string
  transit?: string
}

/**
 * Real Thiruvananthapuram landmarks and visitor spots with coordinates sourced from
 * Wikipedia GeoSearch / OpenStreetMap Nominatim (crowd numbers are synthetic demo data).
 */
export const TRIVANDRUM_SPOTS: TrivandrumSpot[] = [
  {
    id: 'napier',
    name: 'Napier Museum',
    category: 'Museum Walk',
    lng: 76.95515,
    lat: 8.50893,
    area: 'Museum Rd',
    era: '1880 · Indo-Saracenic',
    summary: 'Art and natural history museum designed by Robert Chisholm with Kerala roofs and Gothic arches.',
    syntheticOccupancy: 74,
    syntheticLevel: 'Moderate',
    syntheticWaitMin: 15,
    coreStopId: 'napier',
    model3d: 'napier',
    elevationM: 32,
    sourceTitle: 'Napier Museum',
    timings: 'Tue–Sun 10:00 AM – 4:45 PM (Wed 1:00 PM – 4:45 PM · Counter closes 4:30 PM)',
    closedDay: 'Closed Mondays & major holidays',
    officialFee: 'Counter fee: ₹30 Adult · ₹15 Child (5–12) · ₹70 Family · ₹200 Foreign',
    transit: 'Museum Compound · ~3.1 km from Thampanoor Central',
  },
  {
    id: 'gallery',
    name: 'Sree Chithra Art Gallery',
    category: 'Museum Walk',
    lng: 76.95513,
    lat: 8.51105,
    area: 'Museum Grounds',
    era: '1935 · Royal Collection',
    summary: 'Established in 1935 on the northern museum grounds; renowned for Raja Ravi Varma paintings.',
    syntheticOccupancy: 18,
    syntheticLevel: 'Low',
    syntheticWaitMin: 5,
    coreStopId: 'gallery',
    model3d: 'gallery',
    elevationM: 14,
    sourceTitle: 'Sree Chitra Art Gallery',
    timings: 'Tue–Sun 10:00 AM – 4:45 PM (Wed 1:00 PM – 4:45 PM · Counter closes 4:30 PM)',
    closedDay: 'Closed Mondays',
    officialFee: 'Counter fee: ₹20 Adult · ₹5 Child (5–12) · ₹40 Family',
    transit: 'Museum Grounds · ~3.3 km from Thampanoor Central',
  },
  {
    id: 'palace',
    name: 'Kanakakkunnu Palace grounds',
    category: 'Museum Walk',
    lng: 76.95810,
    lat: 8.51068,
    area: 'Kanakakkunnu Hill',
    era: 'Travancore · Cultural Grounds',
    summary: 'Brick palace grounds and Nishagandhi open-air venue hosting classical dance and cultural events.',
    syntheticOccupancy: 81,
    syntheticLevel: 'High',
    syntheticWaitMin: 25,
    coreStopId: 'palace',
    model3d: 'palace',
    elevationM: 16,
    sourceTitle: 'Kanakakkunnu Palace',
    timings: '10:00 AM – 5:00 PM (Grounds open daily)',
    closedDay: 'Palace interiors closed Mondays',
    officialFee: 'Free grounds entry (cultural events ticketed separately)',
    transit: 'Kanakakkunnu Hill · ~3.4 km from Thampanoor Central',
  },
  {
    id: 'zoo',
    name: 'Thiruvananthapuram Zoo & Gardens',
    category: 'Museums & Science',
    lng: 76.95500,
    lat: 8.51200,
    area: 'Museum Compound',
    era: '1857 · Botanical Park',
    summary: 'One of India’s oldest zoological and botanical gardens nestled beside Napier Museum.',
    syntheticOccupancy: 52,
    syntheticLevel: 'Moderate',
    syntheticWaitMin: 10,
    model3d: 'pavilion',
    elevationM: 10,
    sourceTitle: 'Thiruvananthapuram Zoo',
    timings: 'Tue–Sun 9:00 AM – 5:15 PM (Counter closes 4:30 PM)',
    closedDay: 'Closed Mondays',
    officialFee: 'Counter fee: ₹40 Adult · ₹15 Child (5–12) · ₹100 Family · Free <15 Sun',
    transit: 'Museum Compound · ~3.4 km from Thampanoor Central',
  },
  {
    id: 'keralam-museum',
    name: 'Keralam · Museum of History & Heritage',
    category: 'Museums & Science',
    lng: 76.95381,
    lat: 8.50818,
    area: 'Park View',
    era: '3000+ Years Heritage',
    summary: 'Documents over 3,000 years of Kerala’s archaeological and cultural history.',
    syntheticOccupancy: 24,
    syntheticLevel: 'Low',
    syntheticWaitMin: 5,
    model3d: 'pavilion',
    elevationM: 12,
    sourceTitle: 'Keralam - Museum of History and Heritage',
  },
  {
    id: 'observatory',
    name: 'Trivandrum Observatory',
    category: 'Museums & Science',
    lng: 76.95832,
    lat: 8.50850,
    area: 'Observatory Hill',
    era: '1837 · Hilltop Dome',
    summary: 'Historic astronomical and meteorological observatory perched on Observatory Hill.',
    syntheticOccupancy: 22,
    syntheticLevel: 'Low',
    syntheticWaitMin: 5,
    model3d: 'dome',
    elevationM: 18,
    sourceTitle: 'Trivandrum Observatory',
  },
  {
    id: 'state-library',
    name: 'State Central Library',
    category: 'Heritage',
    lng: 76.95224,
    lat: 8.50639,
    area: 'Palayam',
    era: '1829 · Gothic Brick',
    summary: 'Historic red-brick Trivandrum Public Library dating back to Maharaja Swathi Thirunal.',
    syntheticOccupancy: 34,
    syntheticLevel: 'Low',
    syntheticWaitMin: 5,
    model3d: 'napier',
    elevationM: 16,
    sourceTitle: 'State Central Library, Kerala',
  },
  {
    id: 'niyamasabha',
    name: 'Niyamasabha Mandiram',
    category: 'Heritage',
    lng: 76.94870,
    lat: 8.50670,
    area: 'Vikas Bhavan / Palayam',
    era: '1998 · Kerala Classical',
    summary: 'Seat of the Kerala Legislative Assembly featuring classical architecture, gardens, and grand assembly dome.',
    syntheticOccupancy: 41,
    syntheticLevel: 'Moderate',
    syntheticWaitMin: 10,
    model3d: 'dome',
    elevationM: 28,
    sourceTitle: 'Niyamasabha Mandiram',
  },
  {
    id: 'planetarium',
    name: 'Priyadarsini Planetarium & Science Museum',
    category: 'Museums & Science',
    lng: 76.94658,
    lat: 8.50968,
    area: 'PMG Junction',
    era: '1984 · Sky Theatre',
    summary: 'Kerala Science & Technology Museum and tilted-dome planetarium in the heart of Trivandrum.',
    syntheticOccupancy: 48,
    syntheticLevel: 'Moderate',
    syntheticWaitMin: 12,
    model3d: 'dome',
    elevationM: 22,
    sourceTitle: 'Kerala Science and Technology Museum',
    timings: 'Tue–Sun 10:00 AM – 5:00 PM · Shows 10:30, 12:00 (EN), 15:00, 17:00',
    closedDay: 'Closed Mondays',
    officialFee: 'Planetarium: ₹90 Adult · ₹50 Child (3–10) · Galleries ₹50/₹30',
    transit: 'PMG Junction · ~2.9 km from Thampanoor Central',
  },
  {
    id: 'palayam-cathedral',
    name: "St. Joseph's Metropolitan Cathedral",
    category: 'Sacred',
    lng: 76.95157,
    lat: 8.50431,
    area: 'Palayam',
    era: '1873 · Twin Spires',
    summary: 'Historic twin-spired Gothic cathedral (Palayam Palli) facing Palayam Juma Mosque.',
    syntheticOccupancy: 29,
    syntheticLevel: 'Low',
    syntheticWaitMin: 5,
    model3d: 'cathedral',
    elevationM: 26,
    sourceTitle: "St. Joseph's Cathedral, Trivandrum",
  },
  {
    id: 'palayam-mosque',
    name: 'Palayam Juma Masjid',
    category: 'Sacred',
    lng: 76.95056,
    lat: 8.50361,
    area: 'Palayam',
    era: 'Landmark Harmony Hub',
    summary: 'Iconic Juma Masjid in Palayam standing beside St. Joseph’s Cathedral and Ganapathi Temple.',
    syntheticOccupancy: 36,
    syntheticLevel: 'Low',
    syntheticWaitMin: 5,
    model3d: 'dome',
    elevationM: 20,
    sourceTitle: 'Palayam Juma Mosque',
  },
  {
    id: 'secretariat',
    name: 'Kerala Government Secretariat',
    category: 'Heritage',
    lng: 76.94950,
    lat: 8.49720,
    area: 'Statue · MG Road',
    era: '1869 · Neoclassical',
    summary: '19th-century neoclassical Darbar Hall and clock-tower administrative complex on MG Road.',
    syntheticOccupancy: 58,
    syntheticLevel: 'Moderate',
    syntheticWaitMin: 12,
    model3d: 'secretariat',
    elevationM: 32,
    sourceTitle: 'Kerala Government Secretariat',
  },
  {
    id: 'padmanabhaswamy',
    name: 'Sree Padmanabhaswamy Temple',
    category: 'Sacred',
    lng: 76.94389,
    lat: 8.48270,
    area: 'East Fort',
    era: '7-Tier Dravidian Gopuram',
    summary: 'Historic Vishnu temple in East Fort famed for its towering seven-tiered gilded gopuram and Padmatheertham.',
    syntheticOccupancy: 86,
    syntheticLevel: 'High',
    syntheticWaitMin: 30,
    model3d: 'gopuram',
    elevationM: 40,
    sourceTitle: 'Padmanabhaswamy Temple',
    timings: 'Darshan: 3:30–4:45, 6:30–7:00, 8:30–10:00, 10:30–11:10 AM · 5:00–6:15, 6:45–7:20 PM',
    closedDay: 'Open daily (traditional dress code strictly enforced)',
    officialFee: 'Free general darshan',
    transit: 'East Fort · ~1.2 km from Thampanoor Central',
  },
  {
    id: 'kuthiramalika',
    name: 'Kuthiramalika Palace Museum',
    category: 'Heritage',
    lng: 76.94545,
    lat: 8.48234,
    area: 'East Fort',
    era: '1840s · Mansion of Horses',
    summary: 'Travancore palace built by Swathi Thirunal featuring 122 hand-carved wooden horse brackets.',
    syntheticOccupancy: 31,
    syntheticLevel: 'Low',
    syntheticWaitMin: 6,
    model3d: 'palace',
    elevationM: 14,
    sourceTitle: 'Kuthiramalika',
    timings: 'Tue–Sun 8:30 AM – 12:30 PM & 3:00 PM – 5:00 PM',
    closedDay: 'Closed Mondays',
    officialFee: 'Counter fee: ₹70 Adult · ₹20 Foreign (camera extra)',
    transit: 'East Fort · ~1.1 km from Thampanoor Central',
  },
  {
    id: 'attukal',
    name: 'Attukal Bhagavathy Temple',
    category: 'Sacred',
    lng: 76.95550,
    lat: 8.46986,
    area: 'Attukal',
    era: 'Pongala Heritage Shrine',
    summary: 'Revered shrine two kilometres south of East Fort famous for the annual Attukal Pongala festival.',
    syntheticOccupancy: 67,
    syntheticLevel: 'Moderate',
    syntheticWaitMin: 18,
    model3d: 'gopuram',
    elevationM: 22,
    sourceTitle: 'Attukal Temple',
  },
  {
    id: 'kowdiar',
    name: 'Kowdiar Palace',
    category: 'Heritage',
    lng: 76.96322,
    lat: 8.52401,
    area: 'Kowdiar Square',
    era: '1934 · Travancore Royal',
    summary: 'Regal residence completed in 1934 by Maharaja Chithira Thirunal at the northern end of Kowdiar Avenue.',
    syntheticOccupancy: 28,
    syntheticLevel: 'Low',
    syntheticWaitMin: 5,
    model3d: 'palace',
    elevationM: 18,
    sourceTitle: 'Kowdiar Palace',
  },
  {
    id: 'shankumugham',
    name: 'Shankumugham Beach',
    category: 'Coast & Lakes',
    lng: 76.91237,
    lat: 8.48113,
    area: 'Western Coast',
    era: 'Sunset Coastline',
    summary: 'Expansive sunset shore beside the airport featuring Kanayi Kunhiraman’s Matsya Kanyaka sculpture.',
    syntheticOccupancy: 77,
    syntheticLevel: 'High',
    syntheticWaitMin: 15,
    model3d: 'pavilion',
    elevationM: 8,
    sourceTitle: 'Shankumugham Beach',
  },
  {
    id: 'veli',
    name: 'Veli Lake & Tourist Village',
    category: 'Coast & Lakes',
    lng: 76.88829,
    lat: 8.50976,
    area: 'Veli Lagoon',
    era: 'Floating Bridge & Lake',
    summary: 'Scenic backwater lagoon meeting the Arabian Sea with sculptures, gardens, and a floating bridge.',
    syntheticOccupancy: 38,
    syntheticLevel: 'Low',
    syntheticWaitMin: 5,
    model3d: 'pavilion',
    elevationM: 10,
    sourceTitle: 'Veli Lake',
  },
  {
    id: 'vssc-thumba',
    name: 'Vikram Sarabhai Space Centre · Thumba',
    category: 'Museums & Science',
    lng: 76.87167,
    lat: 8.53000,
    area: 'Thumba Coast',
    era: '1963 · Space Heritage',
    summary: 'Birthplace of India’s space programme on the geomagnetic equator; home to the Space Museum.',
    syntheticOccupancy: 26,
    syntheticLevel: 'Low',
    syntheticWaitMin: 5,
    model3d: 'lighthouse',
    elevationM: 28,
    sourceTitle: 'Vikram Sarabhai Space Centre',
  },
  {
    id: 'technopark',
    name: 'Technopark Phase 1 (Travancore Hall)',
    category: 'Heritage',
    lng: 76.88100,
    lat: 8.55800,
    area: 'Kazhakootam',
    era: '1990 · Tech Campus',
    summary: 'India’s pioneering IT campus in Kazhakootam featuring Travancore Hall and lush landscaped grounds.',
    syntheticOccupancy: 44,
    syntheticLevel: 'Moderate',
    syntheticWaitMin: 8,
    model3d: 'secretariat',
    elevationM: 24,
    sourceTitle: 'Technopark, Trivandrum',
  },
  {
    id: 'vellayani',
    name: 'Vellayani Freshwater Lake',
    category: 'Coast & Lakes',
    lng: 76.99383,
    lat: 8.43263,
    area: 'Vellayani',
    era: 'Freshwater Lake',
    summary: 'Tranquil southern freshwater lake framed by coconut groves and calm cycling causeways.',
    syntheticOccupancy: 16,
    syntheticLevel: 'Low',
    syntheticWaitMin: 4,
    model3d: 'pavilion',
    elevationM: 8,
    sourceTitle: 'Vellayani Lake',
  },
  {
    id: 'halcyon',
    name: 'Halcyon Castle (Kovalam Palace)',
    category: 'Heritage',
    lng: 76.97236,
    lat: 8.39299,
    area: 'Kovalam Cliff',
    era: '1932 · Coastal Retreat',
    summary: '1932 Travancore coastal retreat perched above Kovalam’s crescent bays.',
    syntheticOccupancy: 33,
    syntheticLevel: 'Low',
    syntheticWaitMin: 5,
    model3d: 'palace',
    elevationM: 15,
    sourceTitle: 'Halcyon Castle',
  },
  {
    id: 'kovalam-beach',
    name: 'Kovalam Crescent Beaches',
    category: 'Coast & Lakes',
    lng: 76.97870,
    lat: 8.40040,
    area: 'Kovalam',
    era: 'Coastal Bay',
    summary: 'Iconic three-bay Arabian Sea coastline 13 km south of Trivandrum center.',
    syntheticOccupancy: 79,
    syntheticLevel: 'High',
    syntheticWaitMin: 20,
    model3d: 'pavilion',
    elevationM: 8,
    sourceTitle: 'Kovalam',
  },
  {
    id: 'vizhinjam-lighthouse',
    name: 'Vizhinjam (Kovalam) Lighthouse',
    category: 'Coast & Lakes',
    lng: 76.97965,
    lat: 8.38289,
    area: 'Kurumkal Hill · Kovalam',
    era: '1972 · 36m Beacon Tower',
    summary: 'Red-and-white banded 36-metre headland lighthouse overlooking Lighthouse Beach and Vizhinjam bay.',
    syntheticOccupancy: 64,
    syntheticLevel: 'Moderate',
    syntheticWaitMin: 14,
    model3d: 'lighthouse',
    elevationM: 38,
    sourceTitle: 'Vizhinjam Lighthouse',
    timings: 'Tue–Sun 10:00 AM – 12:30 PM & 2:00 PM – 5:00 PM',
    closedDay: 'Closed Mondays',
    officialFee: 'Counter fee: ₹10 Adult · ₹3 Child (3–12) · ₹25 Foreign',
    transit: 'Kurumkal Hill, Kovalam · ~14 km from Thampanoor Central',
  },
]

function rectPoly(cx: number, cy: number, halfW: number, halfH: number): number[][][] {
  return [[
    [cx - halfW, cy - halfH],
    [cx + halfW, cy - halfH],
    [cx + halfW, cy + halfH],
    [cx - halfW, cy + halfH],
    [cx - halfW, cy - halfH],
  ]]
}

/**
 * Multi-tiered 3D architectural extrusions across major Thiruvananthapuram landmarks
 * (beyond the core Museum Quarter) so both Dark 3D and Satellite 3D show rich city monuments.
 */
export const CITY_MONUMENTS_3D_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
  type: 'FeatureCollection',
  features: [
    // Sree Padmanabhaswamy Temple (East Fort) — 7-tier Dravidian Gopuram + enclosure + sacred tank
    {
      type: 'Feature',
      properties: { id: 'padmanabha-tank', base: 0, height: 1, color: '#0f3b5c' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94465, 8.48325, 0.00045, 0.00038) },
    },
    {
      type: 'Feature',
      properties: { id: 'padmanabha-courtyard', base: 0, height: 6, color: '#9c7d56' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94345, 8.48270, 0.00048, 0.00034) },
    },
    {
      type: 'Feature',
      properties: { id: 'padmanabha-gopuram-1', base: 0, height: 12, color: '#b48a4c' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94392, 8.48270, 0.00018, 0.00022) },
    },
    {
      type: 'Feature',
      properties: { id: 'padmanabha-gopuram-2', base: 12, height: 19, color: '#c99b4f' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94392, 8.48270, 0.00014, 0.00018) },
    },
    {
      type: 'Feature',
      properties: { id: 'padmanabha-gopuram-3', base: 19, height: 26, color: '#d8ab4c' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94392, 8.48270, 0.00010, 0.00014) },
    },
    {
      type: 'Feature',
      properties: { id: 'padmanabha-gopuram-4', base: 26, height: 33, color: '#e5bc4f' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94392, 8.48270, 0.00007, 0.00010) },
    },
    {
      type: 'Feature',
      properties: { id: 'padmanabha-gopuram-crown', base: 33, height: 40, color: '#facc15' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94392, 8.48270, 0.00004, 0.00006) },
    },

    // Kuthiramalika Palace Museum (East Fort)
    {
      type: 'Feature',
      properties: { id: 'kuthiramalika-wall', base: 0, height: 9, color: '#d9c5a0' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94545, 8.48234, 0.00028, 0.00018) },
    },
    {
      type: 'Feature',
      properties: { id: 'kuthiramalika-roof', base: 9, height: 14, color: '#9c3f31' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94545, 8.48234, 0.00030, 0.00020) },
    },

    // Kerala Government Secretariat (MG Road)
    {
      type: 'Feature',
      properties: { id: 'secretariat-wing', base: 0, height: 14, color: '#e8e4da' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94950, 8.49720, 0.00045, 0.00022) },
    },
    {
      type: 'Feature',
      properties: { id: 'secretariat-tower', base: 14, height: 25, color: '#f1ede4' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94950, 8.49720, 0.00012, 0.00012) },
    },
    {
      type: 'Feature',
      properties: { id: 'secretariat-spire', base: 25, height: 32, color: '#b44a3a' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94950, 8.49720, 0.00006, 0.00006) },
    },

    // Niyamasabha Mandiram (Kerala Assembly)
    {
      type: 'Feature',
      properties: { id: 'niyamasabha-base', base: 0, height: 14, color: '#e5dfd3' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94870, 8.50670, 0.00042, 0.00028) },
    },
    {
      type: 'Feature',
      properties: { id: 'niyamasabha-dome-1', base: 14, height: 22, color: '#c45b43' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94870, 8.50670, 0.00020, 0.00018) },
    },
    {
      type: 'Feature',
      properties: { id: 'niyamasabha-dome-2', base: 22, height: 28, color: '#fbbf24' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94870, 8.50670, 0.00008, 0.00008) },
    },

    // Priyadarsini Planetarium Dome
    {
      type: 'Feature',
      properties: { id: 'planetarium-hall', base: 0, height: 9, color: '#cbd5e1' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94658, 8.50968, 0.00030, 0.00024) },
    },
    {
      type: 'Feature',
      properties: { id: 'planetarium-dome-1', base: 9, height: 16, color: '#e2e8f0' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94658, 8.50968, 0.00018, 0.00018) },
    },
    {
      type: 'Feature',
      properties: { id: 'planetarium-dome-2', base: 16, height: 22, color: '#69def5' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.94658, 8.50968, 0.00009, 0.00009) },
    },

    // St. Joseph's Cathedral Twin Spires
    {
      type: 'Feature',
      properties: { id: 'cathedral-nave', base: 0, height: 12, color: '#ebe4d8' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95157, 8.50431, 0.00024, 0.00016) },
    },
    {
      type: 'Feature',
      properties: { id: 'cathedral-spire-n', base: 12, height: 26, color: '#f8fafc' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95148, 8.50424, 0.00005, 0.00005) },
    },
    {
      type: 'Feature',
      properties: { id: 'cathedral-spire-s', base: 12, height: 26, color: '#f8fafc' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95148, 8.50438, 0.00005, 0.00005) },
    },

    // Kowdiar Palace
    {
      type: 'Feature',
      properties: { id: 'kowdiar-walls', base: 0, height: 11, color: '#f1e7d6' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.96322, 8.52401, 0.00038, 0.00024) },
    },
    {
      type: 'Feature',
      properties: { id: 'kowdiar-roof', base: 11, height: 18, color: '#a83c2e' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.96322, 8.52401, 0.00040, 0.00026) },
    },

    // Vizhinjam (Kovalam) Lighthouse — iconic red/white tower + glowing beacon
    {
      type: 'Feature',
      properties: { id: 'lighthouse-base', base: 0, height: 10, color: '#dc2626' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.97965, 8.38289, 0.00014, 0.00014) },
    },
    {
      type: 'Feature',
      properties: { id: 'lighthouse-mid-white', base: 10, height: 20, color: '#f8fafc' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.97965, 8.38289, 0.00011, 0.00011) },
    },
    {
      type: 'Feature',
      properties: { id: 'lighthouse-upper-red', base: 20, height: 32, color: '#dc2626' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.97965, 8.38289, 0.00009, 0.00009) },
    },
    {
      type: 'Feature',
      properties: { id: 'lighthouse-beacon', base: 32, height: 38, color: '#fde047' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.97965, 8.38289, 0.00007, 0.00007) },
    },

    // Halcyon Castle (Kovalam Cliff)
    {
      type: 'Feature',
      properties: { id: 'halcyon-walls', base: 0, height: 10, color: '#f5efe6' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.97236, 8.39299, 0.00028, 0.00018) },
    },
    {
      type: 'Feature',
      properties: { id: 'halcyon-roof', base: 10, height: 15, color: '#9c3f31' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.97236, 8.39299, 0.00030, 0.00020) },
    },
  ],
}

export function buildAllSpotsGeoJSON(spots: TrivandrumSpot[] = TRIVANDRUM_SPOTS): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: spots.map((s) => ({
      type: 'Feature',
      properties: {
        id: s.id,
        name: s.name,
        category: s.category,
        area: s.area,
        level: s.syntheticLevel,
        occupancy: s.syntheticOccupancy,
        waitMin: s.syntheticWaitMin,
        isCore: Boolean(s.coreStopId),
      },
      geometry: {
        type: 'Point',
        coordinates: [s.lng, s.lat],
      },
    })),
  }
}
