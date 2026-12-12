import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Download, RefreshCw } from 'lucide-react'
import type { Mount, Place, Session, Walk } from './contracts'
import { api } from './data'
import { download, savedWalk } from './offline'
import { SkeletonCard } from './Skeleton'
import { CrowdRatingCard } from './CrowdRating'

export function AudioWalk({
  online,
  session,
  places = [],
}: {
  online: boolean
  session?: Session | null
  places?: Place[]
}) {
  const [walk, setWalk] = useState<Walk>()
  const [saved, setSaved] = useState('')
  const [error, report] = useState('')
  const [saving, setSaving] = useState('')
  const [failed, setFailed] = useState(false)
  const [retry, again] = useState(0)
  const [rateStop, setRateStop] = useState<string>(() => localStorage.getItem('roamiq.stopId') || 'napier')
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let disposed = false
    async function load() {
      const saved = await savedWalk().catch(() => undefined)
      const data = online ? await api<Walk>('/walk').catch(() => saved?.walk) : saved?.walk
      if (disposed) return
      setSaved(saved?.walk.version || '')
      if (!data) {
        report('Walk unavailable. Connect to download it.')
        return
      }
      setWalk((previous) => (previous?.version === data.version ? previous : data))
      report('')
    }
    void load()
    return () => {
      disposed = true
    }
  }, [online, retry])
  useEffect(() => {
    if (!walk) return
    let cleanup: (() => void) | undefined,
      disposed = false
    const path = '/guide/entry.js'
    import(/* @vite-ignore */ path)
      .then(({ mount }: { mount: Mount }) => {
        if (!container.current || disposed) return
        const stopId = walk.stops.find((s) => s.id === localStorage.getItem('roamiq.stopId'))?.id ?? 'napier'
        const locale = localStorage.getItem('roamiq.locale') === 'ml-IN' ? 'ml-IN' : 'en-IN'
        cleanup = mount(container.current, { walk, stopId, locale })
      })
      .catch(() => {
        if (!disposed) report('Audio guide unavailable. Retry when connected.')
      })
    return () => {
      disposed = true
      cleanup?.()
    }
  }, [walk, retry])
  async function save() {
    setFailed(false)
    try {
      const saved = await download(setSaving)
      setSaved(saved.version)
      setWalk(saved)
    } catch {
      setFailed(true)
    } finally {
      setSaving('')
    }
  }
  return (
    <>
      <section className="page walk-tools">
        <div className="row apart wrap">
          <div>
            <h2>Heritage walk</h2>
            <small>
              3 stops · English &amp; <span lang="ml">മലയാളം</span>
            </small>
          </div>
          {saved && (
            <span className="success row">
              <CheckCircle2 size={16} />
              {saved === walk?.version ? 'Available offline' : 'Previous walk saved'}
            </span>
          )}
          <button className="btn" onClick={save} disabled={!online || !!saving || !walk || !!error}>
            <Download size={17} />
            {saving || (failed ? 'Retry download' : saved ? 'Update walk' : 'Download walk')}
          </button>
        </div>
        {failed && (
          <p role="alert" className="error">
            {import.meta.env.DEV
              ? 'Offline downloads require a production build and preview.'
              : 'Download incomplete. Check the connection and storage, then retry.'}
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}{' '}
            <button className="btn" disabled={!online} onClick={() => again((n) => n + 1)}>
              <RefreshCw size={16} />
              Retry
            </button>
          </p>
        )}
      </section>
      {!walk && !error && (
        <section className="page">
          <SkeletonCard rows={3} hasAction label="Loading walk…" />
        </section>
      )}
      <div ref={container} />
      {walk && session && (
        <section className="page walk-tools stack">
          <div className="row apart wrap">
            <strong>Finished sightseeing? Rate crowdness</strong>
            <select
              aria-label="Visited walk stop"
              value={rateStop}
              onChange={(e) => setRateStop(e.target.value)}
            >
              {walk.stops.map((s) => (
                <option key={s.id} value={s.id}>
                  {places.find((p) => p.id === s.id)?.name ?? s.name}
                </option>
              ))}
              <option value="zoo">Zoo &amp; Gardens</option>
            </select>
          </div>
          <CrowdRatingCard
            key={rateStop}
            placeId={rateStop}
            placeName={
              rateStop === 'zoo'
                ? 'Zoo & Gardens'
                : (places.find((p) => p.id === rateStop)?.name ??
                  walk.stops.find((s) => s.id === rateStop)?.name ??
                  rateStop)
            }
            session={session}
            online={online}
          />
        </section>
      )}
    </>
  )
}
