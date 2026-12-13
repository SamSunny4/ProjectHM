import { describe, expect, it } from 'vitest'
import { computeInstallBannerVisible, detectIosInstallable } from './pwaInstall'

describe('PWA install detection', () => {
  it('identifies iPhone, iPad and touch-enabled iPadOS Safari UAs', () => {
    expect(
      detectIosInstallable(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
        5,
      ),
    ).toBe(true)
    expect(detectIosInstallable('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', 5)).toBe(true)
    expect(detectIosInstallable('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', 0)).toBe(false)
    expect(detectIosInstallable('Mozilla/5.0 (Linux; Android 15; Pixel 8) Chrome/131.0.0.0 Mobile', 5)).toBe(false)
  })

  it('shows the auto-banner only when not installed/dismissed and installable via browser prompt or iOS', () => {
    expect(
      computeInstallBannerVisible({
        installed: false,
        dismissed: false,
        hasDeferredPrompt: true,
        isIos: false,
      }),
    ).toBe(true)
    expect(
      computeInstallBannerVisible({
        installed: false,
        dismissed: false,
        hasDeferredPrompt: false,
        isIos: true,
      }),
    ).toBe(true)
    expect(
      computeInstallBannerVisible({
        installed: false,
        dismissed: false,
        hasDeferredPrompt: false,
        isIos: false,
      }),
    ).toBe(false)
    expect(
      computeInstallBannerVisible({
        installed: true,
        dismissed: false,
        hasDeferredPrompt: true,
        isIos: true,
      }),
    ).toBe(false)
    expect(
      computeInstallBannerVisible({
        installed: false,
        dismissed: true,
        hasDeferredPrompt: true,
        isIos: true,
      }),
    ).toBe(false)
  })
})
