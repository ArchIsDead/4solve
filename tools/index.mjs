import { readdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const json = async p => JSON.parse(await readFile(new URL(p, root), 'utf8'))

export const build = async () => {
  const dirs = (await readdir(new URL('providers/', root), { withFileTypes: true }))
    .filter(d => d.isDirectory() && !d.name.startsWith('_'))
    .map(d => d.name)
    .sort()
  const list = []
  for (const id of dirs) {
    const { samples, ...rest } = await json(`providers/${id}/provider.json`)
    list.push({ ...rest, id })
  }
  const hosts = [...new Set(list.flatMap(p => p.hosts))].sort()
  const match = hosts.flatMap(h => [`*://${h}/*`, `*://*.${h}/*`])
  const manifest = await json('manifest.json')
  manifest.host_permissions = match
  manifest.web_accessible_resources = [{ resources: ['src/*', 'providers/*'], matches: ['<all_urls>'], use_dynamic_url: true }]
  return { list, manifest }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { list, manifest } = await build()
  await writeFile(new URL('providers/index.json', root), JSON.stringify(list, null, 2) + '\n')
  await writeFile(new URL('manifest.json', root), JSON.stringify(manifest, null, 2) + '\n')
  console.log(`${list.length} providers indexed`)
}
