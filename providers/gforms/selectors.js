export const S = {
  item: ['div[role="listitem"]'],
  title: ['div[role="heading"]'],
  radio: ['div[role="radio"]'],
  check: ['div[role="checkbox"]'],
  group: ['div[role="radiogroup"]', 'div[role="group"]'],
  cell: '[role="radio"], [role="checkbox"]',
  rowName: ['.wzWPxe'],
  ends: ['.g4s2gf'],
  list: ['div[role="listbox"]'],
  choice: ['div[role="option"]'],
  area: ['textarea'],
  num: ['input[type="number"]'],
  line: ['input[type="text"]', 'input[type="email"]', 'input[type="url"]', 'input[type="tel"]'],
  date: ['input[type="date"]'],
  part: {
    day: /day|hari|tanggal|jour|d[ií]a/i,
    month: /month|bulan|mois|mes\b|monat/i,
    year: /year|tahun|ann[ée]e|a[nñ]o|jahr/i,
    hour: /hour|jam|heure|hora|stunde/i,
    minute: /minute|menit|minuto/i,
    second: /second|detik|seconde|segundo|sekunde/i
  }
}
