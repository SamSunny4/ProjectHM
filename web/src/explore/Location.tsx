import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { TRIVANDRUM_SPOTS } from './trivandrumSpots'
import { directions, distance, entrances, paths, type Point } from './routing'

import { findZooExhibitNear, zooHabitatCoords, ZOO_EXHIBITS } from './zooMap'
import { getZooAudioStop, type ZooAudioId } from './zooAudio'

type Fix = Point & { manual?: boolean; arrived?: boolean; animal?: ZooAudioId; id?: string; accuracy?: number }
let fix: Fix | undefined
let enabled = localStorage.getItem('roamio.audioStops') !== 'off'
let watch: number | undefined
function stopWatching() {
  if (watch !== undefined) navigator.geolocation.clearWatch(watch)
  watch = undefined
}
export function useAudioEnabled() {
  return useSyncExternalStore(subscribe, () => enabled)
}
export function AudioSwitch() {
  const checked = useAudioEnabled()
  return (
    <label className="audio-switch">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          enabled = e.target.checked
          localStorage.setItem('roamio.audioStops', enabled ? 'on' : 'off')
          listeners.forEach((listener) => listener())
        }}
      />{' '}
      Audio stops
    </label>
  )
}
export function visitAnimal(animal: ZooAudioId) {
  const point = zooHabitatCoords(animal)
  if (point) update({ lng: point.lng, lat: point.lat, animal })
}
export function visitPoint(point: Point) {
  update({ ...point, manual: true })
}
export function visitEntrance(id?: string, arrived = false) {
  update(id ? { ...entrances[id], id, ...(arrived ? { arrived: true } : {}) } : undefined)
}
export function nearby(location?: Fix) {
  if (!location || (location.accuracy ?? 0) > 50) return {}
  if (location.id) return { id: location.id }
  if (location.animal) return { animal: location.animal }
  const exhibit = findZooExhibitNear(location.lng, location.lat, 25)
  let animal = exhibit?.audioId
  let closest = exhibit?.distance ?? 25
  for (const ex of ZOO_EXHIBITS) {
    const d = distance(location, { lng: ex.viewerLng, lat: ex.viewerLat })
    if (d < closest) {
      closest = d
      animal = ex.audioId
    }
  }
  const [id, point] = Object.entries(entrances).sort(
    ([, a], [, b]) => distance(location, a) - distance(location, b),
  )[0]
  const d = distance(location, point)
  if (animal && closest < d) return { animal }
  return d < 45 ? { id } : {}
}
let message = ''
function setStatus(value: string) {
  message = value
  listeners.forEach((listener) => listener())
}
let request = 0
let expiry: number | undefined
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    queueMicrotask(() => {
      if (!listeners.size && watch !== undefined) update()
    })
  }
}
function update(value?: Fix, live = false) {
  if (!live) {
    request++
    stopWatching()
  }
  message = ''
  fix = value
  window.clearTimeout(expiry)
  if (value && !value.id && !value.animal && !value.manual) expiry = window.setTimeout(() => update(), 300000)
  listeners.forEach((listener) => listener())
}
export function useLocation() {
  return useSyncExternalStore(subscribe, () => fix)
}
export function LocationPicker() {
  const location = useLocation()
  const status = useSyncExternalStore(subscribe, () => message)
  function gps() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setStatus('GPS requires HTTPS and location access. Choose a place below.')
      return
    }
    update()
    const token = request
    setStatus('Finding your location…')
    watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (request !== token) return
        update({ lng: coords.longitude, lat: coords.latitude, accuracy: coords.accuracy }, true)
      },
      (error) => {
        if (request !== token) return
        if (error.code === 1) {
          update()
          setStatus('Allow location access or select a place.')
        } else {
          // watchPosition can recover after a temporary loss of signal.
          update(undefined, true)
          window.clearTimeout(expiry)
          expiry = window.setTimeout(() => {
            if (token !== request) return
            update()
            setStatus('GPS unavailable. Try again or choose a place.')
          }, 30000)
          setStatus('Waiting for a GPS signal…')
        }
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }
  return (
    <div className="stack">
      <div className="row wrap">
        <button className="btn" onClick={gps}>
          Use GPS
        </button>
        <select
          aria-label="Current location"
          value={location?.id ?? ''}
          onChange={(e) => {
            const id = e.target.value
            visitEntrance(id)
          }}
        >
          <option value="">{location?.id ? 'Clear location' : 'Select current location'}</option>
          {Object.entries(entrances).map(([id, p]) => (
            <option key={id} value={id}>
              {p.name}
            </option>
          ))}
        </select>
        {((location && !location.id) || status.startsWith('Waiting') || status.startsWith('Finding')) && (
          <button
            className="btn"
            onClick={() => {
              update()
            }}
          >
            {location?.animal ? 'Clear exhibit' : location?.manual ? 'Clear pin' : 'Stop GPS'}
          </button>
        )}
      </div>
      <small role="status">
        {status ||
          (location?.accuracy !== undefined
            ? 'GPS ±' + Math.round(location.accuracy) + ' m · live while open'
            : location?.animal
              ? getZooAudioStop(location.animal).nameEn
              : location?.manual
                ? 'Pinned on map'
                : '')}
      </small>
    </div>
  )
}

let network: Promise<ReturnType<typeof paths>> | undefined
export function useDirections(selected: string) {
  const location = useLocation()
  const end = entrances[selected]
  const [nodes, setNodes] = useState<ReturnType<typeof paths>>()
  const ready = !!location && !!end && (location.accuracy ?? 0) <= 50
  useEffect(() => {
    if (!ready) return
    network ??= fetch('/map/quarter.geojson')
      .then((r) => r.json())
      .then(paths)
    network.then(setNodes).catch(() => {
      network = undefined
      setNodes([])
    })
  }, [ready])
  const route = useMemo(
    () => (ready && nodes ? directions(nodes, location, end) : undefined),
    [ready, nodes, location, end],
  )
  return { location, end, route, nodes }
}

export function WalkingDirections({ selected }: { selected: string }) {
  const { location, end, route, nodes } = useDirections(selected)
  const destination = end ?? TRIVANDRUM_SPOTS.find((s) => s.id === selected)
  return (
    <div className="stack">
      <strong>Walking from</strong>
      <LocationPicker />
      {end && location?.id !== selected && (
        <button className="btn" onClick={() => visitEntrance(selected, true)}>
          I’m at {end.name}
        </button>
      )}
      {location && end && (
        <small role="status">
          {(location.accuracy ?? 0) > 50
            ? 'Low GPS accuracy. Retry or select your location.'
            : distance(location, end) < 10
              ? 'At ' + end.name
              : route
                ? route.meters + ' m along mapped paths to ' + end.name
                : !nodes
                  ? 'Finding a path…'
                  : 'No connected footpath here. Choose a different start or open Google Maps.'}
        </small>
      )}
      {location && destination && distance(location, destination) >= 10 && (
        <a
          className="btn"
          target="_blank"
          rel="noreferrer"
          href={`https://www.google.com/maps/dir/?api=1&origin=${location.lat},${location.lng}&destination=${destination.lat},${destination.lng}&travelmode=walking`}
        >
          Walk with Google Maps
        </a>
      )}
    </div>
  )
}
