// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type Walk } from './entry'
import walkJson from '../content/walk.json'

class FakeAudio {
  static instances: FakeAudio[] = []
  src = ''
  preload = ''
  currentTime = 0
  duration = 20
  paused = true
  onloadedmetadata: (() => void) | null = null
  ontimeupdate: (() => void) | null = null
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  onplay: (() => void) | null = null
  onpause: (() => void) | null = null
  playCount = 0
  pauseCount = 0

  constructor() {
    FakeAudio.instances.push(this)
  }

  removeAttribute(attr: string) {
    if (attr === 'src') this.src = ''
  }

  load() {}

  play() {
    this.playCount++
    this.paused = false
    this.onplay?.()
    return Promise.resolve()
  }

  pause() {
    this.pauseCount++
    this.paused = true
    this.onpause?.()
  }

  triggerError() {
    this.onerror?.()
  }
}

const baseWalk = walkJson as unknown as Walk

const walkWithDemo: Walk = {
  ...baseWalk,
  version: '2026.12.12-demo-test',
  stops: baseWalk.stops.map((s) =>
    s.id === 'napier'
      ? {
          ...s,
          tracks: {
            ...s.tracks,
            'ml-IN': {
              ...s.tracks['ml-IN'],
              demoUrl: '/guide/audio/napier/ml-IN.elevenlabs.mp3',
            },
          },
        }
      : s,
  ),
}

describe('Roamio Audio Guide MFE', () => {
  let root: HTMLElement

  beforeEach(() => {
    FakeAudio.instances = []
    localStorage.clear()
    vi.stubGlobal('Audio', FakeAudio)
    root = document.createElement('div')
    document.body.appendChild(root)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    root.remove()
  })

  it('mounts with English and Malayalam only, switches language keeping stop, and persists locale', () => {
    const cleanup = mount(root, { walk: baseWalk, stopId: 'napier', locale: 'en-IN' })

    const langButtons = root.querySelectorAll('[data-guide-lang]')
    expect(langButtons).toHaveLength(2)
    expect(root.querySelector('[data-guide-transcript]')?.textContent).toContain('Robert Chisholm')

    const firstAudio = FakeAudio.instances[0]
    expect(firstAudio.src).toBe('/guide/audio/napier/en-IN.mp3')

    // Switch to Malayalam -> stops old audio, keeps napier, switches audio only (keeps English text) & updates localStorage
    const mlBtn = root.querySelector<HTMLButtonElement>('[data-guide-lang="ml-IN"]')!
    mlBtn.click()

    expect(firstAudio.pauseCount).toBeGreaterThan(0)
    expect(localStorage.getItem('roamiq.locale')).toBe('ml-IN')
    expect(root.querySelector('.riq-guide')?.getAttribute('data-stop-id')).toBe('napier')
    expect(root.querySelector('.riq-guide')?.getAttribute('data-locale')).toBe('ml-IN')
    expect(root.querySelector('[data-guide-transcript]')?.textContent).toContain('Robert Chisholm')
    expect(FakeAudio.instances[1].src).toBe('/guide/audio/napier/ml-IN.mp3')

    cleanup()
    expect(root.innerHTML).toBe('')
  })

  it('falls back once from demoUrl to baseUrl in Malayalam without switching language or looping', () => {
    const cleanup = mount(root, { walk: walkWithDemo, stopId: 'napier', locale: 'ml-IN' })

    expect(root.querySelector('[data-guide-credit]')?.textContent).toContain('ElevenLabs')
    const demoAudio = FakeAudio.instances[0]
    expect(demoAudio.src).toBe('/guide/audio/napier/ml-IN.elevenlabs.mp3')

    // Click Play then fail demoUrl -> should fall back once to ml-IN.mp3 and play it
    root.querySelector<HTMLButtonElement>('[data-guide-play]')!.click()
    demoAudio.triggerError()

    expect(FakeAudio.instances).toHaveLength(2)
    const fallbackAudio = FakeAudio.instances[1]
    expect(fallbackAudio.src).toBe('/guide/audio/napier/ml-IN.mp3')
    expect(fallbackAudio.playCount).toBe(1)
    expect(root.querySelector('.riq-guide')?.getAttribute('data-locale')).toBe('ml-IN')
    expect(root.querySelector('[data-guide-credit]')?.textContent).not.toContain('ElevenLabs')

    // If base ALSO fails, show English transcript and Retry without looping
    fallbackAudio.triggerError()
    expect(FakeAudio.instances).toHaveLength(2)
    expect(root.querySelector('[data-guide-retry]')).not.toBeNull()
    expect(root.querySelector('[data-guide-transcript]')?.textContent).toContain('Robert Chisholm')

    cleanup()
  })

  it('cycles Next Stop in order while keeping chosen language', () => {
    const cleanup = mount(root, { walk: baseWalk, stopId: 'napier', locale: 'ml-IN' })
    expect(root.querySelector('.riq-guide')?.getAttribute('data-stop-id')).toBe('napier')

    root.querySelector<HTMLButtonElement>('[data-guide-next]')!.click()
    expect(root.querySelector('.riq-guide')?.getAttribute('data-stop-id')).toBe('gallery')
    expect(root.querySelector('.riq-guide')?.getAttribute('data-locale')).toBe('ml-IN')

    root.querySelector<HTMLButtonElement>('[data-guide-next]')!.click()
    expect(root.querySelector('.riq-guide')?.getAttribute('data-stop-id')).toBe('palace')

    root.querySelector<HTMLButtonElement>('[data-guide-next]')!.click()
    expect(root.querySelector('.riq-guide')?.getAttribute('data-stop-id')).toBe('napier')

    cleanup()
  })
})
