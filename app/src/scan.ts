import { describePhoto, qualityCheck, type PictureResult, type Scores } from './vision.ts'
import { compress } from './photo.ts'

export type PhotoStep = 'opening' | 'loading' | 'examining' | 'mapping'
type Progress = (step: PhotoStep) => void
type Model = { infer: (pixels: Float32Array, progress: Progress) => Promise<Scores> }
let driver: Worker | undefined
let disposeLater: ReturnType<typeof setTimeout> | undefined
let direct: Promise<Model> | undefined
let serial = 0
function localDriver() {
  if (!direct)
    direct = new Promise<Model>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = './vision/reader.js'
      script.onload = () => resolve((window as unknown as { SprigVision: Model }).SprigVision)
      script.onerror = () => {
        direct = undefined
        reject(new Error('Photo tools are unavailable.'))
      }
      document.head.appendChild(script)
    })
  return direct
}
async function recognize(data: Float32Array, progress: Progress, signal: AbortSignal): Promise<Scores> {
  if (location.protocol === 'file:' || typeof Worker === 'undefined')
    return (await localDriver()).infer(data, progress)
  if (disposeLater) clearTimeout(disposeLater)
  try {
    driver ??= new Worker(new URL('./vision/reader.js', document.baseURI), { name: 'Sprig photo check' })
  } catch {
    return (await localDriver()).infer(data, progress)
  }
  const worker = driver
  const id = ++serial
  return new Promise((resolve, reject) => {
    const close = () => {
      worker.removeEventListener('message', message)
      worker.removeEventListener('error', failure)
      signal.removeEventListener('abort', abort)
      clearTimeout(timer)
      if (worker === driver) {
        clearTimeout(disposeLater)
        disposeLater = setTimeout(() => {
          if (driver === worker) {
            worker.terminate()
            driver = undefined
          }
        }, 60000)
      }
    }
    const stop = () => {
      close()
      worker.terminate()
      if (driver === worker) driver = undefined
    }
    function abort() {
      stop()
      reject(new DOMException('Photo check cancelled', 'AbortError'))
    }
    function failure(e: ErrorEvent) {
      e.preventDefault()
      stop()
      void localDriver()
        .then(x => x.infer(data, progress))
        .then(resolve, reject)
    }
    function message(e: MessageEvent) {
      if (e.data.id !== id) return
      if (e.data.step) {
        progress(e.data.step)
        return
      }
      if (e.data.result) {
        close()
        resolve(e.data.result)
      } else {
        stop()
        reject(new Error(e.data.error))
      }
    }
    const timer = setTimeout(() => {
      stop()
      reject(new Error('Loading took too long.'))
    }, 90_000)
    worker.addEventListener('message', message)
    worker.addEventListener('error', failure)
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) abort()
    else worker.postMessage({ id, data })
  })
}
function loadPhoto(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('This photo couldn’t open. Try a JPEG or a screenshot.'))
    img.src = src
  })
}
function resized(image: HTMLImageElement, side: number, scale = { w: 1, h: 1 }) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Please try a smaller photo.')
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = 'rgb(124,116,104)'
  ctx.fillRect(0, 0, side, side)
  const w = side * scale.w,
    h = side * scale.h
  ctx.drawImage(image, (side - w) / 2, (side - h) / 2, w, h)
  const pixels = ctx.getImageData(0, 0, side, side).data
  canvas.width = canvas.height = 1
  return pixels
}
export async function preparePhoto(source: File | string) {
  if (typeof source !== 'string') return compress(source)
  if (source.startsWith('data:image/jpeg;base64,')) return source
  // The app's sample uses the identical JPEG pipeline as a camera photo.
  if (source !== 'sample') throw new Error('Choose a saved plant photo.')
  if (location.protocol === 'file:') {
    const saved = (window as unknown as { sprigSample?: string }).sprigSample
    if (saved) {
      const raw = atob(saved)
      const bytes = Uint8Array.from(raw, c => c.charCodeAt(0))
      return compress(new File([bytes], 'monstera.webp', { type: 'image/webp' }))
    }
    throw new Error('The example couldn’t be opened.')
  }
  const res = await fetch('./assets/sample-monstera.webp', { credentials: 'same-origin' })
  if (!res.ok || res.redirected) throw new Error('The example couldn’t be opened.')
  return compress(new File([await res.blob()], 'monstera.webp', { type: 'image/webp' }))
}
function modelInput(image: HTMLImageElement, scale: { w: number; h: number }) {
  const input = resized(image, 224, scale)
  const count = 224 * 224
  const data = new Float32Array(3 * count)
  for (let i = 0; i < count; i++) {
    data[i] = (input[i * 4] / 255 - 0.485) / 0.229
    data[i + count] = (input[i * 4 + 1] / 255 - 0.456) / 0.224
    data[i + 2 * count] = (input[i * 4 + 2] / 255 - 0.406) / 0.225
  }
  return data
}
export async function analyzePhoto(
  photo: string,
  progress: Progress,
  signal: AbortSignal,
): Promise<PictureResult> {
  const image = await loadPhoto(photo)
  if (Math.min(image.naturalWidth, image.naturalHeight) < 120) return { ok: false, reason: 'small' }
  const pixels = resized(image, 320)
  const issue = qualityCheck(pixels)
  if (issue) return { ok: false, reason: issue }
  if (signal.aborted) throw new DOMException('Cancelled', 'AbortError')
  if (
    typeof WebAssembly === 'undefined' ||
    !WebAssembly.validate(
      new Uint8Array([
        0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 10, 30, 1, 28, 0, 65, 0, 253, 15, 253, 12,
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 253, 186, 1, 26, 11,
      ]),
    )
  )
    throw new Error(
      'Photo checks need Safari on iOS 16.4 or later, or a browser with WebAssembly SIMD support.',
    )
  progress('loading')
  const scale = Math.max(image.naturalWidth, image.naturalHeight)
  const frame = { w: image.naturalWidth / scale, h: image.naturalHeight / scale }
  const detail = 0.875 * Math.min(frame.w, frame.h)
  const scores = await recognize(modelInput(image, frame), progress, signal)
  if (signal.aborted) throw new DOMException('Cancelled', 'AbortError')
  const crop = await recognize(
    modelInput(image, { w: frame.w / detail, h: frame.h / detail }),
    progress,
    signal,
  )
  if (signal.aborted) throw new DOMException('Cancelled', 'AbortError')
  progress('mapping')
  return describePhoto(pixels, scores, frame, crop)
}
