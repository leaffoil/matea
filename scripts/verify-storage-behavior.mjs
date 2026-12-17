const rawUrl = process.env.VITE_SUPABASE_URL
const anonKey = process.env.VITE_SUPABASE_ANON_KEY
const email = process.env.MATEA_ADMIN_EMAIL
const password = process.env.MATEA_ADMIN_PASSWORD
const agentId = process.argv[2]
const propertyId = process.argv[3]

if (!rawUrl || !anonKey || !email || !password || !agentId || !propertyId) {
  console.error(
    'Usage: VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... MATEA_ADMIN_EMAIL=... MATEA_ADMIN_PASSWORD=... node scripts/verify-storage-behavior.mjs <agent_id> <property_id>',
  )
  process.exit(1)
}

// VITE_SUPABASE_URL may be the project origin or its REST endpoint.
const baseUrl = new URL(rawUrl).origin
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
    // Reported below.
  }

  if (response.ok && remaining === 0) {
    pass('test object is absent from the bucket')
  } else {
    fail('test object may still exist in the bucket')
  }
}

await signIn()

if (accessToken) {
  await upload()
}

if (uploaded) {
  const first = await getPublic('anon GET')
  if (first.response.status === 200 && first.contentType === 'image/webp' && first.bytes.length > 0) {
    pass('anon read returned the WebP object')
  } else {
    fail('anon read did not return the expected WebP object')
  }

  await anonDelete()

  const afterAnonDelete = await getPublic('anon GET after DELETE')
  if (afterAnonDelete.response.status === 200) {
    pass('anon DELETE did not remove the object')
  } else {
    fail(`object is no longer readable after anon DELETE (HTTP ${afterAnonDelete.response.status})`)
  }

  const deletion = await ownerDelete('owner DELETE')
  const afterOwnerDelete = await getPublic('anon GET after owner DELETE')
  if (
    deletion.response.ok &&
    afterOwnerDelete.response.status === 404
  ) {
    uploaded = false
    pass('owner DELETE removed the object and the public URL now returns 404')
  } else {
    fail('owner DELETE did not produce the expected 404')
  }
}

if (accessToken) {
  // Mandatory cleanup, including after an earlier failure.
  if (uploaded) {
    await ownerDelete('cleanup DELETE')
    uploaded = false
  }
  await listOwner('cleanup list')
}

if (failed) process.exit(1)
