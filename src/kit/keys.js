const MODS = ['Control', 'Alt', 'Shift', 'Meta']

export const chord = e => {
  if (MODS.includes(e.key)) return ''
  const k = /^Key[A-Z]$/.test(e.code || '') ? e.code.slice(3) : /^Digit\d$/.test(e.code || '') ? e.code.slice(5) : e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', k].filter(Boolean).join('+')
}

export const valid = c => /^((Ctrl|Alt|Shift|Meta)\+)+[^+]+$/.test(c)
