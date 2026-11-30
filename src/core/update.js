import { providers } from './registry.js'

const REPO = 'ArchIsDead/4solve'
const BRANCH = 'main'
const KEY = '4s-update'
const HOT = '4s-hot'
const RAW = p => `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${p}`

const num = v => String(v).replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0)

export const newer = (a, b) => {
  const x = num(a)
  const y = num(b)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0)
    if (d) return d > 0
  }
  return false
}

export const state = async () => (await chrome.storage.local.get(KEY))[KEY] || { checked: 0, found: null }

export const skip = p => p.startsWith('.github/') || p === '.gitignore'

export const tree = async () => {
  const r = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${BRANCH}?recursive=1`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })
  if (!r.ok) throw new Error(`github http ${r.status}`)
  const d = await r.json()
  if (d.truncated) throw new Error('repo tree is too large')
  return d.tree.filter(x => x.type === 'blob' && !skip(x.path)).map(x => ({ path: x.path, sha: x.sha, size: x.size }))
}

export const pull = async p => {
  const r = await fetch(RAW(p), { cache: 'no-store' })
  if (!r.ok) throw new Error(`${p} http ${r.status}`)
  return new Uint8Array(await r.arrayBuffer())
}

export const blobSha = async b => {
  const head = new TextEncoder().encode(`blob ${b.length}\0`)
  const all = new Uint8Array(head.length + b.length)
  all.set(head)
  all.set(b, head.length)
  const d = await crypto.subtle.digest('SHA-1', all)
  return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('')
}

export const hot = async list => {
  const out = {}
  for (const p of list) {
    try {
      const r = await fetch(RAW(`providers/${p.id}/hotfix.json`), { cache: 'no-store' })
      if (r.ok) out[p.id] = await r.json()
    } catch {
      continue
    }
  }
  await chrome.storage.local.set({ [HOT]: out })
  return out
}

export const hotFor = async id => ((await chrome.storage.local.get(HOT))[HOT] || {})[id]?.S || {}

export const check = async () => {
  const r = await fetch(RAW('manifest.json'), { cache: 'no-store' })
  if (!r.ok) throw new Error(`update check http ${r.status}`)
  const { version } = await r.json()
  const found = newer(version, chrome.runtime.getManifest().version) ? { version } : null
  await chrome.storage.local.set({ [KEY]: { checked: Date.now(), found } })
  await chrome.action.setBadgeText({ text: found ? 'NEW' : '' })
  await chrome.action.setBadgeBackgroundColor({ color: '#007acc' })
  await hot(await providers()).catch(() => {})
  return found
}
