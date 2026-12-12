import { lazy, Suspense, useEffect, useState } from 'react'
import { Map, MapPin, Headphones, Ticket, WalletCards, ShieldCheck, LogOut, WifiOff } from 'lucide-react'
import { api, ApiError, explain, refresh, sample, useNetwork, useFeed } from './data'
import type { Booking, Schedule, ExploreProps, Session, Snapshot, StopId } from './contracts'
import { time, istDay, dateLabel, available } from './domain'
import { BookingScreen } from './Booking'
import { Wallet } from './Wallet'
import { Admin } from './Admin'
import { AudioWalk } from './Walk'

const routes = [
  ['/', 'Explore', Map],
  ['/book', 'Book', Ticket],
  ['/walk', 'Audio walk', Headphones],
  ['/wallet', 'Wallet', WalletCards],
  ['/admin', 'Operator', ShieldCheck],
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
export function App() {
  const [path, setPath] = useState(location.pathname)
  const [day, setDay] = useState(0)
  const [session, setSession] = useState<Session | null>(null)
  const [order, setOrder] = useState<{ booking: Booking; owner: string }>()
  const [problem, setProblem] = useState('')
  const [attempt, retry] = useState(0)
  const online = useNetwork()
  const admin = path === '/admin'
  const feed = useFeed<Snapshot>('/places', last ? JSON.parse(last) : sample.places)
  const snapshot = feed.data ?? sample.places
  const { places, demoNow } = snapshot
  const id = path.split('/')[2] as StopId
  const place = places.find((p) => p.id === id && p.bookable) ?? places[0]
  const days = [istDay(demoNow), istDay(demoNow, 1)]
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
    function navigate() {
      setPath(location.pathname)
      window.scrollTo(0, 0)
    }
    window.addEventListener('popstate', navigate)
    return () => window.removeEventListener('popstate', navigate)
  }, [])
  useEffect(() => {
    if (!online) return
    let dead = false
    restore(admin)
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
  }, [online, admin, attempt])
  async function logout() {
    try {
      if (session) await api('/session', 'DELETE', undefined, session)
      sessionStorage.removeItem('roamiq.order')
      setOrder(undefined)
      setSession(null)
      setProblem('')
      go(session?.role === 'operator' ? '/admin' : '/')
      retry((a) => a + 1)
    } catch (e) {
      setProblem(explain(e))
    }
  }
  function book(stop: StopId) {
    go('/book/' + stop)
  }
  function listen(stop: StopId) {
    localStorage.setItem('roamiq.stopId', stop)
    go('/walk')
  }
  return (
    <div className={'host ' + (path === '/' ? 'on-map' : '')}>
      <header className="top">
        <button className="brand" onClick={() => go('/')}>
          <img src="/tourism-logo.svg" alt="" />
          Roam<span>IQ</span>
        </button>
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
        <div className="clock">
          <b>
            {!online ? <WifiOff size={13} /> : <i className={live ? 'live' : ''} />}
            {time(demoNow)} IST · {dateLabel(days[0]).split(', ').pop()}
          </b>
          <span>Demo data · No real tickets</span>
        </div>
        {session?.role === 'operator' && (
          <button disabled={!online} className="btn square" aria-label="Sign out" onClick={logout}>
            <LogOut size={18} />
          </button>
        )}
      </header>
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
        {path === '/' && live && (
          <div className="map-heading">
            <span>
              <MapPin size={14} />
              Trivandrum · Kerala
            </span>
            <h1>Museum Quarter</h1>
          </div>
        )}
        <Suspense fallback={<div className="loading" />}>
          {path === '/' ? (
            <Explore
              places={places}
              isStale={!live}
              asOf={snapshot.asOf}
              availableIds={mapDay.data?.slots.filter(available).map((s) => s.placeId)}
              onBook={book}
              onListen={listen}
            />
          ) : admin ? (
            <Admin {...{ session, setSession, places, days, online }} />
          ) : path === '/walk' ? (
            <AudioWalk online={online} />
          ) : path.startsWith('/book') ? (
            <BookingScreen
              {...{ place, places, days, day, setDay, session, live }}
              onBook={book}
              onListen={listen}
              openWallet={(b) => {
                if (session) setOrder({ booking: b, owner: session.csrfToken })
                go('/wallet')
              }}
              back={() => go('/')}
            />
          ) : path === '/wallet' ? (
            <Wallet
              {...{ session, places, online, logout }}
              order={order && order.owner === session?.csrfToken ? order.booking : undefined}
              book={() => go('/book')}
            />
          ) : (
            <div className="page">{routes.find((r) => r[0] === path)?.[1] ?? 'Explore'}</div>
          )}
        </Suspense>
      </main>
    </div>
  )
}
