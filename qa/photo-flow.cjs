const { webkit, chromium } = require('playwright')
const { AxeBuilder } = require('@axe-core/playwright')
const fs = require('node:fs/promises')
const assert = require('node:assert/strict')
const path = require('node:path')
const { solidImage } = require('./fixture.cjs')
const url = process.env.SPRIG_URL || 'http://127.0.0.1:4397/'
async function test(kind, desktop = false) {
  const browser = await kind.launch()
  const width = desktop ? 1240 : 390
  const device = desktop ? 'desktop' : 'phone'
  const tag = kind.name() + '-' + device + '-photos'
  const ctx = await browser.newContext({
    viewport: { width, height: desktop ? 870 : 844 },
    isMobile: !desktop,
    hasTouch: !desktop,
    deviceScaleFactor: 1,
    timezoneId: 'America/New_York',
  })
  const page = await ctx.newPage()
  const checks = [],
    access = [],
    errors = [],
    requests = new Set()
  const files = path.resolve('../app/public/assets')
  const sample = path.join(files, 'sample-monstera.webp')
  const p = n => page.getByRole('button', { name: n, exact: typeof n === 'string' })
  const click = async n => p(n).first().click()
  const snap = async (label, axe = true) => {
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, img => img.decode().catch(() => {})))
    })
    await page.waitForTimeout(230)
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      label + ' overflow',
    )
    await page.screenshot({ path: 'screens/' + tag + '-' + label + '.png', animations: 'disabled' })
    checks.push(label)
    if (axe && process.env.AXE === '1') {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      if (results.violations.length)
        access.push([
          label,
          results.violations.map(v => ({
            id: v.id,
            nodes: v.nodes.slice(0, 3).map(n => [n.target, n.failureSummary]),
          })),
        ])
    }
  }
  page.setDefaultTimeout(25000)
  page.on('pageerror', e => errors.push(e.message))
  ctx.on('request', r => {
    if (!/^https?:/.test(r.url())) return
    requests.add(r.method() + ' ' + new URL(r.url()).pathname)
    if (r.method() !== 'GET' || new URL(r.url()).origin !== new URL(url).origin || r.postData())
      errors.push('Unexpected network request')
  })
  const ready = () => page.locator('.photo-summary').waitFor()
  const back = () => page.locator('.scan-head button').first().click()
  const shutter = () => page.locator('.photo-hero input[capture]')
  const gallery = () => page.locator('.photo-hero input:not([capture])')
  const still = color => solidImage(page, color, 500, 450)
  const testPicker = async (button, selector, file) => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), click(button)])
    assert(await chooser.element().evaluate((el, css) => el.matches(css), selector))
    await chooser.setFiles(file)
  }
  try {
    await page.goto(url)
    await page.locator('.hero-shot').waitFor()
    assert.equal(await shutter().getAttribute('capture'), 'environment')
    assert.equal(await gallery().getAttribute('capture'), null)
    await snap('home')
    await testPicker('Take photo', 'input[capture=environment]', sample)
    await ready()
    assert.equal(await page.locator('.photo-summary h1').innerText(), 'Yellow areas')
    assert.match(await page.locator('.identified').innerText(), /Monstera/)
    assert.equal(await page.locator('.photo-pin').count(), 1)
    const report = await page.evaluate(() => JSON.parse(sessionStorage.getItem('sprig:photo:2')))
    assert.equal(report.sample, false)
    assert.equal(report.report.matches[0], 'monstera-deliciosa')
    assert.deepEqual(report.answers.unconfirmed, ['yellow'])
    assert.equal(await page.locator('.scan-plan .result-head h2').innerText(), 'Is the mark new?')
    assert.equal(report.report.marks[0].sign, 'yellow')
    assert(report.report.marks[0].x > 0.44 && report.report.marks[0].x < 0.81)
    assert(report.report.marks[0].y > 0.23 && report.report.marks[0].y < 0.82)
    await snap('instant-result')
    await page.locator('.identified').click()
    await page.locator('.match-row img').first().waitFor()
    assert.match(await page.locator('.match-row').first().innerText(), /Monstera deliciosa/)
    await snap('matches')
    await page.locator('.match-row').first().click()
    assert.equal(await page.locator('.identified strong').innerText(), 'Monstera')
    await click('One older leaf')
    await page.getByText('It may be normal leaf aging', { exact: true }).waitFor()
    await page.locator('.answered').first().click()
    await click('Several leaves')
    await page.locator('.photo-pin').first().click()
    await page.locator('dialog .highlight-ring').waitFor()
    await snap('location')
    const scale = () => page.locator('.zoom-content').evaluate(x => x.getBoundingClientRect().width)
    const start = await scale()
    await click('Zoom in')
    assert((await scale()) > start)
    await click('Show full photo')
    assert((await scale()) < start)
    await click('Ignore this mark')
    await page.getByText('No marks selected', { exact: true }).waitFor()
    await click('Edit symptoms & conditions')
    await page.locator('dialog .tint-0').click()
    await snap('corrections')
    await click('Update care plan')
    await page.locator('.photo-pin').waitFor()
    await page.locator('.identified').click()
    await page.getByRole('searchbox').fill('snake plant')
    await page.locator('.species-list .row').nth(1).click()
    assert.equal(await page.locator('.identified strong').innerText(), 'Snake plant')
    await click('Dry')
    assert.equal(await page.locator('.scan-plan .result-head h2').innerText(), 'Check for dehydration')
    await page.locator('.identified').click()
    await page.locator('dialog').getByText('Monstera', { exact: true }).first().click()
    assert.equal(await page.locator('.scan-plan .result-head h2').innerText(), 'The mix may be too dry')
    await click('Wet')
    assert.equal(await page.locator('.scan-plan .result-head h2').innerText(), 'Roots may be staying too wet')
    if (await page.locator('.see-plan').count()) await click('See care plan')
    await page.waitForTimeout(580)
    await page.getByRole('checkbox', { name: /Pause watering/ }).click()
    await snap('care-plan')
    await page.reload()
    await ready()
    assert.equal(await p('Wet').getAttribute('aria-pressed'), 'true')
    assert.equal(
      await page.getByRole('checkbox', { name: /Pause watering/ }).getAttribute('aria-checked'),
      'true',
    )
    await click('Save care plan')
    await page.getByPlaceholder('e.g. Kitchen plant').fill('South window')
    await snap('saving')
    await click('Save plant & plan')
    await page.locator('.plant-summary h1').getByText('South window', { exact: true }).waitFor()
    await page.locator('.saved-map .photo-pin').waitFor()
    assert.equal(await page.evaluate(() => sessionStorage.getItem('sprig:photo:2')), null)
    await page.reload()
    await page.locator('.saved-map .photo-pin').waitFor()
    await snap('saved')
    await click('Photo check')
    await click('Check saved photo')
    await ready()
    assert.match(await page.locator('.identified').innerText(), /South window/)
    assert.equal(await page.locator('.identified strong').innerText(), 'Monstera')
    await click('Damp')
    await click('Save care plan')
    await click('Save to journal')
    await page.locator('.saved-map').waitFor()
    await click('Journal')
    await click('Compare photos')
    await snap('comparison')
    await click('Close')
    await click('Back to my plants')
    await click('Home')
    await testPicker('Choose photo', 'input:not([capture])', await still('#050402'))
    await page.getByText('The leaves are hard to see', { exact: true }).waitFor()
    await snap('too-dark')
    await page
      .locator('.scan-picker input:not([capture])')
      .setInputFiles({ name: 'damaged.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not valid') })
    await page.getByText('Try another photo', { exact: true }).waitFor()
    await page.locator('.scan-picker input:not([capture])').setInputFiles(await still('#388131'))
    await page.getByText('I can’t see a plant clearly', { exact: true }).waitFor()
    await page.locator('.scan-picker input:not([capture])').setInputFiles(sample)
    await ready()
    await click('New photo')
    await page.locator('dialog input[capture]').setInputFiles(sample)
    await ready()
    await page.locator('dialog').waitFor({ state: 'hidden' })
    await back()
    await page.locator('.hero-shot').waitFor()
    await click(/Try sample/)
    await ready()
    assert.equal(await page.locator('.scan-head strong').innerText(), 'Sample photo')
    await click('Several leaves')
    await page.locator('.identified').click()
    await page.getByRole('searchbox').fill('snake plant')
    await page.locator('.species-list .row').nth(1).click()
    await click('Dry')
    await click('Save care plan')
    const target = page.locator('dialog select').first()
    const existing = await target.locator('option').nth(1).getAttribute('value')
    await target.selectOption(existing)
    assert.match(await page.locator('dialog .helper[role=status]').innerText(), /The mix may be too dry/)
    await page.locator('dialog .care-steps [role=checkbox]').first().click()
    await snap('existing-plant')
    await click('Close')
    await back()
    await click('My plants')
    await page.locator('.page-head button').last().click()
    await page.locator('.profile-photo input[type=file]').setInputFiles(sample)
    await click(/Identify & check this plant/)
    await ready()
    await page.locator('.photo-pin').click()
    await click('Ignore this mark')
    await click('Save care plan')
    await page.getByPlaceholder('e.g. Kitchen plant').fill('Baseline')
    await click('Save plant & plan')
    await page.locator('.plant-summary h1').getByText('Baseline', { exact: true }).waitFor()
    await page.getByText('Watch the next leaf', { exact: true }).waitFor()
    await page.reload()
    await page.getByText('Watch the next leaf', { exact: true }).waitFor()
    await snap('baseline')
    assert.deepEqual(errors, [])
    assert.deepEqual(access, [])
    console.log(tag, 'PASS', checks.join(', '), 'a11y', access.length, 'network violations', errors.length)
  } catch (e) {
    await page.screenshot({ path: 'screens/' + tag + '-error.png' })
    console.error(tag, 'Last:', checks.at(-1), e.message)
    if (access.length) console.error('Accessibility findings', JSON.stringify(access, null, 2))
    process.exitCode = 1
  } finally {
    await fs.writeFile(
      'reports/' + tag + '.json',
      JSON.stringify(
        { checks, access, errors, requests: [...requests].sort(), ok: !process.exitCode },
        null,
        2,
      ),
    )
    await browser.close()
  }
}
;(async () => {
  await test(process.argv[2] === 'chromium' ? chromium : webkit, process.argv[3] === 'desktop')
})().catch(e => {
  console.error(e)
  process.exitCode = 1
})
