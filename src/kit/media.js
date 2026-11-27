const big = el => {
  const r = el.getBoundingClientRect()
  return r.width >= 48 && r.height >= 48
}

export const media = root => {
  const out = []
  const seen = new Set()
  const add = (type, el) => {
    const url = el.currentSrc || el.src
    if (!url || seen.has(url)) return
    seen.add(url)
    out.push({ type, el, url })
  }
  for (const el of root.querySelectorAll('img')) if (big(el)) add('image', el)
  for (const el of root.querySelectorAll('audio')) add('audio', el)
  for (const el of root.querySelectorAll('video')) add('video', el)
  return out
}

export const inline = async (url, maxMb) => {
  if (!url.startsWith('blob:')) return url
  const blob = await (await fetch(url)).blob()
  if (blob.size > maxMb * 1048576) throw new Error('too large')
  return new Promise((ok, no) => {
    const f = new FileReader()
    f.onload = () => ok(f.result)
    f.onerror = no
    f.readAsDataURL(blob)
  })
}

const seek = (v, t) =>
  new Promise(done => {
    const end = () => {
      v.removeEventListener('seeked', end)
      done()
    }
    v.addEventListener('seeked', end)
    v.currentTime = t
    setTimeout(end, 1500)
  })

export const frames = async (v, n) => {
  if (!v.videoWidth || !Number.isFinite(v.duration)) return []
  const c = document.createElement('canvas')
  c.width = Math.min(v.videoWidth, 768)
  c.height = Math.round((c.width * v.videoHeight) / v.videoWidth)
  const g = c.getContext('2d')
  const was = v.currentTime
  const out = []
  for (let i = 1; i <= n; i++) {
    await seek(v, (v.duration * i) / (n + 1))
    try {
      g.drawImage(v, 0, 0, c.width, c.height)
      out.push(c.toDataURL('image/jpeg', 0.7))
    } catch {
      break
    }
  }
  await seek(v, was)
  return out
}
