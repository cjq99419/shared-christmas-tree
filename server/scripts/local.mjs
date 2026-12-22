import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, readdir } from 'node:fs/promises'
import { join, extname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir, networkInterfaces } from 'node:os'
import { app } from '../src/app.js'

process.umask(0o077)
const root = fileURLToPath(new URL('../../dist/', import.meta.url))
const data = join(homedir(), 'Library/Application Support/AuroraNoelPreview')
await mkdir(data, { recursive: true, mode: 0o700 })
const db = new DatabaseSync(join(data, 'gifts.sqlite'))
db.exec(`PRAGMA secure_delete=ON;
  CREATE TABLE IF NOT EXISTS gifts(id TEXT PRIMARY KEY, expires INTEGER NOT NULL, payload BLOB NOT NULL, audio BLOB, mime TEXT);
  CREATE INDEX IF NOT EXISTS gift_expiry ON gifts(expires)`)
const clear = db.prepare('DELETE FROM gifts WHERE expires<=?')
clear.run(Date.now())
const cleanup = setInterval(() => clear.run(Date.now()), 3600000).unref()
function check(id, audio = false) {
  const row = db.prepare('SELECT expires FROM gifts WHERE id=?').get(id)
  if (!row) throw Error(audio ? 'audio-not-found' : 'not-found')
  if (row.expires <= Date.now()) throw Error('expired')
}
const api = app({ trustProxy: false, minute: 120, writeMinute: 20, writeDay: 300,
  jsonMax: 6291456, audioMax: 8388608 }, {
  create(body) {
    const id = randomBytes(8).toString('hex')
    db.prepare('INSERT INTO gifts(id,expires,payload) VALUES(?,?,?)').run(id, Date.now() + 30 * 86400000, body)
    return id
  },
  audio(id, body, type) {
    check(id)
    db.prepare('UPDATE gifts SET audio=?,mime=? WHERE id=?').run(body, type, id)
  },
  read(id, audio) {
    check(id, audio)
    const row = audio ? db.prepare('SELECT audio AS body,mime AS type FROM gifts WHERE id=?').get(id)
      : db.prepare("SELECT payload AS body,'application/json' AS type FROM gifts WHERE id=?").get(id)
    if (!row.body) throw Error('audio-not-found')
    return { type: row.type, body: Buffer.from(row.body) }
  },
  remove(id) { db.prepare('DELETE FROM gifts WHERE id=?').run(id) },
  async eraseExpired(id) { db.prepare('DELETE FROM gifts WHERE id=? AND expires<=?').run(id, Date.now()) },
  ping() { db.prepare('SELECT 1').get() }
})
const port = 8787
const hosts = new Set(['localhost', '127.0.0.1', ...Object.values(networkInterfaces()).flat()
  .filter(entry => entry.family === 'IPv4').map(entry => entry.address)].map(host => `${host}:${port}`))
api.addHook('onRequest', async (req, reply) => {
  if (!hosts.has(req.headers.host) || (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`))
    return reply.code(403).send({ error: 'forbidden' })
  reply.header('referrer-policy', 'no-referrer')
})
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2', '.png': 'image/png', '.wasm': 'application/wasm', '.txt': 'text/plain' }
for (const file of await readdir(root, { recursive: true, withFileTypes: true })) {
  if (!file.isFile() || file.name.startsWith('.')) continue
  const path = join(file.parentPath, file.name)
  const route = `/${relative(root, path)}`
  const serve = async (_, reply) => reply.type(types[extname(path)] || 'application/octet-stream').send(createReadStream(path))
  api.get(route, serve)
  if (route === '/index.html') api.get('/', serve)
}
api.addHook('onClose', async () => { clearInterval(cleanup); db.close() })
await api.listen({ host: process.argv.includes('--lan') ? '0.0.0.0' : '127.0.0.1', port })
process.once('SIGTERM', () => api.close())
process.once('SIGINT', () => api.close())
