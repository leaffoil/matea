import { describe, it, expect } from 'vitest'
import { extractYoutubeId } from './youtube'

const ID = 'dQw4w9WgXcQ'

describe('extractYoutubeId', () => {
  it('accepts each valid URL form', () => {
    expect(extractYoutubeId(`https://www.youtube.com/watch?v=${ID}`)).toBe(ID)
    expect(extractYoutubeId(`http://youtube.com/watch?v=${ID}&t=42`)).toBe(ID)
    expect(extractYoutubeId(`https://m.youtube.com/watch?v=${ID}`)).toBe(ID)
    expect(extractYoutubeId(`https://www.youtube.com/shorts/${ID}`)).toBe(ID)
    expect(extractYoutubeId(`https://www.youtube.com/embed/${ID}`)).toBe(ID)
    expect(extractYoutubeId(`https://www.youtube-nocookie.com/embed/${ID}`)).toBe(ID)
    expect(extractYoutubeId(`https://www.youtube.com/live/${ID}`)).toBe(ID)
    expect(extractYoutubeId(`https://www.youtube.com/v/${ID}`)).toBe(ID)
    expect(extractYoutubeId(`https://youtu.be/${ID}`)).toBe(ID)
    expect(extractYoutubeId(`https://youtu.be/${ID}?t=42`)).toBe(ID)
  })

  it('accepts bare 11-char ids', () => {
    expect(extractYoutubeId(ID)).toBe(ID)
    expect(extractYoutubeId(`  ${ID}  `)).toBe(ID)
  })

  it('accepts surrounding whitespace around valid URLs', () => {
    expect(extractYoutubeId(`  https://youtu.be/${ID}  `)).toBe(ID)
    expect(extractYoutubeId(`\nhttps://www.youtube.com/watch?v=${ID}\t`)).toBe(ID)
  })

  it('rejects evil hosts for every path form', () => {
    expect(extractYoutubeId(`https://evil.example/watch?v=${ID}`)).toBeNull()
    expect(extractYoutubeId(`https://evil.example/shorts/${ID}`)).toBeNull()
    expect(extractYoutubeId(`https://evil.example/embed/${ID}`)).toBeNull()
    expect(extractYoutubeId(`https://evil.example/live/${ID}`)).toBeNull()
    expect(extractYoutubeId(`https://evil.example/v/${ID}`)).toBeNull()
    expect(extractYoutubeId(`https://evil.example/${ID}`)).toBeNull()
  })

  it('rejects look-alike hosts and injected URL parts', () => {
    expect(extractYoutubeId(`https://youtube.com.evil.example/watch?v=${ID}`)).toBeNull()
    expect(extractYoutubeId(`https://youtube.com@evil.example/watch?v=${ID}`)).toBeNull()
    expect(extractYoutubeId(`https://evil.example/?x=youtu.be/${ID}`)).toBeNull()
    expect(extractYoutubeId(`https://vimeo.com/${ID}`)).toBeNull()
  })

  it('rejects non-http(s) URLs', () => {
    expect(extractYoutubeId(`javascript:alert(1)`)).toBeNull()
    expect(extractYoutubeId(`javascript:youtu.be/${ID}`)).toBeNull()
    expect(extractYoutubeId(`ftp://youtu.be/${ID}`)).toBeNull()
  })

  it('rejects wrong-length ids', () => {
    expect(extractYoutubeId(`https://www.youtube.com/watch?v=${ID.slice(0, 10)}`)).toBeNull()
    expect(extractYoutubeId(`https://www.youtube.com/watch?v=${ID}x`)).toBeNull()
    expect(extractYoutubeId(`https://youtu.be/${ID.slice(0, 10)}`)).toBeNull()
    expect(extractYoutubeId('abcdefghij')).toBeNull()
    expect(extractYoutubeId('abcdefghijkl')).toBeNull()
  })

  it('returns null for empty or junk input', () => {
    expect(extractYoutubeId('')).toBeNull()
    expect(extractYoutubeId('   ')).toBeNull()
    expect(extractYoutubeId('not-a-youtube-url')).toBeNull()
  })
})
