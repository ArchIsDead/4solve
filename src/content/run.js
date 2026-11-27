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

const load = async id => {
  const base = chrome.runtime.getURL(`providers/${id}/`)
  const [scan, apply] = await Promise.all([import(base + 'scan.js'), import(base + 'apply.js')])
  return { id, scan: scan.scan, apply: apply.apply }
}

const refresh = async () => {
  href = location.href
  st = await ask({ type: 'state', href })
  if (!st?.provider || !st.on) {
    ui.unmount()
    mod = null
    return
  }
  if (mod?.id !== st.provider.id) mod = await load(st.provider.id)
  ui.mount(st.overlay)
}

const prepare = async (q, caps) => {
  const items = []
  let skipped = 0
  for (const m of q.media) {
    try {
      if (m.type === 'image' && caps.image) items.push({ type: 'image', url: await inline(m.url, caps.maxMb) })
      else if (m.type === 'audio' && caps.audio) items.push({ type: 'audio', url: await inline(m.url, caps.maxMb) })
      else if (m.type === 'video' && caps.video) items.push({ type: 'video', url: await inline(m.url, caps.maxMb) })
      else if (m.type === 'video' && caps.image) for (const u of await frames(m.el, caps.frames)) items.push({ type: 'image', url: u })
      else skipped++
    } catch {
      skipped++
    }
  }
  return { items, skipped }
}

const line = (q, a, ok) => {
  const v = a.choice ? a.choice.map(i => i + 1).join(',') + '  ' + cut(a.choice.map(i => q.options[i]?.text || '').join(' | '), 36) : cut(a.text, 48)
  return `${q.id} ${ok === false ? '!' : '>'} ${v}`
}

const solve = async manual => {
  if (busy || !mod || !st?.on) return
  busy = true
  ui.busy('reading page')
  try {
    const found = mod.scan(document).filter(q => st.types.includes(q.kind) && (manual || !q.done))
    if (!found.length) return ui.done('nothing to solve')
    found.forEach((q, i) => (q.id = 'q' + (i + 1)))
    let skipped = 0
    const send = []
    for (const q of found) {
      const m = await prepare(q, st.caps)
      skipped += m.skipped
      send.push({ id: q.id, kind: q.kind, text: q.text, options: q.options.map(o => o.text), media: m.items })
    }
    if (skipped && st.strict) throw new Error(`${skipped} media item(s) need a model with media support`)
    ui.busy('asking ai')
    const r = await ask({ type: 'solve', href, questions: send })
    if (!r?.ok) throw new Error(r?.error || 'no reply from background')
    const out = []
    for (const q of found) {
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
    const note = skipped ? ` (${skipped} media skipped)` : ''
    ui.done((st.mode === 'fill' ? 'filled' : 'answers') + note, out)
  } catch (e) {
    ui.fail(e.message)
    ask({ type: 'log', level: 'error', text: e.message })
  } finally {
    busy = false
  }
}

const watch = () => {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    try {
      if (location.href !== href) await refresh()
      if (!st?.on || !st.auto || busy || !mod) return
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
  ui = overlay(() => solve(true))
  chrome.runtime.onMessage.addListener(m => {
    if (m.type === 'run') solve(true)
  })
  addEventListener(
    'keydown',
    e => {
      const c = chord(e)
      if (!st?.provider || !st.keys || !c.includes('+')) return
      if (c === st.keys.solve) {
        e.preventDefault()
        solve(true)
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
