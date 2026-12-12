import { useState } from 'react'
import { api, explain, refresh, useFeed } from './data'
import { istDay, time } from './domain'
import type { Session } from './contracts'
import './forecast.css'

const names = {
  napier: 'Napier Museum',
  gallery: 'Art Gallery',
  palace: 'Kanakakkunnu',
  zoo: 'Zoo & Gardens',
}
type Venue = keyof typeof names
type EventRow = {
  id?: number
  name: string
  place_id: Venue
  day: string
  start_min: number
  end_min: number
  boost: number
}
type Prediction = {
  placeId: Venue
  occupancyPercent: number
  startsAt: string
  inputs: {
    weather: string
    temperatureC: number
    rainMM: number
    holiday: string
    peakHour: number
    historicalHourMean: number
    eventPct: number
  }
}
type Report = {
  asOf: string
  hourly: Record<
    Venue,
    { percent: number; typical: number; event: number; temp: number; rain: number; weather: string }[]
  >
  current: Prediction[]
  forecasts: Prediction[]
  model: {
    trainingSamples: number
    validationSamples: number
    feedbackSamples?: number
    mae: number
    since: string
    validationFrom: string
  }
}
const hh = (min: number) =>
  String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0')
const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3))
const blank = (): EventRow => ({
  name: '',
  place_id: 'palace',
  day: istDay(new Date().toISOString()),
  start_min: 600,
  end_min: 1080,
  boost: 25,
})

export function Forecast({ session }: { session?: Session }) {
  const [draft, set] = useState(blank)
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const events = useFeed<EventRow[]>(session ? '/admin/events' : null, undefined, 60000)
  const report = useFeed<Report>('/crowd/forecast?date=' + draft.day, undefined, 30000)
  const [hour, selectHour] = useState(12)
  const data = report.data
  const hours = data?.hourly?.[draft.place_id]
  const selected = hours?.[hour]
  const weather = data?.current[0]?.inputs
  async function save(row: EventRow, remove = false) {
    if (remove && !window.confirm('Delete ' + row.name + '?')) return
    wait(true)
    fail('')
    try {
      await api(
        '/admin/events' + (row.id ? '/' + row.id : ''),
        remove ? 'DELETE' : row.id ? 'PUT' : 'POST',
        remove ? undefined : row,
        session,
      )
      set({ ...blank(), day: row.day, place_id: row.place_id })
      refresh()
    } catch (e) {
      fail(explain(e))
    } finally {
      wait(false)
    }
  }
  return (
    <div className="forecast-board stack">
      <section className="box stack">
        <div className="row apart wrap">
          <h2>Predicted crowd · Now</h2>
          <strong>{data && time(data.asOf) + ' IST'}</strong>
        </div>
        {data && weather ? (
          <>
            <div className="sub">
              {weather.temperatureC} °C · {weather.rainMM} mm ·{' '}
              {weather.weather === 'Open-Meteo' ? (
                <a href="https://open-meteo.com/">Open-Meteo</a>
              ) : (
                weather.weather
              )}{' '}
              · {weather.holiday || 'No listed holiday'}
            </div>
            <div className="forecast-cards">
              {data.current.map(({ placeId, occupancyPercent: p, inputs: i }) => (
                <article key={placeId}>
                  <strong>{names[placeId]}</strong>
                  <b>{p}%</b>
                  <meter value={p} max={100} />
                  <small>
                    Typical hour {i.historicalHourMean.toFixed(0)}% · Peak {hh(i.peakHour * 60)}
                  </small>
                  {!!i.eventPct && <small>Event input +{i.eventPct} pts</small>}
                </article>
              ))}
            </div>
            {hours && selected && (
              <div className="history-panel">
                <div className="row apart wrap">
                  <strong>
                    Hourly outlook · {session && names[draft.place_id]} {draft.day}{' '}
                    {data.forecasts[0]?.inputs.holiday}
                  </strong>
                  <select
                    disabled={!!session}
                    hidden={!!session}
                    aria-label="Chart location"
                    value={draft.place_id}
                    onChange={(e) => set({ ...draft, place_id: e.target.value as Venue })}
                  >
                    {Object.entries(names).map(([id, n]) => (
                      <option value={id} key={id}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="hourly-bars">
                  {hours.map((item, h) => (
                    <button
                      type="button"
                      key={h}
                      onClick={() => selectHour(h)}
                      aria-label={
                        hh(h * 60) + ' forecast ' + item.percent + '%, typical ' + item.typical + '%'
                      }
                      aria-pressed={hour === h}
                    >
                      <i style={{ height: item.percent + '%' }} />
                      <span style={{ bottom: item.typical + '%' }} />
                      {h % 3 === 0 && <small>{hh(h * 60).slice(0, 2)}</small>}
                    </button>
                  ))}
                </div>
                <div className="row wrap">
                  <strong>{hh(hour * 60)} IST</strong>
                  <b>Forecast {selected.percent}%</b>
                  <span>Typical {selected.typical}%</span>
                  <small>
                    {selected.temp} °C · {selected.rain} mm · {selected.weather}
                    {selected.event ? ' · Event +' + selected.event + ' pts' : ''}
                  </small>
                </div>
              </div>
            )}
            <small>
              Random Forest · {data.model.trainingSamples.toLocaleString()} training rows from{' '}
              {data.model.since}
              {data.model.feedbackSamples
                ? ` (incl. ${data.model.feedbackSamples} visitor crowd rating${
                    data.model.feedbackSamples === 1 ? '' : 's'
                  })`
                : ''}{' '}
              · {data.model.validationSamples} validation rows from {data.model.validationFrom} · Mean error{' '}
              {data.model.mae} points
            </small>
          </>
        ) : (
          !report.error && 'Preparing predictions…'
        )}
        {report.error && <p role="alert">Forecast unavailable. Check the API connection.</p>}
      </section>
      {session && (
        <section className="box stack">
          <div className="row apart wrap">
            <h2>{draft.id ? 'Edit event' : 'Events'}</h2>
            <a href="/api/v1/admin/history.csv" download>
              Download synthetic history ↓
            </a>
          </div>
          <form
            className="event-form"
            onSubmit={(e) => {
              e.preventDefault()
              void save(draft)
            }}
          >
            <label>
              Event name
              <input
                required
                maxLength={80}
                value={draft.name}
                onChange={(e) => set({ ...draft, name: e.target.value })}
              />
            </label>
            <label>
              Venue
              <select
                value={draft.place_id}
                onChange={(e) => set({ ...draft, place_id: e.target.value as Venue })}
              >
                {Object.entries(names).map(([id, n]) => (
                  <option value={id} key={id}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Date (IST)
              <input
                required
                type="date"
                value={draft.day}
                onChange={(e) => set({ ...draft, day: e.target.value })}
              />
            </label>
            <label>
              Start
              <input
                required
                type="time"
                value={hh(draft.start_min)}
                onChange={(e) => set({ ...draft, start_min: minutes(e.target.value) })}
              />
            </label>
            <label>
              End
              <input
                required
                type="time"
                value={hh(draft.end_min)}
                onChange={(e) => set({ ...draft, end_min: minutes(e.target.value) })}
              />
            </label>
            <label>
              Expected lift (pts)
              <input
                type="number"
                required
                min={1}
                max={40}
                value={draft.boost || ''}
                onChange={(e) => set({ ...draft, boost: +e.target.value })}
              />
            </label>
            <button
              className="btn primary"
              disabled={busy || !draft.name.trim() || draft.start_min >= draft.end_min}
            >
              {draft.id ? 'Save changes' : 'Add event'}
            </button>
            {draft.id && (
              <button type="button" className="btn" onClick={() => set(blank())}>
                Cancel
              </button>
            )}
          </form>
          {draft.start_min >= draft.end_min && <small>End must be later on the same day.</small>}
          {data && (
            <div className="row wrap">
              <strong>Slot predictions</strong>
              {data.forecasts
                .filter((f) => f.placeId === draft.place_id)
                .map((f) => (
                  <span key={f.startsAt}>
                    {time(f.startsAt)} · {f.occupancyPercent}% {f.inputs.eventPct ? '★' : ''}
                  </span>
                ))}
              <small>{data.forecasts[0]?.inputs.holiday} · ★ Scheduled event</small>
            </div>
          )}
          {(error || events.error) && <p role="alert">{error || 'Cannot load events'}</p>}
          {events.data?.map((row) => (
            <div className="row wrap apart" key={row.id}>
              <strong>{row.name}</strong>
              <span>
                {names[row.place_id]} · {row.day} · {hh(row.start_min)}–{hh(row.end_min)} IST · +{row.boost}{' '}
                pts
              </span>
              <div className="row">
                <button className="btn" disabled={busy} onClick={() => set(row)}>
                  Edit
                </button>
                <button className="btn" disabled={busy} onClick={() => void save(row, true)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
