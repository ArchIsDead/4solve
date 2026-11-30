import { press, fill, edit } from '../../src/kit/dom.js'

const ping = el => {
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

const write = (q, v) => {
  if (q.editor === 'plain') {
    fill(q.field, v)
    return true
  }
  if (q.editor === 'atto') {
    edit(q.field, v)
    if (q.area) fill(q.area, v)
    return true
  }
  const d = q.field.contentDocument
  if (!d?.body) return false
  d.body.replaceChildren(
    ...v.split(/\n{2,}/).map(t => {
      const p = d.createElement('p')
      p.textContent = t
      return p
    })
  )
  d.body.dispatchEvent(new Event('input', { bubbles: true }))
  if (q.area) fill(q.area, v)
  return true
}

export const apply = async (q, a) => {
  if (q.select) {
    const o = q.options[a.choice?.[0]]
    if (!o) return false
    q.select.value = o.el.value
    ping(q.select)
    return true
  }
  if (q.kind === 'single') {
    const o = q.options[a.choice?.[0]]
    if (!o) return false
    if (!o.el.checked) press(o.el)
    return true
  }
  if (q.kind === 'multi') {
    const want = new Set(a.choice)
    q.options.forEach((o, i) => {
      if (want.has(i) !== o.el.checked) press(o.el)
    })
    return want.size > 0
  }
  if (!a.text) return false
  if (q.kind === 'essay') return write(q, a.text)
  if (!q.input) return false
  fill(q.input, a.text)
  return true
}
