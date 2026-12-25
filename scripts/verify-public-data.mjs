const rawUrl = process.env.VITE_SUPABASE_URL
const anonKey = process.env.VITE_SUPABASE_ANON_KEY

if (!rawUrl || !anonKey) {
  console.error(
    'Usage: VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... node scripts/verify-public-data.mjs',
  )
  process.exit(1)
}

// VITE_SUPABASE_URL may be the project origin or its REST endpoint.
const parsedUrl = new URL(rawUrl)
const baseUrl = parsedUrl.origin
const headers = {
  apikey: anonKey,
  Authorization: `Bearer ${anonKey}`,
}
const jsonHeaders = { ...headers, 'Content-Type': 'application/json' }

const ACTIVE_PROPERTY_COLUMNS = [
  'id',
  'agent_id',
  'slug',
  'title',
  'description',
  'listing_type',
  'property_type',
  'price',
  'price_period',
  'bedrooms',
  'bathrooms',
  'parking_slots',
  'floor_area_sqm',
  'lot_area_sqm',
  'province',
  'city',
  'barangay',
  'area_name',
  'amenities',
  'is_featured',
  'furnishing',
  'youtube_video_id',
  'published_at',
  'cover_image_path',
  'property_condition',
]
const AGENT_CONTACT_COLUMNS = [
  'id',
  'full_name',
  'phone',
  'email',
  'whatsapp',
  'messenger_username',
  'photo_path',
  'facebook_url',
]
const EXCLUDED_AGENT_COLUMNS = [
  'user_id',
  'slug',
  'bio',
  'prc_license_no',
  'is_active',
  'created_at',
]

let failed = false
let createdInquiryId = null

function pass(message) {
  console.log(`PASS ${message}`)
}

function fail(message) {
  failed = true
  console.log(`FAIL ${message}`)
}

function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

async function restGet(label, path) {
  const response = await fetch(`${baseUrl}/rest/v1/${path}`, { headers })
  const text = await response.text()
  console.log(`${label} status: ${response.status}`)
  console.log(`${label} body: ${text}`)
  return { response, text, body: parseJson(text) }
}

function hasExactKeys(row, expected) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return false
  const actual = Object.keys(row).sort()
  const wanted = [...expected].sort()
  return actual.length === wanted.length && actual.every((key, index) => key === wanted[index])
}

async function checkView(name, expectedColumns, forbiddenColumns) {
  const all = await restGet(`${name} select=*`, `${name}?select=*&limit=5`)
  if (!all.response.ok || !Array.isArray(all.body)) {
    fail(`${name} select=* did not return an array`)
  } else if (all.body.every((row) => hasExactKeys(row, expectedColumns))) {
    pass(`${name} exposes only the intended columns`)
  } else {
    fail(`${name} returned an unexpected column set`)
  }

  const explicit = await restGet(
    `${name} explicit columns`,
    `${name}?select=${expectedColumns.join(',')}&limit=1`,
  )
  if (explicit.response.ok && Array.isArray(explicit.body)) {
    pass(`${name} allows selecting all intended columns`)
  } else {
    fail(`${name} did not allow selecting its intended columns`)
  }

  for (const column of forbiddenColumns) {
    const denied = await restGet(
      `${name} forbidden ${column}`,
      `${name}?select=id,${column}&limit=1`,
    )
    if (!denied.response.ok) {
      pass(`${name} rejects select of ${column} (HTTP ${denied.response.status})`)
    } else {
      fail(`${name} unexpectedly exposed ${column}`)
    }
  }
}

async function checkPermissionDenied(label, path) {
  const denied = await restGet(label, path)
  const code = denied.body && !Array.isArray(denied.body) ? denied.body.code : null
  if (
    !denied.response.ok &&
    (code === '42501' || denied.response.status === 401 || denied.response.status === 403)
  ) {
    pass(`${label} is denied (HTTP ${denied.response.status}, code ${code ?? 'none'})`)
  } else {
    fail(`${label} was not denied with permission denied`)
  }
}

async function checkActiveRowsMatchBase() {
  const view = await restGet('active_properties ids', 'active_properties?select=id,agent_id')
  const base = await restGet('base active property ids', 'properties?select=id,status')

  if (
    !view.response.ok ||
    !Array.isArray(view.body) ||
    !base.response.ok ||
    !Array.isArray(base.body)
  ) {
    fail('could not compare active_properties with base properties')
    return []
  }

  if (base.body.some((row) => row.status !== 'active')) {
    fail('base properties query returned a non-active status to anon')
  } else {
    pass('base properties query returns only active status to anon')
  }

  const viewIds = view.body.map((row) => row.id).sort()
  const baseIds = base.body.map((row) => row.id).sort()
  if (viewIds.length === 0 || baseIds.length === 0) {
    fail('active_properties/base properties comparison is empty')
  } else if (JSON.stringify(viewIds) === JSON.stringify(baseIds)) {
    pass('active_properties ids match the active rows visible to anon')
  } else {
    fail('active_properties ids do not match the active rows visible to anon')
  }

  return view.body
}

async function checkAgentRowsMatchBase() {
  const view = await restGet('agent_contacts ids', 'agent_contacts?select=id')
  const base = await restGet('base agent ids', 'agents?select=id')

  if (
    !view.response.ok ||
    !Array.isArray(view.body) ||
    !base.response.ok ||
    !Array.isArray(base.body)
  ) {
    fail('could not compare agent_contacts with base agents')
    return
  }

  const viewIds = view.body.map((row) => row.id).sort()
  const baseIds = base.body.map((row) => row.id).sort()
  if (viewIds.length === 0 || baseIds.length === 0) {
    fail('agent_contacts/base agents comparison is empty')
  } else if (JSON.stringify(viewIds) === JSON.stringify(baseIds)) {
    pass('agent_contacts ids match the active agent rows visible to anon')
  } else {
    fail('agent_contacts ids do not match the active agent rows visible to anon')
  }
}

async function checkAnonInquiryInsert(activeRows) {
  const property = activeRows[0]
  if (!property?.id || !property?.agent_id) {
    fail('cannot check anon inquiry insert without an active property from seed data')
    return
  }
  const email = `verify-public-data-${crypto.randomUUID().slice(0, 8)}@example.test`
  const response = await fetch(`${baseUrl}/rest/v1/inquiries`, {
    method: 'POST',
    headers: { ...jsonHeaders, Prefer: 'return=representation' },
    body: JSON.stringify({
      property_id: property.id,
      agent_id: property.agent_id,
      name: 'Verify Public Data',
      email,
      phone: '0000000000',
      message: 'Verify anon inquiry insert is denied',
      status: 'new',
    }),
  })
  const text = await response.text()
  console.log(`anon inquiry insert status: ${response.status}`)
  console.log(`anon inquiry insert body: ${text}`)
  const body = parseJson(text)

  const is2xx = response.status >= 200 && response.status < 300
  if (is2xx) {
    if (Array.isArray(body) && typeof body[0]?.id === 'string') {
      createdInquiryId = body[0].id
    }
    fail(`anon inquiry insert unexpectedly succeeded (HTTP ${response.status})`)
    return
  }

  const code = body && !Array.isArray(body) ? body.code : null
  // anon has no INSERT grant on inquiries and inquiries_public_insert is
  // authenticated-only after migration F, so direct inserts are denied.
  if (code === '42501' && (response.status === 401 || response.status === 403)) {
    pass(`anon inquiry insert is denied (HTTP ${response.status}, code 42501)`)
  } else {
    fail(
      `anon inquiry insert was not denied with 42501 (HTTP ${response.status}, code ${code ?? 'none'})`,
    )
  }
}

async function checkSubmitInquiryValidation(activeRows) {
  const property = activeRows[0]
  if (!property?.id || !property?.agent_id) {
    fail('cannot check submit_inquiry validation without an active property from seed data')
    return
  }
  const response = await fetch(`${baseUrl}/rest/v1/rpc/submit_inquiry`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({
      p_agent_id: property.agent_id,
      p_property_id: property.id,
      p_name: '   ',
      p_email: `verify-public-data-rpc-${crypto.randomUUID().slice(0, 8)}@example.test`,
      p_phone: null,
      p_message: 'Verify invalid submit_inquiry payload is rejected',
    }),
  })
  const text = await response.text()
  console.log(`submit_inquiry invalid name status: ${response.status}`)
  console.log(`submit_inquiry invalid name body: ${text}`)
  const body = parseJson(text)
  const code = body && !Array.isArray(body) ? body.code : null
  const message = body && !Array.isArray(body) ? body.message : null

  if (
    response.status >= 400 &&
    response.status < 500 &&
    code === 'MI001' &&
    message === 'Name must be 1 to 100 characters.'
  ) {
    pass(`submit_inquiry rejects blank name (HTTP ${response.status}, code ${code})`)
  } else {
    fail(
      `submit_inquiry invalid payload was not rejected as expected (HTTP ${response.status}, code ${code ?? 'none'}, message ${message ?? 'none'})`,
    )
  }
}

try {
  await checkView('active_properties', ACTIVE_PROPERTY_COLUMNS, ['latitude', 'longitude'])
  await checkView('agent_contacts', AGENT_CONTACT_COLUMNS, EXCLUDED_AGENT_COLUMNS)

  const activeRows = await checkActiveRowsMatchBase()
  await checkAgentRowsMatchBase()

  await checkPermissionDenied(
    'anon select properties.latitude',
    'properties?select=id,latitude&limit=1',
  )
  await checkPermissionDenied(
    'anon select properties.longitude',
    'properties?select=id,longitude&limit=1',
  )
  for (const column of EXCLUDED_AGENT_COLUMNS) {
    await checkPermissionDenied(
      `anon select agents.${column}`,
      `agents?select=id,${column}&limit=1`,
    )
  }

  await checkAnonInquiryInsert(activeRows)
  await checkSubmitInquiryValidation(activeRows)
} catch {
  fail('unexpected error during public data check')
} finally {
  // Only an inquiry that unexpectedly slipped through the revoked grant would
  // need cleanup; the normal path creates no rows.
  if (createdInquiryId) {
    try {
      const response = await fetch(`${baseUrl}/rest/v1/inquiries?id=eq.${createdInquiryId}`, {
        method: 'DELETE',
        headers: { ...headers, Prefer: 'return=minimal' },
      })
      const text = await response.text()
      console.log(`cleanup inquiry DELETE status: ${response.status}`)
      if (text) console.log(`cleanup inquiry DELETE body: ${text}`)
      if (response.ok) {
        pass('cleanup deleted the unexpectedly created inquiry')
      } else {
        fail('cleanup DELETE failed for unexpectedly created inquiry')
      }
    } catch {
      fail('cleanup request failed for unexpectedly created inquiry')
    }
  }
}

if (failed) process.exit(1)
