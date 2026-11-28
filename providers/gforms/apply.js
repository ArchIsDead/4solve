import { press, fill, sleep, first, shown } from '../../src/kit/dom.js'
import { part } from './scan.js'
import { S } from './selectors.js'

const on = el => el.getAttribute('aria-checked') === 'true'

const put = (el, rx, v) => {
  const i = part(el, rx)
  if (i) fill(i, String(v))
  return !!i
}

const choose = async (box, o) => {
  const v = o.getAttribute('data-value')
  press(box)
  for (let i = 0; i < 8; i++) {
    await sleep(120)
    const live = [...document.querySelectorAll('[role="option"]')].filter(x => x.getAttribute('data-value') === v && shown(x))
    if (live.length) {
      press(live[live.length - 1])
      return true
    }
  }
  press(o)
  return true
}

const meridiem = async (box, rx) => {
  const o = [...box.querySelectorAll('[role="option"]')].find(x => rx.test(x.getAttribute('data-value') || x.textContent.trim()))
  return o ? choose(box, o) : false
}

const clock = async (el, t) => {
  const m = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/)
  if (!m) return false
  const h = Number(m[1])
  const box = first(S.list, el)
  const twelve = box && [...box.querySelectorAll('[role="option"]')].some(x => /^(am|pm)$/i.test(x.getAttribute('data-value') || ''))
  put(el, S.part.hour, twelve ? String(h % 12 || 12) : String(h).padStart(2, '0'))
  put(el, S.part.minute, m[2])
  if (m[3]) put(el, S.part.second, m[3])
  if (twelve) await meridiem(box, h >= 12 ? /^pm$/i : /^am$/i)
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
    return o ? choose(q.box, o.el) : false
  }
  if (!a.text) return false
  if (q.kind === 'date') return day(q, a.text)
  if (q.kind === 'time') return clock(q.el, a.text)
  if (!q.input) return false
  fill(q.input, a.text)
  return true
}
