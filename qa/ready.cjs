// Headless Chromium defers decoding offscreen lazy images until they scroll
// into view. Screenshot readiness should depend only on the visible region.
async function visibleAssets(page) {
  await page.waitForFunction(
    () =>
      document.fonts.status === 'loaded' &&
      [...document.images].every(image => {
        const rect = image.getBoundingClientRect()
        const outside =
          !rect.height ||
          !rect.width ||
          rect.bottom <= 0 ||
          rect.top >= innerHeight ||
          rect.left >= innerWidth ||
          rect.right <= 0
        return outside || (image.complete && image.naturalWidth > 0)
      }),
    null,
    { timeout: 15000 },
  )
}

module.exports = { visibleAssets }
