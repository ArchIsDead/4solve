import { load, effective, extraHosts } from './store.js'
import { providers } from './registry.js'
import { forUrl, hash } from './match.js'
import { system, user } from './prompt.js'
import { call } from './ai.js'
import { parse } from './parse.js'
import { loadMedia } from './media.js'
import { cacheGet, cachePut } from './cache.js'
import { log } from './log.js'

const ready = p => {
  if (!p.url && p.format !== 'anthropic' && p.format !== 'gemini') throw new Error('ai url is empty')
  if (!p.model && p.format !== 'custom') throw new Error('ai model is empty')
}

export const solve = async ({ href, questions }) => {
  const [s, list] = await Promise.all([load(), providers()])
  const p = forUrl(list, href, extraHosts(s))
  if (!p) throw new Error('no provider for this page')
  const e = effective(s, p)
  const pr = e.profile
  ready(pr)
  const lack = (p.needs || []).filter(n => !pr.caps[n])
  if (lack.length) throw new Error(`${p.name} needs ${lack.join(' and ')} support in the AI profile`)
  const keys = Object.fromEntries(questions.map(q => [q.id, hash(p.id + q.kind + q.text + q.options.join('|'))]))
  const plain = q => !q.media.length
  const hits = s.global.cache ? await cacheGet(Object.values(keys)) : {}
  const todo = questions.filter(q => !(plain(q) && hits[keys[q.id]]))
  const answers = {}
  for (const q of questions) if (plain(q) && hits[keys[q.id]]) answers[q.id] = hits[keys[q.id]]
  const notes = []
  if (todo.length) {
    const media = []
    const labels = {}
    for (const q of todo) {
      labels[q.id] = []
      for (const m of q.media) {
        const label = `${q.id} ${m.type} ${labels[q.id].length + 1}`
        try {
          media.push({ ...(await loadMedia(m, pr.maxMb)), type: m.type, label })
          labels[q.id].push(label)
        } catch (err) {
          if ((p.needs || []).includes(m.type)) throw new Error(`${label}: ${err.message}`)
          notes.push(`${label}: ${err.message}`)
        }
      }
    }
    const sys = system({
      provider: p,
      kinds: [...new Set(todo.map(q => q.kind))],
      response: e.response,
      profile: pr,
      site: e.site,
      media: media.length > 0
    })
    const got = parse(await call(pr, sys, user(todo, labels), media), todo)
    Object.assign(answers, got)
    if (s.global.cache) await cachePut(Object.fromEntries(todo.filter(q => plain(q) && got[q.id]).map(q => [keys[q.id], got[q.id]])))
  }
  log('info', `${p.id} asked ${todo.length} cached ${questions.length - todo.length} answered ${Object.keys(answers).length}`)
  return { ok: true, answers, notes }
}

export const probe = async id => {
  const s = await load()
  const pr = s.ai.profiles[id] || s.ai.profiles.default
  ready(pr)
  const qs = [{ id: 't', kind: 'single', text: 'Pick the second option.', options: ['a', 'b', 'c'] }]
  const t0 = Date.now()
  const out = await call(pr, 'Reply with one JSON object only: {"answers":[{"id":"t","choice":[2]}]}', user(qs), [])
  const got = parse(out, qs)
  return { ok: true, ms: Date.now() - t0, text: got.t ? `reply parsed, picked option ${got.t.choice[0] + 1}` : `reply not parsed: ${out.slice(0, 120)}` }
}
