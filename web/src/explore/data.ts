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
  pitch: 39,
  bearing: 0,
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
          [76.95762, 8.5108],
          [76.9581, 8.51068],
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

export function crowdCountForLevel(level: Level): number {
  if (level === 'Low') return 3
  if (level === 'Moderate') return 7
  return 12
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
