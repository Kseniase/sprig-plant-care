const { webkit, chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const base = process.env.SPRIG_URL || 'http://127.0.0.1:4397/'
;(async () => {
  const engine = process.argv[2] || 'webkit'
  const browser = await { webkit, chromium }[engine].launch()
  const errors = []
  try {
    for (const width of process.argv.slice(3).map(Number).length
      ? process.argv.slice(3).map(Number)
      : [390, 1280]) {
      const mobile = width < 860
      const page = await browser.newPage({
        isMobile: mobile,
        hasTouch: mobile,
        viewport: { width, height: width <= 320 ? 568 : width <= 375 ? 667 : width < 860 ? 844 : 900 },
        deviceScaleFactor: 1,
        serviceWorkers: 'block',
      })
      page.setDefaultTimeout(12000)
      page.on('pageerror', e => errors.push(e.message))
      page.on('console', e => {
        if (e.type() === 'error') errors.push(e.text().slice(0, 140))
      })
      const snap = async (name, fullPage = false) => {
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(160)
        const file = 'screens/' + name + '-' + width + '.png'
        await page.screenshot({ path: file, fullPage })
        console.log(
          name,
          width,
          await page.evaluate(() => [
            document.documentElement.scrollWidth,
            document.documentElement.scrollHeight,
          ]),
        )
      }
      await page.goto(base)
      await page.locator('.hero-shot').waitFor()
      await snap('home')
      await page.locator('.sample-link').click()
      await page.locator('.photo-summary,.scan-picker').waitFor()
      console.log('Result:', (await page.locator('main').innerText()).slice(0, 195))
      await snap('result')
      await snap('full', true)
      if (await page.locator('.photo-pin').count()) {
        await page.locator('.photo-pin').first().click()
        await snap('mark')
        await page.getByRole('button', { name: 'Close', exact: true }).click()
        await page.locator('.water-choice button').nth(2).click()
        await page.locator('.scan-plan').evaluate(el => el.scrollIntoView())
        await snap('wet')
        await page.locator('.photo-save .save-button').click()
        await snap('save')
      }
      await page.close()
    }
    console.log('errors', errors)
  } finally {
    await browser.close()
  }
})().catch(e => {
  console.error(e)
  process.exitCode = 1
})
