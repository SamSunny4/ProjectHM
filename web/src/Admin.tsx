import { useState, useRef, useEffect, type FormEvent } from 'react'
import {
  CalendarClock,
  ClipboardList,
  ScanLine,
  ShieldCheck,
  Camera,
  ChevronRight,
  TriangleAlert,
  ArrowRight,
} from 'lucide-react'
import type { Booking, Metrics, Place, ScanResult, Session, Schedule, Slot } from './contracts'
import { api, ApiError, explain, refresh, useFeed } from './data'
import { dateLabel, istDay, time, price } from './domain'
import './admin.css'

interface Props {
  session: Session | null
  setSession: (s: Session | null) => void
  online: boolean
  places: Place[]
  days: string[]
}
type Staff = Omit<Props, 'session'> & { session: Session }
type Action = {
  title: string
  summary: string
  url: string
  method: string
  changes?: Record<string, unknown>
  resize?: Slot
}
function SignIn({ session, setSession, online }: Props) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function signIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    try {
      const staff = await api<Session>('/session', 'POST', { role: 'operator', ...data })
      if (staff.role !== 'operator') throw new Error()
      setSession(staff)
      sessionStorage.removeItem('roamiq.order')
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="page sign-in">
      <form className="stack box" onSubmit={signIn}>
        <ShieldCheck size={36} color="var(--cyan)" />
        <h1>Operator sign in</h1>
        <p className="sub">
          {session
            ? 'Signing in replaces this visitor session. Open /admin in a separate browser profile to keep your wallet.'
            : 'Use a separate browser profile for visitor tickets.'}
        </p>
        <label>
          Username
          <input name="username" autoComplete="username" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="btn primary" disabled={!online || busy}>
          Sign in
          <ArrowRight size={18} />
        </button>
      </form>
    </section>
  )
}
export function Admin(props: Props) {
  return props.session?.role === 'operator' ? (
    <Console {...props} session={props.session} />
  ) : (
    <SignIn {...props} />
  )
}
function Console(props: Staff) {
  const { session, setSession, days, places, online } = props
  const [tab, setTab] = useState('Bookings')
  const [venue, pickVenue] = useState('napier')
  const [date, pickDate] = useState(days[0])
  const [action, confirm] = useState<Action>()
  const [note, notify] = useState('')
  const metrics = useFeed<Metrics>('/admin/metrics')
  const schedule = useFeed<Schedule>(tab === 'Slots' ? '/slots?date=' + date : null)
  const expired = metrics.error instanceof ApiError && [401, 403].includes(metrics.error.status)
  useEffect(() => {
    if (expired) setSession(null)
  }, [expired, setSession])
  const stale = !!metrics.error || !online
  const slots = schedule.data?.slots.filter((s) => s.placeId === venue) ?? []
  const place = places.find((p) => p.id === venue)!
  const opts = places.filter((p) => p.bookable)
  return (
    <section className="page console stack">
      <div className="row apart wrap">
        <h1>Operator desk</h1>
        <span className="sub">
          {stale
            ? 'Last known'
            : metrics.received
              ? 'Updated ' + new Date(metrics.received).toLocaleTimeString('en-IN')
              : 'Connecting'}
        </span>
      </div>
      {metrics.data && <Monitor metrics={metrics.data} />}
      {stale && (
        <p className="error" role="alert">
          Updates paused. Connect to manage entry and sales.
        </p>
      )}
      <nav className="row" aria-label="Operations">
        {(
          [
            ['Bookings', ClipboardList],
            ['Slots', CalendarClock],
            ['Gate', ScanLine],
          ] as const
        ).map(([t, Icon]) => (
          <button
            className="btn"
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              setTab(t)
              notify('')
            }}
          >
            <Icon size={17} />
            {t}
          </button>
        ))}
      </nav>
      {note && (
        <p role="status" className="success">
          {note}
        </p>
      )}
      {tab === 'Bookings' ? (
        <Orders days={days} places={opts} confirm={confirm} disabled={stale} />
      ) : (
        <div className="ops-grid">
          <aside className="stack box">
            <label>
              Venue
              <select
                value={venue}
                onChange={(e) => {
                  pickVenue(e.target.value)
                  notify('')
                }}
              >
                {opts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            {tab === 'Slots' && (
              <label>
                Visit date
                <select
                  value={date}
                  onChange={(e) => {
                    pickDate(e.target.value)
                    notify('')
                  }}
                >
                  {days.map((d) => (
                    <option value={d} key={d}>
                      {dateLabel(d)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div>
              <span className="sub">Current occupancy</span>
              <h2 className={place.level}>
                {place.occupancy}/{place.capacity} · {place.level}
              </h2>
            </div>
          </aside>
          {tab === 'Gate' ? (
            <Gate key={venue} venue={venue} session={session} disabled={stale} />
          ) : schedule.error ? (
            <p className="error">
              Could not load times.{' '}
              <button className="btn" onClick={refresh}>
                Retry
              </button>
            </p>
          ) : slots.length > 0 ? (
            <Inventory {...{ slots, date, place, confirm }} disabled={stale} />
          ) : (
            <p>Checking inventory…</p>
          )}
        </div>
      )}
      {action && (
        <Confirmation
          {...{ action, session }}
          disabled={stale}
          close={(message) => {
            confirm(undefined)
            if (message) {
              refresh()
              notify(message)
            }
          }}
        />
      )}
    </section>
  )
}
function Monitor({ metrics: m }: { metrics: Metrics }) {
  return (
    <>
      <div className="health box">
        {Object.entries({
          Bookings: m.bookings,
          'Slots paused': m.pausedSlots,
          'Admitted / exited': m.acceptedScans,
          Rejected: m.rejectedScans,
          'Scan latency': m.latencyMs + ' ms',
          'Cache hits': m.cacheHits,
        }).map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <div className="sub">
        Last event {Math.round(m.feedAgeSec)}s ago
        {m.events && ' · ' + (m.events.mode === 'memory-only' ? 'Local event stream' : m.events.mode)}
        {m.cdc && ' · ' + m.cdc.committed + ' accepted scan records'}
      </div>
      {m.alert && (
        <p role="alert" className="error row">
          <TriangleAlert size={20} />
          Three or more scans rejected in the last minute.
        </p>
      )}
    </>
  )
}
function Inventory({
  slots,
  place,
  date,
  confirm,
  disabled,
}: {
  slots: Slot[]
  place: Place
  date: string
  confirm: (a: Action) => void
  disabled: boolean
}) {
  const blocked = slots[0].dayBlocked
  function action(slot?: Slot, resize = false) {
    const isBlocked = slot ? slot.slotBlocked : blocked
    const title = resize ? 'Edit capacity' : (isBlocked ? 'Reopen ' : 'Pause ') + (slot ? 'slot' : 'day')
    const affected = slot ? slot.allocated : slots.reduce((n, s) => n + s.allocated, 0)
    confirm({
      title,
      summary:
        place.name +
        ' · ' +
        dateLabel(date) +
        (slot ? ' · ' + time(slot.startsAt) : '') +
        ' · ' +
        affected +
        ' existing reservation(s). Issued tickets remain valid.',
      url: slot
        ? '/admin/slots/' + encodeURIComponent(slot.id)
        : '/admin/places/' + place.id + '/days/' + date,
      method: slot ? 'PATCH' : 'PUT',
      changes: resize ? {} : { blocked: !isBlocked },
      resize: resize ? slot : undefined,
    })
  }
  return (
    <div className="stack">
      <div className="row apart">
        <h2>{blocked ? 'Day paused' : 'Day open'}</h2>
        <button disabled={disabled} className="btn" onClick={() => action()}>
          {blocked ? 'Reopen' : 'Pause'} day
        </button>
      </div>
      {slots.map((s) => (
        <article className="slot-line row wrap" key={s.id}>
          <div className="grow">
            <h3>
              {time(s.startsAt)} · {s.slotBlocked ? 'Slot paused' : s.dayBlocked ? 'Day paused' : s.status}
            </h3>
            <small>
              {s.allocated}/{s.capacity} sold · {s.remaining} left
            </small>
          </div>
          <button disabled={disabled} className="btn" onClick={() => action(s, true)}>
            Capacity
          </button>
          <button disabled={disabled} className="btn" onClick={() => action(s)}>
            {s.slotBlocked ? 'Reopen' : 'Pause'} slot
          </button>
        </article>
      ))}
    </div>
  )
}
function Orders({
  days,
  places,
  confirm,
  disabled,
}: {
  days: string[]
  places: Place[]
  confirm: (a: Action) => void
  disabled: boolean
}) {
  const [filters, set] = useState({ ref: '', placeId: '', date: '', slotId: '', status: '' })
  const [ref, open] = useState('')
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString()
  const list = useFeed<{ bookings: Booking[] }>('/admin/bookings?' + query)
  const details = useFeed<Booking & { legs?: Booking['tickets'] }>(
    ref ? '/admin/bookings/' + encodeURIComponent(ref) : null,
  )
  const schedule = useFeed<Schedule>('/slots?date=' + (filters.date || days[0]))
  const name = (id: string) => places.find((p) => p.id === id)?.name
  const b = details.data && { ...details.data, tickets: details.data.tickets ?? details.data.legs ?? [] }
  function filter(key: keyof typeof filters, value: string) {
    set({ ...filters, [key]: value, ...(key === 'date' || key === 'placeId' ? { slotId: '' } : {}) })
    open('')
  }
  return (
    <div className="stack">
      <div className="filters">
        <label>
          Reference
          <input
            type="search"
            placeholder="Search reference"
            value={filters.ref}
            onChange={(e) => filter('ref', e.target.value)}
          />
        </label>
        <label>
          Venue
          <select value={filters.placeId} onChange={(e) => filter('placeId', e.target.value)}>
            <option value="">All venues</option>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date
          <select value={filters.date} onChange={(e) => filter('date', e.target.value)}>
            <option value="">Both dates</option>
            {days.map((d) => (
              <option key={d} value={d}>
                {dateLabel(d)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Slot
          <select
            value={filters.slotId}
            disabled={!filters.date}
            onChange={(e) => filter('slotId', e.target.value)}
          >
            <option value="">{filters.date ? 'All times' : 'Pick date first'}</option>
            {schedule.data?.slots
              .filter((s) => !filters.placeId || filters.placeId === s.placeId)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {time(s.startsAt)} · {name(s.placeId)}
                </option>
              ))}
          </select>
        </label>
        <label>
          Status
          <select value={filters.status} onChange={(e) => filter('status', e.target.value)}>
            <option value="">All</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
      </div>
      {(list.error || details.error) && (
        <p role="alert" className="error">
          Could not refresh orders.{' '}
          <button className="btn" onClick={refresh}>
            Retry
          </button>
        </p>
      )}
      <div className="ops-grid orders">
        <div className="list">
          {list.data?.bookings.length === 0 && <p>No matching bookings.</p>}
          {list.data?.bookings.map((row) => (
            <button
              className="row"
              key={row.ref}
              aria-pressed={row.ref === ref}
              onClick={() => open(row.ref)}
            >
              <span className="grow">
                {row.ref}
                <small>
                  {row.product} · {price(row.totalPaise)} · {row.status}
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
        </div>
        {b ? (
          <article className="stack box">
            <h2>
              {b.ref} · {price(b.totalPaise)}
            </h2>
            {b.tickets.map((t, i) => (
              <div key={i}>
                <b>
                  {name(t.placeId)} · {t.status}
                </b>
                <p className="sub">
                  {dateLabel(istDay(t.startsAt))} · {time(t.startsAt)} – {time(t.endsAt)}
                </p>
              </div>
            ))}
            <h3>Action history</h3>
            {b.history?.length ? (
              b.history.map((item, i) => (
                <div key={i} className="sub">
                  <b>
                    {item.action.replaceAll('_', ' ')} · {item.reason}
                  </b>
                  <p>
                    {item.actor} · {new Date(item.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}{' '}
                    IST
                  </p>
                  <p>
                    {JSON.stringify(item.before)} → {JSON.stringify(item.after)}
                  </p>
                </div>
              ))
            ) : (
              <small>No changes recorded.</small>
            )}
            {b.status === 'confirmed' &&
              (b.tickets.every((t) => t.status === 'issued') ? (
                <button
                  className="btn danger"
                  disabled={disabled || !!details.error}
                  onClick={() =>
                    confirm({
                      title: 'Cancel booking',
                      summary:
                        b.ref +
                        ' · Void all ' +
                        b.tickets.length +
                        ' tickets and release every reserved seat.',
                      url: '/admin/bookings/' + encodeURIComponent(b.ref) + '/cancel',
                      method: 'POST',
                    })
                  }
                >
                  Cancel booking
                </button>
              ) : (
                <p className="sub">Used bookings cannot be cancelled.</p>
              ))}
          </article>
        ) : (
          <p className="sub">{ref ? 'Loading…' : 'Select a booking to view its tickets and history.'}</p>
        )}
      </div>
    </div>
  )
}
function Confirmation({
  action,
  session,
  disabled,
  close,
}: {
  action: Action
  session: Session
  disabled: boolean
  close: (message?: string) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [error, report] = useState('')
  const [working, set] = useState(false)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    const reason = String(fields.get('reason')).trim()
    if (!reason) {
      report('Enter a reason.')
      return
    }
    set(true)
    try {
      await api(
        action.url,
        action.method,
        { reason, ...action.changes, ...(action.resize ? { capacity: Number(fields.get('capacity')) } : {}) },
        session,
      )
      close(action.title + ' · Saved')
    } catch (e) {
      report(explain(e))
      set(false)
      refresh()
    }
  }
  return (
    <dialog
      ref={ref}
      aria-label={action.title}
      onCancel={(e) => {
        e.preventDefault()
        if (!working) close()
      }}
    >
      <form className="stack" onSubmit={submit}>
        <h2>{action.title}</h2>
        <p>{action.summary}</p>
        {action.resize && (
          <label>
            Capacity
            <input
              required
              min={action.resize.allocated}
              type="number"
              name="capacity"
              defaultValue={action.resize.capacity}
            />
          </label>
        )}
        <label>
          Reason
          <textarea name="reason" maxLength={500} required />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="row apart">
          <button type="button" className="btn" disabled={working} onClick={() => close()}>
            Go back
          </button>
          <button className="btn primary" disabled={disabled || working}>
            Confirm
          </button>
        </div>
      </form>
    </dialog>
  )
}
type Detector = new (options: { formats: string[] }) => {
  detect: (video: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>
}
const Reader = (window as Window & { BarcodeDetector?: Detector }).BarcodeDetector
function Gate({ venue, session, disabled }: { venue: string; session: Session; disabled: boolean }) {
  const [direction, set] = useState('entry')
  const [token, input] = useState('')
  const [scanning, scan] = useState(false)
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  const [result, show] = useState<ScanResult>()
  const camera = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (!scanning || !Reader || disabled) return
    let stopped = false,
      stream: MediaStream | undefined
    const stop = () => stream?.getTracks().forEach((t) => t.stop())
    async function start() {
      try {
        const reader = new Reader!({ formats: ['qr_code'] })
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (stopped || !camera.current) {
          stop()
          return
        }
        const video = camera.current
        video.srcObject = stream
        await video.play()
        while (!stopped) {
          const [code] = await reader.detect(video)
          if (code && !stopped) {
            input(code.rawValue)
            scan(false)
            break
          }
          await new Promise((r) => setTimeout(r, 180))
        }
      } catch {
        if (!stopped) {
          report('Camera unavailable. Paste the code instead.')
          scan(false)
        }
      }
    }
    void start()
    return () => {
      stopped = true
      stop()
    }
  }, [scanning, disabled])
  async function validate(e: FormEvent) {
    e.preventDefault()
    wait(true)
    show(undefined)
    report('')
    scan(false)
    try {
      const data = await api<ScanResult>(
        '/admin/scans',
        'POST',
        { token: token.trim(), placeId: venue, direction },
        session,
      )
      show(data)
      input('')
      refresh()
    } catch (e) {
      report(explain(e))
    } finally {
      wait(false)
    }
  }
  return (
    <form className="stack box" onSubmit={validate}>
      <h2>Validate ticket</h2>
      <div className="duo">
        {['entry', 'exit'].map((d) => (
          <button
            type="button"
            className="btn"
            key={d}
            disabled={busy}
            aria-pressed={direction === d}
            onClick={() => {
              set(d)
              show(undefined)
            }}
          >
            {d === 'entry' ? 'Entry' : 'Exit'}
          </button>
        ))}
      </div>
      {Reader && navigator.mediaDevices && (
        <button className="btn" disabled={disabled || busy} type="button" onClick={() => scan(!scanning)}>
          <Camera size={18} />
          {scanning ? 'Stop camera' : 'Scan with camera'}
        </button>
      )}
      {scanning && <video ref={camera} muted playsInline />}
      <label>
        QR code
        <textarea
          disabled={disabled || busy}
          placeholder="Paste ticket code"
          value={token}
          onChange={(e) => {
            input(e.target.value)
            show(undefined)
          }}
          autoComplete="off"
          spellCheck="false"
        />
      </label>
      <button className="btn primary" disabled={!token.trim() || disabled || busy}>
        Validate {direction}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {result && (
        <h2 role="status" className={result.accepted ? 'success' : 'error'}>
          {result.accepted ? 'Accepted' : 'Rejected'} · {result.reason?.replaceAll('_', ' ')} · Occupancy{' '}
          {result.occupancy}
        </h2>
      )}
    </form>
  )
}
