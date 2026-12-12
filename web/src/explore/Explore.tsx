import { useEffect, useMemo, useRef, useState } from 'react'
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  type GeoJSONSource,
  type StyleSpecification,
} from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  Clock,
  Compass,
  Headphones,
  Landmark,
  Layers,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Ticket,
  Trees,
  Users,
} from 'lucide-react'
import type { ExploreProps, Level, Place, StopId } from '../contracts'
import {
  CONTEXT_BLOCKS_GEOJSON,
  DEFAULT_WALK_ROUTE,
  INITIAL_CAMERA,
  NAPIER_PARTS_GEOJSON,
  PARK_ZONES_GEOJSON,
  PLACE_META,
  ROADS_GEOJSON,
  TREE_CANOPIES_GEOJSON,
  buildCrowdGeoJSON,
  crowdCountForLevel,
  getQuieterAlternative,
  isWebGLAvailable,
} from './data'
import { ExploreFallbackSvg } from './ExploreFallbackSvg'
import './Explore.css'

export interface ExtendedExploreProps extends ExploreProps {
  asOf?: string
  isStale?: boolean
  availableIds?: StopId[]
}

const LEVEL_COLORS: Record<Level, { fill: string; glow: string }> = {
  Low: { fill: '#4ce6a6', glow: 'rgba(76, 230, 166, 0.55)' },
  Moderate: { fill: '#ffca65', glow: 'rgba(255, 202, 101, 0.55)' },
  High: { fill: '#ff7892', glow: 'rgba(255, 120, 146, 0.62)' },
}

function createPersonSprite(level: Level): { width: number; height: number; data: Uint8Array } {
  const width = 44
  const height = 56
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const { fill, glow } = LEVEL_COLORS[level]

  ctx.clearRect(0, 0, width, height)

  // Soft neon ground aura
  const grad = ctx.createRadialGradient(22, 42, 2, 22, 42, 18)
  grad.addColorStop(0, glow)
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.ellipse(22, 43, 16, 9, 0, 0, Math.PI * 2)
  ctx.fill()

  // Dark outline for contrast over cream/terracotta/green layers
  ctx.fillStyle = '#070c1a'
  ctx.beginPath()
  ctx.arc(22, 15, 7.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(12.5, 22.5, 19, 22, 8)
  ctx.fill()

  // Luminous human silhouette head + torso
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(22, 15, 5.2, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(15, 30)
  ctx.quadraticCurveTo(15, 23.5, 22, 23.5)
  ctx.quadraticCurveTo(29, 23.5, 29, 30)
  ctx.lineTo(28.5, 42)
  ctx.quadraticCurveTo(22, 43.5, 15.5, 42)
  ctx.closePath()
  ctx.fill()

  const imgData = ctx.getImageData(0, 0, width, height)
  return { width, height, data: new Uint8Array(imgData.data) }
}

function createLocalMapStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'roamiq-trivandrum-dark',
    sources: {
      parks: { type: 'geojson', data: PARK_ZONES_GEOJSON },
      roads: { type: 'geojson', data: ROADS_GEOJSON },
      contextBlocks: { type: 'geojson', data: CONTEXT_BLOCKS_GEOJSON },
      treeCanopies: { type: 'geojson', data: TREE_CANOPIES_GEOJSON },
      napierParts: { type: 'geojson', data: NAPIER_PARTS_GEOJSON },
      walkRoute: { type: 'geojson', data: DEFAULT_WALK_ROUTE },
      crowds: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      {
        id: 'bg-navy',
        type: 'background',
        paint: { 'background-color': '#070c1a' },
      },
      {
        id: 'park-grounds',
        type: 'fill',
        source: 'parks',
        filter: ['==', ['get', 'kind'], 'park'],
        paint: { 'fill-color': '#0d2633', 'fill-opacity': 0.9 },
      },
      {
        id: 'park-lawn',
        type: 'fill',
        source: 'parks',
        filter: ['==', ['get', 'kind'], 'lawn'],
        paint: { 'fill-color': '#11373d', 'fill-opacity': 0.85 },
      },
      {
        id: 'park-water',
        type: 'fill',
        source: 'parks',
        filter: ['==', ['get', 'kind'], 'water'],
        paint: {
          'fill-color': '#0e3252',
          'fill-outline-color': '#22d3ee',
        },
      },
      {
        id: 'roads-glow',
        type: 'line',
        source: 'roads',
        filter: ['!=', ['get', 'tier'], 'footpath'],
        paint: {
          'line-color': '#121d38',
          'line-width': ['match', ['get', 'tier'], 'primary', 11, 7],
        },
      },
      {
        id: 'roads-center',
        type: 'line',
        source: 'roads',
        filter: ['!=', ['get', 'tier'], 'footpath'],
        paint: {
          'line-color': '#273f73',
          'line-width': ['match', ['get', 'tier'], 'primary', 2.6, 1.5],
          'line-opacity': 0.85,
        },
      },
      {
        id: 'park-footpaths',
        type: 'line',
        source: 'roads',
        filter: ['==', ['get', 'tier'], 'footpath'],
        paint: {
          'line-color': '#2c5b6e',
          'line-width': 1.5,
          'line-dasharray': [2, 2],
          'line-opacity': 0.75,
        },
      },
      {
        id: 'context-blocks-3d',
        type: 'fill-extrusion',
        source: 'contextBlocks',
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.88,
        },
      },
      {
        id: 'tree-canopies-3d',
        type: 'fill-extrusion',
        source: 'treeCanopies',
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-base': ['get', 'base'],
          'fill-extrusion-opacity': 0.92,
        },
      },
      {
        id: 'walk-route-halo',
        type: 'line',
        source: 'walkRoute',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#22d3ee',
          'line-width': 11,
          'line-opacity': 0.22,
          'line-blur': 4,
        },
      },
      {
        id: 'walk-route-dash',
        type: 'line',
        source: 'walkRoute',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#69def5',
          'line-width': 3.2,
          'line-dasharray': [2.2, 1.8],
          'line-opacity': 0.96,
        },
      },
      {
        id: 'napier-museum-3d',
        type: 'fill-extrusion',
        source: 'napierParts',
        paint: {
          'fill-extrusion-base': ['get', 'base'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-opacity': 0.97,
        },
      },
      {
        id: 'crowd-silhouettes',
        type: 'symbol',
        source: 'crowds',
        minzoom: 15.0,
        layout: {
          'icon-image': ['get', 'icon'],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 15.0, 0.42, 16.5, 0.56, 18.0, 0.72],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-anchor': 'bottom',
        },
        paint: {
          'icon-opacity': ['interpolate', ['linear'], ['zoom'], 15.0, 0, 15.4, 0.96],
        },
      },
    ],
  }
}

function getStopIcon(id: StopId) {
  if (id === 'napier') return Landmark
  if (id === 'gallery') return Palette
  return Trees
}

function getFitPadding() {
  if (typeof window !== 'undefined' && window.innerWidth >= 870) {
    return { top: 72, bottom: 56, left: 406, right: 78 }
  }
  const bottomPad =
    typeof window !== 'undefined' ? Math.min(310, Math.round(window.innerHeight * 0.42)) : 280
  return { top: 82, bottom: bottomPad, left: 76, right: 82 }
}

function shortStopLabel(place: Place): string {
  if (place.id === 'napier') return 'Napier Museum'
  if (place.id === 'gallery') return 'Art Gallery'
  return 'Kanakakkunnu'
}

export function Explore({
  places,
  onBook,
  onListen,
  asOf,
  isStale,
  availableIds,
}: ExtendedExploreProps) {
  const [selectedId, setSelectedId] = useState<StopId>(() => places[0]?.id ?? 'napier')
  const [webglSupported] = useState<boolean>(() => isWebGLAvailable())
  const [force2D, setForce2D] = useState<boolean>(false)
  const [mapFailed, setMapFailed] = useState<boolean>(false)
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )

  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const mapLoadedRef = useRef<boolean>(false)
  const markersRef = useRef<
    Map<StopId, { marker: Marker; pill: HTMLSpanElement; count: HTMLSpanElement; btn: HTMLButtonElement }>
  >(new Map())
  const routeLabelMarkerRef = useRef<Marker | null>(null)
  const placesRef = useRef<Place[]>(places)
  placesRef.current = places

  const showSvgFallback = !webglSupported || force2D || mapFailed

  const effectiveSelectedId = useMemo<StopId>(() => {
    if (places.some((p) => p.id === selectedId)) return selectedId
    return places[0]?.id ?? 'napier'
  }, [places, selectedId])

  const selectedPlace = useMemo(
    () => places.find((p) => p.id === effectiveSelectedId) ?? places[0],
    [places, effectiveSelectedId],
  )

  const quieter = useMemo(
    () => getQuieterAlternative(selectedPlace, places, availableIds),
    [selectedPlace, places, availableIds],
  )

  const staleData = useMemo(() => Boolean(isStale || !isOnline), [isOnline, isStale])

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const addPlaceMarkers = (map: MapLibreMap, list: Place[]) => {
    const markers = markersRef.current
    for (const p of list) {
      if (markers.has(p.id)) continue
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'riq-marker-btn'
      btn.dataset.stopId = p.id

      const pill = document.createElement('span')
      pill.className = `riq-marker-pill riq-marker-pill--${p.level}`
      const nameSpan = document.createElement('span')
      nameSpan.textContent = shortStopLabel(p)
      const count = document.createElement('span')
      count.className = `riq-marker-count riq-marker-count--${p.level}`
      count.textContent = `${p.occupancy}/${p.capacity}`

      pill.appendChild(nameSpan)
      pill.appendChild(count)
      btn.appendChild(pill)

      btn.addEventListener('click', () => {
        setSelectedId(p.id)
      })

      const markerOffset: [number, number] = p.id === 'napier' ? [0, -34] : [0, -24]
      const marker = new Marker({ element: btn, anchor: 'bottom', offset: markerOffset })
        .setLngLat([p.lng, p.lat])
        .addTo(map)

      markers.set(p.id, { marker, pill, count, btn })
    }
  }

  // Mount MapLibre GL JS once when WebGL & 3D mode are active
  useEffect(() => {
    if (showSvgFallback || !containerRef.current) return

    let disposed = false
    const container = containerRef.current
    const markers = markersRef.current
    let map: MapLibreMap

    try {
      map = new MapLibreMap({
        container,
        style: createLocalMapStyle(),
        center: INITIAL_CAMERA.center,
        zoom: INITIAL_CAMERA.zoom,
        pitch: INITIAL_CAMERA.pitch,
        bearing: INITIAL_CAMERA.bearing,
        attributionControl: false,
        dragRotate: true,
        touchPitch: true,
      })
    } catch {
      setMapFailed(true)
      return
    }

    mapRef.current = map
    mapLoadedRef.current = false

    map.on('error', (e: { error?: { message?: string } | unknown }) => {
      // Only switch to SVG fallback if WebGL / fatal canvas error happens
      const errObj = e?.error as { message?: string } | undefined
      if (errObj && /webgl|context/i.test(String(errObj.message ?? errObj))) {
        setMapFailed(true)
      }
    })

    map.on('load', () => {
      if (disposed) return
      mapLoadedRef.current = true

      // Register human silhouette sprites for Low / Moderate / High
      for (const lvl of ['Low', 'Moderate', 'High'] as const) {
        if (!map.hasImage(`person-${lvl}`)) {
          map.addImage(`person-${lvl}`, createPersonSprite(lvl), { pixelRatio: 2 })
        }
      }

      // Sync latest crowd data immediately
      const crowdSrc = map.getSource('crowds') as GeoJSONSource | undefined
      crowdSrc?.setData(buildCrowdGeoJSON(placesRef.current))

      // Attempt to enrich route from /map/walk.geojson if reachable (keeps offline instant fallback)
      fetch('/map/walk.geojson')
        .then((res) => (res.ok ? res.json() : null))
        .then((geo) => {
          if (disposed || !geo || !Array.isArray(geo.features)) return
          const routeFeatures = geo.features.filter(
            (f: GeoJSON.Feature) => f.geometry?.type === 'LineString',
          )
          if (routeFeatures.length > 0) {
            const routeSrc = map.getSource('walkRoute') as GeoJSONSource | undefined
            routeSrc?.setData({ type: 'FeatureCollection', features: routeFeatures })
          }
        })
        .catch(() => {
          // Local DEFAULT_WALK_ROUTE stays active offline
        })

      // Fit all three anchors on first load with padding for sheet
      const bounds = new LngLatBounds()
      for (const p of placesRef.current) {
        bounds.extend([p.lng, p.lat])
      }
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, {
          padding: getFitPadding(),
          pitch: INITIAL_CAMERA.pitch,
          bearing: INITIAL_CAMERA.bearing,
          maxZoom: 16.5,
          duration: 0,
        })
      }

      // Route label marker ("Illustrative walk")
      const labelEl = document.createElement('div')
      labelEl.className = 'riq-chip riq-chip--cyan'
      labelEl.style.fontSize = '11px'
      labelEl.style.padding = '4px 10px'
      labelEl.textContent = 'Illustrative walk'
      routeLabelMarkerRef.current = new Marker({ element: labelEl, anchor: 'center' })
        .setLngLat([76.95655, 8.50948])
        .addTo(map)

      // Interactive landmark pin markers above extrusion layer
      addPlaceMarkers(map, placesRef.current)
    })

    return () => {
      disposed = true
      mapLoadedRef.current = false
      routeLabelMarkerRef.current?.remove()
      routeLabelMarkerRef.current = null
      for (const entry of markers.values()) {
        entry.marker.remove()
      }
      markers.clear()
      map.remove()
      mapRef.current = null
    }
  }, [showSvgFallback])

  // Sync live crowd density & marker badges WITHOUT resetting camera
  useEffect(() => {
    const map = mapRef.current
    if (map && mapLoadedRef.current) {
      const hadNoMarkers = markersRef.current.size === 0
      addPlaceMarkers(map, places)
      if (hadNoMarkers && places.length > 0) {
        const bounds = new LngLatBounds()
        for (const p of places) bounds.extend([p.lng, p.lat])
        if (!bounds.isEmpty()) {
          map.fitBounds(bounds, {
            padding: getFitPadding(),
            pitch: INITIAL_CAMERA.pitch,
            bearing: INITIAL_CAMERA.bearing,
            maxZoom: 16.5,
            duration: 0,
          })
        }
      }
      const crowdSrc = map.getSource('crowds') as GeoJSONSource | undefined
      crowdSrc?.setData(buildCrowdGeoJSON(places))
    }

    for (const p of places) {
      const entry = markersRef.current.get(p.id)
      if (!entry) continue
      const isSelected = p.id === effectiveSelectedId
      entry.pill.className = `riq-marker-pill riq-marker-pill--${p.level}${
        isSelected ? ' riq-marker-pill--selected' : ''
      }`
      entry.count.className = `riq-marker-count riq-marker-count--${p.level}`
      entry.count.textContent = `${p.occupancy}/${p.capacity}`
      entry.btn.setAttribute('aria-pressed', String(isSelected))
      entry.btn.setAttribute(
        'aria-label',
        `${p.name}, ${p.level} crowd, ${p.occupancy} of ${p.capacity}, wait ${p.waitMin} minutes`,
      )
    }
  }, [places, effectiveSelectedId])

  const handleSelectStop = (id: StopId, panMap = false) => {
    setSelectedId(id)
    if (panMap && mapRef.current && mapLoadedRef.current) {
      const target = places.find((p) => p.id === id)
      if (target) {
        mapRef.current.easeTo({
          center: [target.lng, target.lat],
          duration: 500,
        })
      }
    }
  }

  const handleResetView = () => {
    const map = mapRef.current
    if (!map) return
    const bounds = new LngLatBounds()
    for (const p of places) bounds.extend([p.lng, p.lat])
    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, {
        padding: getFitPadding(),
        pitch: INITIAL_CAMERA.pitch,
        bearing: INITIAL_CAMERA.bearing,
        maxZoom: 16.5,
        duration: 550,
      })
    }
  }

  const meta = selectedPlace ? PLACE_META[selectedPlace.id] : PLACE_META.napier
  const StopIcon = selectedPlace ? getStopIcon(selectedPlace.id) : Landmark
  const silhouetteCount = selectedPlace ? crowdCountForLevel(selectedPlace.level) : 3

  return (
    <section className="riq-explore" aria-label="Trivandrum Heritage Walk Crowd Map">
      {showSvgFallback ? (
        <ExploreFallbackSvg
          places={places}
          selectedId={effectiveSelectedId}
          onSelect={(id) => handleSelectStop(id, false)}
        />
      ) : (
        <div ref={containerRef} className="riq-map-canvas" />
      )}

      {/* Top HUD Pills (only shown when stale or 2D fallback active; host owns main demo notice) */}
      {(staleData || showSvgFallback) && (
        <div className="riq-top-hud">
          <div className="riq-pill-group">
            {staleData && (
              <span
                className="riq-chip riq-chip--stale"
                role="status"
                title={asOf ? `Snapshot as of ${asOf}` : undefined}
              >
                Last known crowd levels
              </span>
            )}
          </div>
          {showSvgFallback && (
            <span className="riq-chip riq-chip--cyan">2D Offline Walk View</span>
          )}
        </div>
      )}

      {/* Right Floating Map Controls */}
      <div className="riq-controls" role="toolbar" aria-label="Map controls">
        {!showSvgFallback && (
          <>
            <button
              type="button"
              className="riq-ctrl-btn"
              aria-label="Zoom in"
              title="Zoom in"
              onClick={() => mapRef.current?.zoomIn({ duration: 250 })}
            >
              <Plus size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="riq-ctrl-btn"
              aria-label="Zoom out"
              title="Zoom out"
              onClick={() => mapRef.current?.zoomOut({ duration: 250 })}
            >
              <Minus size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="riq-ctrl-btn"
              aria-label="Rotate map north"
              title="Align north"
              onClick={() => mapRef.current?.easeTo({ bearing: 0, duration: 350 })}
            >
              <Compass size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="riq-ctrl-btn"
              aria-label="Reset 3D map view"
              title="Reset 3D view"
              onClick={handleResetView}
            >
              <RotateCcw size={18} aria-hidden="true" />
            </button>
          </>
        )}
        {webglSupported && (
          <button
            type="button"
            className={`riq-ctrl-btn ${force2D ? 'riq-ctrl-btn--active' : ''}`}
            aria-label={force2D ? 'Switch to 3D map view' : 'Switch to 2D SVG route view'}
            title={force2D ? '3D Map' : '2D Route Fallback'}
            aria-pressed={force2D}
            onClick={() => setForce2D((v) => !v)}
          >
            <Layers size={18} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Desktop Attribution Pill */}
      <div className="riq-map-footer">
        <span>Illustrative walk · Stylized 3D model</span>
        <span>·</span>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap contributors
        </a>
      </div>

      {/* Responsive Attraction Card Sheet */}
      {selectedPlace && (
        <aside className="riq-sheet" aria-label="Selected landmark details">
          <div className="riq-sheet-handle" aria-hidden="true" />

          {/* Quick Stop Switcher */}
          <div className="riq-stop-tabs" role="tablist" aria-label="Walk stops">
            {places.map((p) => {
              const active = p.id === selectedPlace.id
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`riq-stop-tab ${active ? 'riq-stop-tab--active' : ''}`}
                  onClick={() => handleSelectStop(p.id, true)}
                >
                  {shortStopLabel(p)}
                </button>
              )
            })}
          </div>

          <div className="riq-card-main">
            <div className="riq-thumb-wrap">
              <img src={meta.imageUrl} alt={selectedPlace.name} className="riq-thumb-img" />
            </div>
            <div className="riq-card-info">
              <h2 className="riq-card-title">
                <StopIcon size={15} style={{ verticalAlign: '-2px', marginRight: 5, color: '#69def5' }} aria-hidden="true" />
                {selectedPlace.name}
              </h2>
              <div className="riq-stats-row">
                <span className={`riq-crowd-badge riq-crowd-badge--${selectedPlace.level}`}>
                  <Users size={12} aria-hidden="true" />
                  {selectedPlace.level} · {selectedPlace.occupancy}/{selectedPlace.capacity}
                </span>
                <span className="riq-wait-stat">
                  <Clock size={12} aria-hidden="true" />
                  ~{selectedPlace.waitMin}m wait · {silhouetteCount} dots
                </span>
              </div>
            </div>
          </div>

          {/* Rule-based Quieter Alternative */}
          {quieter && (
            <button
              type="button"
              className="riq-quieter-box"
              onClick={() => handleSelectStop(quieter.place.id, true)}
            >
              <div>
                <div className="riq-quieter-tag">Quieter nearby</div>
                <div className="riq-quieter-name">
                  {quieter.place.name} · {quieter.place.occupancy}/{quieter.place.capacity} ({quieter.place.level})
                </div>
                <div className="riq-quieter-reason">{quieter.reason}</div>
              </div>
              <span className="riq-chip riq-chip--cyan" style={{ flexShrink: 0 }}>
                Switch
              </span>
            </button>
          )}

          {/* Primary Actions */}
          <div className={`riq-actions ${selectedPlace.bookable ? '' : 'riq-actions--single'}`}>
            {selectedPlace.bookable && (
              <button
                type="button"
                className="riq-btn-primary"
                onClick={() => onBook(selectedPlace.id)}
              >
                <Ticket size={16} aria-hidden="true" />
                Book Timed Entry
              </button>
            )}
            <button
              type="button"
              className="riq-btn-secondary"
              onClick={() => onListen(selectedPlace.id)}
            >
              <Headphones size={16} aria-hidden="true" />
              Listen to Audio Guide
            </button>
          </div>

          <div className="riq-sheet-meta">
            <span>{selectedPlace.bookable ? meta.era : 'Walk & audio only · No entry ticket'}</span>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              © OSM contributors
            </a>
          </div>
        </aside>
      )}
    </section>
  )
}

export default Explore
