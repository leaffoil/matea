import { describe, expect, it } from 'vitest'
import { sniffImageType } from './sniff'

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
const WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
])

describe('sniffImageType', () => {
  it('detects JPEG, PNG and WebP by magic bytes', () => {
    expect(sniffImageType(JPEG)).toBe('jpeg')
    expect(sniffImageType(PNG)).toBe('png')
    expect(sniffImageType(WEBP)).toBe('webp')
  })

  it('returns null for junk, empty input and text renamed .jpg', () => {
    expect(sniffImageType(new Uint8Array([1, 2, 3, 4]))).toBeNull()
    expect(sniffImageType(new Uint8Array())).toBeNull()
    expect(sniffImageType(new TextEncoder().encode('not an image'))).toBeNull()
  })
})
