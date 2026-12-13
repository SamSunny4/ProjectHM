import type { Walk } from './contracts'
import { api } from './data'
import { randomUuid } from './domain'
import { ZOO_AUDIO_STOPS, zooAudioUrl } from './explore/zooAudio'
const index = 'roamiq-index'
const marker = '/_roamiq/active'
const zooAudioFiles = ZOO_AUDIO_STOPS.flatMap(({ id }) => [zooAudioUrl(id, 'en-IN'), zooAudioUrl(id, 'ml-IN')])
interface Saved {
  name: string
  walk: Walk
  files: string[]
}
export async function savedWalk(): Promise<(Saved & { zooAudioReady: boolean }) | undefined> {
  if (!('caches' in window)) return
  const entry = await (await caches.open(index)).match(marker)
  if (!entry) return
  const pack: Saved = await entry.json()
  const cache = await caches.open(pack.name)
  const keys = new Set((await cache.keys()).map((r) => new URL(r.url).pathname))
  const track = pack.walk.stops[0].tracks['ml-IN']
  if (!pack.files.every((p) => keys.has(p) || p === track.demoUrl)) return
  if (track.demoUrl && !keys.has(track.demoUrl)) delete track.demoUrl
  return { ...pack, zooAudioReady: zooAudioFiles.every((path) => keys.has(path)) }
}
function checkPath(path: string) {
  const u = new URL(path, location.origin)
  if (
    u.origin !== location.origin ||
    u.pathname !== path ||
    (!/^\/(assets|map|guide)\//.test(path) &&
      ![
        '/index.html',
        '/manifest.webmanifest',
        '/tourism-logo.svg',
        '/icon-192.png',
        '/icon-512.png',
        '/apple-touch-icon.png',
      ].includes(path))
  )
    throw Error('Unexpected path in walk.')
}
async function fetchAsset(path: string, digest?: string) {
  checkPath(path)
  const response = await fetch(path + '?save=1', {
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  })
  const type = response.headers.get('Content-Type') || ''
  if (response.status !== 200 || (path !== '/index.html' && type.includes('text/html')))
    throw Error('Missing ' + path)
  const bytes = await response.arrayBuffer()
  if (!bytes.byteLength) throw Error('Empty ' + path)
  if (digest) {
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    const actual = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
    if (actual !== digest) throw Error('Content mismatch for ' + path)
  }
  if (path.endsWith('.geojson')) JSON.parse(new TextDecoder().decode(bytes))
  if (path.endsWith('.js') && !type.includes('javascript')) throw Error('Invalid module ' + path)
  if (path.endsWith('.mp3')) {
    if (!type.startsWith('audio/')) throw Error('Missing recording')
    const ctx = new OfflineAudioContext(1, 1, 44100)
    const audio = await ctx.decodeAudioData(bytes.slice(0))
    if (!Number.isFinite(audio.duration) || audio.duration < 1) throw Error('Incomplete recording')
  }
  return new Response(bytes, {
    headers: { 'Content-Type': type, 'Content-Length': String(bytes.byteLength) },
  })
}
export async function download(progress: (text: string) => void) {
  if (!window.isSecureContext || !navigator.serviceWorker || !window.caches)
    throw Error('Open on localhost or trusted HTTPS.')
  if (import.meta.env.DEV) throw Error('Use the production preview to save the walk.')
  progress('Checking walk…')
  const [walk, inventory] = await Promise.all([
    api<Walk>('/walk'),
    fetch('/assets.json', { cache: 'no-store', signal: AbortSignal.timeout(10000) }).then(
      (r) => r.json() as Promise<Record<string, string>>,
    ),
    Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) => setTimeout(() => reject(Error('Offline worker unavailable')), 12000)),
    ]),
  ])
  const assets = Object.keys(inventory).filter((p) => !p.endsWith('.mp3'))
  const expected = ['napier', 'gallery', 'palace']
  if (
    !walk.version ||
    walk.stops.length !== 3 ||
    walk.routeUrl !== '/map/walk.geojson' ||
    !assets.includes('/index.html') ||
    !assets.includes('/guide/entry.js')
  )
    throw Error('Incomplete walk manifest.')
  const files = new Set([...assets, walk.routeUrl, ...zooAudioFiles])
  for (const [i, stop] of walk.stops.entries()) {
    if (stop.id !== expected[i]) throw Error('Unexpected stop.')
    files.add(stop.imageUrl)
    for (const locale of ['en-IN', 'ml-IN'] as const) {
      const track = stop.tracks[locale]
      if (!track.transcript || track.baseUrl !== '/guide/audio/' + stop.id + '/' + locale + '.mp3')
        throw Error('Missing recording.')
      files.add(track.baseUrl)
    }
  }
  const name = 'roamiq-walk-' + randomUuid()
  const cache = await caches.open(name)
  let count = 0
  try {
    const queue = [...files]
    // Finish active requests before removing an incomplete cache.
    const jobs = await Promise.allSettled(
      Array.from({ length: 4 }, async () => {
        while (queue.length) {
          const path = queue.shift()!
          if (!inventory[path]) throw Error('File missing from package.')
          await cache.put(path, await fetchAsset(path, inventory[path]))
          progress('Saving ' + ++count + ' of ' + files.size)
        }
      }),
    )
    const failed = jobs.find((j) => j.status === 'rejected')
    if (failed) throw failed.reason
    const featured = walk.stops[0].tracks['ml-IN']
    if (featured.demoUrl) {
      try {
        await cache.put(featured.demoUrl, await fetchAsset(featured.demoUrl, inventory[featured.demoUrl]))
        files.add(featured.demoUrl)
      } catch {
        delete featured.demoUrl
      }
    }
    if ((await cache.keys()).length !== files.size) throw Error('Incomplete download.')
    const pointer = await caches.open(index)
    const old = await pointer.match(marker)
    const previous: Saved | undefined = await old?.json()
    await pointer.put(marker, Response.json({ walk, name, files: [...files] }))
    if (previous?.name.startsWith('roamiq-walk-')) void caches.delete(previous.name)
    return walk
  } catch (e) {
    await caches.delete(name)
    throw e
  }
}
