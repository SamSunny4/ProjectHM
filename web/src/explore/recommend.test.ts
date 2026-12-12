import { test, expect } from 'vitest'
import { recommend, defaults } from './recommend'
import { TRIVANDRUM_SPOTS as spots } from './trivandrumSpots'
const sat = '2026-12-12T04:35:00Z'
const rank = (options: Partial<typeof defaults> = {}, stamp = sat) =>
  recommend(spots[0], spots, { ...defaults, ...options }, stamp)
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
