import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  AudioSwitch,
  visitPoint,
  nearby,
  useAudioEnabled,
  useDirections,
  WalkingDirections,
} from './Location'
import { entrances } from './routing'
import { createPortal } from 'react-dom'
import { Map as GLMap, Marker, LngLatBounds, type GeoJSONSource } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  Compass,
  Layers,
  LocateFixed,
  Minus,
  Orbit,
  PawPrint,
  Plus,
  Scan,
  Satellite,
  X,
  Users,
} from 'lucide-react'
import type { Place } from '../contracts'
import { ParkPanel } from './ParkPanel'
import type { Park } from './park'
import { miniatureLayer } from './miniatureLayer'
import { sites, lawnPoint, groundPeoplePoints } from './miniature'
import { zooCrowd } from './zoo'
import { findZooExhibitNear, zooFallbackOverlay, zooHabitatCoords } from './zooMap'
import { getZooAudioStop, ZOO_AUDIO_STOPS, type ZooAudioId } from './zooAudio'
import { ZooAudioStop } from './ZooAudioStop'
import { INITIAL_CAMERA, isWebGLAvailable, PLACE_META } from './data'
import { buildAllSpotsGeoJSON, type TrivandrumSpot } from './trivandrumSpots'
import { mapStyle, baseIds } from './mapStyle'
import { CityPins, RouteLine, ExploreFallbackSvg, insets, type Point } from './ExploreFallbackSvg'

export const shortName = { napier: 'Napier Museum', gallery: 'Art Gallery', palace: 'Kanakakkunnu' }
interface Props {
  park: Park
  places: Place[]
  spots: TrivandrumSpot[]
  city: boolean
  selected: string
  onSelect: (id: string) => void
  focus?: Point
  viewerOpen: boolean
  children: ReactNode
}
function fit(map: GLMap, city: boolean, points: Point[], duration = 460) {
  const bounds = new LngLatBounds()
  for (const p of points) bounds.extend([p.lng, p.lat])
  if (bounds.isEmpty()) return
  const padding = insets(map.getContainer().getBoundingClientRect(), city)
  if (!city) {
    const { clientHeight: h, clientWidth: w } = map.getContainer()
    if (h >= 466 && w >= 570) {
      padding.bottom = Math.min(h * 0.245, 176)
      padding.top = Math.min(h * 0.285, 210)
    }
  }
  map.fitBounds(bounds, {
    padding,
    maxZoom: city ? 13 : 17.25,
    bearing: 0,
    pitch: city ? 0 : INITIAL_CAMERA.pitch,
    duration,
  })
}
// Draw above the 3D meshes, which otherwise cover ground-level line layers.
function RouteOverlay({ map, line }: { map: GLMap; line: GeoJSON.LineString }) {
  const [, redraw] = useState(0)
  useEffect(() => {
    const update = () => redraw((value) => value + 1)
    map.on('move', update)
    map.on('resize', update)
    return () => {
      map.off('move', update)
      map.off('resize', update)
    }
  }, [map])
  return (
    <svg className="route-overlay" aria-label="Walking route">
      <RouteLine
        line={line}
        project={(lng, lat) => {
          const p = map.project([lng, lat])
          return [p.x, p.y]
        }}
      />
    </svg>
  )
}
function Pin({
  map,
  point,
  children,
  active,
}: {
  map?: GLMap
  point: Point
  children: ReactNode
  active: boolean
}) {
  const [el] = useState(() => document.createElement('div'))
  const { lng, lat } = point
  useEffect(() => {
    if (!map) return
    const marker = new Marker({ element: el, anchor: 'bottom' }).setLngLat([lng, lat]).addTo(map)
    return () => {
      marker.remove()
    }
  }, [map, el, lng, lat])
  useEffect(() => {
    el.style.zIndex = active ? '2' : '1'
  }, [active, el])
  return map ? createPortal(children, el) : children
}
const levels = { Low: '#149961', Moderate: '#ed9917', High: '#d84849' }
export function MapView({
  park,
  places,
  spots,
  city,
  selected,
  onSelect,
  focus,
  viewerOpen,
  children,
}: Props) {
  const container = useRef<HTMLDivElement>(null)
  const [webgl] = useState(isWebGLAvailable)
  const [failed, setFailed] = useState(false)
  const [flat, setFlat] = useState(false)
  const fallback = !webgl || failed || flat
  const [map, setMap] = useState<GLMap>()
  const [satellite, setSatellite] = useState(false)
  const [orbit, setOrbit] = useState(false)
  const [moving, setMoving] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [tools, setTools] = useState(false)
  const [note, setNote] = useState('')
  const { location, route, end } = useDirections(selected)
  const [picking, setPicking] = useState(false)
  const [overviewRoute, showRoute] = useState(true)
  const routing = !!route && overviewRoute && !picking
  const pathPoints = route?.line.coordinates.map(([lng, lat]) => ({ lng, lat })) ?? []
  function fitRoute() {
    setOrbit(false)
    showRoute(true)
    if (map && route) fit(map, false, pathPoints)
  }
  function pinStart(p: Point) {
    visitPoint(p)
    setPicking(false)
    showRoute(true)
  }
  const locationDialog = useRef<HTMLDialogElement>(null)
  const enabled = useAudioEnabled()
  const animal = nearby(location).animal
  const start = route && location
  const [compact, setCompact] = useState(false)
  const [zooNow, setZooNow] = useState(Date.now)
  const [preview, setActiveAnimal] = useState<ZooAudioId | null | undefined>()
  const activeAnimal = preview === undefined ? animal : preview
  useEffect(() => setActiveAnimal(undefined), [animal])
  const options = useRef<HTMLDivElement>(null)
  const stops = places.map((p) => entrances[p.id] ?? p)
  const points = routing ? pathPoints : city ? spots : start ? [...stops, start] : stops
  const targetKey = routing
    ? 'route-' + selected + '-' + (location?.id ?? (location?.manual ? location.lng : 'gps'))
    : points.map((p) => [p.lng, p.lat].join(',')).join('|')
  const zooRows = useMemo(() => zooCrowd(zooNow), [zooNow])
  const zooSpot = spots.find((s) => s.id === 'zoo')
  const zooPercent = zooSpot
    ? Math.round((zooSpot.syntheticOccupancy / Math.max(1, zooSpot.capacity ?? 100)) * 100)
    : 52
  const zooExhibitPercents = useMemo(() => zooRows.map((r) => r.percent), [zooRows])
  const zooOverlay = useMemo(() => zooFallbackOverlay(zooPercent), [zooPercent])
  const latest = useRef({
    picking,
    grounds: park.grounds,
    points,
    city,
    places,
    onSelect,
    selected,
    moving: moving && !viewerOpen && !satellite,
    satellite,
    zooPercent,
    zooExhibitPercents,
    zooRows,
  })
  latest.current = {
    picking,
    grounds: park.grounds,
    points,
    city,
    places,
    onSelect,
    selected,
    moving: moving && !viewerOpen && !satellite,
    satellite,
    zooPercent,
    zooExhibitPercents,
    zooRows,
  }

  useEffect(() => {
    const timer = window.setInterval(() => setZooNow(Date.now()), 5000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (fallback || !container.current) return
    let gl: GLMap
    try {
      gl = new GLMap({
        container: container.current,
        style: mapStyle(),
        canvasContextAttributes: { antialias: true },
        ...INITIAL_CAMERA,
        attributionControl: false,
        renderWorldCopies: false,
        maxBounds: [
          [76.65, 8.25],
          [77.16, 8.74],
        ],
        minZoom: 9,
        maxZoom: 20,
      })
    } catch {
      setFailed(true)
      return
    }
    gl.on('error', (e) => {
      const sourceId = 'sourceId' in e ? e.sourceId : undefined
      if (sourceId === 'satellite') {
        setSatellite(false)
        setNote('Satellite imagery unavailable. Showing the local map.')
      } else if (/webgl|context lost/i.test(String(e.error))) setFailed(true)
      else if (sourceId === 'quarter' || sourceId === 'city') setNote('Street detail unavailable')
    })
    // Keep city streets out of the initial walk load. Load once if the visitor
    // zooms out, pans away from the quarter or opens the city overview.
    function loadCity() {
      const view = gl.getBounds()
      if (
        !latest.current.city &&
        gl.getZoom() >= 14 &&
        view.getWest() > 76.949 &&
        view.getEast() < 76.965 &&
        view.getSouth() > 8.502 &&
        view.getNorth() < 8.518
      )
        return
      gl.off('moveend', loadCity)
      ;(gl.getSource('city') as GeoJSONSource).setData('/map/city.geojson')
    }
    gl.on('dragstart', () => setOrbit(false))
    gl.on('zoom', () => setCompact(gl.getZoom() < 14.45))
    gl.on('load', () => {
      gl.addLayer(miniatureLayer(gl, () => latest.current))
      function positionLabels() {
        const element = gl.getContainer()
        const scale = 2 ** (gl.getZoom() - 16)
        element.classList.toggle('miniatures', gl.getZoom() >= 14.45)
        element.style.setProperty('--pin-offset', Math.min(180, Math.round(33 * scale)) + 'px')
      }
      gl.on('zoom', positionLabels)
      positionLabels()
      gl.on('click', ({ point, lngLat }) => {
        if (latest.current.picking) {
          pinStart({ lng: lngLat.lng, lat: lngLat.lat })
          return
        }
        if (gl.getZoom() < 14.45) return
        if (!latest.current.city) {
          for (const { id } of latest.current.places) {
            const site = sites[id]
            const center = gl.project(site)
            const meters = Math.hypot((lngLat.lng - site.lng) * 110100, (lngLat.lat - site.lat) * 110600)
            if (meters < site.span * 0.48 || point.dist(center) < 18) {
              setActiveAnimal(null)
              latest.current.onSelect(id)
              return
            }
          }
        }
        const hit = findZooExhibitNear(lngLat.lng, lngLat.lat)
        if (hit) {
          setNote('')
          setActiveAnimal(hit.audioId)
        }
      })
      gl.addSource('satellite-people', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      gl.addLayer({
        id: 'satellite-people-dots',
        type: 'circle',
        source: 'satellite-people',
        minzoom: 14.45,
        layout: { visibility: 'none' },
        paint: {
          'circle-radius': 4.5,
          'circle-color': ['get', 'color'],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 1.5,
        },
      })
      gl.addSource('spots', {
        type: 'geojson',
        data: buildAllSpotsGeoJSON([]),
        cluster: true,
        clusterRadius: 37,
        clusterMaxZoom: 15,
      })
      gl.addLayer({
        id: 'spot-dots',
        type: 'circle',
        source: 'spots',
        paint: {
          'circle-stroke-color': 'white',
          'circle-stroke-width': 2.5,
          'circle-radius': ['case', ['has', 'point_count'], 17, 10],
          'circle-color': [
            'match',
            ['get', 'level'],
            'Low',
            levels.Low,
            'Moderate',
            levels.Moderate,
            'High',
            levels.High,
            '#155c54',
          ],
        },
      })
      gl.addLayer({
        id: 'spots-text',
        type: 'symbol',
        source: 'spots',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-font': ['Arial Bold'],
          'text-size': 13,
          'text-allow-overlap': true,
          'text-padding': 16,
        },
        paint: { 'text-color': '#ffffff' },
      })
      gl.addLayer({
        id: 'spots-name',
        type: 'symbol',
        source: 'spots',
        minzoom: 10.45,
        filter: ['!', ['has', 'point_count']],
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Arial Bold'],
          'text-size': 12,
          'text-variable-anchor': ['top', 'bottom', 'right', 'left'],
          'text-radial-offset': 1.25,
          'text-padding': 6,
        },
        paint: { 'text-color': '#183d36', 'text-halo-width': 2, 'text-halo-color': 'white' },
      })
      gl.on('click', 'spot-dots', (e) => {
        if (latest.current.picking) return
        const f = e.features?.[0]
        if (!f || f.geometry.type !== 'Point') return
        if (f.properties.cluster)
          gl.easeTo({
            center: [f.geometry.coordinates[0], f.geometry.coordinates[1]],
            zoom: gl.getZoom() + 2,
          })
        else latest.current.onSelect(f.properties.id)
      })
      gl.on('mouseenter', 'spot-dots', () => {
        gl.getCanvas().style.cursor = 'pointer'
      })
      gl.on('mouseleave', 'spot-dots', () => {
        gl.getCanvas().style.cursor = ''
      })
      gl.on('moveend', loadCity)
      setMap(gl)
    })
    return () => {
      setMap(undefined)
      gl.remove()
    }
  }, [fallback])

  useEffect(() => {
    if (!map) return
    function reset() {
      if (!map) return
      map.resize()
      fit(map, city && !routing, latest.current.points, 0)
    }
    reset()
    let width = map.getContainer().clientWidth
    let height = map.getContainer().clientHeight
    const observer = new ResizeObserver(([entry]) => {
      const rect = entry.contentRect
      if (Math.round(rect.width) === width && Math.round(rect.height) === height) return
      width = Math.round(rect.width)
      height = Math.round(rect.height)
      reset()
    })
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map, city, targetKey, routing])
  useEffect(() => {
    if (!map || !focus || routing) return
    if (!city) {
      // After panning or zooming, bring the chosen stop back without hiding the rest of the loop.
      const { x, y } = map.project([focus.lng, focus.lat])
      const { clientWidth: w, clientHeight: h } = map.getContainer()
      if (x < 85 || x > w - 85 || y < Math.min(180, h * 0.5) || y > h - 40 || map.getZoom() < 14.45) {
        setOrbit(false)
        fit(map, false, latest.current.points)
      }
      return
    }
    setOrbit(false)
    const detailed = focus.lng > 76.949 && focus.lng < 76.965 && focus.lat > 8.502 && focus.lat < 8.518
    const isZoo = latest.current.selected === 'zoo'
    map.easeTo({
      center: [focus.lng, focus.lat],
      zoom: isZoo ? 16.5 : detailed ? 16 : 13.5,
      pitch: isZoo ? 38 : 0,
      duration: 550,
    })
  }, [map, focus, city, routing])
  useEffect(() => {
    if (!map) return
    map.setPaintProperty('spot-dots', 'circle-stroke-color', [
      'case',
      ['==', ['get', 'id'], selected],
      '#153e37',
      'white',
    ])
  }, [map, selected])
  useEffect(() => {
    if (!map) return
    ;(map.getSource('spots') as GeoJSONSource).setData(buildAllSpotsGeoJSON(city ? spots : []))
    map.triggerRepaint()
  }, [map, city, spots, places, park.grounds])
  useEffect(() => {
    if (!map) return
    if (satellite && !map.getSource('satellite')) {
      map.addSource('satellite', {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
      })
      map.addLayer({ id: 'satellite', type: 'raster', source: 'satellite' }, 'cityMonuments')
    }
    if (map.getLayer('satellite'))
      map.setLayoutProperty('satellite', 'visibility', satellite ? 'visible' : 'none')
    if (map.getLayer('cityMonuments'))
      map.setLayoutProperty('cityMonuments', 'visibility', satellite ? 'none' : 'visible')
    if (map.getLayer('satellite-people-dots'))
      map.setLayoutProperty('satellite-people-dots', 'visibility', satellite ? 'visible' : 'none')
    for (const id of baseIds) map.setLayoutProperty(id, 'visibility', satellite ? 'none' : 'visible')
    map.triggerRepaint()
    function offline() {
      setSatellite(false)
      setNote('Satellite imagery needs a connection. Showing the local map.')
    }
    if (satellite) window.addEventListener('offline', offline)
    return () => window.removeEventListener('offline', offline)
  }, [map, satellite])
  useEffect(() => {
    if (!map) return
    const source = map.getSource('satellite-people') as GeoJSONSource | undefined
    if (!source) return
    if (!satellite) {
      source.setData({ type: 'FeatureCollection', features: [] })
      return
    }
    const palette = ['#b94335', '#117464', '#374e8d', '#8b3860']
    const features = [
      ...(!city
        ? places.flatMap((p) =>
            groundPeoplePoints(p.id, park.grounds[p.id]).map((coordinates, i) => ({
              type: 'Feature' as const,
              properties: { color: palette[i % palette.length] },
              geometry: { type: 'Point' as const, coordinates },
            })),
          )
        : []),
      ...zooOverlay.crowd.map((person) => ({
        type: 'Feature' as const,
        properties: { color: person.color },
        geometry: { type: 'Point' as const, coordinates: [person.lng, person.lat] as [number, number] },
      })),
    ]
    source.setData({ type: 'FeatureCollection', features })
  }, [map, satellite, city, places, park.grounds, zooOverlay.crowd])
  useEffect(() => {
    if (!map || !orbit || viewerOpen) return
    let frame = 0,
      last = performance.now()
    function rotate(now: number) {
      if (map) {
        map.setBearing(map.getBearing() + Math.min(60, now - last) * 0.006)
        last = now
        frame = requestAnimationFrame(rotate)
      }
    }
    frame = requestAnimationFrame(rotate)
    return () => cancelAnimationFrame(frame)
  }, [map, orbit, viewerOpen])
  useEffect(() => {
    map?.triggerRepaint()
  }, [moving, map, viewerOpen, zooExhibitPercents, zooPercent])
  useEffect(() => {
    if (!tools) return
    const hide = (e: PointerEvent) => {
      if (!options.current?.contains(e.target as Node)) setTools(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTools(false)
    }
    document.addEventListener('pointerdown', hide)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', hide)
      document.removeEventListener('keydown', escape)
    }
  }, [tools])
  const walkPins = (project?: (x: number, y: number) => number[]) =>
    places.map((p) => {
      const active = p.id === selected
      const approach = entrances[p.id] ?? p
      const xy = project?.(approach.lng, approach.lat)
      return (
        <Pin key={p.id} point={approach} active={active} map={project ? undefined : map}>
          <button
            className={(project ? 'riq-svg-pin' : 'riq-marker-btn') + ' walk-pin ' + p.level}
            style={xy ? { left: xy[0], top: xy[1], zIndex: active ? 2 : 1 } : undefined}
            aria-label={
              p.name +
              ', ' +
              p.level +
              ' crowd, ' +
              p.occupancy +
              ' of ' +
              p.capacity +
              ', ' +
              p.waitMin +
              ' min wait'
            }
            aria-pressed={active}
            data-stop-id={p.id}
            onClick={() => onSelect(p.id)}
          >
            <span className="map-photo">
              <img src={'/map/' + p.id + '-hero.jpg'} alt="" />
              <b>{PLACE_META[p.id].order}</b>
            </span>
            <span className="pin-caption">
              {shortName[p.id]}
              <Users className="pin-crowd-icon" aria-hidden="true" />
              {p.occupancy}
            </span>
            <span className="pin-tip" />
          </button>
        </Pin>
      )
    })
  const zooEntrancePin = (project?: (lng: number, lat: number) => number[]) => {
    if (!zooSpot) return null
    const active = selected === 'zoo'
    const xy = project?.(zooSpot.lng, zooSpot.lat)
    return (
      <Pin point={zooSpot} active={active} map={project ? undefined : map}>
        <button
          className={'zoo-entrance-pin ' + zooSpot.syntheticLevel + (xy ? ' flat-zoo-entrance' : '')}
          style={xy ? { left: xy[0], top: xy[1] } : undefined}
          aria-label={`Zoo entrance, ${zooSpot.syntheticLevel} crowd, ${zooSpot.syntheticOccupancy} of ${zooSpot.capacity ?? 100}`}
          aria-pressed={active}
          onClick={() => onSelect('zoo')}
        >
          <PawPrint size={13} aria-hidden="true" />
          <span className="pin-caption">
            Zoo
            <Users className="pin-crowd-icon" aria-hidden="true" />
            {zooSpot.syntheticOccupancy}
          </span>
        </button>
      </Pin>
    )
  }
  return (
    <div className={'map-frame' + (compact && !fallback ? ' compact' : '') + (picking ? ' picking' : '')}>
      {fallback ? (
        <ExploreFallbackSvg
          city={city && !routing}
          onPick={picking ? pinStart : undefined}
          points={city && !routing ? overview : points}
          line={route?.line}
          location={route ? undefined : location}
        >
          {(project) =>
            routing || picking ? null : city ? (
              <CityPins spots={spots} selected={selected} project={project} onSelect={onSelect} />
            ) : (
              <>
                {places.flatMap(({ id }) => {
                  const site = sites[id],
                    a = (site.angle * Math.PI) / 180
                  return Array.from({ length: Math.min(100, park.grounds[id]) }, (_, i) => {
                    const [x, y] = lawnPoint(id, i)
                    const [left, top] = project(
                      site.lng + (x * Math.cos(a) - y * Math.sin(a)) / 110100,
                      site.lat - (y * Math.cos(a) + x * Math.sin(a)) / 110600,
                    )
                    return (
                      <i
                        key={id + i}
                        aria-hidden="true"
                        className="walk-figure"
                        style={{ left, top, background: ['#b94335', '#117464', '#374e8d', '#8b3860'][i % 4] }}
                      />
                    )
                  })
                })}
                {zooOverlay.animals.map((a) => {
                  const [left, top] = project(a.lng, a.lat)
                  return (
                    <button
                      type="button"
                      key={a.key}
                      aria-label={a.name + ' audio stop'}
                      title={a.name}
                      className="zoo-animal-dot"
                      style={{ left, top, background: a.color }}
                      onClick={() => setActiveAnimal(a.audioId)}
                    />
                  )
                })}
                {zooOverlay.crowd.map((c) => {
                  const [left, top] = project(c.lng, c.lat)
                  return (
                    <i
                      key={c.key}
                      aria-hidden="true"
                      className="walk-figure"
                      style={{ left, top, background: c.color }}
                    />
                  )
                })}
                {walkPins(project)}
                {zooEntrancePin(project)}
              </>
            )
          }
        </ExploreFallbackSvg>
      ) : (
        <div ref={container} className="riq-map-canvas" />
      )}
      {map && !fallback && route && <RouteOverlay map={map} line={route.line} />}
      {map && !fallback && !city && !routing && !picking && walkPins()}
      {map && !fallback && !city && !routing && !picking && zooEntrancePin()}
      {map && !fallback && location && !route && (
        <Pin map={map} point={location} active>
          <span className="you" title="Your location" />
        </Pin>
      )}
      {children}
      <dialog ref={locationDialog} aria-label="Walking directions" className="walking-dialog">
        <AudioSwitch />
        <WalkingDirections selected={selected} />
        <button
          className="btn"
          onClick={() => {
            locationDialog.current?.close()
            setPicking(true)
            setOrbit(false)
          }}
        >
          Pick start on map
        </button>
        <button
          className="btn primary"
          onClick={() => {
            locationDialog.current?.close()
            setOrbit(false)
            if (
              map &&
              location &&
              !route &&
              location.lng > 76.8 &&
              location.lng < 77.1 &&
              location.lat > 8.32 &&
              location.lat < 8.63
            )
              map.easeTo({ center: [location.lng, location.lat], zoom: 16 })
            else if (route) fitRoute()
          }}
        >
          {route ? 'Show route' : 'Done'}
        </button>
      </dialog>
      <div className="map-tools" role="group" aria-label="Map controls" ref={options}>
        <div className="map-buttons">
          <button
            aria-label="Set current location"
            title="Set current location"
            onClick={() => locationDialog.current?.showModal()}
          >
            <LocateFixed />
          </button>
        </div>
        {map && (
          <>
            <div className="map-buttons">
              <button
                aria-label="Map layers"
                title="Map layers"
                aria-expanded={tools}
                onClick={() => setTools(!tools)}
              >
                <Layers />
              </button>

              <button
                aria-label="Reset 3D map view"
                title="Fit all stops"
                onClick={() => {
                  setOrbit(false)
                  fit(map, city, points)
                }}
              >
                <Scan />
              </button>
            </div>
            <div className="map-buttons zoom-tools">
              <button aria-label="Zoom in" onClick={() => map.zoomIn()}>
                <Plus />
              </button>
              <button aria-label="Zoom out" onClick={() => map.zoomOut()}>
                <Minus />
              </button>
            </div>
            {tools && (
              <div className="layer-list">
                <button
                  aria-pressed={satellite}
                  aria-label={satellite ? 'Switch to street map' : 'Switch to Satellite view'}
                  onClick={() => {
                    setTools(false)
                    if (!navigator.onLine) {
                      setNote('Satellite imagery needs a connection.')
                      return
                    }
                    setNote('')
                    setSatellite(!satellite)
                  }}
                >
                  <Satellite />
                  Satellite
                </button>
                {!satellite && (!city || selected === 'zoo') && (
                  <button
                    aria-pressed={moving}
                    onClick={() => {
                      setMoving(!moving)
                      setTools(false)
                    }}
                  >
                    <Users />
                    {moving ? 'Pause visitors' : 'Animate visitors'}
                  </button>
                )}
                <button
                  aria-pressed={orbit}
                  onClick={() => {
                    setTools(false)
                    setOrbit(!orbit)
                    if (!orbit) {
                      const stop = places.find((p) => p.id === selected)
                      const center = stop && !city ? sites[stop.id] : map.getCenter()
                      map.jumpTo({
                        center,
                        pitch: 55,
                        zoom: city
                          ? Math.max(map.getZoom(), 17.8)
                          : 18.55 +
                            Math.min(
                              0,
                              Math.log2(
                                Math.min(
                                  map.getContainer().clientWidth / 570,
                                  map.getContainer().clientHeight / 530,
                                ),
                              ),
                            ),
                      })
                    }
                  }}
                >
                  <Orbit />
                  {orbit ? 'Stop 3D orbit' : 'Orbit 3D view'}
                </button>
                <button
                  onClick={() => {
                    setOrbit(false)
                    setTools(false)
                    map.easeTo({ bearing: 0, pitch: 0 })
                  }}
                >
                  <Compass />
                  Align north
                </button>
              </div>
            )}
          </>
        )}
        {webgl && !failed && (
          <div className="map-buttons">
            <button
              aria-label={flat ? 'Switch to 3D map view' : 'Switch to 2D SVG route view'}
              title={flat ? 'Interactive map' : 'Simple map'}
              onClick={() => {
                setTools(false)
                setSatellite(false)
                setOrbit(false)
                setFlat(!flat)
              }}
            >
              {flat ? '3D' : '2D'}
            </button>
          </div>
        )}
      </div>
      {!city && park.enabled && <ParkPanel park={park} />}
      {enabled &&
        activeAnimal &&
        !viewerOpen &&
        (() => {
          const stop = getZooAudioStop(activeAnimal)
          const idx = ZOO_AUDIO_STOPS.findIndex((s) => s.id === activeAnimal)
          const row = stop.exhibitIndex !== null ? zooRows[stop.exhibitIndex] : undefined
          const stepAnimal = (delta: number) => {
            const next = ZOO_AUDIO_STOPS[(idx + delta + ZOO_AUDIO_STOPS.length) % ZOO_AUDIO_STOPS.length]
            setActiveAnimal(next.id)
            const coords = zooHabitatCoords(next.id)
            if (coords && map) map.easeTo({ center: [coords.lng, coords.lat], duration: 380 })
          }
          return (
            <div className="zoo-audio-map-dock">
              <ZooAudioStop
                stop={stop}
                crowdSummary={
                  row ? `${row.count}/${row.capacity} visitors · ${row.percent}%` : 'Thiruvananthapuram Zoo'
                }
                onPrev={() => stepAnimal(-1)}
                onNext={() => stepAnimal(1)}
                onClose={() => setActiveAnimal(null)}
              />
            </div>
          )
        })()}
      {picking ? (
        <button className="route-summary" onClick={() => setPicking(false)}>
          Tap a starting point · Cancel
        </button>
      ) : route ? (
        <div className="route-summary">
          <button onClick={fitRoute} aria-label={'Fit walking route to ' + end.name}>
            <b>
              {Math.max(1, Math.ceil(route.meters / 75))} min · {route.meters} m
            </b>
            <small>To {end.name}</small>
          </button>
          <button
            aria-label={routing ? 'Show all stops' : 'Focus route'}
            onClick={() => showRoute(!overviewRoute)}
          >
            {routing ? <X size={17} /> : <Scan size={17} />}
          </button>
        </div>
      ) : (
        <div className="map-key">
          <b>
            <Users size={16} />
            Crowd
          </b>
          <span className="Low">Low</span>
          <span className="Moderate">Moderate</span>
          <span className="High">High</span>
        </div>
      )}
      {note && (
        <div className="map-note" role="status">
          {note}
          <button aria-label="Dismiss" onClick={() => setNote('')}>
            <X size={16} />
          </button>
        </div>
      )}
      <div className="map-credit">
        {!city && (
          <span>
            <a
              href="https://github.com/microsoft/GlobalMLBuildingFootprints"
              target="_blank"
              rel="noreferrer"
            >
              © Microsoft
            </a>{' '}
            ·{' '}
          </span>
        )}
        {satellite ? (
          'Esri · Maxar · Earthstar Geographics'
        ) : (
          <>
            <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
              OpenFreeMap
            </a>{' '}
            ·{' '}
            <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">
              © OpenMapTiles
            </a>
          </>
        )}{' '}
        ·{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap
        </a>
      </div>
    </div>
  )
}
const overview = [
  { lng: 76.87, lat: 8.59 },
  { lng: 77.02, lat: 8.35 },
]
