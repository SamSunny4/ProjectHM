import { describe, expect, it } from 'vitest'
import { miniature, stride } from './miniature'
import type { Place } from '../contracts'
import { crowdCountForLevel, getQuieterAlternative } from './data'
import { CITY_MONUMENTS_3D_GEOJSON, TRIVANDRUM_SPOTS, buildAllSpotsGeoJSON } from './trivandrumSpots'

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

    for (const place of samplePlaces) {
      const vertices = miniature(place.id, place.level, true)
      const phases = new Set<number>()
      for (let i = 0; i < vertices.length; i += stride) {
        if (vertices[i + 6] > 0) phases.add(vertices[i + 6])
      }
      expect(phases.size).toBe(crowdCountForLevel(place.level))
    }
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

  it('builds finite triangle meshes for all walk sites, including the tall museum lantern', () => {
    for (const place of samplePlaces) {
      const vertices = miniature(place.id, place.level)
      expect(vertices.length % (3 * stride)).toBe(0)
      expect(vertices.every(Number.isFinite)).toBe(true)
      let peak = 0
      for (let i = 2; i < vertices.length; i += stride) peak = Math.max(peak, vertices[i])
      expect(peak).toBeGreaterThan(place.id === 'napier' ? 25 : 12)
    }
  })

  it('includes 32 verified Thiruvananthapuram spots and city-wide 3D landmarks', () => {
    expect(TRIVANDRUM_SPOTS).toHaveLength(32)
    const ids = new Set(TRIVANDRUM_SPOTS.map((s) => s.id))
    expect(ids.has('napier')).toBe(true)
    expect(ids.has('padmanabhaswamy')).toBe(true)
    expect(ids.has('vizhinjam-lighthouse')).toBe(true)
    expect(ids.has('planetarium')).toBe(true)

    const spotsGeo = buildAllSpotsGeoJSON()
    expect(spotsGeo.features).toHaveLength(32)
    expect(CITY_MONUMENTS_3D_GEOJSON.features.length).toBeGreaterThan(20)
  })
})
