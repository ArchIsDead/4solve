import { press, fill, sleep, first } from '../../src/kit/dom.js'
import { part } from './scan.js'
import { S } from './selectors.js'

const on = el => el.getAttribute('aria-checked') === 'true'
const put = (el, rx, v) => {
  const i = part(el, rx)
  if (i) fill(i, String(v))
  return !!i
}

const pick = async (box, rx) => {
  const o = [...box.querySelectorAll('[role="option"]')].find(x => rx.test(x.getAttribute('data-value') || x.textContent))
  if (!o) return false
  press(box)
  await sleep(200)
  press(o)
  return true
}

const clock = async (el, t) => {
  const m = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/)
  if (!m) return false
  const h = Number(m[1])
  const box = first(S.list, el)
  if (box && /^(am|pm)$/i.test([...box.querySelectorAll('[role="option"]')].map(x => x.textContent.trim()).join('').slice(0, 2))) {
    put(el, S.part.hour, String(h % 12 || 12))
    await pick(box, h >= 12 ? /^pm$/i : /^am$/i)
  } else put(el, S.part.hour, String(h).padStart(2, '0'))
  put(el, S.part.minute, m[2])
  if (m[3]) put(el, S.part.second, m[3])
  return true
}

const day = async (q, t) => {
  const d = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (!d) return false
  if (q.input) fill(q.input, `${d[1]}-${d[2].padStart(2, '0')}-${d[3].padStart(2, '0')}`)
  else if (!(put(q.el, S.part.year, d[1]) && put(q.el, S.part.month, Number(d[2])) && put(q.el, S.part.day, Number(d[3])))) return false
  if (part(q.el, S.part.hour)) await clock(q.el, t.slice(t.indexOf(d[0]) + d[0].length))
  return true
}

export const apply = async (q, a) => {
  if (q.kind === 'single' || q.kind === 'scale') {
    const o = q.options[a.choice?.[0]]
    if (!o) return false
    if (!on(o.el)) press(o.el)
    return true
  }
  if (q.kind === 'multi') {
    const want = new Set(a.choice)
    q.options.forEach((o, i) => {
      if (want.has(i) !== on(o.el)) press(o.el)
    })
    return want.size > 0
  }
  if (q.kind === 'dropdown') {
    const o = q.options[a.choice?.[0]]
    if (!o) return false
    press(q.box)
    await sleep(200)
    press(o.el)
    return true
  }
  if (!a.text) return false
  if (q.kind === 'date') return day(q, a.text)
  if (q.kind === 'time') return clock(q.el, a.text)
  if (!q.input) return false
  fill(q.input, a.text)
  return true
}
