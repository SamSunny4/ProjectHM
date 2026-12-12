import { describe, it, expect } from 'vitest'
import { istDay, options, quieter, randomUuid, recommended } from './domain'
import fixture from '../../contracts/demo.json'
import type { Place, Schedule } from './contracts'
const [today, tomorrow] = fixture.slots as Schedule[]
const places = fixture.places.places as Place[]
describe('shared visitor rules', () => {
  it('uses two IST dates and 16 windows across the demo', () => {
    expect(istDay('2026-12-11T20:30:00Z')).toBe(today.date)
    expect(istDay(fixture.places.demoNow, 1)).toBe(tomorrow.date)
    expect(fixture.slots.flatMap((s) => s.slots)).toHaveLength(16)
    expect(
      tomorrow.slots.filter((s) => s.remaining === 0 || s.remaining === 1).map((s) => s.remaining),
    ).toEqual([0, 1])
  })
  it('ranks eligible pairs by combined wait and makes a blocked leg ineligible', () => {
    const day = structuredClone(today)
    const pairs = options(day, 'napier', true)
    expect(pairs).toHaveLength(2)
    expect(recommended(pairs)?.wait).toBe(Math.min(...pairs.map((p) => p.wait)))
    for (const t of pairs) t.slots[1].dayBlocked = true
    expect(recommended(options(day, 'napier', true))).toBeUndefined()
  })
  it('breaks a time tie by earliest start', () => {
    const day = structuredClone(today)
    day.slots.forEach((s) => {
      s.waitMin = 5
    })
    const choices = options(day, 'gallery', false)
    const first = choices[0].id
    expect(recommended(choices.reverse())?.id).toBe(first)
  })
  it('only suggests a quieter bookable place with space', () => {
    const day = structuredClone(today)
    expect(quieter(places[0], places, day)?.id).toBe('gallery')
    day.slots
      .filter((s) => s.placeId === 'gallery')
      .forEach((s) => {
        s.slotBlocked = true
      })
    expect(quieter(places[0], places, day)).toBeUndefined()
    expect(options(day, 'palace', false)).toHaveLength(0)
  })
  it('only offers the extra demo for Napier Malayalam', () => {
    for (const w of [fixture.walk, fixture.walkWithDemo]) {
      expect(w.stops.flatMap((s) => Object.keys(s.tracks))).toEqual(Array(3).fill(['en-IN', 'ml-IN']).flat())
      expect(w.stops.flatMap((s) => Object.values(s.tracks)).filter((t) => 'demoUrl' in t)).toHaveLength(
        w === fixture.walk ? 0 : 1,
      )
    }
  })
  it('generates valid unique UUIDs even when crypto.randomUUID is unavailable on HTTP LAN', () => {
    const orig = Object.getOwnPropertyDescriptor(globalThis.crypto, 'randomUUID')
    Object.defineProperty(globalThis.crypto, 'randomUUID', { value: undefined, configurable: true })
    try {
      const a = randomUuid()
      const b = randomUuid()
      expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
      expect(b).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
      expect(a).not.toBe(b)
    } finally {
      if (orig) Object.defineProperty(globalThis.crypto, 'randomUUID', orig)
    }
  })
})
