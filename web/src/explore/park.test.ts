import { expect, it } from 'vitest'
import { parkSample } from './park'
import { miniature, stride } from './miniature'

it('uses local readings including zero in place of the corresponding synthetic zone', () => {
  expect(parkSample(0, 80, 0, 0)).toMatchObject({ total: 0, level: 'Low' })
  expect(parkSample(0, 80, 21, 39)).toMatchObject({ total: 60, percent: 75, level: 'High' })
  const a = parkSample(0, 100, null, null)
  expect(parkSample(0, 100, 0, null).total).toBe(a.wifi)
  expect(parkSample(0, 100, null, 0).total).toBe(a.camera)
  expect(parkSample(4000, 100, null, null).total).not.toBe(a.total)
})
it('reuses the static model and adds complete figures as the crowd grows', () => {
  const ends: number[] = []
  const mesh = miniature('palace', 'Low', true, ends)
  expect(ends).toHaveLength(101)
  expect(ends[100] * stride).toBe(mesh.length)
  expect(ends.every((v, i) => v % 3 === 0 && (!i || v > ends[i - 1]))).toBe(true)
})
