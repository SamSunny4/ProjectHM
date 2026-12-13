import { Forecast } from './Forecast'
import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  CheckSquare,
  Cpu,
  Database,
  ExternalLink,
  GitBranch,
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
import { sample, useFeed } from './data'
import type { CrowdSnapshot, Place } from './contracts'
import { detect, type Source } from './counter/detector'
import { density } from './counter/count'
import { MapView } from './explore/MapView'
import { usePark } from './explore/park'
import { TRIVANDRUM_SPOTS as catalog } from './explore/trivandrumSpots'
import './explore/Explore.css'
import { ZooGuide } from './explore/ZooGuide'
import { DatabasesSlide, FlowsSlide, ModelsSlide, RequirementsSlide } from './DemoShowcase'
import './demo.css'

const sections = [
  ['map', 'Map', Map],
  ['yolo', 'YOLO', Video],
  ['forecast', 'Forecast', Users],
  ['models', 'Models', Cpu],
  ['scan', 'Scan', ScanLine],
  ['admin', 'Admin', SlidersHorizontal],
  ['databases', 'Databases', Database],
  ['flows', 'Flows', GitBranch],
  ['requirements', 'Reqs 1–10', CheckSquare],
] as const
function currentSection() {
  return sections.find(([key]) => location.hash === '#' + key)?.[0] ?? 'map'
}

function DemoMap({ places: base }: { places: Place[] }) {
  const park = usePark(base)
  const { places } = park
  const crowd = useFeed<CrowdSnapshot>('/crowd', sample.crowd)
  const zooCrowd = crowd.data?.records.find((record) => record.placeId === 'zoo')
  const spots = catalog.map((s) => {
    if (s.id === 'zoo' && zooCrowd)
      return {
        ...s,
        syntheticOccupancy: zooCrowd.count,
        capacity: zooCrowd.capacity,
        syntheticLevel: zooCrowd.level ?? s.syntheticLevel,
      }
    const p = places.find((p) => p.id === s.id)
    return p ? { ...s, syntheticOccupancy: p.occupancy, capacity: p.capacity, syntheticLevel: p.level } : s
  })
  const [zoo, openZoo] = useState(false)
  const [city, setCity] = useState(false)
  const [selected, setSelected] = useState('napier')
  const [focus, setFocus] = useState<Place | (typeof spots)[number]>()
  const choices = city ? spots : [...places, ...spots.filter((s) => s.id === 'zoo')]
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
        <a href="#models">Model spec &amp; usage →</a>
      </div>
    </section>
  )
}

const ticket = 'ROAMIO-DEMO-NAPIER-001'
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

export function Demo() {
  const [section, setSection] = useState(currentSection)
  const [gate, setGate] = useState(initial)
  const [revision, reset] = useState(0)
  useEffect(() => {
    document.title = 'Roamio · Presentation'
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
          Roam<span>io</span>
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
        ) : section === 'models' ? (
          <ModelsSlide
            onOpenSection={(sec) => {
              location.hash = '#' + sec
            }}
          />
        ) : section === 'databases' ? (
          <DatabasesSlide />
        ) : section === 'flows' ? (
          <FlowsSlide />
        ) : section === 'requirements' ? (
          <RequirementsSlide />
        ) : (
          <GateDemo key={section} admin={section === 'admin'} gate={gate} update={setGate} />
        )}
      </main>
    </div>
  )
}
