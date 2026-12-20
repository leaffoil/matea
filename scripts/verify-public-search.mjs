import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const rawUrl = process.env.VITE_SUPABASE_URL
const anonKey = process.env.VITE_SUPABASE_ANON_KEY

if (!rawUrl || !anonKey) {
  console.error(
    'Usage: VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... node scripts/verify-public-search.mjs',
  )
  process.exit(1)
}

const baseUrl = new URL(rawUrl).origin
const restUrl = `${baseUrl}/rest/v1`
const authHeaders = {
  apikey: anonKey,
  Authorization: `Bearer ${anonKey}`,
}
const nativeFetch = globalThis.fetch

const QUERIES = ['Makati', 'seed', 'a,b', '50%', 'x)or(id.eq.1', "O'Brien", '*', '_', '\\']

let failed = false

function pass(message) {
  console.log(`PASS ${message}`)
}

function fail(message) {
  failed = true
  console.log(`FAIL ${message}`)
}

async function rawGet(path, extraHeaders = {}) {
  const response = await nativeFetch(`${restUrl}${path}`, {
    headers: { ...authHeaders, ...extraHeaders },
  })
  const text = await response.text()
  let body = null
  try {
    body = JSON.parse(text)
  } catch {
    body = text
  }
  return { status: response.status, body }
}

const observed = []
globalThis.fetch = async (input, init) => {
  const requestUrl =
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const response = await nativeFetch(input, init)
  let code = null
  if (!response.ok) {
    try {
      code = (await response.clone().json()).code ?? null
    } catch {
      code = null
    }
  }
  observed.push({ url: requestUrl, status: response.status, code })
  return response
}

const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL('..', import.meta.url)),
  envDir: fileURLToPath(new URL('.', import.meta.url)),
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../src', import.meta.url)),
    },
  },
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
})

try {
  const { fetchPublicProperties } = await server.ssrLoadModule('/src/features/public/api.ts')
  const { sanitizeKeyword } = await server.ssrLoadModule('/src/features/public/filters.ts')

  const baseline = await rawGet('/active_properties?select=id,title,city,area_name&limit=1000')
  if (baseline.status !== 200 || !Array.isArray(baseline.body)) {
    fail(`baseline active_properties request failed: status=${baseline.status}`)
  } else {
    const rows = baseline.body
    console.log(`BASELINE active_properties rows=${rows.length}`)

    for (const q of QUERIES) {
      observed.length = 0
      const label = JSON.stringify(q)
      const term = sanitizeKeyword(q)
      const expected = rows
        .filter((row) => {
          if (term === null) return true
          const needle = term.toLowerCase()
          return [row.title, row.city, row.area_name].some(
            (value) => typeof value === 'string' && value.toLowerCase().includes(needle),
          )
        })
        .map((row) => row.id)
        .sort()

      let result
      try {
        result = await fetchPublicProperties({ q }, 1, 12)
      } catch (error) {
        const first = observed[0]
        fail(
          `q=${label} threw after status=${first?.status ?? 'n/a'} code=${first?.code ?? 'n/a'}: ${error?.message ?? error}`,
        )
        continue
      }

      const actual = result.items.map((item) => item.id).sort()
      const all200 =
        observed.length > 0 && observed.every((entry) => entry.status === 200)
      const sameSet =
        actual.length === expected.length && actual.every((id, i) => id === expected[i])
      const totalOk = result.total === expected.length
      const detail = `q=${label} statuses=${observed.map((e) => e.status).join(',') || 'none'} rows=${actual.length} expected=${expected.length} total=${result.total} term=${JSON.stringify(term)}`

      if (all200 && sameSet && totalOk) {
        pass(detail)
      } else {
        fail(detail)
      }
    }

    observed.length = 0
    const rawPage3 = await rawGet(
      '/active_properties?select=id&limit=12&offset=24&order=published_at.desc.nullslast,id.asc',
      { Prefer: 'count=exact' },
    )
    const rawCode = rawPage3.body?.code ?? 'none'
    console.log(
      `PAGE3 raw status=${rawPage3.status} code=${rawCode} message=${JSON.stringify(rawPage3.body?.message ?? rawPage3.body)}`,
    )

    observed.length = 0
    try {
      const page3 = await fetchPublicProperties({}, 3, 12)
      const first = observed[0]
      const expectedTotalPages = Math.min(Math.ceil(rows.length / 12), 10)
      const handled =
        first?.status === 416 &&
        page3.items.length === 0 &&
        page3.total === rows.length &&
        page3.page === 3 &&
        page3.totalPages === expectedTotalPages
      const detail = `PAGE3 fetchPublicProperties rawStatus=${first?.status ?? 'none'} rawCode=${first?.code ?? 'none'} statuses=${observed.map((e) => e.status).join(',')} items=${page3.items.length} total=${page3.total} page=${page3.page} totalPages=${page3.totalPages}`
      if (handled) pass(detail)
      else fail(detail)
    } catch (error) {
      fail(`PAGE3 fetchPublicProperties threw: ${error?.message ?? error}`)
    }
  }
} finally {
  await server.close()
}

if (failed) process.exit(1)
