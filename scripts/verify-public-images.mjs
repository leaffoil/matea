import { hasMetadata } from '../src/features/properties/media/webp-metadata.ts'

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

function fail(message) {
  failed = true
  console.log(`FAIL ${message}`)
}

async function main() {
  let rows
  try {
    const response = await fetch(
      `${baseUrl}/rest/v1/property_images?select=storage_path`,
      { headers },
    )
    if (!response.ok) {
      fail(`property_images query returned HTTP ${response.status}`)
      return
    }
    rows = await response.json()
    if (!Array.isArray(rows)) {
      fail('property_images query did not return an array')
      return
    }
  } catch {
    fail('property_images query failed')
    return
  }

  for (const row of rows) {
    const path = row?.storage_path
    if (typeof path !== 'string' || path.length === 0) {
      fail('row is missing storage_path')
      continue
    }

    const encodedPath = path.split('/').map(encodeURIComponent).join('/')
    try {
      const response = await fetch(
        `${baseUrl}/storage/v1/object/public/property-images/${encodedPath}`,
      )
      if (!response.ok) {
        fail(`${path} (HTTP ${response.status})`)
        continue
      }

      const bytes = new Uint8Array(await response.arrayBuffer())
      if (hasMetadata(bytes)) {
        fail(`${path} (metadata or invalid WebP detected)`)
      } else {
        console.log(`PASS ${path}`)
      }
    } catch {
      fail(`${path} (download failed)`)
    }
  }
}

await main()
process.exit(failed ? 1 : 0)
