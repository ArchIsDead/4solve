import { DEFAULTS, PROFILE, SITE } from './defaults.js'
import { hostMatches } from './match.js'

const KEY = '4s'
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v)

export const merge = (d, s) => {
  const o = {}
  for (const k in d) o[k] = plain(d[k]) ? merge(d[k], plain(s) ? s[k] : undefined) : plain(s) && s[k] !== undefined ? s[k] : d[k]
  if (plain(s)) for (const k in s) if (!(k in o)) o[k] = s[k]
  return o
}

export const normalize = raw => {
  const s = merge(DEFAULTS, raw)
  for (const id in s.ai.profiles) s.ai.profiles[id] = merge(PROFILE, s.ai.profiles[id])
  for (const id in s.sites) s.sites[id] = merge(SITE, s.sites[id])
  return structuredClone(s)
}

export const load = async () => normalize((await chrome.storage.local.get(KEY))[KEY])
export const save = s => chrome.storage.local.set({ [KEY]: s })

export const getPath = (o, p) => p.split('.').reduce((t, k) => t?.[k], o)
export const setPath = (o, p, v) => {
  const k = p.split('.')
  const last = k.pop()
  k.reduce((n, x) => (n[x] ??= {}), o)[last] = v
}

export const extraHosts = s => Object.fromEntries(Object.entries(s.sites).map(([id, v]) => [id, v.hosts || []]))

export const isOn = (s, p, host) => {
  const site = merge(SITE, s.sites[p.id])
  return s.global.on && site.on && (!host || !site.off.some(h => hostMatches(host, h)))
}

export const effective = (s, p) => {
  const site = merge(SITE, s.sites[p.id])
  const id = s.ai.profiles[site.profile] ? site.profile : s.ai.active
  return {
    site,
    profile: s.ai.profiles[id] || s.ai.profiles.default,
    mode: site.mode || s.global.mode,
    batch: site.batch || s.global.batch,
    chunk: s.global.chunk,
    auto: site.auto ? site.auto === 'on' : s.global.auto,
    response: s.response,
    types: p.types.filter(k => site.types[k] !== false)
  }
}
