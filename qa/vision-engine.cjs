const { chromium, webkit } = require('playwright')
const assert = require('node:assert/strict')
const base = process.env.SPRIG_URL || 'http://127.0.0.1:4397/'
;(async () => {
  for (const engine of [webkit, chromium]) {
    const browser = await engine.launch({ headless: true })
    try {
      const page = await browser.newPage({ serviceWorkers: 'block' })
      page.on('console', e => {
        if (e.type() === 'error') console.log(e.text().slice(0, 300))
      })
      page.on('pageerror', e => console.log(e.message))
      await page.goto(base)
      const res = await page.evaluate(async () => {
        const pic = new Image()
        pic.src = './assets/sample-monstera.webp'
        await pic.decode()
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 224
        const ctx = canvas.getContext('2d')
        ctx.drawImage(pic, 0, 0, 224, 224)
        const rgba = ctx.getImageData(0, 0, 224, 224).data
        const size = 224 * 224
        const data = new Float32Array(3 * size)
        for (let i = 0; i < size; i++) {
          data[i] = (rgba[i * 4] / 255 - 0.485) / 0.229
          data[i + size] = (rgba[i * 4 + 1] / 255 - 0.456) / 0.224
          data[i + 2 * size] = (rgba[i * 4 + 2] / 255 - 0.406) / 0.225
        }
        const worker = new Worker('./vision/reader.js')
        const begin = performance.now()
        return new Promise((resolve, reject) => {
          const id = 1
          const timer = setTimeout(() => reject(new Error('Worker timed out')), 30000)
          worker.onerror = e => reject(new Error(e.message))
          worker.onmessage = e => {
            if (e.data.step) return
            clearTimeout(timer)
            worker.terminate()
            if (e.data.error) return reject(new Error(e.data.error))
            const { logits, scene, damage, ranking, similarity, neighbors } = e.data.result
            resolve({
              ms: Math.round(performance.now() - begin),
              winner: logits.indexOf(Math.max(...logits)),
              sizes: [
                logits.length,
                scene.length,
                damage.length,
                ranking.length,
                similarity.length,
                neighbors.length,
              ],
              valid: [ranking, similarity, neighbors].every(
                array => array.every(Number.isFinite) && array.some(v => v > 0),
              ),
              top: Math.max(...damage),
            })
          }
          worker.postMessage({ id, data })
        })
      })
      console.log(engine.name(), res)
      assert.equal(res.sizes.toString(), '110,38400,256,168,168,4943')
      assert(res.valid)
      assert([37, 84, 89].includes(res.winner))
      assert(res.top > 0.85)
    } finally {
      await browser.close()
    }
  }
})().catch(e => {
  console.error(e)
  process.exitCode = 1
})
