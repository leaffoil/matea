const supabaseUrl = process.env.VITE_SUPABASE_URL
const anonKey = process.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !anonKey) {
  console.error('FAIL: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set.')
  process.exit(1)
}

const baseUrl = supabaseUrl.replace(/\/+$/, '')
const headers = {
  apikey: anonKey,
  Authorization: `Bearer ${anonKey}`,
}

let failed = false
let skipped = false

function pass(message) {
  console.log(`PASS ${message}`)
}

function fail(message) {
  failed = true
  console.log(`FAIL ${message}`)
}

function skip(message) {
  skipped = true
  console.log(`SKIP ${message}`)
}

function encodePath(path) {
  return path.split('/').map(encodeURIComponent).join('/')
}

function publicUrl(path) {
  return `${baseUrl}/storage/v1/object/public/property-images/${encodePath(path)}`
}

async function findExistingPath() {
  if (process.argv[2]) return process.argv[2]

  try {
    const response = await fetch(
      `${baseUrl}/rest/v1/property_images?select=storage_path&limit=1`,
      { headers },
    )
    if (!response.ok) {
      fail(`property_images query returned HTTP ${response.status}`)
      return null
    }
    const rows = await response.json()
    if (!Array.isArray(rows)) {
      fail('property_images query did not return an array')
      return null
    }
    const path = rows[0]?.storage_path
    return typeof path === 'string' && path.length > 0 ? path : null
  } catch {
    fail('property_images query failed')
    return null
  }
}

async function checkUploadRejected() {
  const path = `${crypto.randomUUID()}/${crypto.randomUUID()}/${crypto.randomUUID()}.webp`
  const response = await fetch(`${baseUrl}/storage/v1/object/property-images/${path}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'image/webp', 'x-upsert': 'false' },
    body: new Uint8Array([82, 73, 70, 70, 4, 0, 0, 0, 87, 69, 66, 80]),
  })
  const text = await response.text()
  if (response.ok) {
    fail(`anon upload was accepted (HTTP ${response.status}): ${text}`)
    return
  }
  pass(`anon upload rejected (HTTP ${response.status}): ${text}`)
}

async function readPublicImage(path) {
  const response = await fetch(publicUrl(path), { headers })
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (!response.ok) {
    fail(`anon read failed (HTTP ${response.status}) for ${path}: ${new TextDecoder().decode(bytes)}`)
    return
  }
  if (bytes.length === 0) {
    fail(`anon read returned an empty body for ${path}`)
    return
  }
  pass(`anon read succeeded (HTTP ${response.status}, ${bytes.length} bytes): ${path}`)
}

async function checkDeleteRejected(path) {
  const response = await fetch(`${baseUrl}/storage/v1/object/property-images`, {
    method: 'DELETE',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: [path] }),
  })
  const text = await response.text()

  let removed = null
  try {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) removed = parsed.length
  } catch {
    // Non-JSON body is still a rejection response.
  }

  if (!response.ok) {
    pass(`anon delete rejected (HTTP ${response.status}): ${text}`)
  } else if (removed === 0) {
    pass(`anon delete rejected (HTTP ${response.status}, 0 objects removed): ${text}`)
  } else {
    fail(`anon delete was accepted (HTTP ${response.status}, ${removed ?? 'unknown'} removed): ${text}`)
    return
  }

  const verify = await fetch(publicUrl(path), { headers })
  if (verify.ok) {
    pass(`existing public image still readable after anon delete attempt: ${path}`)
  } else {
    fail(`existing public image is no longer readable after anon delete attempt (HTTP ${verify.status}): ${path}`)
  }
}

await checkUploadRejected()
const existingPath = await findExistingPath()

if (!existingPath) {
  skip('anon read: no existing public image found (property_images returned 0 rows)')
  const probePath = `${crypto.randomUUID()}/${crypto.randomUUID()}/${crypto.randomUUID()}.webp`
  const response = await fetch(`${baseUrl}/storage/v1/object/property-images`, {
    method: 'DELETE',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: [probePath] }),
  })
  const text = await response.text()
  skip(`anon delete: no existing public image to protect; probe returned HTTP ${response.status}: ${text}`)
} else {
  await readPublicImage(existingPath)
  await checkDeleteRejected(existingPath)
}

if (failed || skipped) process.exit(1)
