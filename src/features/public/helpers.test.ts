import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => {
  const storage = {
    from: () => ({
      createSignedUrl: async (path: string) => ({
        data: { signedUrl: `https://cdn.test/${path}` },
        error: null,
      }),
    }),
  }
  return { supabase: { storage }, publicSupabase: { storage } }
})

import { isNewListing, publicImageUrl } from './helpers'

const DAY_MS = 24 * 60 * 60 * 1000
const NOW = new Date('2026-12-20T00:00:00.000Z')

function daysAgo(ms: number): string {
  return new Date(NOW.getTime() - ms).toISOString()
}

describe('isNewListing', () => {
  it('treats exactly 14 days ago as new (boundary)', () => {
    expect(isNewListing(daysAgo(14 * DAY_MS), NOW)).toBe(true)
  })

  it('is false just past 14 days', () => {
    expect(isNewListing(daysAgo(14 * DAY_MS + 1), NOW)).toBe(false)
  })

  it('is false for future, null or invalid timestamps', () => {
    expect(isNewListing(daysAgo(-1), NOW)).toBe(false)
    expect(isNewListing(null, NOW)).toBe(false)
    expect(isNewListing(undefined, NOW)).toBe(false)
    expect(isNewListing('not-a-date', NOW)).toBe(false)
  })
})

describe('publicImageUrl', () => {
  it('returns a signed URL for the property-images bucket', async () => {
    await expect(publicImageUrl('a/p/cover.webp')).resolves.toBe(
      'https://cdn.test/a/p/cover.webp',
    )
  })
})
