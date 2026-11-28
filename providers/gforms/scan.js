import { all, first, text } from '../../src/kit/dom.js'
import { media } from '../../src/kit/media.js'
import { S } from './selectors.js'

export const part = (el, rx) => [...el.querySelectorAll('input')].find(i => rx.test(i.getAttribute('aria-label') || ''))

const label = o =>
  o.getAttribute('data-value') || o.getAttribute('data-answer-value') || (o.getAttribute('aria-label') || text(o)).split(/, (?:response|jawaban|respuesta|r[ée]ponse|antwort)/i)[0]

const opts = list => list.map(el => ({ el, text: label(el) }))
const on = el => el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-selected') === 'true'
const choices = box => all(S.choice, box).filter(o => o.getAttribute('data-value'))
const numeric = list => list.length >= 2 && list.every(o => /^\d+\b/.test(o.text))
const items = doc => all(S.item, doc).filter(el => !el.parentElement?.closest(S.item[0]))

const rows = (el, base) => {
  const groups = all(S.group, el).filter(g => g.querySelector(S.cell))
  if (groups.length < 2) return null
  return groups.map((g, i) => {
    const cells = [...g.querySelectorAll(S.cell)]
    const name = g.getAttribute('aria-label') || text(first(S.rowName, g)) || `row ${i + 1}`
    return { ...base, text: `${base.text} [${name}]`, kind: cells[0].getAttribute('role') === 'checkbox' ? 'multi' : 'single', options: opts(cells), done: cells.some(on) }
  })
}

export const scan = doc =>
  items(doc).flatMap(el => {
    const base = { el, text: text(first(S.title, el)), media: media(el), options: [] }
    const grid = rows(el, base)
    if (grid) return grid
    const radios = all(S.radio, el)
    if (radios.length) {
      const options = opts(radios)
      const scale = numeric(options)
      const ends = scale ? all(S.ends, el).map(text).filter(Boolean) : []
      const hint = ends.length === 2 ? ` (lowest: ${ends[0]}, highest: ${ends[1]})` : ''
      return [{ ...base, text: base.text + hint, kind: scale ? 'scale' : 'single', options, done: radios.some(on) }]
    }
    const checks = all(S.check, el)
    if (checks.length) return [{ ...base, kind: 'multi', options: opts(checks), done: checks.some(on) }]
    const hour = part(el, S.part.hour)
    if (hour && part(el, S.part.minute) && !part(el, S.part.year)) return [{ ...base, kind: 'time', done: !!hour.value }]
    const date = first(S.date, el)
    if (date) return [{ ...base, kind: 'date', input: date, done: !!date.value }]
    const year = part(el, S.part.year)
    if (year) return [{ ...base, kind: 'date', text: base.text + (hour ? ' (date and time)' : ''), done: !!year.value }]
    const box = first(S.list, el)
    if (box) {
      const list = choices(box)
      return [{ ...base, kind: 'dropdown', box, options: opts(list), done: list.some(on) }]
    }
    const area = first(S.area, el)
    if (area) return [{ ...base, kind: 'essay', input: area, done: !!area.value }]
    const num = first(S.num, el)
    if (num) return [{ ...base, kind: 'number', input: num, done: !!num.value }]
    const line = first(S.line, el)
    if (line) return [{ ...base, kind: 'text', input: line, done: !!line.value }]
    return []
  })
