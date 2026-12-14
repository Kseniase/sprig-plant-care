// Exercise a locally built app with the real file input, JPEG and worker pipeline.
// Without options, print counts from the versioned predictions without downloading.
const { readFile, writeFile, mkdir } = require('node:fs/promises')
const path = require('node:path')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { preview } = require('../server.cjs')
const rows = require('./commons.json')
const predictions = require('./predictions.json')
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const reportDir = path.resolve(__dirname, '../reports')
const cache = path.resolve(__dirname, '../validation')
const mode = process.argv[2] || 'summary'
function summarize(preds) {
  assert.equal(preds.length, rows.length)
  for (const inside of [true, false]) {
    const counts = { images: 0, correct: 0, incorrect: 0, noSingleName: 0, inList: 0, retakes: 0 }
    for (const [i, row] of rows.entries()) {
      if (row.excluded || inside !== !!row.expected.length) continue
      counts.images++
      const p = preds[i]
      if (p.retake) counts.retakes++
      if (!p.guess) counts.noSingleName++
      else if (row.expected.includes(p.guess)) counts.correct++
      else counts.incorrect++
      if (p.matches.some(m => row.expected.includes(m))) counts.inList++
    }
    console.log(inside ? 'In catalog' : 'Outside catalog', counts)
  }
}
function verifyPublished() {
  assert.equal(new Set(rows.map(x => x.sha256)).size, 84)
  for (const [i, record] of predictions.entries()) assert.equal(record.sha256, rows[i].sha256)
  for (const version of ['v2.0', 'v2.1']) {
    console.log(version)
    summarize(predictions.map(p => p[version]))
  }
}
async function loadCommons(row) {
  const dir = path.join(cache, 'commons')
  const target = path.join(dir, row.sha256 + '.jpg')
  const url = new URL(row.thumbnail)
  assert.equal(url.origin, 'https://thumb.wikimedia.org')
  await mkdir(dir, { recursive: true })
  let bytes
  try {
    bytes = await readFile(target)
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
    if (!process.argv.includes('--download'))
      throw new Error('Run with --download to fetch the public thumbnails first.')
    const response = await fetch(url, {
      headers: { 'User-Agent': 'SprigPhotoEvaluation/2.1 (https://github.com/Kseniase/sprig-plant-care)' },
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    })
    if (!response.ok) throw new Error(row.source + ' returned ' + response.status)
    bytes = Buffer.from(await response.arrayBuffer())
    assert.equal(digest(bytes), row.sha256, 'Changed image: ' + row.source)
    await writeFile(target, bytes)
  }
  assert.equal(digest(bytes), row.sha256)
  return target
}
function hits(mask, pin) {
  const x = Math.floor(pin.x * 128),
    y = Math.floor(pin.y * 128)
  for (let j = Math.max(0, y - 2); j < Math.min(128, y + 3); j++)
    for (let i = Math.max(0, x - 2); i < Math.min(128, x + 3); i++) if (mask[j * 128 + i] >= 128) return true
  return false
}
async function run() {
  if (mode === 'summary') return verifyPublished()
  assert(['names', 'marks'].includes(mode), 'Use summary, names or marks')
  const marks = mode === 'marks'
  const files = marks ? require('../validation/leaves/manifest.json') : rows
  if (marks) assert.equal(files.length, 116)
  const targets = []
  for (const row of files) {
    if (!marks) targets.push(await loadCommons(row))
    else {
      const target = path.join(cache, 'leaves', row.row + '.jpg')
      assert.equal(digest(await readFile(target)), row.sha256)
      targets.push(target)
    }
  }
  const { webkit } = require('playwright')
  const server = await preview()
  let browser
  const results = []
  const errors = []
  try {
    browser = await webkit.launch()
    const page = await browser.newPage({
      serviceWorkers: 'block',
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    page.on('pageerror', error => errors.push(error.message))
    page.on('request', request => {
      if (
        (!request.url().startsWith(server.address) && !/^(data:|blob:)/.test(request.url())) ||
        request.method() !== 'GET'
      )
        errors.push(request.method() + request.url().slice(0, 64))
    })
    await page.goto(server.address)
    for (const [i, row] of files.entries()) {
      await page.locator('.photo-hero input:not([capture])').first().setInputFiles(targets[i])
      await page.locator('.photo-summary,.scan-picker').first().waitFor({ timeout: 45000 })
      const value = await page.evaluate(() => ({
        report: JSON.parse(sessionStorage.getItem('sprig:photo:2') || 'null')?.report,
        retake: !!document.querySelector('.scan-picker'),
      }))
      assert(value.retake || value.report, 'Expected a report or a retake request')
      if (marks) {
        const mask = await readFile(path.join(cache, 'leaves', row.row + '.bin'))
        assert.equal(mask.length, 128 * 128)
        const pins = value.report?.marks ?? []
        results.push({
          row: row.row,
          pins: pins.length,
          hits: pins.filter(p => hits(mask, p)).length,
          retake: value.retake,
        })
      } else {
        results.push({
          sha256: row.sha256,
          guess: value.report?.guess ?? null,
          matches: value.report?.matches ?? [],
          retake: value.retake,
        })
      }
      assert.deepEqual(errors, [])
      if ((i + 1) % 10 === 0) console.log(i + 1, 'of', files.length)
      await page.locator('.scan-head button').first().click()
      await page.locator('.photo-hero').waitFor()
    }
    if (marks)
      console.log({
        images: results.length,
        withPins: results.filter(x => x.pins).length,
        withHits: results.filter(x => x.hits).length,
        pins: results.reduce((s, x) => s + x.pins, 0),
        hits: results.reduce((s, x) => s + x.hits, 0),
        retakes: results.filter(x => x.retake).length,
      })
    else summarize(results)
    await mkdir(reportDir, { recursive: true })
    await writeFile(path.join(reportDir, mode + '.json'), JSON.stringify(results, null, 2) + '\n')
  } finally {
    await browser?.close()
    await server.stop()
  }
}
run().catch(e => {
  console.error(e)
  process.exitCode = 1
})
