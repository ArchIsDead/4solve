const DEF = { image: 'image/jpeg', audio: 'audio/mpeg', video: 'video/mp4' }

const b64 = buf => {
  const u = new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
  return btoa(s)
}

export const loadMedia = async (m, maxMb) => {
  const r = await fetch(m.url, m.url.startsWith('data:') ? {} : { credentials: 'omit' })
  if (!r.ok) throw new Error(`http ${r.status}`)
  const blob = await r.blob()
  if (blob.size > maxMb * 1048576) throw new Error('too large')
  return { mime: (blob.type || DEF[m.type]).split(';')[0], b64: b64(await blob.arrayBuffer()) }
}
