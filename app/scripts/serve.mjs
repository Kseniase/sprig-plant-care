import http from 'node:http'
import fs from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
const dir = fileURLToPath(new URL('../dist', import.meta.url))
const mime = {
  '.wasm': 'application/wasm',
  '.onnx': 'application/octet-stream',
  '.js': 'text/javascript',
  '.html': 'text/html;charset=utf-8',
  '.css': 'text/css',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.txt': 'text/plain',
}
const port = Number(process.env.PORT || 4397)
const server = http.createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const f = resolve(dir, '.' + path + (path.endsWith('/') ? 'index.html' : ''))
    if (!f.startsWith(dir + sep)) throw new Error()
    const data = await fs.readFile(f)
    res.writeHead(200, {
      'Content-Type': mime[extname(f)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    })
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end('Missing file')
  }
})
server.listen(port, '127.0.0.1', () => console.log('Local: http://127.0.0.1:' + server.address().port + '/'))
