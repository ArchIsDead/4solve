import { tap } from '../../src/kit/dom.js'

export const apply = async (q, a) => {
  if (!a.point) return false
  const b = q.canvas.getBoundingClientRect()
  tap(q.canvas, b.left + a.point[0] * b.width, b.top + a.point[1] * b.height)
  return true
}
