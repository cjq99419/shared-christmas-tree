import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

const origin = new URL(process.argv[2]).origin
const endpoint = new URL('/api/gift', origin)
const raw = Buffer.from(' {\n "message": "Aurora smoke 🎄" }\n')
const audio = randomBytes(128)
const check = async (url, status, options) => {
  const response = await fetch(url, { redirect: 'manual', ...options })
  assert.equal(response.status, status)
  return response
}
const health = await check(new URL('/healthz', origin), 200)
assert.equal((await health.json()).db, 'up')
const created = await check(endpoint, 200, { method: 'POST', body: raw, headers: { 'content-type': 'application/json' } })
const { id } = await created.json()
assert.match(id, /^[a-f0-9]{16}$/)
endpoint.searchParams.set('id', id)
async function download(url, expected, mime) {
  const redirect = await check(url, 302)
  const target = new URL(redirect.headers.get('location'))
  const res = await check(target, 200, { headers: { origin } })
  assert.equal(res.headers.get('access-control-allow-origin'), origin)
  assert.equal(res.headers.get('content-type').split(';')[0], mime)
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), expected)
  target.search = ''
  assert.ok([401, 403, 404].includes((await fetch(target, { redirect: 'manual' })).status))
  return redirect.headers.get('location')
}
const signed = []
try {
  signed.push(await download(endpoint, raw, 'application/json'))
  await check(endpoint, 200, { method: 'PUT', body: audio, headers: { 'content-type': 'audio/mpeg' } })
  signed.push(await download(`${endpoint}&audio=1`, audio, 'audio/mpeg'))
} finally { await check(endpoint, 200, { method: 'DELETE' }) }
await check(endpoint, 404)
for (const url of signed) assert.ok([403, 404].includes((await fetch(url)).status))
console.log('PASS health, JSON/audio redirects, CORS, exact bytes, private reads and deletion')
