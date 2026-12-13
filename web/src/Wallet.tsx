import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { CheckCircle2, Copy, WalletCards, LogOut, ScanQrCode, UserCheck, UserPlus, Sparkles } from 'lucide-react'
import { useFeed, refresh } from './data'
import { dateLabel, istDay, price, time } from './domain'
import type { Booking, CrowdFeedbackStatus, CrowdFeedbackSubmitResponse, Place, Session, Ticket } from './contracts'
import { SkeletonCard } from './Skeleton'
import { CrowdRatingCard } from './CrowdRating'
function Leg({
  ticket,
  name,
  session,
  online,
  onRated,
}: {
  ticket: Ticket
  name: string
  session: Session | null
  online: boolean
  onRated: (res: CrowdFeedbackSubmitResponse) => void
}) {
  const [copy, set] = useState('')
  const token = ticket.qrToken
  const valid = token && (ticket.status === 'issued' || ticket.status === 'entered')
  return (
    <section className="leg-card stack">
      <h2>{name}</h2>
      <div className="sub">
        {dateLabel(istDay(ticket.startsAt))} · {time(ticket.startsAt)} – {time(ticket.endsAt)} IST
      </div>
      <b className={ticket.status === 'issued' ? 'success' : ticket.status === 'invalid' || ticket.status === 'cancelled' ? 'error' : 'sub'}>
        {ticket.status === 'entered'
          ? 'Entered · Keep for exit'
          : ticket.status === 'invalid'
            ? `Invalid · ${ticket.invalidReason || 'Did not enter before cutoff'}`
            : ticket.status}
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
      {ticket.status === 'exited' && ticket.crowdRating == null && ticket.id && (
        <CrowdRatingCard
          placeId={ticket.placeId}
          placeName={name}
          ticketId={ticket.id}
          session={session}
          online={online}
          compact
          heading={`How crowded was ${name}?`}
          onSubmitted={onRated}
        />
      )}
      {ticket.crowdRating != null && (
        <span className="ml-pill row">
          <Sparkles size={12} />
          Rated {ticket.crowdRating}/5 · ML updated
        </span>
      )}
    </section>
  )
}
export function Wallet({
  session,
  places,
  online,
  order,
  feedback,
  logout,
  book,
  openAccount,
}: {
  session: Session | null
  places: Place[]
  online: boolean
  order?: Booking
  feedback?: CrowdFeedbackStatus
  logout: () => void
  book: () => void
  openAccount: () => void
}) {
  const { data, error, received } = useFeed<{ bookings: Booking[] }>(
    session?.role === 'visitor' ? '/me/bookings' : null,
  )
  const [ratedBanner, setRatedBanner] = useState<CrowdFeedbackSubmitResponse | null>(null)
  const bookings = data?.bookings ?? (order ? [order] : [])
  const pendingTickets = feedback?.pendingTickets ?? []
  return (
    <section className="page wallet stack">
      <div className="row apart wrap">
        <h1 className="row">
          <WalletCards />
          My wallet
        </h1>
        {session?.role === 'visitor' && (
          <div className="row wrap">
            {session.authenticated ? (
              <>
                <button className="btn" onClick={openAccount}>
                  <UserCheck size={16} />
                  {session.displayName || session.username || 'Account'}
                </button>
                <button className="btn" disabled={!online} onClick={logout}>
                  <LogOut size={16} />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <button className="btn" onClick={openAccount}>
                  <UserPlus size={16} />
                  Sign in / Register
                </button>
                <button className="btn" disabled={!online} onClick={logout}>
                  <LogOut size={16} />
                  Reset guest
                </button>
              </>
            )}
          </div>
        )}
      </div>
      {session?.role === 'visitor' && !session.authenticated && (
        <div className="account-banner row apart wrap">
          <span className="sub">
            Guest session · Sign in or create an account to book tickets and keep your passes across devices.
          </span>
          <button className="btn" onClick={openAccount}>
            Sign in / Register
          </button>
        </div>
      )}
      <div className="sub">
        {online ? 'Show each QR at its venue. Keep it for exit.' : 'Offline · Reconnect to verify tickets.'}{' '}
        {received && 'Last sync ' + new Date(received).toLocaleTimeString('en-IN')}
      </div>
      {ratedBanner && (
        <div className="rating-card rating-done stack" role="status">
          <div className="row">
            <CheckCircle2 size={18} color="var(--low)" />
            <strong>
              Thanks for rating {places.find((p) => p.id === ratedBanner.feedback.placeId)?.name ?? ratedBanner.feedback.placeId}
            </strong>
          </div>
          <p className="sub">
            ML forecast updated: {places.find((p) => p.id === ratedBanner.feedback.placeId)?.name ?? ratedBanner.feedback.placeId} now
            predicts {ratedBanner.forecast.occupancyPercent}% occupancy ({ratedBanner.model.feedbackSamples ?? 1}{' '}
            visitor report{(ratedBanner.model.feedbackSamples ?? 1) === 1 ? '' : 's'} in Random Forest)
            {ratedBanner.thresholds
              ? ` · Thresholds calibrated: Low < ${ratedBanner.thresholds.lowMaxPct}%, High ≥ ${ratedBanner.thresholds.moderateMaxPct}%`
              : ''}
            .
          </p>
        </div>
      )}
      {pendingTickets.length > 0 && (
        <div className="stack">
          {pendingTickets.map((p) => {
            const pName = places.find((pl) => pl.id === p.placeId)?.name ?? p.placeId
            return (
              <CrowdRatingCard
                key={p.ticketId}
                placeId={p.placeId}
                placeName={pName}
                ticketId={p.ticketId}
                session={session}
                online={online}
                heading={`Completed visit at ${pName} · Rate crowdness`}
                onSubmitted={setRatedBanner}
              />
            )
          })}
        </div>
      )}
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
            <b className={b.status === 'invalid' || b.status === 'cancelled' ? 'error' : undefined}>{b.status}</b>
          </div>
          <div className="legs">
            {b.tickets.map((t) => (
              <Leg
                key={t.id ?? t.slotId}
                name={places.find((p) => p.id === t.placeId)?.name ?? t.placeId}
                ticket={t}
                session={session}
                online={online}
                onRated={setRatedBanner}
              />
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
