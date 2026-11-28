const RULE = {
  single: 'choice with exactly one option number',
  multi: 'choice with every correct option number',
  dropdown: 'choice with exactly one option number',
  scale: 'choice with exactly one option number',
  order: 'choice with all option numbers in the correct order',
  text: 'text with the exact answer',
  number: 'text with digits only',
  essay: 'text with a written answer',
  date: 'text as YYYY-MM-DD, followed by a space and HH:MM when the question also asks for a time',
  time: 'text as HH:MM in 24 hour format, HH:MM:SS for a duration',
  point: 'x and y of the center of the correct answer on the attached screenshot, each a number from 0 to 1 measured from the top left corner, and text with the answer words'
}

const TONE = { plain: 'plain and direct', casual: 'casual', formal: 'formal and complete', detailed: 'detailed with reasons' }
const TEXTY = new Set(['text', 'number', 'date', 'time'])

const fill = (t, v) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => v[k] ?? '')

export const system = ({ provider, kinds, response: r, profile, site, media }) => {
  const lang = r.lang.trim() || 'the language of the question'
  const schema = kinds.map(k => `${k}: ${RULE[k]}`).join('\n')
  const mine = fill(profile.system.text, { provider: provider.name, schema, lang, kinds: kinds.join(', ') }).trim()
  const extra = site.prompt.trim()
  if (profile.system.mode === 'replace' && mine) return [mine, extra].filter(Boolean).join('\n\n')
  const lines = [
    `You solve questions taken from ${provider.name}.`,
    'Reply with one JSON object and nothing else.',
    'Shape: {"answers":[{"id":"q1","choice":[2]},{"id":"q2","text":"..."}]}',
    'Options are numbered from 1. choice holds option numbers. text holds written answers.',
    ...(kinds.includes('point') ? ['Point answers look like {"id":"q1","x":0.42,"y":0.63,"text":"answer words"}.'] : []),
    schema,
    'Answer every id you are given and never add ids. When unsure, give the most likely answer.',
    `Write text answers in ${lang}.`
  ]
  if (kinds.some(k => TEXTY.has(k))) lines.push(r.short ? 'Keep text answers as short as the question allows.' : 'Text answers may be a full sentence.')
  if (kinds.includes('essay')) lines.push(`Essay answers: ${r.essay[0]} to ${r.essay[1]} words, ${TONE[r.tone] || TONE.plain}.`)
  if (r.why) lines.push('Add "why" with one short sentence to every answer.')
  if (media) lines.push('Media follows the question list. Each item is preceded by a label like "q1 image 1" that matches the media list of that question.')
  if (provider.hint) lines.push(provider.hint)
  for (const t of [mine, r.extra.trim(), extra]) if (t) lines.push(t)
  return lines.join('\n')
}

export const user = (questions, labels = {}) =>
  JSON.stringify({
    questions: questions.map(q => ({
      id: q.id,
      kind: q.kind,
      text: q.text,
      ...(q.options.length ? { options: q.options } : {}),
      ...(labels[q.id]?.length ? { media: labels[q.id] } : {})
    }))
  })
