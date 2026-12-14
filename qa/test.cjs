const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { preview } = require('./server.cjs')
async function run() {
  process.chdir(__dirname)
  if (!fs.existsSync(path.resolve('../app/dist/index.html')))
    throw new Error('Run npm --prefix app run build from the repository root before browser tests.')
  for (const dir of ['screens', 'reports']) fs.mkdirSync(dir, { recursive: true })
  const tests = process.argv.includes('--screens')
    ? [['capture.cjs'], ['preview.cjs', 'webkit', '320', '390', '1280']]
    : [
        ['vision-engine.cjs'],
        ['photo-flow.cjs', 'webkit', 'phone'],
        ['photo-flow.cjs', 'chromium', 'desktop'],
        ['accuracy.cjs', 'webkit'],
        ['accuracy.cjs', 'chromium'],
        ['flow.cjs', 'webkit', 'phone'],
        ['flow.cjs', 'chromium', 'desktop'],
        ['resume.cjs'],
        ['offline.cjs'],
      ]
  const failures = []
  const server = await preview()
  try {
    for (const args of tests) {
      try {
        await new Promise((resolve, reject) => {
          const child = spawn(process.execPath, args, {
            stdio: 'inherit',
            env: { ...process.env, SPRIG_URL: server.address },
          })
          child.on('error', reject)
          child.on('exit', (code, signal) =>
            code === 0 ? resolve() : reject(new Error(args.join(' ') + ' exited with ' + (signal || code))),
          )
        })
      } catch (error) {
        console.error(error.message)
        failures.push(args.join(' '))
      }
    }
    if (failures.length) throw new Error('Checks failed: ' + failures.join(', '))
  } finally {
    await server.stop()
  }
}
run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
