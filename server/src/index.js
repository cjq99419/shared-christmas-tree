import { config } from './config.js'
import { storage } from './storage.js'
import { repository } from './db.js'
import { app } from './app.js'

async function main() {
  const settings = config()
  const objects = storage(settings)
  const repo = await repository(settings, objects)
  const api = app(settings, repo, true)
  let stopping = false
  let current
  async function cleanup() {
    let after = '', removed = 0, failed = 0
    try {
      while (!stopping) {
        const rows = await repo.stale(after)
        if (!rows.length) break
        for (const { id } of rows) {
          if (stopping) break
          try { if (await repo.eraseExpired(id)) removed++ } catch { failed++ }
          after = id
        }
      }
    } catch { failed++ }
    api.log.info({ removed, failed }, 'cleanup')
    return failed
  }
  if (process.argv.includes('--cleanup')) {
    process.exitCode = (await cleanup()) ? 1 : 0
    await api.close(); await repo.close(); objects.close()
    return
  }
  const startCleanup = () => { current ??= cleanup().finally(() => { current = undefined }) }
  await api.listen({ host: '0.0.0.0', port: settings.port })
  startCleanup()
  const timer = setInterval(startCleanup, settings.interval).unref()
  async function stop() {
    if (stopping) return
    stopping = true
    clearInterval(timer)
    await api.close()
    await current
    await repo.close()
    objects.close()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}
main().catch(error => {
  console.error(/^(Missing|Invalid) [A-Z_]+$/.test(error.message) ? error.message : 'Gift service failed to start; check configuration and database')
  process.exit(1)
})
