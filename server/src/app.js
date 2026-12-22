import Fastify, { LogController } from 'fastify'
import { isUtf8 } from 'node:buffer'

export function app(config, repo, logger = false) {
  const api = Fastify({ logger, trustProxy: config.trustProxy, exposeHeadRoutes: false,
    logController: new LogController({ disableRequestLogging: true }), requestTimeout: 60000 })
  const limits = new Map()
  function count(key, max, duration, reply) {
    const now = Date.now()
    let entry = limits.get(key)
    if (!entry || entry.until <= now) {
      if (!entry && limits.size >= 100000) throw Error('rate-limited')
      entry = { hits: 0, until: now + duration }
      limits.set(key, entry)
    }
    const seconds = Math.ceil((entry.until - now) / 1000)
    reply.headers({ 'ratelimit-limit': max, 'ratelimit-remaining': Math.max(0, max - ++entry.hits), 'ratelimit-reset': seconds })
    if (entry.hits > max) {
      reply.header('retry-after', seconds)
      throw Error('rate-limited')
    }
  }
  const sweep = setInterval(() => {
    for (const [key, entry] of limits) if (entry.until <= Date.now()) limits.delete(key)
  }, 60000).unref()
  api.addHook('onClose', async () => clearInterval(sweep))
  api.addHook('onRequest', async (req, reply) => { reply.header('cache-control', 'no-store') })
  api.addHook('onResponse', async (req, reply) => {
    req.log.info({ method: req.method, path: req.routeOptions.url, status: reply.statusCode,
      bytes: req.body?.length ?? 0, ms: Math.round(reply.elapsedTime) }, 'request')
  })
  const statuses = { 'bad-id': 400, 'bad-json': 400, 'not-found': 404, 'audio-not-found': 404,
    expired: 410, 'too-large': 413, 'audio-too-large': 413, 'bad-audio': 415, 'bad-type': 415,
    'rate-limited': 429, 'storage-error': 500, 'db-error': 500 }
  api.setErrorHandler((err, req, reply) => {
    const code = err.code === 'FST_ERR_CTP_BODY_TOO_LARGE' ? (req.method === 'PUT' ? 'audio-too-large' : 'too-large')
      : Object.hasOwn(statuses, err.message) ? err.message : 'db-error'
    if (code === 'expired') void repo.eraseExpired(req.query.id).catch(() => req.log.warn('expiry cleanup deferred'))
    reply.code(statuses[code]).send({ error: code })
  })
  api.get('/healthz', async (_, reply) => {
    try { await repo.ping(); return { status: 'ok', db: 'up' } }
    catch { return reply.code(503).send({ status: 'unavailable', db: 'down' }) }
  })
  api.removeAllContentTypeParsers()
  api.addContentTypeParser('*', { parseAs: 'buffer' }, (_, body, done) => done(null, body))
  for (const method of ['POST', 'GET', 'PUT', 'DELETE', 'HEAD', 'OPTIONS', 'PATCH']) {
    api.route({ method, url: '/api/gift', bodyLimit: method === 'PUT' ? config.audioMax : config.jsonMax,
      onRequest: async (req, reply) => {
        count(`all:${req.ip}`, config.minute, 60000, reply)
        if (method === 'OPTIONS') return reply.header('allow', 'GET, POST, PUT, DELETE, OPTIONS').code(204).send()
        if (method === 'PATCH' || method === 'HEAD') return reply.code(405).send({ error: 'method' })
        if (method !== 'POST' && (typeof req.query.id !== 'string' || !/^[a-f0-9]{16}$/.test(req.query.id))) throw Error('bad-id')
        if (method !== 'GET') {
          count(`write:${req.ip}`, config.writeMinute, 60000, reply)
          count(`day:${req.ip}`, config.writeDay, 86400000, reply)
        }
        const type = req.headers['content-type'] || ''
        if (method === 'POST' && type.split(';')[0].trim().toLowerCase() !== 'application/json') throw Error('bad-type')
        if (method === 'PUT' && (type.length > 128 || !/^audio\/[\w.+-]+(?:\s*;.*)?$/i.test(type))) throw Error('bad-audio')
      },
      handler: async (req, reply) => {
        if (method === 'POST') {
          if (!req.body || !isUtf8(req.body)) throw Error('bad-json')
          try { JSON.parse(req.body.toString()) } catch { throw Error('bad-json') }
          return { id: await repo.create(req.body) }
        }
        const { id } = req.query
        if (method === 'GET') {
          const audio = req.query.audio === '1'
          if (repo.read) {
            const { body, type } = await repo.read(id, audio)
            return reply.type(type).header('x-content-type-options', 'nosniff')
              .header('content-security-policy', "sandbox; default-src 'none'").send(body)
          }
          return reply.code(302).header('location', await repo.link(id, audio)).send()
        }
        if (method === 'PUT') await repo.audio(id, req.body ?? Buffer.alloc(0), req.headers['content-type'])
        else await repo.remove(id)
        return { ok: true }
      } })
  }
  api.setNotFoundHandler((req, reply) => req.url.split('?')[0] === '/api/gift'
    ? reply.code(405).send({ error: 'method' }) : reply.code(404).send({ error: 'not-found' }))
  return api
}
