import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Headphones, Pause, Play, X } from 'lucide-react'
import { zooAudioUrl, type ZooAudioLocale, type ZooAudioStopMeta } from './zooAudio'
import './zooAudio.css'

function formatClock(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const whole = Math.floor(sec)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

function readLocale(): ZooAudioLocale {
  try {
    return localStorage.getItem('roamiq.locale') === 'ml-IN' ? 'ml-IN' : 'en-IN'
  } catch {
    return 'en-IN'
  }
}

export function ZooAudioStop({
  stop,
  crowdSummary,
  compact = false,
  onPrev,
  onNext,
  onClose,
}: {
  stop: ZooAudioStopMeta
  crowdSummary?: string
  compact?: boolean
  onPrev?: () => void
  onNext?: () => void
  onClose?: () => void
}) {
  const [locale, setLocale] = useState<ZooAudioLocale>(readLocale)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState('')
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const resumeRef = useRef(false)

  useEffect(() => {
    const audio = new Audio(zooAudioUrl(stop.id, locale))
    audio.preload = 'metadata'
    audioRef.current = audio

    audio.onloadstart = () => {
      if (audioRef.current !== audio) return
      setTime(0)
      setDuration(0)
      setError('')
      setPlaying(false)
    }
    audio.onloadedmetadata = () => {
      if (audioRef.current !== audio) return
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0)
    }
    audio.ontimeupdate = () => {
      if (audioRef.current !== audio) return
      setTime(audio.currentTime)
      if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration)
    }
    audio.onplay = () => {
      if (audioRef.current === audio) setPlaying(true)
    }
    audio.onpause = () => {
      if (audioRef.current === audio) setPlaying(false)
    }
    audio.onended = () => {
      if (audioRef.current !== audio) return
      setPlaying(false)
      setTime(0)
    }
    audio.onerror = () => {
      if (audioRef.current !== audio) return
      setPlaying(false)
      setError(
        locale === 'ml-IN'
          ? 'ഓഡിയോ ലോഡ് ചെയ്യാനായില്ല. താഴെയുള്ള വിവരണം വായിക്കൂ.'
          : 'Audio unavailable. Download the walk while online to save the recordings.',
      )
    }

    if (resumeRef.current) {
      resumeRef.current = false
      void audio.play().catch(() => setPlaying(false))
    }

    return () => {
      audio.pause()
      audio.onloadstart = null
      audio.onloadedmetadata = null
      audio.ontimeupdate = null
      audio.onplay = null
      audio.onpause = null
      audio.onended = null
      audio.onerror = null
      audio.removeAttribute('src')
      audio.load()
      if (audioRef.current === audio) audioRef.current = null
    }
  }, [stop.id, locale])

  function togglePlay() {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
    } else {
      setError('')
      void audio.play().catch(() => {
        setPlaying(false)
        setError(locale === 'ml-IN' ? 'പ്ലേ ചെയ്യാനായില്ല.' : 'Could not start audio playback.')
      })
    }
  }

  function switchLocale(next: ZooAudioLocale) {
    if (next === locale) return
    resumeRef.current = playing
    setLocale(next)
    try {
      localStorage.setItem('roamiq.locale', next)
    } catch {
      // Ignore storage restrictions
    }
  }

  const isMl = locale === 'ml-IN'
  const title = isMl ? stop.nameMl : stop.nameEn
  const transcript = isMl ? stop.transcriptMl : stop.transcriptEn

  return (
    <section
      className={'zoo-audio-card' + (compact ? ' is-compact' : '')}
      data-zoo-audio={stop.id}
      data-zoo-locale={locale}
      aria-label={`Animal audio stop: ${stop.nameEn}`}
    >
      <div className="zoo-audio-head">
        <div className="zoo-audio-title-wrap">
          <small>
            <Headphones size={12} aria-hidden="true" />
            {isMl ? 'മൃഗശാല ഓഡിയോ സ്റ്റോപ്പ് · അർജുൻ' : 'ZOO AUDIO STOP · LOCAL GUIDE'}
          </small>
          <strong lang={isMl ? 'ml' : 'en'}>{title}</strong>
          {crowdSummary && <span className="zoo-audio-crowd">{crowdSummary}</span>}
        </div>
        <div className="zoo-audio-head-actions">
          {(onPrev || onNext) && (
            <div className="zoo-audio-nav">
              {onPrev && (
                <button
                  type="button"
                  aria-label="Previous animal audio stop"
                  onClick={() => {
                    resumeRef.current = playing
                    onPrev()
                  }}
                >
                  <ChevronLeft size={16} />
                </button>
              )}
              {onNext && (
                <button
                  type="button"
                  aria-label="Next animal audio stop"
                  onClick={() => {
                    resumeRef.current = playing
                    onNext()
                  }}
                >
                  <ChevronRight size={16} />
                </button>
              )}
            </div>
          )}
          {onClose && (
            <button type="button" aria-label="Close animal audio stop" onClick={onClose}>
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="zoo-audio-controls">
        <button
          type="button"
          className="zoo-audio-play"
          data-zoo-audio-play
          aria-label={playing ? 'Pause animal narration' : 'Play animal narration'}
          onClick={togglePlay}
        >
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <input
          type="range"
          className="zoo-audio-range"
          data-zoo-audio-range
          aria-label="Seek animal narration"
          min={0}
          max={duration > 0 ? duration : 100}
          step={0.1}
          value={duration > 0 ? time : 0}
          onChange={(e) => {
            const audio = audioRef.current
            const next = Number(e.target.value)
            if (audio && Number.isFinite(next)) {
              audio.currentTime = next
              setTime(next)
            }
          }}
        />
        <span className="zoo-audio-time" data-zoo-audio-time>
          {formatClock(time)} / {formatClock(duration)}
        </span>
      </div>

      <div className="zoo-audio-lang" role="group" aria-label="Animal audio language">
        <button
          type="button"
          data-zoo-audio-lang="en-IN"
          aria-pressed={locale === 'en-IN'}
          onClick={() => switchLocale('en-IN')}
        >
          English
        </button>
        <button
          type="button"
          data-zoo-audio-lang="ml-IN"
          lang="ml"
          aria-pressed={locale === 'ml-IN'}
          onClick={() => switchLocale('ml-IN')}
        >
          മലയാളം
        </button>
      </div>

      {error && (
        <p className="zoo-audio-error" role="status">
          {error}
        </p>
      )}

      <p className="zoo-audio-transcript" data-zoo-audio-transcript lang={isMl ? 'ml' : 'en'}>
        {transcript}
      </p>
    </section>
  )
}
