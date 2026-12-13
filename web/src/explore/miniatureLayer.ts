import { MercatorCoordinate, type Map as GLMap, type CustomLayerInterface } from 'maplibre-gl'
import type { Place } from '../contracts'
import { renderer } from './miniatureRenderer'
import { sites } from './miniature'
import { zooMapRenderer } from './zooMapRenderer'
import { ZOO_ORIGIN } from './zooMap'

export function miniatureLayer(
  map: GLMap,
  current: () => {
    grounds: Record<Place['id'], number>
    places: Place[]
    city: boolean
    moving: boolean
    satellite: boolean
    zooPercent?: number
    zooExhibitPercents?: number[]
  },
): CustomLayerInterface {
  let mesh: ReturnType<typeof renderer> | undefined
  let zooMesh: ReturnType<typeof zooMapRenderer> | undefined
  let time = 0,
    last = 0
  let timer: number | undefined
  const repaint = () => map.triggerRepaint()
  return {
    id: 'walk-models',
    type: 'custom',
    renderingMode: '3d',
    onAdd() {
      document.addEventListener('visibilitychange', repaint)
    },
    render(gl, { defaultProjectionData }) {
      const { grounds, city, places, moving, satellite, zooPercent, zooExhibitPercents } = current()
      if (satellite || map.getZoom() < 14.45 || document.hidden) return
      const m = defaultProjectionData.mainMatrix
      const now = performance.now()
      if (moving) time += Math.min(0.15, (now - last) * 0.001)
      last = now
      const el = map.getContainer()
      let visible = false

      if (!city) {
        for (const { id, level } of places) {
          const site = sites[id]
          const center = MercatorCoordinate.fromLngLat(site)
          const { x, y } = map.project(site)
          const margin = 90 * 2 ** (map.getZoom() - 16)
          if (x < -margin || y < -margin || x > el.clientWidth + margin || y > el.clientHeight + margin)
            continue
          visible = true
          // Translate in double precision before sending the small local coordinates to WebGL.
          const a = (site.angle * Math.PI) / 180
          const c = Math.cos(a),
            s = Math.sin(a),
            unit = center.meterInMercatorCoordinateUnits()
          const local = new Float32Array(16)
          for (let j = 0; j < 4; j++) {
            local[j] = unit * (m[j] * c + m[4 + j] * s)
            local[4 + j] = unit * (m[4 + j] * c - m[j] * s)
            local[8 + j] = unit * m[8 + j]
            local[12 + j] = m[j] * center.x + m[4 + j] * center.y + m[12 + j]
          }
          mesh ??= renderer(gl)
          mesh.draw(id, level, local, time, true, false, grounds[id])
        }
      }

      const zooPos = map.project(ZOO_ORIGIN)
      const zooMargin = 340 * 2 ** (map.getZoom() - 16)
      if (
        zooPos.x >= -zooMargin &&
        zooPos.y >= -zooMargin &&
        zooPos.x <= el.clientWidth + zooMargin &&
        zooPos.y <= el.clientHeight + zooMargin
      ) {
        visible = true
        const zooCenter = MercatorCoordinate.fromLngLat(ZOO_ORIGIN)
        const unit = zooCenter.meterInMercatorCoordinateUnits()
        const local = new Float32Array(16)
        for (let j = 0; j < 4; j++) {
          local[j] = unit * m[j]
          local[4 + j] = unit * m[4 + j]
          local[8 + j] = unit * m[8 + j]
          local[12 + j] = m[j] * zooCenter.x + m[4 + j] * zooCenter.y + m[12 + j]
        }
        zooMesh ??= zooMapRenderer(gl)
        zooMesh.draw(local, time, zooPercent ?? 52, zooExhibitPercents ?? [])
      }

      if (visible && moving && timer === undefined) {
        timer = window.setTimeout(() => {
          timer = undefined
          repaint()
        }, 80)
      }
    },
    onRemove() {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', repaint)
      mesh?.dispose()
      zooMesh?.dispose()
    },
  }
}
