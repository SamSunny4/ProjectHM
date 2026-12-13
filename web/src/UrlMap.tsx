import { useState } from 'react'
import { ExternalLink, Copy, Check, Compass } from 'lucide-react'

interface RouteEntry {
  path: string
  title: string
  group: 'Visitor' | 'Staff & Operations' | 'Presentation & API'
  description: string
  external?: boolean
}

const ROUTES: RouteEntry[] = [
  {
    path: '/',
    title: 'Explore Map',
    group: 'Visitor',
    description: 'Interactive 3D map of Trivandrum attractions, Zoo & Gardens, and personalized "For you" recommendations.',
  },
  {
    path: '/book',
    title: 'Book Timed Entry',
    group: 'Visitor',
    description: 'Reserve single-venue tickets or the Napier + Gallery City Pass (requires sign-in).',
  },
  {
    path: '/book/napier',
    title: 'Book · Napier Museum',
    group: 'Visitor',
    description: 'Direct booking page for Napier Museum.',
  },
  {
    path: '/book/gallery',
    title: 'Book · Sree Chithra Art Gallery',
    group: 'Visitor',
    description: 'Direct booking page for Sree Chithra Art Gallery.',
  },
  {
    path: '/walk',
    title: 'Audio Walk',
    group: 'Visitor',
    description: 'Bilingual (English & Malayalam) heritage and zoo audio guide with offline download.',
  },
  {
    path: '/wallet',
    title: 'My Wallet',
    group: 'Visitor',
    description: 'View booked QR passes and submit post-visit crowdness ratings.',
  },
  {
    path: '/account',
    title: 'Account (Sign in / Register)',
    group: 'Visitor',
    description: 'Sign in, create a visitor account, or view your profile and submitted ratings.',
  },
  {
    path: '/operator',
    title: 'Admin Login & Console',
    group: 'Staff & Operations',
    description: 'Administrator login for bookings, slots, hours, Crowd Lab, and staff management.',
  },
  {
    path: '/staff',
    title: 'Staff Login & QR Scanner',
    group: 'Staff & Operations',
    description: 'Dedicated scanner staff login for entry and exit QR validation (also at /scanner).',
  },
  {
    path: '/scanner',
    title: 'QR Gate Scanner (Entry & Exit)',
    group: 'Staff & Operations',
    description: 'Staff camera/manual QR ticket validator for both entry and exit.',
  },
  {
    path: '/scanner/entry',
    title: 'Entry-Only QR Scanner',
    group: 'Staff & Operations',
    description: 'Standalone gate scanner locked to entry validation.',
  },
  {
    path: '/scanner/exit',
    title: 'Exit-Only QR Scanner',
    group: 'Staff & Operations',
    description: 'Standalone gate scanner locked to exit validation.',
  },
  {
    path: '/demo',
    title: 'Presentation & Architecture',
    group: 'Presentation & API',
    description: 'Interactive presentation view covering architecture, ML forecast, YOLO, and live DB snapshots.',
  },
  {
    path: '/urls',
    title: 'URL Map (This Page)',
    group: 'Presentation & API',
    description: 'Directory of all visitor, staff, presentation, and API routes.',
  },
]

const GROUPS: RouteEntry['group'][] = ['Visitor', 'Staff & Operations', 'Presentation & API']

export function UrlMap({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [copied, setCopied] = useState('')
  const origin = window.location.origin
  const apiDocsUrl = `${window.location.protocol}//${window.location.hostname}:8173/docs`

  function copyUrl(url: string) {
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(url)
      setTimeout(() => setCopied((prev) => (prev === url ? '' : prev)), 1500)
    })
  }

  return (
    <section className="page stack">
      <div className="row apart wrap">
        <div>
          <h1 className="row">
            <Compass size={26} />
            Roamio URL Map
          </h1>
          <p className="sub">All routes on {origin}</p>
        </div>
      </div>

      {GROUPS.map((group) => (
        <div key={group} className="stack">
          <h2>{group}</h2>
          {ROUTES.filter((r) => r.group === group).map((route) => {
            const fullUrl = origin + route.path
            return (
              <article key={route.path} className="box row apart wrap">
                <div className="grow">
                  <h3>{route.title}</h3>
                  <div className="sub">{route.description}</div>
                  <code>{route.path}</code>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => copyUrl(fullUrl)}
                    aria-label={`Copy ${route.path}`}
                  >
                    {copied === fullUrl ? <Check size={16} /> : <Copy size={16} />}
                    {copied === fullUrl ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => onNavigate(route.path)}
                  >
                    <ExternalLink size={16} />
                    Open
                  </button>
                </div>
              </article>
            )
          })}
          {group === 'Presentation & API' && (
            <article className="box row apart wrap">
              <div className="grow">
                <h3>FastAPI Docs (Swagger UI)</h3>
                <div className="sub">Interactive REST API documentation on port 8173.</div>
                <code>{apiDocsUrl}</code>
              </div>
              <div className="row">
                <button
                  type="button"
                  className="btn"
                  onClick={() => copyUrl(apiDocsUrl)}
                  aria-label="Copy API docs URL"
                >
                  {copied === apiDocsUrl ? <Check size={16} /> : <Copy size={16} />}
                  {copied === apiDocsUrl ? 'Copied' : 'Copy'}
                </button>
                <a className="btn primary" href={apiDocsUrl} target="_blank" rel="noreferrer">
                  <ExternalLink size={16} />
                  Open
                </a>
              </div>
            </article>
          )}
        </div>
      ))}
    </section>
  )
}
