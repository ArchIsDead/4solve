import { readdir, readFile, access } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { build } from './index.mjs'
import { KINDS, PROFILE } from '../src/core/defaults.js'
import { forUrl, hostMatches, cleanHost } from '../src/core/match.js'
import { parse } from '../src/core/parse.js'
import { system, user } from '../src/core/prompt.js'
import { request, read, fill } from '../src/core/formats.js'
import { normalize, merge } from '../src/core/store.js'
import { names } from '../src/ui/icons.js'
import { newer, blobSha } from '../src/core/update.js'
import { crc32, zip } from '../src/core/zip.js'
import { PRESETS } from '../src/core/presets.js'
import { chord, valid } from '../src/kit/keys.js'

const root = new URL('../', import.meta.url)
const rd = p => readFile(new URL(p, root), 'utf8')
const fails = []
const ok = (c, m) => {
  if (!c) fails.push(m)
}
const walk = async (d, out = []) => {
  for (const e of await readdir(new URL(d, root), { withFileTypes: true })) {
    if (e.isDirectory()) await walk(`${d}${e.name}/`, out)
    else out.push(`${d}${e.name}`)
  }
  return out
}
const regex = r => {
  try {
    new RegExp(r)
    return true
  } catch {
    return false
  }
}

const { list, manifest } = await build()
const HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/
const REQ = ['provider.json', 'selectors.js', 'scan.js', 'apply.js']

const extra = Object.fromEntries(list.filter(p => p.custom).map(p => [p.id, p.testHosts || []]))

for (const p of list) {
  const own = await readdir(new URL(`providers/${p.id}/`, root))
  for (const f of REQ) ok(own.includes(f), `${p.id}: missing ${f}`)
  const raw = JSON.parse(await rd(`providers/${p.id}/provider.json`))
  ok(raw.id === p.id, `${p.id}: id must equal the folder name`)
  ok(typeof raw.name === 'string' && raw.name, `${p.id}: name`)
  ok(names.includes(raw.icon), `${p.id}: icon ${raw.icon} is not in src/ui/icons.js`)
  ok(Array.isArray(raw.hosts) && (raw.hosts.length || raw.custom) && raw.hosts.every(h => HOST.test(h)), `${p.id}: hosts must be bare lowercase domains, or empty with custom true`)
  ok(!raw.custom || (raw.testHosts?.length && raw.testHosts.every(h => HOST.test(h))), `${p.id}: custom providers need testHosts`)
  ok(Array.isArray(raw.types) && raw.types.length && raw.types.every(k => KINDS.includes(k)), `${p.id}: types must come from ${KINDS.join(' ')}`)
  ok(['image', 'audio', 'video'].every(k => typeof raw.media?.[k] === 'boolean'), `${p.id}: media needs image audio video booleans`)
  ok((raw.needs || []).every(n => raw.media?.[n] === true), `${p.id}: needs must be media the provider supports`)
  ok([...(raw.paths || []), ...(raw.exclude || [])].every(regex), `${p.id}: bad regex in paths or exclude`)
  ok(raw.samples?.match?.length && raw.samples?.reject?.length, `${p.id}: samples.match and samples.reject are required`)
  for (const u of raw.samples?.match || []) ok(forUrl(list, u, extra)?.id === p.id, `${p.id}: should match ${u}`)
  for (const u of raw.samples?.reject || []) ok(forUrl(list, u, extra)?.id !== p.id, `${p.id}: should reject ${u}`)
}

ok((await rd('providers/index.json')) === JSON.stringify(list, null, 2) + '\n', 'providers/index.json is stale, run node tools/index.mjs')
const m = JSON.parse(await rd('manifest.json'))
ok(JSON.stringify(m.host_permissions) === JSON.stringify(manifest.host_permissions), 'manifest hosts are stale, run node tools/index.mjs')
const readme = await rd('README.md')
ok(readme.startsWith('# 4ndra\n\nIn Progress..\n'), 'README.md must start with the 4ndra title and In Progress..')

const has = p => access(new URL(p, root)).then(() => true, () => false)
const files = [...(await walk('src/')), ...(await walk('providers/')), ...(await walk('tools/')), 'manifest.json', 'README.md']
if (await has('PROMPT.md')) files.push('PROMPT.md')
const DASH = String.fromCharCode(0x2014)
for (const f of files) {
  const s = await rd(f)
  ok(!s.includes(DASH), `${f}: em dash`)
  ok(!/\p{Extended_Pictographic}/u.test(s), `${f}: emoji`)
  if (/\.(m?js)$/.test(f)) {
    ok(!/^\s*(\/\/|\/\*)/m.test(s), `${f}: comment`)
    if (!f.startsWith('tools/')) ok(!/\s\/\/\s/.test(s), `${f}: trailing comment`)
    const r = spawnSync(process.execPath, ['--check', new URL(f, root).pathname], { encoding: 'utf8' })
    ok(r.status === 0, `${f}: syntax ${r.stderr.split('\n')[0]}`)
  }
  if (f.endsWith('.css')) ok(!s.includes('/*'), `${f}: comment`)
  if (f.endsWith('.html')) ok(!s.includes('<!--'), `${f}: comment`)
}

ok(hostMatches('a.kahoot.it', 'kahoot.it') && hostMatches('kahoot.it', 'kahoot.it') && !hostMatches('xkahoot.it', 'kahoot.it'), 'hostMatches')

const qs = [
  { id: 'q1', kind: 'single', text: 'x', options: ['a', 'b', 'c'] },
  { id: 'q2', kind: 'multi', text: 'y', options: ['a', 'b', 'c'] },
  { id: 'q3', kind: 'text', text: 'z', options: [] },
  { id: 'q4', kind: 'order', text: 'o', options: ['a', 'b', 'c'] }
]
const got = parse(
  '<think>hmm</think>```json\n{"answers":[{"id":"q1","choice":[2,3]},{"id":"q2","choice":["a","c",9]},{"id":"q3","text":" hi "},{"id":"q9","choice":[1]},{"id":"q4","choice":[3,1,2]}]}\n```',
  qs
)
ok(JSON.stringify(got.q1.choice) === '[1]', 'parse single takes one')
ok(JSON.stringify(got.q2.choice) === '[0,2]', 'parse multi maps labels and drops bad index')
ok(got.q3.text === 'hi' && !got.q9, 'parse text and unknown ids')
ok(JSON.stringify(got.q4.choice) === '[2,0,1]', 'parse order')
const pt = parse('{"answers":[{"id":"p1","x":0.25,"y":"60","text":"MADE"},{"id":"p2","x":200,"y":0.5},{"id":"p3","point":[0.1,0.9]},{"id":"p4","x":"a","y":1}]}', [1, 2, 3, 4].map(n => ({ id: `p${n}`, kind: 'point', text: '', options: [] })))
ok(pt.p1.point[1] === 0.6 && pt.p1.text === 'MADE' && pt.p3.point[0] === 0.1 && !pt.p4 && pt.p2.point[0] === 1, 'parse point')
ok(Object.keys(parse('[{"id":"q1","choice":[1]}]', qs)).length === 1, 'parse bare array')

const sys = system({ provider: { name: 'Demo', hint: '' }, kinds: ['single', 'essay'], response: normalize(null).response, profile: PROFILE, site: { prompt: '' }, media: false })
ok(sys.includes('Demo') && sys.includes('Essay answers: 80 to 160 words'), 'system prompt')
ok(JSON.parse(user(qs, { q1: ['q1 image 1'] })).questions[0].media[0] === 'q1 image 1', 'user prompt media labels')

const base = { ...PROFILE, url: 'https://x.test/v1', model: 'm' }
const a = request({ ...base, extra: '{"max_tokens":null,"max_completion_tokens":50}' }, 's', 'u', [])
ok(a.url === 'https://x.test/v1/chat/completions' && !('max_tokens' in a.body) && a.body.max_completion_tokens === 50, 'openai request and extra')
ok(request({ ...base, format: 'anthropic', url: '' }, 's', 'u', []).url === 'https://api.anthropic.com/v1/messages', 'anthropic url')
ok(request({ ...base, format: 'gemini', url: '' }, 's', 'u', []).url.endsWith('/models/m:generateContent'), 'gemini url')
const img = [{ type: 'image', label: 'q1 image 1', mime: 'image/png', b64: 'AA' }, { type: 'audio', label: 'q1 audio 1', mime: 'audio/mpeg', b64: 'AA' }]
ok(request({ ...base, format: 'anthropic' }, 's', 'u', img).body.messages[0].content.length === 3, 'anthropic drops audio')
ok(request({ ...base, format: 'gemini' }, 's', 'u', img).body.contents[0].parts.length === 5, 'gemini keeps media')
const c = request({ ...base, format: 'custom', body: '{"m":"{{model}}","p":["{{prompt}}"],"n":"{{maxTokens}}"}', headers: '{"k":"{{key}}"}', key: 'K' }, 's', 'u', [])
ok(c.body.m === 'm' && c.body.p[0] === 'u' && c.body.n === 2048 && c.headers.k === 'K', 'custom template')
ok(fill({ a: ['{{x}} and {{x}}'] }, { x: 1 }).a[0] === '1 and 1', 'fill inline')
ok(read(base, { choices: [{ message: { content: 'hi' } }] }) === 'hi', 'read openai')
ok(read({ ...base, format: 'gemini' }, { candidates: [{ content: { parts: [{ text: 'a' }, { text: 'b' }] } }] }) === 'ab', 'read gemini')
ok(read({ ...base, format: 'anthropic' }, { content: [{ type: 'text', text: 'z' }] }) === 'z', 'read anthropic')
ok(read({ ...base, path: 'a.0.b' }, { a: [{ b: 'p' }] }) === 'p', 'read path')

const n1 = normalize({ global: { delay: [1, 2] }, ai: { profiles: { x: { name: 'x' } } } })
const n2 = normalize(null)
ok(n1.ai.profiles.x.caps.image === false && n1.ai.profiles.default && n2.global.delay[0] === 400, 'normalize')
ok(newer('1.10.0', '1.9.9') && newer('v2.0', '1.9.9') && !newer('1.0.0', '1.0.0') && !newer('0.9', '1.0.0'), 'newer')
for (const x of PRESETS) {
  try {
    const r = request({ ...merge(PROFILE, x.patch), key: 'k' }, 's', 'u', [])
    ok(x.id === 'custom' || r.url.startsWith('http'), `preset ${x.id}: url`)
  } catch (e) {
    fails.push(`preset ${x.id}: ${e.message}`)
  }
}
ok(request({ ...merge(PROFILE, PRESETS[0].patch), key: 'k' }, 's', 'u', []).url === 'https://api.deepseek.com/chat/completions', 'deepseek url')
ok(chord({ key: 's', code: 'KeyS', altKey: true }) === 'Alt+S' && chord({ key: 'S', code: 'KeyS', altKey: true, shiftKey: true }) === 'Alt+Shift+S', 'chord')
ok(chord({ key: 'Shift', code: 'ShiftLeft', shiftKey: true }) === '' && valid('Ctrl+Alt+K') && !valid('S') && !valid(''), 'chord rules')
ok(JSON.parse(await rd('manifest.json')).description === 'Open Source Quiz&Forms Solver Tool', 'manifest description')
ok(crc32(new TextEncoder().encode('123456789')) === 0xcbf43926, 'crc32')
ok((await blobSha(new TextEncoder().encode('hello\n'))) === 'ce013625030ba8dba906f756967f9e9ca394464a', 'git blob sha')
const z = zip([{ path: 'a/b.txt', bytes: new TextEncoder().encode('hi') }])
ok(z[0] === 0x50 && z[1] === 0x4b && z[z.length - 22] === 0x50 && z[z.length - 21] === 0x4b && z[z.length - 20] === 5, 'zip layout')
ok(cleanHost(' HTTPS://Moodle.School.edu:8443/my/ ') === 'moodle.school.edu' && cleanHost('localhost') === '' && cleanHost('a b.c') === '', 'cleanHost')
ok(forUrl(list, 'https://lms.school.edu/mod/quiz/attempt.php?a=1', { moodle: ['school.edu'] })?.id === 'moodle' && forUrl(list, 'https://lms.school.edu/mod/quiz/attempt.php?a=1')?.id !== 'moodle', 'custom hosts')
ok(merge({ a: { b: 1 } }, { a: { c: 2 } }).a.b === 1, 'merge')

if (fails.length) {
  console.log(fails.map(f => `fail ${f}`).join('\n'))
  process.exit(1)
}
console.log(`ok ${list.length} providers ${files.length} files`)
