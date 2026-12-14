const { preview } = require('./server.cjs')
const path = require('node:path')
const fs = require('node:fs')
const { webkit, chromium } = require('playwright')
const assert = require('node:assert/strict')
async function test(kind) {
  const server = await preview()
  const origin = server.address
  const b = await kind.launch()
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const page = await c.newPage()
  page.setDefaultTimeout(16000)
  const status = async () =>
    console.log(
      kind.name(),
      await page.evaluate(async () => ({
        control: navigator.serviceWorker?.controller?.state,
        keys: await caches.keys(),
        cached: !!(await caches.match('./index.html')),
        body: (await caches.match('./index.html'))?.status,
      })),
    )
  const logs = []
  page.on('requestfailed', r => logs.push(['failed', r.url(), r.failure().errorText]))
  page.on('response', r => {
    if (r.request().resourceType() === 'document') logs.push([r.status(), r.url(), r.fromServiceWorker()])
  })
  try {
    await page.goto(origin)
    await page.getByText('Take photo', { exact: true }).waitFor()
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await status()
    await page.getByRole('button', { name: /Add your first plant/ }).click()
    await page.getByPlaceholder('e.g. Kitchen fern').fill('Offline fern')
    await page.getByText('Add plant', { exact: true }).click()
    await page.locator('.plant-summary').getByText('Offline fern', { exact: true }).waitFor()
    await page.reload()
    await page.locator('.plant-summary').getByText('Offline fern', { exact: true }).waitFor()
    await status()
    await server.stop()
    await assert.rejects(fetch(origin))
    console.log('Server offline')
    await page.reload()
    await page.locator('.plant-summary').getByText('Offline fern', { exact: true }).waitFor()
    await page.getByRole('button', { name: 'Photo check', exact: true }).click()
    await page
      .locator('input[capture]')
      .setInputFiles(path.resolve('../app/public/assets/sample-monstera.webp'))
    await page.locator('.photo-summary').waitFor()
    await page.locator('.photo-pin').first().waitFor()
    assert.match(await page.locator('.photo-summary').innerText(), /Yellow areas/)
    await page.locator('.identified').click()
    await page.locator('.match-row img').first().waitFor()
    await page.locator('.match-row').first().click()
    await page.getByRole('button', { name: 'Several leaves', exact: true }).click()
    await page.getByRole('button', { name: 'Dry', exact: true }).click()
    await page.getByText('The mix may be too dry', { exact: true }).waitFor()
    await page.getByRole('button', { name: 'Save care plan' }).click()
    await page.getByRole('button', { name: 'Save to journal' }).click()
    await page.locator('.plant-summary').getByText('Offline fern', { exact: true }).waitFor()
    const tab = await c.newPage()
    await tab.goto(origin, { timeout: 8000 })
    await tab.getByRole('button', { name: 'My plants' }).click()
    await tab.getByText('Offline fern', { exact: true }).click()
    await tab.getByText('The mix may be too dry', { exact: true }).waitFor()
    console.log(kind.name(), 'OFFLINE PASS', logs)
    fs.writeFileSync(
      'reports/' + kind.name() + '-offline.json',
      JSON.stringify(
        {
          serverStopped: true,
          loadedOffline: true,
          offlinePhotoRecognition: true,
          checkedAndSaved: true,
          reopened: true,
          logs,
        },
        null,
        2,
      ),
    )
  } catch (e) {
    console.error(kind.name(), e, logs)
    process.exitCode = 1
  } finally {
    await server.stop()
    await b.close()
  }
}
;(async () => {
  await test(webkit)
  await test(chromium)
})()
