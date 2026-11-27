import { h } from './form.js'

const TOK = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(import|from|export|const|let|var|return|if|else|for|of|in|async|await|new|true|false|null|function)\b|(\b\d+(?:\.\d+)?\b)/g

const tokens = l => {
  const out = []
  let at = 0
  for (const m of l.matchAll(TOK)) {
    if (m.index > at) out.push(l.slice(at, m.index))
    out.push(h('b', { className: m[1] ? 'ts' : m[2] ? 'tk' : 'tn' }, m[0]))
    at = m.index + m[0].length
  }
  if (at < l.length) out.push(l.slice(at))
  return out
}

export const code = src =>
  h('div', { className: 'code' }, ...src.split('\n').map((l, i) => h('div', { className: 'ln' }, h('i', {}, String(i + 1)), h('span', {}, ...tokens(l)))))
