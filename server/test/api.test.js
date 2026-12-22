import { test } from 'node:test'
import assert from 'node:assert/strict'
import { app } from '../src/app.js'
import { randomBytes } from 'node:crypto'

function setup(context, extra = {}) {
  const records = new Map()
  const repo = {
    ping() {}, create(body) {
      const id = randomBytes(8).toString('hex')
      records.set(id, { body }); return id
    },
    link(id, audio) {
      const row = records.get(id)
      if (row?.expired) throw Error('expired')
      if (!row || (audio && !row.audio)) throw Error(audio ? 'audio-not-found' : 'not-found')
      return `https://bucket.example/gift/${id}/${audio ? 'audio' : 'payload.json'}`
    },
    audio(id, body, type) {
      if (!records.has(id)) throw Error('not-found')
      Object.assign(records.get(id), { audio: body, type })
    },
    remove(id) { records.delete(id) }, async eraseExpired(id) { records.delete(id) }
  }
  const api = app({ minute: 120, writeMinute: 20, writeDay: 300, jsonMax: 6291456,
    audioMax: 8388608, ...extra }, repo)
  context.after(() => api.close())
  const send = (method, suffix = '', payload, type) => api.inject({ method, url: `/api/gift${suffix}`,
    payload, headers: type ? { 'content-type': type } : {} })
  return { records, api, send, repo }
}
test('分享 JSON、音频及幂等删除', async context => {
  const { send, records } = setup(context)
  const raw = ' { "message": "圣诞快乐" } \n'
  const created = await send('POST', '', raw, 'application/json')
  assert.equal(created.statusCode, 200)
  const { id } = created.json()
  assert.match(id, /^[a-f0-9]{16}$/)
  assert.deepEqual(records.get(id).body, Buffer.from(raw))
  const query = `?id=${id}`
  assert.equal((await send('GET', query)).statusCode, 302)
  assert.equal((await send('GET', query + '&audio=1')).json().error, 'audio-not-found')
  const audio = Buffer.from([0, 255, 9])
  assert.equal((await send('PUT', query, audio, 'audio/mpeg')).statusCode, 200)
  assert.deepEqual(records.get(id).audio, audio)
  assert.equal(records.get(id).type, 'audio/mpeg')
  assert.match((await send('GET', query + '&audio=1')).headers.location, /\/audio$/)
  for (let attempt = 0; attempt < 2; attempt++) assert.equal((await send('DELETE', query)).statusCode, 200)
  assert.deepEqual((await send('GET', query)).json(), { error: 'not-found' })
})
test('校验格式、大小、方法与过期状态', async context => {
  const { send, records } = setup(context)
  const query = '?id=0000000000000000'
  const cases = [
    ['GET', '?id=bad', undefined, undefined, 400, 'bad-id'],
    ['PUT', '?id=bad', 'a', 'audio/mpeg', 400, 'bad-id'],
    ['DELETE', '?id=bad', undefined, undefined, 400, 'bad-id'],
    ['PUT', query, 'a', 'text/plain', 415, 'bad-audio'],
    ['POST', '', '{', 'application/json', 400, 'bad-json'],
    ['POST', '', Buffer.alloc(6291457), 'application/json', 413, 'too-large'],
    ['PUT', query, Buffer.alloc(8388609), 'audio/mpeg', 413, 'audio-too-large'],
    ['PATCH', '', undefined, undefined, 405, 'method']
  ]
  for (const [method, suffix, payload, type, status, error] of cases) {
    const res = await send(method, suffix, payload, type)
    assert.equal(res.statusCode, status); assert.deepEqual(res.json(), { error })
  }
  records.set('0000000000000000', { expired: true })
  assert.equal((await send('GET', query)).statusCode, 410)
  assert.equal(records.size, 0)
})
test('写限流不影响健康探针；DB 故障可见', async context => {
  const { send, api, repo } = setup(context, { writeDay: 1 })
  await send('POST', '', '{}', 'application/json')
  const limited = await send('POST', '', '{}', 'application/json')
  assert.equal(limited.statusCode, 429); assert.ok(limited.headers['retry-after'])
  assert.equal((await api.inject('/healthz')).json().db, 'up')
  repo.ping = () => { throw Error('down') }
  assert.equal((await api.inject('/healthz')).statusCode, 503)
})
