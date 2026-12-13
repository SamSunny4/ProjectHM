import { useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Headphones,
  Layers,
  MapPin,
  ScanQrCode,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react'
import { api, ApiError, explain, refresh, sample, useFeed } from './data'
import type { Booking, Place, Schedule, Session, Slot, StopId } from './contracts'
import { dateLabel, options, price, quieter, randomUuid, recommended, time } from './domain'
import { TRIVANDRUM_SPOTS } from './explore/trivandrumSpots'
import { SkeletonCard } from './Skeleton'
import './visitor.css'

interface Props {
  days: string[]
  day: number
  setDay: (day: number) => void
  place: Place
  places: Place[]
  session: Session | null
  live: boolean
  onBook: (id: StopId) => void
  onListen: (id: StopId) => void
  openWallet: (order: Booking) => void
  openAccount: () => void
  back: () => void
}
export function BookingScreen(props: Props) {
  const [pass, toggle] = useState(false)
  const date = props.days[props.day]
  const schedule = useFeed<Schedule>('/slots?date=' + date)
  const preview = sample.slots.find((d) => d.date === date)
  const data = schedule.data ?? (!props.live ? preview : undefined)
  const spotMeta = TRIVANDRUM_SPOTS.find((s) => s.id === props.place.id)
  return (
    <section className="page booking">
      <aside className="destination stack">
        <div
          className="scene"
          style={{
            backgroundImage: `url(/map/${props.place.id}-hero.jpg), url(/map/${props.place.id}.svg)`,
          }}
        >
          <div className="row apart">
            <button className="btn square" aria-label="Back to map" onClick={props.back}>
              <ArrowLeft />
            </button>
            <button className="btn" onClick={() => props.onListen(props.place.id)}>
              <Headphones size={17} />
              Listen
            </button>
          </div>
          <div>
            <h1>{props.place.name}</h1>
            <div className="row sub">
              <MapPin size={16} />
              {spotMeta?.transit ?? 'Thiruvananthapuram, Kerala'}
            </div>
          </div>
        </div>
        <div className="row apart now">
          <span>
            <i className={'dot ' + props.place.level} />
            {props.place.level} · {props.place.occupancy}/{props.place.capacity}
          </span>
          <span>~{props.place.waitMin} min wait</span>
        </div>
        {data && <Alternative {...props} schedule={data} />}
        {spotMeta && (
          <details className="venue-info">
            <summary>Hours &amp; counter fees</summary>
            <p>{spotMeta.timings}</p>
            <p>{spotMeta.closedDay}</p>
            <p>{spotMeta.officialFee}</p>
          </details>
        )}
      </aside>
      <div className="checkout stack">
        <div className="row apart">
          <h2 className="row">
            <CalendarDays size={19} />
            Select date
          </h2>
          <span className="sub">All times in IST</span>
        </div>
        <div className="duo">
          {props.days.slice(0, 2).map((d, i) => {
            const parts = dateLabel(d).split(' ')
            const wk = parts[0]?.replace(',', '') ?? ''
            const num = parts[1] ?? ''
            const mon = parts[2] ?? ''
            return (
              <button
                key={d}
                className="btn date-tile"
                aria-pressed={i === props.day}
                onClick={() => props.setDay(i)}
              >
                <small>{wk}</small>
                <b>{num}</b>
                <small>{mon}</small>
                <span className="sr-only">
                  {dateLabel(d)} {i === props.day && 'selected'}
                </span>
              </button>
            )
          })}
        </div>
        {props.days.length > 2 && (
          <label>
            Visit date · through {dateLabel(props.days.at(-1)!)}
            <input
              type="date"
              min={props.days[0]}
              max={props.days.at(-1)}
              value={date}
              onChange={(e) => {
                const i = props.days.indexOf(e.target.value)
                if (i >= 0) props.setDay(i)
              }}
            />
          </label>
        )}
        {data?.bookingRules?.locationHours?.[props.place.id] && (
          <small>
            Venue hours: {data.bookingRules.locationHours[props.place.id].openingTime} –{' '}
            {data.bookingRules.locationHours[props.place.id].closingTime} IST
          </small>
        )}
        {data?.bookingRules?.salesPaused ? (
          <p className="error" role="status">
            New bookings are paused. Existing tickets remain valid.
          </p>
        ) : data?.bookingRules && data.bookingRules.minNoticeMinutes > 0 ? (
          <small>Book at least {data.bookingRules.minNoticeMinutes} minutes before entry.</small>
        ) : null}
        {data?.slots.some((slot) => slot.status === 'weekly_closure') && (
          <p role="status">Closed on this weekday. Choose another visit date.</p>
        )}
        {schedule.error && (
          <p className="error">
            Availability could not be refreshed.{' '}
            <button className="btn" onClick={refresh}>
              Retry
            </button>
          </p>
        )}
        {data ? (
          <Chooser
            {...props}
            pass={pass && schedule.data?.bookingRules?.passEnabled !== false}
            toggle={toggle}
            key={props.place.id + date + String(schedule.data?.bookingRules?.passEnabled ?? true)}
            schedule={data}
            live={props.live && !!schedule.data && !schedule.error}
          />
        ) : props.live ? (
          <SkeletonCard rows={3} hasAction label="Checking times…" />
        ) : (
          <p role="status">Connect to see availability.</p>
        )}
      </div>
    </section>
  )
}
function Alternative({ place, places, schedule, onBook }: Props & { schedule: Schedule }) {
  const p = quieter(place, places, schedule)
  return p ? (
    <button className="alternative row" onClick={() => onBook(p.id)}>
      <img
        src={'/map/' + p.id + '-hero.jpg'}
        alt=""
        onError={(e) => {
          const fallback = '/map/' + p.id + '.svg'
          if (!e.currentTarget.src.endsWith(fallback)) e.currentTarget.src = fallback
        }}
      />
      <span className="grow">
        <small>
          Quieter nearby · {p.occupancy}/{p.capacity}
        </small>
        <strong>{p.name}</strong>
      </span>
      <ChevronRight size={18} />
    </button>
  ) : null
}
function Crowd({ slot }: { slot: Slot }) {
  const count = { Low: 1, Moderate: 2, High: 3 }[slot.level]
  return (
    <span className={'figures ' + slot.level} role="img" aria-label={slot.level + ' crowd estimate'}>
      {[0, 1, 2].map((i) => (
        <svg
          aria-hidden="true"
          key={i}
          width="12"
          height="22"
          viewBox="0 0 12 22"
          fill={i < count ? 'currentColor' : '#d5dfdc'}
        >
          <circle cx="6" cy="3.5" r="2.5" />
          <path d="M3 7Q1 7 1 10V14H3V21H5.4L6 14L6.6 21H9V14H11V10Q11 7 9 7Z" />
        </svg>
      ))}
    </span>
  )
}
function Chooser({
  schedule,
  place,
  session,
  live,
  places,
  openWallet,
  openAccount,
  pass,
  toggle,
}: Props & { schedule: Schedule; pass: boolean; toggle: (value: boolean) => void }) {
  // Pin the initial selection. A refresh must never move a visitor to another time.
  const [choice, select] = useState(() => options(schedule, place.id, pass).find((t) => t.ok)?.id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const lock = useRef(false)
  const times = options(schedule, place.id, pass)
  const best = recommended(times)
  const selected = times.find((t) => t.id === choice)
  const mlTargetOption = !pass
    ? times
        .filter((t) => t.ok && t.slots[0]?.forecastOccupancyPercent !== undefined)
        .sort(
          (a, b) =>
            (a.slots[0].forecastOccupancyPercent ?? 100) - (b.slots[0].forecastOccupancyPercent ?? 100) ||
            a.slots[0].startsAt.localeCompare(b.slots[0].startsAt),
        )[0]
    : undefined
  const mlAgentSlot = mlTargetOption?.slots[0]
  const single = schedule.slots.find((s) => s.placeId === place.id)
  const signedInVisitor = session?.role === 'visitor' && !!session.authenticated
  const name = (id: string) => places.find((p) => p.id === id)?.name
  function reset() {
    setError('')
    setConflict(false)
  }
  function pick(id: string) {
    select(id)
    reset()
  }
  async function reserve() {
    if (
      !selected?.ok ||
      !session ||
      session.role !== 'visitor' ||
      !session.authenticated ||
      !live ||
      lock.current
    )
      return
    lock.current = true
    setBusy(true)
    reset()
    try {
      const body = { product: pass ? 'pass' : 'single', slotIds: selected.slots.map((s) => s.id) }
      const fingerprint = JSON.stringify(body)
      const pending = JSON.parse(sessionStorage.getItem('roamiq.order') || 'null')
      const key = pending?.fingerprint === fingerprint ? pending.key : randomUuid()
      sessionStorage.setItem('roamiq.order', JSON.stringify({ fingerprint, key }))
      const order = await api<Booking>('/bookings', 'POST', body, session, key)
      sessionStorage.removeItem('roamiq.order')
      refresh()
      openWallet(order)
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setConflict(true)
        setError('That time is no longer available. Select another time.')
        refresh()
      } else setError(explain(e))
    } finally {
      setBusy(false)
      lock.current = false
    }
  }
  return (
    <>
      <div className="duo">
        {[false, true].map((p) => (
          <button
            key={String(p)}
            className="btn product"
            aria-pressed={pass === p}
            disabled={busy || (p && schedule.bookingRules?.passEnabled === false)}
            onClick={() => {
              toggle(p)
              select(options(schedule, place.id, p).find((t) => t.ok)?.id)
              reset()
            }}
          >
            {p ? <Layers size={20} /> : <Ticket size={20} />}
            <span className="grow">
              <span className="row apart">
                <span>{p ? 'City pass' : 'Single entry'}</span>
                {p && (
                  <em className="save-pill">
                    {schedule.bookingRules?.passEnabled === false ? 'Paused' : 'Save ₹30'}
                  </em>
                )}
              </span>
              <small>
                {p ? '₹130 · Napier + Gallery' : single && price(single.pricePaise) + ' · 1 venue'}
              </small>
            </span>
            <span className={'radio-dot ' + (pass === p ? 'on' : '')} aria-hidden="true">
              {pass === p && <Check size={12} />}
            </span>
          </button>
        ))}
      </div>
      <div className="row apart wrap">
        <h2 className="row">
          <Clock3 size={19} />
          {pass ? 'Choose a pair' : 'Select entry time'}
        </h2>
        {mlAgentSlot && mlTargetOption ? (
          <button
            type="button"
            className="agent-note"
            disabled={busy}
            onClick={() => pick(mlTargetOption.id)}
          >
            <Sparkles size={13} />
            <span>
              Smart Booking Agent (ML) · {time(mlAgentSlot.startsAt)} ({mlAgentSlot.forecastOccupancyPercent}%
              forecast)
            </span>
          </button>
        ) : (
          <small>
            {single?.forecastOccupancyPercent !== undefined ? 'Est. & ML forecast' : 'Crowd estimates'}
          </small>
        )}
      </div>
      <div className={pass ? 'duo pairs' : 'times'}>
        {times.map((t) => (
          <button
            key={t.id}
            aria-pressed={selected?.id === t.id}
            className="btn option"
            disabled={!t.ok || busy}
            onClick={() => pick(t.id)}
          >
            {selected?.id === t.id && <Check size={17} className="selected" />}
            {t.slots.map((slot) => (
              <span className="leg" key={slot.id}>
                {pass && <small>{slot.placeId === 'napier' ? 'Napier Museum' : 'Art Gallery'}</small>}
                <b>{time(slot.startsAt)}</b>
                <Crowd slot={slot} />
                <span className={slot.level}>~{slot.waitMin} min wait</span>
                {slot.forecastOccupancyPercent !== undefined && (
                  <small className="ml-hint">ML {slot.forecastOccupancyPercent}%</small>
                )}
                <small>
                  {slot.status === 'open'
                    ? slot.remaining + ' left'
                    : ({
                        blocked: 'Paused',
                        expired: 'Expired',
                        full: 'Sold out',
                        notice_required: 'Cutoff passed',
                        sales_paused: 'Sales paused',
                        outside_window: 'Outside booking window',
                        outside_hours: 'Outside venue hours',
                        weekly_closure: 'Weekly closure',
                      }[slot.status] ?? 'Unavailable')}
                </small>
              </span>
            ))}
          </button>
        ))}
      </div>
      {best ? (
        <button className="suggestion" disabled={busy} onClick={() => pick(best.id)}>
          <Clock3 size={16} />
          <span>
            Shortest {pass ? 'combined ' : ''}wait ·{' '}
            <b>
              {time(best.slots[0].startsAt)} · {best.wait} min
            </b>
          </span>
          <ChevronRight size={16} />
        </button>
      ) : (
        <p className="error">No {pass ? 'pairs' : 'times'} available. Check another date or try later.</p>
      )}
      {selected?.ok ? (
        <section className="summary box">
          <div className="row apart">
            <div className="stack summary-meta">
              <h3 className="row">
                <Users size={17} />
                Booking summary · One visitor
              </h3>
              {selected.slots.map((slot) => (
                <div className="row apart" key={slot.id}>
                  <span>{name(slot.placeId)}</span>
                  <b>
                    {time(slot.startsAt)} – {time(slot.endsAt)}
                  </b>
                </div>
              ))}
            </div>
            <div className="summary-total">
              <small>Total</small>
              <strong>{price(selected.total)}</strong>
            </div>
          </div>
        </section>
      ) : choice && best && !error ? (
        <p role="alert" className="error">
          Sales changed. Choose another time.
        </p>
      ) : null}
      {!live ? (
        <p className="error">Connect to the booking service to reserve.</p>
      ) : session?.role === 'operator' ? (
        <p>Open a visitor profile to book.</p>
      ) : session && !session.authenticated ? (
        <div className="account-banner row apart wrap" role="status">
          <span className="sub">
            Sign in or create an account to confirm your booking and save QR tickets.
          </span>
          <button type="button" className="btn primary" onClick={openAccount}>
            Sign in to book
          </button>
        </div>
      ) : null}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button
        className="btn primary"
        disabled={busy || conflict || !selected?.ok || !live || !signedInVisitor}
        onClick={reserve}
      >
        {busy ? 'Confirming…' : error && !conflict ? 'Retry booking' : 'Confirm booking'}
        {selected?.ok && ' · ' + price(selected.total)}
        <ArrowRight size={20} />
      </button>
      <small className="footnote row">
        <ScanQrCode size={16} />A timed QR ticket for each stop · Demo only
      </small>
    </>
  )
}
