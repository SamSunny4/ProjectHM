// A single pointer is committed only after the host verifies every required file.
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (event) => {
  const request = event.request
  const { origin, pathname } = new URL(request.url)
  if (new URL(request.url).searchParams.has('save')) return
  if (request.method !== 'GET' || origin !== self.location.origin || pathname.startsWith('/api/')) return
  const navigation =
    request.mode === 'navigate' &&
    /^\/(account|book(\/[\w-]+)?|walk|wallet|demo|operator|staff|scanner(\/(entry|exit))?|nav|navigation|urls)?\/?$/.test(pathname)
  if (
    !navigation &&
    !/^\/(guide|map|assets)\//.test(pathname) &&
    ![
      '/manifest.webmanifest',
      '/tourism-logo.svg',
      '/icon-192.png',
      '/icon-512.png',
      '/apple-touch-icon.png',
    ].includes(pathname)
  )
    return
  event.respondWith(serve(request, navigation ? '/index.html' : pathname))
})
async function serve(request, path) {
  const media = path.endsWith('.mp3')
  // Prefer the current deployment for navigations and updates.
  if (!media && self.navigator.onLine) {
    try {
      const response = await fetch(request)
      if (response.ok) return response
    } catch {
      /* fall through to last complete pack */
    }
  }
  const active = await (await caches.open('roamiq-index')).match('/_roamiq/active')
  if (active) {
    const { name } = await active.json()
    const hit = await (await caches.open(name)).match(path)
    if (hit) {
      const range = request.headers.get('range')
      if (!range || !media) return hit
      const bytes = await hit.arrayBuffer(),
        size = bytes.byteLength
      const match = /^bytes=(\d*)-(\d*)$/.exec(range)
      const start = match?.[1] ? Number(match[1]) : Math.max(size - Number(match?.[2]), 0)
      const end = match?.[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
      if (!match || start > end || start >= size)
        return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } })
      return new Response(bytes.slice(start, end + 1), {
        status: 206,
        headers: {
          'Accept-Ranges': 'bytes',
          'Content-Type': 'audio/mpeg',
          'Content-Length': String(end - start + 1),
          'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
        },
      })
    }
  }
  if (!self.navigator.onLine) return Response.error()
  return fetch(request)
}
