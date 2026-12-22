export function config(env = process.env) {
  function required(name) {
    if (!env[name] || /[<>]/.test(env[name])) throw Error(`Missing ${name}`)
    return env[name]
  }
  function number(name, fallback, max) {
    const value = Number(env[name] ?? fallback)
    if (!Number.isSafeInteger(value) || value < 1 || value > max) throw Error(`Invalid ${name}`)
    return value
  }
  function endpoint(name) {
    const url = new URL(required(name))
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash)
      throw Error(`Invalid ${name}`)
    return url.origin
  }
  return {
    port: number('PORT', 8787, 65535), trustProxy: env.TRUST_PROXY === '1' ? 1 : false,
    database: required('DATABASE_URL'), poolSize: number('DB_POOL_SIZE', 10, 100),
    migrate: env.AUTO_MIGRATE !== 'false',
    publicEndpoint: endpoint('S3_ENDPOINT'),
    internalEndpoint: env.S3_INTERNAL_ENDPOINT ? endpoint('S3_INTERNAL_ENDPOINT') : endpoint('S3_ENDPOINT'),
    region: required('S3_REGION'), bucket: required('S3_BUCKET'),
    credentials: { accessKeyId: required('S3_ACCESS_KEY_ID'), secretAccessKey: required('S3_SECRET_ACCESS_KEY') },
    pathStyle: env.S3_FORCE_PATH_STYLE === 'true', signedTTL: number('S3_PRESIGN_TTL_SECONDS', 600, 3600),
    giftDays: number('GIFT_TTL_DAYS', 30, 30),
    jsonMax: number('JSON_MAX_BYTES', 6291456, 6291456), audioMax: number('AUDIO_MAX_BYTES', 8388608, 8388608),
    minute: number('RATE_LIMIT_GLOBAL_PER_MIN', 120, 100000),
    writeMinute: number('RATE_LIMIT_WRITE_PER_MIN', 20, 100000), writeDay: number('RATE_LIMIT_WRITE_PER_DAY', 300, 1000000),
    interval: number('CLEANUP_INTERVAL_MS', 3600000, 86400000), batch: number('CLEANUP_BATCH_SIZE', 100, 1000)
  }
}
