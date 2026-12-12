import { useState, type FormEvent } from 'react'
import { CheckCircle2, Sparkles, Users } from 'lucide-react'
import { api, explain, refresh } from './data'
import type { CrowdFeedbackSubmitResponse, Session } from './contracts'

const LEVELS = [
  { value: 1, label: 'Very quiet', pct: '15%' },
  { value: 2, label: 'Quiet', pct: '30%' },
  { value: 3, label: 'Moderate', pct: '55%' },
  { value: 4, label: 'Busy', pct: '78%' },
  { value: 5, label: 'Packed', pct: '95%' },
] as const

export function CrowdRatingCard({
  placeId,
  placeName,
  ticketId,
  session,
  online,
  compact = false,
  heading,
  onSubmitted,
}: {
  placeId: string
  placeName: string
  ticketId?: string
  session: Session | null
  online: boolean
  compact?: boolean
  heading?: string
  onSubmitted?: (res: CrowdFeedbackSubmitResponse) => void
}) {
  const [rating, setRating] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<CrowdFeedbackSubmitResponse | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!rating || !session || !online || busy) return
    setBusy(true)
    setError('')
    try {
      const res = await api<CrowdFeedbackSubmitResponse>(
        '/crowd/feedback',
        'POST',
        {
          placeId,
          rating,
          ...(ticketId ? { ticketId } : {}),
          ...(comment.trim() ? { comment: comment.trim() } : {}),
        },
        session,
      )
      setResult(res)
      refresh()
      onSubmitted?.(res)
    } catch (err) {
      setError(explain(err))
    } finally {
      setBusy(false)
    }
  }

  if (result) {
    return (
      <div className="rating-card rating-done stack" role="status">
        <div className="row">
          <CheckCircle2 size={18} color="var(--low)" />
          <strong>Thanks for rating {placeName}</strong>
        </div>
        <p className="sub">
          ML forecast updated: {placeName} now predicts {result.forecast.occupancyPercent}% occupancy (
          {result.model.feedbackSamples ?? 1} visitor report
          {(result.model.feedbackSamples ?? 1) === 1 ? '' : 's'} in Random Forest)
          {result.thresholds
            ? ` · Thresholds calibrated: Low < ${result.thresholds.lowMaxPct}%, High ≥ ${result.thresholds.moderateMaxPct}%`
            : ''}
          .
        </p>
      </div>
    )
  }

  return (
    <form className={'rating-card stack' + (compact ? ' compact' : '')} onSubmit={submit}>
      <div className="row apart wrap">
        <strong className="row">
          <Users size={16} color="var(--accent)" />
          {heading || `How crowded was ${placeName}?`}
        </strong>
        <span className="ml-pill row">
          <Sparkles size={12} />
          Updates ML model
        </span>
      </div>
      <p className="sub">
        Rate the actual crowd after your visit so future wait-time predictions stay accurate.
      </p>
      <div className="rating-scale" role="group" aria-label={`Crowd rating for ${placeName}`}>
        {LEVELS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className="btn rating-opt"
            aria-pressed={rating === opt.value}
            disabled={busy || !online}
            onClick={() => {
              setRating(opt.value)
              setError('')
            }}
          >
            <b>{opt.value}</b>
            <span>{opt.label}</span>
            <small>{opt.pct}</small>
          </button>
        ))}
      </div>
      {!compact && (
        <input
          type="text"
          maxLength={200}
          placeholder="Optional note (e.g. short queue at entrance)"
          aria-label="Optional crowd note"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          disabled={busy || !online}
        />
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="btn primary" disabled={!rating || !session || !online || busy}>
        {busy ? 'Updating ML forecast…' : 'Submit crowdness rating'}
      </button>
    </form>
  )
}

