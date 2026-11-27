const KEY = '4s-cache'
const MAX = 2000
let chain = Promise.resolve()

export const cacheGet = async keys => {
  const c = (await chrome.storage.local.get(KEY))[KEY] || {}
  return Object.fromEntries(keys.filter(k => c[k]).map(k => [k, c[k].a]))
}

export const cachePut = entries =>
  (chain = chain
    .then(async () => {
      const c = (await chrome.storage.local.get(KEY))[KEY] || {}
      const now = Date.now()
      for (const k in entries) c[k] = { a: entries[k], t: now }
      const ks = Object.keys(c)
      if (ks.length > MAX) ks.sort((a, b) => c[a].t - c[b].t).slice(0, ks.length - MAX).forEach(k => delete c[k])
      await chrome.storage.local.set({ [KEY]: c })
    })
    .catch(() => {}))

export const cacheClear = () => chrome.storage.local.remove(KEY)
