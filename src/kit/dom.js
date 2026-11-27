export const $ = (s, r = document) => r.querySelector(s)

export const $$ = (s, r = document) => [...r.querySelectorAll(s)]

export const first = (list, r = document) => {
  for (const s of list) {
    const e = r.querySelector(s)
    if (e) return e
  }
  return null
}

export const all = (list, r = document) => {
  for (const s of list) {
    const e = r.querySelectorAll(s)
    if (e.length) return [...e]
  }
  return []
}

export const text = el => (el?.innerText ?? el?.textContent ?? '').replace(/\s+/g, ' ').trim()

export const shown = el => {
  const r = el.getBoundingClientRect()
  const s = getComputedStyle(el)
  return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
}

export const sleep = ms => new Promise(r => setTimeout(r, ms))

export const press = el => {
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
    const E = t.startsWith('pointer') ? PointerEvent : MouseEvent
    el.dispatchEvent(new E(t, { bubbles: true, cancelable: true, view: window }))
  }
}

export const fill = (el, v) => {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  el.focus()
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

export const edit = (el, v) => {
  el.focus()
  document.execCommand('selectAll', false)
  document.execCommand('insertText', false, v)
}
