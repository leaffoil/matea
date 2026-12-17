import { describe, it, expect } from 'vitest'
import { slugify, isValidSlug, computeSlug } from './slug'

describe('slugify', () => {
  it('handles empty string', () => {
    expect(slugify('')).toBe('listing')
  })

  it('handles diacritics', () => {
    const slug = slugify('Mañana Villa')
    expect(slug).toMatch(/^manana-villa-[a-z0-9]{4}$/)
  })

  it('handles symbols and special chars', () => {
    const slug = slugify('Lakefront!@#$%^&*()Villa')
    expect(slug).toMatch(/^lakefront-villa-[a-z0-9]{4}$/)
  })

  it('caps at 60 chars total (54 base + 1 hyphen + 4 random)', () => {
    const longTitle = 'A'.repeat(100)
    const slug = slugify(longTitle)
    expect(slug.length).toBeLessThanOrEqual(60)
    expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it('matches required format regex', () => {
    const slug = slugify('Test Property')
    expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })

  it('fallback to "listing" for empty/whitespace', () => {
    expect(slugify('   ')).toBe('listing')
    expect(slugify('!!!')).toBe('listing')
  })
})

describe('isValidSlug', () => {
  it('accepts valid slugs', () => {
    expect(isValidSlug('listing')).toBe(true)
    expect(isValidSlug('my-property')).toBe(true)
    expect(isValidSlug('my-property-abc1')).toBe(true)
  })

  it('rejects invalid slugs', () => {
    expect(isValidSlug('')).toBe(false)
    expect(isValidSlug('My-Property')).toBe(false) // uppercase
    expect(isValidSlug('my_property')).toBe(false) // underscore
    expect(isValidSlug('-my-property')).toBe(false) // leading hyphen
    expect(isValidSlug('my-property-')).toBe(false) // trailing hyphen
    expect(isValidSlug('my--property')).toBe(false) // double hyphen
  })
})

describe('computeSlug', () => {
  it('returns base slug if not in existing set', () => {
    const existing = new Set<string>()
    const slug = computeSlug('Test Property', existing)
    expect(slug).toMatch(/^test-property-[a-z0-9]{4}$/)
    expect(existing.has(slug)).toBe(true)
  })

  it('appends random suffix if base exists in set', () => {
    const existing = new Set<string>()
    const first = computeSlug('Test Property', existing)
    const slug = computeSlug('Test Property', existing)
    expect(slug).toMatch(/^test-property-[a-z0-9]{4}$/)
    expect(slug).not.toBe(first)
  })
})
