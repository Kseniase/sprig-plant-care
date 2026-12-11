// Run a fresh preview on an OS-assigned loopback port. Never take over a user's running preview.
const { spawn } = require('node:child_process')
const path = require('node:path')
const { once } = require('node:events')
const readline = require('node:readline')
async function preview() {
  const child = spawn(process.execPath, ['scripts/serve.mjs'], {
    cwd: path.resolve(__dirname, '../app'),
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const lines = readline.createInterface({ input: child.stdout })
  const kill = () => {
    if (child.exitCode === null && !child.killed) child.kill('SIGTERM')
  }
  process.once('exit', kill)
  const address = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      kill()
      reject(new Error('Preview server did not start'))
    }, 12000)
    lines.once('line', line => {
      clearTimeout(timer)
      const found = line.match(/^Local: (http:\/\/127\.0\.0\.1:\d+\/)$/)
      if (found) resolve(found[1])
      else {
        kill()
        reject(new Error('Unexpected preview address'))
      }
    })
    child.once('error', err => {
      clearTimeout(timer)
      reject(err)
    })
    child.once('exit', () => {
      clearTimeout(timer)
      reject(new Error('Preview server stopped during startup'))
    })
  })
  return {
    address,
    async stop() {
      if (child.exitCode === null && child.signalCode === null) {
        const closed = once(child, 'exit')
        kill()
        await closed
      }
      process.removeListener('exit', kill)
      lines.close()
    },
  }
}
module.exports = { preview }
