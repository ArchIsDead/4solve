import { load, save, getPath, setPath, effective, isOn, merge, extraHosts } from '../core/store.js'
import { SITE, KINDS, PROFILE } from '../core/defaults.js'
import { PRESETS } from '../core/presets.js'
import { providers } from '../core/registry.js'
import { forUrl, cleanHost } from '../core/match.js'
import { system } from '../core/prompt.js'
import { BASE } from '../core/formats.js'
import { logs, logClear } from '../core/log.js'
import { cacheClear } from '../core/cache.js'
import { normalize } from '../core/store.js'
import { state as updateState, tree, pull, blobSha } from '../core/update.js'
import { saved, keep as remember, verify, ready, plan, apply as applySync } from '../core/sync.js'
import { zip } from '../core/zip.js'
import { svg } from './icons.js'
import { banner, spin } from './banner.js'
import { h, row, line, select } from './form.js'
import { code } from './code.js'

const $ = s => document.querySelector(s)
const fluid = /Android|Mobi/i.test(navigator.userAgent) || new URLSearchParams(location.search).has('tab') || innerWidth > 820
if (fluid) document.documentElement.classList.add('fluid')
const mem = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d
  } catch {
    return d
  }
}

const FILES = ['provider.json', 'selectors.js', 'scan.js', 'apply.js']
const FORMATS = [['openai', 'openai compatible'], ['anthropic', 'anthropic'], ['gemini', 'gemini'], ['custom', 'custom template']]
const POS = [['br', 'bottom right'], ['bl', 'bottom left'], ['tr', 'top right'], ['tl', 'top left']]
const TONES = [['plain', 'plain'], ['casual', 'casual'], ['formal', 'formal'], ['detailed', 'detailed']]
const TOP = [
  ['main', '4solve.md', 'file-text'],
  ['ai', 'ai.json', 'braces'],
  ['response', 'response.json', 'braces'],
  ['behavior', 'behavior.json', 'braces'],
  ['prompt', 'prompt.md', 'file-text'],
  ['log', 'log.txt', 'scroll-text'],
  ['update', 'update.md', 'activity']
]

let S
let P
let here = { tab: null, href: '', host: '', p: null }
let open = mem('4s-open', ['main'])
let active = mem('4s-active', 'main')
let fold = mem('4s-fold', {})
let stop = () => {}
let wait
let seq = 0
let news = null

const keep = () => {
  localStorage.setItem('4s-open', JSON.stringify(open))
  localStorage.setItem('4s-active', active)
  localStorage.setItem('4s-fold', JSON.stringify(fold))
}
const commit = now => {
  clearTimeout(wait)
  if (now) return save(S)
  wait = setTimeout(() => save(S), 120)
}
const flush = () => {
  clearTimeout(wait)
  return save(S)
}

const meta = id => {
  const [k, ...r] = id.split(':')
  const a = r.join(':')
  if (k === 'site') return { t: `${a}/settings.json`, i: 'braces' }
  if (k === 'src') return { t: a, i: a.endsWith('.json') ? 'braces' : 'file-code' }
  const f = TOP.find(x => x[0] === k)
  return { t: f[1], i: f[2] }
}

const go = id => {
  if (!open.includes(id)) open.push(id)
  active = id
  keep()
  render()
}

const close = id => {
  const i = open.indexOf(id)
  open.splice(i, 1)
  if (!open.length) open.push('main')
  if (active === id) active = open[Math.min(i, open.length - 1)]
  keep()
  render()
}

const bind = (fields, root, again) =>
  fields.map(f =>
    row(f, getPath(S, `${root}.${f.p}`), v => {
      setPath(S, `${root}.${f.p}`, v)
      commit()
      if (f.re) again()
    })
  )

const run = () => here.tab && chrome.tabs.sendMessage(here.tab, { type: 'run' }).catch(() => {})

const flip = async () => {
  S.global.on = !S.global.on
  await commit(true)
  bar()
  render()
}

const btn = (icon, title, fn, cls = '') => h('button', { className: `ab ${cls}`, title, onclick: fn }, svg(icon, 22))

const bar = () =>
  $('#bar').replaceChildren(
    btn('files', 'explorer', () => $('#app').classList.toggle('min')),
    btn('play', 'solve this page', run),
    btn('bot', 'ai profile', () => go('ai')),
    btn('scroll-text', 'log', () => go('log')),
    h('span', { className: 'grow' }),
    btn('power', S.global.on ? 'turn all off' : 'turn all on', flip, S.global.on ? '' : 'off')
  )

const tabs = () =>
  $('#tabs').replaceChildren(
    ...open.map(id => {
      const m = meta(id)
      return h(
        'div',
        { className: 'tab' + (id === active ? ' on' : ''), onclick: () => go(id) },
        svg(m.i, 14),
        h('span', {}, m.t),
        h('button', { className: 'x', title: 'close', onclick: e => (e.stopPropagation(), close(id)) }, svg('x', 12))
      )
    })
  )

const file = (id, d) => {
  const m = meta(id)
  return h('div', { className: 'it' + (active === id ? ' on' : ''), style: `padding-left:${8 + d * 12}px`, onclick: () => go(id) }, svg(m.i, 14), h('span', {}, m.t.split('/').pop()))
}

const side = () => {
  const kids = [h('div', { className: 'cap' }, '4solve'), ...TOP.map(t => file(t[0], 0)), h('div', { className: 'cap' }, 'providers')]
  for (const p of P) {
    const on = S.global.on && S.sites[p.id].on
    kids.push(
      h(
        'div',
        {
          className: 'it' + (here.p?.id === p.id ? ' here' : ''),
          style: 'padding-left:8px',
          onclick: () => {
            fold[p.id] = !fold[p.id]
            keep()
            side()
          }
        },
        svg(fold[p.id] ? 'chevron-down' : 'chevron-right', 14),
        svg('folder', 14),
        h('span', {}, p.id),
        h('i', { className: 'dot' + (on ? ' ok' : '') })
      )
    )
    if (fold[p.id]) kids.push(file(`site:${p.id}`, 2), ...FILES.map(f => file(`src:${p.id}/${f}`, 2)))
  }
  $('#side').replaceChildren(...kids)
}

const status = () => {
  const p = here.p
  const e = effective(S, p || { id: '', types: [] })
  const on = p ? isOn(S, p, here.host) : S.global.on
  $('#status').className = on ? '' : 'off'
  $('#status').replaceChildren(
    h('span', {}, svg('globe', 13), here.host || 'no page'),
    h('span', {}, svg('folder', 13), p ? p.id : 'no provider'),
    h('span', {}, svg(on ? 'check' : 'x', 13), on ? 'on' : 'off'),
    h('span', { className: 'sp' }),
    h('span', {}, `${e.profile.name} / ${e.profile.format}`),
    h('span', {}, e.mode),
    h('span', {}, `v${chrome.runtime.getManifest().version}${news ? ' (update)' : ''}`)
  )
}

const info = list => h('div', { className: 'info' }, ...list.map(([k, v, n]) => h('div', {}, h('b', {}, k), h('span', { className: n ? 'n' : '' }, v))))

const main = el => {
  const p = here.p
  const e = effective(S, p || { id: '', types: [] })
  const caps = Object.entries(e.profile.caps).filter(x => x[1]).map(x => x[0])
  const ban = h('pre', { className: 'banner' })
  const don = h('pre', { className: 'donut' })
  el.append(
    ban,
    h(
      'div',
      { className: 'split' },
      don,
      info([
        ['site', here.host || 'none'],
        ['provider', p ? `${p.name} (${p.id})` : 'no match'],
        ['state', p && isOn(S, p, here.host) ? 'on' : 'off'],
        ['mode', e.mode + (e.auto ? ' auto' : '')],
        ['ai', e.profile.model ? `${e.profile.name} ${e.profile.model}` : 'not set'],
        ['media', caps.length ? caps.join(' ') : 'text only'],
        ['update', news ? `${news.version} available` : 'up to date'],
        ['folders', String(P.length), true],
        ['keys', 'Alt+S solve, Alt+Shift+S toggle site']
      ])
    ),
    h(
      'div',
      { className: 'actions' },
      news && h('button', { className: 'btn', onclick: () => go('update') }, svg('zap', 14), `update ${news.version}`),
      p && h('button', { className: 'btn', onclick: run }, svg('play', 14), 'solve now'),
      p && h('button', { className: 'btn alt', onclick: () => go(`site:${p.id}`) }, svg('braces', 14), 'site settings'),
      h('button', { className: 'btn alt', onclick: () => go('ai') }, svg('bot', 14), 'ai')
    )
  )
  const a = banner(ban)
  const b = spin(don)
  stop = () => (a(), b())
}

const origin = p => {
  try {
    return new URL(p.url || BASE[p.format] || '').origin + '/*'
  } catch {
    return ''
  }
}

const aiView = async el => {
  const id = S.ai.active
  const p = S.ai.profiles[id]
  const root = `ai.profiles.${id}`
  const again = () => render()
  const out = h('pre', { className: 'result' })
  const add = (name, from) => {
    const k = 'p' + Date.now().toString(36)
    S.ai.profiles[k] = { ...structuredClone(from), name }
    S.ai.active = k
    commit(true)
    render()
  }
  const test = async () => {
    out.className = 'result busy'
    out.textContent = 'sending'
    await flush()
    const r = await chrome.runtime.sendMessage({ type: 'test', id })
    out.className = 'result ' + (r.ok ? 'ok' : 'bad')
    out.textContent = r.ok ? `ok ${r.ms}ms\n${r.text}` : r.error
  }
  const f = [
    { k: 'name', t: 'text', p: 'name' },
    { k: 'format', t: 'select', p: 'format', o: FORMATS, re: true, h: 'request and reply shape' },
    { k: 'url', t: 'text', p: 'url', h: 'base url or full endpoint', re: true },
    { k: 'key', t: 'password', p: 'key' },
    { k: 'model', t: 'text', p: 'model' },
    { k: 'caps.image', t: 'toggle', p: 'caps.image', h: 'model reads images' },
    { k: 'caps.audio', t: 'toggle', p: 'caps.audio', h: 'model hears audio' },
    { k: 'caps.video', t: 'toggle', p: 'caps.video', h: 'model watches video, gemini only. off sends frames as images' },
    { k: 'frames', t: 'number', p: 'frames', min: 1, max: 12, h: 'video frames sent as images' },
    { k: 'maxMb', t: 'number', p: 'maxMb', min: 1, max: 50, h: 'size cap per media file' },
    { k: 'unsupported', t: 'select', p: 'unsupported', o: [['skip', 'skip the media'], ['fail', 'stop with an error']], h: 'when the model cannot take the media' },
    { k: 'temperature', t: 'number', p: 'temperature', min: 0, max: 2, step: 0.1 },
    { k: 'maxTokens', t: 'number', p: 'maxTokens', min: 64, max: 65536 },
    { k: 'timeout', t: 'number', p: 'timeout', min: 5, max: 600, h: 'seconds' },
    { k: 'retries', t: 'number', p: 'retries', min: 0, max: 5 },
    { k: 'json', t: 'toggle', p: 'json', h: 'ask for json mode when the format has it' },
    { k: 'effort', t: 'select', p: 'effort', o: [['', 'unset'], ['low', 'low'], ['medium', 'medium'], ['high', 'high']], h: 'reasoning effort, openai format' },
    { k: 'headers', t: 'area', p: 'headers', rows: 2, h: 'json object added to the request headers' },
    { k: 'extra', t: 'area', p: 'extra', rows: 3, h: 'json merged into the body, null removes a key' },
    ...(p.format === 'custom'
      ? [{ k: 'body', t: 'area', p: 'body', rows: 6, h: 'json body. placeholders: system prompt model key temperature maxTokens media images' }]
      : []),
    { k: 'path', t: 'text', p: 'path', h: 'dot path to the reply text, example choices.0.message.content' },
    { k: 'system.mode', t: 'select', p: 'system.mode', o: [['append', 'append to default'], ['replace', 'replace default']], h: 'replace uses only your text and the site prompt' },
    { k: 'system.text', t: 'area', p: 'system.text', rows: 5, h: 'variables: provider schema lang kinds' }
  ]
  const o = origin(p)
  const granted = o ? await chrome.permissions.contains({ origins: [o] }) : false
  el.append(
    h(
      'div',
      { className: 'bar' },
      select(Object.entries(S.ai.profiles).map(([k, v]) => [k, v.name || k]), id, v => {
        S.ai.active = v
        commit(true)
        render()
      }),
      select([['', 'template'], ...PRESETS.map(x => [x.id, x.name])], '', v => {
        const x = PRESETS.find(y => y.id === v)
        if (x) add(x.name, merge(PROFILE, x.patch))
      }),
      h('button', { className: 'btn alt', onclick: () => add('profile', PROFILE_BASE()) }, svg('plus', 14), 'new'),
      h('button', { className: 'btn alt', onclick: () => add(p.name + ' copy', p) }, svg('copy', 14), 'copy'),
      id !== 'default' &&
        h(
          'button',
          {
            className: 'btn alt',
            onclick: () => {
              delete S.ai.profiles[id]
              S.ai.active = 'default'
              commit(true)
              render()
            }
          },
          svg('trash-2', 14),
          'delete'
        ),
      h('button', { className: 'btn', onclick: test }, svg('activity', 14), 'test')
    ),
    out,
    ...bind(f.slice(0, 3), root, again),
    row(
      { k: 'access', h: o || 'set a url first' },
      granted ? 'granted' : '',
      () => {}
    ),
    ...bind(f.slice(3), root, again)
  )
  const acc = el.querySelectorAll('.row')[3]
  const c = acc.querySelector('.c')
  c.replaceChildren(
    granted
      ? h('span', { className: 'key' }, 'granted')
      : h(
          'button',
          {
            className: 'btn alt',
            disabled: !o,
            onclick: async () => {
              if (await chrome.permissions.request({ origins: [o] })) render()
            }
          },
          svg('shield-check', 14),
          'grant'
        )
  )
}

const PROFILE_BASE = () => normalize(null).ai.profiles.default

const responseView = el =>
  el.append(
    ...bind(
      [
        { k: 'lang', t: 'text', p: 'lang', h: 'empty means the language of the question' },
        { k: 'tone', t: 'select', p: 'tone', o: TONES, h: 'applies to essay answers' },
        { k: 'essayMin', t: 'number', p: 'essay.0', min: 1, h: 'words' },
        { k: 'essayMax', t: 'number', p: 'essay.1', min: 1, h: 'words' },
        { k: 'short', t: 'toggle', p: 'short', h: 'short text answers' },
        { k: 'why', t: 'toggle', p: 'why', h: 'ai adds one line of reasoning' },
        { k: 'extra', t: 'area', p: 'extra', rows: 5, h: 'added to every prompt' }
      ],
      'response',
      render
    )
  )

const behaviorView = async el => {
  const cmds = await chrome.commands.getAll()
  const out = h('pre', { className: 'result' })
  const paste = h('textarea', { rows: 4, spellcheck: false, placeholder: 'paste exported settings' })
  const copy = async () => {
    const x = structuredClone(S)
    for (const p of Object.values(x.ai.profiles)) p.key = ''
    await navigator.clipboard.writeText(JSON.stringify(x, null, 2))
    out.className = 'result ok'
    out.textContent = 'settings copied, api keys removed'
  }
  const apply = async () => {
    try {
      const x = normalize(JSON.parse(paste.value))
      for (const [id, p] of Object.entries(x.ai.profiles)) if (!p.key && S.ai.profiles[id]?.key) p.key = S.ai.profiles[id].key
      S = x
      for (const p of P) S.sites[p.id] = merge(SITE, S.sites[p.id])
      await commit(true)
      bar()
      render()
    } catch (e) {
      out.className = 'result bad'
      out.textContent = `import failed: ${e.message}`
    }
  }
  el.append(
    ...bind(
      [
        { k: 'on', t: 'toggle', p: 'on', h: 'master switch', re: true },
        { k: 'mode', t: 'select', p: 'mode', o: [['fill', 'fill the page'], ['show', 'show answers only']] },
        { k: 'auto', t: 'toggle', p: 'auto', h: 'solve each new question by itself, off means the icon or a hotkey starts it' },
        { k: 'batch', t: 'select', p: 'batch', o: [['all', 'all questions in one prompt'], ['each', 'one prompt per question'], ['chunk', 'groups of chunk size']] },
        { k: 'chunk', t: 'number', p: 'chunk', min: 1, max: 100, h: 'questions per prompt when batch is chunk' },
        { k: 'delayMin', t: 'number', p: 'delay.0', min: 0, h: 'ms before an answer is applied' },
        { k: 'delayMax', t: 'number', p: 'delay.1', min: 0, h: 'ms' },
        { k: 'cache', t: 'toggle', p: 'cache', h: 'reuse answers for repeated questions' },
        { k: 'update', t: 'toggle', p: 'update', h: 'check github every 12 hours' },
        { k: 'autosync', t: 'toggle', p: 'autosync', h: 'replace changed files by itself, needs the folder chosen once in update.md' },
        { k: 'hotkey.solve', t: 'key', p: 'keys.solve', h: 'in-page key, needs a modifier, esc clears' },
        { k: 'hotkey.toggle', t: 'key', p: 'keys.toggle', h: 'turns the current provider on or off' },
        { k: 'overlay.style', t: 'select', p: 'overlay.style', o: [['full', 'icon and log'], ['icon', 'icon only, says done'], ['none', 'hidden']], h: 'hidden still works with hotkeys and auto' },
        { k: 'overlay.pos', t: 'select', p: 'overlay.pos', o: POS },
        { k: 'overlay.seconds', t: 'number', p: 'overlay.seconds', min: 1, max: 60 }
      ],
      'global',
      () => (bar(), render())
    ),
    line(
      'browser shortcuts',
      'work on any tab. change them in chrome',
      h(
        'div',
        { className: 'pw' },
        h('span', { className: 'key' }, cmds.filter(c => c.name !== '_execute_action').map(c => `${c.name} ${c.shortcut || 'unset'}`).join('  ')),
        h('button', { className: 'btn alt', onclick: () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }) }, 'change')
      )
    ),
    line('import', 'keys already saved are kept', paste),
    h('div', { className: 'actions' }, h('button', { className: 'btn alt', onclick: apply }, svg('check', 14), 'apply import'), h('button', { className: 'btn alt', onclick: copy }, svg('copy', 14), 'copy settings')),
    out,
    h(
      'div',
      { className: 'actions' },
      h(
        'button',
        {
          className: 'btn alt',
          onclick: async e => {
            const b = e.currentTarget
            b.lastChild.textContent = 'checking'
            const r = await chrome.runtime.sendMessage({ type: 'update' })
            news = r.found || null
            b.lastChild.textContent = r.ok ? (news ? `${news.version} available` : 'up to date') : 'check failed'
            status()
          }
        },
        svg('activity', 14),
        'check update'
      ),
      h('button', { className: 'btn alt', onclick: () => cacheClear() }, svg('trash-2', 14), 'clear cache'),
      h(
        'button',
        {
          className: 'btn alt',
          onclick: async () => {
            if (!confirm('Reset all settings?')) return
            S = normalize(null)
            for (const p of P) S.sites[p.id] = merge(SITE, S.sites[p.id])
            await commit(true)
            bar()
            render()
          }
        },
        svg('x', 14),
        'reset all'
      )
    )
  )
}

const siteView = async (el, id) => {
  const p = P.find(x => x.id === id)
  if (!p) return el.append(h('div', { className: 'err' }, 'unknown provider'))
  const site = S.sites[id]
  const root = `sites.${id}`
  const m = Object.entries(p.media).filter(x => x[1]).map(x => x[0])
  el.append(
    h(
      'div',
      { className: 'meta' },
      ...[
        ['name', p.name],
        ['hosts', p.hosts.join(', ')],
        ['paths', p.paths.length ? p.paths.join(' ') : 'all'],
        ['types', p.types.join(' ')],
        ['media', m.length ? m.join(' ') : 'none']
      ].map(([k, v]) => h('div', {}, h('b', {}, k), h('span', {}, v)))
    ),
    ...bind([{ k: 'on', t: 'toggle', p: 'on', h: 'enable this provider', re: true }], root, () => (bar(), render())),
    ...p.hosts.map(host =>
      row({ k: `host ${host}`, t: 'toggle', h: 'turn off to skip this domain' }, !site.off.includes(host), v => {
        site.off = v ? site.off.filter(x => x !== host) : [...site.off, host]
        commit()
      })
    ),
    ...p.types.map(kind =>
      row({ k: `type ${kind}`, t: 'toggle', h: 'allowed answer type' }, site.types[kind] !== false, v => {
        site.types[kind] = v
        commit()
      })
    ),
    ...bind(
      [
        { k: 'profile', t: 'select', p: 'profile', o: [['', 'use active'], ...Object.entries(S.ai.profiles).map(([k, v]) => [k, v.name || k])] },
        { k: 'mode', t: 'select', p: 'mode', o: [['', 'inherit'], ['fill', 'fill the page'], ['show', 'show answers only']] },
        { k: 'auto', t: 'select', p: 'auto', o: [['', 'inherit'], ['on', 'on'], ['off', 'off']] },
        { k: 'batch', t: 'select', p: 'batch', o: [['', 'inherit'], ['all', 'all in one prompt'], ['each', 'one prompt per question'], ['chunk', 'groups of chunk size']] },
        { k: 'prompt', t: 'area', p: 'prompt', rows: 5, h: 'extra instructions for this provider only' }
      ],
      root,
      render
    )
  )
  if (p.custom) await domains(el, p, site)
}

const domains = async (el, p, site) => {
  const area = h('textarea', { rows: 3, spellcheck: false, value: site.hosts.join('\n'), placeholder: 'moodle.myschool.edu' })
  const list = () => [...new Set(area.value.split(/\s+/).map(cleanHost).filter(Boolean))]
  const origins = () => list().flatMap(x => [`*://${x}/*`, `*://*.${x}/*`])
  const ok = list().length ? await chrome.permissions.contains({ origins: origins() }) : false
  area.oninput = () => {
    site.hosts = list()
    commit()
  }
  const grant = h(
    'button',
    {
      className: 'btn alt',
      onclick: async () => {
        site.hosts = list()
        await commit(true)
        if (site.hosts.length && (await chrome.permissions.request({ origins: origins() }))) render()
      }
    },
    svg('shield-check', 14),
    ok ? 'granted' : 'grant access'
  )
  el.querySelector('.meta').after(line('domains', 'one per line. this provider runs only on these sites', h('div', {}, area, h('div', { className: 'actions' }, grant))))
}

const promptView = el => {
  const p = here.p || { id: '', name: 'this site', hint: '', types: KINDS }
  const e = effective(S, p)
  const kinds = e.types.length ? e.types : p.types
  el.append(
    h('pre', { className: 'doc' }, system({ provider: p, kinds, response: e.response, profile: e.profile, site: e.site, media: false })),
    h('pre', { className: 'doc' }, '{"questions":[{"id":"q1","kind":"single","text":"...","options":["...","..."]}]}')
  )
}

const pad = n => String(n).padStart(2, '0')

const logView = async el => {
  const list = await logs()
  el.append(
    h('div', { className: 'actions' }, h('button', { className: 'btn alt', onclick: async () => (await logClear(), render()) }, svg('trash-2', 14), 'clear')),
    h(
      'div',
      { className: 'logs' },
      ...list
        .slice()
        .reverse()
        .map(x => {
          const d = new Date(x.t)
          return h('div', {}, h('time', {}, `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`), h('em', { className: x.l }, x.l), h('span', {}, x.m))
        }),
      list.length ? null : h('span', {}, 'empty')
    )
  )
}

const srcView = async (el, path) => {
  const r = await fetch(chrome.runtime.getURL(`providers/${path}`))
  if (!r.ok) throw new Error(`cannot read ${path}`)
  el.append(code(await r.text()))
}

const updateView = async el => {
  const out = h('pre', { className: 'result' })
  const say = (t, c = 'busy') => {
    out.className = 'result ' + c
    out.textContent = t
  }
  const can = 'showDirectoryPicker' in window
  const tab = fluid || new URLSearchParams(location.search).has('tab')
  const run = fn => async () => {
    try {
      await fn()
    } catch (e) {
      say(e.name === 'AbortError' ? 'cancelled' : e.message, e.name === 'AbortError' ? 'busy' : 'bad')
    }
  }
  const check = run(async () => {
    say('checking')
    const r = await chrome.runtime.sendMessage({ type: 'update' })
    if (!r.ok) throw new Error(r.error)
    news = r.found || null
    say(news ? `version ${news.version} is available` : 'up to date, selectors refreshed', 'ok')
    status()
  })
  const sync = pickNew =>
    run(async () => {
      say('opening folder')
      let dir = pickNew ? null : await saved()
      if (!dir) dir = await showDirectoryPicker({ id: '4solve', mode: 'readwrite' })
      if (!(await ready(dir, true))) throw new Error('write access was not granted')
      await verify(dir)
      await remember(dir)
      say('comparing with github')
      const todo = await plan(dir)
      if (!todo.length) return say('every file is already up to date', 'ok')
      await applySync(dir, todo, (n, t, f) => say(`writing ${n}/${t} ${f}`))
      say(`${todo.length} files written, reloading`, 'ok')
      setTimeout(() => chrome.runtime.reload(), 900)
    })
  const pack = run(async () => {
    const files = await tree()
    const out2 = []
    for (let i = 0; i < files.length; i++) {
      say(`downloading ${i + 1}/${files.length}`)
      const bytes = await pull(files[i].path)
      if ((await blobSha(bytes)) !== files[i].sha) throw new Error(`${files[i].path} changed while downloading, try again in a minute`)
      out2.push({ path: files[i].path, bytes })
    }
    const v = JSON.parse(new TextDecoder().decode(out2.find(f => f.path === 'manifest.json').bytes)).version
    const a = h('a', { href: URL.createObjectURL(new Blob([zip(out2)], { type: 'application/zip' })), download: `4solve-${v}.zip` })
    document.body.append(a)
    a.click()
    a.remove()
    say(`saved 4solve-${v}.zip, install it with the zip option of your browser`, 'ok')
  })
  const st = await updateState()
  el.append(
    h(
      'div',
      { className: 'meta' },
      ...[
        ['current', chrome.runtime.getManifest().version],
        ['latest', st.found ? st.found.version : 'same or not checked'],
        ['source', 'github ArchIsDead/4solve, branch main'],
        ['file sync', can ? (tab ? 'available' : 'open as a tab first') : 'not supported by this browser'],
        ['selectors', 'refreshed by every check']
      ].map(([k, v]) => h('div', {}, h('b', {}, k), h('span', {}, v)))
    ),
    h(
      'div',
      { className: 'actions wrap' },
      h('button', { className: 'btn', onclick: check }, svg('activity', 14), 'check'),
      can && tab && h('button', { className: 'btn', onclick: sync(false) }, svg('zap', 14), 'sync files'),
      can && tab && h('button', { className: 'btn alt', onclick: sync(true) }, svg('folder', 14), 'choose folder'),
      can && !tab && h('button', { className: 'btn alt', onclick: () => chrome.tabs.create({ url: location.pathname + '?tab=1' }) }, svg('file', 14), 'open as tab'),
      h('button', { className: 'btn alt', onclick: pack }, svg('copy', 14), 'download zip')
    ),
    out
  )
}

const views = {
  update: updateView, main, ai: aiView, response: responseView, behavior: behaviorView, prompt: promptView, log: logView, site: siteView, src: srcView }

const render = async () => {
  const my = ++seq
  stop()
  stop = () => {}
  tabs()
  side()
  status()
  const el = h('section', { className: 'pane' })
  const [k, ...r] = active.split(':')
  try {
    await views[k](el, r.join(':'))
  } catch (e) {
    el.append(h('div', { className: 'err' }, e.message))
  }
  if (my !== seq) return
  $('#pane').replaceChildren(el)
}

const boot = async () => {
  const [s, list] = await Promise.all([load(), providers()])
  S = s
  P = list
  news = (await updateState()).found
  for (const p of P) S.sites[p.id] = merge(SITE, S.sites[p.id])
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (t?.url) {
    const u = new URL(t.url)
    here = { tab: t.id, href: t.url, host: /^https?:$/.test(u.protocol) ? u.hostname : '', p: forUrl(P, t.url, extraHosts(S)) }
  }
  open = open.filter(id => {
    try {
      meta(id)
      return true
    } catch {
      return false
    }
  })
  if (!open.length) open = ['main']
  if (!open.includes(active)) active = open[0]
  if (matchMedia('(max-width: 640px)').matches) $('#app').classList.add('min')
  bar()
  render()
}

boot()
