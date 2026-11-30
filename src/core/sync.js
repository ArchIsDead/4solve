import { tree, pull, blobSha } from './update.js'

const open = () =>
  new Promise((ok, no) => {
    const r = indexedDB.open('4s-fs', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('h')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
  })

const tx = async (mode, fn) => {
  const db = await open()
  return new Promise((ok, no) => {
    const t = db.transaction('h', mode)
    const q = fn(t.objectStore('h'))
    t.oncomplete = () => ok(q?.result)
    t.onerror = () => no(t.error)
  })
}

export const saved = () => tx('readonly', s => s.get('dir'))
export const keep = h => tx('readwrite', s => s.put(h, 'dir'))

const walk = async (dir, parts, create) => {
  for (const p of parts) dir = await dir.getDirectoryHandle(p, { create })
  return dir
}

const read = async (root, path) => {
  const parts = path.split('/')
  const name = parts.pop()
  try {
    const d = await walk(root, parts, false)
    return new Uint8Array(await (await (await d.getFileHandle(name)).getFile()).arrayBuffer())
  } catch {
    return null
  }
}

const write = async (root, path, bytes) => {
  const parts = path.split('/')
  const name = parts.pop()
  const d = await walk(root, parts, true)
  const w = await (await d.getFileHandle(name, { create: true })).createWritable()
  await w.write(bytes)
  await w.close()
}

export const verify = async root => {
  const b = await read(root, 'manifest.json')
  if (!b) throw new Error('manifest.json is not in that folder')
  const m = JSON.parse(new TextDecoder().decode(b))
  if (m.name !== '4Solve') throw new Error('that folder is not the 4Solve extension folder')
  return m
}

export const ready = async (h, ask) => {
  const o = { mode: 'readwrite' }
  if ((await h.queryPermission(o)) === 'granted') return true
  return ask && (await h.requestPermission(o)) === 'granted'
}

export const plan = async root => {
  const todo = []
  for (const f of await tree()) {
    const cur = await read(root, f.path)
    if (!cur || (await blobSha(cur)) !== f.sha) todo.push({ ...f, add: !cur })
  }
  return todo
}

export const apply = async (root, todo, note = () => {}) => {
  const order = [...todo.filter(f => f.path !== 'manifest.json'), ...todo.filter(f => f.path === 'manifest.json')]
  let n = 0
  for (const f of order) {
    const b = await pull(f.path)
    if ((await blobSha(b)) !== f.sha) throw new Error(`${f.path} changed while downloading, try again in a minute`)
    await write(root, f.path, b)
    note(++n, order.length, f.path)
  }
}

export const autosync = async () => {
  const h = await saved()
  if (!h || !(await ready(h, false))) return 0
  await verify(h)
  const todo = await plan(h)
  if (!todo.length) return 0
  await apply(h, todo)
  return todo.length
}
