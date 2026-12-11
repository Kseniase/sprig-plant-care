import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { cp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const out = resolve('dist')
await rm(out, { recursive: true, force: true })
await cp('public', out, { recursive: true })
await cp('../NOTICE', 'dist/licenses/NOTICE.txt')
for (const [pkg, name] of [
  ['fraunces', 'display'],
  ['dm-sans', 'sans'],
]) {
  const root = 'node_modules/@fontsource-variable/' + pkg + '/'
  await cp(root + 'files/' + pkg + '-latin-standard-normal.woff2', 'dist/assets/' + name + '.woff2')
  await cp(root + 'LICENSE', 'dist/licenses/' + pkg + '.txt')
}
for (const pkg of ['lucide-react', 'react', 'react-dom', 'scheduler']) {
  await cp('node_modules/' + pkg + '/LICENSE', 'dist/licenses/' + pkg + '.txt')
}
await cp('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'dist/vision/engine.wasm')
// Inline the WebAssembly loader so the same code works in native WKWebView
// with no module network requests. Bytes are supplied to env.wasm.wasmBinary.
await build({
  entryPoints: ['src/runtime.ts'],
  outfile: 'dist/vision/reader.js',
  target: ['safari16', 'chrome105'],
  bundle: true,
  format: 'iife',
  globalName: 'SprigVision',
  minify: true,
  legalComments: 'eof',
  platform: 'browser',
  define: { 'import.meta.url': 'globalThis.location.href', process: 'undefined' },
  external: ['module', 'fs', 'path', 'url', 'worker_threads', 'os', 'crypto', 'node:*'],
  plugins: [
    {
      name: 'local-wasm',
      setup(b) {
        // We always use one WebAssembly thread. Drop the Node-only pthread
        // auto-start tail so a classic Safari worker has no top-level await.
        b.onLoad({ filter: /ort-wasm-simd-threaded\.mjs$/ }, async ({ path }) => {
          const input = await readFile(path, 'utf8')
          const contents = input.split('var isPthread = globalThis.self')[0]
          return { contents, loader: 'js', resolveDir: dirname(path) }
        })
        b.onLoad({ filter: /ort\.wasm\.bundle\.min\.mjs$/ }, async ({ path }) => {
          const input = await readFile(path, 'utf8')
          const contents = input.replace(
            /import\(\/\*webpackIgnore:true\*\/\w+\)/g,
            "import('./ort-wasm-simd-threaded.mjs')",
          )
          if (contents === input) throw new Error('Verify WASM loader integration for the installed runtime')
          return { contents, loader: 'js', resolveDir: dirname(path) }
        })
      },
    },
  ],
})
await build({
  entryPoints: ['src/main.tsx'],
  outfile: 'dist/sprig.js',
  bundle: true,
  external: ['*.woff2'],
  target: ['safari16', 'chrome105'],
  jsx: 'automatic',
  minify: true,
  format: 'iife',
  legalComments: 'eof',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const files = (await readdir(out, { recursive: true, withFileTypes: true }))
  .filter(x => x.isFile())
  .map(x => resolve(x.parentPath, x.name).slice(out.length + 1))
  .sort()
const workerSource = await readFile('src/worker.js', 'utf8')
const h = createHash('sha256').update(workerSource)
const kit = createHash('sha256')
for (const f of ['vision/engine.wasm', 'vision/sprig.onnx']) kit.update(await readFile('dist/' + f))
for (const f of files) h.update(f).update(await readFile('dist/' + f))
const version = h.digest('hex').slice(0, 14)
const offline = files.filter(f => !f.startsWith('licenses/') && !f.includes('1024')).map(f => './' + f)
const worker = workerSource
  .replace('__MODEL__', kit.digest('hex').slice(0, 14))
  .replace('__VERSION__', version)
  .replace('__FILES__', JSON.stringify(offline))
await writeFile('dist/sw.js', worker)
console.log('Sprig ' + version + ' · ' + offline.length + ' offline files')
