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
  Box,
  Building2,
  Clock,
  Compass,
  Globe2,
  Headphones,
  Landmark,
  Layers,
  LocateFixed,
  MapPin,
  Minus,
  Orbit,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Satellite,
  Search,
  Ticket,
  Trees,
  Users,
} from 'lucide-react'
import type { CrowdRecord, ExploreProps, Level, Place, StopId } from '../contracts'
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
import {
  CITY_MONUMENTS_3D_GEOJSON,
  TRIVANDRUM_SPOTS,
  buildAllSpotsGeoJSON,
  type SpotCategory,
  type TrivandrumSpot,
} from './trivandrumSpots'
import { ExploreFallbackSvg } from './ExploreFallbackSvg'
import { Monument3DViewer } from './Monument3DViewer'
import './Explore.css'

export interface ExtendedExploreProps extends ExploreProps {
  asOf?: string
  isStale?: boolean
  availableIds?: StopId[]
}

const LEVEL_COLORS: Record<Level, { fill: string; glow: string }> = {
  Low: { fill: '#4ce6a6', glow: 'rgba(76, 230, 166, 0.72)' },
  Moderate: { fill: '#ffca65', glow: 'rgba(255, 202, 101, 0.72)' },
  High: { fill: '#ff5d8f', glow: 'rgba(255, 93, 143, 0.82)' },
}

const SPOT_CATEGORIES: ReadonlyArray<'All' | SpotCategory> = [
  'All',
  'Museum Walk',
  'Heritage',
  'Museums & Science',
  'Coast & Lakes',
  'Sacred',
]

function createPersonSprite(level: Level): { width: number; height: number; data: Uint8Array } {
  const width = 52
  const height = 68
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  const { fill, glow } = LEVEL_COLORS[level]

  ctx.clearRect(0, 0, width, height)

  const grad = ctx.createRadialGradient(26, 52, 2, 26, 52, 22)
  grad.addColorStop(0, glow)
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.ellipse(26, 53, 19, 10, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = 'rgba(7, 12, 26, 0.85)'
  ctx.beginPath()
  ctx.arc(26, 17, 8.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(15, 26, 22, 27, 9)
  ctx.fill()

  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(26, 17, 6.2, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(17.5, 34)
  ctx.quadraticCurveTo(17.5, 26.5, 26, 26.5)
  ctx.quadraticCurveTo(34.5, 26.5, 34.5, 34)
  ctx.lineTo(33.5, 49)
  ctx.quadraticCurveTo(26, 51, 18.5, 49)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)'
  ctx.beginPath()
  ctx.arc(24.5, 15.5, 2.2, 0, Math.PI * 2)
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
      cityMonuments: { type: 'geojson', data: CITY_MONUMENTS_3D_GEOJSON },
      citySpots: { type: 'geojson', data: buildAllSpotsGeoJSON() },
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
          'fill-opacity': 0.85,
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
          'line-width': 14,
          'line-opacity': 0.34,
          'line-blur': 6,
        },
      },
      {
        id: 'walk-route-dash',
        type: 'line',
        source: 'walkRoute',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#7ef3ff',
          'line-width': 3.6,
          'line-dasharray': [2.2, 1.6],
          'line-opacity': 0.98,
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
        id: 'city-monuments-3d',
        type: 'fill-extrusion',
        source: 'cityMonuments',
        paint: {
          'fill-extrusion-base': ['get', 'base'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-opacity': 0.97,
        },
      },
      {
        id: 'city-spots-glow',
        type: 'circle',
        source: 'citySpots',
        filter: ['!', ['get', 'isCore']],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 7, 15, 10],
          'circle-color': [
            'match',
            ['get', 'level'],
            'Low',
            'rgba(76, 230, 166, 0.28)',
            'Moderate',
            'rgba(255, 202, 101, 0.28)',
            'rgba(255, 120, 146, 0.30)',
          ],
          'circle-stroke-width': 1.5,
          'circle-stroke-color': [
            'match',
            ['get', 'level'],
            'Low',
            '#4ce6a6',
            'Moderate',
            '#ffca65',
            '#ff7892',
          ],
        },
      },
      {
        id: 'city-spots-dot',
        type: 'circle',
        source: 'citySpots',
        filter: ['!', ['get', 'isCore']],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3.5, 15, 5],
          'circle-color': [
            'match',
            ['get', 'level'],
            'Low',
            '#4ce6a6',
            'Moderate',
            '#ffca65',
            '#ff7892',
          ],
        },
      },
      {
        id: 'crowd-silhouettes',
        type: 'symbol',
        source: 'crowds',
        minzoom: 13.4,
        layout: {
          'icon-image': ['get', 'icon'],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 13.4, 0.5, 15.5, 0.72, 17.5, 0.96],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-anchor': 'bottom',
        },
        paint: {
          'icon-opacity': ['interpolate', ['linear'], ['zoom'], 13.4, 0, 14.0, 0.98],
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
    return { top: 104, bottom: 52, left: 410, right: 78 }
  }
  const bottomPad =
    typeof window !== 'undefined' ? Math.min(368, Math.round(window.innerHeight * 0.47)) : 340
  return { top: 108, bottom: bottomPad, left: 68, right: 94 }
}

function approxKm(lng1: number, lat1: number, lng2: number, lat2: number) {
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLng = (lng2 - lng1) * rad
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function shortStopLabel(place: Place): string {
  if (place.id === 'napier') return 'Napier Museum'
  if (place.id === 'gallery') return 'Art Gallery'
  return 'Kanakakkunnu'
}

function sourceLabel(rec?: { source?: string; confidence?: number; estimated?: boolean }): {
  text: string
  tone: 'measured' | 'estimated' | 'simulated'
} {
  const src = rec?.source ?? 'simulation'
  const pct = rec?.confidence !== undefined ? ` · ${Math.round(rec.confidence * 100)}%` : ''
  if (src === 'qr_scan' && rec?.estimated === false) {
    return { text: `Measured · QR gate${pct}`, tone: 'measured' }
  }
  if (src === 'computer_vision') {
    return { text: `Estimated · YOLO CV${pct}`, tone: 'estimated' }
  }
  if (src === 'geofencing') {
    return { text: `Estimated · GPS geofence${pct}`, tone: 'estimated' }
  }
  if (src === 'prediction') {
    return { text: `Forecast · Random Forest${pct}`, tone: 'estimated' }
  }
  return { text: 'Simulated baseline', tone: 'simulated' }
}

function levelForRatio(occ: number, cap = 100): Level {
  const ratio = occ / Math.max(1, cap)
  if (ratio < 0.4) return 'Low'
  if (ratio < 0.75) return 'Moderate'
  return 'High'
}

export function Explore({
  places,
  onBook,
  onListen,
  asOf,
  isStale,
  availableIds,
  crowdRecords,
  onGeofencePing,
}: ExtendedExploreProps) {
  const [scope, setScope] = useState<'walk' | 'city'>('walk')
  const [category, setCategory] = useState<'All' | SpotCategory>('All')
  const [selectedId, setSelectedId] = useState<StopId>(() => places[0]?.id ?? 'napier')
  const [selectedCitySpotId, setSelectedCitySpotId] = useState<string>('napier')
  const [satelliteOn, setSatelliteOn] = useState<boolean>(false)
  const [satelliteNotice, setSatelliteNotice] = useState<string>('')
  const [orbitOn, setOrbitOn] = useState<boolean>(false)
  const [show3DModal, setShow3DModal] = useState<boolean>(false)
  const [modalTab, setModalTab] = useState<'3d' | 'inside'>('3d')
  const [query, setQuery] = useState<string>('')
  const [geoState, setGeoState] = useState<{ optIn: boolean; busy: boolean; note: string }>({
    optIn: false,
    busy: false,
    note: '',
  })
  const [userLoc, setUserLoc] = useState<{ lng: number; lat: number; accuracy: number } | null>(null)
  const [locNote, setLocNote] = useState<string>('')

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
  const cityMarkersRef = useRef<Map<string, Marker>>(new Map())
  const routeLabelMarkerRef = useRef<Marker | null>(null)
  const userMarkerRef = useRef<Marker | null>(null)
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

  const crowdByPlace = useMemo(() => {
    const map = new Map<string, CrowdRecord>()
    for (const r of crowdRecords ?? []) map.set(r.placeId, r)
    return map
  }, [crowdRecords])

  const liveCitySpots = useMemo(() => {
    return TRIVANDRUM_SPOTS.map((spot) => {
      const live = crowdByPlace.get(spot.id)
      if (!live) return spot
      return {
        ...spot,
        syntheticOccupancy: live.count,
        syntheticLevel: levelForRatio(live.count, live.capacity),
      }
    })
  }, [crowdByPlace])

  const filteredCitySpots = useMemo(() => {
    const q = query.trim().toLowerCase()
    return liveCitySpots.filter((s) => {
      const catOk = category === 'All' || s.category === category
      const qOk = !q || s.name.toLowerCase().includes(q) || s.area.toLowerCase().includes(q)
      return catOk && qOk
    })
  }, [category, liveCitySpots, query])

  const searchMatches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return liveCitySpots
      .filter((s) => s.name.toLowerCase().includes(q) || s.area.toLowerCase().includes(q))
      .slice(0, 5)
  }, [liveCitySpots, query])

  const activeCitySpot = useMemo<TrivandrumSpot>(() => {
    const found = liveCitySpots.find((s) => s.id === selectedCitySpotId)
    if (found) return found
    return liveCitySpots[0]
  }, [selectedCitySpotId, liveCitySpots])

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

      const drop = document.createElement('span')
      drop.className = `riq-marker-drop riq-marker-drop--${p.level}`

      pill.appendChild(nameSpan)
      pill.appendChild(count)
      btn.appendChild(pill)
      btn.appendChild(drop)

      btn.addEventListener('click', () => {
        setSelectedId(p.id)
        setSelectedCitySpotId(p.id)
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
    const cityMarkers = cityMarkersRef.current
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

    map.on('dragstart', () => setOrbitOn(false))

    map.on('error', (e: { error?: { message?: string } | unknown; sourceId?: string }) => {
      const errObj = e?.error as { message?: string } | undefined
      if (e?.sourceId === 'satellite-raster') {
        setSatelliteNotice('Satellite offline · showing local 3D map')
        return
      }
      if (errObj && /webgl|context/i.test(String(errObj.message ?? errObj))) {
        setMapFailed(true)
      }
    })

    map.on('load', () => {
      if (disposed) return
      mapLoadedRef.current = true

      for (const lvl of ['Low', 'Moderate', 'High'] as const) {
        if (!map.hasImage(`person-${lvl}`)) {
          map.addImage(`person-${lvl}`, createPersonSprite(lvl), { pixelRatio: 2 })
        }
      }

      const crowdSrc = map.getSource('crowds') as GeoJSONSource | undefined
      crowdSrc?.setData(buildCrowdGeoJSON(placesRef.current))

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
        .catch(() => {})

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

      const labelEl = document.createElement('div')
      labelEl.className = 'riq-chip riq-chip--cyan'
      labelEl.style.fontSize = '11px'
      labelEl.style.padding = '4px 10px'
      labelEl.textContent = 'Illustrative walk'
      routeLabelMarkerRef.current = new Marker({ element: labelEl, anchor: 'center' })
        .setLngLat([76.95655, 8.50948])
        .addTo(map)

      const startEl = document.createElement('div')
      startEl.className = 'riq-start-marker'
      startEl.innerHTML = '<span class="riq-start-dot"></span><span class="riq-start-label">Walk start</span>'
      new Marker({ element: startEl, anchor: 'center' }).setLngLat([76.95515, 8.50855]).addTo(map)

      addPlaceMarkers(map, placesRef.current)

      // Click handler on city-wide dots
      map.on('click', 'city-spots-glow', (ev) => {
        const feat = ev.features?.[0]
        const id = feat?.properties?.id as string | undefined
        if (!id) return
        const found = TRIVANDRUM_SPOTS.find((s) => s.id === id)
        if (!found) return
        setScope('city')
        setSelectedCitySpotId(found.id)
        if (found.coreStopId) setSelectedId(found.coreStopId)
        map.easeTo({ center: [found.lng, found.lat], zoom: Math.max(map.getZoom(), 15.6), pitch: 55, duration: 600 })
      })

      map.on('mouseenter', 'city-spots-glow', () => {
        map.getCanvas().style.cursor = 'pointer'
      })
      map.on('mouseleave', 'city-spots-glow', () => {
        map.getCanvas().style.cursor = ''
      })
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
      for (const cm of cityMarkers.values()) {
        cm.remove()
      }
      cityMarkers.clear()
      userMarkerRef.current?.remove()
      userMarkerRef.current = null
      map.remove()
      mapRef.current = null
    }
  }, [showSvgFallback])

  // Sync live crowd density & core marker badges WITHOUT resetting camera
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

  useEffect(() => {
    if (userLoc) {
      const map = mapRef.current
      if (map && mapLoadedRef.current) {
        if (!userMarkerRef.current) {
          const el = document.createElement('div')
          el.className = 'riq-here-marker'
          el.innerHTML = '<span class="riq-here-dot"></span><span class="riq-here-label">You</span>'
          userMarkerRef.current = new Marker({ element: el, anchor: 'center' })
            .setLngLat([userLoc.lng, userLoc.lat])
            .addTo(map)
        } else {
          userMarkerRef.current.setLngLat([userLoc.lng, userLoc.lat])
        }
      }
    }
  }, [userLoc])

  function locateMe(recenter: boolean) {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocNote('Browser geolocation unavailable')
      return
    }
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setLocNote('Live GPS needs HTTPS (https://...:4443) or localhost')
      return
    }
    if (recenter) setLocNote('Finding GPS…')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { longitude: lng, latitude: lat, accuracy } = pos.coords
        setUserLoc({ lng, lat, accuracy })
        const distKm = approxKm(lng, lat, INITIAL_CAMERA.center[0], INITIAL_CAMERA.center[1])
        if (recenter) {
          if (distKm <= 35 && mapRef.current && mapLoadedRef.current) {
            setOrbitOn(false)
            mapRef.current.easeTo({ center: [lng, lat], zoom: Math.max(mapRef.current.getZoom(), 16.2), duration: 700 })
            setLocNote(`Live GPS · ±${Math.round(accuracy)}m`)
          } else {
            setLocNote(`Your GPS is ${Math.round(distKm)} km from Trivandrum Museum Quarter`)
          }
        }
      },
      (err) => {
        if (recenter) {
          setLocNote(
            err.code === err.PERMISSION_DENIED
              ? 'Location permission denied'
              : 'Could not read GPS location',
          )
        }
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 15000 },
    )
  }

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return
    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((res) => {
        if (res.state === 'granted') locateMe(false)
      })
      .catch(() => {})
  }, [])

  // Manage Esri World Imagery Satellite Layer + Hide schematic context overlays on real aerial imagery
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapLoadedRef.current) return

    const schematicLayers = [
      'park-grounds',
      'park-lawn',
      'park-water',
      'roads-glow',
      'roads-center',
      'park-footpaths',
      'context-blocks-3d',
      'tree-canopies-3d',
    ]

    if (satelliteOn) {
      if (!isOnline) {
        setSatelliteNotice('Offline · satellite imagery needs connection')
      } else {
        setSatelliteNotice('')
      }
      if (!map.getSource('satellite-raster')) {
        map.addSource('satellite-raster', {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          maxzoom: 19,
          attribution: 'Tiles © Esri — Maxar, Earthstar Geographics',
        })
        map.addLayer(
          {
            id: 'satellite-imagery',
            type: 'raster',
            source: 'satellite-raster',
            paint: { 'raster-opacity': 0.98 },
          },
          'park-grounds',
        )
      } else {
        map.setLayoutProperty('satellite-imagery', 'visibility', 'visible')
      }
      for (const lid of schematicLayers) {
        if (map.getLayer(lid)) map.setLayoutProperty(lid, 'visibility', 'none')
      }
    } else {
      setSatelliteNotice('')
      if (map.getLayer('satellite-imagery')) {
        map.setLayoutProperty('satellite-imagery', 'visibility', 'none')
      }
      for (const lid of schematicLayers) {
        if (map.getLayer(lid)) map.setLayoutProperty(lid, 'visibility', 'visible')
      }
    }
  }, [satelliteOn, isOnline])

  // Manage All-Trivandrum city markers when scope === 'city'
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapLoadedRef.current) return

    // Update citySpots GeoJSON filter
    const spotSrc = map.getSource('citySpots') as GeoJSONSource | undefined
    spotSrc?.setData(buildAllSpotsGeoJSON(filteredCitySpots))

    // Remove previous city markers cleanly
    for (const m of cityMarkersRef.current.values()) {
      m.remove()
    }
    cityMarkersRef.current.clear()

    if (scope !== 'city') return

    for (const spot of filteredCitySpots) {
      if (spot.coreStopId) continue // core 3 stops already have .riq-marker-btn
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'riq-city-pin'
      const active = spot.id === selectedCitySpotId
      btn.innerHTML = `<span class="riq-city-pill ${active ? 'riq-city-pill--active' : ''}">${spot.name}</span>`
      btn.addEventListener('click', () => {
        setSelectedCitySpotId(spot.id)
        map.easeTo({
          center: [spot.lng, spot.lat],
          zoom: Math.max(map.getZoom(), 15.8),
          pitch: 55,
          duration: 600,
        })
      })

      const marker = new Marker({ element: btn, anchor: 'bottom', offset: [0, -10] })
        .setLngLat([spot.lng, spot.lat])
        .addTo(map)
      cityMarkersRef.current.set(spot.id, marker)
    }

    const updateCityLabelVisibility = () => {
      const z = map.getZoom()
      const spreadIds = new Set([
        selectedCitySpotId,
        'technopark',
        'vssc-thumba',
        'veli',
        'kowdiar',
        'padmanabhaswamy',
        'shankumugham',
        'vellayani',
        'vizhinjam-lighthouse',
      ])
      for (const [id, m] of cityMarkersRef.current.entries()) {
        const el = m.getElement()
        el.style.display = z >= 14.0 || spreadIds.has(id) ? '' : 'none'
      }
    }

    updateCityLabelVisibility()
    map.on('zoom', updateCityLabelVisibility)
    return () => {
      map.off('zoom', updateCityLabelVisibility)
    }
  }, [scope, filteredCitySpots, selectedCitySpotId])

  // Continuous smooth 3D orbital turntable around current view
  useEffect(() => {
    if (!orbitOn || showSvgFallback) return
    let rafId = 0
    const spin = () => {
      const map = mapRef.current
      if (map && mapLoadedRef.current) {
        map.setBearing((map.getBearing() + 0.25) % 360)
      }
      rafId = requestAnimationFrame(spin)
    }
    rafId = requestAnimationFrame(spin)
    return () => cancelAnimationFrame(rafId)
  }, [orbitOn, showSvgFallback])

  const handleSelectStop = (id: StopId, panMap = false) => {
    setSelectedId(id)
    setSelectedCitySpotId(id)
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

  const handleSwitchScope = (nextScope: 'walk' | 'city') => {
    setScope(nextScope)
    setShow3DModal(false)
    const map = mapRef.current
    if (!map || !mapLoadedRef.current) return

    const bounds = new LngLatBounds()
    if (nextScope === 'walk') {
      for (const p of places) bounds.extend([p.lng, p.lat])
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, {
          padding: getFitPadding(),
          pitch: INITIAL_CAMERA.pitch,
          bearing: INITIAL_CAMERA.bearing,
          maxZoom: 16.5,
          duration: 750,
        })
      }
    } else {
      for (const s of filteredCitySpots) bounds.extend([s.lng, s.lat])
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, {
          padding: getFitPadding(),
          pitch: 46,
          bearing: -12,
          maxZoom: 14.5,
          duration: 850,
        })
      }
    }
  }

  const handleSelectCitySpot = (spot: TrivandrumSpot) => {
    setSelectedCitySpotId(spot.id)
    if (spot.coreStopId) {
      setSelectedId(spot.coreStopId)
    }
    if (mapRef.current && mapLoadedRef.current) {
      mapRef.current.easeTo({
        center: [spot.lng, spot.lat],
        zoom: spot.elevationM >= 25 ? 16.4 : 15.6,
        pitch: 56,
        duration: 700,
      })
    }
  }

  const handleResetView = () => {
    setOrbitOn(false)
    handleSwitchScope(scope)
  }

  const meta = selectedPlace ? PLACE_META[selectedPlace.id] : PLACE_META.napier
  const StopIcon = selectedPlace ? getStopIcon(selectedPlace.id) : Landmark
  const silhouetteCount = selectedPlace ? crowdCountForLevel(selectedPlace.level) : 3
  const selectedCrowd = selectedPlace ? crowdByPlace.get(selectedPlace.id) ?? selectedPlace : undefined
  const selectedSource = sourceLabel(selectedCrowd)
  const activeCitySource = sourceLabel(crowdByPlace.get(activeCitySpot.id))
  const current3DSpot =
    scope === 'city'
      ? activeCitySpot
      : liveCitySpots.find((s) => s.id === (selectedPlace?.id ?? 'napier')) ?? liveCitySpots[0]

  const toggleGeofenceOptIn = async (placeId: string, fallbackLng: number, fallbackLat: number) => {
    if (!onGeofencePing || geoState.busy) return
    const nextOptIn = !geoState.optIn
    setGeoState({ optIn: geoState.optIn, busy: true, note: '' })
    let lng = fallbackLng
    let lat = fallbackLat
    if (nextOptIn && typeof navigator !== 'undefined' && navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 2000 }),
        )
        lng = pos.coords.longitude
        lat = pos.coords.latitude
      } catch {
        // Headless or denied geolocation falls back to the open-space demo anchor.
      }
    }
    try {
      const res = await onGeofencePing({ placeId, optIn: nextOptIn, lng, lat })
      setGeoState({
        optIn: nextOptIn,
        busy: false,
        note: nextOptIn
          ? `GPS opt-in active (${res?.inside ? 'inside zone' : 'near zone'}) · ${res?.count ?? ''}`
          : 'GPS check-in stopped',
      })
    } catch {
      setGeoState({ optIn: geoState.optIn, busy: false, note: 'Geofence update failed' })
    }
  }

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

      {/* Top Search & Mode HUD */}
      <div className="riq-top-hud">
        <div className="riq-hud-col">
          <div className="riq-search-wrap">
            <Search size={15} className="riq-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="riq-search-input"
              aria-label="Search attractions, museums, routes"
              placeholder="Search attractions, museums, routes..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {searchMatches.length > 0 && (
              <div className="riq-search-menu" role="listbox" aria-label="Matching places">
                {searchMatches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="riq-search-item"
                    onClick={() => {
                      setQuery('')
                      if (m.coreStopId) {
                        setScope('walk')
                        handleSelectStop(m.coreStopId, true)
                      } else {
                        setScope('city')
                        handleSelectCitySpot(m)
                      }
                    }}
                  >
                    <span>{m.name}</span>
                    <span className={`riq-marker-count riq-marker-count--${m.syntheticLevel}`}>
                      {m.syntheticOccupancy}/100
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="riq-pill-group">
            <div className="riq-mode-switch" role="group" aria-label="Explore scope">
              <button
                type="button"
                className={`riq-mode-btn ${scope === 'walk' ? 'riq-mode-btn--active' : ''}`}
                onClick={() => handleSwitchScope('walk')}
              >
                <MapPin size={13} aria-hidden="true" />
                Museum Walk ({places.length})
              </button>
              <button
                type="button"
                className={`riq-mode-btn ${scope === 'city' ? 'riq-mode-btn--active' : ''}`}
                onClick={() => handleSwitchScope('city')}
              >
                <Globe2 size={13} aria-hidden="true" />
                All Trivandrum ({TRIVANDRUM_SPOTS.length})
              </button>
            </div>

            <button
              type="button"
              className="riq-chip"
              onClick={() => {
                const zoo = liveCitySpots.find((s) => s.id === 'zoo')
                if (zoo) {
                  setScope('city')
                  handleSelectCitySpot(zoo)
                }
              }}
            >
              <Trees size={13} aria-hidden="true" />
              Gardens (CV)
            </button>

            <button
              type="button"
              className="riq-chip"
              onClick={() => selectedPlace && onListen(selectedPlace.id)}
            >
              <Headphones size={13} aria-hidden="true" />
              Audio Guides
            </button>

            {staleData && (
              <span
                className="riq-chip riq-chip--stale"
                role="status"
                title={asOf ? `Snapshot as of ${asOf}` : undefined}
              >
                Last known crowd levels
              </span>
            )}
            {satelliteNotice && (
              <span className="riq-chip riq-chip--stale" role="status">
                {satelliteNotice}
              </span>
            )}
            {locNote && (
              <span className="riq-chip riq-chip--cyan" role="status">
                {locNote}
              </span>
            )}
          </div>
        </div>

        {showSvgFallback && (
          <span className="riq-chip riq-chip--cyan">2D Offline Walk View</span>
        )}
      </div>

      {/* Right Floating Map & 3D / Satellite Controls */}
      <div className="riq-controls" role="toolbar" aria-label="Map controls">
        {!showSvgFallback && (
          <>
            <button
              type="button"
              className={`riq-ctrl-btn ${userLoc ? 'riq-ctrl-btn--active' : ''}`}
              aria-label="Center on my live GPS location"
              title="My live GPS location"
              onClick={() => locateMe(true)}
            >
              <LocateFixed size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`riq-ctrl-btn ${satelliteOn ? 'riq-ctrl-btn--active' : ''}`}
              aria-label={satelliteOn ? 'Switch to Dark 3D map' : 'Switch to Satellite view'}
              title={satelliteOn ? 'Dark 3D View' : 'Satellite + 3D View'}
              aria-pressed={satelliteOn}
              onClick={() => setSatelliteOn((v) => !v)}
            >
              <Satellite size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`riq-ctrl-btn ${orbitOn ? 'riq-ctrl-btn--active' : ''}`}
              aria-label={orbitOn ? 'Stop 3D orbit' : 'Orbit 3D view'}
              title={orbitOn ? 'Stop 3D Orbit' : '3D Orbit Turntable'}
              aria-pressed={orbitOn}
              onClick={() => setOrbitOn((v) => !v)}
            >
              <Orbit size={18} aria-hidden="true" />
            </button>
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
              onClick={() => {
                setOrbitOn(false)
                mapRef.current?.easeTo({ bearing: 0, duration: 350 })
              }}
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
        <span>
          {satelliteOn
            ? 'Esri World Imagery + 3D landmarks · Demo crowd'
            : 'Illustrative walk · Stylized 3D models'}
        </span>
        <span>·</span>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap contributors
        </a>
      </div>

      {/* Interactive 3D Landmark Model Modal */}
      {show3DModal && (
        <Monument3DViewer
          spotId={current3DSpot.id}
          kind={current3DSpot.model3d}
          title={current3DSpot.name}
          subtitle={`${current3DSpot.area} · ${current3DSpot.era}`}
          initialTab={modalTab}
          onClose={() => setShow3DModal(false)}
        />
      )}

      {/* Responsive Bottom Sheet / Desktop Side Panel */}
      {scope === 'walk' && selectedPlace && (
        <aside className="riq-sheet" aria-label="Selected landmark details">
          <div className="riq-sheet-handle" aria-hidden="true" />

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
            <button
              type="button"
              className="riq-thumb-wrap"
              aria-label={`Play ${selectedPlace.name} audio preview`}
              onClick={() => onListen(selectedPlace.id)}
            >
              <img
                src={`/map/${selectedPlace.id}-hero.jpg`}
                alt={selectedPlace.name}
                className="riq-thumb-img"
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith(meta.imageUrl)) {
                    e.currentTarget.src = meta.imageUrl
                  }
                }}
              />
              <span className="riq-thumb-play" aria-hidden="true">
                <Play size={11} fill="currentColor" />
              </span>
            </button>
            <div className="riq-card-info">
              <div className="riq-title-row">
                <div>
                  <h2 className="riq-card-title">
                    <StopIcon size={15} style={{ verticalAlign: '-2px', marginRight: 5, color: '#69def5' }} aria-hidden="true" />
                    {selectedPlace.name}
                  </h2>
                  <div className="riq-card-sub">{meta.subtitle}</div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="riq-3d-badge-btn"
                    onClick={() => {
                      setModalTab('inside')
                      setShow3DModal(true)
                    }}
                    title="Inside building floorplan: toilets, wastebins, water, gates"
                  >
                    <Building2 size={13} aria-hidden="true" />
                    Inside
                  </button>
                  <button
                    type="button"
                    className="riq-3d-badge-btn"
                    onClick={() => {
                      setModalTab('3d')
                      setShow3DModal(true)
                    }}
                    title="Open interactive 3D architectural model"
                  >
                    <Box size={13} aria-hidden="true" />
                    3D
                  </button>
                </div>
              </div>
              <div className="riq-stats-row">
                <span className={`riq-crowd-badge riq-crowd-badge--${selectedPlace.level}`}>
                  <Users size={12} aria-hidden="true" />
                  {selectedPlace.level} · {selectedPlace.occupancy}/{selectedPlace.capacity}
                </span>
                <span className="riq-wait-stat">
                  <Clock size={12} aria-hidden="true" />
                  Est. wait ~{selectedPlace.waitMin}m · {silhouetteCount} dots
                </span>
              </div>
              <div className="riq-source-row">
                <span className={`riq-source-pill riq-source-pill--${selectedSource.tone}`}>
                  {selectedSource.text}
                </span>
              </div>
            </div>
          </div>

          {quieter && (
            <button
              type="button"
              className="riq-quieter-box"
              onClick={() => handleSelectStop(quieter.place.id, true)}
            >
              <img
                src={`/map/${quieter.place.id}-hero.jpg`}
                alt=""
                className="riq-quieter-thumb"
                onError={(e) => {
                  const fallback = PLACE_META[quieter.place.id]?.imageUrl
                  if (fallback && !e.currentTarget.src.endsWith(fallback)) e.currentTarget.src = fallback
                }}
              />
              <div className="riq-quieter-copy">
                <div className="riq-quieter-tag">Less crowded nearby</div>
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
          {(() => {
            const spotInfo = TRIVANDRUM_SPOTS.find((s) => s.id === selectedPlace.id)
            if (!spotInfo?.timings) return null
            return (
              <div className="riq-real-meta">
                <span>{spotInfo.timings}</span>
                {spotInfo.closedDay && <span>{spotInfo.closedDay}</span>}
                {spotInfo.officialFee && <span>{spotInfo.officialFee}</span>}
              </div>
            )
          })()}
          {!selectedPlace.bookable && onGeofencePing && (
            <div className="riq-geo-bar">
              <button
                type="button"
                className="riq-geo-btn"
                disabled={geoState.busy}
                onClick={() => toggleGeofenceOptIn(selectedPlace.id, selectedPlace.lng, selectedPlace.lat)}
              >
                <MapPin size={14} aria-hidden="true" />
                {geoState.optIn ? 'Leave GPS geofence' : 'Opt-in GPS check-in'}
              </button>
              {geoState.note && <span className="riq-geo-note">{geoState.note}</span>}
            </div>
          )}

          <div className="riq-sheet-meta">
            <span>{selectedPlace.bookable ? meta.era : 'Walk & audio only · No entry ticket'}</span>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              © OSM contributors
            </a>
          </div>
        </aside>
      )}

      {/* All Trivandrum Spots Explorer Panel */}
      {scope === 'city' && (
        <aside className="riq-sheet riq-sheet--city" aria-label="All Thiruvananthapuram spots">
          <div className="riq-sheet-handle" aria-hidden="true" />

          <div className="riq-cat-strip" role="tablist" aria-label="Spot categories">
            {SPOT_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                className={`riq-cat-pill ${category === cat ? 'riq-cat-pill--active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Highlighted Trivandrum Landmark */}
          <div className="riq-city-selected">
            <div className="riq-title-row">
              <div>
                <div className="riq-quieter-tag">{activeCitySpot.category} · {activeCitySpot.area}</div>
                <h2 className="riq-card-title">{activeCitySpot.name}</h2>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button
                  type="button"
                  className="riq-3d-badge-btn"
                  onClick={() => {
                    setModalTab('inside')
                    setShow3DModal(true)
                  }}
                >
                  <Building2 size={13} aria-hidden="true" />
                  Inside
                </button>
                <button
                  type="button"
                  className="riq-3d-badge-btn"
                  onClick={() => {
                    setModalTab('3d')
                    setShow3DModal(true)
                  }}
                >
                  <Box size={13} aria-hidden="true" />
                  3D Model
                </button>
              </div>
            </div>
            <p className="riq-city-summary">{activeCitySpot.summary}</p>
            <div className="riq-stats-row">
              <span className={`riq-crowd-badge riq-crowd-badge--${activeCitySpot.syntheticLevel}`}>
                <Users size={12} aria-hidden="true" />
                {activeCitySpot.syntheticLevel} · {activeCitySpot.syntheticOccupancy}/100
              </span>
              <span className={`riq-source-pill riq-source-pill--${activeCitySource.tone}`}>
                {activeCitySource.text}
              </span>
              <span className="riq-wait-stat">{activeCitySpot.era}</span>
            </div>
            {(activeCitySpot.timings || activeCitySpot.officialFee || activeCitySpot.transit) && (
              <div className="riq-real-meta">
                {activeCitySpot.timings && <span>{activeCitySpot.timings}</span>}
                {activeCitySpot.closedDay && <span>{activeCitySpot.closedDay}</span>}
                {activeCitySpot.officialFee && <span>{activeCitySpot.officialFee}</span>}
                {activeCitySpot.transit && <span>{activeCitySpot.transit}</span>}
              </div>
            )}

            {activeCitySpot.coreStopId && (
              <div className="riq-actions" style={{ marginTop: 8 }}>
                {activeCitySpot.coreStopId !== 'palace' && (
                  <button
                    type="button"
                    className="riq-btn-primary"
                    onClick={() => onBook(activeCitySpot.coreStopId!)}
                  >
                    <Ticket size={15} aria-hidden="true" />
                    Book Entry
                  </button>
                )}
                <button
                  type="button"
                  className="riq-btn-secondary"
                  onClick={() => onListen(activeCitySpot.coreStopId!)}
                >
                  <Headphones size={15} aria-hidden="true" />
                  Audio Guide
                </button>
              </div>
            )}
          </div>

          {/* Scrollable List of All Filtered Trivandrum Spots */}
          <div className="riq-spot-list" role="region" aria-label="Thiruvananthapuram landmarks">
            {filteredCitySpots.map((spot) => {
              const active = spot.id === activeCitySpot.id
              return (
                <button
                  key={spot.id}
                  type="button"
                  aria-pressed={active}
                  className={`riq-spot-row ${active ? 'riq-spot-row--active' : ''}`}
                  onClick={() => handleSelectCitySpot(spot)}
                >
                  <div className="riq-spot-row-main">
                    <span className="riq-spot-row-name">{spot.name}</span>
                    <span className="riq-spot-row-sub">{spot.area} · {spot.era}</span>
                  </div>
                  <span className={`riq-marker-count riq-marker-count--${spot.syntheticLevel}`}>
                    {spot.syntheticOccupancy}
                  </span>
                </button>
              )
            })}
          </div>
        </aside>
      )}
    </section>
  )
}

export default Explore
