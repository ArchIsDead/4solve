import { press, fill, edit, first, sleep } from '../../src/kit/dom.js'
import { S } from './selectors.js'

const send = () => {
  const b = first(S.submit, document)
  if (b) press(b)
}

export const apply = async (q, a) => {
  if (q.input && a.text) {
    if (q.input.isContentEditable) edit(q.input, a.text)
    else fill(q.input, a.text)
    await sleep(150)
    send()
    return true
  }
  const picks = (a.choice || []).map(i => q.options[i]).filter(Boolean)
  if (!picks.length) return false
  for (const o of picks) {
    press(o.el)
    await sleep(120)
  }
  if (q.kind === 'multi') send()
  return true
}
