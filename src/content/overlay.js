const SPIN = ['|', '/', '-', '\\']
const NS = 'http://www.w3.org/2000/svg'

const CSS = `
:host{all:initial}
.box{position:fixed;display:flex;gap:6px;font:12px/1.45 Consolas,Menlo,monospace;color:#cccccc}
.br{right:16px;bottom:16px;flex-direction:column;align-items:flex-end}
.bl{left:16px;bottom:16px;flex-direction:column;align-items:flex-start}
.tr{right:16px;top:16px;flex-direction:column-reverse;align-items:flex-end}
.tl{left:16px;top:16px;flex-direction:column-reverse;align-items:flex-start}
.log{background:#252526;border:1px solid #3c3c3c;border-left:2px solid #007acc;min-width:130px;max-width:340px;padding:6px 10px;opacity:0;transform:translateY(4px);pointer-events:none;transition:opacity .15s,transform .15s}
.log.on{opacity:1;transform:none}
.log.bad{border-left-color:#f48771}
.head{display:flex;gap:8px;color:#ffffff}
.spin{width:1ch;color:#4ec9b0}
.lines div{color:#9cdcfe;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.btn{width:28px;height:28px;background:#007acc;color:#ffffff;border:0;border-radius:2px;display:grid;place-items:center;cursor:pointer;transition:background .15s}
.btn:hover{background:#1a8ad4}
.chr{display:none;font:14px Consolas,Menlo,monospace}
.spinning .btn svg{display:none}
.spinning .btn .chr{display:block}
@media (prefers-reduced-motion:reduce){.log,.btn{transition:none}}
`

const el = (tag, cls) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  return e
}

const zap = () => {
  const s = document.createElementNS(NS, 'svg')
  for (const [k, v] of Object.entries({ width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) s.setAttribute(k, v)
  const p = document.createElementNS(NS, 'polygon')
  p.setAttribute('points', '13 2 3 14 12 14 11 22 21 10 12 10 13 2')
  s.append(p)
  return s
}

export const overlay = onClick => {
  const host = document.createElement('div')
  const root = host.attachShadow({ mode: 'closed' })
  const css = el('style')
  css.textContent = CSS
  const box = el('div', 'box br')
  const log = el('div', 'log')
  const head = el('div', 'head')
  const spin = el('span', 'spin')
  const msg = el('span', 'msg')
  const lines = el('div', 'lines')
  const btn = el('button', 'btn')
  const chr = el('span', 'chr')
  btn.title = '4Solve'
  btn.onclick = onClick
  btn.append(zap(), chr)
  head.append(spin, msg)
  log.append(head, lines)
  box.append(log, btn)
  root.append(css, box)
  let cfg = { style: 'full', pos: 'br', seconds: 4 }
  let timer
  let ticker

  const compact = () => cfg.style === 'icon'

  const paint = (text, list, bad) => {
    clearTimeout(timer)
    msg.textContent = text
    lines.replaceChildren(
      ...list.map(l => {
        const d = el('div')
        d.textContent = l
        return d
      })
    )
    log.classList.toggle('bad', !!bad)
    log.classList.add('on')
  }

  const rest = () => {
    clearInterval(ticker)
    spin.textContent = ''
    box.classList.remove('spinning')
    timer = setTimeout(() => log.classList.remove('on'), (compact() ? 1.6 : cfg.seconds) * 1000)
  }

  return {
    mount(c) {
      cfg = c
      if (!host.isConnected) document.documentElement.append(host)
      box.className = `box ${c.pos}`
      host.style.display = c.style === 'none' ? 'none' : ''
    },
    unmount() {
      host.remove()
    },
    busy(text) {
      clearInterval(ticker)
      let i = 0
      box.classList.add('spinning')
      ticker = setInterval(() => {
        const ch = SPIN[i++ % SPIN.length]
        chr.textContent = ch
        spin.textContent = compact() ? '' : ch
      }, 90)
      if (compact()) log.classList.remove('on')
      else paint(text, [])
    },
    done(text) {
      paint(text, [])
      rest()
    },
    finish(text, list) {
      paint(compact() ? 'done' : text, compact() ? [] : list)
      rest()
    },
    fail(text) {
      paint(compact() ? `failed: ${text.slice(0, 60)}` : text, [], true)
      rest()
    }
  }
}
