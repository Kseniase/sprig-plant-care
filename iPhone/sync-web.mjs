// Package the same release for a file-backed WKWebView, without a network server.
import { readFile, writeFile, cp, mkdir, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
const root = fileURLToPath(new URL('../app/dist/', import.meta.url))
const dest = fileURLToPath(new URL('./Sprig/Garden/', import.meta.url))
await mkdir(dest, { recursive: true })
await cp(root, dest, { recursive: true, filter: f => !f.endsWith('.wasm') && !f.endsWith('.onnx') })
let css = await readFile(join(root, 'sprig.css'), 'utf8')
for (const font of ['sans', 'display']) {
  const f = './assets/' + font + '.woff2'
  const bytes = await readFile(join(root, f))
  css = css.replaceAll(f, 'data:font/woff2;base64,' + bytes.toString('base64'))
}
// A file: page cannot rely on fetch() access to sibling files in WKWebView.
// Load each raw asset with a classic script only when inference is requested.
for (const name of ['sprig.onnx', 'engine.wasm']) {
  const file = join('vision', name)
  const bytes = await readFile(join(root, file))
  const parts = []
  const size = 3 * 65536
  for (let start = 0; start < bytes.length; start += size) {
    const data = bytes.subarray(start, start + size).toString('base64')
    parts.push('window.sprigPart(' + bytes.length + ',' + start + ',"' + data + '");')
  }
  await writeFile(join(dest, file + '.js'), parts.join('\n'))
  await rm(join(dest, file), { force: true })
}
const example = await readFile(join(root, 'assets/sample-monstera.webp'))
const html = (await readFile(join(root, 'index.html'), 'utf8'))
  .replace(/^.*<link rel="(preload|manifest)".*$/gm, '')
  .replace(
    '<script defer src="./sprig.js">',
    '<script>window.sprigSample="' + example.toString('base64') + '"</script><script defer src="./sprig.js">',
  )
await writeFile(join(dest, 'sprig.css'), css)
await writeFile(join(dest, 'index.html'), html)
console.log('Bundled local fonts, recognition model and photo tools for WKWebView')
