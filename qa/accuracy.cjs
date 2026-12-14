// These fixtures exercise the UI and the local model. Reference photos are
// part of the training gallery. They are deliberately excluded from evaluation.
const { webkit, chromium } = require('playwright')
const { AxeBuilder } = require('@axe-core/playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const ids = require('../app/specimens/index.json')
const photo = key => path.resolve(__dirname, '../app/specimens/' + ids[key] + '.jpg')
const sample = path.resolve(__dirname, '../app/public/assets/sample-monstera.webp')
const url = process.env.SPRIG_URL || 'http://127.0.0.1:4397/'
const engine = process.argv[2] || 'webkit'
async function main() {
  const browser = await { webkit, chromium }[engine].launch()
  const context = await browser.newContext({
    viewport: { width: engine === 'webkit' ? 375 : 320, height: 812 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  const page = await context.newPage()
  const failures = []
  page.setDefaultTimeout(20000)
  page.on('pageerror', err => failures.push(err.message))
  context.on('request', r => {
    if (
      /^https?:/.test(r.url()) &&
      (r.method() !== 'GET' || r.postData() || new URL(r.url()).origin !== new URL(url).origin)
    )
      failures.push('Unexpected request')
  })
  const el = s => page.locator(s)
  const btn = name => page.getByRole('button', { name, exact: true })
  const click = name => btn(name).first().click()
  const ready = () => el('.photo-summary').waitFor()
  const scan = async src => {
    await el('.photo-hero input:not([capture])').setInputFiles(src)
    await ready()
  }
  const state = () =>
    page.evaluate(() => {
      const v = JSON.parse(sessionStorage.getItem('sprig:photo:2'))
      if (!v) return null
      return {
        answers: v.answers,
        report: v.report,
        confirmed: v.confirmedPlant,
        detail: v.photo.length,
        whole: v.contextPhoto?.length,
      }
    })
  const check = async label => {
    await page.evaluate(() => document.fonts.ready)
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      label + ' overflow',
    )
    await page.screenshot({
      path: 'screens/' + engine + '-accuracy-' + label + '.png',
      animations: 'disabled',
    })
    if (process.env.AXE === '1') {
      const r = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      for (const v of r.violations)
        failures.push([label, v.id, v.nodes.slice(0, 2).map(n => [n.target, n.failureSummary])])
    }
  }
  const dialogDone = () => el('dialog').waitFor({ state: 'hidden' })
  const choose = async name => {
    await el('.identified').click()
    await page.getByRole('searchbox').fill(name)
    await el('.species-list .row').nth(1).click()
    await dialogDone()
  }
  const plan = () => el('.scan-plan .result-head h2').innerText()
  const reopen = async () => {
    await click('Photo check')
    await click('Check saved photo')
    await ready()
  }
  try {
    await page.goto(url)
    await scan(photo('pilea-coin'))
    const first = await state()
    assert.equal(first.report.guess, 'pilea-coin')
    assert.equal(first.answers.species, 'other')
    assert.equal(first.confirmed, false)
    await check('suggestion')
    await click('Save care plan')
    assert.equal(await btn('Keep general care').getAttribute('aria-pressed'), 'true')
    await el('.type-conflict button').first().click()
    await el('dialog .helper[role=status]').waitFor()
    await check('opt-in')
    await click('Keep general care')
    await click('Close')
    await click('Looks right')
    await page.waitForFunction(
      () => JSON.parse(sessionStorage.getItem('sprig:photo:2'))?.answers.species === 'pilea',
    )
    assert.equal((await state()).confirmed, true)
    await el('.scan-head button').first().click()
    await scan(sample)
    const original = await state()
    await click('Focus the photo')
    const frame = el('.crop-frame')
    const box = el('.focus-box')
    await box.waitFor()
    const start = await box.boundingBox()
    await frame.press('ArrowRight')
    assert((await box.boundingBox()).x > start.x)
    await frame.tap({ position: { x: 183, y: 102 } })
    const slider = page.getByRole('slider')
    await slider.press('ArrowLeft')
    assert((await box.boundingBox()).width < start.width)
    await check('focus')
    await click('Check this area')
    await dialogDone()
    assert.notEqual((await state()).detail, original.detail)
    await click('Undo crop')
    assert.equal((await state()).detail, original.detail)
    await click('Normal pattern')
    assert.equal(await el('.photo-pin').count(), 0)
    assert.equal(await plan(), 'Watch the next leaf')
    await el('.answered').first().click()
    await click('Several leaves')
    await click('Wet')
    await click('Just watered, then drained')
    assert.equal(await plan(), 'Check how the pot drains')
    await click('Mix stays wet for days')
    assert.equal(await plan(), 'Roots may be staying too wet')
    await click('Add second photo')
    await el('dialog .photo-tabs button').first().click()
    const file = () => el('dialog input:not([capture])[type=file]')
    await file().setInputFiles(sample)
    await el('dialog [role=alert]').filter({ hasText: 'same photo' }).waitFor()
    await file().setInputFiles({
      name: 'broken.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from('bad jpeg'),
    })
    await el('dialog [role=alert]').filter({ hasNotText: 'same photo' }).waitFor()
    assert.equal((await state()).detail, original.detail)
    await file().setInputFiles(photo('snake-plant'))
    await dialogDone()
    await el('.photo-tabs').waitFor()
    const paired = await state()
    assert.equal(paired.detail, original.detail)
    assert(paired.whole > 1500)
    assert.equal(paired.answers.species, 'other')
    assert.deepEqual(paired.report.marks, original.report.marks)
    assert.equal(paired.report.pairing, 'different')
    assert.equal(paired.report.guess, undefined)
    assert.match(await el('.pair-note').innerText(), /different/)
    await click('Whole plant')
    assert.equal(await el('.photo-pin').count(), 0)
    await check('disagreement')
    await click('Leaf detail')
    assert.equal(await el('.photo-pin').count(), 1)
    await el('.identified').click()
    await click('Side by side')
    await el('.compare-photos img').nth(1).waitFor()
    assert.match(await el('.compare-browse strong').innerText(), /Snake plant/)
    const originalPreview = await el('.compare-photos img').first().getAttribute('src')
    await click('Show leaf')
    assert.notEqual(await el('.compare-photos img').first().getAttribute('src'), originalPreview)
    await click('Next match')
    await check('compare')
    assert.equal(await el('.compare-browse strong').innerText(), 'Monstera')
    await click('Use Monstera')
    await dialogDone()
    await page.reload()
    await ready()
    assert.equal((await state()).whole, paired.whole)
    assert.equal((await state()).answers.species, 'monstera')
    assert.equal(await plan(), 'Roots may be staying too wet')
    await click('Save care plan')
    await page.getByPlaceholder('e.g. Kitchen plant').fill('Desk')
    await click('Save plant & plan')
    await el('.plant-summary h1').waitFor()
    await page.reload()
    await el('.saved-map .photo-tabs').waitFor()
    await el('.saved-map .photo-tabs button').last().click()
    assert.equal(await el('.saved-map .photo-pin').count(), 0)
    await el('.saved-map .photo-tabs button').first().click()
    await el('.saved-map .photo-pin').waitFor()
    await reopen()
    assert.equal(await el('.identified strong').innerText(), 'Monstera')
    await choose('snake plant')
    await click('Save care plan')
    assert.equal(await btn('Change to Snake plant').getAttribute('aria-pressed'), 'true')
    await click('Keep Monstera')
    assert.equal(await btn('Keep Monstera').getAttribute('aria-pressed'), 'true')
    await click('Change to Snake plant')
    await check('correction')
    await click('Save to journal')
    await el('.plant-summary h1').waitFor()
    await page.reload()
    assert.equal(await el('.plant-summary h1').innerText(), 'Desk')
    await reopen()
    assert.equal(await el('.identified strong').innerText(), 'Snake plant')
    assert.equal((await state()).answers.species, 'snake')
    assert.deepEqual(failures, [])
    console.log(
      engine,
      'PASS confirmation, focus, ignore, moisture history, duplicate, damaged file, conflicting views, two saved photos, species correction, nickname and reload',
    )
  } catch (error) {
    console.error(
      (
        await el('body')
          .innerText()
          .catch(() => '')
      ).slice(0, 460),
    )
    await page.screenshot({ path: 'screens/' + engine + '-accuracy-error.png' }).catch(() => {})
    throw error
  } finally {
    await browser.close()
  }
}
main().catch(err => {
  console.error(err)
  process.exitCode = 1
})
