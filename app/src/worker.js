const CACHE = 'sprig-shell-__VERSION__'
const MODELS = 'sprig-model-__MODEL__'
const FILES = __FILES__
const scope = self.registration.scope
const abs = path => new URL(path, scope).href
const assets = new Set(FILES.map(abs))
const modelFiles = new Set([abs('./vision/engine.wasm'), abs('./vision/sprig.onnx')])
function usable(res, url) {
  if (!res.ok || res.redirected || res.type === 'opaque') return false
  const type = res.headers.get('Content-Type') || ''
  return url.endsWith('/index.html') || !type.includes('text/html')
}
const pending = new Map()
async function getModel(url) {
  const cache = await caches.open(MODELS)
  const hit = await cache.match(url)
  if (hit) return hit
  if (!pending.has(url)) {
    const request = fetch(url, { credentials: 'same-origin', cache: 'reload' })
      .then(async res => {
        if (!usable(res, url)) throw new Error('Model temporarily unavailable')
        try {
          await cache.put(url, res.clone())
        } catch {
          /* Use this response when offline storage is full. */
        }
        return res
      })
      .finally(() => pending.delete(url))
    pending.set(url, request)
  }
  const res = await pending.get(url)
  return res.clone()
}
self.addEventListener('install', event =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      const files = FILES.filter(file => !modelFiles.has(abs(file)))
      for (let index = 0; index < files.length; index += 6) {
        await Promise.all(
          files.slice(index, index + 6).map(async file => {
            const entry = file === './index.html'
            const url = abs(file)
            const res = await fetch(entry ? scope : url, { cache: 'reload', credentials: 'same-origin' })
            if (!usable(res, url)) throw new Error('Unable to cache ' + file)
            if (entry && !(await res.clone().text()).includes('./sprig.js'))
              throw new Error('Unexpected sign-in page')
            await cache.put(url, res)
          }),
        )
      }
      // Keep the small app usable even if a first model download is interrupted.
      // A missing asset is retried on the next photo check.
      await Promise.allSettled(Array.from(modelFiles, getModel))
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', event =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      const oldShell = keys.filter(k => k.startsWith('sprig-shell-') && k !== CACHE)
      const oldModel = keys.filter(k => k.startsWith('sprig-model-') && k !== MODELS)
      await self.clients.claim()
      await Promise.all([...oldShell, ...oldModel].map(k => caches.delete(k)))
      if (oldShell.length) {
        const clients = await self.clients.matchAll({ type: 'window' })
        // The 1.0 shell has no controllerchange listener. Refresh only the Home
        // page, leaving any opened forms, journals and checkup drafts untouched.
        // Never wait for the navigation here. Its fetch is queued until the
        // activation event has finished, so waiting would deadlock WebKit.
        for (const client of clients) {
          const here = new URL(client.url)
          if (
            here.pathname === new URL(scope).pathname &&
            (!here.hash || here.hash === '#home') &&
            !here.search
          ) {
            void client.navigate(client.url).catch(() => {})
          }
        }
      }
    })(),
  ),
)
self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  url.hash = ''
  if (url.origin !== self.location.origin) return
  if (req.mode === 'navigate' && url.pathname === new URL(scope).pathname && !url.search)
    url.pathname += 'index.html'
  if (!assets.has(url.href)) return
  if (modelFiles.has(url.href)) {
    event.respondWith(getModel(url.href).catch(() => fetch(req)))
    return
  }
  event.respondWith(caches.open(CACHE).then(async c => (await c.match(url.href)) || fetch(req)))
})
