import type { Level, Place, StopId } from '../contracts'

export interface PlaceMeta {
  id: StopId
  order: number
  subtitle: string
  era: string
  imageUrl: string
  walkHint: string
  description: string
}

export const PLACE_META: Record<StopId, PlaceMeta> = {
  napier: {
    id: 'napier',
    order: 1,
    subtitle: 'Indo-Saracenic landmark · Museum Rd',
    era: 'Built 1880 · Robert Chisholm',
    imageUrl: '/map/napier.svg',
    walkHint: 'Start of heritage walk',
    description: 'Kerala gables, gothic arches, and polychrome timber roofs in the heart of Trivandrum.',
  },
  gallery: {
    id: 'gallery',
    order: 2,
    subtitle: 'Raja Ravi Varma wing · Museum Grounds',
    era: 'Opened 1935 · Quieter gallery',
    imageUrl: '/map/gallery.svg',
    walkHint: '3 min walk north of Napier',
    description: 'Serene heritage gallery housing original Raja Ravi Varma oil paintings and murals.',
  },
  palace: {
    id: 'palace',
    order: 3,
    subtitle: 'Open lawns & amphitheatre · Kanakakkunnu',
    era: 'Cultural grounds · Listen only',
    imageUrl: '/map/palace.svg',
    walkHint: '5 min walk east from Gallery',
    description: 'Red-brick Travancore palace gardens hosting classical dance and evening music.',
  },
}

export const INITIAL_CAMERA = {
  center: [76.95635, 8.51005] as [number, number],
  zoom: 16.3,
  pitch: 50,
  bearing: -15,
}

export const DEFAULT_WALK_ROUTE: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { id: 'trivandrum-heritage-loop', label: 'Illustrative walk' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.95515, 8.50893],
          [76.95508, 8.50942],
          [76.95505, 8.50998],
          [76.95507, 8.51052],
          [76.95513, 8.51105],
          [76.95565, 8.51112],
          [76.95632, 8.51104],
          [76.95702, 8.51092],
          [76.95762, 8.51080],
          [76.95810, 8.51068],
          [76.95782, 8.51015],
          [76.95725, 8.50958],
          [76.95655, 8.50918],
          [76.95585, 8.50896],
          [76.95515, 8.50893],
        ],
      },
    },
  ],
}

function rectPoly(cx: number, cy: number, halfW: number, halfH: number): number[][][] {
  return [[
    [cx - halfW, cy - halfH],
    [cx + halfW, cy - halfH],
    [cx + halfW, cy + halfH],
    [cx - halfW, cy + halfH],
    [cx - halfW, cy - halfH],
  ]]
}

function circlePoly(cx: number, cy: number, rx: number, ry: number, sides = 10): number[][][] {
  const ring: number[][] = []
  for (let i = 0; i <= sides; i++) {
    const theta = (i % sides) * ((Math.PI * 2) / sides)
    ring.push([cx + Math.cos(theta) * rx, cy + Math.sin(theta) * ry])
  }
  return [ring]
}

/** Local dark-navy park grounds, lawns, and ponds. */
export const PARK_ZONES_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { kind: 'park' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [76.9530, 8.5077],
          [76.9568, 8.5077],
          [76.9568, 8.5123],
          [76.9530, 8.5123],
          [76.9530, 8.5077],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { kind: 'park' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [76.9571, 8.5091],
          [76.9599, 8.5091],
          [76.9599, 8.5122],
          [76.9571, 8.5122],
          [76.9571, 8.5091],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { kind: 'lawn' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [76.9540, 8.5093],
          [76.9559, 8.5093],
          [76.9559, 8.5105],
          [76.9540, 8.5105],
          [76.9540, 8.5093],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { kind: 'lawn' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [76.9575, 8.5096],
          [76.9592, 8.5096],
          [76.9592, 8.5103],
          [76.9575, 8.5103],
          [76.9575, 8.5096],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { kind: 'water' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [76.95605, 8.50955],
          [76.95665, 8.50955],
          [76.95665, 8.51025],
          [76.95605, 8.51025],
          [76.95605, 8.50955],
        ]],
      },
    },
    {
      type: 'Feature',
      properties: { kind: 'water' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [76.95355, 8.5107],
          [76.9541, 8.5107],
          [76.9541, 8.5113],
          [76.95355, 8.5113],
          [76.95355, 8.5107],
        ]],
      },
    },
  ],
}

/** Local dark-lit roads + fine garden walking paths. */
export const ROADS_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
  type: 'FeatureCollection',
  features: [
    // MG Road / West arterial
    {
      type: 'Feature',
      properties: { tier: 'primary' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.9519, 8.5065],
          [76.9523, 8.5095],
          [76.9526, 8.5134],
        ],
      },
    },
    // Museum - Kanakakkunnu avenue (south border)
    {
      type: 'Feature',
      properties: { tier: 'primary' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.9512, 8.5078],
          [76.9552, 8.5078],
          [76.9585, 8.5085],
          [76.9612, 8.5093],
        ],
      },
    },
    // North Museum - Observatory Road
    {
      type: 'Feature',
      properties: { tier: 'primary' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.9516, 8.5124],
          [76.9568, 8.5124],
          [76.9612, 8.5122],
        ],
      },
    },
    // Kanakakkunnu East Link Road
    {
      type: 'Feature',
      properties: { tier: 'secondary' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.9569, 8.5079],
          [76.95695, 8.5124],
        ],
      },
    },
    // East Vellayambalam Road
    {
      type: 'Feature',
      properties: { tier: 'secondary' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.9601, 8.5082],
          [76.9602, 8.5125],
        ],
      },
    },
    // Thin park footpaths
    {
      type: 'Feature',
      properties: { tier: 'footpath' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.9551, 8.5078],
          [76.9551, 8.5123],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { tier: 'footpath' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.9533, 8.5098],
          [76.9566, 8.5099],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { tier: 'footpath' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.9537, 8.5083],
          [76.9545, 8.5089],
          [76.9545, 8.5112],
          [76.9566, 8.5117],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { tier: 'footpath' },
      geometry: {
        type: 'LineString',
        coordinates: [
          [76.9573, 8.5106],
          [76.9595, 8.5106],
        ],
      },
    },
  ],
}

const TREE_CENTERS: ReadonlyArray<[number, number, number]> = [
  [76.9534, 8.5084, 7.5],
  [76.9537, 8.5092, 6.5],
  [76.9534, 8.5101, 8.0],
  [76.9538, 8.5117, 7.0],
  [76.9544, 8.5118, 6.2],
  [76.9561, 8.5117, 7.8],
  [76.9564, 8.5108, 6.8],
  [76.9563, 8.5084, 7.4],
  [76.9541, 8.5082, 6.4],
  [76.9575, 8.5116, 7.2],
  [76.9584, 8.5117, 8.2],
  [76.9593, 8.5114, 7.0],
  [76.9594, 8.5099, 6.6],
  [76.9576, 8.5094, 7.1],
  [76.9588, 8.5094, 6.4],
]

/** Volumetric multi-tier rounded 3D tree canopy clusters inside park zones. */
export const TREE_CANOPIES_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
  type: 'FeatureCollection',
  features: TREE_CENTERS.flatMap(([cx, cy, h], i) => [
    {
      type: 'Feature' as const,
      properties: {
        base: 1.4,
        height: Number((h * 0.72).toFixed(2)),
        color: i % 2 === 0 ? '#124f42' : '#165a4b',
      },
      geometry: {
        type: 'Polygon' as const,
        coordinates: circlePoly(cx, cy, 0.00013, 0.00011, 10),
      },
    },
    {
      type: 'Feature' as const,
      properties: {
        base: Number((h * 0.62).toFixed(2)),
        height: Number((h * 1.08).toFixed(2)),
        color: i % 2 === 0 ? '#1b6d59' : '#217c66',
      },
      geometry: {
        type: 'Polygon' as const,
        coordinates: circlePoly(cx, cy, 0.000085, 0.000072, 10),
      },
    },
  ]),
}

export const CONTEXT_BLOCKS_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
  type: 'FeatureCollection',
  features: [
    ...[
      // West LMS campus blocks
      [[76.9508, 8.5081], [76.9517, 8.5081], [76.9517, 8.5090], [76.9508, 8.5090], [76.9508, 8.5081]],
      [[76.9510, 8.5094], [76.9519, 8.5094], [76.9519, 8.5104], [76.9510, 8.5104], [76.9510, 8.5094]],
      [[76.9511, 8.5108], [76.9520, 8.5108], [76.9520, 8.5119], [76.9511, 8.5119], [76.9511, 8.5108]],
      [[76.9498, 8.5088], [76.9505, 8.5088], [76.9505, 8.5101], [76.9498, 8.5101], [76.9498, 8.5088]],
      // South Museum Rd civic blocks
      [[76.9529, 8.5065], [76.9541, 8.5065], [76.9541, 8.5074], [76.9529, 8.5074], [76.9529, 8.5065]],
      [[76.9545, 8.5066], [76.9556, 8.5066], [76.9556, 8.5074], [76.9545, 8.5074], [76.9545, 8.5066]],
      [[76.9560, 8.5067], [76.9571, 8.5067], [76.9571, 8.5075], [76.9560, 8.5075], [76.9560, 8.5067]],
      [[76.9575, 8.5071], [76.9588, 8.5071], [76.9588, 8.5080], [76.9575, 8.5080], [76.9575, 8.5071]],
      [[76.9591, 8.5076], [76.9602, 8.5076], [76.9602, 8.5084], [76.9591, 8.5084], [76.9591, 8.5076]],
      // North Observatory / Museum quarters
      [[76.9531, 8.5127], [76.9543, 8.5127], [76.9543, 8.5135], [76.9531, 8.5135], [76.9531, 8.5127]],
      [[76.9547, 8.5127], [76.9557, 8.5127], [76.9557, 8.5134], [76.9547, 8.5134], [76.9547, 8.5127]],
      [[76.9560, 8.5127], [76.9572, 8.5127], [76.9572, 8.5134], [76.9560, 8.5134], [76.9560, 8.5127]],
      [[76.9576, 8.5126], [76.9587, 8.5126], [76.9587, 8.5133], [76.9576, 8.5133], [76.9576, 8.5126]],
      [[76.9590, 8.5125], [76.9600, 8.5125], [76.9600, 8.5132], [76.9590, 8.5132], [76.9590, 8.5125]],
      // East Vellayambalam blocks
      [[76.9604, 8.5094], [76.9612, 8.5094], [76.9612, 8.5105], [76.9604, 8.5105], [76.9604, 8.5094]],
      [[76.9604, 8.5108], [76.9612, 8.5108], [76.9612, 8.5119], [76.9604, 8.5119], [76.9604, 8.5108]],
    ].map((ring, i) => ({
      type: 'Feature' as const,
      properties: { height: 5 + (i % 4) * 3, color: i % 2 === 0 ? '#0f1830' : '#14203c' },
      geometry: { type: 'Polygon' as const, coordinates: [ring] },
    })),
  ],
}

/**
 * Stylized 3D Napier Museum (layered hall, wings, plinth, and tiered terracotta roofs)
 * plus simpler architectural blocks for Sree Chithra Art Gallery and Kanakakkunnu Palace.
 */
export const NAPIER_PARTS_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
  type: 'FeatureCollection',
  features: [
    // --- NAPIER MUSEUM ([76.95515, 8.50893]) ---
    {
      type: 'Feature',
      properties: { id: 'napier-plinth', base: 0, height: 2.5, color: '#6b5b4e' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95515, 8.50893, 0.00048, 0.00021) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-west-wall', base: 2.5, height: 11, color: '#f3e3c3' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95484, 8.50893, 0.000115, 0.000145) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-west-glow', base: 4.5, height: 7.4, color: '#fbcf74' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95484, 8.50893, 0.00012, 0.00015) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-west-roof-1', base: 11, height: 14.5, color: '#c44b3b' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95484, 8.50893, 0.000135, 0.000165) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-west-roof-2', base: 14.5, height: 17.2, color: '#a23629' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95484, 8.50893, 0.000075, 0.000105) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-east-wall', base: 2.5, height: 11, color: '#f3e3c3' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95546, 8.50893, 0.000115, 0.000145) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-east-glow', base: 4.5, height: 7.4, color: '#fbcf74' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95546, 8.50893, 0.00012, 0.00015) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-east-roof-1', base: 11, height: 14.5, color: '#c44b3b' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95546, 8.50893, 0.000135, 0.000165) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-east-roof-2', base: 14.5, height: 17.2, color: '#a23629' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95546, 8.50893, 0.000075, 0.000105) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-center-wall', base: 2.5, height: 16, color: '#fbf0d9' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95515, 8.50893, 0.000185, 0.000165) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-center-glow', base: 4.5, height: 8.5, color: '#ffd984' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95515, 8.50893, 0.00019, 0.00017) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-center-band', base: 10.5, height: 11.8, color: '#992d22' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95515, 8.50893, 0.000192, 0.000172) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-center-roof-1', base: 16, height: 20.5, color: '#cd5140' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95515, 8.50893, 0.000215, 0.000185) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-center-roof-2', base: 20.5, height: 24.8, color: '#b03c2e' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95515, 8.50893, 0.000145, 0.000125) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-center-lantern', base: 24.8, height: 29.2, color: '#e66048' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95515, 8.50893, 0.00008, 0.00008) },
    },
    {
      type: 'Feature',
      properties: { id: 'napier-spire', base: 29.2, height: 33, color: '#fbbf24' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95515, 8.50893, 0.000028, 0.000028) },
    },

    // --- SREE CHITHRA ART GALLERY ([76.95513, 8.51105]) ---
    {
      type: 'Feature',
      properties: { id: 'gallery-walls', base: 0, height: 8.8, color: '#efe3ca' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95513, 8.51105, 0.00023, 0.00013) },
    },
    {
      type: 'Feature',
      properties: { id: 'gallery-glow', base: 2.5, height: 5.5, color: '#fde68a' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95513, 8.51105, 0.000235, 0.000135) },
    },
    {
      type: 'Feature',
      properties: { id: 'gallery-roof', base: 8.8, height: 13.0, color: '#a84435' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95513, 8.51105, 0.00025, 0.00015) },
    },

    // --- KANAKAKKUNNU PALACE ([76.95810, 8.51068]) ---
    {
      type: 'Feature',
      properties: { id: 'palace-walls', base: 0, height: 9.8, color: '#b9493d' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95810, 8.51068, 0.00029, 0.000145) },
    },
    {
      type: 'Feature',
      properties: { id: 'palace-glow', base: 2.4, height: 5.8, color: '#fcd378' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95810, 8.51068, 0.000295, 0.00015) },
    },
    {
      type: 'Feature',
      properties: { id: 'palace-portico', base: 0, height: 11.0, color: '#efe0c7' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95810, 8.51052, 0.000095, 0.000065) },
    },
    {
      type: 'Feature',
      properties: { id: 'palace-roof', base: 9.8, height: 14.6, color: '#832f24' },
      geometry: { type: 'Polygon', coordinates: rectPoly(76.95810, 8.51068, 0.00031, 0.00016) },
    },
  ],
}

export function crowdCountForLevel(level: Level): number {
  if (level === 'Low') return 3
  if (level === 'Moderate') return 7
  return 12
}

const CROWD_PRESET_OFFSETS: ReadonlyArray<[number, number]> = [
  [-0.00024, -0.00027],
  [0.0, -0.00029],
  [0.00024, -0.00027],
  [-0.00046, -0.00016],
  [0.00046, -0.00016],
  [-0.00038, 0.00022],
  [0.00038, 0.00022],
  [-0.00014, -0.00037],
  [0.00014, -0.00037],
  [-0.00054, 0.00005],
  [0.00054, 0.00005],
  [0.0, 0.00030],
]

export function buildCrowdGeoJSON(places: Place[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const features: GeoJSON.Feature<GeoJSON.Point>[] = []
  for (const place of places) {
    const count = crowdCountForLevel(place.level)
    for (let i = 0; i < count; i++) {
      const [dx, dy] = CROWD_PRESET_OFFSETS[i]
      features.push({
        type: 'Feature',
        properties: {
          placeId: place.id,
          level: place.level,
          icon: `person-${place.level}`,
        },
        geometry: {
          type: 'Point',
          coordinates: [place.lng + dx, place.lat + dy],
        },
      })
    }
  }
  return { type: 'FeatureCollection', features }
}

export interface QuieterSuggestion {
  place: Place
  reason: string
}

/** Rule-based quieter alternative: strictly lower occupancy AND bookable (with space when availableIds provided). */
export function getQuieterAlternative(
  selected: Place | undefined,
  allPlaces: Place[],
  availableIds?: StopId[],
): QuieterSuggestion | null {
  if (!selected) return null
  const candidates = allPlaces
    .filter(
      (p) =>
        p.id !== selected.id &&
        p.bookable &&
        p.occupancy < selected.occupancy &&
        (!availableIds || availableIds.includes(p.id)),
    )
    .sort((a, b) => a.occupancy - b.occupancy || a.waitMin - b.waitMin)

  if (candidates.length === 0) return null
  const best = candidates[0]
  const diff = selected.occupancy - best.occupancy
  return {
    place: best,
    reason: `${diff} pts quieter · ~${best.waitMin}m wait · entry open`,
  }
}

export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}
