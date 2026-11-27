export const BASE = {
  anthropic: 'https://api.anthropic.com/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta'
}

const OK = {
  openai: ['image', 'audio'],
  anthropic: ['image'],
  gemini: ['image', 'audio', 'video'],
  custom: ['image', 'audio', 'video']
}

const tail = (u, t) => (u.includes(t) ? u : u.replace(/\/+$/, '') + '/' + t)
const url = m => `data:${m.mime};base64,${m.b64}`
const json = (s, name) => {
  if (!s || !s.trim()) return {}
  try {
    return JSON.parse(s)
  } catch {
    throw new Error(`${name} is not valid json`)
  }
}

export const fill = (node, v) => {
  if (typeof node === 'string') {
    const m = node.match(/^\{\{(\w+)\}\}$/)
    if (m && m[1] in v) return v[m[1]]
    return node.replace(/\{\{(\w+)\}\}/g, (_, k) => v[k] ?? '')
  }
  if (Array.isArray(node)) return node.map(n => fill(n, v))
  if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, n]) => [k, fill(n, v)]))
  return node
}

const FORMATS = {
  openai: (p, system, text, media) => {
    const content = [{ type: 'text', text }]
    for (const m of media) {
      content.push({ type: 'text', text: `[${m.label}]` })
      content.push(
        m.type === 'audio'
          ? { type: 'input_audio', input_audio: { data: m.b64, format: m.mime.split('/')[1].replace('mpeg', 'mp3') } }
          : { type: 'image_url', image_url: { url: url(m) } }
      )
    }
    const body = {
      model: p.model,
      messages: [{ role: 'system', content: system }, { role: 'user', content }],
      temperature: p.temperature,
      max_tokens: p.maxTokens
    }
    if (p.json) body.response_format = { type: 'json_object' }
    if (p.effort) body.reasoning_effort = p.effort
    return { url: tail(p.url, 'chat/completions'), headers: { Authorization: `Bearer ${p.key}` }, body }
  },

  anthropic: (p, system, text, media) => {
    const content = [{ type: 'text', text }]
    for (const m of media) content.push({ type: 'text', text: `[${m.label}]` }, { type: 'image', source: { type: 'base64', media_type: m.mime, data: m.b64 } })
    const base = p.url || BASE.anthropic
    return {
      url: tail(/\/v\d/.test(base) ? base : base.replace(/\/+$/, '') + '/v1', 'messages'),
      headers: { 'x-api-key': p.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: { model: p.model, system, max_tokens: p.maxTokens, temperature: p.temperature, messages: [{ role: 'user', content }] }
    }
  },

  gemini: (p, system, text, media) => {
    const parts = [{ text }]
    for (const m of media) parts.push({ text: `[${m.label}]` }, { inlineData: { mimeType: m.mime, data: m.b64 } })
    const base = p.url || BASE.gemini
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts }],
      generationConfig: { temperature: p.temperature, maxOutputTokens: p.maxTokens }
    }
    if (p.json) body.generationConfig.responseMimeType = 'application/json'
    return {
      url: base.includes('generateContent') ? base : `${base.replace(/\/+$/, '')}/models/${p.model}:generateContent`,
      headers: { 'x-goog-api-key': p.key },
      body
    }
  },

  custom: (p, system, text, media) => {
    if (!p.body.trim()) throw new Error('custom format needs a body template')
    const v = {
      system,
      prompt: text,
      model: p.model,
      key: p.key,
      temperature: p.temperature,
      maxTokens: p.maxTokens,
      media: media.map(m => ({ label: m.label, type: m.type, mime: m.mime, data: m.b64, url: url(m) })),
      images: media.filter(m => m.type === 'image').map(url)
    }
    return { url: p.url, headers: fill(json(p.headers, 'headers'), v), body: fill(json(p.body, 'body'), v) }
  }
}

export const request = (p, system, text, media) => {
  const f = FORMATS[p.format]
  if (!f) throw new Error(`unknown format ${p.format}`)
  const r = f(p, system, text, media.filter(m => OK[p.format].includes(m.type)))
  const body = r.body
  for (const [k, v] of Object.entries(json(p.extra, 'extra'))) {
    if (v === null) delete body[k]
    else body[k] = v
  }
  return { url: r.url, headers: { 'Content-Type': 'application/json', ...r.headers, ...(p.format === 'custom' ? {} : json(p.headers, 'headers')) }, body }
}

const dig = (o, path) => path.split('.').reduce((t, k) => t?.[k], o)
const flat = v => (typeof v === 'string' ? v : Array.isArray(v) ? v.map(x => (typeof x === 'string' ? x : x?.text ?? '')).join('') : '')

export const read = (p, d) => {
  if (p.path) return flat(dig(d, p.path))
  if (p.format === 'anthropic') return (d.content || []).filter(c => c.type === 'text').map(c => c.text).join('')
  if (p.format === 'gemini') return (d.candidates?.[0]?.content?.parts || []).filter(x => !x.thought).map(x => x.text || '').join('')
  const c = d.choices?.[0]
  const t = flat(c?.message?.content) || flat(c?.text)
  if (t) return t
  for (const k of ['response', 'answer', 'text', 'result', 'content', 'output']) if (typeof d[k] === 'string' && d[k]) return d[k]
  return ''
}
