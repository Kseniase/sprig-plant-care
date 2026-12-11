const { webkit, chromium, devices } = require('playwright')
const fs = require('node:fs')
fs.mkdirSync('screens', { recursive: true })
;(async () => {
  for (const [browser, width, height, mobile, tag] of [
    [webkit, 390, 844, true, 'phone'],
    [chromium, 1440, 940, false, 'desktop'],
    [webkit, 320, 568, true, 'se'],
    [webkit, 430, 932, true, 'max'],
    [chromium, 933, 820, false, 'tablet'],
  ]) {
    const b = await browser.launch({ headless: true })
    try {
      const page = await b.newPage({
        viewport: { width, height },
        isMobile: mobile,
        hasTouch: mobile,
        deviceScaleFactor: 1,
      })
      page.on('pageerror', e => console.log('ERROR', e))
      page.on('console', m => {
        if (m.type() === 'error') console.log('ERROR', m.text())
      })
      await page.goto(process.env.SPRIG_URL || 'http://127.0.0.1:4397/', { waitUntil: 'load' })
      await page.waitForSelector('.hero-shot')
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map(img => img.decode().catch(() => {})))
      })
      await page.screenshot({ path: 'screens/' + tag + '.png' })
      const report = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        overflow: [...document.querySelectorAll('*')]
          .filter(
            e =>
              e.offsetWidth > 0 &&
              e.scrollWidth > e.clientWidth + 2 &&
              e.clientWidth > 0 &&
              !['IMG', 'svg', 'SPAN'].includes(e.tagName),
          )
          .map(e => [e.tagName, e.className, e.clientWidth, e.scrollWidth])
          .slice(0, 5),
      }))
      console.log(tag, JSON.stringify(report))
      if (tag === 'phone') {
        await page.getByText('Try sample').click()
        await page.locator('.photo-summary').first().waitFor()
        await page.screenshot({ path: 'screens/checkup.png' })
      }
    } finally {
      await b.close()
    }
  }
})().catch(e => {
  console.error(e)
  process.exitCode = 1
})
