import { load, save, effective, isOn, merge } from './core/store.js'
import { SITE } from './core/defaults.js'
import { providers } from './core/registry.js'
import { forUrl } from './core/match.js'
import { solve, probe } from './core/solve.js'
import { log } from './core/log.js'
import { check } from './core/update.js'

const urls = p => p.hosts.flatMap(h => [`*://${h}/*`, `*://*.${h}/*`])

const register = async force => {
  const list = await providers()
  const have = (await chrome.scripting.getRegisteredContentScripts()).map(x => x.id).sort().join()
  const want = list.map(p => `p-${p.id}`).sort().join()
  if (!force && have === want) return
  if (have) await chrome.scripting.unregisterContentScripts({ ids: have.split(',') })
  await chrome.scripting.registerContentScripts(
    list.map(p => ({ id: `p-${p.id}`, matches: urls(p), js: ['src/content/main.js'], runAt: 'document_idle', allFrames: !!p.frames, persistAcrossSessions: true }))
  )
  for (const p of list) {
    for (const t of await chrome.tabs.query({ url: urls(p) })) {
      chrome.scripting.executeScript({ target: { tabId: t.id, allFrames: !!p.frames }, files: ['src/content/main.js'] }).catch(() => {})
    }
  }
}

const state = async href => {
  const [s, list] = await Promise.all([load(), providers()])
  const p = forUrl(list, href)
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
    caps: { ...pr.caps, frames: pr.frames, maxMb: pr.maxMb }
  }
}

const flip = async href => {
  const [s, list] = await Promise.all([load(), providers()])
  const p = forUrl(list, href)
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

const poll = async () => {
  const s = await load()
  if (s.global.update) await check().catch(e => log('error', e.message))
}

const boot = force => {
  register(force).catch(e => log('error', e.message))
  chrome.alarms.create('update', { delayInMinutes: 1, periodInMinutes: 720 })
}

chrome.alarms.onAlarm.addListener(a => a.name === 'update' && poll())
chrome.runtime.onInstalled.addListener(() => boot(true))
chrome.runtime.onStartup.addListener(() => boot(false))
