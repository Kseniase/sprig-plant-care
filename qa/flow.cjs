const { webkit, chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { solidImage } = require('./fixture.cjs')
const { visibleAssets } = require('./ready.cjs')
const { AxeBuilder } = require('@axe-core/playwright')
const url = process.env.SPRIG_URL || 'http://127.0.0.1:4397/'
const folder = path.resolve('screens')
const reports = path.resolve('reports')
fs.mkdirSync(folder, { recursive: true })
fs.mkdirSync(reports, { recursive: true })
async function run(kind, device = 'phone') {
  const mobile = device === 'phone'
  const browser = await { webkit, chromium }[kind].launch({ headless: true })
  const ctx = await browser.newContext({
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: 1,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1250, height: 880 },
    timezoneId: 'America/New_York',
    acceptDownloads: true,
  })
  const page = await ctx.newPage()
  const sharing = kind === 'webkit' && !process.env.DOWNLOAD
  if (sharing)
    await page.addInitScript(() => {
      // Linux WebKit can lack Web Share. Model the complete iPhone capability
      // so this flow exercises sharing while the desktop flow tests downloads.
      Object.defineProperty(navigator, 'canShare', {
        value: ({ files }) => files?.length === 1 && files[0] instanceof File,
      })
      Object.defineProperty(navigator, 'share', {
        value: async ({ files }) => {
          window.__shared = { name: files[0].name, type: files[0].type, data: await files[0].text() }
        },
      })
    })
  else await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false }))
  const getFile = async (button, suffix) => {
    if (!sharing) {
      const [f] = await Promise.all([page.waitForEvent('download'), press(button)])
      assert.ok(f.suggestedFilename().endsWith(suffix))
      return fs.readFileSync(await f.path(), 'utf8')
    }
    await page.evaluate(() => {
      window.__shared = null
    })
    await press(button)
    await page.waitForFunction(() => !!window.__shared)
    const f = await page.evaluate(() => window.__shared)
    assert.ok(f.name.endsWith(suffix))
    assert.equal(f.type, suffix === '.ics' ? 'text/calendar' : 'application/json')
    return f.data
  }
  page.setDefaultTimeout(18000)
  const tag = kind + '-' + device
  const errors = [],
    access = [],
    checks = []
  let last = 'open'
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('requestfailed', r => {
    if (!r.failure().errorText.includes('cancel') && !r.failure().errorText.includes('ABORTED'))
      errors.push([r.url(), r.failure().errorText])
  })
  const snap = async (label, fullPage = false) => {
    last = label
    await visibleAssets(page)
    await page.waitForTimeout(125)
    await page.screenshot({
      path: path.join(folder, tag + '-' + label + '.png'),
      fullPage,
      animations: 'disabled',
    })
    const size = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth])
    assert.ok(size[1] <= size[0] + 1, label + ' overflows ' + size)
    checks.push(label)
    if (process.env.AXE === '1') {
      const data = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      if (data.violations.length)
        access.push([
          label,
          data.violations.map(v => [
            v.id,
            v.impact,
            v.nodes.map(n => n.target + ' ' + n.failureSummary).slice(0, 5),
          ]),
        ])
    }
  }
  const btn = (name, exact = typeof name === 'string') => page.getByRole('button', { name, exact })
  const press = async name => {
    last = 'click ' + name
    await btn(name).first().click()
  }
  const see = async t => {
    last = 'see ' + t
    await page.getByText(t, { exact: true }).first().waitFor()
  }
  const photo = color => solidImage(page, color, 480, 360)
  const navigate = async url => {
    await page.goto(url, { waitUntil: 'load' })
    await page.waitForSelector('#main')
  }
  try {
    await navigate(url)
    await see('Take photo')
    await snap('home')
    await press('Drooping')
    await see('What do you see?')
    await press(/Choose a plant/)
    await page.getByRole('searchbox').fill('swiss cheese')
    await press(/Monstera deliciosa/)
    await snap('selected')
    await press('Yellow leaves')
    await snap('two-symptoms')
    await press(/Continue · 2 selected/)
    await press(/Wet and heavy/)
    await press('No')
    await press(/Low light/)
    await snap('conditions', true)
    await press('Continue')
    await page.getByRole('checkbox', { name: 'Tiny flies near the soil' }).click()
    await snap('clues')
    await press('See my care plan')
    await see('Roots may be staying too wet')
    await page.getByRole('checkbox', { name: /Pause watering/ }).click()
    await snap('plan', true)
    await press('Save care plan')
    await page.getByPlaceholder('e.g. Kitchen plant').fill('Coco')
    await page.getByPlaceholder('e.g. Living room').fill('Studio')
    await page.getByPlaceholder('What changed recently?').fill('New pot last week')
    await snap('save')
    await press('Save plant & plan')
    await see('Coco')
    await page.getByText(/1 of [0-9]+ done/).waitFor()
    const href = page.url()
    assert.match(href, /#plant\//)
    await page.reload({ waitUntil: 'load' })
    await see('Coco')
    assert.equal(
      await page.getByRole('checkbox', { name: /Pause watering/ }).getAttribute('aria-checked'),
      'true',
    )
    await snap('saved-plant')
    await press('Log care')
    await press('Same')
    await page.locator('dialog input[type=file]').setInputFiles(await photo('#428638'))
    await page.getByAltText('Journal preview').waitFor()
    await press('Save entry')
    await press('Log care')
    await press('Better')
    await press('Checked soil')
    await page
      .getByPlaceholder('New growth, more spots, firmer leaves…')
      .fill('The soil is drying and leaves look firmer.')
    await page.locator('dialog input[type=file]').setInputFiles(await photo('#398448'))
    await page.getByAltText('Journal preview').waitFor()
    await snap('log')
    await press('Save entry')
    await see('The soil is drying and leaves look firmer.')
    await snap('journal')
    await press('Compare photos')
    await snap('compare')
    await press('Close')
    await press('Entry options')
    await press('Edit entry')
    await press('Same')
    await press('Save changes')
    await see('Same')
    await press(/Next check-in/)
    await press('Tomorrow')
    await press('Save date')
    await see('Tomorrow')
    await press('Back to my plants')
    await snap('plants')
    await press('Calendar')
    await see('Reschedule')
    await snap('calendar')
    const file = await getFile('Export upcoming check-ins', '.ics')
    assert.match(file, /SUMMARY:Check Coco · Studio/)
    await press('Next month')
    await press('Previous month')
    await press('Today')
    await page.getByRole('heading', { name: 'Care logged', exact: true }).waitFor()
    await press('Show all')
    await press('Guide')
    await snap('guide')
    const lastReference = page.locator('.library img[loading="lazy"]').last()
    await lastReference.scrollIntoViewIfNeeded()
    await visibleAssets(page)
    assert(await lastReference.evaluate(image => image.naturalWidth > 0))
    await page.getByRole('searchbox').fill('orchid')
    await press(/Moth orchid/)
    await snap('orchid')
    await press('Add plant')
    await snap('add')
    await press('Add plant')
    await see('Moth orchid')
    await press('Edit plant')
    await page.getByPlaceholder('e.g. Kitchen fern').fill('Orchid 1')
    await press('Save changes')
    await see('Orchid 1')
    await press('Back to my plants')
    await press('Home')
    await press('Settings')
    await snap('settings')
    const backup = await getFile(/Save a backup/, '.json')
    assert.equal(JSON.parse(backup).plants.length, 2)
    await page.locator('input[type=file]').setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"invalid":true}'),
    })
    await see('Choose a complete Sprig backup file. Your current plants are unchanged.')
    await press('Back')
    await press('My plants')
    await press(/Orchid 1/)
    await press('Edit plant')
    await press('Delete plant')
    await page.getByRole('dialog').getByRole('button', { name: 'Delete plant', exact: true }).click()
    await see('All plants · 1')
    await press('Home')
    await press('Settings')
    await page
      .locator('input[type=file]')
      .setInputFiles({ name: 'restore.json', mimeType: 'application/json', buffer: Buffer.from(backup) })
    await see('Restore this garden?')
    await press('Restore backup')
    await see('All plants · 2')
    await press('Home')
    await press('No photo?')
    await press('Start checkup')
    await press(/Choose a plant/)
    await press(/Coco/)
    await press('Soft stems')
    await press(/Continue ·/)
    await press('Continue')
    await press('See my care plan')
    await see('Possible root or stem rot')
    await press('Save care plan')
    await press('Save to journal')
    await see('Coco')
    await press('Back to my plants')
    await press('Home')
    const active = await page.evaluate(async () =>
      'serviceWorker' in navigator
        ? await Promise.race([
            navigator.serviceWorker.ready.then(() => true),
            new Promise(r => setTimeout(() => r(false), 8000)),
          ])
        : false,
    )
    assert.equal(active, true, 'Service worker did not activate')
    // WebKit network emulation bypasses its service worker. offline.cjs stops the actual server.
    if (kind === 'chromium') await ctx.setOffline(true)
    await page.reload({ waitUntil: 'load' })
    await see('Take photo')
    await press('My plants')
    await see('All plants · 2')
    await press(/Coco/)
    await press('Journal')
    await see('The soil is drying and leaves look firmer.')
    await snap(kind === 'chromium' ? 'offline' : 'reopen')
    if (kind === 'chromium') await ctx.setOffline(false)
    assert.deepEqual(errors, [])
    assert.deepEqual(access, [])
    console.log(tag, 'PASS', checks.join(', '), 'accessibility violations', access.length)
  } catch (e) {
    console.error(tag, last, e.message, errors, 'URL:', page.url())
    await page.screenshot({ path: path.join(folder, tag + '-FAILED.png'), fullPage: true })
    process.exitCode = 1
  } finally {
    fs.writeFileSync(
      path.join(reports, tag + '.json'),
      JSON.stringify({ checks, errors, access, last, ok: !process.exitCode }, null, 2),
    )
    await browser.close()
  }
}
run(process.argv[2] || 'webkit', process.argv[3] || 'phone')
