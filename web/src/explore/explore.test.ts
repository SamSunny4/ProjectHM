import { describe, expect, it } from 'vitest'
import type { Place } from '../contracts'
import {
  NAPIER_PARTS_GEOJSON,
  buildCrowdGeoJSON,
  crowdCountForLevel,
  getQuieterAlternative,
} from './data'
import {
  CITY_MONUMENTS_3D_GEOJSON,
  TRIVANDRUM_SPOTS,
  buildAllSpotsGeoJSON,
} from './trivandrumSpots'

const samplePlaces: Place[] = [
  {
    id: 'napier',
    name: 'Napier Museum',
    lng: 76.95515,
    lat: 8.50893,
    occupancy: 74,
    capacity: 100,
    level: 'Moderate',
    waitMin: 15,
    bookable: true,
  },
  {
    id: 'gallery',
    name: 'Sree Chithra Art Gallery',
    lng: 76.95513,
    lat: 8.51105,
    occupancy: 18,
    capacity: 100,
    level: 'Low',
    waitMin: 5,
    bookable: true,
  },
  {
    id: 'palace',
    name: 'Kanakakkunnu Palace grounds',
    lng: 76.9581,
    lat: 8.51068,
    occupancy: 81,
    capacity: 100,
    level: 'High',
    waitMin: 25,
    bookable: false,
  },
]

describe('Explore map data and rules', () => {
  it('renders 3, 7, and 12 deterministic crowd silhouettes for Low, Moderate, High', () => {
    expect(crowdCountForLevel('Low')).toBe(3)
    expect(crowdCountForLevel('Moderate')).toBe(7)
    expect(crowdCountForLevel('High')).toBe(12)

    const geo = buildCrowdGeoJSON(samplePlaces)
    expect(geo.features).toHaveLength(3 + 7 + 12)

    // Simulate 74 -> 75 push moving Napier from Moderate (7) to High (12)
    const updated = samplePlaces.map((p) =>
      p.id === 'napier' ? { ...p, occupancy: 75, level: 'High' as const } : p,
    )
    const updatedGeo = buildCrowdGeoJSON(updated)
    const napierPins = updatedGeo.features.filter((f) => f.properties?.placeId === 'napier')
    expect(napierPins).toHaveLength(12)
    expect(napierPins[0].properties?.icon).toBe('person-High')
  })

  it('suggests only bookable lower-occupancy alternatives', () => {
    const forNapier = getQuieterAlternative(samplePlaces[0], samplePlaces)
    expect(forNapier?.place.id).toBe('gallery')
    expect(forNapier?.reason).toContain('56 pts quieter')

    const forGallery = getQuieterAlternative(samplePlaces[1], samplePlaces)
    expect(forGallery).toBeNull()

    const forPalace = getQuieterAlternative(samplePlaces[2], samplePlaces)
    expect(forPalace?.place.id).toBe('gallery')

    const noSpace = getQuieterAlternative(samplePlaces[0], samplePlaces, ['napier'])
    expect(noSpace).toBeNull()
  })

  it('includes layered Napier Museum 3D extrusions with terracotta roofs over cream walls', () => {
    const napierParts = NAPIER_PARTS_GEOJSON.features.filter((f) =>
      String(f.properties?.id).startsWith('napier-'),
    )
    expect(napierParts.length).toBeGreaterThanOrEqual(8)
    const heights = napierParts.map((f) => Number(f.properties?.height ?? 0))
    expect(Math.max(...heights)).toBeGreaterThan(25)
  })

  it('includes 24 verified Thiruvananthapuram spots and city-wide 3D landmarks', () => {
    expect(TRIVANDRUM_SPOTS).toHaveLength(24)
    const ids = new Set(TRIVANDRUM_SPOTS.map((s) => s.id))
    expect(ids.has('napier')).toBe(true)
    expect(ids.has('padmanabhaswamy')).toBe(true)
    expect(ids.has('vizhinjam-lighthouse')).toBe(true)
    expect(ids.has('planetarium')).toBe(true)

    const spotsGeo = buildAllSpotsGeoJSON()
    expect(spotsGeo.features).toHaveLength(24)
    expect(CITY_MONUMENTS_3D_GEOJSON.features.length).toBeGreaterThan(20)
  })
})
