import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { entrance, stops, quietChoice, routesFrom, zooCrowd } from './zoo'
import { zooLayers } from './zooLayers'
import { enclosures, roamingPose } from './zooScene'
import { getZooAudioStop, getZooAudioStopByExhibit, ZOO_AUDIO_STOPS, zooAudioUrl } from './zooAudio'
import {
  buildZooMesh,
  findZooExhibitNear,
  lngLatToZooMeters,
  MAX_VIEWERS_PER_EXHIBIT,
  MAX_ZOO_STROLLERS,
  ZOO_EXHIBITS,
  ZOO_EXTRA_HABITATS,
  ZOO_ORIGIN,
  ZOO_STROLL_SEGMENTS,
  ZOO_STRIDE,
  zooFallbackOverlay,
} from './zooMap'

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

it('builds finite 3D zoo animals and human crowd meshes inside the zoo grounds', () => {
  expect(ZOO_EXHIBITS).toHaveLength(entrance)
  const [ox, oy] = lngLatToZooMeters(ZOO_ORIGIN.lng, ZOO_ORIGIN.lat)
  expect(Math.hypot(ox, oy)).toBeLessThan(1e-6)
  const [ex, ey] = lngLatToZooMeters(ZOO_ORIGIN.lng + 0.001, ZOO_ORIGIN.lat - 0.001)
  expect(ex).toBeGreaterThan(100)
  expect(ey).toBeGreaterThan(100)

  for (const item of [...ZOO_EXHIBITS, ...ZOO_EXTRA_HABITATS]) {
    expect(item.lng).toBeGreaterThan(76.9532)
    expect(item.lng).toBeLessThan(76.9569)
    expect(item.lat).toBeGreaterThan(8.5086)
    expect(item.lat).toBeLessThan(8.5139)
  }
  for (const [lng, lat] of ZOO_STROLL_SEGMENTS) {
    expect(lng).toBeGreaterThan(76.9532)
    expect(lng).toBeLessThan(76.9569)
    expect(lat).toBeGreaterThan(8.5086)
    expect(lat).toBeLessThan(8.5139)
  }

  const mesh = buildZooMesh()
  expect(mesh.vertices.length % (3 * ZOO_STRIDE)).toBe(0)
  expect(mesh.vertices.every(Number.isFinite)).toBe(true)
  expect(mesh.baseEnd).toBeGreaterThan(1000)
  expect(mesh.strollerEnds).toHaveLength(MAX_ZOO_STROLLERS)
  mesh.strollerEnds.forEach((end, idx) => {
    expect(end % 3).toBe(0)
    expect(end).toBeGreaterThan(idx ? mesh.strollerEnds[idx - 1] : mesh.baseEnd)
  })
  expect(mesh.exhibitRanges).toHaveLength(entrance)
  mesh.exhibitRanges.forEach((range) => {
    expect(range.perVisitor).toHaveLength(MAX_VIEWERS_PER_EXHIBIT)
    range.perVisitor.forEach((end, j) => {
      expect(end % 3).toBe(0)
      expect(end).toBeGreaterThan(j ? range.perVisitor[j - 1] : range.start)
    })
  })
  expect(mesh.exhibitRanges.at(-1)?.perVisitor.at(-1)).toBe(mesh.vertices.length / ZOO_STRIDE)

  expect(findZooExhibitNear(76.95575, 8.51188)?.name).toBe('Tiger')
  expect(findZooExhibitNear(76.95406, 8.51232)?.name).toBe('Zoo lake swans')
  expect(findZooExhibitNear(76.95515, 8.50893)).toBeUndefined()

  const lowOverlay = zooFallbackOverlay(20)
  const highOverlay = zooFallbackOverlay(90)
  expect(lowOverlay.animals).toHaveLength(ZOO_EXHIBITS.length + ZOO_EXTRA_HABITATS.length)
  expect(highOverlay.crowd.length).toBeGreaterThan(lowOverlay.crowd.length)
})

it('provides bilingual English and Malayalam MP3 audio stops for every zoo animal', () => {
  const allMapIds = new Set([...ZOO_EXHIBITS, ...ZOO_EXTRA_HABITATS].map((item) => item.audioId))
  expect(ZOO_AUDIO_STOPS).toHaveLength(allMapIds.size)
  for (let i = 0; i < entrance; i++) {
    expect(getZooAudioStopByExhibit(i)?.id).toBe(ZOO_EXHIBITS[i].audioId)
  }
  for (const stop of ZOO_AUDIO_STOPS) {
    expect(allMapIds.has(stop.id)).toBe(true)
    expect(getZooAudioStop(stop.id)).toBe(stop)
    expect(stop.transcriptEn.length).toBeGreaterThan(30)
    expect(stop.transcriptMl.length).toBeGreaterThan(20)
    for (const locale of ['en-IN', 'ml-IN'] as const) {
      const url = zooAudioUrl(stop.id, locale)
      const file = resolve('public', url.slice(1))
      expect(existsSync(file), file).toBe(true)
      expect(statSync(file).size).toBeGreaterThan(5000)
    }
  }
})
