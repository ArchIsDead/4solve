const REPO = 'ArchIsDead/4solve'
const KEY = '4s-update'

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

export const check = async () => {
  const r = await fetch(`https://raw.githubusercontent.com/${REPO}/main/manifest.json`, { cache: 'no-store' })
  if (!r.ok) throw new Error(`update check http ${r.status}`)
  const { version } = await r.json()
  const found = newer(version, chrome.runtime.getManifest().version) ? { version, url: `https://github.com/${REPO}/releases/latest` } : null
  await chrome.storage.local.set({ [KEY]: { checked: Date.now(), found } })
  await chrome.action.setBadgeText({ text: found ? 'NEW' : '' })
  await chrome.action.setBadgeBackgroundColor({ color: '#007acc' })
  return found
}
