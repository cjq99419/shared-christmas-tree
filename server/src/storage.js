import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

export function storage(config) {
  const options = { region: config.region, credentials: config.credentials, forcePathStyle: config.pathStyle,
    requestChecksumCalculation: 'WHEN_REQUIRED', maxAttempts: 2,
    requestHandler: { requestTimeout: 15000, throwOnRequestTimeout: true, connectionTimeout: 3000 } }
  const internal = new S3Client({ ...options, endpoint: config.internalEndpoint })
  const external = new S3Client({ ...options, endpoint: config.publicEndpoint })
  const object = key => ({ Bucket: config.bucket, Key: key })
  const safe = async operation => {
    try { return await operation() } catch { throw Error('storage-error') }
  }
  return {
    put: (key, body, type) => safe(() => internal.send(new PutObjectCommand({
      ...object(key), Body: body, ContentType: type, CacheControl: 'private, no-store'
    }))),
    remove: key => safe(() => internal.send(new DeleteObjectCommand(object(key)))),
    sign: (key, remaining) => safe(() => getSignedUrl(external, new GetObjectCommand(object(key)),
      { expiresIn: Math.min(config.signedTTL, remaining) })),
    close() { internal.destroy(); external.destroy() }
  }
}
