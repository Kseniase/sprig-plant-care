export async function compress(file: File): Promise<string> {
  if (!file.size || file.size > 45 * 1024 * 1024) throw new Error('Choose a photo smaller than 45 MB.')
  if (file.type && (!file.type.startsWith('image/') || /svg/.test(file.type)))
    throw new Error('Choose a camera photo or a JPEG, PNG or WebP image.')
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('This photo couldn’t open. Try a JPEG or a screenshot.'))
      img.src = url
    })
    const factor = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * factor))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * factor))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Reopen Sprig and try a smaller photo.')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const encoded = canvas.toDataURL('image/jpeg', 0.81)
    canvas.width = canvas.height = 1
    if (!encoded.startsWith('data:image/jpeg;base64,')) throw new Error('Please try a smaller photo.')
    return encoded
  } finally {
    URL.revokeObjectURL(url)
  }
}
