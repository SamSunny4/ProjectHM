import { lazy, Suspense, useEffect, useState } from 'react'
import {
  Sparkles,
  Map,
  MapPin,
  Headphones,
  Ticket,
  WalletCards,
  LogOut,
  WifiOff,
  User,
  UserCheck,
  MessageSquareHeart,
  Share,
  Smartphone,
} from 'lucide-react'
import { usePwaInstall } from './pwaInstall'
import { api, ApiError, explain, refresh, sample, useNetwork, useFeed } from './data'
import type {
  Booking,
  CrowdFeedbackStatus,
  CrowdSnapshot,
  ExploreProps,
  Schedule,
  Session,
  Snapshot,
  StopId,
} from './contracts'
import { time, istDay, dateLabel, available } from './domain'
import { AccountScreen } from './Account'
import { BookingScreen } from './Booking'
import { Wallet } from './Wallet'
import { Admin, Scanner } from './Admin'
import { AudioWalk } from './Walk'
import { NavigationLanding } from './NavigationLanding'
import { LoadingStage } from './Skeleton'

const routes = [
  ['/', 'Explore', Map],
  ['/book', 'Book', Ticket],
  ['/walk', 'Audio walk', Headphones],
  ['/wallet', 'Wallet', WalletCards],
] as const
function Directory({ places, onBook, onListen }: ExploreProps) {
  return (
    <section className="page stack">
      <h1>Museum Quarter</h1>
      {places.map((p) => (
        <article key={p.id} className="box row wrap">
          <div className="grow">
            <h2>{p.name}</h2>
            {p.level} · {p.occupancy}/{p.capacity} · {p.waitMin} min wait
          </div>
          <button className="btn" onClick={() => onListen(p.id)}>
            Listen
          </button>
          {p.bookable && (
            <button className="btn primary" onClick={() => onBook(p.id)}>
              Book
            </button>
          )}
        </article>
      ))}
    </section>
  )
}
const Explore = lazy(async () => {
  try {
    const [mod] = await Promise.all([import('./explore'), import('./mapWorker')])
    return { default: mod.Explore }
  } catch {
    return { default: Directory }
  }
})
export function go(path: string) {
  history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
async function restore(operator: boolean) {
  try {
    return await api<Session>('/session')
  } catch (e) {
    if (e instanceof ApiError && e.status === 401)
      return operator ? null : api<Session>('/session', 'POST', { role: 'visitor' })
    throw e
  }
}
const last = localStorage.getItem('roamiq.places')
const lastCrowd = localStorage.getItem('roamiq.crowd')
export function App() {
  const [path, setPath] = useState(location.pathname)
  const [suggestions, setSuggestions] = useState(false)
  const [requestedDay, setDay] = useState(0)
  const pwa = usePwaInstall()
  const [session, setSession] = useState<Session | null>(null)
  const [returnTo, setReturnTo] = useState<string | null>(null)
  const [order, setOrder] = useState<{ booking: Booking; owner: string }>()
  const [problem, setProblem] = useState('')
  const [attempt, retry] = useState(0)
  const [promptDismissed, setPromptDismissed] = useState(false)
  const online = useNetwork()
  const isOperator = path === '/operator'
  const scannerDirection: 'entry' | 'exit' | undefined =
    path === '/scanner/entry' ? 'entry' : path === '/scanner/exit' ? 'exit' : undefined
  const isScanner = path === '/staff' || path === '/scanner' || !!scannerDirection
  const staffMode = isOperator ? 'operator' : isScanner ? 'scanner' : null
  const feed = useFeed<Snapshot>('/places', last ? JSON.parse(last) : sample.places)
  const crowdFeed = useFeed<CrowdSnapshot>('/crowd', lastCrowd ? JSON.parse(lastCrowd) : sample.crowd)
  const feedbackFeed = useFeed<CrowdFeedbackStatus>(
    online && !staffMode && session ? '/crowd/feedback' : null,
    undefined,
    12000,
  )
  const snapshot = feed.data ?? sample.places
  const isSimulatedClock = snapshot.clockMode === 'simulated'
  const [nowMs, setNowMs] = useState(() => Date.now())
  useEffect(() => {
    if (isSimulatedClock) return
    const id = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [isSimulatedClock])
  const crowdRecords = crowdFeed.data?.records ?? sample.crowd.records
  const gpsCheckIns = crowdFeed.data?.gpsCheckIns
  const gpsLive = online && !!crowdFeed.received && !crowdFeed.error
  const pendingRating = feedbackFeed.data?.pendingTickets?.[0]
  const { places, demoNow } = snapshot
  const liveNow = isSimulatedClock ? demoNow : new Date(nowMs).toISOString()
  const id = path.split('/')[2] as StopId
  const place = places.find((p) => p.id === id && p.bookable) ?? places[0]
  const days = Array.from({length: (feed.data?.bookingRules?.maxDaysAhead ?? 1) + 1}, (_,i)=>istDay(liveNow,i))
  const day = requestedDay < days.length ? requestedDay : 0
  const mapDay = useFeed<Schedule>(path === '/' ? '/slots?date=' + days[day] : null)
  const live = online && !!feed.received && !feed.error
  useEffect(() => {
    if (!online || !window.EventSource) return
    const events = new EventSource('/api/v1/events')
    events.onmessage = refresh
    return () => events.close()
  }, [online])
  useEffect(() => {
    if (feed.received) localStorage.setItem('roamiq.places', JSON.stringify(snapshot))
  }, [snapshot, feed.received])
  useEffect(() => {
    if (crowdFeed.received && crowdFeed.data?.records) {
      localStorage.setItem('roamiq.crowd', JSON.stringify(crowdFeed.data))
    }
  }, [crowdFeed.data, crowdFeed.received])
  useEffect(() => {
    function navigate() {
      setSuggestions(false)
      setPath(location.pathname)
      if (location.pathname !== '/account') setReturnTo(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('popstate', navigate)
    return () => window.removeEventListener('popstate', navigate)
  }, [])
  useEffect(() => {
    if (!online) return
    let dead = false
    restore(!!staffMode)
      .then((s) => {
        if (!dead) {
          setSession(s)
          setProblem('')
        }
      })
      .catch((e) => {
        if (!dead) setProblem(explain(e))
      })
    return () => {
      dead = true
    }
  }, [online, staffMode, attempt])
  async function logout() {
    try {
      if (session) await api('/session', 'DELETE', undefined, session)
      sessionStorage.removeItem('roamiq.order')
      setOrder(undefined)
      setSession(null)
      setProblem('')
      go(isScanner ? path : isOperator ? '/operator' : '/')
      retry((a) => a + 1)
    } catch (e) {
      setProblem(explain(e))
    }
  }
  function book(stop: StopId) {
    go('/book/' + stop)
  }
  function openAccount(nextPath?: string) {
    setReturnTo(nextPath && nextPath.startsWith('/') ? nextPath : null)
    go('/account')
  }
  function listen(stop: StopId) {
    localStorage.setItem('roamiq.stopId', stop)
    go('/walk?stop=' + stop)
  }
  return (
    <div className={'host ' + (path === '/' ? 'on-map' : '')}>
      <header className="top">
        {staffMode ? (
          <div className="brand">
            <img src="/tourism-logo.svg" alt="" />
            Roam<span>io</span>
          </div>
        ) : (
          <button className="brand" onClick={() => go('/')}>
            <img src="/tourism-logo.svg" alt="" />
            Roam<span>io</span>
          </button>
        )}
        {!staffMode && (
          <span className="city-name">
            <MapPin size={16} />
            Trivandrum, Kerala
          </span>
        )}
        {!staffMode && (
          <nav aria-label="Main">
            {routes.map(([url, label, Icon]) => (
              <button
                key={url}
                aria-current={(url === '/' ? path === '/' : path.startsWith(url)) ? 'page' : undefined}
                onClick={() => go(url)}
              >
                <Icon size={20} />
                {label}
              </button>
            ))}
          </nav>
        )}
        {path === '/' && (
          <button className="for-you" onClick={() => setSuggestions(true)} aria-haspopup="dialog">
            <Sparkles size={16} />
            For you
          </button>
        )}
        <div className="clock">
          <b>
            {!online ? <WifiOff size={13} /> : <i className={live ? 'live' : ''} />}
            {time(liveNow)} IST <time>· {dateLabel(days[0]).split(', ').pop()}</time>
          </b>
          <span title="No real tickets">{isSimulatedClock ? 'Demo clock' : 'Live clock'}</span>
        </div>
        {!staffMode && (
          <button
            className={'btn account-chip' + (session?.authenticated ? ' is-signed-in' : '')}
            aria-current={path === '/account' ? 'page' : undefined}
            onClick={() => openAccount()}
          >
            {session?.authenticated ? <UserCheck size={16} /> : <User size={16} />}
            <span>{session?.authenticated ? session.displayName || session.username || 'Account' : 'Sign in'}</span>
          </button>
        )}
        {(session?.role === 'operator' || session?.role === 'staff') && staffMode && (
          <button disabled={!online} className="btn square" aria-label="Sign out" onClick={logout}>
            <LogOut size={18} />
          </button>
        )}
      </header>
      {!staffMode &&
        pwa.showAutoBanner &&
        !(online && pendingRating && !promptDismissed && path !== '/wallet' && path !== '/account') && (
          <div role="status" className="install-prompt">
            {pwa.isIos ? <Share size={16} /> : <Smartphone size={16} />}
            <span>
              {pwa.canPrompt
                ? 'Install Roamio for quick launch & offline walk.'
                : pwa.installHelp}
            </span>
            {pwa.canPrompt && (
              <button className="btn primary" onClick={() => void pwa.promptInstall()}>
                Install app
              </button>
            )}
            <button className="btn" aria-label="Dismiss install prompt" onClick={pwa.dismiss}>
              Later
            </button>
          </div>
        )}
      {!staffMode &&
        online &&
        pendingRating &&
        !promptDismissed &&
        path !== '/wallet' &&
        path !== '/account' && (
          <div role="status" className="visit-prompt">
            <MessageSquareHeart size={16} />
            <span>
              Finished visiting {places.find((p) => p.id === pendingRating.placeId)?.name ?? pendingRating.placeId}?
              Rate how crowded it was to update the ML model.
            </span>
            <button className="btn primary" onClick={() => go('/wallet')}>
              Rate visit
            </button>
            <button className="btn" onClick={() => setPromptDismissed(true)}>
              Later
            </button>
          </div>
        )}
      {(!online || feed.error || problem) && (
        <div role="status" className="banner">
          {!online ? 'Offline · Last known data' : problem || 'Server unavailable · Last known data'}{' '}
          {online && (
            <button
              onClick={() => {
                retry((a) => a + 1)
                refresh()
              }}
            >
              Retry
            </button>
          )}
        </div>
      )}
      <main className={path === '/' ? 'map-stage' : ''}>
        <Suspense fallback={<LoadingStage map={path === '/'} />}>
          {path === '/' ? (
            <Explore
              suggestions={suggestions}
              closeSuggestions={() => setSuggestions(false)}
              demoNow={liveNow}
              places={places}
              crowdRecords={crowdRecords}
              session={session}
              online={online}
              gpsCheckIns={gpsCheckIns}
              gpsLive={gpsLive}
              isStale={!live}
              asOf={snapshot.asOf}
              availableIds={mapDay.data?.slots.filter(available).map((s) => s.placeId)}
              onBook={book}
              onListen={listen}
            />
          ) : isOperator ? (
            <Admin
              {...{ session, setSession, places, days, online }}
              crowdRecords={crowdRecords}
              gpsCheckIns={gpsLive ? gpsCheckIns : undefined}
              onNavigate={go}
            />
          ) : isScanner ? (
            <Scanner
              key={scannerDirection ?? 'both'}
              {...{ session, setSession, places, days, online }}
              lockedDirection={scannerDirection}
              onNavigate={go}
            />
          ) : path === '/account' ? (
            <AccountScreen
              session={session}
              setSession={setSession}
              online={online}
              places={places}
              feedback={feedbackFeed.data}
              returnTo={returnTo}
              clearReturnTo={() => setReturnTo(null)}
              logout={logout}
              onNavigate={go}
            />
          ) : path === '/walk' ? (
            <AudioWalk online={online} session={session} places={places} />
          ) : path.startsWith('/book') ? (
            <BookingScreen
              {...{ place, places, days, day, setDay, session, live }}
              onBook={book}
              onListen={listen}
              openWallet={(b) => {
                if (session) setOrder({ booking: b, owner: session.csrfToken })
                go('/wallet')
              }}
              openAccount={() => openAccount(path)}
              back={() => go('/')}
            />
          ) : path === '/wallet' ? (
            <Wallet
              {...{ session, places, online, logout }}
              feedback={feedbackFeed.data}
              openAccount={() => openAccount()}
              order={order && order.owner === session?.csrfToken ? order.booking : undefined}
              book={() => go('/book')}
            />
          ) : path === '/navigation' || path === '/nav' || path === '/urls' ? (
            <NavigationLanding places={places} session={session} onNavigate={go} />
          ) : (
            <div className="page">{routes.find((r) => r[0] === path)?.[1] ?? 'Explore'}</div>
          )}
        </Suspense>
      </main>
    </div>
  )
}
