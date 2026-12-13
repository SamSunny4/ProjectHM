import { useEffect, useRef, useState } from 'react'
import { Camera, ImagePlus, Play, Plus, Square, Trash2, Wifi, ScanLine } from 'lucide-react'
import { density, readHotspot, wifiPeople } from './count'
import { detect, type Source } from './detector'
import './counter.css'

export interface CounterPlace {
  id: string
  name: string
  capacity?: number
}

interface CameraFeed {
  id: string
  placeId: string
  name: string
  capacityInput: string
  deviceId: string
  lastCount: number | null
  lastSource: string | null
}

const DEFAULT_PLACES: CounterPlace[] = [
  { id: 'napier', name: 'Napier Museum', capacity: 100 },
  { id: 'gallery', name: 'Sree Chithra Art Gallery', capacity: 100 },
  { id: 'zoo', name: 'Thiruvananthapuram Zoo & Gardens', capacity: 100 },
  { id: 'palace', name: 'Kanakakkunnu Palace grounds', capacity: 100 },
]

function buildInitialCameras(places: CounterPlace[]): CameraFeed[] {
  return places.flatMap((place) => [
    {
      id: `${place.id}-cam-1`,
      placeId: place.id,
      name: 'Camera 1 · Main entrance',
      capacityInput: '25',
      deviceId: '',
      lastCount: null,
      lastSource: null,
    },
    {
      id: `${place.id}-cam-2`,
      placeId: place.id,
      name: 'Camera 2 · Courtyard',
      capacityInput: '25',
      deviceId: '',
      lastCount: null,
      lastSource: null,
    },
  ])
}

function Reading({ label, count, capacity }: { label: string; count: number | null; capacity: number }) {
  const value = density(count, capacity)
  return (
    <div className="counter-reading">
      <div className="row apart wrap">
        <span>{label}</span>
        <b>{count ?? '—'}</b>
      </div>
      <div className={value?.level}>
        <div className="counter-track">
          <div style={{ width: Math.min(100, value?.percent ?? 0) + '%' }} />
        </div>
        {value ? (
          <strong>
            {value.percent}% · {value.level}
            {count! > capacity && ' · Over capacity'}
          </strong>
        ) : (
          <span className="sub">No density estimate</span>
        )}
      </div>
    </div>
  )
}

type Picker = { showOpenFilePicker?: (options: { multiple: false }) => Promise<FileSystemFileHandle[]> }

export function WifiCounter({
  capacity,
  onEstimate,
}: {
  capacity: number
  onEstimate?: (value: number | null) => void
}) {
  const [manual, setManual] = useState('')
  const [excluded, setExcluded] = useState('0')
  const [perPerson, setPerPerson] = useState('1')
  const [handle, setHandle] = useState<FileSystemFileHandle>()
  const [nearby, setNearby] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const connections = handle ? nearby : manual === '' ? null : Number(manual)
  const people = wifiPeople(connections, excluded === '' ? NaN : Number(excluded), Number(perPerson))
  useEffect(() => {
    onEstimate?.(people)
  }, [onEstimate, people])
  async function link() {
    const picker = window as Window & Picker
    if (!picker.showOpenFilePicker)
      return setMessage('Use Chrome or Edge on localhost or HTTPS, or enter nearby Wi-Fi connections manually.')
    try {
      const [file] = await picker.showOpenFilePicker({ multiple: false })
      if (!file.name.toLowerCase().endsWith('.json')) return setMessage('Select the Wi-Fi scan JSON file.')
      setMessage('Reading nearby Wi-Fi scan…')
      setNearby(null)
      setHandle(file)
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setMessage('File access denied. Enter nearby Wi-Fi connections manually.')
    }
  }
  useEffect(() => {
    if (!handle) return
    let closed = false
    let timer: number
    async function read(fileHandle: FileSystemFileHandle) {
      try {
        const file = await fileHandle.getFile()
        if (file.size > 1024) throw Error()
        const json = await file.text()
        if (closed) return
        try {
          setNearby(readHotspot(json, Date.now()))
          setMessage('Reading nearby Wi-Fi scan every 3 seconds')
        } catch (e) {
          setNearby(null)
          setMessage(e instanceof SyntaxError ? 'Invalid Wi-Fi scan file.' : (e as Error).message)
        }
      } catch {
        if (closed) return
        setNearby(null)
        setMessage('Cannot read Wi-Fi scan file. Disconnect and select it again.')
      }
      timer = window.setTimeout(() => read(fileHandle), 3000)
    }
    void read(handle)
    return () => {
      closed = true
      clearTimeout(timer)
    }
  }, [handle])
  return (
    <section className="counter-wifi">
      <div className="row apart wrap">
        <h3 className="row">
          <Wifi size={18} />
          Wi-Fi estimate
        </h3>
        {handle ? (
          <button
            className="btn"
            onClick={() => {
              setHandle(undefined)
              setMessage('')
              setManual('')
            }}
          >
            Disconnect file
          </button>
        ) : (
          <button className="btn" onClick={link}>
            Link Wi-Fi scan file
          </button>
        )}
      </div>
      <p className="sub">
        Enter the count of nearby Wi-Fi connections or link the Windows Wi-Fi scanner helper to estimate crowd
        density from visible networks and hotspots.
      </p>
      {message && (
        <p role="status" className="sub">
          {message}
        </p>
      )}
      <div className="counter-fields">
        <label>
          Nearby Wi-Fi connections
          <input
            type="number"
            min="0"
            placeholder="—"
            readOnly={!!handle}
            value={handle ? (nearby ?? '') : manual}
            onChange={(e) => setManual(e.target.value)}
          />
        </label>
        <label>
          Excluded devices
          <input type="number" min="0" value={excluded} onChange={(e) => setExcluded(e.target.value)} />
        </label>
        <label>
          Devices per visitor
          <input
            type="number"
            min="0.01"
            step="any"
            value={perPerson}
            onChange={(e) => setPerPerson(e.target.value)}
          />
        </label>
        <Reading label="Estimated visitors" count={people} capacity={capacity} />
      </div>
      {connections !== null && people === null && (
        <p className="error">Enter non-negative whole counts and a positive number of devices per visitor.</p>
      )}
      <details>
        <summary>Scan nearby Wi-Fi on this PC</summary>
        <p>
          Run <code>powershell.exe -NoProfile -File ./web/scripts/hotspot.ps1</code> in the project folder.
          Link <code>.local/hotspot.json</code> from the same PC. Only the nearby Wi-Fi connection count,
          status and time are read. Stop the helper with Ctrl+C.
        </p>
      </details>
    </section>
  )
}

export function CrowdCounter({ places }: { places?: CounterPlace[] }) {
  const placeList = places && places.length > 0 ? places : DEFAULT_PLACES
  const [placeId, setPlaceId] = useState(placeList[0].id)
  const [cameras, setCameras] = useState<CameraFeed[]>(() => buildInitialCameras(placeList))
  const [cameraId, setCameraId] = useState(() => `${placeList[0].id}-cam-1`)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [source, setSource] = useState<Source | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const [error, setError] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const file = useRef<HTMLInputElement>(null)

  const placeCameras = cameras.filter((c) => c.placeId === placeId)
  const activeCamera = placeCameras.find((c) => c.id === cameraId) ?? placeCameras[0]
  const activePlace = placeList.find((p) => p.id === placeId) ?? placeList[0]
  const capacityInput = activeCamera?.capacityInput ?? '25'
  const capacity = Number(capacityInput)

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return
    navigator.mediaDevices
      .enumerateDevices()
      .then((list) => setDevices(list.filter((d) => d.kind === 'videoinput')))
      .catch(() => {})
  }, [])

  function selectPlace(nextPlaceId: string) {
    setSource(null)
    setCount(null)
    setError('')
    setPlaceId(nextPlaceId)
    const firstCam = cameras.find((c) => c.placeId === nextPlaceId)
    if (firstCam) {
      setCameraId(firstCam.id)
      return
    }
    const created: CameraFeed = {
      id: `${nextPlaceId}-cam-1`,
      placeId: nextPlaceId,
      name: 'Camera 1 · Main entrance',
      capacityInput: '25',
      deviceId: '',
      lastCount: null,
      lastSource: null,
    }
    setCameras((prev) => [...prev, created])
    setCameraId(created.id)
  }

  function selectCamera(nextCameraId: string) {
    setSource(null)
    setCount(null)
    setError('')
    setCameraId(nextCameraId)
  }

  function addCamera() {
    const nextNum = placeCameras.length + 1
    const nextCam: CameraFeed = {
      id: `${placeId}-cam-${Date.now()}-${nextNum}`,
      placeId,
      name: `Camera ${nextNum}`,
      capacityInput: '25',
      deviceId: '',
      lastCount: null,
      lastSource: null,
    }
    setCameras((prev) => [...prev, nextCam])
    selectCamera(nextCam.id)
  }

  function removeCamera(targetId: string) {
    if (placeCameras.length <= 1) return
    const remaining = placeCameras.filter((c) => c.id !== targetId)
    setCameras((prev) => prev.filter((c) => c.id !== targetId))
    if (activeCamera?.id === targetId && remaining[0]) selectCamera(remaining[0].id)
  }

  function updateActiveCamera(patch: Partial<CameraFeed>) {
    if (!activeCamera) return
    setCameras((prev) => prev.map((c) => (c.id === activeCamera.id ? { ...c, ...patch } : c)))
  }

  function select(next: Source | null) {
    setError('')
    setCount(null)
    setSource(next)
  }

  const activeSourceLabel =
    source === 'demo'
      ? 'Demo YOLO video'
      : source instanceof File
        ? source.type.startsWith('video/')
          ? 'Local video'
          : 'Local image'
        : source
          ? 'Live camera'
          : null

  useEffect(() => {
    if (!source || !activeCamera) return
    const targetCamId = activeCamera.id
    const sourceLabel =
      source === 'demo'
        ? 'Demo YOLO'
        : source instanceof File
          ? source.type.startsWith('video/')
            ? 'Local video'
            : 'Local image'
          : 'Live camera'
    return detect(
      source,
      canvas.current!,
      (nextCount) => {
        setCount(nextCount)
        setCameras((prev) =>
          prev.map((c) => (c.id === targetCamId ? { ...c, lastCount: nextCount, lastSource: sourceLabel } : c)),
        )
      },
      (message) => {
        setError(message)
        setSource(null)
        setCount(null)
      },
    )
  }, [source, activeCamera?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const placeObservedCount = placeCameras.reduce((sum, c) => sum + (c.lastCount ?? 0), 0)
  const placeRecordedCameras = placeCameras.filter((c) => c.lastCount !== null).length
  const placeZoneCapacity = placeCameras.reduce((sum, c) => {
    const cap = Number(c.capacityInput)
    return sum + (Number.isSafeInteger(cap) && cap > 0 ? cap : 0)
  }, 0)

  return (
    <article className="box stack counter">
      <div className="row apart wrap">
        <h2 className="row">
          <ScanLine size={21} />
          Crowd counter
        </h2>
        <span className="counter-badge">On device · Multi-camera preview</span>
      </div>
      <div className="counter-setup">
        <label>
          Place
          <select value={placeId} onChange={(e) => selectPlace(e.target.value)}>
            {placeList.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Camera ({placeCameras.length})
          <select value={activeCamera?.id ?? ''} onChange={(e) => selectCamera(e.target.value)}>
            {placeCameras.map((cam) => (
              <option key={cam.id} value={cam.id}>
                {cam.name}
                {cam.lastCount !== null ? ` (${cam.lastCount} visible)` : ''}
              </option>
            ))}
          </select>
        </label>
        <div className="row wrap counter-cam-controls">
          <button type="button" className="btn" onClick={addCamera}>
            <Plus size={16} />
            Add camera
          </button>
          {placeCameras.length > 1 && activeCamera && (
            <button
              type="button"
              className="btn"
              aria-label={`Remove ${activeCamera.name}`}
              onClick={() => removeCamera(activeCamera.id)}
            >
              <Trash2 size={15} />
              Remove
            </button>
          )}
        </div>
      </div>
      <div className="row wrap counter-cam-strip" role="group" aria-label={`Cameras at ${activePlace.name}`}>
        {placeCameras.map((cam) => (
          <button
            type="button"
            key={cam.id}
            className="btn counter-cam-pill"
            aria-pressed={cam.id === activeCamera?.id}
            onClick={() => selectCamera(cam.id)}
          >
            <Camera size={14} />
            <span>{cam.name}</span>
            <small>{cam.lastCount !== null ? `${cam.lastCount}/${cam.capacityInput}` : 'Idle'}</small>
          </button>
        ))}
        <span className="sub counter-cam-total">
          {activePlace.name} cameras: <b>{placeObservedCount}</b>/{placeZoneCapacity || '—'} ({placeRecordedCameras}/
          {placeCameras.length} active)
        </span>
      </div>
      <div className="counter-layout">
        <div>
          <div className="counter-frame">
            {!source && <img alt="Pedestrians walking across a concourse" src="/counter/demo.jpg" />}
            <canvas hidden={count === null} ref={canvas} aria-label="YOLOX person detections" />
            {source && count === null && <span role="status">Starting YOLOX…</span>}
            {!source && (
              <button className="btn primary" onClick={() => select('demo')}>
                <Play size={17} fill="currentColor" />
                Play YOLO demo
              </button>
            )}
            {count !== null && (
              <small>
                {activePlace.name} · {activeCamera?.name} · {activeSourceLabel} · YOLOX Nano
              </small>
            )}
          </div>
          <div className="row wrap counter-actions">
            {source ? (
              <button className="btn" onClick={() => select(null)}>
                <Square size={15} />
                Stop counter
              </button>
            ) : (
              <>
                <button
                  className="btn"
                  onClick={() =>
                    select(activeCamera?.deviceId ? { kind: 'camera', deviceId: activeCamera.deviceId } : 'camera')
                  }
                >
                  <Camera size={16} />
                  Use camera
                </button>
                <button className="btn" onClick={() => file.current?.click()}>
                  <ImagePlus size={16} />
                  Open image / video
                </button>
                <input
                  ref={file}
                  hidden
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  onChange={(e) => {
                    if (e.target.files?.[0]) select(e.target.files[0])
                    e.target.value = ''
                  }}
                />
              </>
            )}
            {(!source || source === 'demo') && (
              <span className="sub">
                {activePlace.name} · {activeCamera?.name}
              </span>
            )}
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </div>
        <div className="counter-zone stack">
          <label>
            Camera label
            <input
              type="text"
              maxLength={40}
              value={activeCamera?.name ?? ''}
              onChange={(e) => updateActiveCamera({ name: e.target.value })}
            />
          </label>
          {devices.length > 0 && (
            <label>
              Hardware camera input
              <select
                value={activeCamera?.deviceId ?? ''}
                onChange={(e) => updateActiveCamera({ deviceId: e.target.value })}
              >
                <option value="">Default environment camera</option>
                {devices.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId}>
                    {d.label || `Video input ${idx + 1}`}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Zone capacity (people)
            <input
              type="number"
              value={capacityInput}
              min="1"
              onChange={(e) => updateActiveCamera({ capacityInput: e.target.value })}
            />
          </label>
          {!density(0, capacity) && (
            <p role="alert" className="error">
              Set capacity to a positive whole number.
            </p>
          )}
          <Reading label="Visible people" count={count} capacity={capacity} />
          <p className="sub">
            Select a place, choose or add a camera feed, then run Demo YOLO video, live webcam, or a local
            file. Readings stay per-camera on device.
          </p>
          <p className="sub">Video and Wi-Fi estimates stay separate. Neither changes the public map.</p>
        </div>
      </div>
      <WifiCounter capacity={capacity} />
    </article>
  )
}
