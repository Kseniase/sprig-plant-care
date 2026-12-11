const { webkit, chromium } = require('playwright')
const assert = require('node:assert/strict')
async function exercise(kind) {
  const b = await kind.launch()
  const ctx = await b.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(18000)
  const errors = []
  p.on('pageerror', e => errors.push(String(e)))
  const click = name =>
    p
      .getByRole('button', { name, exact: typeof name === 'string' })
      .first()
      .click()
  const see = text => p.getByText(text, { exact: true }).first().waitFor()
  try {
    await p.goto(process.env.SPRIG_URL || 'http://127.0.0.1:4397/')
    await click('Brown tips')
    await click('Drooping')
    await click(/Continue · 2/)
    await click(/Dry and light/)
    await click('Yes')
    await click(/Bright, indirect/)
    await click('Continue')
    await p.getByRole('checkbox', { name: /White crust/ }).click()
    await p.reload()
    await see('Any other clues?')
    assert.equal(await p.getByRole('checkbox', { name: /White crust/ }).getAttribute('aria-checked'), 'true')
    await click('See my care plan')
    await see('Likely water stress')
    await p.getByText('What else could be happening?').click()
    await see('Possible mineral buildup')
    await p.getByRole('checkbox', { name: /Water slowly/ }).click()
    await p.reload()
    await see('Likely water stress')
    assert.equal(await p.getByRole('checkbox', { name: /Water slowly/ }).getAttribute('aria-checked'), 'true')
    await click('Save care plan')
    await p.getByPlaceholder('e.g. Kitchen plant').fill('Window friend')
    await click('Save plant & plan')
    await see('Window friend')
    assert.equal(await p.evaluate(() => sessionStorage.getItem('sprig:checkup:1')), null)
    await click('Back to my plants')
    await click('Calendar')
    const d = new Date()
    d.setDate(d.getDate() + 3)
    const date = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    const dateBtn = p.locator('.day[aria-label^="' + date + '"]')
    if (!(await dateBtn.count())) await click('Next month')
    await dateBtn.click()
    await click('Schedule a check-in')
    await p.getByRole('dialog').getByText('Window friend', { exact: true }).click()
    const expected =
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0')
    assert.equal(await p.getByLabel('Next check-in date').inputValue(), expected)
    await click('Save date')
    await see('Reschedule')
    await click('Home')
    await click('No photo?')
    await click('Start checkup')
    await see('Select a symptom')
    await click('Yellow leaves')
    await click('Close checkup')
    await click('Cancel')
    await see('Continue · 1 selected')
    await click('Close checkup')
    await click('Leave checkup')
    await see('Start checkup')
    assert.equal(await p.evaluate(() => sessionStorage.getItem('sprig:checkup:1')), null)
    assert.deepEqual(errors, [])
    console.log(
      kind.name(),
      'PASS reloaded wizard, mixed causes, saved progress, direct date scheduling, dismiss and discard',
    )
  } catch (e) {
    console.log(kind.name(), e, errors)
    await p.screenshot({ path: 'screens/' + kind.name() + '-resume-error.png' })
    process.exitCode = 1
  } finally {
    await b.close()
  }
}
;(async () => {
  await exercise(webkit)
  await exercise(chromium)
})()
