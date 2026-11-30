import { overlay } from './overlay.js'
import { frames, inline } from '../kit/media.js'
import { chord } from '../kit/keys.js'

const ask = m => chrome.runtime.sendMessage(m)
const rand = (a, b) => a + Math.random() * Math.max(0, b - a)
const wait = ms => new Promise(r => setTimeout(r, ms))
const sig = qs => qs.map(q => q.kind + q.text + q.options.map(o => o.text).join('|')).join('~')
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '~' : s)

let st
let mod
let ui
let busy = false
let last = ''
let href = ''
let timer

const patch = (S, hot) => {
  for (const [k, v] of Object.entries(hot || {})) {
    const cur = S[k]
    if (Array.isArray(cur) ? Array.isArray(v) && v.every(x => typeof x === 'string') : typeof cur === 'string' && typeof v === 'string') S[k] = v
  }
}

const load = async (id, hot) => {
  const base = chrome.runtime.getURL(`providers/${id}/`)
  const sel = await import(base + 'selectors.js')
  patch(sel.S, hot)
  const [scan, apply] = await Promise.all([import(base + 'scan.js'), import(base + 'apply.js')])
  return { id, scan: scan.scan, apply: apply.apply, fingerprint: scan.fingerprint }
}

const refresh = async () => {
  href = location.href
  st = await ask({ type: 'state', href })
  if (!st?.provider || !st.on) {
    ui.unmount()
    mod = null
    return
  }
  if (mod?.id !== st.provider.id) mod = await load(st.provider.id, st.hot)
  ui.mount(st.overlay)
}

const prepare = async (q, caps) => {
  const items = []
  let skipped = 0
  for (const m of q.media) {
    try {
      const url = m.get ? await m.get() : m.url
      if (!url) skipped++
      else if (m.type === 'image' && caps.image) items.push({ type: 'image', url: await inline(url, caps.maxMb) })
      else if (m.type === 'audio' && caps.audio) items.push({ type: 'audio', url: await inline(url, caps.maxMb) })
      else if (m.type === 'video' && caps.video) items.push({ type: 'video', url: await inline(url, caps.maxMb) })
      else if (m.type === 'video' && caps.image && m.el) for (const u of await frames(m.el, caps.frames)) items.push({ type: 'image', url: u })
      else skipped++
    } catch (e) {
      if ((st.provider.needs || []).includes(m.type)) throw e
      skipped++
    }
  }
  return { items, skipped }
}

const line = (q, a, ok) => {
  const mark = ok === false ? '!' : '>'
  if (a.point) return `${q.id} ${mark} ${cut(a.text || 'click', 28)} ${a.point.map(n => n.toFixed(2)).join(' ')}`
  const v = a.choice ? a.choice.map(i => i + 1).join(',') + '  ' + cut(a.choice.map(i => q.options[i]?.text || '').join(' | '), 36) : cut(a.text, 48)
  return `${q.id} ${mark} ${v}`
}

const solve = async manual => {
  if (busy || !mod || !st?.on) return false
  const lack = (st.provider.needs || []).filter(n => !st.caps[n])
  if (lack.length) {
    ui.fail(`needs ${lack.join(' and ')} support in the AI profile`)
    return false
  }
  busy = true
  ui.busy('reading page')
  try {
    const found = mod.scan(document).filter(q => st.types.includes(q.kind) && (manual || !q.done))
    if (!found.length) {
      ui.done('nothing to solve')
      return false
    }
    found.forEach((q, i) => (q.id = 'q' + (i + 1)))
    let skipped = 0
    const send = []
    for (const q of found) {
      const m = await prepare(q, st.caps)
      skipped += m.skipped
      send.push({ id: q.id, kind: q.kind, text: q.text, options: q.options.map(o => o.text), media: m.items })
    }
    if (skipped && st.strict) throw new Error(`${skipped} media item(s) need a model with media support`)
    const size = st.batch === 'each' ? 1 : st.batch === 'chunk' ? Math.max(1, st.chunk) : send.length
    const groups = Math.ceil(send.length / size)
    const out = []
    for (let i = 0; i < send.length; i += size) {
      ui.busy(groups > 1 ? `asking ai ${i / size + 1}/${groups}` : 'asking ai')
      const r = await ask({ type: 'solve', href, questions: send.slice(i, i + size) })
      if (!r?.ok) throw new Error(r?.error || 'no reply from background')
      for (const q of found.slice(i, i + size)) {
        const a = r.answers[q.id]
        if (!a) {
          out.push(`${q.id} ! no answer`)
          continue
        }
        let ok = true
        if (st.mode === 'fill') {
          await wait(rand(st.delay[0], st.delay[1]))
          ok = await mod.apply(q, a)
        }
        out.push(line(q, a, ok))
      }
    }
    ui.finish((st.mode === 'fill' ? 'filled' : 'answers') + (skipped ? ` (${skipped} media skipped)` : ''), out)
    return true
  } catch (e) {
    ui.fail(e.message)
    ask({ type: 'log', level: 'error', text: e.message })
    return false
  } finally {
    busy = false
  }
}

const settle = async before => {
  let prev = ''
  for (let i = 0; i < 10; i++) {
    await wait(700)
    const now = await mod.fingerprint(document)
    if (now && now !== before && now === prev) return true
    prev = now
  }
  return false
}

const kick = async manual => {
  for (let n = 0; n < 200 && st?.on; n++) {
    const before = mod?.fingerprint ? await mod.fingerprint(document) : ''
    const ok = await solve(manual)
    if (!ok || !mod?.fingerprint || !st.auto || st.mode !== 'fill') return
    if (!(await settle(before))) return
    manual = false
  }
}

const watch = () => {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    try {
      if (location.href !== href) await refresh()
      if (!st?.on || !st.auto || busy || !mod || mod.fingerprint) return
      const qs = mod.scan(document).filter(q => st.types.includes(q.kind) && !q.done)
      const s = sig(qs)
      if (!qs.length || s === last) return
      last = s
      await wait(rand(st.delay[0], st.delay[1]))
      solve(false)
    } catch {
      return
    }
  }, 300)
}

export const start = async () => {
  ui = overlay(() => kick(true))
  chrome.runtime.onMessage.addListener(m => {
    if (m.type === 'run') kick(true)
  })
  addEventListener(
    'keydown',
    e => {
      const c = chord(e)
      if (!st?.provider || !st.keys || !c.includes('+')) return
      if (c === st.keys.solve) {
        e.preventDefault()
        kick(true)
      } else if (c === st.keys.toggle) {
        e.preventDefault()
        ask({ type: 'toggle', href }).catch(() => {})
      }
    },
    true
  )
  chrome.storage.onChanged.addListener(c => {
    if (c['4s']) refresh().catch(() => {})
  })
  await refresh().catch(() => {})
  new MutationObserver(watch).observe(document.documentElement, { childList: true, subtree: true })
}
