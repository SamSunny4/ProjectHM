import { useEffect, useRef, useState } from 'react'
import { Camera, ImagePlus, Play, Square, Wifi, ScanLine } from 'lucide-react'
import { density, readHotspot, wifiPeople } from './count'
import { detect, type Source } from './detector'
import './counter.css'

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
  const [clients, setClients] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const devices = handle ? clients : manual === '' ? null : Number(manual)
  const people = wifiPeople(devices, excluded === '' ? NaN : Number(excluded), Number(perPerson))
  useEffect(() => {
    onEstimate?.(people)
  }, [onEstimate, people])
  async function link() {
    const picker = window as Window & Picker
    if (!picker.showOpenFilePicker)
      return setMessage('Use Chrome or Edge on localhost or HTTPS, or enter clients manually.')
    try {
      const [file] = await picker.showOpenFilePicker({ multiple: false })
      if (!file.name.toLowerCase().endsWith('.json')) return setMessage('Select the hotspot JSON file.')
      setMessage('Reading hotspot…')
      setClients(null)
      setHandle(file)
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setMessage('File access denied. Enter clients manually.')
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
          setClients(readHotspot(json, Date.now()))
          setMessage('Reading local hotspot every 3 seconds')
        } catch (e) {
          setClients(null)
          setMessage(e instanceof SyntaxError ? 'Invalid hotspot file.' : (e as Error).message)
        }
      } catch {
        if (closed) return
        setClients(null)
        setMessage('Cannot read hotspot file. Disconnect and select it again.')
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
            Link hotspot file
          </button>
        )}
      </div>
      <p className="sub">
        Enter your access point’s connected client count or link the Windows hotspot helper. Nearby phones
        that haven’t joined are invisible.
      </p>
      {message && (
        <p role="status" className="sub">
          {message}
        </p>
      )}
      <div className="counter-fields">
        <label>
          Connected clients
          <input
            type="number"
            min="0"
            placeholder="—"
            readOnly={!!handle}
            value={handle ? (clients ?? '') : manual}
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
      {devices !== null && people === null && (
        <p className="error">Enter non-negative whole counts and a positive number of devices per visitor.</p>
      )}
      <details>
        <summary>Connect this PC’s hotspot</summary>
        <p>
          Run <code>powershell.exe -NoProfile -File ./web/scripts/hotspot.ps1</code> in the project folder.
          Link <code>.local/hotspot.json</code> from the same PC. Only the number of connected clients, status
          and time are read. Stop the helper with Ctrl+C.
        </p>
      </details>
    </section>
  )
}

export function CrowdCounter() {
  const [capacityInput, setCapacity] = useState('25')
  const [source, setSource] = useState<Source | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const [error, setError] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const capacity = Number(capacityInput)
  function select(next: Source | null) {
    setError('')
    setCount(null)
    setSource(next)
  }
  useEffect(() => {
    if (!source) return
    return detect(source, canvas.current!, setCount, (message) => {
      setError(message)
      setSource(null)
      setCount(null)
    })
  }, [source])
  return (
    <article className="box stack counter">
      <div className="row apart wrap">
        <h2 className="row">
          <ScanLine size={21} />
          Crowd counter
        </h2>
        <span className="counter-badge">On device · Private preview</span>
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
                {source === 'demo' ? 'Demo footage' : source === 'camera' ? 'Live camera' : 'Local image'} ·
                YOLOX Nano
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
                <button className="btn" onClick={() => select('camera')}>
                  <Camera size={16} />
                  Use camera
                </button>
                <button className="btn" onClick={() => file.current?.click()}>
                  <ImagePlus size={16} />
                  Open image
                </button>
                <input
                  ref={file}
                  hidden
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    if (e.target.files?.[0]) select(e.target.files[0])
                    e.target.value = ''
                  }}
                />
              </>
            )}
            {(!source || source === 'demo') && <span className="sub">Local pedestrian footage</span>}
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </div>
        <div className="counter-zone stack">
          <label>
            Zone capacity (people)
            <input
              type="number"
              value={capacityInput}
              min="1"
              onChange={(e) => setCapacity(e.target.value)}
            />
          </label>
          {!density(0, capacity) && (
            <p role="alert" className="error">
              Set capacity to a positive whole number.
            </p>
          )}
          <Reading label="Visible people" count={count} capacity={capacity} />
          <p className="sub">
            Set capacity for the area in view. Density is the current count divided by capacity. The 25-person
            demo limit is illustrative.
          </p>
          <p className="sub">Video and Wi-Fi estimates stay separate. Neither changes the public map.</p>
        </div>
      </div>
      <WifiCounter capacity={capacity} />
    </article>
  )
}
