import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { TrivandrumSpot } from './trivandrumSpots'
import { DEFAULT_WALK_ROUTE } from './data'
import { land, paper, street, trail } from './mapStyle'

export interface Point {
  lng: number
  lat: number
}
type Size = { width: number; height: number }

// Use the same reserved screen area for both renderers, including the search bar
// above the walk and the pin labels, map tools and attribution at the edges.
export function insets({ width, height }: Size, city: boolean) {
  const small = width < 570 || height < 465
  const top = city
    ? Math.min(100, height * 0.35)
    : height < 266
      ? 110
      : height < 305
        ? 127
        : small
          ? 146
          : 212
  const bottom = city
    ? Math.min(123, height * 0.33)
    : height < 266
      ? 68
      : small
        ? 58
        : Math.min(height * 0.21, 127)
  const side = Math.min(width * 0.24, city ? 60 : small ? 82 : 134)
  return { left: side, right: side, top, bottom }
}
function projection(size: Size, city: boolean, points: Point[]) {
  const box = insets(size, city)
  const xs = points.map((p) => p.lng),
    ys = points.map((p) => p.lat)
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2
  const scale = Math.min(
    (size.width - box.left - box.right) / Math.max(0.002, Math.max(...xs) - Math.min(...xs)),
    (size.height - box.top - box.bottom) / Math.max(0.002, Math.max(...ys) - Math.min(...ys)),
  )
  return (lng: number, lat: number) => [
    size.width / 2 + (lng - cx) * scale,
    (size.height + box.top - box.bottom) / 2 - (lat - cy) * scale,
  ]
}

function pathData(shape: GeoJSON.Geometry, project: ReturnType<typeof projection>): string {
  if (shape.type === 'GeometryCollection') return ''
  function path(coords: GeoJSON.Position[]): string {
    return (
      'M' +
      coords
        .map(([x, y]) =>
          project(x, y)
            .map((n) => n.toFixed(1))
            .join(','),
        )
        .join('L')
    )
  }
  switch (shape.type) {
    case 'LineString':
      return path(shape.coordinates)
    case 'Polygon':
    case 'MultiLineString':
      return shape.coordinates.map(path).join('')
    case 'MultiPolygon':
      return shape.coordinates.flat().map(path).join('')
    default:
      return ''
  }
}

function Basemap({ city, project }: { city: boolean; project: ReturnType<typeof projection> }) {
  const [data, setData] = useState<GeoJSON.FeatureCollection>()
  useEffect(() => {
    const controller = new AbortController()
    fetch(city ? '/map/city.geojson' : '/map/quarter.geojson', { signal: controller.signal })
      .then((res) => res.json())
      .then(setData)
      .catch(() => {}) // Route and stop controls still work without the extract.
    return () => controller.abort()
  }, [city])
  return useMemo(() => {
    const paths = new Map<string, string[]>()
    for (const f of data?.features ?? []) {
      const kind = f.properties?.kind
      if (city && (kind === 'lane' || kind === 'district')) continue
      if (!paths.has(kind)) paths.set(kind, [])
      paths.get(kind)!.push(pathData(f.geometry, project))
    }
    const route = pathData(DEFAULT_WALK_ROUTE.features[0].geometry, project)
    return (
      <>
        {Object.entries(land).map(([kind, color]) => (
          <path key={kind} fill={color} d={paths.get(kind)?.join('')} />
        ))}
        {Object.entries(street).map(([kind, width]) => (
          <path
            key={kind}
            stroke="#fff"
            strokeWidth={city ? 1.5 : width * 0.65}
            d={paths.get(kind)?.join('')}
          />
        ))}
        {!city && (
          <>
            <path stroke="white" strokeWidth="7" d={route} />
            <path stroke={trail} strokeWidth="4" strokeDasharray="7 8" d={route} />
          </>
        )}
      </>
    )
  }, [city, data, project])
}

// At overview scale several city stops share the same few pixels. A native
// picker keeps each one reachable even on devices without WebGL or gestures.
export function CityPins({
  spots,
  project,
  selected,
  onSelect,
}: {
  spots: TrivandrumSpot[]
  project: ReturnType<typeof projection>
  selected: string
  onSelect: (id: string) => void
}) {
  const groups: { left: number; top: number; members: TrivandrumSpot[] }[] = []
  for (const spot of spots) {
    const [left, top] = project(spot.lng, spot.lat)
    const near = groups.find((g) => Math.hypot(g.left - left, g.top - top) < 42)
    if (near) near.members.push(spot)
    else groups.push({ left, top, members: [spot] })
  }
  return groups.map(({ left, top, members }) => {
    const active = members.some((s) => s.id === selected)
    const first = members[0]
    if (members.length === 1)
      return (
        <button
          key={first.id}
          className={'flat-spot ' + first.syntheticLevel}
          style={{ left, top }}
          aria-label={first.name}
          title={first.name}
          aria-pressed={active}
          onClick={() => onSelect(first.id)}
        />
      )
    return (
      <label key={first.id} className="flat-spot flat-cluster" data-active={active} style={{ left, top }}>
        {members.length}
        <select
          aria-label={members.length + ' nearby places'}
          value={active ? selected : ''}
          onChange={(e) => onSelect(e.target.value)}
        >
          <option disabled value="">
            Choose a place
          </option>
          {members.map((s) => (
            <option value={s.id} key={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
    )
  })
}

export function ExploreFallbackSvg({
  points,
  city,
  children,
}: {
  points: Point[]
  city: boolean
  children: (project: ReturnType<typeof projection>) => ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 600, height: 400 })
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  const project = useMemo(() => projection(size, city, points), [city, points, size])
  return (
    <div
      ref={ref}
      className="riq-svg-fallback"
      role="region"
      aria-label={city ? '2D city overview' : '2D museum walk diagram'}
    >
      <svg
        width="100%"
        height="100%"
        style={{ background: paper }}
        fill="none"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <Basemap key={String(city)} city={city} project={project} />
      </svg>
      {children(project)}
    </div>
  )
}
