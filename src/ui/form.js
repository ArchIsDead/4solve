import { chord, valid } from '../kit/keys.js'

export const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k in e) e[k] = v
    else e.setAttribute(k, v)
  }
  e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false))
  return e
}

export const select = (opts, v, set) => {
  const s = h('select')
  for (const [k, l] of opts) s.append(h('option', { value: k }, l))
  s.value = v ?? ''
  s.onchange = () => set(s.value)
  return s
}

const control = (f, v, set) => {
  if (f.t === 'key') {
    const i = h('input', { type: 'text', readOnly: true, value: v || '', placeholder: 'press keys' })
    i.onkeydown = e => {
      e.preventDefault()
      if (e.key === 'Escape' || e.key === 'Backspace') return set((i.value = ''))
      const c = chord(e)
      if (!valid(c)) return
      i.value = c
      set(c)
    }
    return i
  }
  if (f.t === 'toggle') {
    const b = h('button', { className: 'sw', 'aria-checked': String(!!v) })
    b.setAttribute('role', 'switch')
    b.onclick = () => {
      v = !v
      b.setAttribute('aria-checked', String(v))
      set(v)
    }
    return b
  }
  if (f.t === 'select') return select(f.o, v, set)
  if (f.t === 'number') {
    const i = h('input', { type: 'number', step: f.step ?? 1, value: v ?? 0 })
    if (f.min !== undefined) i.min = f.min
    if (f.max !== undefined) i.max = f.max
    i.onchange = () => set(Number(i.value) || 0)
    return i
  }
  if (f.t === 'area') {
    const a = h('textarea', { rows: f.rows ?? 4, spellcheck: false, value: v ?? '' })
    a.oninput = () => set(a.value)
    return a
  }
  const i = h('input', { type: f.t === 'password' ? 'password' : 'text', spellcheck: false, value: v ?? '' })
  i.oninput = () => set(i.value)
  if (f.t !== 'password') return i
  const b = h('button', { className: 'btn alt' }, 'show')
  b.onclick = () => {
    i.type = i.type === 'password' ? 'text' : 'password'
    b.textContent = i.type === 'password' ? 'show' : 'hide'
  }
  return h('div', { className: 'pw' }, i, b)
}

export const line = (k, hint, node) =>
  h(
    'div',
    { className: 'row' },
    h('div', { className: 'k' }, h('span', { className: 'key' }, `"${k}"`), hint ? h('span', { className: 'hint' }, hint) : null),
    h('div', { className: 'c' }, node)
  )

export const row = (f, v, set) => line(f.k, f.h, control(f, v, set))
