// This bundle is a classic worker on the web and a lazy script inside the
// app's file-backed WKWebView. Only model files are fetched. All pixels stay local.
import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'

type Progress = (step: 'loading' | 'examining') => void
let model: Promise<InferenceSession> | undefined
let lastUse: number | undefined
const nativeKit = () => location.protocol === 'file:'
async function readBytes(name: string) {
  if (nativeKit()) {
    // The iPhone bundle splits the two binary resources into small classic
    // scripts. That avoids cross-origin requests from an opaque file: origin.
    const host = window as Window & { sprigPart?: (len: number, start: number, b64: string) => void }
    return new Promise<Uint8Array>((resolve, reject) => {
      let out: Uint8Array | undefined
      let filled = 0
      host.sprigPart = (length, start, b64) => {
        if (!out) out = new Uint8Array(length)
        const chunk = atob(b64)
        for (let i = 0; i < chunk.length; i++) out[start + i] = chunk.charCodeAt(i)
        filled += chunk.length
      }
      const script = document.createElement('script')
      const end = () => {
        delete host.sprigPart
        script.remove()
        if (out && filled === out.length) resolve(out)
        else reject(new Error('Could not read the bundled plant model.'))
      }
      script.onload = end
      script.onerror = end
      script.src = './vision/' + name + '.js'
      document.head.appendChild(script)
    })
  }
  const base = typeof document === 'undefined' ? location.href : new URL('./vision/', document.baseURI).href
  const res = await fetch(new URL(name, base), { credentials: 'same-origin' })
  if (!res.ok || res.redirected || res.headers.get('content-type')?.includes('text/html'))
    throw new Error('Unable to load photo tools')
  return new Uint8Array(await res.arrayBuffer())
}
async function load() {
  env.wasm.numThreads = 1
  env.wasm.proxy = false
  env.logLevel = 'error'
  let bytes: Uint8Array
  if (nativeKit()) {
    env.wasm.wasmBinary = await readBytes('engine.wasm')
    bytes = await readBytes('sprig.onnx')
  } else {
    const [wasm, network] = await Promise.all([readBytes('engine.wasm'), readBytes('sprig.onnx')])
    env.wasm.wasmBinary = wasm
    bytes = network
  }
  const session = await InferenceSession.create(bytes, {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
    executionMode: 'sequential',
  })
  env.wasm.wasmBinary = undefined
  return session
}
export async function infer(data: Float32Array, progress: Progress) {
  if (!model) {
    progress('loading')
    model = load()
  }
  if (lastUse) clearTimeout(lastUse)
  try {
    const session = await model
    progress('examining')
    const input = new Tensor('float32', data, [1, 3, 224, 224])
    const result = await session.run({ pixel_values: input })
    const values = {
      logits: new Float32Array(result.logits.data as Float32Array),
      scene: new Float32Array(result.scene.data as Float32Array),
      damage: new Float32Array(result.damage.data as Float32Array),
      ...(result.ranking
        ? {
            ranking: new Float32Array(result.ranking.data as Float32Array),
            similarity: new Float32Array(result.similarity.data as Float32Array),
            neighbors: new Float32Array(result.neighbors.data as Float32Array),
          }
        : {}),
    }
    input.dispose()
    for (const tensor of Object.values(result)) tensor.dispose()
    if (nativeKit() || typeof document !== 'undefined')
      lastUse = globalThis.setTimeout(() => {
        model = undefined
        void session.release()
      }, 90_000) as unknown as number
    return values
  } catch (error) {
    model = undefined
    throw error
  }
}
if (typeof document === 'undefined') {
  const api = globalThis as unknown as {
    onmessage: (e: MessageEvent) => void
    postMessage: (m: unknown, transfer?: ArrayBufferLike[]) => void
  }
  api.onmessage = async e => {
    const { data, id } = e.data
    try {
      const result = await infer(data, step => api.postMessage({ id, step }))
      api.postMessage(
        { id, result },
        Object.values(result).map(x => x.buffer),
      )
    } catch (e) {
      api.postMessage({ id, error: e instanceof Error ? e.message : 'The plant model did not load.' })
    }
  }
}
