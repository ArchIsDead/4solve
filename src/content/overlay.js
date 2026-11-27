const SPIN = ['|', '/', '-', '\\']

const ZAP = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'

const CSS = `
:host{all:initial}
.box{position:fixed;display:flex;gap:6px;font:12px/1.45 Consolas,Menlo,monospace;color:#cccccc}
.br{right:16px;bottom:16px;flex-direction:column;align-items:flex-end}
.bl{left:16px;bottom:16px;flex-direction:column;align-items:flex-start}
.tr{right:16px;top:16px;flex-direction:column-reverse;align-items:flex-end}
.tl{left:16px;top:16px;flex-direction:column-reverse;align-items:flex-start}
.log{background:#252526;border:1px solid #3c3c3c;border-left:2px solid #007acc;min-width:190px;max-width:340px;padding:6px 10px;opacity:0;transform:translateY(4px);pointer-events:none;transition:opacity .15s,transform .15s}
.log.on{opacity:1;transform:none}
.log.bad{border-left-color:#f48771}
.head{display:flex;gap:8px;color:#ffffff}
.spin{width:1ch;color:#4ec9b0}
.lines div{color:#9cdcfe;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.btn{width:28px;height:28px;background:#007acc;color:#ffffff;border:0;border-radius:2px;display:grid;place-items:center;cursor:pointer;transition:background .15s}
.btn:hover{background:#1a8ad4}
.hide .btn{display:none}
@media (prefers-reduced-motion:reduce){.log,.btn{transition:none}}
`

export const overlay = onClick => {
  const host = document.createElement('div')
  const root = host.attachShadow({ mode: 'closed' })
  root.innerHTML = `<style>${CSS}</style><div class="box br"><div class="log"><div class="head"><span class="spin"></span><span class="msg"></span></div><div class="lines"></div></div><button class="btn" title="4Solve">${ZAP}</button></div>`
  const $ = s => root.querySelector(s)
  let timer
  let spin
  let cfg = { seconds: 4 }
  $('.btn').onclick = onClick

  const lines = list =>
    $('.lines').replaceChildren(
      ...list.map(l => {
        const d = document.createElement('div')
        d.textContent = l
        return d
      })
    )

  const show = (msg, list, bad) => {
    clearTimeout(timer)
    $('.msg').textContent = msg
    lines(list)
    $('.log').classList.toggle('bad', !!bad)
    $('.log').classList.add('on')
  }

  const rest = () => {
    clearInterval(spin)
    $('.spin').textContent = ''
    timer = setTimeout(() => $('.log').classList.remove('on'), cfg.seconds * 1000)
  }

  return {
    mount(c) {
      cfg = c
      if (!host.isConnected) document.documentElement.append(host)
      $('.box').className = `box ${c.pos}${c.button ? '' : ' hide'}`
      host.style.display = c.on ? '' : 'none'
    },
    unmount() {
      host.remove()
    },
    busy(msg) {
      clearInterval(spin)
      let i = 0
      spin = setInterval(() => ($('.spin').textContent = SPIN[i++ % SPIN.length]), 90)
      show(msg, [])
    },
    done(msg, list = []) {
      show(msg, list)
      rest()
    },
    fail(msg) {
      show(msg, [], true)
      rest()
    }
  }
}
