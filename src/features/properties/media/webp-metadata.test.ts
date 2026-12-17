import { describe, expect, it } from 'vitest'
import { assertNoMetadata, hasMetadata } from './webp-metadata'

function ascii(text: string): number[] {
  return Array.from(text, (char) => char.charCodeAt(0))
}

function chunk(fourcc: string, data: number[]): Uint8Array {
  const padded = data.length + (data.length % 2)
  const out = new Uint8Array(8 + padded)
  out.set(ascii(fourcc), 0)
  out[4] = data.length & 0xff
  out[5] = (data.length >> 8) & 0xff
  out[6] = (data.length >> 16) & 0xff
  out[7] = (data.length >> 24) & 0xff
  out.set(data, 8)
  return out
}

function webp(chunks: Uint8Array[]): Uint8Array {
  const bodySize = 4 + chunks.reduce((total, item) => total + item.length, 0)
  const out = new Uint8Array(8 + bodySize)
  out.set(ascii('RIFF'), 0)
  out[4] = bodySize & 0xff
  out[5] = (bodySize >> 8) & 0xff
  out[6] = (bodySize >> 16) & 0xff
  out[7] = (bodySize >> 24) & 0xff
  out.set(ascii('WEBP'), 8)
  let offset = 12
  for (const item of chunks) {
    out.set(item, offset)
    offset += item.length
  }
  return out
}

describe('assertNoMetadata', () => {
  it('accepts a clean lossy WebP', () => {
    expect(() => assertNoMetadata(webp([chunk('VP8 ', [1, 2, 3, 4])]))).not.toThrow()
  })

  it('throws on an EXIF chunk', () => {
    expect(() =>
      assertNoMetadata(webp([chunk('VP8X', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), chunk('EXIF', [1, 2, 3])])),
    ).toThrow(/EXIF/)
  })

  it('throws on an XMP chunk', () => {
    expect(() =>
      assertNoMetadata(webp([chunk('VP8X', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), chunk('XMP ', [1, 2])])),
    ).toThrow(/XMP/)
  })

  it('allows an ICCP chunk', () => {
    expect(() =>
      assertNoMetadata(webp([chunk('VP8X', [0x20, 0, 0, 0, 0, 0, 0, 0, 0, 0]), chunk('ICCP', [1, 2])])),
    ).not.toThrow()
  })

  it('allows an odd-size chunk with padding', () => {
    expect(() => assertNoMetadata(webp([chunk('VP8L', [1, 2, 3])]))).not.toThrow()
  })

  it('throws on a truncated buffer', () => {
    const valid = webp([chunk('VP8 ', [1, 2, 3, 4])])
    expect(() => assertNoMetadata(valid.slice(0, valid.length - 1))).toThrow()
  })

  it('throws when a chunk size runs past the buffer', () => {
    const valid = webp([chunk('VP8 ', [1, 2, 3, 4])])
    valid[16] = 0xff
    valid[17] = 0x01
    expect(() => assertNoMetadata(valid)).toThrow(/runs past/)
  })

  it('throws when the RIFF header is missing', () => {
    const bytes = new Uint8Array(16)
    bytes.set(ascii('NOPE'), 0)
    bytes.set(ascii('WEBP'), 8)
    expect(() => assertNoMetadata(bytes)).toThrow(/RIFF/)
  })

  it('throws when the WEBP marker is missing', () => {
    const bytes = new Uint8Array(16)
    bytes.set(ascii('RIFF'), 0)
    bytes.set(ascii('WAVE'), 8)
    expect(() => assertNoMetadata(bytes)).toThrow(/WEBP/)
  })

  it('throws on an unknown chunk', () => {
    expect(() => assertNoMetadata(webp([chunk('ABCD', [1, 2])]))).toThrow(/Unexpected WebP chunk/)
  })
})

describe('hasMetadata', () => {
  it('returns false for clean WebP and true for EXIF/XMP', () => {
    expect(hasMetadata(webp([chunk('VP8 ', [1, 2, 3, 4])]))).toBe(false)
    expect(hasMetadata(webp([chunk('EXIF', [1])]))).toBe(true)
    expect(hasMetadata(webp([chunk('XMP ', [1])]))).toBe(true)
  })
})
