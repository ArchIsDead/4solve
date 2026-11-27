import { request, read } from './formats.js'

const sleep = ms => new Promise(r => setTimeout(r, ms))

export const call = async (profile, system, text, media) => {
  const r = request(profile, system, text, media)
  let last
  for (let i = 0; i <= profile.retries; i++) {
    try {
      const res = await fetch(r.url, {
        method: 'POST',
        headers: r.headers,
        body: JSON.stringify(r.body),
        signal: AbortSignal.timeout(Math.max(5, profile.timeout) * 1000)
      })
      const raw = await res.text()
      if (!res.ok) throw new Error(`http ${res.status} ${raw.slice(0, 200).replace(/\s+/g, ' ')}`)
      const out = read(profile, JSON.parse(raw))
      if (!out) throw new Error('empty reply')
      return out
    } catch (e) {
      last = e
      if (/^http 4\d\d/.test(e.message) && !e.message.startsWith('http 429')) break
      await sleep(600 * (i + 1))
    }
  }
  throw last
}
