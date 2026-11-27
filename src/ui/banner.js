const ART = [
  String.raw` _____  _______         __              `,
  String.raw`|  |  ||     __|.-----.|  |.--.--.-----.`,
  String.raw`|__    |__     ||  _  ||  ||  |  |  -__|`,
  String.raw`   |__||_______||_____||__| \___/|_____|`
]

const W = 40
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const node = (cls, s) => {
  const e = document.createElement('span')
  e.className = cls
  e.textContent = s
  return e
}

export const banner = pre => {
  const draw = f => {
    const shown = Math.min(W, f * 2)
    const p = f < W / 2 ? -99 : ((f - W / 2) % 96) - 8
    const kids = []
    ART.forEach((raw, i) => {
      const line = raw.slice(0, shown).padEnd(W)
      const a = Math.max(0, p - 3)
      const b = Math.max(0, p + 3)
      kids.push(line.slice(0, a), node('hot', line.slice(a, b)), line.slice(b))
      if (i < ART.length - 1) kids.push('\n')
    })
    pre.replaceChildren(...kids)
  }
  if (still()) {
    pre.textContent = ART.join('\n')
    return () => {}
  }
  let f = 0
  draw(f++)
  const id = setInterval(() => draw(f++), 45)
  return () => clearInterval(id)
}

const SHADE = '.,-~:;=!*#$@'

export const spin = (pre, w = 40, h = 20) => {
  let A = 0
  let B = 0
  const frame = () => {
    const out = new Array(w * h).fill(' ')
    const z = new Array(w * h).fill(0)
    const sa = Math.sin(A)
    const ca = Math.cos(A)
    const sb = Math.sin(B)
    const cb = Math.cos(B)
    for (let j = 0; j < 6.28; j += 0.07) {
      const ct = Math.cos(j)
      const st = Math.sin(j)
      for (let i = 0; i < 6.28; i += 0.03) {
        const sp = Math.sin(i)
        const cp = Math.cos(i)
        const hh = ct + 2
        const D = 1 / (sp * hh * sa + st * ca + 5)
        const t = sp * hh * ca - st * sa
        const x = Math.floor(w / 2 + w * 0.375 * D * (cp * hh * cb - t * sb))
        const y = Math.floor(h / 2 + h * 0.375 * D * (cp * hh * sb + t * cb))
        const o = x + w * y
        const N = Math.floor(8 * ((st * sa - sp * ct * ca) * cb - sp * ct * sa - st * ca - cp * ct * sb))
        if (y >= 0 && y < h && x >= 0 && x < w && D > z[o]) {
          z[o] = D
          out[o] = SHADE[Math.min(SHADE.length - 1, Math.max(0, N))]
        }
      }
    }
    let s = ''
    for (let r = 0; r < h; r++) s += out.slice(r * w, r * w + w).join('') + '\n'
    pre.textContent = s
    A += 0.045
    B += 0.02
  }
  frame()
  if (still()) return () => {}
  const id = setInterval(frame, 55)
  return () => clearInterval(id)
}
