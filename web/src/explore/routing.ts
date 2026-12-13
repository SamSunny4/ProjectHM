import { ZOO_ENTRANCE } from './trivandrumSpots'

export type Point = { lng: number; lat: number }
// Approach nodes on the bundled OpenStreetMap paths, separate from building centroids.
export const entrances: Record<string, Point & { name: string }> = {
  napier: { name: 'Napier Museum', lng: 76.95505, lat: 8.509077 },
  gallery: { name: 'Art Gallery', lng: 76.955278, lat: 8.510841 },
  palace: { name: 'Kanakakkunnu Palace', lng: 76.958309, lat: 8.510748 },
  zoo: { name: 'Zoo entrance', ...ZOO_ENTRANCE },
}
export function distance(a: Point, b: Point) {
  return Math.hypot((a.lng - b.lng) * 110100, (a.lat - b.lat) * 110600)
}

type Vertex = Point & { links: Vertex[] }
export function paths(data: GeoJSON.FeatureCollection) {
  const nodes = new Map<string, Vertex>()
  function vertex([lng, lat]: number[]) {
    const key = [lng, lat].join(',')
    if (!nodes.has(key)) nodes.set(key, { lng, lat, links: [] })
    return nodes.get(key)!
  }
  for (const { geometry, properties } of data.features) {
    if (geometry.type !== 'MultiLineString' || !['path', 'lane'].includes(properties?.kind)) continue
    for (const line of geometry.coordinates) {
      let previous: Vertex | undefined
      for (const xy of line) {
        const current = vertex(xy)
        if (previous) {
          previous.links.push(current)
          current.links.push(previous)
        }
        previous = current
      }
    }
  }
  return [...nodes.values()]
}

// Snap only the origin to the nearest segment. Never bridge disconnected ways.
export function directions(nodes: Vertex[], start: Point, end: Point) {
  const goal = nodes.find((p) => distance(p, end) < 1)
  if (!goal || distance(start, end) < 10) return
  let origin: Vertex | undefined
  let closest = 25
  for (const a of nodes)
    for (const b of a.links) {
      const dx = (b.lng - a.lng) * 110100,
        dy = (b.lat - a.lat) * 110600
      const dot = (start.lng - a.lng) * 110100 * dx + (start.lat - a.lat) * 110600 * dy
      const t = Math.max(0, Math.min(1, dot / (dx * dx + dy * dy || 1)))
      const point = { lng: a.lng + t * (b.lng - a.lng), lat: a.lat + t * (b.lat - a.lat) }
      const d = distance(start, point)
      if (d < closest) {
        origin = { ...point, links: [a, b] }
        closest = d
      }
    }
  if (!origin) return
  const costs = new Map([[origin, 0]])
  const previous = new Map<Vertex, Vertex>()
  const queue = new Set([origin])
  while (queue.size) {
    const node = [...queue].reduce((a, b) => (costs.get(a)! <= costs.get(b)! ? a : b))
    queue.delete(node)
    if (node === goal) {
      const coordinates: number[][] = []
      for (let p: Vertex | undefined = goal; p; p = previous.get(p)) coordinates.unshift([p.lng, p.lat])
      const meters = Math.round(costs.get(goal)!)
      if (meters < 2) return
      return { meters, line: { type: 'LineString' as const, coordinates } }
    }
    for (const next of node.links) {
      const cost = costs.get(node)! + distance(node, next)
      if (cost >= (costs.get(next) ?? Infinity)) continue
      costs.set(next, cost)
      previous.set(next, node)
      queue.add(next)
    }
  }
}
