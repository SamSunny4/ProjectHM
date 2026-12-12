import { expect, it } from 'vitest'
import { entrance, stops, quietChoice, routesFrom, zooCrowd } from './zoo'
import { zooLayers } from './zooLayers'
import { enclosures, roamingPose } from './zooScene'

it('routes between every exhibit and the entrance on the board', () => {
  for (let i = 0; i <= entrance; i++) {
    const routes = routesFrom(i)
    routes.slice(0, entrance + 1).forEach(({ distance, path }, j) => {
      expect(Number.isFinite(distance)).toBe(true)
      expect(path[0]).toBe(i)
      expect(path.at(-1)).toBe(j)
      expect(new Set(path).size).toBe(path.length)
    })
  }
})
it('updates occupancy and recommends quieter unvisited stops', () => {
  const rows = zooCrowd(0)
  expect(rows).not.toEqual(zooCrowd(5000))
  const visited: number[] = []
  for (let i = 0; i < rows.length; i++) {
    const pick = quietChoice(rows, entrance, visited)
    expect(visited).not.toContain(pick.index)
    if (!i) expect(pick.percent).toBeLessThan(40)
    visited.push(pick.index)
  }
  expect(quietChoice(rows, entrance, visited)).toBeUndefined()
})

it('registers every viewing point and path bend on each map', () => {
  for (const layer of zooLayers) {
    expect(layer.points).toHaveLength(stops.length)
    for (const [x, y] of layer.points) {
      expect(x).toBeGreaterThan(0)
      expect(y).toBeGreaterThan(0)
      expect(x).toBeLessThan(layer.width)
      expect(y).toBeLessThan(layer.height)
    }
    if (layer.anchors) expect(layer.anchors).toHaveLength(entrance)
  }
})

it('keeps every moving animal inside its drawing fence', () => {
  expect(enclosures).toHaveLength(entrance)
  enclosures.forEach((enclosure, index) => {
    const origin = roamingPose(enclosure, index, 0)
    expect(roamingPose(enclosure, index, 3)).not.toEqual(origin)
    for (let time = 0; time < 24; time += 0.25) {
      const { x, y } = roamingPose(enclosure, index, time)
      const crossings = enclosure.fence.filter(([ax, ay], point) => {
        const [bx, by] = enclosure.fence[(point + 1) % enclosure.fence.length]
        return ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)
      })
      expect(crossings.length % 2, 'enclosure ' + index).toBe(1)
    }
  })
})
