import { load, save, effective, isOn, merge, extraHosts } from './core/store.js'
import { SITE } from './core/defaults.js'
import { providers } from './core/registry.js'
import { forUrl } from './core/match.js'
import { solve, probe } from './core/solve.js'
import { log } from './core/log.js'
import { check, hotFor } from './core/update.js'
import { autosync } from './core/sync.js'

const urls = hosts => hosts.flatMap(h => [`*://${h}/*`, `*://*.${h}/*`])
let timer
let seen = ''

const register = async force => {
  const [s, list] = await Promise.all([load(), providers()])
  const live = []
  for (const p of list) {
    const hosts = [...p.hosts, ...merge(SITE, s.sites[p.id]).hosts]
    if (!hosts.length) continue
    const matches = urls(hosts)
    if (p.custom && !(await chrome.permissions.contains({ origins: matches }))) continue
    live.push({ id: p.id, matches, frames: !!p.frames })
  }
  const have = (await chrome.scripting.getRegisteredContentScripts()).map(x => x.id).sort().join()
  const want = live.map(x => `p-${x.id}`).sort().join()
  if (!force && have === want) return
  if (have) await chrome.scripting.unregisterContentScripts({ ids: have.split(',') })
  if (!live.length) return
  await chrome.scripting.registerContentScripts(
    live.map(x => ({ id: `p-${x.id}`, matches: x.matches, js: ['src/content/main.js'], runAt: 'document_idle', allFrames: x.frames, persistAcrossSessions: true }))
  )
  for (const x of live) {
    for (const t of await chrome.tabs.query({ url: x.matches })) {
      chrome.scripting.executeScript({ target: { tabId: t.id, allFrames: x.frames }, files: ['src/content/main.js'] }).catch(() => {})
    }
  }
}

const state = async href => {
  const [s, list] = await Promise.all([load(), providers()])
  const p = forUrl(list, href, extraHosts(s))
  if (!p) return { provider: null }
  const e = effective(s, p)
  const pr = e.profile
  return {
    provider: { id: p.id, name: p.name, needs: p.needs || [] },
    on: isOn(s, p, new URL(href).hostname),
    mode: e.mode,
    auto: e.auto,
    batch: e.batch,
    chunk: e.chunk,
    keys: s.global.keys,
    delay: s.global.delay,
    overlay: s.global.overlay,
    types: e.types,
    strict: pr.unsupported === 'fail',
    hot: await hotFor(p.id),
    caps: { ...pr.caps, frames: pr.frames, maxMb: pr.maxMb }
  }
}

const flip = async href => {
  const [s, list] = await Promise.all([load(), providers()])
  const p = forUrl(list, href, extraHosts(s))
  if (!p) return null
  const site = merge(SITE, s.sites[p.id])
  s.sites[p.id] = { ...site, on: !site.on }
  await save(s)
  log('info', `${p.id} ${site.on ? 'off' : 'on'}`)
  return !site.on
}

chrome.runtime.onMessage.addListener((m, from, reply) => {
  const job = {
    state: () => state(m.href),
    solve: () => solve(m),
    test: () => probe(m.id),
    capture: async () => ({ ok: true, url: await chrome.tabs.captureVisibleTab(from.tab.windowId, { format: 'jpeg', quality: 90 }) }),
    toggle: async () => ({ ok: true, on: await flip(m.href) }),
    update: async () => ({ ok: true, found: await check() }),
    log: () => log(m.level, m.text)
  }[m.type]
  if (!job) return false
  Promise.resolve()
    .then(job)
    .then(r => reply(r ?? { ok: true }), e => {
      if (m.type === 'solve') log('error', e.message)
      reply({ ok: false, error: e.message })
    })
  return true
})

chrome.commands.onCommand.addListener(async cmd => {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!t?.url) return
  if (cmd === 'solve') return chrome.tabs.sendMessage(t.id, { type: 'run' }).catch(() => {})
  if (cmd === 'toggle') await flip(t.url)
})

chrome.storage.onChanged.addListener(c => {
  if (!c['4s']) return
  clearTimeout(timer)
  timer = setTimeout(async () => {
    const s = await load()
    const sig = JSON.stringify(Object.entries(s.sites).map(([id, v]) => [id, v.hosts]))
    if (sig === seen) return
    seen = sig
    register(true).catch(e => log('error', e.message))
  }, 400)
})

chrome.permissions.onAdded.addListener(() => register(true).catch(e => log('error', e.message)))

const poll = async () => {
  const s = await load()
  if (!s.global.update) return
  const found = await check().catch(e => (log('error', e.message), null))
  if (!found || !s.global.autosync) return
  const n = await autosync().catch(e => (log('error', `sync ${e.message}`), 0))
  if (n) {
    log('info', `synced ${n} files`)
    chrome.runtime.reload()
  }
}

const boot = force => {
  register(force).catch(e => log('error', e.message))
  chrome.alarms.create('update', { delayInMinutes: 1, periodInMinutes: 720 })
}

chrome.alarms.onAlarm.addListener(a => a.name === 'update' && poll())
chrome.runtime.onInstalled.addListener(() => boot(true))
chrome.runtime.onStartup.addListener(() => boot(false))
