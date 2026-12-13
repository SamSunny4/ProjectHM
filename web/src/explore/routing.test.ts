import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { directions, entrances, paths } from './routing'

const network = paths(JSON.parse(readFileSync('public/map/quarter.geojson', 'utf8')))
test('routes along connected paths between entrances', () => {
  for (const id of ['gallery', 'zoo']) {
    const route = directions(network, entrances.napier, entrances[id])!
    expect(route.meters).toBeGreaterThan(130)
    expect(route.line.coordinates.length).toBeGreaterThan(5)
    expect(route.line.coordinates.at(-1)?.[0]).toBeCloseTo(entrances[id].lng, 5)
  }
})
test('no shortcut over unmapped crossings, remote origins or same-stop routes', () => {
  expect(directions(network, entrances.napier, entrances.palace)).toBeUndefined()
  expect(directions(network, { lng: 76, lat: 8 }, entrances.gallery)).toBeUndefined()
  expect(directions(network, entrances.zoo, entrances.zoo)).toBeUndefined()
})
