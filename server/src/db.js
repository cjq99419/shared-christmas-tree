import mysql from 'mysql2/promise'
import { readFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'

const lookup = `SELECT json_key, audio_key, status,
  TIMESTAMPDIFF(MICROSECOND, UTC_TIMESTAMP(3), expire_at) DIV 1000000 AS remaining
  FROM gifts WHERE id=?`

export async function repository(config, objects) {
  const pool = mysql.createPool({ uri: config.database, connectionLimit: config.poolSize,
    connectTimeout: 5000, queueLimit: 100, enableKeepAlive: true })
  try {
    if (config.migrate) await pool.query(await readFile(new URL('../sql/001_init.sql', import.meta.url), 'utf8'))
    await pool.query('SELECT id FROM gifts LIMIT 0')
  } catch (error) { await pool.end(); throw error }

  async function locked(id, operation) {
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      const [[row]] = await conn.execute(`${lookup} FOR UPDATE`, [id])
      const result = await operation(conn, row)
      await conn.commit()
      return result
    } catch (error) {
      await conn.rollback()
      throw error
    } finally { conn.release() }
  }
  function active(row, missing = 'not-found') {
    if (!row || row.status !== 1) throw Error(missing)
    if (row.remaining <= 0) throw Error('expired')
  }
  async function erase(id, staleOnly) {
    return locked(id, async (conn, row) => {
      if (!row || (staleOnly && row.remaining > 0)) return false
      await objects.remove(row.json_key)
      await objects.remove(`gift/${id}/audio`)
      await conn.execute('DELETE FROM gifts WHERE id=?', [id])
      return true
    })
  }
  return {
    async create(body) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const id = randomBytes(8).toString('hex')
        const key = `gift/${id}/payload.json`
        try {
          await pool.execute(`INSERT INTO gifts(id,json_key,json_bytes,status,created_at,expire_at)
            VALUES(?,?,?,0,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)+INTERVAL 1 HOUR)`, [id, key, body.length])
        } catch (error) {
          if (error.code === 'ER_DUP_ENTRY') continue
          throw error
        }
        try {
          await locked(id, async (conn, row) => {
            if (!row || row.status !== 0) throw Error('db-error')
            await objects.put(key, body, 'application/json')
            await conn.execute('UPDATE gifts SET status=1,expire_at=created_at+INTERVAL ? DAY WHERE id=?', [config.giftDays, id])
          })
        } catch (error) {
          await pool.execute('UPDATE gifts SET expire_at=UTC_TIMESTAMP(3) WHERE id=? AND status=0', [id]).catch(() => {})
          await erase(id, true).catch(() => {})
          throw error
        }
        return id
      }
      throw Error('db-error')
    },
    async audio(id, body, type) {
      await locked(id, async (conn, row) => {
        active(row)
        const key = `gift/${id}/audio`
        await objects.put(key, body, type)
        await conn.execute('UPDATE gifts SET audio_key=?,audio_content_type=?,audio_bytes=? WHERE id=?', [key, type, body.length, id])
      })
    },
    async link(id, audio) {
      const [[row]] = await pool.execute(lookup, [id])
      active(row, audio ? 'audio-not-found' : 'not-found')
      if (audio && !row.audio_key) throw Error('audio-not-found')
      return objects.sign(audio ? row.audio_key : row.json_key, row.remaining)
    },
    async remove(id) {
      await pool.execute('UPDATE gifts SET status=0,expire_at=UTC_TIMESTAMP(3) WHERE id=?', [id])
      await erase(id, false)
    },
    eraseExpired: id => erase(id, true),
    async stale(after) {
      const [rows] = await pool.execute(`SELECT id FROM gifts WHERE status IN (0,1)
        AND expire_at<=UTC_TIMESTAMP(3) AND id>? ORDER BY id LIMIT ?`, [after, String(config.batch)])
      return rows
    },
    ping: () => pool.query('SELECT 1'), close: () => pool.end()
  }
}
