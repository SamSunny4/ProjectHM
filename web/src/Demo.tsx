import { Forecast } from './Forecast'
import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  Database,
  ExternalLink,
  Map,
  Play,
  RotateCcw,
  ScanLine,
  SlidersHorizontal,
  Square,
  Users,
  Video,
} from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import jsQR from 'jsqr'
import './mapWorker'
import { api, sample } from './data'
import type { Place, Snapshot, Walk } from './contracts'
import { detect, type Source } from './counter/detector'
import { density } from './counter/count'
import { MapView } from './explore/MapView'
import { usePark } from './explore/park'
import { TRIVANDRUM_SPOTS as catalog } from './explore/trivandrumSpots'
import './explore/Explore.css'
import { ZooGuide } from './explore/ZooGuide'
import './demo.css'

const sections = [
  ['map', 'Map', Map],
  ['yolo', 'YOLO', Video],
  ['forecast', 'Forecast', Users],
  ['scan', 'Scan', ScanLine],
  ['admin', 'Admin', SlidersHorizontal],
  ['databases', 'Databases', Database],
] as const
function currentSection() {
  return sections.find(([key]) => location.hash === '#' + key)?.[0] ?? 'map'
}

function DemoMap({ places: base }: { places: Place[] }) {
  const park = usePark(base)
  const { places } = park
  const spots = catalog.map((s) => {
    const p = places.find((p) => p.id === s.id)
    return p ? { ...s, syntheticOccupancy: p.occupancy, capacity: p.capacity, syntheticLevel: p.level } : s
  })
  const [zoo, openZoo] = useState(false)
  const [city, setCity] = useState(false)
  const [selected, setSelected] = useState('napier')
  const [focus, setFocus] = useState<Place | (typeof spots)[number]>()
  const choices = city ? spots : places
  function choose(id: string) {
    if (id === 'zoo') openZoo(true)
    setSelected(id)
    setFocus(choices.find((s) => s.id === id))
  }
  return (
    <div className="riq-explore showcase-map">
      {zoo && <ZooGuide close={() => openZoo(false)} />}
      <MapView
        park={park}
        city={city}
        viewerOpen={zoo}
        places={places}
        spots={spots}
        selected={selected}
        onSelect={choose}
        focus={focus}
      >
        <div className="map-bar">
          <div className="mode-switch">
            {['Museum Walk', 'All ' + spots.length + ' places'].map((name, i) => (
              <button
                key={name}
                aria-pressed={city === !!i}
                onClick={() => {
                  setCity(!!i)
                  setSelected('napier')
                  setFocus(undefined)
                }}
              >
                {name}
              </button>
            ))}
            <button onClick={() => openZoo(true)}>Zoo map</button>
          </div>
          <select aria-label="Choose a place" value={selected} onChange={(e) => choose(e.target.value)}>
            {choices.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </MapView>
    </div>
  )
}

function Yolo() {
  const [source, setSource] = useState<Source | null>('demo')
  const [count, setCount] = useState<number | null>(null)
  const [capacity, setCapacity] = useState('25')
  const [error, setError] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  function start(next: Source | null) {
    setError('')
    setCount(null)
    setSource(next)
  }
  useEffect(() => {
    if (!source) return
    return detect(source, canvas.current!, setCount, (message) => {
      setSource(null)
      setCount(null)
      setError(message)
    })
  }, [source])
  const reading = density(count, Number(capacity))
  return (
    <section className="showcase-panel demo-vision">
      <div className="demo-film">
        <canvas ref={canvas} hidden={count === null} aria-label="Detected pedestrians" />
        {count === null && <span role="status">{error || (source ? 'Loading YOLOX…' : 'Stopped')}</span>}
      </div>
      <div className="demo-settings">
        <small>YOLOX Nano · On device</small>
        <h1>
          {count ?? '—'} <Users size={34} aria-label="people" />
        </h1>
        <label>
          Zone capacity
          <input type="number" min="1" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        </label>
        <strong>{reading ? reading.percent + '% · ' + reading.level : '—'}</strong>
        <progress max="100" value={reading?.percent ?? 0} />
        {source ? (
          <button className="btn primary" onClick={() => start(null)}>
            <Square size={16} />
            Stop
          </button>
        ) : (
          <>
            <button className="btn primary" onClick={() => start('demo')}>
              <Play size={16} />
              Play demo
            </button>
            <button className="btn" onClick={() => start('camera')}>
              <Camera size={16} />
              Use camera
            </button>
          </>
        )}
        {source === 'demo' && <span className="sub">Local pedestrian footage</span>}
      </div>
    </section>
  )
}

const ticket = 'ROAMIQ-DEMO-NAPIER-001'
const museum = sample.places.places.find((p) => p.id === 'napier')!
const initial = { inside: false, paused: false, capacity: museum.capacity }
type Gate = typeof initial
function GateDemo({ admin, gate, update }: { admin: boolean; gate: Gate; update: (next: Gate) => void }) {
  const qr = useRef<HTMLCanvasElement>(null)
  const [message, setMessage] = useState('')
  const count = museum.occupancy + Number(gate.inside)
  function scan(entry: boolean) {
    const canvas = qr.current!
    const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    if (jsQR(pixels.data, pixels.width, pixels.height)?.data !== ticket)
      return setMessage('Unreadable ticket')
    if (entry === gate.inside) return setMessage(entry ? 'Already inside' : 'Entry required')
    if (entry && gate.paused) return setMessage('Entry paused')
    if (entry && count >= gate.capacity) return setMessage('At capacity')
    update({ ...gate, inside: entry })
    setMessage(entry ? 'Entry accepted' : 'Exit accepted')
  }
  return (
    <section className="showcase-panel demo-gate">
      <div className="demo-ticket">
        {admin ? (
          <img src="/map/napier-hero.jpg" alt="Napier Museum" />
        ) : (
          <QRCodeCanvas ref={qr} value={ticket} size={240} marginSize={4} title="Sample ticket" />
        )}
        <b>{admin ? 'Napier Museum' : 'Napier Museum · 001'}</b>
      </div>
      <div className="demo-settings">
        <small>{admin ? 'Admin' : 'QR scanner'} · Simulation</small>
        <h1>
          {count}
          <span> / {gate.capacity}</span>
        </h1>
        <progress max={gate.capacity} value={count} />
        {admin ? (
          <>
            <label>
              Capacity
              <input
                type="range"
                min={museum.occupancy}
                max="150"
                value={gate.capacity}
                onChange={(e) => update({ ...gate, capacity: Number(e.target.value) })}
              />
            </label>
            <button className="btn primary" onClick={() => update({ ...gate, paused: !gate.paused })}>
              {gate.paused ? 'Resume entry' : 'Pause entry'}
            </button>
            <a href="#scan">Test scanner →</a>
          </>
        ) : (
          <>
            <div className="demo-pair">
              <button className="btn primary" onClick={() => scan(true)}>
                Scan entry
              </button>
              <button className="btn" onClick={() => scan(false)}>
                Scan exit
              </button>
            </div>
            <strong role="status">
              {message || (gate.paused ? 'Entry paused' : gate.inside ? 'Inside' : 'Ready to scan')}
            </strong>
          </>
        )}
        <a href={admin ? '/operator' : '/scanner'} target="_blank" rel="noreferrer">
          Open {admin ? 'operator console' : 'gate scanner'} <ExternalLink size={14} />
        </a>
      </div>
    </section>
  )
}

function Databases() {
  const [places, setPlaces] = useState<Snapshot>()
  const [guide, setGuide] = useState<Walk>()
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    void Promise.allSettled([api<Snapshot>('/places'), api<Walk>('/walk')]).then(([sql, docs]) => {
      if (!active) return
      if (sql.status === 'fulfilled') setPlaces(sql.value)
      if (docs.status === 'fulfilled') setGuide(docs.value)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])
  return (
    <section className="demo-databases">
      <div>
        <small>Read only · Venue snapshot</small>
        <h2>SQLite</h2>
        {places ? (
          <table>
            <thead>
              <tr>
                <th>Place</th>
                <th>Inside</th>
                <th>Capacity</th>
              </tr>
            </thead>
            <tbody>
              {places.places.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.occupancy}</td>
                  <td>{p.capacity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>{loading ? 'Loading…' : 'Venue data unavailable'}</p>
        )}
      </div>
      <div>
        <small>Read only · Audio guide</small>
        <h2>TinyDB</h2>
        {guide ? (
          <table>
            <thead>
              <tr>
                <th>Stop</th>
                <th>Languages</th>
              </tr>
            </thead>
            <tbody>
              {guide.stops.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{Object.keys(s.tracks).join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>{loading ? 'Loading…' : 'Guide unavailable'}</p>
        )}
      </div>
    </section>
  )
}

export function Demo() {
  const [section, setSection] = useState(currentSection)
  const [gate, setGate] = useState(initial)
  const [revision, reset] = useState(0)
  useEffect(() => {
    document.title = 'RoamIQ · Presentation'
    const change = () => setSection(currentSection())
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  const occupancy = museum.occupancy + Number(gate.inside)
  const places = sample.places.places.map((p) =>
    p === museum
      ? {
          ...museum,
          occupancy,
          capacity: gate.capacity,
          level: density(occupancy, gate.capacity)!.level as Place['level'],
        }
      : p,
  )
  return (
    <div className="showcase">
      <header>
        <a className="brand" href="/" aria-label="Open visitor app">
          <img src="/tourism-logo.svg" alt="" />
          Roam<span>IQ</span>
        </a>
        <nav aria-label="Presentation">
          {sections.map(([key, name, Icon]) => (
            <a key={key} href={'#' + key} aria-current={section === key ? 'page' : undefined}>
              <Icon size={19} />
              {name}
            </a>
          ))}
        </nav>
        <button
          className="btn"
          onClick={() => {
            setGate(initial)
            reset((r) => r + 1)
          }}
          aria-label="Reset demo"
          title="Reset demo"
        >
          <RotateCcw size={18} />
          Reset
        </button>
      </header>
      <main key={revision} className={'showcase-' + section}>
        {section === 'map' ? (
          <DemoMap places={places} />
        ) : section === 'forecast' ? (
          <Forecast />
        ) : section === 'yolo' ? (
          <Yolo />
        ) : section === 'databases' ? (
          <Databases />
        ) : (
          <GateDemo key={section} admin={section === 'admin'} gate={gate} update={setGate} />
        )}
      </main>
    </div>
  )
}
