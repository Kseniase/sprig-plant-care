// Optional release-to-release test. Pass the extracted 2.0 web app directory.
const fs = require('node:fs/promises')
const path = require('node:path')
const http = require('node:http')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const { webkit, chromium } = require('playwright')
const old = path.resolve(process.argv[2] || '')
const current = path.resolve(__dirname, '../app/dist')
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html;charset=utf-8',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
}
async function test(engine) {
  const prev = (await fs.readFile(path.join(old, 'sw.js'), 'utf8')).match(/sprig-model-[a-f0-9]+/)[0]
  const next = (await fs.readFile(path.join(current, 'sw.js'), 'utf8')).match(/sprig-model-[a-f0-9]+/)[0]
  assert.notEqual(prev, next, 'Pass the extracted web bundle from 2.0')
  let folder = old,
    broken = false,
    truncated = 0
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname
    const fn = path.resolve(folder, '.' + (pathname === '/' ? '/index.html' : pathname))
    try {
      assert(fn.startsWith(folder + path.sep))
      const data = await fs.readFile(fn)
      res.writeHead(200, {
        'Content-Type': types[path.extname(fn)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      })
      if (broken && pathname.endsWith('sprig.onnx')) {
        truncated++
        res.end(data.subarray(0, 2048))
      } else res.end(data)
    } catch {
      res.writeHead(404)
      res.end('Missing asset')
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const browser = await engine.launch()
  const origin = 'http://127.0.0.1:' + server.address().port + '/'
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  ctx.setDefaultTimeout(25000)
  const p = await ctx.newPage()
  const btn = name => p.getByRole('button', { name, exact: true }).first()
  const sample = async () => {
    await p.locator('.sample-link').click()
    await p.locator('.photo-summary').waitFor()
  }
  const upgrade = () =>
    p.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      return new Promise((resolve, reject) => {
        const fail = setTimeout(() => reject(new Error('No service worker update')), 25000)
        registration.addEventListener(
          'updatefound',
          () => {
            const w = registration.installing
            const finished = () => {
              if (w.state === 'redundant' || w.state === 'activated') {
                clearTimeout(fail)
                resolve(w.state)
              }
            }
            w.addEventListener('statechange', finished)
            finished()
          },
          { once: true },
        )
        registration.update().catch(reject)
      })
    })
  try {
    await p.goto(origin)
    await p.waitForFunction(() => !!navigator.serviceWorker.controller)
    await sample()
    await btn('Wet').click()
    await btn('Save care plan').click()
    await p.getByPlaceholder('e.g. Kitchen plant').fill('Before the update')
    await btn('Save plant & plan').click()
    await p.locator('.saved-map .photo-pin').first().waitFor()
    await p.goto(origin)
    await sample()
    await btn('Dry').click()
    const active = p.url()
    const home = await ctx.newPage()
    await home.goto(origin)
    await home.getByText('Before the update', { exact: true }).waitFor()
    await home.evaluate(() => navigator.serviceWorker.ready.then(() => true))
    folder = current
    broken = true
    assert.equal(await upgrade(), 'redundant')
    assert(truncated > 0)
    assert(await p.evaluate(cache => caches.has(cache), prev))
    assert.equal(await btn('Dry').getAttribute('aria-pressed'), 'true')
    broken = false
    await p.waitForFunction(async () => !(await navigator.serviceWorker.getRegistration()).installing)
    assert.equal(await upgrade(), 'activated')
    assert.equal(p.url(), active)
    assert.equal(await btn('Dry').getAttribute('aria-pressed'), 'true')
    const keys = await p.evaluate(() => caches.keys())
    assert(keys.includes(next) && !keys.includes(prev))
    await home.reload()
    await home.getByText('Before the update', { exact: true }).waitFor()
    server.close()
    await p.reload()
    await p.locator('.add-view-button').waitFor()
    assert.equal(await btn('Dry').getAttribute('aria-pressed'), 'true')
    const resume = await p.evaluate(() => JSON.parse(sessionStorage.getItem('sprig:photo:2')).answers)
    assert.equal(resume.species, 'other')
    assert(resume.unconfirmed.includes('yellow'))
    await p.locator('.scan-head button').first().click()
    await btn('My plants').click()
    await p.getByText('Before the update', { exact: true }).click()
    await p.locator('.saved-map .photo-pin').first().waitFor()
    await btn('Photo check').click()
    await btn('Check saved photo').click()
    await p.locator('.crop-open').waitFor()
    await p.locator('.identified').click()
    await p.locator('.match-row img').first().waitFor()
    console.log(
      engine.name(),
      'PASS interrupted and complete upgrade, existing journal, retained draft and offline re-scan',
    )
  } catch (e) {
    console.error(
      engine.name(),
      p.url(),
      (
        await p
          .locator('body')
          .innerText()
          .catch(() => '')
      ).slice(0, 330),
    )
    throw e
  } finally {
    if (server.listening) server.close()
    await browser.close()
  }
}
;(async () => {
  for (const engine of [webkit, chromium]) await test(engine)
})().catch(e => {
  console.error(e)
  process.exitCode = 1
})
