import { describe, expect, it } from 'vitest'
import {
  escapeLikePattern,
  keywordToLikePattern,
  normalizeKeyword,
  normalizePriceRange,
  toNonNegativeNumber,
} from './filters'

describe('toNonNegativeNumber', () => {
  it('treats blank and whitespace strings as undefined, not zero', () => {
    expect(toNonNegativeNumber('')).toBeUndefined()
    expect(toNonNegativeNumber('   ')).toBeUndefined()
    expect(toNonNegativeNumber('\t\n')).toBeUndefined()
  })

  it('parses non-negative finite numbers and trims strings', () => {
    expect(toNonNegativeNumber(' 2.5 ')).toBe(2.5)
    expect(toNonNegativeNumber('0')).toBe(0)
    expect(toNonNegativeNumber(0)).toBe(0)
    expect(toNonNegativeNumber(3)).toBe(3)
  })

  it('rejects negative, infinite, NaN and non-string values', () => {
    expect(toNonNegativeNumber('-1')).toBeUndefined()
    expect(toNonNegativeNumber(-1)).toBeUndefined()
    expect(toNonNegativeNumber('Infinity')).toBeUndefined()
    expect(toNonNegativeNumber(Number.NaN)).toBeUndefined()
    expect(toNonNegativeNumber(null)).toBeUndefined()
    expect(toNonNegativeNumber(undefined)).toBeUndefined()
    expect(toNonNegativeNumber('abc')).toBeUndefined()
  })
})

describe('normalizePriceRange', () => {
  it('swaps reversed bounds and ignores blank bounds', () => {
    expect(normalizePriceRange('', '100')).toEqual({
      minPrice: undefined,
      maxPrice: 100,
      swapped: false,
    })
    expect(normalizePriceRange(500, 200)).toEqual({
      minPrice: 200,
      maxPrice: 500,
      swapped: true,
    })
  })
})

describe('keyword helpers', () => {
  it('normalizes, strips PostgREST delimiters and escapes LIKE wildcards', () => {
    expect(normalizeKeyword('  ')).toBeNull()
    expect(normalizeKeyword('a'.repeat(200))).toHaveLength(100)
    expect(keywordToLikePattern('a,b(c)')).toBe('%a b c%')
    expect(escapeLikePattern('50%_*\\')).toBe('50\\%\\_\\*\\\\')
  })
})
