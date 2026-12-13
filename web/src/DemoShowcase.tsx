import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Cpu,
  Database,
  GitBranch,
  Layers,
  RefreshCw,
} from 'lucide-react'
import { api } from './data'
import type { Walk } from './contracts'

export interface DemoDbSnapshot {
  sqlite: {
    engine: string
    tables: Array<{ table: string; rows: number }>
    totalRows: number
    samples: Record<string, Array<Record<string, unknown>>>
  }
  tinydb: {
    engine: string
    file: string
    walk: Walk
  }
  cache: { hits: number; misses: number; entries: number }
  bus: { mode: string; configured: boolean; published: number; consumed: number; subject: string }
  forecastModel: {
    algorithm: string
    trees: number
    features: string[]
    trainingSamples: number
    validationSamples: number
    feedbackSamples: number
    mae: number
    trainedOn: string
    since: string
    validationFrom: string
    until: string
    peakHours: Record<string, number>
  }
}

interface DiagramNode {
  label: string
  sub?: string
  tone?: 'teal' | 'slate' | 'amber' | 'violet'
}

const NODE_TONES = {
  teal: { fill: '#e6f5f0', stroke: '#087367', text: '#0b4a42' },
  slate: { fill: '#f3f7f6', stroke: '#9ab0ac', text: '#142e30' },
  amber: { fill: '#fef7e6', stroke: '#d98316', text: '#6e3e00' },
  violet: { fill: '#eef2ff', stroke: '#4f63d2', text: '#1f2b6c' },
} as const

function StepDiagram({
  nodes,
  caption,
  compact = false,
}: {
  nodes: DiagramNode[]
  caption?: string
  compact?: boolean
}) {
  const w = compact ? 156 : 210
  const gap = compact ? 22 : 36
  const totalW = nodes.length * w + (nodes.length - 1) * gap
  return (
    <div className="deck-diagram">
      <svg viewBox={`0 0 ${totalW} 96`} role="img" aria-label={caption ?? nodes.map((n) => n.label).join(' to ')}>
        <defs>
          <marker id="deck-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 8 5 L 0 9 z" fill="#087367" />
          </marker>
        </defs>
        {nodes.map((n, i) => {
          const x = i * (w + gap)
          const tone = NODE_TONES[n.tone ?? (i === 0 ? 'slate' : i === nodes.length - 1 ? 'teal' : 'slate')]
          return (
            <g key={n.label + i}>
              {i > 0 && (
                <line
                  x1={x - gap + 4}
                  y1={48}
                  x2={x - 5}
                  y2={48}
                  stroke="#087367"
                  strokeWidth="2.5"
                  markerEnd="url(#deck-arrow)"
                />
              )}
              <rect
                x={x + 1}
                y={10}
                width={w - 2}
                height={76}
                rx={14}
                fill={tone.fill}
                stroke={tone.stroke}
                strokeWidth="2"
              />
              <text
                x={x + w / 2}
                y={n.sub ? 42 : 52}
                textAnchor="middle"
                fill={tone.text}
                fontSize={compact ? 15.5 : 14.5}
                fontWeight="700"
              >
                {n.label}
              </text>
              {n.sub && (
                <text
                  x={x + w / 2}
                  y={64}
                  textAnchor="middle"
                  fill="#4f6664"
                  fontSize={compact ? 12 : 11.5}
                  fontWeight="600"
                >
                  {n.sub}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function TopologySvg() {
  return (
    <div className="deck-diagram wide">
      <svg viewBox="0 0 932 270" role="img" aria-label="Full-stack MFE, BFF and Polyglot database architecture">
        <defs>
          <marker id="topo-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 8 5 L 0 9 z" fill="#087367" />
          </marker>
        </defs>
        <rect x="12" y="14" width="230" height="242" rx="16" fill="#f5faf8" stroke="#bdd6ce" strokeWidth="2" />
        <text x="28" y="40" fill="#087367" fontSize="13" fontWeight="800">CLIENT MFEs · PWA</text>
        {[
          ['3D Map + Zoo + Ranker', 'MapLibre · WebGL2 · Logistic'],
          ['YOLOX Nano Counter', '416×416 ONNX · WASM Worker'],
          ['Booking & QR Wallet', 'Idempotent Pass + Ratings'],
          ['Audio Guide MFE', '/guide/entry.js · SW Cache'],
        ].map(([t, s], i) => (
          <g key={t} transform={`translate(24, ${56 + i * 48})`}>
            <rect width="206" height="40" rx="10" fill="#ffffff" stroke="#c8ddd6" />
            <text x="12" y="18" fill="#142e30" fontSize="12.5" fontWeight="700">{t}</text>
            <text x="12" y="33" fill="#566b6c" fontSize="10.5">{s}</text>
          </g>
        ))}

        <line x1="244" y1="95" x2="318" y2="95" stroke="#087367" strokeWidth="2.5" markerEnd="url(#topo-arr)" />
        <text x="281" y="86" textAnchor="middle" fill="#087367" fontSize="10.5" fontWeight="700">REST + CSRF</text>
        <line x1="320" y1="175" x2="246" y2="175" stroke="#4f63d2" strokeWidth="2.5" markerEnd="url(#topo-arr)" />
        <text x="283" y="194" textAnchor="middle" fill="#4f63d2" fontSize="10.5" fontWeight="700">SSE /events</text>

        <rect x="322" y="14" width="256" height="242" rx="16" fill="#e6f5f0" stroke="#087367" strokeWidth="2" />
        <text x="338" y="40" fill="#087367" fontSize="13" fontWeight="800">FASTAPI BFF (/api/v1)</text>
        {[
          ['Auth & Security', 'scrypt · Cookie · CSRF · HMAC QR'],
          ['Booking & Gate Scans', 'BEGIN IMMEDIATE · scan_ledger'],
          ['Hybrid Crowd + ML', 'Random Forest · Thresholds'],
          ['MemoryCache + EventBus', 'TTL Cache · CDC Publisher'],
        ].map(([t, s], i) => (
          <g key={t} transform={`translate(334, ${56 + i * 48})`}>
            <rect width="232" height="40" rx="10" fill="#ffffff" stroke="#8dc2b4" />
            <text x="12" y="18" fill="#142e30" fontSize="12.5" fontWeight="700">{t}</text>
            <text x="12" y="33" fill="#566b6c" fontSize="10.5">{s}</text>
          </g>
        ))}

        <line x1="580" y1="74" x2="646" y2="74" stroke="#087367" strokeWidth="2.5" markerEnd="url(#topo-arr)" />
        <line x1="580" y1="152" x2="646" y2="152" stroke="#087367" strokeWidth="2.5" markerEnd="url(#topo-arr)" />
        <line x1="580" y1="222" x2="646" y2="222" stroke="#d98316" strokeWidth="2.5" markerEnd="url(#topo-arr)" />

        <rect x="650" y="20" width="268" height="84" rx="14" fill="#ffffff" stroke="#087367" strokeWidth="2" />
        <text x="666" y="45" fill="#087367" fontSize="13" fontWeight="800">SQLite WAL (17 Tables)</text>
        <text x="666" y="65" fill="#142e30" fontSize="12">bookings · tickets · scan_ledger · users</text>
        <text x="666" y="83" fill="#566b6c" fontSize="10.5">crowd_* · synthetic_history · CDC triggers</text>

        <rect x="650" y="116" width="268" height="66" rx="14" fill="#eef2ff" stroke="#4f63d2" strokeWidth="2" />
        <text x="666" y="141" fill="#1f2b6c" fontSize="13" fontWeight="800">TinyDB (guide.json)</text>
        <text x="666" y="161" fill="#3a457e" fontSize="12">Bilingual audio manifest &amp; transcripts</text>

        <rect x="650" y="194" width="268" height="62" rx="14" fill="#fef7e6" stroke="#d98316" strokeWidth="2" />
        <text x="666" y="218" fill="#6e3e00" fontSize="13" fontWeight="800">CDC Outbox → SSE / NATS</text>
        <text x="666" y="237" fill="#6e3e00" fontSize="11.5">change_log &amp; crowd_change_log replay</text>
      </svg>
    </div>
  )
}

export function ModelsSlide({ onOpenSection }: { onOpenSection: (sec: string) => void }) {
  const [snap, setSnap] = useState<DemoDbSnapshot>()
  useEffect(() => {
    let active = true
    void api<DemoDbSnapshot>('/demo/db')
      .then((d) => active && setSnap(d))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const rf = snap?.forecastModel
  const sources = (snap?.sqlite.samples.attraction_sources ?? []) as Array<{
    place_id: string
    primary_source: string
    low_threshold: number
    high_threshold: number
  }>

  return (
    <section className="deck-page" aria-label="ML models and usages">
      <div className="deck-head">
        <div>
          <small>AI &amp; ML ARCHITECTURE</small>
          <h1>3 Models · Server + On-Device</h1>
        </div>
        <div className="deck-chips">
          <span>Zero cloud frames</span>
          <span>Live feedback retrain</span>
          <span>Offline ranker</span>
        </div>
      </div>

      <div className="deck-grid three">
        <article className="deck-card">
          <div className="deck-card-top">
            <span className="deck-pill teal">
              <Brain size={14} /> Server ML
            </span>
            <b>Random Forest Regressor</b>
          </div>
          <StepDiagram
            compact
            nodes={[
              { label: '180d + Weather', sub: '12 features · 35× fb' },
              { label: '40-Tree Forest', sub: rf ? `MAE ${rf.mae}%` : 'depth 12', tone: 'teal' },
              { label: 'Hourly % + Wait', sub: 'Smart Pass + Bands' },
            ]}
          />
          <ul className="deck-facts">
            <li>
              <span>Train / Val rows</span>
              <b>{rf ? `${rf.trainingSamples.toLocaleString()} / ${rf.validationSamples.toLocaleString()}` : '14,400 / 2,880'}</b>
            </li>
            <li>
              <span>Visitor feedback</span>
              <b>{rf ? `${rf.feedbackSamples} ratings (35× weight)` : 'crowd_feedback'}</b>
            </li>
            <li>
              <span>Features</span>
              <b>{rf ? rf.features.length : 12} inputs</b>
            </li>
            <li>
              <span>Used in</span>
              <b>Forecast · Booking · Map bands</b>
            </li>
          </ul>
          {sources.length > 0 && (
            <div className="deck-mini-table">
              {sources.map((s) => (
                <span key={s.place_id}>
                  <b>{s.place_id}</b> {s.primary_source} ({s.low_threshold}–{s.high_threshold}%)
                </span>
              ))}
            </div>
          )}
          <button className="btn" onClick={() => onOpenSection('forecast')}>
            Open live Forecast <ArrowRight size={15} />
          </button>
        </article>

        <article className="deck-card">
          <div className="deck-card-top">
            <span className="deck-pill violet">
              <Cpu size={14} /> Edge Vision
            </span>
            <b>YOLOX Nano ONNX</b>
          </div>
          <StepDiagram
            compact
            nodes={[
              { label: 'Video / Camera', sub: '416×416 canvas' },
              { label: 'YOLOX WASM', sub: '3.66 MB · Strides 8/16/32', tone: 'violet' },
              { label: 'NMS Headcount', sub: 'Score ≥0.35 · IoU ≤0.45' },
            ]}
          />
          <ul className="deck-facts">
            <li>
              <span>Runtime</span>
              <b>onnxruntime-web Worker</b>
            </li>
            <li>
              <span>Target class</span>
              <b>COCO class 0 (person)</b>
            </li>
            <li>
              <span>Server fallback</span>
              <b>OpenCV HOGDescriptor</b>
            </li>
            <li>
              <span>Used in</span>
              <b>ParkPanel · Operator · #yolo</b>
            </li>
          </ul>
          <button className="btn" onClick={() => onOpenSection('yolo')}>
            Open live YOLOX <ArrowRight size={15} />
          </button>
        </article>

        <article className="deck-card">
          <div className="deck-card-top">
            <span className="deck-pill amber">
              <Brain size={14} /> On-Device ML
            </span>
            <b>Logistic Regression Ranker</b>
          </div>
          <StepDiagram
            compact
            nodes={[
              { label: '6 Features', sub: 'Fare · Dist · Crowd' },
              { label: '7-Weight SGD', sub: '180 epochs · lr 0.08', tone: 'amber' },
              { label: 'Personal Picks', sub: 'Thumbs · localStorage' },
            ]}
          />
          <ul className="deck-facts">
            <li>
              <span>Cold start</span>
              <b>18 choices · L2 0.07</b>
            </li>
            <li>
              <span>Personalization</span>
              <b>Interest + spot bias weights</b>
            </li>
            <li>
              <span>Network calls</span>
              <b>0 (runs 100% offline)</b>
            </li>
            <li>
              <span>Used in</span>
              <b>“For you” panel (32 spots)</b>
            </li>
          </ul>
          <a className="btn" href="/">
            Open “For you” on Map <ArrowRight size={15} />
          </a>
        </article>
      </div>
    </section>
  )
}

const SAMPLE_TABS = [
  ['places', 'places'],
  ['attraction_sources', 'sources & thresholds'],
  ['crowd_observations', 'crowd_observations'],
  ['slots', 'slots'],
  ['change_log', 'change_log (CDC)'],
  ['crowd_change_log', 'crowd_change_log (CDC)'],
  ['venue_events', 'venue_events'],
  ['synthetic_history', 'synthetic_history'],
] as const

export function DatabasesSlide() {
  const [snap, setSnap] = useState<DemoDbSnapshot>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTable, setActiveTable] = useState<string>('places')
  const [rawSql, setRawSql] = useState(false)
  const [rawTiny, setRawTiny] = useState(false)
  const [browserState, setBrowserState] = useState<{ caches: string[]; packFiles: number; localKeys: string[] }>({
    caches: [],
    packFiles: 0,
    localKeys: [],
  })

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api<DemoDbSnapshot>('/demo/db')
      setSnap(data)
    } catch {
      setError('Backend offline — start FastAPI via demo.py to inspect live SQLite & TinyDB rows.')
    } finally {
      setLoading(false)
    }
    try {
      const cacheNames = 'caches' in window ? await caches.keys() : []
      let packFiles = 0
      const activeCache = cacheNames.find((n) => n.startsWith('roamiq-walk-'))
      if (activeCache) packFiles = (await (await caches.open(activeCache)).keys()).length
      const localKeys = Object.keys(localStorage).filter((k) => k.startsWith('roamiq.'))
      setBrowserState({ caches: cacheNames, packFiles, localKeys })
    } catch {
      // Ignore storage access errors
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const rows = snap?.sqlite.samples[activeTable] ?? []
  const cols = rows.length ? Object.keys(rows[0]) : []

  return (
    <section className="deck-page" aria-label="Live polyglot database output">
      <div className="deck-head">
        <div>
          <small>POLYGLOT PERSISTENCE · LIVE QUERY OUTPUT</small>
          <h1>SQLite WAL · TinyDB · Cache</h1>
        </div>
        <button className="btn" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={15} />
          {loading ? 'Refreshing…' : 'Refresh live DB'}
        </button>
      </div>

      {error && (
        <p className="deck-alert" role="status">
          {error}
        </p>
      )}

      {snap && (
        <div className="deck-kpis">
          <div>
            <small>SQLite WAL</small>
            <b>{snap.sqlite.tables.length} tables</b>
            <span>{snap.sqlite.totalRows.toLocaleString()} total rows</span>
          </div>
          <div>
            <small>TinyDB ({snap.tinydb.file})</small>
            <b>{snap.tinydb.walk.stops.length} stops</b>
            <span>v{snap.tinydb.walk.version} · 6 MP3 tracks</span>
          </div>
          <div>
            <small>MemoryCache</small>
            <b>{snap.cache.hits} hits</b>
            <span>
              {snap.cache.misses} misses · {snap.cache.entries} keys
            </span>
          </div>
          <div>
            <small>EventBus CDC</small>
            <b>{snap.bus.mode}</b>
            <span>
              {snap.bus.published} pub · {snap.bus.consumed} sub
            </span>
          </div>
        </div>
      )}

      <div className="deck-grid two">
        <article className="deck-card">
          <div className="deck-card-top">
            <span className="deck-pill teal">
              <Database size={14} /> SQLite WAL (roamiq.sqlite3)
            </span>
            <button className="deck-mini-btn" onClick={() => setRawSql(!rawSql)}>
              {rawSql ? 'Table view' : 'Raw JSON'}
            </button>
          </div>

          {snap && (
            <>
              <div className="db-count-strip" aria-label="SQLite table row counts">
                {snap.sqlite.tables.map((t) => (
                  <span key={t.table}>
                    {t.table} <b>{t.rows.toLocaleString()}</b>
                  </span>
                ))}
              </div>

              <div className="db-tabs" role="tablist" aria-label="SQLite table samples">
                {SAMPLE_TABS.map(([id, label]) => (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={activeTable === id}
                    onClick={() => setActiveTable(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {rawSql ? (
                <pre className="db-json">{JSON.stringify(rows, null, 2)}</pre>
              ) : rows.length ? (
                <div className="db-scroll">
                  <table>
                    <thead>
                      <tr>
                        {cols.map((c) => (
                          <th key={c}>{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={i}>
                          {cols.map((c) => (
                            <td key={c}>{String(r[c] ?? '—')}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="db-empty">0 rows yet in <code>{activeTable}</code> (trigger inserts on scan/ingest).</p>
              )}
            </>
          )}
        </article>

        <article className="deck-card">
          <div className="deck-card-top">
            <span className="deck-pill violet">
              <Database size={14} /> TinyDB (guide.json) + Browser Storage
            </span>
            <button className="deck-mini-btn" onClick={() => setRawTiny(!rawTiny)}>
              {rawTiny ? 'Table view' : 'Raw JSON'}
            </button>
          </div>

          {snap && (
            <>
              {rawTiny ? (
                <pre className="db-json">{JSON.stringify(snap.tinydb.walk, null, 2)}</pre>
              ) : (
                <div className="db-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Stop</th>
                        <th>Tracks</th>
                        <th>Transcript sample</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snap.tinydb.walk.stops.map((s) => (
                        <tr key={s.id}>
                          <td>{s.name}</td>
                          <td>{Object.keys(s.tracks).join(' · ')}</td>
                          <td>{s.tracks['en-IN'].transcript.slice(0, 52)}…</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          <div className="db-browser">
            <strong>Browser Storage (Client)</strong>
            <span>
              Cache Storage: <b>{browserState.caches.length ? browserState.caches.join(', ') : 'none saved'}</b>
              {browserState.packFiles > 0 ? ` (${browserState.packFiles} files)` : ''}
            </span>
            <span>
              localStorage keys: <b>{browserState.localKeys.length ? browserState.localKeys.join(', ') : 'default'}</b>
            </span>
          </div>
        </article>
      </div>
    </section>
  )
}

export function FlowsSlide() {
  return (
    <section className="deck-page" aria-label="Architecture and data flows">
      <div className="deck-head">
        <div>
          <small>HOW THINGS WORK · ARCHITECTURE DIAGRAMS</small>
          <h1>End-to-End Flows</h1>
        </div>
        <div className="deck-chips">
          <span>MFE + BFF</span>
          <span>SQLite CDC</span>
          <span>Anti-Double-Counting</span>
        </div>
      </div>

      <article className="deck-card">
        <div className="deck-card-top">
          <span className="deck-pill teal">
            <GitBranch size={14} /> 1. System Topology
          </span>
          <b>Browser MFEs ↔ FastAPI BFF ↔ Polyglot Stores</b>
        </div>
        <TopologySvg />
      </article>

      <div className="deck-grid three">
        <article className="deck-card">
          <div className="deck-card-top">
            <span className="deck-pill teal">2. Gate Scan → CDC → Map</span>
          </div>
          <StepDiagram
            compact
            nodes={[
              { label: 'HMAC QR Scan', sub: 'ticket + clock' },
              { label: 'SQLite Trigger', sub: 'change_log', tone: 'teal' },
              { label: 'SSE /events', sub: 'Map updates' },
            ]}
          />
        </article>

        <article className="deck-card">
          <div className="deck-card-top">
            <span className="deck-pill violet">3. Hybrid Crowd Fusion</span>
          </div>
          <StepDiagram
            compact
            nodes={[
              { label: 'QR / YOLOX / GPS', sub: 'Normalized feeds' },
              { label: '1 Primary / Venue', sub: 'attraction_sources', tone: 'violet' },
              { label: 'No Double Count', sub: 'Aux separate' },
            ]}
          />
        </article>

        <article className="deck-card">
          <div className="deck-card-top">
            <span className="deck-pill amber">4. 3D Map + Offline Audio</span>
          </div>
          <StepDiagram
            compact
            nodes={[
              { label: 'MapLibre + WebGL2', sub: 'Zoo + humans' },
              { label: '44 Zoo + 6 MP3s', sub: 'Piper EN + ML', tone: 'amber' },
              { label: 'SW Cache', sub: 'Offline playback' },
            ]}
          />
        </article>
      </div>
    </section>
  )
}

interface RequirementSlide {
  num: number
  title: string
  pts: string
  mode: 'Live' | 'Diagram'
  nodes: DiagramNode[]
  items: string[]
}

const REQUIREMENTS: readonly RequirementSlide[] = [
  {
    num: 1,
    title: 'Cross-Platform Front End',
    pts: '10 pts',
    mode: 'Live',
    nodes: [
      { label: 'React 19 + TypeScript', sub: 'Single codebase' },
      { label: 'Responsive PWA', sub: '320px–1366px + SW', tone: 'teal' },
      { label: 'Web · Mobile · LAN HTTPS', sub: 'demo.py --lan --https' },
    ],
    items: ['Responsive tokens.css & visitor.css', 'Installable PWA manifest.webmanifest + sw.js', '2D SVG fallback when WebGL absent'],
  },
  {
    num: 2,
    title: 'MFE & BFF Architecture',
    pts: '10 pts',
    mode: 'Live',
    nodes: [
      { label: 'Explore · Wallet · Ops', sub: 'Host shell modules' },
      { label: 'Guide MFE', sub: '/guide/entry.js bundle', tone: 'violet' },
      { label: 'FastAPI BFF', sub: '/api/v1 orchestration', tone: 'teal' },
    ],
    items: ['Independent guide/ Vite library MFE', 'Same-origin /api/v1 BFF proxy', 'Role-isolated /operator and /scanner routes'],
  },
  {
    num: 3,
    title: 'BFF API Protocol',
    pts: '10 pts',
    mode: 'Live',
    nodes: [
      { label: 'REST JSON + CSRF', sub: 'Idempotency-Key header' },
      { label: 'OpenAPI /docs', sub: 'Pydantic 422/409 guards', tone: 'teal' },
      { label: 'SSE /api/v1/events', sub: 'Live occupancy push' },
    ],
    items: ['places, slots, bookings, crowd, walk, admin', 'Atomic Idempotency-Key checkout retry', 'Structured {code, message} API errors'],
  },
  {
    num: 4,
    title: 'Caching Mechanism',
    pts: '10 pts',
    mode: 'Live',
    nodes: [
      { label: 'GET /places · /slots', sub: 'TTL key lookup' },
      { label: 'MemoryCache Hit', sub: '<1ms · mtime walk key', tone: 'teal' },
      { label: 'Write Invalidate', sub: 'Booking / Scan / Feedback' },
    ],
    items: ['api/app/cache.py TTL cache + hit/miss metrics', 'Cache invalidation on writes & event edits', 'Browser Cache Storage SHA-256 offline pack'],
  },
  {
    num: 5,
    title: 'Polyglot Persistence',
    pts: '10 pts',
    mode: 'Live',
    nodes: [
      { label: 'SQLite WAL', sub: '17 relational tables', tone: 'teal' },
      { label: 'TinyDB (guide.json)', sub: 'NoSQL audio docs', tone: 'violet' },
      { label: 'Browser Cache + Store', sub: 'Offline pack + prefs', tone: 'amber' },
    ],
    items: ['SQLite: bookings, tickets, scan_ledger, crowd_*', 'TinyDB: bilingual walk manifest & transcripts', 'localStorage: on-device For You ranker ratings'],
  },
  {
    num: 6,
    title: 'Event Streaming & CDC',
    pts: '10 pts',
    mode: 'Live',
    nodes: [
      { label: 'INSERT scan / obs', sub: 'SQLite transaction' },
      { label: 'AFTER INSERT Trigger', sub: 'change_log outbox', tone: 'teal' },
      { label: 'EventBus → SSE / NATS', sub: 'Guaranteed replay' },
    ],
    items: ['accepted_scan_cdc & crowd_observation_cdc triggers', 'Outbox published=0 recovery in main.py', 'Optional NATS JetStream + public SSE fallback'],
  },
  {
    num: 7,
    title: 'Code Review & Security Scans',
    pts: '10 pts',
    mode: 'Live',
    nodes: [
      { label: 'ESLint · Ruff · Bandit', sub: 'Static + SAST checks' },
      { label: 'pip-audit · npm audit', sub: '0 high vulnerabilities', tone: 'teal' },
      { label: 'scrypt · CSRF · HMAC QR', sub: 'Param SQL + throttling' },
    ],
    items: ['HMAC-signed QR payloads (itsdangerous)', 'HttpOnly cookies + CSRF + 5-fail IP lockout', 'GitHub Actions CI + 62 Pytest + 16 E2E'],
  },
  {
    num: 8,
    title: 'Observability & Alerting',
    pts: '10 pts',
    mode: 'Live',
    nodes: [
      { label: 'Request & Scan Timer', sub: 'x-request-id + ms' },
      { label: '/admin/metrics + Audit', sub: 'JSON logs + DB trail', tone: 'teal' },
      { label: 'rejectionAlert ≥3/60s', sub: 'Live operator banner', tone: 'amber' },
    ],
    items: ['Per-request latency + JSON structured logs', 'audit_log for every slot/day/booking change', 'Automatic scan rejection spike alert'],
  },
  {
    num: 9,
    title: 'Deployment & Scaling Strategy',
    pts: '10 pts',
    mode: 'Diagram',
    nodes: [
      { label: 'CDN Edge + LB', sub: 'PWA + Guide MFE static' },
      { label: 'Auto-Scaled BFF Pods', sub: 'Stateless FastAPI', tone: 'teal' },
      { label: 'Managed PG + Redis + NATS', sub: 'Multi-AZ + Read Replicas', tone: 'violet' },
    ],
    items: ['Horizontal stateless BFF pods behind TLS LB', 'SQLite → PostgreSQL + Redis + NATS JetStream', 'Active-passive regional failover + read replicas'],
  },
  {
    num: 10,
    title: 'Legacy System Integration',
    pts: '10 pts',
    mode: 'Diagram',
    nodes: [
      { label: 'SQLite / BFF Ledger', sub: 'Daily entry counts' },
      { label: 'SOAP Sync Adapter', sub: 'Idempotent XML worker', tone: 'amber' },
      { label: 'On-Prem Java / SOAP', sub: 'Tourism Board Server', tone: 'slate' },
    ],
    items: ['Outbox reconciliation adapter over VPN/mTLS', 'Maps scan_ledger totals to legacy XML/SOAP WSDL', 'Non-blocking queue retries when SOAP is slow'],
  },
]

export function RequirementsSlide() {
  const [idx, setIdx] = useState(0)
  const req = REQUIREMENTS[idx]
  return (
    <section className="deck-page" aria-label="Technical requirements implementation">
      <div className="deck-head">
        <div>
          <small>HACKATHON SPECIFICATION · 10 × 10 = 100 POINTS</small>
          <h1>Requirements Implementation</h1>
        </div>
        <div className="deck-stepper">
          <button
            className="btn"
            aria-label="Previous requirement"
            onClick={() => setIdx((i) => (i - 1 + REQUIREMENTS.length) % REQUIREMENTS.length)}
          >
            <ArrowLeft size={16} />
          </button>
          <b>
            {req.num} / {REQUIREMENTS.length}
          </b>
          <button
            className="btn"
            aria-label="Next requirement"
            onClick={() => setIdx((i) => (i + 1) % REQUIREMENTS.length)}
          >
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

      <div className="req-pills" role="tablist" aria-label="Requirements 1 to 10">
        {REQUIREMENTS.map((r, i) => (
          <button key={r.num} role="tab" aria-selected={idx === i} onClick={() => setIdx(i)}>
            <b>#{r.num}</b> {r.title}
          </button>
        ))}
      </div>

      <article className="deck-card req-focus">
        <div className="deck-card-top">
          <span className={'deck-pill ' + (req.mode === 'Live' ? 'teal' : 'amber')}>
            <CheckCircle2 size={14} /> Req #{req.num} · {req.pts} · {req.mode}
          </span>
          <h2>{req.title}</h2>
        </div>

        <StepDiagram nodes={req.nodes} caption={`${req.title} flow`} />

        <ul className="req-bullets">
          {req.items.map((item) => (
            <li key={item}>
              <Layers size={14} /> {item}
            </li>
          ))}
        </ul>
      </article>
    </section>
  )
}
