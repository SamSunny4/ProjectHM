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
