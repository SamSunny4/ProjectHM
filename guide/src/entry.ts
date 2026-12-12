import { GUIDE_STYLES } from './styles'
import {
  STOP_STORIES,
  type Locale,
  type MountFn,
  type StopId,
  type WalkStop,
} from './storyData'

export type { Locale, MountFn, MountOptions, StopId, Walk, WalkStop, WalkTrack } from './storyData'

const STYLE_TAG_ID = 'roamiq-guide-styles'
const LOCALE_STORAGE_KEY = 'roamiq.locale'
const STOP_STORAGE_KEY = 'roamiq.stopId'

function ensureStyles() {
  if (typeof document === 'undefined') return
  if (document.getElementById(STYLE_TAG_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_TAG_ID
  style.textContent = GUIDE_STYLES
  document.head.appendChild(style)
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const whole = Math.floor(seconds)
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function readStoredLocale(fallback: Locale): Locale {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (saved === 'en-IN' || saved === 'ml-IN') return saved
  } catch {
    // Ignore storage access restrictions
  }
  return fallback === 'ml-IN' ? 'ml-IN' : 'en-IN'
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignore storage errors
  }
}

export const mount: MountFn = (element, options) => {
  ensureStyles()

  const stops = options.walk?.stops ?? []
  if (stops.length === 0) {
    element.innerHTML = '<div class="riq-guide"><p>No stops available in walk manifest.</p></div>'
    return () => {
      element.innerHTML = ''
    }
  }

  let currentLocale: Locale = readStoredLocale(options.locale)
  let currentStopId: StopId = stops.some((s) => s.id === options.stopId)
    ? options.stopId
    : stops[0].id

  writeStorage(LOCALE_STORAGE_KEY, currentLocale)
  writeStorage(STOP_STORAGE_KEY, currentStopId)

  let audioEl: HTMLAudioElement | null = null
  let activeSourceMode: 'demo' | 'base' | 'failed' = 'base'
  let demoFallbackTried = false
  let isPlaying = false
  let wantsPlay = false
  let currentTime = 0
  let duration = 0
  let errorMessage = ''
  let disposed = false

  const getStopIndex = (): number => {
    const idx = stops.findIndex((s) => s.id === currentStopId)
    return idx >= 0 ? idx : 0
  }

  const getCurrentStop = (): WalkStop => stops[getStopIndex()]

  const getNextStop = (): WalkStop => {
    const idx = getStopIndex()
    return stops[(idx + 1) % stops.length]
  }

  const teardownAudio = () => {
    if (!audioEl) return
    audioEl.pause()
    audioEl.onloadedmetadata = null
    audioEl.ontimeupdate = null
    audioEl.onended = null
    audioEl.onerror = null
    audioEl.onplay = null
    audioEl.onpause = null
    audioEl.removeAttribute('src')
    audioEl.load()
    audioEl = null
    isPlaying = false
  }

  const setupAudio = (autoplay: boolean) => {
    teardownAudio()
    wantsPlay = autoplay
    const stop = getCurrentStop()
    const track = stop.tracks[currentLocale]
    errorMessage = ''
    currentTime = 0
    duration = 0

    if (!track) {
      activeSourceMode = 'failed'
      errorMessage = 'Track unavailable for this language.'
      render()
      return
    }

    const useDemo = Boolean(track.demoUrl && !demoFallbackTried)
    activeSourceMode = useDemo ? 'demo' : 'base'
    const srcUrl = useDemo && track.demoUrl ? track.demoUrl : track.baseUrl

    const audio = new Audio()
    audio.preload = 'metadata'
    audio.src = srcUrl
    audioEl = audio

    audio.onloadedmetadata = () => {
      if (disposed || audioEl !== audio) return
      duration = Number.isFinite(audio.duration) ? audio.duration : 0
      updateTimeDom()
    }

    audio.ontimeupdate = () => {
      if (disposed || audioEl !== audio) return
      currentTime = audio.currentTime
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        duration = audio.duration
      }
      updateTimeDom()
    }

    audio.onplay = () => {
      if (disposed || audioEl !== audio) return
      isPlaying = true
      updatePlayBtnDom()
    }

    audio.onpause = () => {
      if (disposed || audioEl !== audio) return
      isPlaying = false
      updatePlayBtnDom()
    }

    audio.onended = () => {
      if (disposed || audioEl !== audio) return
      isPlaying = false
      wantsPlay = false
      currentTime = 0
      updateTimeDom()
      updatePlayBtnDom()
    }

    audio.onerror = () => {
      if (disposed || audioEl !== audio) return
      // One-shot fallback from featured demoUrl -> same-language baseUrl
      if (activeSourceMode === 'demo' && !demoFallbackTried) {
        demoFallbackTried = true
        setupAudio(wantsPlay)
        render()
        return
      }
      wantsPlay = false
      activeSourceMode = 'failed'
      isPlaying = false
      errorMessage =
        currentLocale === 'ml-IN'
          ? 'ഓഡിയോ ഇപ്പോൾ ലോഡ് ചെയ്യാനായില്ല. താഴെയുള്ള വിവരണം വായിക്കുകയോ വീണ്ടും ശ്രമിക്കുകയോ ചെയ്യുക.'
          : 'Audio could not be loaded right now. Read the transcript below or retry.'
      render()
    }

    if (autoplay) {
      const playPromise = audio.play()
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (disposed || audioEl !== audio) return
          // Autoplay blocked by browser policy -> show Play clearly without erroring
          isPlaying = false
          updatePlayBtnDom()
        })
      }
    }
  }

  const updateTimeDom = () => {
    const timeEl = element.querySelector<HTMLElement>('[data-guide-time]')
    const rangeEl = element.querySelector<HTMLInputElement>('[data-guide-range]')
    if (timeEl) {
      timeEl.textContent = `${formatTime(currentTime)} / ${formatTime(duration)}`
    }
    if (rangeEl) {
      const maxVal = duration > 0 ? duration : 100
      rangeEl.max = String(maxVal)
      rangeEl.value = String(duration > 0 ? currentTime : 0)
    }
  }

  const updatePlayBtnDom = () => {
    const btn = element.querySelector<HTMLButtonElement>('[data-guide-play]')
    if (!btn) return
    btn.setAttribute('aria-label', isPlaying ? 'Pause narration' : 'Play narration')
    btn.innerHTML = isPlaying
      ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>'
      : '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6,4 20,12 6,20"/></svg>'
  }

  const togglePlay = () => {
    if (activeSourceMode === 'failed') {
      demoFallbackTried = false
      setupAudio(true)
      render()
      return
    }
    if (!audioEl) {
      setupAudio(true)
      render()
      return
    }
    if (isPlaying) {
      wantsPlay = false
      audioEl.pause()
    } else {
      wantsPlay = true
      const p = audioEl.play()
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          wantsPlay = false
          isPlaying = false
          updatePlayBtnDom()
        })
      }
    }
  }

  const switchLocale = (nextLocale: Locale) => {
    if (nextLocale === currentLocale) return
    const wasPlaying = isPlaying
    currentLocale = nextLocale
    writeStorage(LOCALE_STORAGE_KEY, currentLocale)
    demoFallbackTried = false
    setupAudio(wasPlaying)
    render()
  }

  const switchStop = (nextStopId: StopId) => {
    if (nextStopId === currentStopId) return
    currentStopId = nextStopId
    writeStorage(STOP_STORAGE_KEY, currentStopId)
    demoFallbackTried = false
    setupAudio(false)
    render()
  }

  const render = () => {
    if (disposed) return
    const stopIdx = getStopIndex()
    const stop = getCurrentStop()
    const nextStop = getNextStop()
    const story = STOP_STORIES[stop.id]
    const track = stop.tracks[currentLocale]
    const isMl = currentLocale === 'ml-IN'

    const badgeText =
      activeSourceMode === 'demo'
        ? 'AI narration · ElevenLabs'
        : isMl
          ? '✨ മലയാളം ഗൈഡ്'
          : '✨ AI Guide'

    const creditText =
      activeSourceMode === 'demo'
        ? 'AI narration · ElevenLabs · elevenlabs.io'
        : isMl
          ? 'മലയാളം വിവരണം · ഓഫ്‌ലൈൻ പിന്തുണ'
          : 'Offline Narration · Local Guide'

    const heroPhotoUrl = `/map/${stop.id}-hero.jpg`

    element.innerHTML = `
      <div class="riq-guide" data-stop-id="${escapeHtml(stop.id)}" data-locale="${escapeHtml(currentLocale)}">
        <header class="riq-guide-hero">
          <img
            class="riq-guide-hero-img"
            src="${escapeHtml(heroPhotoUrl)}"
            alt="${escapeHtml(stop.name)}"
            onerror="if(this.dataset.fb!=='1'){this.dataset.fb='1';this.src='${escapeHtml(stop.imageUrl)}';}"
          />
          <div class="riq-guide-hero-scrim">
            <div class="riq-guide-topbar">
              <span class="riq-guide-pill">🎧 Audio Stop · ${stopIdx + 1} of ${stops.length}</span>
              <span class="riq-guide-pill riq-guide-pill--ai" data-guide-badge>
                ${escapeHtml(badgeText)}
              </span>
            </div>
            <div class="riq-guide-hero-text">
              <h1>${escapeHtml(stop.name)}</h1>
              <div class="riq-guide-location" lang="${isMl ? 'ml' : 'en'}">
                📍 ${escapeHtml(isMl ? story.locationMl : story.locationEn)}
              </div>
              <p class="riq-guide-summary" lang="${isMl ? 'ml' : 'en'}">
                ${escapeHtml(isMl ? story.summaryMl : story.summaryEn)}
              </p>
            </div>
          </div>
        </header>

        <div class="riq-guide-body">
          <section class="riq-player-card" aria-label="Audio narration player">
            <div class="riq-player-top">
              <button
                type="button"
                class="riq-play-btn"
                data-guide-play
                aria-label="${isPlaying ? 'Pause narration' : 'Play narration'}"
              >
                ${
                  isPlaying
                    ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>'
                    : '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6,4 20,12 6,20"/></svg>'
                }
              </button>
              <div class="riq-track-meta">
                <h2 class="riq-track-title" lang="${isMl ? 'ml' : 'en'}">
                  <svg class="riq-wave-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8b70ff" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
                    <line x1="4" y1="10" x2="4" y2="14"/><line x1="9" y1="6" x2="9" y2="18"/><line x1="14" y1="8" x2="14" y2="16"/><line x1="19" y1="11" x2="19" y2="13"/>
                  </svg>
                  ${escapeHtml(isMl ? story.trackTitleMl : story.trackTitleEn)}
                </h2>
                <p class="riq-track-credit ${activeSourceMode === 'demo' ? 'riq-track-credit--ai' : ''}" data-guide-credit>
                  ${escapeHtml(creditText)}
                </p>
              </div>
              <div class="riq-lang-switch" role="group" aria-label="Narration language">
                <button
                  type="button"
                  class="riq-lang-btn"
                  data-guide-lang="en-IN"
                  aria-pressed="${currentLocale === 'en-IN'}"
                >
                  English
                </button>
                <button
                  type="button"
                  class="riq-lang-btn"
                  data-guide-lang="ml-IN"
                  aria-pressed="${currentLocale === 'ml-IN'}"
                  lang="ml"
                >
                  മലയാളം
                </button>
              </div>
            </div>

            <div class="riq-scrubber-row">
              <input
                type="range"
                class="riq-range"
                data-guide-range
                min="0"
                max="${duration > 0 ? duration : 100}"
                step="0.1"
                value="${duration > 0 ? currentTime : 0}"
                aria-label="Seek narration"
              />
              <span class="riq-time" data-guide-time>${formatTime(currentTime)} / ${formatTime(duration)}</span>
            </div>

            ${
              activeSourceMode === 'failed'
                ? `<div class="riq-error-box" role="alert">
                    <span>${escapeHtml(errorMessage)}</span>
                    <button type="button" class="riq-retry-btn" data-guide-retry>Retry</button>
                  </div>`
                : ''
            }
          </section>

          <section aria-label="Narration transcript">
            <div class="riq-section-head">
              <h2>${isMl ? 'വിവരണം · Transcript' : 'Transcript'}</h2>
              <span>${isMl ? 'മലയാളം' : 'English'}</span>
            </div>
            <div class="riq-transcript-card">
              <p class="riq-transcript-text" lang="${isMl ? 'ml' : 'en'}" data-guide-transcript>
                ${escapeHtml(track?.transcript ?? '')}
              </p>
            </div>
          </section>

          <section aria-label="Through Time visual story">
            <div class="riq-section-head">
              <h2>${isMl ? 'ചരിത്രത്തിലൂടെ · Through Time' : 'Through Time'}</h2>
              <span>${isMl ? 'ചിത്രങ്ങളിലൂടെയുള്ള കഥ' : 'Visual storytelling'}</span>
            </div>
            <div class="riq-cards-grid">
              ${story.cards
                .map(
                  (c) => `
                  <article class="riq-story-card">
                    <div class="riq-story-art">${c.svgIcon}</div>
                    <div class="riq-story-copy">
                      <div class="riq-story-year" style="color:${escapeHtml(c.accent)}">${escapeHtml(c.year)}</div>
                      <h3 class="riq-story-title" lang="${isMl ? 'ml' : 'en'}">${escapeHtml(isMl ? c.titleMl : c.titleEn)}</h3>
                      <p class="riq-story-caption" lang="${isMl ? 'ml' : 'en'}">${escapeHtml(isMl ? c.captionMl : c.captionEn)}</p>
                    </div>
                  </article>
                `,
                )
                .join('')}
            </div>
          </section>

          <section class="riq-info-grid" aria-label="Monument history and facts">
            <article class="riq-about-card">
              <div class="riq-about-copy">
                <h2 style="margin:0;font-size:17px">${isMl ? 'സ്മാരകത്തെക്കുറിച്ച്' : 'About the Monument'}</h2>
                <p lang="${isMl ? 'ml' : 'en'}">${escapeHtml(isMl ? story.aboutMl : story.aboutEn)}</p>
                <a class="riq-source-link" href="${escapeHtml(stop.sourceUrl)}" target="_blank" rel="noreferrer">
                  Official heritage reference ↗
                </a>
              </div>
              <img
                class="riq-about-thumb"
                src="${escapeHtml(heroPhotoUrl)}"
                alt=""
                onerror="if(this.dataset.fb!=='1'){this.dataset.fb='1';this.src='${escapeHtml(stop.imageUrl)}';}"
              />
            </article>

            <aside class="riq-fact-card">
              <div class="riq-fact-label">💡 ${isMl ? 'നിങ്ങൾക്കറിയാമോ? · Did you know?' : 'Did you know?'}</div>
              <p lang="${isMl ? 'ml' : 'en'}">${escapeHtml(isMl ? story.factMl : story.factEn)}</p>
            </aside>
          </section>

          <nav class="riq-route-bar" aria-label="Walking route stops">
            <div class="riq-stepper">
              ${stops
                .map(
                  (s, idx) => `
                  <button
                    type="button"
                    class="riq-step-dot ${s.id === stop.id ? 'riq-step-dot--active' : ''}"
                    data-guide-stop="${escapeHtml(s.id)}"
                    aria-current="${s.id === stop.id ? 'step' : 'false'}"
                  >
                    ${idx + 1}. ${escapeHtml(s.id === 'palace' ? 'Kanakakkunnu' : s.name)}
                  </button>
                `,
                )
                .join('')}
            </div>

            <button
              type="button"
              class="riq-next-btn"
              data-guide-next="${escapeHtml(nextStop.id)}"
            >
              <span>
                <span class="riq-next-sub">Next Stop · ${escapeHtml(isMl ? story.walkToNextMl : story.walkToNextEn)}</span>
                ${escapeHtml(nextStop.name)}
              </span>
              <span aria-hidden="true">→</span>
            </button>
          </nav>
        </div>
      </div>
    `

    // Wire interactive listeners
    element.querySelector<HTMLButtonElement>('[data-guide-play]')?.addEventListener('click', togglePlay)

    element.querySelectorAll<HTMLButtonElement>('[data-guide-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = btn.dataset.guideLang as Locale | undefined
        if (lang === 'en-IN' || lang === 'ml-IN') switchLocale(lang)
      })
    })

    const range = element.querySelector<HTMLInputElement>('[data-guide-range]')
    range?.addEventListener('input', () => {
      if (!audioEl || !Number.isFinite(audioEl.duration) || audioEl.duration <= 0) return
      const nextTime = Number(range.value)
      if (Number.isFinite(nextTime)) {
        audioEl.currentTime = nextTime
        currentTime = nextTime
        updateTimeDom()
      }
    })

    element.querySelector<HTMLButtonElement>('[data-guide-retry]')?.addEventListener('click', () => {
      demoFallbackTried = false
      setupAudio(true)
      render()
    })

    element.querySelectorAll<HTMLButtonElement>('[data-guide-stop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.guideStop as StopId | undefined
        if (target) switchStop(target)
      })
    })

    element.querySelector<HTMLButtonElement>('[data-guide-next]')?.addEventListener('click', () => {
      const target = element.querySelector<HTMLButtonElement>('[data-guide-next]')?.dataset.guideNext as
        | StopId
        | undefined
      if (target) switchStop(target)
    })
  }

  setupAudio(false)
  render()

  return () => {
    disposed = true
    teardownAudio()
    element.innerHTML = ''
  }
}

export default { mount }
