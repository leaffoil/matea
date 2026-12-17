import { describe, it, expect } from 'vitest'
import { extractYoutubeId } from './youtube'

describe('extractYoutubeId', () => {
  // Standard forms
  it('accepts youtube.com/watch?v=', () => {
    expect(extractYoutubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(extractYoutubeId('http://youtube.com/watch?v=dQw4w9WgXcQ&t=42')).toBe('dQw4w9WgXcQ')
  })

  it('accepts youtube.com/v/', () => {
    expect(extractYoutubeId('https://www.youtube.com/v/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('accepts youtube.com/embed/', () => {
    expect(extractYoutubeId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('accepts youtu.be/', () => {
    expect(extractYoutubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(extractYoutubeId('https://youtu.be/dQw4w9WgXcQ?t=42')).toBe('dQw4w9WgXcQ')
  })

  it('accepts /shorts/', () => {
    expect(extractYoutubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('accepts /live/', () => {
    expect(extractYoutubeId('https://www.youtube.com/live/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  })

  it('accepts bare 11-char id', () => {
    expect(extractYoutubeId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(extractYoutubeId('  dQw4w9WgXcQ  ')).toBe('dQw4w9WgXcQ')
  })

  it('returns null for junk', () => {
    expect(extractYoutubeId('')).toBeNull()
    expect(extractYoutubeId('not-a-youtube-url')).toBeNull()
    expect(extractYoutubeId('   ')).toBeNull()
  })

  it('returns null for wrong length', () => {
    expect(extractYoutubeId('https://www.youtube.com/watch?v=short')).toBeNull()
    expect(extractYoutubeId('https://youtu.be/abc')).toBeNull()
    expect(extractYoutubeId('abcdefghij')).toBeNull() // 10 chars
    expect(extractYoutubeId('abcdefghijkl')).toBeNull() // 12 chars
  })

  it('returns null for other hosts', () => {
    expect(extractYoutubeId('https://vimeo.com/123456789')).toBeNull()
    expect(extractYoutubeId('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull()
  })

  it('handles null/undefined-ish empty input', () => {
    expect(extractYoutubeId('')).toBeNull()
  })
})
