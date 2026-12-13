import { test, expect } from 'vitest'
import { density, people, readHotspot, wifiPeople } from './count'

test('density uses the configured zone capacity, including overflow', () => {
  expect(density(0, 20)).toEqual({ level: 'Low', percent: 0 })
  expect(density(8, 20)).toEqual({ level: 'Moderate', percent: 40 })
  expect(density(15, 20)).toEqual({ level: 'High', percent: 75 })
  expect(density(25, 20)?.percent).toBe(125)
  expect(density(3, 0)).toBeNull()
  expect(density(null, 25)).toBeNull()
})
test('calibration discounts infrastructure and rejects invalid readings', () => {
  expect(wifiPeople(22, 2, 1.25)).toBe(16)
  expect(wifiPeople(1, 2, 1)).toBe(0)
  expect(wifiPeople(3, 0, 0)).toBeNull()
  expect(wifiPeople(null, 0, 1)).toBeNull()
  expect(wifiPeople(-1, 0, 1)).toBeNull()
})
test('unavailable, location-blocked, or stale Wi-Fi scan is never interpreted as zero connections', () => {
  const sample = { state: 'On', at: 1000, nearby: 0 }
  expect(readHotspot(JSON.stringify(sample), 2000)).toBe(0)
  expect(() => readHotspot(JSON.stringify({ ...sample, state: 'Off' }), 2000)).toThrow()
  expect(() => readHotspot(JSON.stringify({ ...sample, state: 'LocationRequired' }), 2000)).toThrow(
    /Location services/,
  )
  expect(() => readHotspot(JSON.stringify(sample), 17000)).toThrow()
  expect(() => readHotspot(JSON.stringify({ ...sample, nearby: null }), 2000)).toThrow()
})
test('YOLOX filters non-person, weak and padded detections and suppresses duplicate boxes', () => {
  const output = new Float32Array(3549 * 85)
  output.set([1, 1, 0, 0, 0.9, 1], 0)
  output.set([0, 1, 0, 0, 0.8, 1], 85)
  output.set([0, 1, 0, 0, 1, 0, 1], 85 * 2)
  output.set([0, 1, 0, 0, 0.5, 0.5], 85 * 3)
  output.set([0, 31, 0, 0, 1, 1], 85 * 4)
  output.set([2, 2, 0, 0, 1, 1], 85 * 52 * 52)
  const boxes = people(output, 416, 234)
  expect(boxes).toHaveLength(2)
  expect(boxes[0]).toMatchObject({ x: 24, y: 24, width: 16, height: 16 })
  expect(boxes[1]).toMatchObject({ x: 4, y: 4, width: 8, height: 8 })
})
