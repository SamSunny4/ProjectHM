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
let promptFailed = false
const subscribers = new Set<() => void>()

function emitChange() {
  for (const notify of subscribers) notify()
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    promptFailed = false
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
  const [failed, setFailed] = useState(promptFailed)
  const isIos = detectIosInstallable()
  const android = /Android/i.test(navigator.userAgent)
  const insecure = !window.isSecureContext

  useEffect(() => {
    const sync = () => {
      setDeferred(deferredPrompt)
      setFailed(promptFailed)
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
      // Android can still fail after acceptance. Only appinstalled confirms installation.
      return choice.outcome
    } catch {
      promptFailed = true
      emitChange()
      return 'unavailable'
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

  const canPrompt = !installed && !insecure && deferred !== null
  const showAutoBanner = computeInstallBannerVisible({
    installed,
    dismissed,
    hasDeferredPrompt: canPrompt,
    isIos,
  })

  return {
    installed,
    isIos,
    canPrompt,
    showAutoBanner: showAutoBanner || (!installed && !dismissed && (failed || (android && insecure))),
    installHelp: insecure
      ? 'Installation needs trusted HTTPS. On Wi-Fi, use Chrome ⋮ → Install and create shortcut → Create shortcut.'
      : failed
        ? 'Chrome couldn’t start installation. Reload to retry or use the browser menu.'
        : isIos
          ? 'Tap Share → Add to Home Screen.'
          : android
            ? 'In Chrome, tap ⋮ → Install and create shortcut → Install. If Chrome can’t install, open the trusted HTTPS link or choose Create shortcut.'
            : 'Open the browser menu and choose Install app or Add to home screen.',
    promptInstall,
    dismiss,
  }
}
