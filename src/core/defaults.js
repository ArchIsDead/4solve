export const KINDS = ['single', 'multi', 'dropdown', 'scale', 'order', 'text', 'number', 'essay', 'date', 'time', 'point']

export const PROFILE = {
  name: 'default',
  format: 'openai',
  url: '',
  key: '',
  model: '',
  caps: { image: false, audio: false, video: false },
  frames: 4,
  maxMb: 8,
  temperature: 0,
  maxTokens: 2048,
  timeout: 90,
  retries: 1,
  json: true,
  effort: '',
  headers: '',
  extra: '',
  body: '',
  path: '',
  unsupported: 'skip',
  system: { mode: 'append', text: '' }
}

export const SITE = { on: true, off: [], hosts: [], types: {}, profile: '', mode: '', auto: '', batch: '', prompt: '' }

export const DEFAULTS = {
  v: 1,
  global: {
    on: true,
    mode: 'fill',
    auto: false,
    batch: 'all',
    chunk: 5,
    update: true,
    autosync: false,
    keys: { solve: '', toggle: '' },
    delay: [400, 1200],
    cache: true,
    overlay: { style: 'full', pos: 'br', seconds: 4 }
  },
  response: { lang: '', tone: 'plain', essay: [80, 160], short: true, why: false, extra: '' },
  ai: { active: 'default', profiles: { default: PROFILE } },
  sites: {}
}
