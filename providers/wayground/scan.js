import { all, first, text, shown } from '../../src/kit/dom.js'
import { media } from '../../src/kit/media.js'
import { S } from './selectors.js'

export const scan = doc => {
  const el = first(S.root, doc)
  if (!el) return []
  const base = { el, text: text(first(S.text, doc)), media: media(el) }
  const options = all(S.option, doc).filter(shown)
  if (options.length >= 2) {
    return [
      {
        ...base,
        kind: options.some(o => o.matches(S.multi) || o.querySelector(S.multi)) ? 'multi' : 'single',
        options: options.map(o => ({ el: o, text: text(first(S.label, o)) || text(o) })),
        done: options.some(o => o.matches(S.picked))
      }
    ]
  }
  const input = first(S.input, el)
  if (!input || !shown(input)) return []
  return [{ ...base, kind: input.tagName === 'TEXTAREA' ? 'essay' : 'text', options: [], input, done: !!(input.value ?? input.textContent ?? '').trim() }]
}
