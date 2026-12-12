import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronRight, ThumbsDown, ThumbsUp, X, MapPin, Footprints } from 'lucide-react'
import { defaults, interests, recommend, type Preferences } from './recommend'
import type { TrivandrumSpot } from './trivandrumSpots'
import './suggestions.css'

const key = 'roamiq.preferences.v1'
function read(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      saved &&
      typeof saved.budget === 'number' &&
      typeof saved.minutes === 'number' &&
      typeof saved.distance === 'number' &&
      interests.includes(saved.interest) &&
      saved.ratings &&
      typeof saved.ratings === 'object'
    )
      return saved
  } catch {
    /* Private browsing may restrict storage. */
  }
  return defaults
}
export function Suggestions({
  origin,
  spots,
  stamp,
  close,
  choose,
  stale,
}: {
  origin: TrivandrumSpot
  spots: TrivandrumSpot[]
  stamp: string
  close: () => void
  choose: (spot: TrivandrumSpot) => void
  stale?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [prefs, setPrefs] = useState(read)
  const [temporary, setTemporary] = useState(false)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  function change(next: Preferences) {
    setPrefs(next)
    try {
      if (next === defaults) localStorage.removeItem(key)
      else localStorage.setItem(key, JSON.stringify(next))
    } catch {
      setTemporary(true)
    }
  }
  function rate(id: string, value: number) {
    const ratings = { ...prefs.ratings }
    if (ratings[id] === value) delete ratings[id]
    else ratings[id] = value
    change({ ...prefs, ratings })
  }
  const results = useMemo(() => recommend(origin, spots, prefs, stamp), [origin, spots, prefs, stamp])
  return (
    <dialog ref={ref} className="suggestions" aria-labelledby="suggest-title" onCancel={close}>
      <header>
        <div>
          <h2 id="suggest-title">Where to next?</h2>
          <p>
            <MapPin size={15} />
            From {origin.name}
          </p>
        </div>
        <button aria-label="Close suggestions" onClick={close}>
          <X size={20} />
        </button>
      </header>
      <div className="suggestion-filters">
        <label>
          Adult fare
          <select value={prefs.budget} onChange={(e) => change({ ...prefs, budget: +e.target.value })}>
            {[-1, 0, 20, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n < 0 ? 'Any price' : n === 0 ? 'Free only' : 'Up to ₹' + n}
              </option>
            ))}
          </select>
        </label>
        <label>
          Distance
          <select value={prefs.distance} onChange={(e) => change({ ...prefs, distance: +e.target.value })}>
            {[0.5, 1, 2, 5, 10, -1].map((n) => (
              <option key={n} value={n}>
                {n < 0 ? 'Any distance' : n + ' km'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Time to entry
          <select value={prefs.minutes} onChange={(e) => change({ ...prefs, minutes: +e.target.value })}>
            {[15, 30, 45, 60, 90, 120, 240].map((n) => (
              <option key={n} value={n}>
                {n} min
              </option>
            ))}
          </select>
        </label>
        <label>
          Interest
          <select value={prefs.interest} onChange={(e) => change({ ...prefs, interest: e.target.value })}>
            {interests.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="suggestion-status">
        <strong aria-live="polite">
          {results.length
            ? results.length + ' matching ' + (results.length === 1 ? 'place' : 'places')
            : 'No matches'}
        </strong>
        <button onClick={() => change(defaults)}>Reset preferences</button>
      </div>
      <p className="learn-note">
        Rate places to train your on-device model.{' '}
        {temporary
          ? 'Storage unavailable. Changes last until you close this panel.'
          : 'Your preferences stay in this browser.'}
      </p>
      {!results.length && (
        <p>
          Allow more time or broaden your fare and distance limits. A fare limit excludes unpriced places.
        </p>
      )}
      {results.map(({ spot, topic, distance, walk, total, fare, delay }) => (
        <article key={spot.id}>
          <button
            className="suggest-spot"
            onClick={() => {
              choose(spot)
              close()
            }}
          >
            <span>{spot.name}</span>
            <ChevronRight size={18} />
          </button>
          <div className="suggest-facts">
            <b>{fare === undefined ? 'Fare unknown' : fare === 0 ? 'Free' : '₹' + fare}</b>
            <span>{distance < 1 ? Math.round(distance * 1000) + ' m' : distance.toFixed(1) + ' km'}</span>
            <span>~{total} min to entry</span>
          </div>
          <p>
            <Footprints size={14} />
            {walk} min walk · {spot.syntheticWaitMin} min queue
            {delay > 0 ? ' · ' + delay + ' min until opening' : ''}
          </p>
          <div className="suggest-vote">
            <span>
              {topic}
              {topic === prefs.interest ? ' · Interest match' : ''}
              {fare === undefined ? ' · Check hours' : ''}
            </span>
            {[ThumbsUp, ThumbsDown].map((Icon, i) => (
              <button
                key={i}
                aria-label={(i ? 'Less like ' : 'More like ') + spot.name}
                aria-pressed={prefs.ratings[spot.id] === (i ? -1 : 1)}
                onClick={() => rate(spot.id, i ? -1 : 1)}
              >
                <Icon size={16} />
              </button>
            ))}
          </div>
        </article>
      ))}
      <footer>
        Adult counter fares may differ from demo tickets. Estimates use straight-line distance at 4.5 km/h,{' '}
        {stale ? 'last known' : 'demo'} waits and listed hours where available. Check access and showtimes
        before leaving.
      </footer>
    </dialog>
  )
}
