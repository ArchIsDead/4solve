export const hostMatches = (host, rule) => host === rule || host.endsWith('.' + rule)

const hit = (list, s) => (list || []).some(r => new RegExp(r).test(s))

export const forUrl = (list, href) => {
  let u
  try {
    u = new URL(href)
  } catch {
    return null
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  const at = u.hostname + u.pathname
  return list.find(p => p.hosts.some(h => hostMatches(u.hostname, h)) && (!p.paths?.length || hit(p.paths, at)) && !hit(p.exclude, at)) || null
}

export const hash = str => {
  let a = 0x811c9dc5
  let b = 5381
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i)
    a = Math.imul(a ^ c, 16777619) >>> 0
    b = (Math.imul(b, 33) ^ c) >>> 0
  }
  return a.toString(36) + b.toString(36) + str.length.toString(36)
}
