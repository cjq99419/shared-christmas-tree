import assert from 'node:assert/strict'
import { test } from 'node:test'
import { config } from '../src/config.js'
import { storage } from '../src/storage.js'

test('签名使用公网虚拟主机，时长不超过礼物剩余寿命', async () => {
  const settings = config({ DATABASE_URL: 'mysql://fixture@localhost/fixture',
    S3_ENDPOINT: 'https://public.example.test', S3_INTERNAL_ENDPOINT: 'https://private.example.test',
    S3_REGION: 'cn-beijing', S3_BUCKET: 'fixture', S3_ACCESS_KEY_ID: 'fixture', S3_SECRET_ACCESS_KEY: 'fixture' })
  const objects = storage(settings)
  try {
    for (const [remaining, expected] of [[1000, '600'], [3, '3']]) {
      const url = new URL(await objects.sign('gift/0123456789abcdef/payload.json', remaining))
      assert.equal(url.hostname, 'fixture.public.example.test')
      assert.equal(url.pathname, '/gift/0123456789abcdef/payload.json')
      assert.equal(url.searchParams.get('X-Amz-Expires'), expected)
      assert.equal(url.searchParams.get('X-Amz-Algorithm'), 'AWS4-HMAC-SHA256')
    }
  } finally { objects.close() }
})
