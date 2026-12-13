import { test, expect } from 'vitest'
import { recommend, defaults, inferPreferencesFromBookings } from './recommend'
import { TRIVANDRUM_SPOTS as spots } from './trivandrumSpots'
import type { Booking } from '../contracts'
const sat = '2026-12-12T04:35:00Z'
const rank = (options: Partial<typeof defaults> = {}, stamp = sat, bookings: Booking[] = []) =>
  recommend(spots[0], spots, { ...defaults, ...options }, stamp, bookings)
test('respects budget, distance, opening hours and the entry deadline', () => {
  const short = rank({ budget: 20, distance: 0.5, minutes: 15 })
  expect(short.map((r) => r.spot.id)).toEqual(['gallery'])
  expect(short[0].total).toBe(9)
  expect(rank({ budget: 0 }).every((r) => r.fare === 0)).toBe(true)
  expect(rank({ budget: 20, distance: 0.5, minutes: 15 }, '2026-12-14T04:35:00Z')).toEqual([])
  expect(rank({ minutes: 15 }, '2026-12-16T04:35:00Z').some((r) => r.spot.id === 'gallery')).toBe(false)
  expect(rank().some((r) => r.spot.id === 'napier')).toBe(false)
  expect(rank({ distance: 0.1 })).toHaveLength(0)
})
test('local ratings transfer to similar venues and interests affect ranking', () => {
  const score = (prefs: Partial<typeof defaults>) => rank(prefs).find((r) => r.spot.id === 'gallery')!.score
  expect(score({ ratings: { 'keralam-museum': 1 } })).toBeGreaterThan(score({}))
  expect(score({ ratings: { gallery: -1 } })).toBeLessThan(score({}))
  expect(score({ interest: 'Museums & Science' })).toBeGreaterThan(score({}))
})
test('AI auto preference infers interest, budget, and personal ML weights from account bookings', () => {
  const bookings: Booking[] = [
    {
      ref: 'RIQ-1234',
      product: 'single',
      totalPaise: 6000,
      status: 'confirmed',
      tickets: [
        {
          slotId: 'gallery-2026-12-12-0',
          placeId: 'gallery',
          startsAt: '2026-12-12T04:30:00Z',
          endsAt: '2026-12-12T05:00:00Z',
          status: 'exited',
          crowdRating: 5,
        },
      ],
    },
  ]
  const inferred = inferPreferencesFromBookings(bookings, spots[0], spots)
  expect(inferred.bookingCount).toBe(1)
  expect(inferred.preferences.interest).toBe('Museums & Science')
  expect(inferred.preferences.budget).toBe(20)
  expect(inferred.preferences.autoAi).toBe(true)
  expect(inferred.inferredRatings.gallery).toBe(1)
  const aiScore = rank({ ...inferred.preferences }, sat, bookings).find((r) => r.spot.id === 'gallery')!.score
  const baseScore = rank({}).find((r) => r.spot.id === 'gallery')!.score
  expect(aiScore).toBeGreaterThan(baseScore)
})
