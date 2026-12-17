import { execFileSync } from 'node:child_process'
import { isObjectNotFound } from './is-object-not-found.mjs'

const rawUrl = process.env.VITE_SUPABASE_URL
const anonKey = process.env.VITE_SUPABASE_ANON_KEY
const email = process.env.MATEA_ADMIN_EMAIL
const password = process.env.MATEA_ADMIN_PASSWORD
const dbPassword = process.env.SUPABASE_DB_PASSWORD
const agentId = process.argv[2]
const propertyId = process.argv[3]
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

if (
  !rawUrl ||
  !anonKey ||
  !email ||
  !password ||
  !dbPassword ||
  !uuidPattern.test(agentId ?? '') ||
  !uuidPattern.test(propertyId ?? '')
) {
  console.error(
    'Usage: VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... MATEA_ADMIN_EMAIL=... MATEA_ADMIN_PASSWORD=... SUPABASE_DB_PASSWORD=... node scripts/verify-storage-behavior.mjs <agent_id> <property_id>',
  )
  process.exit(1)
}

// VITE_SUPABASE_URL may be the project origin or its REST endpoint.
const parsedUrl = new URL(rawUrl)
const baseUrl = parsedUrl.origin
const projectRef = parsedUrl.hostname.split('.')[0]
const anonHeaders = { apikey: anonKey }
const objectPath = `${agentId}/${propertyId}/${crypto.randomUUID()}.webp`
const fileName = objectPath.split('/').pop()
const publicUrl = `${baseUrl}/storage/v1/object/public/property-images/${objectPath
  .split('/')
  .map(encodeURIComponent)
  .join('/')}`
// 1x1 red WebP, 68 bytes.
const webp = Buffer.from(
  'UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoBAAEAAUAmJaACdLoB+AADsAD+8ut//NgVzXPv9//S4P0uD9Lg/9KQAAA=',
  'base64',
)

let accessToken = null
let uploaded = false
let confirmedGone = false
let failed = false

function pass(message) {
  console.log(`PASS ${message}`)
}

function fail(message) {
  failed = true
  console.log(`FAIL ${message}`)
}

function ownerHeaders() {
  return {
    ...anonHeaders,
    Authorization: `Bearer ${accessToken}`,
  }
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function signIn() {
  const response = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { ...anonHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const body = await response.json().catch(() => ({}))
  console.log(`sign-in status: ${response.status}`)
  if (!response.ok || typeof body.access_token !== 'string') {
    fail('admin sign-in failed')
    return
  }
  accessToken = body.access_token
  pass('admin sign-in returned an access token (redacted)')
}

async function upload() {
  const response = await fetch(`${baseUrl}/storage/v1/object/property-images/${objectPath}`, {
    method: 'POST',
    headers: {
      ...ownerHeaders(),
      'Content-Type': 'image/webp',
      'x-upsert': 'false',
    },
    body: webp,
  })
  const text = await response.text()
  console.log(`owner upload status: ${response.status}`)
  console.log(`owner upload body: ${text}`)
  if (!response.ok) {
    fail('owner upload was rejected')
    return
  }
  uploaded = true
  pass(`owner uploaded ${objectPath}`)
}

async function getPublic(label) {
  const response = await fetch(publicUrl, { headers: anonHeaders })
  const bytes = new Uint8Array(await response.arrayBuffer())
  const contentType = response.headers.get('content-type')
  console.log(`${label} status: ${response.status}`)
  console.log(`${label} content-type: ${contentType}`)
  console.log(`${label} bytes: ${bytes.length}`)
  return { response, bytes, contentType }
}

async function anonDelete() {
  const response = await fetch(`${baseUrl}/storage/v1/object/property-images`, {
    method: 'DELETE',
    headers: { ...anonHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: [objectPath] }),
  })
  const text = await response.text()
  console.log(`anon DELETE status: ${response.status}`)
  console.log(`anon DELETE body: ${text}`)

  let removed = null
  try {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) removed = parsed.length
  } catch {
    // A non-JSON error body is still a rejection.
  }

  if (!response.ok || removed === 0) {
    pass('anon DELETE did not remove the object')
  } else {
    fail(`anon DELETE removed ${removed ?? 'an unknown number of'} object(s)`)
  }
}

async function ownerDelete(label) {
  const response = await fetch(`${baseUrl}/storage/v1/object/property-images`, {
    method: 'DELETE',
    headers: { ...ownerHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: [objectPath] }),
  })
  const text = await response.text()
  console.log(`${label} status: ${response.status}`)
  console.log(`${label} body: ${text}`)
  return { response, text }
}

async function listOwner(label) {
  const response = await fetch(`${baseUrl}/storage/v1/object/list/property-images`, {
    method: 'POST',
    headers: { ...ownerHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prefix: `${agentId}/${propertyId}/`,
      limit: 100,
      search: fileName,
    }),
  })
  const text = await response.text()
  console.log(`${label} status: ${response.status}`)
  console.log(`${label} body: ${text}`)

  let remaining = null
  try {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) remaining = parsed.length
  } catch {
    // Treat unparseable responses as non-empty below.
  }

  return response.ok && remaining === 0
}

function countStorageRows(label) {
  const args = [
    '-X',
    '-v',
    'ON_ERROR_STOP=1',
    '-At',
    '-h',
    process.env.SUPABASE_DB_HOST ?? 'aws-1-ap-southeast-1.pooler.supabase.com',
    '-p',
    process.env.SUPABASE_DB_PORT ?? '5432',
    '-U',
    process.env.SUPABASE_DB_USER ?? `postgres.${projectRef}`,
    '-d',
    process.env.SUPABASE_DB_NAME ?? 'postgres',
    '-c',
    `select count(*) from storage.objects where bucket_id = 'property-images' and name = '${objectPath}';`,
  ]

  try {
    const output = execFileSync('psql', args, {
      env: { ...process.env, PGPASSWORD: dbPassword },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
    console.log(`${label}: ${output}`)
    const count = Number(output)
    return Number.isInteger(count) ? count : null
  } catch (error) {
    const stderr = typeof error?.stderr === 'string' ? error.stderr.trim() : ''
    console.log(`${label} failed${stderr ? `: ${stderr}` : ''}`)
    return null
  }
}

async function cacheBustedPublic() {
  const response = await fetch(`${publicUrl}?cb=${crypto.randomUUID()}`, {
    headers: anonHeaders,
  })
  const text = await response.text()
  console.log(`cache-busted public GET status: ${response.status}`)
  console.log(`cache-busted public GET body: ${text}`)
  return { response, text }
}

async function pollPlainPublic() {
  for (let elapsed = 0; elapsed <= 120; elapsed += 10) {
    if (elapsed > 0) await sleep(10_000)

    const response = await fetch(publicUrl, { headers: anonHeaders })
    const bytes = new Uint8Array(await response.arrayBuffer())
    const text = new TextDecoder().decode(bytes)
    console.log(`plain public GET t=${elapsed}s status: ${response.status}`)
    console.log(`plain public GET t=${elapsed}s content-type: ${response.headers.get('content-type')}`)
    console.log(`plain public GET t=${elapsed}s bytes: ${bytes.length}`)

    if (isObjectNotFound(response, text)) {
      pass(`plain public URL returned NoSuchKey after ${elapsed}s`)
      return
    }

    if (response.status !== 200) {
      fail(`plain public URL returned HTTP ${response.status} after ${elapsed}s: ${text}`)
      return
    }
  }

  console.log('WARN CDN is still serving the deleted object after 120s')
}

try {
  await signIn()

  if (accessToken) {
    await upload()
  }

  if (uploaded) {
    const first = await getPublic('anon GET')
    if (
      first.response.status === 200 &&
      first.contentType === 'image/webp' &&
      first.bytes.length > 0
    ) {
      pass('anon read returned the WebP object')
    } else {
      fail('anon read did not return the expected WebP object')
    }

    await anonDelete()

    const afterAnonDelete = await getPublic('anon GET after DELETE')
    if (afterAnonDelete.response.status === 200) {
      pass('anon DELETE did not remove the object')
    } else {
      fail(
        `object is no longer readable after anon DELETE (HTTP ${afterAnonDelete.response.status})`,
      )
    }

    const deletion = await ownerDelete('owner DELETE')
    if (deletion.response.status === 200) {
      pass('owner DELETE returned HTTP 200')
    } else {
      fail(`owner DELETE returned HTTP ${deletion.response.status}`)
    }

    const listedEmpty = await listOwner('owner list after DELETE')
    if (listedEmpty) {
      pass('object is absent from the owner list after DELETE')
    } else {
      fail('object is still present in the owner list after DELETE')
    }

    const storageRows = countStorageRows('storage.objects rows after DELETE')
    if (storageRows === 0) {
      pass('object is absent from storage.objects after DELETE')
    } else {
      fail(`storage.objects still has ${storageRows ?? 'unknown'} matching row(s) after DELETE`)
    }

    const cacheBusted = await cacheBustedPublic()
    if (isObjectNotFound(cacheBusted.response, cacheBusted.text)) {
      pass('cache-busted public URL returned NoSuchKey')
    } else {
      fail('cache-busted public URL did not return NoSuchKey')
    }

    if (listedEmpty && storageRows === 0) {
      confirmedGone = true
    }

    await pollPlainPublic()
  }
} catch {
  fail('unexpected error during storage behavior check')
} finally {
  if (accessToken && uploaded && !confirmedGone) {
    try {
      await ownerDelete('cleanup DELETE')
    } catch {
      fail('cleanup DELETE request failed')
    }
  }

  if (accessToken) {
    try {
      const listedEmpty = await listOwner('cleanup list')
      const storageRows = countStorageRows('cleanup storage.objects rows')
      if (listedEmpty && storageRows === 0) {
        confirmedGone = true
        pass('cleanup confirmed: test object is absent from Storage and storage.objects')
      } else {
        fail('cleanup could not confirm the test object is absent')
      }
    } catch {
      fail('cleanup verification failed')
    }
  }
}

if (failed) process.exit(1)
