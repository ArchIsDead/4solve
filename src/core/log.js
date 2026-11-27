const KEY = '4s-log'
let chain = Promise.resolve()

export const log = (l, m) =>
  (chain = chain
    .then(async () => {
      const a = (await chrome.storage.local.get(KEY))[KEY] || []
      a.push({ t: Date.now(), l, m: String(m).slice(0, 300) })
      await chrome.storage.local.set({ [KEY]: a.slice(-200) })
    })
    .catch(() => {}))

export const logs = async () => (await chrome.storage.local.get(KEY))[KEY] || []
export const logClear = () => chrome.storage.local.remove(KEY)
