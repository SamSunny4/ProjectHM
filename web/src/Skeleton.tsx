const LINE_WIDTHS = ['88%', '72%', '60%', '78%']

export function SkeletonCard({
  rows = 3,
  hasAction = false,
  hasMedia = false,
  label = 'Loading',
}: {
  rows?: number
  hasAction?: boolean
  hasMedia?: boolean
  label?: string
}) {
  return (
    <div className="box skeleton-card stack" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      {hasMedia && <div className="sk-bone sk-media" aria-hidden="true" />}
      <div className="sk-head" aria-hidden="true">
        <div className="sk-bone sk-title" />
        <div className="sk-bone sk-pill" />
      </div>
      <div className="sk-lines" aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <div
            className="sk-bone sk-line"
            key={i}
            style={{ width: LINE_WIDTHS[i % LINE_WIDTHS.length] }}
          />
        ))}
      </div>
      {hasAction && <div className="sk-bone sk-btn" aria-hidden="true" />}
    </div>
  )
}

export function SkeletonMetrics({ label = 'Connecting' }: { label?: string }) {
  return (
    <div className="health box skeleton-metrics" role="status" aria-live="polite" aria-label={label}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: 6 }, (_, i) => (
        <div className="sk-metric" key={i} aria-hidden="true">
          <div className="sk-bone sk-line" style={{ width: '64%' }} />
          <div className="sk-bone sk-stat" />
        </div>
      ))}
    </div>
  )
}

export function LoadingStage({ map }: { map?: boolean }) {
  if (map) {
    return (
      <div className="skeleton-stage" role="status" aria-live="polite">
        <span className="sr-only">Loading map</span>
        <div className="skeleton-map-card">
          <SkeletonCard hasMedia hasAction rows={3} label="Loading attractions" />
        </div>
        <div className="skeleton-map-chips" aria-hidden="true">
          <div className="sk-bone sk-chip" />
          <div className="sk-bone sk-chip" />
          <div className="sk-bone sk-chip" />
        </div>
      </div>
    )
  }
  return (
    <section className="page stack" aria-live="polite">
      <SkeletonCard hasAction rows={3} label="Loading view" />
      <SkeletonCard rows={2} label="Loading details" />
    </section>
  )
}
