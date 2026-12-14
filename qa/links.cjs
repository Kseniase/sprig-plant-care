// Check the university and extension pages used by the care engine.
const fs = require('node:fs/promises')
const { execFile } = require('node:child_process')
const run = require('node:util').promisify(execFile)
;(async () => {
  const { sources } = await import('../app/src/garden.ts')
  const { traits } = await import('../app/src/botany.ts')
  const unique = new Map()
  for (const [key, entry] of Object.entries(traits)) {
    if (!unique.has(entry.source)) unique.set(entry.source, [key, [entry.name, entry.latin, entry.source]])
  }
  const all = [...Object.entries(sources), ...unique.values()]
  const links = []
  for (let i = 0; i < all.length; i += 4) {
    links.push(
      ...(await Promise.all(
        all.slice(i, i + 4).map(async ([key, [name, school, url]]) => {
          try {
            const { stdout } = await run('curl', [
              '--retry',
              '1',
              '--max-time',
              '16',
              '--location',
              '--silent',
              '--show-error',
              '--output',
              '/dev/null',
              '--write-out',
              '%{http_code} %{url_effective}',
              url,
            ])
            return [key, stdout]
          } catch {
            return [key, 'Check failed']
          }
        }),
      )),
    )
  }
  await fs.mkdir('reports', { recursive: true })
  await fs.writeFile('reports/sources.json', JSON.stringify(sources, null, 2) + '\n')
  await fs.writeFile('reports/source-links.json', JSON.stringify(links, null, 2) + '\n')
  const failures = links.filter(([, url]) => !url.startsWith('200 '))
  console.log(links.length - failures.length, 'of', links.length, 'links valid', failures)
  if (failures.length) process.exitCode = 1
})().catch(e => {
  console.error(e)
  process.exitCode = 1
})
