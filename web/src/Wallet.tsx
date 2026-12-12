import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, WalletCards, LogOut, ScanQrCode } from 'lucide-react'
import { useFeed, refresh } from './data'
import { dateLabel, istDay, price, time } from './domain'
import type { Booking, Place, Session, Ticket } from './contracts'
import { SkeletonCard } from './Skeleton'
function Leg({ ticket, name }: { ticket: Ticket; name: string }) {
  const [copy, set] = useState('')
  const token = ticket.qrToken
  const valid = token && (ticket.status === 'issued' || ticket.status === 'entered')
  return (
    <section className="leg-card stack">
      <h2>{name}</h2>
      <div className="sub">
        {dateLabel(istDay(ticket.startsAt))} · {time(ticket.startsAt)} – {time(ticket.endsAt)} IST
      </div>
      <b className={ticket.status === 'issued' ? 'success' : 'sub'}>
        {ticket.status === 'entered' ? 'Entered · Keep for exit' : ticket.status}
      </b>
      {valid && (
        <>
          <QRCodeSVG title={name + ' QR'} className="qr" value={token} size={208} marginSize={4} />
          <button
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(token)
                set('Copied')
              } catch {
                set('Select the code below to copy')
              }
            }}
          >
            <Copy size={18} />
            {copy || 'Copy code'}
          </button>
          <details>
            <summary>View code</summary>
            <code>{token}</code>
          </details>
        </>
      )}
    </section>
  )
}
export function Wallet({
  session,
  places,
  online,
  order,
  logout,
  book,
}: {
  session: Session | null
  places: Place[]
  online: boolean
  order?: Booking
  logout: () => void
  book: () => void
}) {
  const { data, error, received } = useFeed<{ bookings: Booking[] }>(
    session?.role === 'visitor' ? '/me/bookings' : null,
  )
  const bookings = data?.bookings ?? (order ? [order] : [])
  return (
    <section className="page wallet stack">
      <div className="row apart">
        <h1 className="row">
          <WalletCards />
          My wallet
        </h1>
        {session?.role === 'visitor' && (
          <button className="btn" disabled={!online} onClick={logout}>
            <LogOut size={16} />
            Sign out
          </button>
        )}
      </div>
      <div className="sub">
        {online ? 'Show each QR at its venue. Keep it for exit.' : 'Offline · Reconnect to verify tickets.'}{' '}
        {received && 'Last sync ' + new Date(received).toLocaleTimeString('en-IN')}
      </div>
      {error && (
        <p className="error">
          Wallet unavailable.{' '}
          <button className="btn" onClick={refresh}>
            Retry
          </button>
        </p>
      )}
      {session?.role === 'operator' ? (
        <p>Use a separate visitor profile for tickets.</p>
      ) : !data && !order && online && !error ? (
        <div className="stack">
          <SkeletonCard rows={3} hasAction label="Checking tickets…" />
          <SkeletonCard rows={2} label="Checking bookings" />
        </div>
      ) : null}
      {bookings.map((b) => (
        <article className="pass-card stack" key={b.ref}>
          <div className="row apart">
            <div>
              <h2>
                {b.product === 'pass' ? 'Museum City Pass' : 'Single entry'} · {price(b.totalPaise)}
              </h2>
              <div className="sub">{b.ref}</div>
            </div>
            <b>{b.status}</b>
          </div>
          <div className="legs">
            {b.tickets.map((t) => (
              <Leg key={t.slotId} name={places.find((p) => p.id === t.placeId)!.name} ticket={t} />
            ))}
          </div>
        </article>
      ))}
      {data && !bookings.length && (
        <div className="box stack">
          <ScanQrCode size={42} />
          <h2>No tickets yet</h2>
          <p>Your entry codes will appear here after booking.</p>
          <button className="btn primary" onClick={book}>
            Choose entry time
          </button>
        </div>
      )}
    </section>
  )
}
