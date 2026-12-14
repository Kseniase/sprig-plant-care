const CACHE = 'sprig-shell-__VERSION__'
const MODELS = 'sprig-model-__MODEL__'
const FILES = __FILES__
const scope = self.registration.scope
const abs = path => new URL(path, scope).href
const assets = new Set(FILES.map(abs))
const integrity = new Map(Object.entries(__INTEGRITY__).map(([path, sha]) => [abs(path), sha]))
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
    const request = fetch(url, { credentials: 'same-origin', cache: 'reload', integrity: integrity.get(url) })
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
      const before = new Set(await caches.keys())
      const cache = await caches.open(CACHE)
      try {
        const files = FILES.filter(file => !modelFiles.has(abs(file)))
        for (let index = 0; index < files.length; index += 6) {
          await Promise.all(
            files.slice(index, index + 6).map(async file => {
              const entry = file === './index.html'
              const url = abs(file)
              const res = await fetch(entry ? scope : url, {
                cache: 'reload',
                credentials: 'same-origin',
                integrity: integrity.get(url),
              })
              if (!usable(res, url)) throw new Error('Unable to cache ' + file)
              if (entry && !(await res.clone().text()).includes('./sprig.js'))
                throw new Error('Unexpected sign-in page')
              await cache.put(url, res)
            }),
          )
        }
        // A first launch can recover missing files on the next scan. Upgrades
        // must leave the working app intact until the new model is stored.
        const filesReady = await Promise.allSettled(Array.from(modelFiles, getModel))
        if (self.registration.active) {
          const kit = await caches.open(MODELS)
          const present = await Promise.all(Array.from(modelFiles, url => kit.match(url)))
          if (filesReady.some(r => r.status === 'rejected') || present.some(x => !x))
            throw new Error('Keep the previous version until the model is ready')
        }
        const saved = await cache.keys()
        if (saved.length < files.length) throw new Error('Incomplete offline app')
        await self.skipWaiting()
      } catch (error) {
        // WebKit can retain empty cache handles after an aborted install.
        // Only discard buckets created by this attempt, never the active app.
        await Promise.all([CACHE, MODELS].filter(key => !before.has(key)).map(key => caches.delete(key)))
        throw error
      }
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
        // WebKit can report a stale URL after hash navigation. The page itself
        // knows whether it is safe to reload. Older pages update on reopen.
        for (const client of clients) client.postMessage({ type: 'sprig-updated', version: CACHE })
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
    event.respondWith(getModel(url.href).catch(() => fetch(req, { integrity: integrity.get(url.href) })))
    return
  }
  event.respondWith(caches.open(CACHE).then(async c => (await c.match(url.href)) || fetch(req)))
})
