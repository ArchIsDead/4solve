const image = src =>
  new Promise((ok, no) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = () => no(new Error('screenshot could not be read'))
    i.src = src
  })

const viaTab = async canvas => {
  const b = canvas.getBoundingClientRect()
  if (b.top < -1 || b.left < -1 || b.bottom > innerHeight + 1 || b.right > innerWidth + 1) throw new Error('scroll the whole quiz into view')
  const r = await chrome.runtime.sendMessage({ type: 'capture' })
  if (!r?.ok) throw new Error(r?.error || 'screenshot failed')
  const img = await image(r.url)
  const k = img.naturalWidth / innerWidth
  const c = document.createElement('canvas')
  c.width = Math.round(b.width * k)
  c.height = Math.round(b.height * k)
  c.getContext('2d').drawImage(img, b.left * k, b.top * k, b.width * k, b.height * k, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.9)
}

export const grab = async canvas => {
  try {
    return canvas.toDataURL('image/jpeg', 0.9)
  } catch {
    return viaTab(canvas)
  }
}
