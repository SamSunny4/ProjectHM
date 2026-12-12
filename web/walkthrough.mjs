// Separate ephemeral browser contexts keep the visitor's cookies and service worker isolated.
import { chromium } from '@playwright/test'
import { createInterface } from 'node:readline'

const check = process.argv.includes('--check')
const origin = 'http://127.0.0.1:4173'
const ready = await fetch(origin + '/api/v1/places').catch(() => null)
if (!ready?.ok) throw new Error('Start demo.py first.')
const browser = await chromium.launch({ channel: 'chrome', headless: check })
try {
  const visitor = await browser.newPage({ viewport: null })
  const operator = await browser.newPage({ viewport: null })
  await Promise.all([visitor.goto(origin), operator.goto(origin + '/operator')])
  await Promise.all([
    visitor.locator('.riq-card-main').waitFor(),
    operator.getByRole('button', { name: 'Sign in' }).waitFor(),
  ])
  console.log('Visitor and operator are ready in separate sessions.')
  if (!check) {
    await visitor.bringToFront()
    const input = createInterface({ input: process.stdin, output: process.stdout })
    console.log('Press Enter to toggle visitor offline mode. Close both windows to finish.')
    let offline = false
    input.on('line', async () => {
      if (visitor.isClosed()) return
      offline = !offline
      await visitor.context().setOffline(offline)
      console.log(offline ? 'Visitor offline' : 'Visitor online')
    })
    await Promise.race([
      Promise.all([visitor.waitForEvent('close', { timeout: 0 }), operator.waitForEvent('close', { timeout: 0 })]),
      new Promise(resolve => browser.once('disconnected', resolve)),
    ])
    input.close()
  }
} finally {
  await browser.close()
}
