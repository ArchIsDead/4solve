import { first, text } from '../../src/kit/dom.js'
import { grab } from '../../src/kit/canvas.js'
import { hash } from '../../src/core/match.js'
import { S } from './selectors.js'

const view = doc => {
  const c = first(S.canvas, doc)
  return c && c.getBoundingClientRect().width > 0 ? c : null
}

export const scan = doc => {
  const canvas = view(doc)
  if (!canvas) return []
  const title = text(first(S.title, doc))
  return [
    {
      el: canvas,
      canvas,
      kind: 'point',
      text: `Quiz screen${title ? ` from "${title}"` : ''}. Find the current question on the screenshot and point at its correct answer.`,
      options: [],
      media: [{ type: 'image', get: () => grab(canvas) }],
      done: false
    }
  ]
}

export const fingerprint = async doc => {
  const canvas = view(doc)
  if (!canvas) return ''
  try {
    return hash(await grab(canvas))
  } catch {
    return ''
  }
}
