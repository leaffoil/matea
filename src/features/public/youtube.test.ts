import { describe, expect, it } from 'vitest'
import { isValidYoutubeId, youtubeEmbedUrl } from './youtube'

describe('isValidYoutubeId', () => {
  it('accepts exactly 11 URL-safe characters', () => {
    expect(isValidYoutubeId('dQw4w9WgXcQ')).toBe(true)
    expect(isValidYoutubeId('abc_DEF-123')).toBe(true)
    expect(isValidYoutubeId('  dQw4w9WgXcQ  ')).toBe(true)
  })

  it('rejects wrong lengths, characters and empty values', () => {
    expect(isValidYoutubeId('short')).toBe(false)
    expect(isValidYoutubeId('dQw4w9WgXcQx')).toBe(false)
    expect(isValidYoutubeId('dQw4w9WgXc!')).toBe(false)
    expect(isValidYoutubeId(null)).toBe(false)
    expect(isValidYoutubeId(undefined)).toBe(false)
    expect(isValidYoutubeId('')).toBe(false)
  })
})

describe('youtubeEmbedUrl', () => {
  it('uses the privacy-friendly no-cookie host', () => {
    expect(youtubeEmbedUrl('dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    )
  })

  it('returns null for invalid ids', () => {
    expect(youtubeEmbedUrl('<script>')).toBeNull()
    expect(youtubeEmbedUrl(null)).toBeNull()
  })
})
