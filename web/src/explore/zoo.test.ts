import { expect, it } from 'vitest'
import { entrance, quietChoice, routesFrom, zooCrowd } from './zoo'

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
