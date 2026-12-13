import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Download, RefreshCw, Share, Smartphone } from 'lucide-react'
import type { Mount, Place, Session, Walk } from './contracts'
import { api } from './data'
import { download, savedWalk } from './offline'
import { usePwaInstall } from './pwaInstall'
import { SkeletonCard } from './Skeleton'
import { CrowdRatingCard } from './CrowdRating'
import { getZooAudioStop, ZOO_AUDIO_STOPS, type ZooAudioId } from './explore/zooAudio'
import { ZooAudioStop } from './explore/ZooAudioStop'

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
  const [zooAudioReady, setZooAudioReady] = useState(false)
  const [error, report] = useState('')
  const [saving, setSaving] = useState('')
  const [failed, setFailed] = useState(false)
  const [retry, again] = useState(0)
  const [rateStop, setRateStop] = useState<string>(() => localStorage.getItem('roamiq.stopId') || 'napier')
  const [zooAudioId, setZooAudioId] = useState<ZooAudioId>('tiger')
  const pwa = usePwaInstall()
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let disposed = false
    async function load() {
      const saved = await savedWalk().catch(() => undefined)
      const data = online ? await api<Walk>('/walk').catch(() => saved?.walk) : saved?.walk
      if (disposed) return
      setSaved(saved?.walk.version || '')
      setZooAudioReady(saved?.zooAudioReady ?? false)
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
      setZooAudioReady(true)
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
              Download includes 3 heritage stops and {ZOO_AUDIO_STOPS.length} zoo stops in English and{' '}
              <span lang="ml">മലയാളം</span>.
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
        {!pwa.installed && (
          <div className="install-inline row apart wrap">
            <span className="row">
              {pwa.isIos ? <Share size={15} /> : <Smartphone size={15} />}
              {pwa.canPrompt
                ? 'Install RoamIQ on your home screen for quick offline launch.'
                : pwa.isIos
                  ? 'Install on iPhone/iPad: tap Share → Add to Home Screen.'
                  : 'Install app: open browser menu (⋮) → Install app / Add to home screen.'}
            </span>
            {pwa.canPrompt && (
              <button className="btn primary" onClick={() => void pwa.promptInstall()}>
                Install app
              </button>
            )}
          </div>
        )}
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
      <section className="page walk-tools stack" aria-label="Zoo animal audio stops">
        <div className="row apart wrap">
          <div>
            <h2>Zoo animal audio stops</h2>
            <small>
              {ZOO_AUDIO_STOPS.length} wildlife stops · English &amp; <span lang="ml">മലയാളം</span>
            </small>
          </div>
          <select
            aria-label="Choose a zoo animal stop"
            value={zooAudioId}
            onChange={(e) => setZooAudioId(e.target.value as ZooAudioId)}
          >
            {ZOO_AUDIO_STOPS.map((s, idx) => (
              <option key={s.id} value={s.id}>
                {idx + 1}. {s.nameEn} · {s.nameMl}
              </option>
            ))}
          </select>
        </div>
        {zooAudioReady ? (
          <small className="success">Zoo audio saved for offline use</small>
        ) : (
          saved && <small>Update your saved walk while online to add the zoo recordings.</small>
        )}
        <ZooAudioStop
          stop={getZooAudioStop(zooAudioId)}
          onPrev={() => {
            const idx = ZOO_AUDIO_STOPS.findIndex((s) => s.id === zooAudioId)
            setZooAudioId(ZOO_AUDIO_STOPS[(idx - 1 + ZOO_AUDIO_STOPS.length) % ZOO_AUDIO_STOPS.length].id)
          }}
          onNext={() => {
            const idx = ZOO_AUDIO_STOPS.findIndex((s) => s.id === zooAudioId)
            setZooAudioId(ZOO_AUDIO_STOPS[(idx + 1) % ZOO_AUDIO_STOPS.length].id)
          }}
        />
      </section>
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
