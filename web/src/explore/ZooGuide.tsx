import { AudioSwitch, nearby, useAudioEnabled, useLocation, visitAnimal, visitEntrance } from './Location'
import { getZooAudioStop } from './zooAudio'
import { useRef, useEffect, useState, useMemo } from 'react'
import { PawPrint, X, Users, ArrowRight, Plus, Minus } from 'lucide-react'
import { entrance, quietChoice, stops, routesFrom, zooCrowd } from './zoo'
import { zooLayers } from './zooLayers'
import { ZooAnimals } from './ZooAnimals'
import { getZooAudioStopByExhibit } from './zooAudio'
import { ZooAudioStop } from './ZooAudioStop'
import './zoo.css'

const labels: Record<string, string> = {
  'Lion-tailed macaque': 'Macaque',
  'Nilgiri langur': 'Langur',
  'Spotted deer': 'Deer',
  'Aquatic aviary': 'Aviary',
  'Sloth bear': 'Bear',
  Crocodiles: 'Crocs',
  'Butterfly park': 'Butterfly',
  Blackbuck: 'Buck',
}
export function ZooGuide({ close, pickLocation = false }: { close: () => void; pickLocation?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(Date.now)
  const current = nearby(useLocation())
  const enabled = useAudioEnabled()
  const [demo, setDemo] = useState(pickLocation)
  const start = current.animal
    ? (getZooAudioStop(current.animal).exhibitIndex ?? undefined)
    : current.id === 'zoo'
      ? entrance
      : undefined
  function move(index?: number) {
    const exhibit = index !== undefined && index !== entrance ? getZooAudioStopByExhibit(index) : undefined
    if (exhibit) visitAnimal(exhibit.id)
    else visitEntrance(index === entrance ? 'zoo' : undefined)
  }
  const from = start ?? entrance
  const [visited, mark] = useState<number[]>([])
  const [choice, pick] = useState<number>()
  const [zoom, scale] = useState(1)
  const [layerId, setLayer] = useState(0)
  const layer = zooLayers[layerId]
  const [moving, animate] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const { width, height, points, anchors } = layer
  const [pins, show] = useState(true)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    const timer = setInterval(() => setNow(Date.now()), 5000)
    return () => {
      clearInterval(timer)
      el.close()
    }
  }, [])
  const rows = zooCrowd(now)
  const routes = useMemo(() => routesFrom(from), [from])
  const best = quietChoice(rows, from, visited, routes)
  const target = choice === undefined ? best : rows[choice]
  const targetAudio = current.animal
    ? getZooAudioStop(current.animal)
    : choice !== undefined
      ? getZooAudioStopByExhibit(choice)
      : undefined
  const route = routes[target?.index ?? entrance].path
  const name = (i: number) => rows[i]?.species ?? 'Zoo entrance'
  const line = route.map((i) => points[i].join(',')).join(' ')
  function focus(index: number, z: number) {
    scale(z)
    requestAnimationFrame(() => {
      const view = pane.current
      if (!view) return
      const [x, y] = points[index]
      view.scrollTo({
        left: (x / width) * view.scrollWidth - view.clientWidth / 2,
        top: (y / height) * view.scrollHeight - view.clientHeight / 2,
      })
    })
  }
  function select(index: number | undefined) {
    pick(index)
    if (zoom > 1) focus(index ?? best?.index ?? entrance, zoom)
  }
  return (
    <dialog className="zoo-guide" ref={dialog} onCancel={close} aria-label="Thiruvananthapuram Zoo">
      <div className="zoo-top">
        <div>
          <small>SIMULATED VISITORS · 5 SEC UPDATES</small>
          <h2>Thiruvananthapuram Zoo</h2>
        </div>
        <button className="btn" aria-label="Close zoo map" onClick={close}>
          <X size={19} />
        </button>
      </div>
      <div className="zoo-body">
        <div className="zoo-map">
          <div ref={pane} className="zoo-scroll">
            <div
              data-layer={layer.file}
              className="zoo-land"
              data-fit={zoom === 1}
              style={{ width: zoom * 100 + '%' }}
            >
              <img
                src={'/map/' + layer.file + '.png'}
                alt={layer.title + ' · Zoo paths and animal enclosures'}
              />
              {pins && (
                <>
                  <svg viewBox={'0 0 ' + width + ' ' + height} aria-hidden="true">
                    {start !== undefined && (
                      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
                        <polyline points={line} stroke="white" strokeWidth="22" />
                        <polyline points={line} stroke="#00534a" strokeWidth="15" />
                        <polyline
                          points={line}
                          stroke="#a7ffd6"
                          strokeWidth="6"
                          strokeDasharray="9 19"
                          className="zoo-flow"
                        />
                      </g>
                    )}
                    {rows.map((r) => (
                      <g key={r.index}>
                        {Array.from({ length: Math.ceil(r.count / 3) }, (_, i) => {
                          const x = points[r.index][0] + Math.cos(i * 2.4) * (anchors ? 18 : 26),
                            y = points[r.index][1] + Math.sin(i * 2.4) * (anchors ? 14 : 21)
                          return (
                            <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
                              <rect
                                x="-4"
                                width="8"
                                height="13"
                                rx="3"
                                fill={['#ba4035', '#20567d', '#efac26'][i % 3]}
                                stroke="white"
                              />
                              <circle cy="-3" r="4" fill="#593d30" />
                            </g>
                          )
                        })}
                      </g>
                    ))}
                    {start !== undefined && (
                      <circle
                        cx={points[from][0]}
                        cy={points[from][1]}
                        r="17"
                        fill="#195ed6"
                        stroke="white"
                        strokeWidth="6"
                      />
                    )}
                  </svg>
                  {anchors && (
                    <ZooAnimals anchors={anchors} moving={moving} scene={layer.file === 'zoo-skeleton'} />
                  )}
                  {layer.file === 'zoo-skeleton' && (
                    <>
                      <span className="zoo-landmark zoo-lake">Zoo lake</span>
                      <span className="zoo-landmark zoo-gallery">Sree Chithra Art Gallery</span>
                      <span className="zoo-landmark zoo-gate">Zoo entrance</span>
                    </>
                  )}
                  {rows.map((r) => (
                    <button
                      key={r.index}
                      className="animal-pin"
                      style={{
                        left: ((anchors?.[r.index][2] ?? r.x) * 100) / width + '%',
                        top: ((anchors?.[r.index][3] ?? r.y) * 100) / height + '%',
                      }}
                      aria-pressed={r.index === target?.index}
                      onClick={() => {
                        if (demo) {
                          move(r.index)
                          if (pickLocation) close()
                          pick(undefined)
                        } else select(r.index)
                      }}
                      aria-label={r.species + ', ' + r.percent + '% occupied'}
                    >
                      <strong>{zoom === 1 || anchors ? (labels[r.species] ?? r.species) : r.species}</strong>
                      <small data-band={r.percent < 40 ? 'low' : r.percent < 75 ? 'mid' : 'high'}>
                        <Users size={11} />
                        {r.percent}%
                      </small>
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
          <div className="zoo-buttons">
            <button
              aria-label="Zoom in on zoo"
              disabled={zoom === 3}
              onClick={() => focus(target?.index ?? entrance, zoom + 1)}
            >
              <Plus size={17} />
            </button>
            <button
              aria-label="Zoom out of zoo"
              disabled={zoom === 1}
              onClick={() => focus(target?.index ?? entrance, zoom - 1)}
            >
              <Minus size={17} />
            </button>
            <button onClick={() => show(!pins)}>{pins ? 'Original map' : 'Crowd map'}</button>
          </div>
        </div>
        <div className="zoo-info">
          <div className="zoo-layers" role="group" aria-label="Zoo map style">
            {zooLayers.map((l, i) => (
              <button
                key={l.file}
                aria-pressed={i === layerId}
                onClick={() => {
                  setLayer(i)
                  scale(1)
                  show(true)
                }}
              >
                {l.title}
              </button>
            ))}
          </div>
          {anchors && pins && (
            <button className="animal-motion" onClick={() => animate(!moving)}>
              <PawPrint size={15} />
              {moving ? 'Pause animals' : 'Animate animals'}
            </button>
          )}
          <AudioSwitch />
          {start === undefined && <small>Choose a starting point to see the suggested zoo route.</small>}
          <label>
            <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} /> Demo · tap
            map to set location
          </label>
          <label>
            Walking from
            <select
              value={start ?? ''}
              onChange={(e) => {
                move(e.target.value === '' ? undefined : +e.target.value)
                pick(undefined)
                scale(1)
              }}
            >
              <option value="">Select current location</option>
              {stops.slice(0, entrance + 1).map((_, i) => (
                <option key={i} value={i}>
                  {name(i)}
                </option>
              ))}
            </select>
          </label>
          {enabled && targetAudio && (
            <div>
              <small>
                {current.animal ? 'CURRENT AUDIO STOP' : 'AUDIO PREVIEW'} · {targetAudio.nameEn}
              </small>
              <ZooAudioStop compact stop={targetAudio} />
            </div>
          )}
          <label>
            Exhibit
            <select
              value={choice ?? ''}
              onChange={(e) => {
                show(true)
                select(e.target.value === '' ? undefined : +e.target.value)
              }}
            >
              <option value="">Suggest a quiet stop</option>
              {rows.map((r) => (
                <option key={r.index} value={r.index}>
                  {r.species} · {r.percent}%
                </option>
              ))}
            </select>
          </label>
          {target ? (
            <>
              <div>
                <small>{choice === undefined ? 'QUIET PICK' : 'SELECTED EXHIBIT'}</small>
                <h3>{target.species}</h3>
                <strong>
                  {target.count} of {target.capacity} visitors · {target.percent}%
                </strong>
                <progress max={target.capacity} value={target.count} />
              </div>
            </>
          ) : (
            <strong>Visit complete · Return to the gate</strong>
          )}
          {start !== undefined && (
            <div className="zoo-steps">
              {route
                .filter((i) => i <= entrance || i === 40 || i === 28 || i === 31)
                .map((i, k) => (
                  <span key={i}>
                    {k > 0 && <ArrowRight size={13} />}
                    {i === 40 ? 'Coffee shop' : i === 28 ? 'Lakeside' : i === 31 ? 'Lake bend' : name(i)}
                  </span>
                ))}
            </div>
          )}
          {target &&
            (choice === undefined ? (
              <button
                className="btn primary"
                onClick={() => {
                  show(true)
                  select(target.index)
                }}
              >
                Keep this route
              </button>
            ) : (
              <button
                className="btn primary"
                onClick={() => {
                  move(target.index)
                  mark([...new Set([...visited, target.index])])
                  pick(undefined)
                  scale(1)
                  show(true)
                }}
              >
                I’m here · Next stop
              </button>
            ))}
          {choice !== undefined && best && best.index !== choice && target && (
            <button
              className="btn"
              onClick={() => {
                show(true)
                select(best.index)
              }}
            >
              <PawPrint size={15} />
              {best.percent < target.percent ? 'Quieter' : 'Suggested'} · {best.species} {best.percent}%
            </button>
          )}
          <div className="zoo-foot">
            <span>
              {visited.length} / {rows.length} visited
            </span>
            <button
              onClick={() => {
                move(undefined)
                mark([])
                pick(undefined)
                scale(1)
                show(true)
              }}
            >
              Restart
            </button>
          </div>
        </div>
      </div>
      <footer>
        {layer.file === 'zoo-guide' ? 'Generated illustration · ' : ''}Blue dot = chosen start. Paths and
        capacities are illustrative. Follow signs on site.{' '}
        <a
          href="https://www.museumandzoo.kerala.gov.in/eng/index.php/thiruvananthapuram-zoo"
          target="_blank"
          rel="noreferrer"
        >
          Zoo collection
        </a>
      </footer>
    </dialog>
  )
}
