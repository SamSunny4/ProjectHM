import { useState, type FormEvent } from 'react'
import { ArrowRight, LogIn, LogOut, ShieldCheck, Ticket, UserCheck, UserPlus } from 'lucide-react'
import { api, explain, refresh } from './data'
import type { CrowdFeedbackStatus, Place, Session } from './contracts'
import { CrowdRatingCard } from './CrowdRating'
import { dateLabel, istDay } from './domain'

const PLACE_NAMES: Record<string, string> = {
  napier: 'Napier Museum',
  gallery: 'Sree Chithra Art Gallery',
  zoo: 'Zoo & Gardens',
  palace: 'Kanakakkunnu Palace grounds',
}

export function AccountScreen({
  session,
  setSession,
  online,
  places,
  feedback,
  returnTo,
  clearReturnTo,
  logout,
  onNavigate,
}: {
  session: Session | null
  setSession: (s: Session | null) => void
  online: boolean
  places: Place[]
  feedback?: CrowdFeedbackStatus
  returnTo?: string | null
  clearReturnTo?: () => void
  logout: () => void
  onNavigate: (path: string) => void
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const placeName = (id: string) => places.find((p) => p.id === id)?.name ?? PLACE_NAMES[id] ?? id

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!online || busy) return
    setError('')
    setStatus('')
    const cleanUser = username.trim()
    if (mode === 'register') {
      if (cleanUser.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(cleanUser)) {
        setError('Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.')
        return
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.')
        return
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }
    }

    setBusy(true)
    try {
      const next =
        mode === 'register'
          ? await api<Session>(
              '/session/register',
              'POST',
              {
                username: cleanUser,
                password,
                displayName: displayName.trim() || undefined,
              },
              session ?? undefined,
            )
          : await api<Session>(
              '/session/login',
              'POST',
              { username: cleanUser, password },
              session ?? undefined,
            )
      sessionStorage.removeItem('roamiq.order')
      setSession(next)
      setPassword('')
      setConfirmPassword('')
      setStatus(
        mode === 'register'
          ? `Account created. Welcome, ${next.displayName || next.username}!`
          : `Signed in as ${next.displayName || next.username}.`,
      )
      refresh()
      if (returnTo) {
        const target = returnTo
        clearReturnTo?.()
        if (next.role === 'visitor') onNavigate(target)
      }
    } catch (err) {
      setError(explain(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page account-page stack">
      {session?.authenticated ? (
        <div className="account-card stack">
          <div className="row apart wrap">
            <div className="row">
              <div className="account-avatar" aria-hidden="true">
                {session.role === 'operator' ? <ShieldCheck size={24} /> : <UserCheck size={24} />}
              </div>
              <div>
                <h1>{session.displayName || session.username || 'Account'}</h1>
                <div className="sub">
                  @{session.username} · {session.role === 'operator' ? 'Operator' : 'Visitor'} account
                </div>
              </div>
            </div>
            <button className="btn" disabled={!online} onClick={logout}>
              <LogOut size={16} />
              Sign out
            </button>
          </div>
          {status && (
            <p role="status" className="success">
              {status}
            </p>
          )}
          <div className="row wrap">
            <button className="btn primary" onClick={() => onNavigate('/wallet')}>
              <Ticket size={17} />
              Open my wallet
            </button>
            <button className="btn" onClick={() => onNavigate('/')}>
              Explore map
            </button>
            {session.role === 'operator' && (
              <button className="btn" onClick={() => onNavigate('/operator')}>
                Operator desk
              </button>
            )}
          </div>
        </div>
      ) : (
        <form className="account-card stack" onSubmit={submit}>
          <div className="account-tabs" role="tablist" aria-label="Account mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className="btn"
              aria-pressed={mode === 'login'}
              onClick={() => {
                setMode('login')
                setError('')
              }}
            >
              <LogIn size={16} />
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className="btn"
              aria-pressed={mode === 'register'}
              onClick={() => {
                setMode('register')
                setError('')
              }}
            >
              <UserPlus size={16} />
              Register
            </button>
          </div>
          <div>
            <h1>{mode === 'login' ? 'Sign in to Roamio' : 'Create your Roamio account'}</h1>
            <p className="sub">
              {returnTo
                ? 'Sign in or create an account to continue your timed booking.'
                : mode === 'login'
                  ? 'Access your saved passes, QR tickets, and post-visit crowdness ratings.'
                  : 'Book timed tickets, save passes across sessions, and help keep crowd forecasts accurate.'}
            </p>
          </div>
          {mode === 'register' && (
            <label>
              Display name
              <input
                name="displayName"
                placeholder="e.g. Asha Nair"
                maxLength={64}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </label>
          )}
          <label>
            Username
            <input
              name="username"
              autoComplete="username"
              required
              minLength={mode === 'register' ? 3 : 1}
              maxLength={32}
              placeholder={mode === 'register' ? 'Letters, numbers, . _ -' : 'Enter username'}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              required
              minLength={mode === 'register' ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {mode === 'register' && (
            <label>
              Confirm password
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </label>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={!online || busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
            <ArrowRight size={18} />
          </button>
        </form>
      )}

      {feedback && feedback.pendingTickets.length > 0 && (
        <div className="stack">
          <h2>Rate your completed visits</h2>
          {feedback.pendingTickets.map((t) => (
            <CrowdRatingCard
              key={t.ticketId}
              placeId={t.placeId}
              placeName={placeName(t.placeId)}
              ticketId={t.ticketId}
              session={session}
              online={online}
              heading={`Finished visiting ${placeName(t.placeId)}? Rate the crowd`}
            />
          ))}
        </div>
      )}

      {feedback && feedback.myFeedback.length > 0 && (
        <div className="account-card stack">
          <h2>Your submitted crowd ratings</h2>
          <div className="stack">
            {feedback.myFeedback.map((item) => (
              <div key={item.id} className="row apart wrap feedback-row">
                <div>
                  <strong>{placeName(item.placeId)}</strong>
                  <div className="sub">
                    {dateLabel(istDay(item.visitDay + 'T00:00:00Z'))} ·{' '}
                    {String(item.visitHour).padStart(2, '0')}:00 IST
                    {item.comment ? ` · “${item.comment}”` : ''}
                  </div>
                </div>
                <span className="ml-pill">
                  {item.rating}/5 · ~{item.reportedOccupancyPercent}% crowd
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
