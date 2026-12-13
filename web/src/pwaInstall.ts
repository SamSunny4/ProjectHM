import { useCallback, useEffect, useState } from 'react'

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export const INSTALL_DISMISSED_KEY = 'roamiq.installDismissed'

export function detectIosInstallable(
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  maxTouchPoints = typeof navigator !== 'undefined' ? (navigator.maxTouchPoints ?? 0) : 0,
): boolean {
  return /iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1)
}

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false
  const standaloneFlag = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return Boolean(window.matchMedia?.('(display-mode: standalone)').matches || standaloneFlag)
}

export function computeInstallBannerVisible(params: {
  installed: boolean
  dismissed: boolean
  hasDeferredPrompt: boolean
  isIos: boolean
}): boolean {
  return !params.installed && !params.dismissed && (params.hasDeferredPrompt || params.isIos)
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let standaloneState = false
const subscribers = new Set<() => void>()

function emitChange() {
  for (const notify of subscribers) notify()
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    emitChange()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    standaloneState = true
    emitChange()
  })
}

function readDismissed(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(INSTALL_DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

export function usePwaInstall() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(() => deferredPrompt)
  const [installed, setInstalled] = useState<boolean>(() => standaloneState || isStandaloneMode())
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed())
  const isIos = detectIosInstallable()

  useEffect(() => {
    const sync = () => {
      setDeferred(deferredPrompt)
      setInstalled(standaloneState || isStandaloneMode())
    }
    subscribers.add(sync)
    sync()

    const media = window.matchMedia?.('(display-mode: standalone)')
    media?.addEventListener?.('change', sync)
    return () => {
      subscribers.delete(sync)
      media?.removeEventListener?.('change', sync)
    }
  }, [])

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const active = deferredPrompt
    if (!active) return 'unavailable'
    deferredPrompt = null
    emitChange()
    try {
      await active.prompt()
      const choice = await active.userChoice
      if (choice.outcome === 'accepted') {
        standaloneState = true
        emitChange()
      }
      return choice.outcome
    } catch {
      return 'dismissed'
    }
  }, [])

  const dismiss = useCallback(() => {
    try {
      localStorage.setItem(INSTALL_DISMISSED_KEY, '1')
    } catch {
      /* ignore storage errors */
    }
    setDismissed(true)
  }, [])

  const canPrompt = !installed && deferred !== null
  const showAutoBanner = computeInstallBannerVisible({
    installed,
    dismissed,
    hasDeferredPrompt: deferred !== null,
    isIos,
  })

  return {
    installed,
    isIos,
    canPrompt,
    showAutoBanner,
    promptInstall,
    dismiss,
  }
}
