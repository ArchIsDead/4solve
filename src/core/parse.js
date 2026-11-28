const CHOICE = new Set(['single', 'multi', 'dropdown', 'scale', 'order'])

const grab = raw => {
  const s = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```(?:json)?/gi, '')
  const spans = [['{', '}'], ['[', ']']]
    .map(([a, b]) => [s.indexOf(a), s.lastIndexOf(b)])
    .filter(([a, b]) => a >= 0 && b > a)
    .sort((x, y) => x[0] - y[0])
  for (const [a, b] of spans) {
    try {
      return JSON.parse(s.slice(a, b + 1))
    } catch {
      continue
    }
  }
  throw new Error('reply has no valid json')
}

const picks = (q, v) => {
  const out = []
  for (const x of [].concat(v ?? [])) {
    const s = String(x).trim()
    const i = /^\d+$/.test(s) ? Number(s) - 1 : q.options.findIndex(o => o.trim().toLowerCase() === s.toLowerCase())
    if (Number.isInteger(i) && i >= 0 && i < q.options.length && !out.includes(i)) out.push(i)
  }
  return out
}

const unit = v => {
  const n = Number(v)
  if (!Number.isFinite(n)) return NaN
  return Math.min(1, Math.max(0, n > 1 && n <= 100 ? n / 100 : n))
}

const shape = (q, a) => {
  const why = typeof a.why === 'string' ? a.why : ''
  if (q.kind === 'point') {
    const [x, y] = Array.isArray(a.point) ? a.point.map(unit) : [unit(a.x), unit(a.y)]
    return Number.isFinite(x) && Number.isFinite(y) ? { point: [x, y], text: String(a.text ?? ''), why } : null
  }
  if (CHOICE.has(q.kind)) {
    let c = picks(q, a.choice ?? a.answer ?? a.text)
    if (q.kind !== 'multi' && q.kind !== 'order') c = c.slice(0, 1)
    return c.length ? { choice: c, why } : null
  }
  const t = String(a.text ?? a.answer ?? '').trim()
  return t ? { text: t, why } : null
}

export const parse = (raw, questions) => {
  const data = grab(raw)
  const list = Array.isArray(data) ? data : data.answers || data.data || []
  const out = {}
  for (const a of list) {
    const q = questions.find(x => x.id === String(a?.id))
    const r = q && shape(q, a)
    if (r) out[q.id] = r
  }
  return out
}
