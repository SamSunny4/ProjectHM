import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Building2,
  Check,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Headphones,
  Map as MapIcon,
  Presentation,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  UserCog,
  WalletCards,
} from 'lucide-react'
import type { Place, Session } from './contracts'
import './navigation.css'

type PortalGroup = 'Visitor' | 'Scanner Staff' | 'Admin & Operations' | 'Presentation & API'

interface NavDestination {
  path: string
  title: string
  group: PortalGroup
  description: string
  badge?: string
  fullReload?: boolean
  externalUrl?: string
  icon: typeof Compass
}

const GROUPS: PortalGroup[] = [
  'Visitor',
  'Scanner Staff',
  'Admin & Operations',
  'Presentation & API',
]

export function NavigationLanding({
  places,
  session,
  onNavigate,
}: {
  places: Place[]
  session: Session | null
  onNavigate: (path: string) => void
}) {
  const [query, setQuery] = useState('')
  const [activeGroup, setActiveGroup] = useState<'All' | PortalGroup>('All')
  const [copied, setCopied] = useState('')

  const origin = window.location.origin
  const apiDocsUrl = `${window.location.protocol}//${window.location.hostname}:8173/docs`

  const destinations: NavDestination[] = useMemo(
    () => [
      {
        path: '/',
        title: 'Explore Crowd Map',
        group: 'Visitor',
        badge: '3D & 2D',
        description:
          'Interactive Museum Quarter & 32-spot Trivandrum map, building indoor floorplans, walking routes, and AI For You picks.',
        icon: MapIcon,
      },
      {
        path: '/book',
        title: 'Book Timed Entry',
        group: 'Visitor',
        badge: 'Single & ₹130 Pass',
        description: 'Reserve timed slots for Napier Museum and Sree Chithra Art Gallery or the combined City Pass.',
        icon: Ticket,
      },
      {
        path: '/book/napier',
        title: 'Book · Napier Museum',
        group: 'Visitor',
        description: 'Direct slot booking for Napier Museum.',
        icon: Building2,
      },
      {
        path: '/book/gallery',
        title: 'Book · Sree Chithra Art Gallery',
        group: 'Visitor',
        description: 'Direct slot booking for Sree Chithra Art Gallery.',
        icon: Building2,
      },
      {
        path: '/walk',
        title: 'Audio Walk',
        group: 'Visitor',
        badge: 'Offline · EN / ML',
        description: 'Bilingual English and Malayalam heritage and Zoo & Gardens audio guide with offline download.',
        icon: Headphones,
      },
      {
        path: '/wallet',
        title: 'My Wallet',
        group: 'Visitor',
        description: 'View QR entry passes, expired/invalid ticket status, and post-visit crowdness rating prompts.',
        icon: WalletCards,
      },
      {
        path: '/account',
        title: 'Visitor Account & AI Preferences',
        group: 'Visitor',
        description: 'Sign in or register, manage ratings, and inspect ML preferences learned from your bookings.',
        icon: UserCheck,
      },
      {
        path: '/staff',
        title: 'Staff Login & QR Scanner',
        group: 'Scanner Staff',
        badge: 'Staff Role',
        description: 'Dedicated staff portal for entry and exit QR validation without admin console access.',
        icon: ScanLine,
      },
      {
        path: '/scanner',
        title: 'Combined Gate Scanner',
        group: 'Scanner Staff',
        description: 'Staff camera and manual QR code validator supporting both entry and exit directions.',
        icon: ScanLine,
      },
      {
        path: '/scanner/entry',
        title: 'Entry-Only Gate Scanner',
        group: 'Scanner Staff',
        description: 'Dedicated staff entry gate scanner enforcing slot windows and venue closing times.',
        icon: ScanLine,
      },
      {
        path: '/scanner/exit',
        title: 'Exit-Only Gate Scanner',
        group: 'Scanner Staff',
        description: 'Dedicated staff exit gate scanner (valid even after closing time for admitted visitors).',
        icon: ScanLine,
      },
      {
        path: '/operator',
        title: 'Admin Login & Operator Console',
        group: 'Admin & Operations',
        badge: 'Admin Role',
        description:
          'Manage bookings, slots, per-location opening/closing hours, events, multi-camera Crowd Lab, and scanner staff accounts.',
        icon: ShieldCheck,
      },
      {
        path: '/demo',
        title: 'Presentation & Architecture Showcase',
        group: 'Presentation & API',
        badge: 'Live DB & YOLO',
        description:
          'Interactive showcase covering system architecture, ML models, YOLOX demo, gate simulation, and live SQLite/TinyDB snapshots.',
        fullReload: true,
        icon: Presentation,
      },
      {
        path: '/docs',
        title: 'FastAPI Docs (Swagger UI)',
        group: 'Presentation & API',
        badge: 'REST API',
        description: 'Interactive OpenAPI reference and schema explorer on port 8173.',
        externalUrl: apiDocsUrl,
        icon: UserCog,
      },
    ],
    [apiDocsUrl],
  )

  const q = query.trim().toLowerCase()
  const filtered = destinations.filter((item) => {
    if (activeGroup !== 'All' && item.group !== activeGroup) return false
    if (!q) return true
    return (item.title + ' ' + item.description + ' ' + item.path + ' ' + item.group).toLowerCase().includes(q)
  })

  function copyUrl(url: string) {
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(url)
      window.setTimeout(() => setCopied((prev) => (prev === url ? '' : prev)), 1500)
    })
  }

  function openDestination(item: NavDestination) {
    if (item.externalUrl) {
      window.open(item.externalUrl, '_blank', 'noreferrer')
      return
    }
    if (item.fullReload) {
      window.location.assign(item.path)
      return
    }
    onNavigate(item.path)
  }

  const roleBadge =
    session?.role === 'operator'
      ? `Signed in as Admin (${session.username ?? 'admin'})`
      : session?.role === 'staff'
        ? `Signed in as Scanner Staff (${session.username ?? 'staff'})`
        : session?.authenticated
          ? `Signed in as ${session.displayName || session.username}`
          : 'Guest session'

  return (
    <section className="page nav-landing stack">
      <header className="nav-hero box stack">
        <div className="row apart wrap">
          <div className="stack nav-hero-copy">
            <span className="nav-eyebrow row">
              <Compass size={16} />
              Roamio · Navigation Hub
            </span>
            <h1>Trivandrum Museum Quarter</h1>
            <p className="sub">
              Jump directly to visitor exploration, timed ticketing, staff gate scanners, admin operations, or the
              architecture showcase on <code>{origin}</code>.
            </p>
          </div>
          <span className="nav-role-pill">{roleBadge}</span>
        </div>

        <div className="nav-quick-grid">
          <button type="button" className="nav-quick primary" onClick={() => onNavigate('/')}>
            <MapIcon size={18} />
            <span>
              <b>Explore Map</b>
              <small>Live crowds &amp; 3D view</small>
            </span>
            <ArrowRight size={16} />
          </button>
          <button type="button" className="nav-quick" onClick={() => onNavigate('/book')}>
            <Ticket size={18} />
            <span>
              <b>Book Tickets</b>
              <small>Single &amp; ₹130 Pass</small>
            </span>
            <ArrowRight size={16} />
          </button>
          <button type="button" className="nav-quick" onClick={() => onNavigate('/staff')}>
            <ScanLine size={18} />
            <span>
              <b>Staff Scanner</b>
              <small>Dedicated staff login</small>
            </span>
            <ArrowRight size={16} />
          </button>
          <button type="button" className="nav-quick" onClick={() => onNavigate('/operator')}>
            <ShieldCheck size={18} />
            <span>
              <b>Admin Console</b>
              <small>Hours, Crowd Lab &amp; Staff</small>
            </span>
            <ArrowRight size={16} />
          </button>
        </div>
      </header>

      <section className="box stack" aria-label="Live venue overview">
        <div className="row apart wrap">
          <h2 className="row">
            <Sparkles size={18} color="var(--accent)" />
            Live venues
          </h2>
          <span className="sub">Real-time occupancy &amp; configured hours</span>
        </div>
        <div className="nav-venue-grid">
          {places.map((p) => (
            <article key={p.id} className="nav-venue-card stack">
              <div className="row apart">
                <strong>{p.name}</strong>
                <span className={'nav-level ' + p.level}>{p.level}</span>
              </div>
              <div className="sub row wrap">
                <span>
                  {p.occupancy}/{p.capacity} inside
                </span>
                <span>· ~{p.waitMin} min wait</span>
                {p.openingTime && p.closingTime && (
                  <span className="row">
                    <Clock size={13} />
                    {p.openingTime}–{p.closingTime} IST
                  </span>
                )}
              </div>
              <div className="row wrap">
                <button type="button" className="btn" onClick={() => onNavigate('/')}>
                  Map
                </button>
                <button type="button" className="btn" onClick={() => onNavigate('/walk?stop=' + p.id)}>
                  Audio
                </button>
                {p.bookable && (
                  <button type="button" className="btn primary" onClick={() => onNavigate('/book/' + p.id)}>
                    Book
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="stack" aria-label="All application routes">
        <div className="nav-filter-bar row apart wrap">
          <label className="nav-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Filter pages, portals, or routes…"
              aria-label="Filter navigation destinations"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="row wrap" role="group" aria-label="Filter by portal role">
            {(['All', ...GROUPS] as const).map((g) => (
              <button
                key={g}
                type="button"
                className="btn"
                aria-pressed={activeGroup === g}
                onClick={() => setActiveGroup(g)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {GROUPS.filter((g) => activeGroup === 'All' || activeGroup === g).map((group) => {
          const items = filtered.filter((item) => item.group === group)
          if (!items.length) return null
          return (
            <div key={group} className="stack">
              <h2>{group}</h2>
              <div className="nav-cards-grid">
                {items.map((item) => {
                  const Icon = item.icon
                  const fullUrl = item.externalUrl ?? origin + item.path
                  return (
                    <article key={item.path} className="box nav-route-card stack">
                      <div className="row apart wrap">
                        <span className="row">
                          <Icon size={18} color="var(--accent)" />
                          <h3>{item.title}</h3>
                        </span>
                        {item.badge && <span className="nav-badge">{item.badge}</span>}
                      </div>
                      <p className="sub">{item.description}</p>
                      <div className="row apart wrap nav-card-actions">
                        <code>{item.externalUrl ? ':8173/docs' : item.path}</code>
                        <div className="row">
                          <button
                            type="button"
                            className="btn"
                            onClick={() => copyUrl(fullUrl)}
                            aria-label={`Copy ${item.path}`}
                          >
                            {copied === fullUrl ? <Check size={15} /> : <Copy size={15} />}
                            {copied === fullUrl ? 'Copied' : 'Copy'}
                          </button>
                          <button
                            type="button"
                            className="btn primary"
                            onClick={() => openDestination(item)}
                          >
                            <ExternalLink size={15} />
                            Open
                          </button>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          )
        })}
        {filtered.length === 0 && (
          <p role="status" className="sub">
            No routes match “{query}”.
          </p>
        )}
      </section>
    </section>
  )
}
