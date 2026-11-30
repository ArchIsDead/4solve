import { all, first, text } from '../../src/kit/dom.js'
import { media } from '../../src/kit/media.js'
import { S } from './selectors.js'

const TYPES = ['multichoice', 'calculatedmulti', 'truefalse', 'shortanswer', 'numerical', 'calculated', 'calculatedsimple', 'essay', 'match', 'gapselect', 'multianswer']
const NUMERIC = new Set(['numerical', 'calculated', 'calculatedsimple'])
const CHOICE = new Set(['multichoice', 'calculatedmulti', 'truefalse'])
const INLINE = new Set(['gapselect', 'multianswer'])

const clean = (node, marks) => {
  const c = node.cloneNode(true)
  c.querySelectorAll(S.hidden).forEach(x => x.remove())
  if (marks) {
    let n = 0
    c.querySelectorAll(S.gap).forEach(x => x.replaceWith(`[${++n}]`))
  }
  return text(c)
}

const choices = el =>
  [...el.querySelectorAll(S.choice)]
    .filter(i => i.value !== '-1')
    .map(i => ({ el: i, text: text(first(S.label, i.closest('.r0, .r1') || i.parentElement)) }))

const picks = select => [...select.options].filter(o => o.value !== '').map(o => ({ el: o, text: o.textContent.trim() }))

const essay = (el, base, stem) => {
  const frame = el.querySelector(S.tiny)
  const atto = el.querySelector(S.atto)
  const area = el.querySelector(S.area)
  const editor = frame ? 'tiny' : atto ? 'atto' : area ? 'plain' : ''
  if (!editor) return []
  const field = frame || atto || area
  let body = ''
  try {
    body = editor === 'tiny' ? frame.contentDocument.body.innerText : editor === 'atto' ? atto.innerText : area.value
  } catch {
    body = ''
  }
  return [{ ...base, text: stem, kind: 'essay', editor, field, area, done: !!body.trim() }]
}

export const scan = doc =>
  all(S.que, doc).flatMap(el => {
    const type = TYPES.find(t => el.classList.contains(t))
    const qt = first(S.text, el)
    if (!type || !qt) return []
    const base = { el, media: media(qt), options: [] }
    const stem = clean(qt)
    if (CHOICE.has(type)) {
      const options = choices(el)
      if (!options.length) return []
      return [{ ...base, text: stem, kind: options[0].el.type === 'checkbox' ? 'multi' : 'single', options, done: options.some(o => o.el.checked) }]
    }
    if (type === 'shortanswer' || NUMERIC.has(type)) {
      const input = el.querySelector(S.line)
      return input ? [{ ...base, text: stem, kind: NUMERIC.has(type) ? 'number' : 'text', input, done: !!input.value }] : []
    }
    if (type === 'essay') return essay(el, base, stem)
    if (type === 'match') {
      return [...el.querySelectorAll('table.answer tr')].flatMap(tr => {
        const select = tr.querySelector('select')
        if (!select) return []
        const row = text(tr.querySelector('td.text'))
        return [{ ...base, text: `${stem} [${row}]`, kind: 'dropdown', options: picks(select), select, done: select.value !== '' }]
      })
    }
    if (INLINE.has(type)) {
      const marked = clean(qt, true)
      return [...qt.querySelectorAll(S.gap)].map((c, i) =>
        c.tagName === 'SELECT'
          ? { ...base, text: `${marked} Fill [${i + 1}]`, kind: 'dropdown', options: picks(c), select: c, done: c.value !== '' }
          : { ...base, text: `${marked} Fill [${i + 1}]`, kind: 'text', input: c, done: !!c.value }
      )
    }
    return []
  })
