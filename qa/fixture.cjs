// Create simple test images in the browser running the test. No native image library is required.
async function solidImage(page, color, width, height) {
  const png = await page.evaluate(
    ({ color, width, height }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = color
      ctx.fillRect(0, 0, width, height)
      return canvas.toDataURL('image/png').split(',')[1]
    },
    { color, width, height },
  )
  return { name: 'leaf.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }
}
module.exports = { solidImage }
