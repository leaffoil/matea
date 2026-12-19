const rawUrl = process.env.VITE_SUPABASE_URL
const anonKey = process.env.VITE_SUPABASE_ANON_KEY
const email = process.env.MATEA_ADMIN_EMAIL
const password = process.env.MATEA_ADMIN_PASSWORD

if (!rawUrl || !anonKey || !email || !password) {
  console.error(
    'Usage: VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... MATEA_ADMIN_EMAIL=... MATEA_ADMIN_PASSWORD=... node scripts/verify-status-publish.mjs',
  )
  process.exit(1)
}

// VITE_SUPABASE_URL may be the project origin or its REST endpoint.
const parsedUrl = new URL(rawUrl)
const baseUrl = parsedUrl.origin
const anonHeaders = { apikey: anonKey, 'Content-Type': 'application/json' }
const slug = `verify-status-publish-${crypto.randomUUID().slice(0, 8)}`

let accessToken = null
let ownerAgentId = null
let propertyId = null
let failed = false
let created = false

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
    headers: anonHeaders,
    body: JSON.stringify({ email, password }),
  })
  const body = await response.json().catch(() => ({}))
  console.log(`owner sign-in status: ${response.status}`)
  if (!response.ok || typeof body.access_token !== 'string') {
    fail('owner sign-in failed')
    return
  }
  accessToken = body.access_token
  pass('owner sign-in returned an access token (redacted)')
}

async function lookupOwnerAgentId() {
  const response = await fetch(`${baseUrl}/rest/v1/rpc/current_agent_id`, {
    method: 'POST',
    headers: ownerHeaders(),
    body: '{}',
  })
  const text = await response.text()
  console.log(`owner agent lookup status: ${response.status}`)
  let agentId = null
  try {
    const parsed = JSON.parse(text)
    if (typeof parsed === 'string') agentId = parsed
  } catch {
    // Assertion fails below.
  }
  if (response.ok && agentId) {
    ownerAgentId = agentId
    pass('owner agent resolved from current_agent_id()')
  } else {
    fail('owner agent lookup failed')
  }
}

async function anonQuery(label) {
  const response = await fetch(
    `${baseUrl}/rest/v1/properties?id=eq.${propertyId}&select=id,title,status,published_at`,
    { headers: { apikey: anonKey } },
  )
  const text = await response.text()
  console.log(`${label} status: ${response.status}`)
  console.log(`${label} body: ${text}`)

  let rows = null
  try {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) rows = parsed
  } catch {
    // Non-JSON body is reported as a failure below.
  }
  if (response.ok && rows && rows.length === 0) {
    pass(`${label} returns []`)
  } else {
    fail(`${label} did not return []`)
  }
}

async function ownerPatch(label, payload) {
  const response = await fetch(
    `${baseUrl}/rest/v1/properties?id=eq.${propertyId}&select=id,title,status,price,city,area_name,published_at`,
    {
      method: 'PATCH',
      headers: { ...ownerHeaders(), Prefer: 'return=representation' },
      body: JSON.stringify(payload),
    },
  )
  const text = await response.text()
  console.log(`${label} status: ${response.status}`)
  console.log(`${label} body: ${text}`)

  let rows = null
  try {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) rows = parsed
  } catch {
    // Keep rows null and fail the caller's assertion.
  }
  return { response, rows }
}

try {
  await signIn()
  if (accessToken) await lookupOwnerAgentId()

  if (accessToken && ownerAgentId) {
    const createResponse = await fetch(
      `${baseUrl}/rest/v1/properties?select=id,agent_id,title,status,price,city,area_name,published_at`,
      {
        method: 'POST',
        headers: { ...ownerHeaders(), Prefer: 'return=representation' },
        body: JSON.stringify({
          agent_id: ownerAgentId,
          slug,
          title: `Verify Status Publish ${slug}`,
          listing_type: 'sale',
          property_type: 'house_and_lot',
          status: 'draft',
          price: 0,
          city: null,
          area_name: null,
        }),
      },
    )
    const createText = await createResponse.text()
    console.log(`create incomplete draft status: ${createResponse.status}`)
    console.log(`create incomplete draft body: ${createText}`)

    let createdRow = null
    try {
      const parsed = JSON.parse(createText)
      if (Array.isArray(parsed) && parsed.length === 1) createdRow = parsed[0]
    } catch {
      // Reported via the failure below.
    }

    if (
      createResponse.ok &&
      createdRow &&
      createdRow.status === 'draft' &&
      createdRow.published_at === null
    ) {
      propertyId = createdRow.id
      created = true
      pass('incomplete draft created with published_at null')
    } else {
      fail('create incomplete draft failed')
    }

    if (propertyId) {
      await anonQuery('anon draft query')

      const failedActivate = await ownerPatch('failed activate incomplete draft', {
        status: 'active',
      })
      const failedRow = failedActivate.rows?.[0]
      if (
        !failedActivate.response.ok &&
        failedActivate.response.status >= 400 &&
        failedRow === undefined
      ) {
        pass('incomplete draft cannot be activated')
      } else {
        fail(
          failedRow?.status === 'active'
            ? 'incomplete draft activation succeeded'
            : 'incomplete draft activation error response was not a clear failure',
        )
      }

      const afterFailed = await fetch(
        `${baseUrl}/rest/v1/properties?id=eq.${propertyId}&select=id,status,published_at`,
        { headers: ownerHeaders() },
      )
      const afterFailedText = await afterFailed.text()
      console.log(`row after failed activation status: ${afterFailed.status}`)
      console.log(`row after failed activation body: ${afterFailedText}`)
      let afterFailedRow = null
      try {
        const parsed = JSON.parse(afterFailedText)
        if (Array.isArray(parsed)) afterFailedRow = parsed[0]
      } catch {
        // Assertion fails below.
      }
      if (afterFailedRow?.status === 'draft' && afterFailedRow.published_at === null) {
        pass('row stays draft after rejected activation')
      } else {
        fail('row did not stay draft after rejected activation')
      }

      await anonQuery('anon draft query after rejection')

      const completed = await ownerPatch('complete draft', {
        city: 'Fake City',
        area_name: 'Fake Area',
        price: 1000000,
      })
      const completedRow = completed.rows?.[0]
      if (
        completed.response.ok &&
        completedRow?.status === 'draft' &&
        completedRow.city === 'Fake City' &&
        completedRow.area_name === 'Fake Area' &&
        Number(completedRow.price) > 0
      ) {
        pass('incomplete draft completed')
      } else {
        fail('could not complete draft')
      }

      const activated = await ownerPatch('activate complete draft', { status: 'active' })
      const activatedRow = activated.rows?.[0]
      const publishedAt = activatedRow?.published_at
      if (
        activated.response.ok &&
        activatedRow?.status === 'active' &&
        typeof publishedAt === 'string' &&
        publishedAt.length > 0
      ) {
        pass('activation succeeds and DB sets published_at')
      } else {
        fail('activation did not set published_at')
      }

      const edited = await ownerPatch('edit active listing', {
        title: `Verify Status Publish Edited ${slug}`,
      })
      const editedRow = edited.rows?.[0]
      if (
        edited.response.ok &&
        editedRow?.status === 'active' &&
        editedRow.published_at === publishedAt
      ) {
        pass('editing an active listing leaves published_at unchanged')
      } else {
        fail('editing an active listing changed published_at')
      }

      const archived = await ownerPatch('archive active listing', { status: 'archived' })
      const archivedRow = archived.rows?.[0]
      if (
        archived.response.ok &&
        archivedRow?.status === 'archived' &&
        archivedRow.published_at === publishedAt
      ) {
        pass('archive leaves published_at unchanged')
      } else {
        fail('archive failed or changed published_at')
      }

      await anonQuery('anon archived query')

      const restored = await ownerPatch('restore archived listing to active', {
        status: 'active',
      })
      const restoredRow = restored.rows?.[0]
      if (
        restored.response.ok &&
        restoredRow?.status === 'active' &&
        restoredRow.published_at === publishedAt
      ) {
        pass('restore leaves published_at unchanged')
      } else {
        fail('restore failed or changed published_at')
      }
    }
  }
} catch {
  fail('unexpected error during status/publish check')
} finally {
  if (accessToken && propertyId && created) {
    try {
      await fetch(`${baseUrl}/rest/v1/properties?id=eq.${propertyId}`, {
        method: 'PATCH',
        headers: { ...ownerHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'draft' }),
      })
      const deleteResponse = await fetch(`${baseUrl}/rest/v1/properties?id=eq.${propertyId}`, {
        method: 'DELETE',
        headers: ownerHeaders(),
      })
      console.log(`cleanup DELETE status: ${deleteResponse.status}`)
      if (deleteResponse.ok) {
        pass('cleanup deleted the test property')
      } else {
        fail('cleanup DELETE failed')
      }
    } catch {
      fail('cleanup request failed')
    }
  }
}

if (failed) process.exit(1)
