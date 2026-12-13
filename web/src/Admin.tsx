import { useState, useRef, useEffect, type FormEvent } from 'react'
import jsQR from 'jsqr'
import {
  Activity,
  CalendarClock,
  ClipboardList,
  ScanLine,
  ShieldCheck,
  Settings2,
  Camera,
  ChevronRight,
  TriangleAlert,
  ArrowRight,
  MapPin,
  Sparkles,
  UserCog,
} from 'lucide-react'
import type {
  Booking,
  BookingRules,
  CrowdDiagnostics,
  CrowdForecastResponse,
  CrowdRecord,
  GpsCheckIns,
  LocationHours,
  Metrics,
  Place,
  ScanResult,
  Session,
  Schedule,
  Slot,
  StaffMember,
} from './contracts'
import { api, ApiError, explain, refresh, useFeed } from './data'
import { dateLabel, istDay, time, price } from './domain'
import { SkeletonCard, SkeletonMetrics } from './Skeleton'
import { CrowdCounter } from './counter/CrowdCounter'
import { Forecast } from './Forecast'
import './admin.css'

interface Props {
  session: Session | null
  setSession: (s: Session | null) => void
  online: boolean
  places: Place[]
  days: string[]
  crowdRecords?: CrowdRecord[]
  gpsCheckIns?: GpsCheckIns
  onNavigate?: (path: string) => void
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
  onNavigate,
  heading = 'Admin sign in',
  scanner = false,
}: Props & { heading?: string; scanner?: boolean }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function signIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError('')
    try {
      const targetRole = scanner ? 'staff' : 'operator'
      const staff = await api<Session>('/session', 'POST', { role: targetRole, ...data })
      if (staff.role !== targetRole) {
        throw new Error()
      }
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
        {scanner ? <ScanLine size={36} color="var(--cyan)" /> : <ShieldCheck size={36} color="var(--cyan)" />}
        <h1>{heading}</h1>
        <p className="sub">
          {session?.role === 'staff' && !scanner
            ? 'Signed in as scanner staff. Enter admin credentials here, or switch to Staff login.'
            : session?.role === 'operator' && scanner
              ? 'Signed in as admin. Enter a scanner staff account here, or return to Admin console.'
              : session
                ? 'Signing in replaces this visitor session. Open this URL in a separate browser profile to keep your wallet.'
                : scanner
                  ? 'Staff portal · Sign in with your scanner staff credentials.'
                  : 'Admin portal · Sign in with your administrator credentials.'}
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
        {onNavigate && (
          <button
            type="button"
            className="btn"
            onClick={() => onNavigate(scanner ? '/operator' : '/staff')}
          >
            {scanner ? 'Administrator? Open Admin login' : 'Scanner staff? Open Staff login'}
          </button>
        )}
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
      ? 'Entry QR scanner · Staff sign in'
      : props.lockedDirection === 'exit'
        ? 'Exit QR scanner · Staff sign in'
        : 'Staff scanner sign in'
  return props.session?.role === 'staff' ? (
    <ScannerConsole {...props} session={props.session} />
  ) : (
    <SignIn {...props} heading={heading} scanner />
  )
}
function Console(props: Staff) {
  const { session, setSession, days, places, online, crowdRecords, gpsCheckIns } = props
  const settings = useFeed<{ rules: BookingRules; inventoryDays: string[] }>('/admin/booking-settings')
  const inventoryDays = settings.data?.inventoryDays ?? days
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
            ['Booking settings', Settings2],
            ['Events', CalendarClock],
            ['Crowd Lab', Activity],
            ['Staff', UserCog],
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
        <Orders days={inventoryDays} places={opts} confirm={confirm} disabled={stale} />
      ) : tab === 'Booking settings' ? (
        settings.error ? (
          <p role="alert" className="error">
            Booking settings unavailable. Check the API connection.
          </p>
        ) : settings.data ? (
          <RulesEditor
            key={settings.data.rules.revision}
            rules={settings.data.rules}
            places={places}
            today={days[0]}
            disabled={stale}
            confirm={confirm}
          />
        ) : (
          <SkeletonCard rows={4} label="Loading booking settings…" />
        )
      ) : tab === 'Events' ? (
        <Forecast session={session} />
      ) : tab === 'Crowd Lab' ? (
        <CrowdLab
          days={days}
          date={date}
          pickDate={pickDate}
          session={session}
          disabled={stale}
          records={crowdRecords ?? []}
          gpsCheckIns={gpsCheckIns}
        />
      ) : tab === 'Staff' ? (
        <StaffManager session={session} disabled={stale} confirm={confirm} />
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
                {inventoryDays.map((d) => (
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
function normalizeRules(rules: BookingRules, places: Place[]): BookingRules {
  const locationHours: Record<string, LocationHours> = {}
  for (const place of places) {
    locationHours[place.id] = rules.locationHours?.[place.id] ?? {
      openingTime: place.openingTime ?? '10:00',
      closingTime: place.closingTime ?? '17:00',
    }
  }
  return { ...rules, locationHours }
}

function RulesEditor({
  rules,
  places,
  today,
  disabled,
  confirm,
}: {
  rules: BookingRules
  places: Place[]
  today: string
  disabled: boolean
  confirm: (a: Action) => void
}) {
  const baseline = normalizeRules(rules, places)
  const [draft, setDraft] = useState(baseline)
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const closed = weekdays.filter((_, i) => draft.closedWeekdays.includes(i)).join(', ')
  const changed = JSON.stringify(draft) !== JSON.stringify(baseline)
  const invalidHours = places.some((place) => {
    const hrs = draft.locationHours?.[place.id]
    return !hrs || !hrs.openingTime || !hrs.closingTime || hrs.closingTime <= hrs.openingTime
  })
  const last = istDay(
    today,
    Number.isInteger(draft.maxDaysAhead) && draft.maxDaysAhead >= 0 && draft.maxDaysAhead <= 90
      ? draft.maxDaysAhead
      : 0,
  )
  const windowLabel = draft.maxDaysAhead === 0 ? 'Today only' : 'Through ' + dateLabel(last) + ' inclusive'
  const notice = draft.minNoticeMinutes
    ? draft.minNoticeMinutes + ' min before entry'
    : 'Until the entry window closes'
  const hoursSummary = places
    .map((place) => {
      const hrs = draft.locationHours?.[place.id]
      return hrs ? `${place.name} ${hrs.openingTime}–${hrs.closingTime}` : ''
    })
    .filter(Boolean)
    .join(', ')
  return (
    <form
      className="ops-grid booking-rules"
      onSubmit={(e) => {
        e.preventDefault()
        if (invalidHours) return
        confirm({
          title: 'Save booking settings',
          url: '/admin/booking-settings',
          method: 'PUT',
          changes: { ...draft },
          summary: [
            windowLabel,
            closed ? 'Closed ' + closed : 'No weekly closures',
            notice,
            draft.salesPaused ? 'All new sales paused' : 'New sales open',
            draft.passEnabled ? 'City Pass enabled' : 'City Pass paused',
            hoursSummary,
          ]
            .filter(Boolean)
            .join(' · '),
        })
      }}
    >
      <section className="box stack">
        <h2>Booking window</h2>
        <small>All dates and opening/closing times use IST.</small>
        <label>
          Maximum days ahead
          <input
            type="number"
            required
            min={0}
            max={90}
            value={Number.isNaN(draft.maxDaysAhead) ? '' : draft.maxDaysAhead}
            onChange={(e) => setDraft({ ...draft, maxDaysAhead: e.target.valueAsNumber })}
          />
        </label>
        <small>0 allows today only. 1 adds tomorrow. Choose up to 90 days.</small>
        <label>
          Minimum notice in minutes
          <input
            type="number"
            required
            min={0}
            max={1440}
            value={Number.isNaN(draft.minNoticeMinutes) ? '' : draft.minNoticeMinutes}
            onChange={(e) => setDraft({ ...draft, minNoticeMinutes: e.target.valueAsNumber })}
          />
        </label>
        <small>
          0 allows booking until the entry window closes. Set up to 1,440 minutes before the start.
        </small>
        <div className="stack">
          <strong>Weekly closures</strong>
          <div className="row wrap" role="group" aria-label="Closed weekdays">
            {weekdays.map((label, i) => {
              const active = draft.closedWeekdays.includes(i)
              return (
                <button
                  type="button"
                  key={label}
                  className="btn"
                  aria-pressed={active}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      closedWeekdays: active
                        ? draft.closedWeekdays.filter((d) => d !== i)
                        : [...draft.closedWeekdays, i].sort(),
                    })
                  }
                >
                  {label}
                </button>
              )
            })}
          </div>
          <small>Selected days close both venues every week. For a one-off closure, use Slots.</small>
        </div>
        <div className="stack">
          <strong>Location opening &amp; closing hours (IST)</strong>
          <small>Unentered bookings automatically become invalid after a location&apos;s closing time.</small>
          {places.map((place) => {
            const hrs = draft.locationHours?.[place.id] ?? { openingTime: '10:00', closingTime: '17:00' }
            const rowInvalid = !hrs.openingTime || !hrs.closingTime || hrs.closingTime <= hrs.openingTime
            return (
              <div className="location-hours-row" key={place.id}>
                <div className="row apart wrap">
                  <b>{place.name}</b>
                  {!place.bookable && <small className="sub">Grounds</small>}
                </div>
                <div className="location-hours-inputs">
                  <label>
                    Opening time
                    <input
                      type="time"
                      required
                      value={hrs.openingTime}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          locationHours: {
                            ...draft.locationHours,
                            [place.id]: { ...hrs, openingTime: e.target.value },
                          },
                        })
                      }
                    />
                  </label>
                  <label>
                    Closing time
                    <input
                      type="time"
                      required
                      value={hrs.closingTime}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          locationHours: {
                            ...draft.locationHours,
                            [place.id]: { ...hrs, closingTime: e.target.value },
                          },
                        })
                      }
                    />
                  </label>
                </div>
                {rowInvalid && (
                  <small className="error" role="alert">
                    Closing time must be later than opening time.
                  </small>
                )}
              </div>
            )
          })}
        </div>
        <label className="rule-switch">
          <input
            type="checkbox"
            checked={draft.salesPaused}
            onChange={(e) => setDraft({ ...draft, salesPaused: e.target.checked })}
          />{' '}
          Pause all new bookings
        </label>
        <label className="rule-switch">
          <input
            type="checkbox"
            checked={draft.passEnabled}
            onChange={(e) => setDraft({ ...draft, passEnabled: e.target.checked })}
          />{' '}
          Allow City Pass sales
        </label>
      </section>
      <aside className="box stack">
        <h2>Visitor preview</h2>
        <strong className={draft.salesPaused ? 'error' : 'success'}>
          {draft.salesPaused
            ? 'Sales paused'
            : draft.passEnabled
              ? 'Single entry and City Pass'
              : 'Single entry only'}
        </strong>
        <span>{windowLabel}</span>
        <span>{notice}</span>
        <span>{closed ? 'Closed every ' + closed : 'No weekly closures'}</span>
        <div className="stack">
          <strong>Location hours</strong>
          {places.map((place) => {
            const hrs = draft.locationHours?.[place.id]
            return hrs ? (
              <small key={place.id}>
                {place.name}: {hrs.openingTime} – {hrs.closingTime} IST
              </small>
            ) : null
          })}
        </div>
        <p className="sub">
          Existing tickets, paused dates and capacity changes stay in place. Unentered bookings become
          invalid once their slot or closing time passes.
        </p>
        <button className="btn primary" disabled={disabled || !changed || invalidHours}>
          Review changes
        </button>
        <button className="btn" type="button" disabled={!changed} onClick={() => setDraft(baseline)}>
          Discard changes
        </button>
      </aside>
    </form>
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
        <div>
          <h1>{title}</h1>
          <small className="sub">
            Signed in as {session.displayName || session.username || 'Staff'} (
            {session.role === 'staff' ? 'Scanner staff' : 'Operator'})
          </small>
        </div>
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
        <Gate
          key={venue}
          venue={venue}
          session={session}
          disabled={stale}
          lockedDirection={lockedDirection}
        />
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
function StaffManager({
  session,
  disabled,
  confirm,
}: {
  session: Session
  disabled: boolean
  confirm: (a: Action) => void
}) {
  const staffFeed = useFeed<{ staff: StaffMember[] }>('/admin/staff')
  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [resetId, setResetId] = useState<string | null>(null)
  const [newPassword, setNewPassword] = useState('')

  async function createStaff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (disabled || busy) return
    setError('')
    setNotice('')
    const cleanUser = username.trim()
    if (cleanUser.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(cleanUser)) {
      setError('Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setBusy(true)
    try {
      const created = await api<StaffMember>(
        '/admin/staff',
        'POST',
        { username: cleanUser, password, displayName: displayName.trim() || undefined },
        session,
      )
      setDisplayName('')
      setUsername('')
      setPassword('')
      setNotice(`Created scanner staff @${created.username}. They can sign in at /scanner, /scanner/entry, or /scanner/exit.`)
      refresh()
    } catch (err) {
      setError(explain(err))
    } finally {
      setBusy(false)
    }
  }

  async function submitPasswordReset(member: StaffMember) {
    if (disabled || busy || newPassword.length < 6) {
      setError('New password must be at least 6 characters.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api<StaffMember>(
        `/admin/staff/${encodeURIComponent(member.id)}`,
        'PATCH',
        { password: newPassword, reason: `Password reset for @${member.username}` },
        session,
      )
      setResetId(null)
      setNewPassword('')
      setNotice(`Updated password for @${member.username}.`)
      refresh()
    } catch (err) {
      setError(explain(err))
    } finally {
      setBusy(false)
    }
  }

  const members = staffFeed.data?.staff ?? []
  return (
    <div className="ops-grid">
      <form className="box stack" onSubmit={createStaff}>
        <h2>Add scanner staff</h2>
        <p className="sub">
          Staff accounts can sign in to <code>/scanner</code>, <code>/scanner/entry</code>, and{' '}
          <code>/scanner/exit</code> to validate QR tickets without access to Bookings, Slots, Settings, or Crowd Lab.
        </p>
        <label>
          Display name
          <input
            maxLength={64}
            placeholder="e.g. Gate 1 Attendant"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </label>
        <label>
          Username
          <input
            required
            minLength={3}
            maxLength={32}
            placeholder="Letters, numbers, . _ -"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <label>
          Initial password
          <input
            required
            type="password"
            minLength={6}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="success">
            {notice}
          </p>
        )}
        <button className="btn primary" disabled={disabled || busy}>
          {busy ? 'Creating…' : 'Create scanner staff'}
        </button>
      </form>

      <section className="box stack">
        <div className="row apart wrap">
          <h2>Scanner staff accounts</h2>
          <span className="sub">{members.length} total</span>
        </div>
        {staffFeed.error ? (
          <p role="alert" className="error">
            Could not load staff accounts.{' '}
            <button type="button" className="btn" onClick={refresh}>
              Retry
            </button>
          </p>
        ) : !staffFeed.data ? (
          <SkeletonCard rows={3} label="Loading staff accounts…" />
        ) : members.length === 0 ? (
          <p className="sub">
            No scanner staff accounts yet. Create one on the left, or use operator credentials directly.
          </p>
        ) : (
          <div className="stack">
            {members.map((m) => (
              <article className="slot-line stack" key={m.id}>
                <div className="row apart wrap">
                  <div className="grow">
                    <b>{m.displayName}</b> · <code>@{m.username}</code>
                    <div className="sub">
                      <span className={m.active ? 'success' : 'error'}>
                        {m.active ? 'Active' : 'Disabled'}
                      </span>{' '}
                      · {m.scanCount} {m.scanCount === 1 ? 'scan' : 'scans'}
                    </div>
                  </div>
                  <div className="row wrap">
                    <button
                      type="button"
                      className="btn"
                      disabled={disabled || busy}
                      onClick={() => {
                        setResetId(resetId === m.id ? null : m.id)
                        setNewPassword('')
                        setError('')
                      }}
                    >
                      Reset password
                    </button>
                    <button
                      type="button"
                      className={m.active ? 'btn danger' : 'btn'}
                      disabled={disabled || busy}
                      onClick={() =>
                        confirm({
                          title: (m.active ? 'Disable ' : 'Enable ') + m.displayName,
                          summary: m.active
                            ? `Revoke @${m.username}'s access to all QR scanners immediately.`
                            : `Restore @${m.username}'s access to QR scanners.`,
                          url: `/admin/staff/${encodeURIComponent(m.id)}`,
                          method: 'PATCH',
                          changes: { active: !m.active },
                        })
                      }
                    >
                      {m.active ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                </div>
                {resetId === m.id && (
                  <div className="row wrap">
                    <input
                      type="password"
                      minLength={6}
                      maxLength={128}
                      placeholder="New password (min 6 chars)"
                      aria-label={`New password for ${m.username}`}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn primary"
                      disabled={disabled || busy}
                      onClick={() => void submitPasswordReset(m)}
                    >
                      Save password
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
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
            <option value="invalid">Invalid</option>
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
                <b className={t.status === 'invalid' || t.status === 'cancelled' ? 'error' : undefined}>
                  {name(t.placeId)} · {t.status}
                  {t.invalidReason ? ` (${t.invalidReason})` : ''}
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
  gpsCheckIns,
}: {
  days: string[]
  date: string
  pickDate: (d: string) => void
  session: Session
  disabled: boolean
  records: CrowdRecord[]
  gpsCheckIns?: GpsCheckIns
}) {
  const [diagId, setDiagId] = useState('napier')
  const [diag, setDiag] = useState<CrowdDiagnostics>()
  const [geoSim, setGeoSim] = useState(78)
  const [geoRes, setGeoRes] = useState<{ count: number }>()
  const [labErr, setLabErr] = useState('')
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

  async function updateGeofence(optIn: boolean) {
    setLabErr('')
    try {
      const res = await api<{ count: number }>(
        '/crowd/geofence/ping',
        'POST',
        {
          placeId: 'palace',
          optIn,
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
      <CrowdCounter
        places={records.map((r) => ({
          id: r.placeId,
          name: r.name ?? r.placeId,
          capacity: r.capacity,
        }))}
      />
      {labErr && (
        <p role="alert" className="error">
          {labErr}
        </p>
      )}
      <article className="box stack">
        <div className="row apart wrap">
          <h2>Venue readings</h2>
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
                  {rec.thresholds && (rec.thresholds.lowMaxPct !== 40 || rec.thresholds.moderateMaxPct !== 75)
                    ? ` · High ≥ ${rec.thresholds.moderateMaxPct}%`
                    : ''}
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

      <article className="box stack">
        <h3 className="row">
          <MapPin size={17} />
          GPS crowd check-ins
        </h3>
        {gpsCheckIns ? (
          <div>
            <p className="sub">Opt-in check-ins in the last {gpsCheckIns.windowMinutes} minutes</p>
            {Object.entries(gpsCheckIns.byPlace).map(([id, count]) => (
              <p key={id}>
                {records.find((record) => record.placeId === id)?.name ?? id} · {count}
              </p>
            ))}
          </div>
        ) : (
          <p className="sub">Live GPS check-ins unavailable</p>
        )}
        <h4>Palace grounds simulation</h4>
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
            Publish GPS demo
          </button>
          <button type="button" className="btn" disabled={disabled} onClick={() => updateGeofence(false)}>
            Clear demo check-in
          </button>
        </div>
        {geoRes && <div className="success">{geoRes.count}/100 simulated</div>}
      </article>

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
              {forecast.data.model.algorithm} ({forecast.data.model.trees} trees ·{' '}
              {forecast.data.model.trainingSamples} training rows
              {forecast.data.model.feedbackSamples
                ? ` · ${forecast.data.model.feedbackSamples} visitor crowd rating${
                    forecast.data.model.feedbackSamples === 1 ? '' : 's'
                  }`
                : ''}{' '}
              · validation MAE {forecast.data.model.mae} visitors)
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
