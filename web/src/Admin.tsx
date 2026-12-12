import { useState, useRef, useEffect, type FormEvent } from 'react'
import jsQR from 'jsqr'
import {
  Activity,
  CalendarClock,
  ClipboardList,
  ScanLine,
  ShieldCheck,
  Camera,
  ChevronRight,
  TriangleAlert,
  ArrowRight,
  MapPin,
  Sparkles,
  Video,
} from 'lucide-react'
import type {
  Booking,
  CrowdDiagnostics,
  CrowdForecastResponse,
  CrowdRecord,
  GeofencePingResult,
  Metrics,
  Place,
  ScanResult,
  Session,
  Schedule,
  Slot,
  YoloRunResponse,
} from './contracts'
import { api, ApiError, explain, refresh, useFeed } from './data'
import { dateLabel, istDay, time, price } from './domain'
import { SkeletonCard, SkeletonMetrics } from './Skeleton'
import './admin.css'

interface Props {
  session: Session | null
  setSession: (s: Session | null) => void
  online: boolean
  places: Place[]
  days: string[]
  crowdRecords?: CrowdRecord[]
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
function SignIn({
  session,
  setSession,
  online,
  heading = 'Operator sign in',
  scanner = false,
}: Props & { heading?: string; scanner?: boolean }) {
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
        {scanner ? (
          <ScanLine size={36} color="var(--cyan)" />
        ) : (
          <ShieldCheck size={36} color="var(--cyan)" />
        )}
        <h1>{heading}</h1>
        <p className="sub">
          {session
            ? 'Signing in replaces this visitor session. Open this URL in a separate browser profile to keep your wallet.'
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
function useOperatorMetrics(setSession: (s: Session | null) => void) {
  const metrics = useFeed<Metrics>('/admin/metrics')
  const expired = metrics.error instanceof ApiError && [401, 403].includes(metrics.error.status)
  useEffect(() => {
    if (expired) setSession(null)
  }, [expired, setSession])
  return metrics
}
export function Admin(props: Props) {
  return props.session?.role === 'operator' ? (
    <Console {...props} session={props.session} />
  ) : (
    <SignIn {...props} />
  )
}
export function Scanner(props: Props & { lockedDirection?: 'entry' | 'exit' }) {
  const heading =
    props.lockedDirection === 'entry'
      ? 'Entry QR scanner sign in'
      : props.lockedDirection === 'exit'
        ? 'Exit QR scanner sign in'
        : 'QR scanner sign in'
  return props.session?.role === 'operator' ? (
    <ScannerConsole {...props} session={props.session} />
  ) : (
    <SignIn {...props} heading={heading} scanner />
  )
}
function Console(props: Staff) {
  const { session, setSession, days, places, online, crowdRecords } = props
  const [tab, setTab] = useState('Bookings')
  const [venue, pickVenue] = useState('napier')
  const [date, pickDate] = useState(days[0])
  const [action, confirm] = useState<Action>()
  const [note, notify] = useState('')
  const metrics = useOperatorMetrics(setSession)
  const schedule = useFeed<Schedule>(tab === 'Slots' ? '/slots?date=' + date : null)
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
      {metrics.data ? <Monitor metrics={metrics.data} /> : !stale ? <SkeletonMetrics /> : null}
      {stale && (
        <p className="error" role="alert">
          Updates paused. Connect to manage entry and sales.
        </p>
      )}
      <nav className="row wrap" aria-label="Operations">
        {(
          [
            ['Bookings', ClipboardList],
            ['Slots', CalendarClock],
            ['Crowd Lab', Activity],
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
      ) : tab === 'Crowd Lab' ? (
        <CrowdLab
          days={days}
          date={date}
          pickDate={pickDate}
          session={session}
          disabled={stale}
          records={crowdRecords ?? []}
        />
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
            <div>
              <span className="sub">Current occupancy</span>
              <h2 className={place.level}>
                {place.occupancy}/{place.capacity} · {place.level}
              </h2>
            </div>
          </aside>
          {schedule.error ? (
            <p className="error">
              Could not load times.{' '}
              <button className="btn" onClick={refresh}>
                Retry
              </button>
            </p>
          ) : slots.length > 0 ? (
            <Inventory {...{ slots, date, place, confirm }} disabled={stale} />
          ) : (
            <SkeletonCard rows={4} label="Checking inventory…" />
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
function ScannerConsole({
  session,
  setSession,
  places,
  online,
  lockedDirection,
}: Staff & { lockedDirection?: 'entry' | 'exit' }) {
  const [venue, pickVenue] = useState('napier')
  const metrics = useOperatorMetrics(setSession)
  const stale = !!metrics.error || !online
  const place = places.find((p) => p.id === venue)!
  const opts = places.filter((p) => p.bookable)
  const title =
    lockedDirection === 'entry'
      ? 'Entry QR scanner'
      : lockedDirection === 'exit'
        ? 'Exit QR scanner'
        : 'QR scanner'
  return (
    <section className="page console stack">
      <div className="row apart wrap">
        <h1>{title}</h1>
        <span className="sub">
          {stale
            ? 'Last known'
            : metrics.received
              ? 'Updated ' + new Date(metrics.received).toLocaleTimeString('en-IN')
              : 'Connecting'}
        </span>
      </div>
      {metrics.data ? <Monitor metrics={metrics.data} /> : !stale ? <SkeletonMetrics /> : null}
      {stale && (
        <p className="error" role="alert">
          Updates paused. Connect to validate entry and exit.
        </p>
      )}
      <div className="ops-grid">
        <aside className="stack box">
          <label>
            Venue
            <select value={venue} onChange={(e) => pickVenue(e.target.value)}>
              {opts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="sub">Current occupancy</span>
            <h2 className={place.level}>
              {place.occupancy}/{place.capacity} · {place.level}
            </h2>
          </div>
        </aside>
        <Gate key={venue} venue={venue} session={session} disabled={stale} lockedDirection={lockedDirection} />
      </div>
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
        {m.crowdSources &&
          ' · Sources: ' +
            (m.crowdSources.byDataClass.measured ?? 0) +
            ' measured / ' +
            (m.crowdSources.byDataClass.estimated ?? 0) +
            ' est / ' +
            (m.crowdSources.byDataClass.simulated ?? 0) +
            ' sim'}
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
          {!list.data && !list.error && <SkeletonCard rows={3} label="Loading bookings…" />}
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
        ) : ref && !details.error ? (
          <SkeletonCard rows={3} label="Loading…" />
        ) : (
          <p className="sub">Select a booking to view its tickets and history.</p>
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
function Gate({
  venue,
  session,
  disabled,
  lockedDirection,
}: {
  venue: string
  session: Session
  disabled: boolean
  lockedDirection?: 'entry' | 'exit'
}) {
  const [direction, set] = useState<'entry' | 'exit'>(lockedDirection ?? 'entry')
  const [token, input] = useState('')
  const [scanning, scan] = useState(false)
  const [busy, wait] = useState(false)
  const [error, report] = useState('')
  const [result, show] = useState<ScanResult>()
  const camera = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (!scanning || disabled) return
    if (!navigator.mediaDevices?.getUserMedia) {
      report('Camera requires HTTPS or localhost. Paste the code instead.')
      scan(false)
      return
    }
    let stopped = false,
      stream: MediaStream | undefined
    const stop = () => stream?.getTracks().forEach((t) => t.stop())
    async function start() {
      try {
        const reader = Reader ? new Reader({ formats: ['qr_code'] }) : null
        const canvas = reader ? null : document.createElement('canvas')
        const ctx = canvas?.getContext('2d', { willReadFrequently: true }) ?? null
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (stopped || !camera.current) {
          stop()
          return
        }
        const video = camera.current
        video.srcObject = stream
        await video.play()
        while (!stopped) {
          let raw: string | undefined
          if (reader) {
            const [code] = await reader.detect(video)
            raw = code?.rawValue
          } else if (canvas && ctx && video.videoWidth > 0 && video.videoHeight > 0) {
            canvas.width = video.videoWidth
            canvas.height = video.videoHeight
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
            raw = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data
          }
          if (raw && !stopped) {
            input(raw)
            scan(false)
            break
          }
          await new Promise((r) => setTimeout(r, 180))
        }
      } catch (err) {
        if (!stopped) {
          const denied = err instanceof DOMException && err.name === 'NotAllowedError'
          report(
            denied
              ? 'Camera permission denied. Allow camera access or paste the code.'
              : 'Camera unavailable. Paste the code instead.',
          )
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
      <h2>{lockedDirection ? `Validate ${lockedDirection}` : 'Validate ticket'}</h2>
      {!lockedDirection && (
        <div className="duo">
          {(['entry', 'exit'] as const).map((d) => (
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
      )}
      <button
        className="btn"
        disabled={disabled || busy}
        type="button"
        onClick={() => {
          report('')
          scan(!scanning)
        }}
      >
        <Camera size={18} />
        {scanning ? 'Stop camera' : 'Scan with camera'}
      </button>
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
function CrowdLab({
  days,
  date,
  pickDate,
  session,
  disabled,
  records,
}: {
  days: string[]
  date: string
  pickDate: (d: string) => void
  session: Session
  disabled: boolean
  records: CrowdRecord[]
}) {
  const [diagId, setDiagId] = useState('napier')
  const [diag, setDiag] = useState<CrowdDiagnostics>()
  const [yoloBusy, setYoloBusy] = useState(false)
  const [yoloRes, setYoloRes] = useState<YoloRunResponse>()
  const [webcamOn, setWebcamOn] = useState(false)
  const [geoSim, setGeoSim] = useState(78)
  const [geoRes, setGeoRes] = useState<GeofencePingResult>()
  const [labErr, setLabErr] = useState('')
  const webcamRef = useRef<HTMLVideoElement>(null)
  const forecast = useFeed<CrowdForecastResponse>('/crowd/forecast?date=' + date)

  useEffect(() => {
    let dead = false
    api<CrowdDiagnostics>('/crowd/' + encodeURIComponent(diagId))
      .then((d) => {
        if (!dead) setDiag(d)
      })
      .catch(() => {})
    return () => {
      dead = true
    }
  }, [diagId, records])

  useEffect(() => {
    if (!webcamOn || disabled) return
    let stopped = false
    let stream: MediaStream | undefined
    const stop = () => stream?.getTracks().forEach((t) => t.stop())
    async function startCam() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('no-camera')
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (stopped || !webcamRef.current) {
          stop()
          return
        }
        webcamRef.current.srcObject = stream
        await webcamRef.current.play()
      } catch {
        if (!stopped) {
          setLabErr('Webcam unavailable. Use sample garden video or image upload.')
          setWebcamOn(false)
        }
      }
    }
    void startCam()
    return () => {
      stopped = true
      stop()
    }
  }, [webcamOn, disabled])

  async function runSampleYolo() {
    setYoloBusy(true)
    setLabErr('')
    try {
      const res = await api<YoloRunResponse>('/crowd/yolo/sample', 'POST', { placeId: 'zoo' }, session)
      setYoloRes(res)
      refresh()
    } catch (e) {
      setLabErr(explain(e))
    } finally {
      setYoloBusy(false)
    }
  }

  async function captureWebcamFrame() {
    const video = webcamRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      setLabErr('Webcam stream is not ready yet.')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
    setYoloBusy(true)
    setLabErr('')
    try {
      const res = await api<YoloRunResponse>(
        '/crowd/yolo/frame',
        'POST',
        { placeId: 'zoo', imageBase64: dataUrl },
        session,
      )
      setYoloRes(res)
      refresh()
    } catch (e) {
      setLabErr(explain(e))
    } finally {
      setYoloBusy(false)
    }
  }

  async function uploadFrame(file: File | undefined) {
    if (!file) return
    setYoloBusy(true)
    setLabErr('')
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('Read failed'))
        reader.readAsDataURL(file)
      })
      const res = await api<YoloRunResponse>(
        '/crowd/yolo/frame',
        'POST',
        { placeId: 'zoo', imageBase64: dataUrl },
        session,
      )
      setYoloRes(res)
      refresh()
    } catch (e) {
      setLabErr(explain(e))
    } finally {
      setYoloBusy(false)
    }
  }

  async function updateGeofence(optIn: boolean) {
    setLabErr('')
    try {
      const res = await api<GeofencePingResult>(
        '/crowd/geofence/ping',
        'POST',
        {
          placeId: 'palace',
          optIn,
          lng: 76.9581,
          lat: 8.51068,
          simulatedVisitors: geoSim,
        },
        session,
      )
      setGeoRes(res)
      refresh()
    } catch (e) {
      setLabErr(explain(e))
    }
  }

  return (
    <div className="stack">
      {labErr && (
        <p role="alert" className="error">
          {labErr}
        </p>
      )}
      <article className="box stack">
        <div className="row apart wrap">
          <h2>Unified Crowd Engine · Primary-Source Provenance</h2>
          <span className="sub">Counts are never summed across overlapping sensors</span>
        </div>
        <div className="crowd-grid">
          {records.map((rec) => (
            <button
              key={rec.placeId}
              type="button"
              className="crowd-card"
              aria-pressed={diagId === rec.placeId}
              onClick={() => setDiagId(rec.placeId)}
            >
              <div className="row apart">
                <strong>{rec.name ?? rec.placeId}</strong>
                <span className={'tag ' + (rec.dataClass ?? 'simulated')}>{rec.dataClass}</span>
              </div>
              <div className="row apart sub">
                <span>
                  {rec.count}/{rec.capacity} ({rec.occupancyPercent}%)
                </span>
                <span>
                  {rec.source} · {Math.round(rec.confidence * 100)}%
                </span>
              </div>
            </button>
          ))}
        </div>
        {diag && (
          <div className="sub">
            <b>{diag.name}</b> primary source: <code>{diag.primarySource}</code> · anti-double-counting:{' '}
            {String(diag.antiDoubleCounting)} · auxiliary feeds stored:{' '}
            {Object.entries(diag.observationsBySource)
              .map(([src, obs]) => `${src}=${obs.count}`)
              .join(', ')}
          </div>
        )}
      </article>

      <div className="ops-grid">
        <article className="box stack">
          <h3 className="row">
            <Video size={17} />
            P1 · YOLO Garden Counting (`zoo`)
          </h3>
          <p className="sub">
            Processes sample garden video or an uploaded camera frame without adding into museum QR totals.
          </p>
          <button type="button" className="btn primary" disabled={disabled || yoloBusy} onClick={runSampleYolo}>
            {yoloBusy ? 'Analyzing…' : 'Run YOLO on sample garden video'}
          </button>
          <div className="row wrap">
            <button
              type="button"
              className="btn"
              disabled={disabled || yoloBusy}
              onClick={() => setWebcamOn((v) => !v)}
            >
              <Camera size={16} />
              {webcamOn ? 'Stop webcam' : 'Start webcam'}
            </button>
            {webcamOn && (
              <button
                type="button"
                className="btn"
                disabled={disabled || yoloBusy}
                onClick={captureWebcamFrame}
              >
                Capture & count frame
              </button>
            )}
          </div>
          {webcamOn && <video ref={webcamRef} muted playsInline className="cv-preview" />}
          <label className="sub">
            Or analyze local image
            <input
              type="file"
              accept="image/*"
              disabled={disabled || yoloBusy}
              onChange={(e) => uploadFrame(e.target.files?.[0])}
            />
          </label>
          {yoloRes && (
            <div className="stack">
              <div className="success">
                {yoloRes.detector} · {yoloRes.rawDetections} people detected across {yoloRes.framesAnalyzed} frames →{' '}
                {yoloRes.estimatedCount}/100 ({Math.round(yoloRes.confidence * 100)}% conf)
              </div>
              {yoloRes.annotatedImageBase64 && (
                <img
                  src={yoloRes.annotatedImageBase64}
                  alt="Annotated pedestrian detection preview"
                  className="cv-preview"
                />
              )}
            </div>
          )}
        </article>

        <article className="box stack">
          <h3 className="row">
            <MapPin size={17} />
            P2 · GPS Geofencing (`palace`)
          </h3>
          <p className="sub">Opt-in tracking combined with simulated open-space visitors.</p>
          <label>
            Simulated open-space visitors ({geoSim})
            <input
              type="range"
              min={10}
              max={95}
              value={geoSim}
              onChange={(e) => setGeoSim(Number(e.target.value))}
            />
          </label>
          <div className="row wrap">
            <button type="button" className="btn" disabled={disabled} onClick={() => updateGeofence(true)}>
              Publish opt-in + simulated geofence
            </button>
            <button type="button" className="btn" disabled={disabled} onClick={() => updateGeofence(false)}>
              Clear opt-in ping
            </button>
          </div>
          {geoRes && (
            <div className="success">
              {geoRes.count}/100 ({geoRes.optInVisitors} opt-in + {geoRes.simulatedVisitors} simulated ·{' '}
              {geoRes.distanceMeters}m from center)
            </div>
          )}
        </article>
      </div>

      <article className="box stack">
        <div className="row apart wrap">
          <h3 className="row">
            <Sparkles size={17} />
            P1 · Random Forest Crowd Forecast
          </h3>
          <select value={date} onChange={(e) => pickDate(e.target.value)}>
            {days.map((d) => (
              <option value={d} key={d}>
                {dateLabel(d)}
              </option>
            ))}
          </select>
        </div>
        {forecast.data ? (
          <>
            <p className="sub">
              {forecast.data.model.algorithm} ({forecast.data.model.trees} trees · {forecast.data.model.trainingSamples}{' '}
              synthetic rows · validation MAE {forecast.data.model.mae} visitors)
            </p>
            <div className="crowd-grid">
              {forecast.data.forecasts.slice(0, 8).map((f, idx) => (
                <div key={f.slotId ?? `${f.placeId}-${idx}`} className="crowd-card">
                  <div className="row apart">
                    <b>
                      {f.placeId} · {f.startsAt ? time(f.startsAt) : ''}
                    </b>
                    <span className={f.level}>{f.occupancyPercent}%</span>
                  </div>
                  <div className="sub">
                    ~{f.predictedWaitMin}m wait · conf {Math.round(f.confidence * 100)}% · {f.source}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : !forecast.error ? (
          <SkeletonCard rows={2} label="Loading forecast…" />
        ) : null}
      </article>
    </div>
  )
}
