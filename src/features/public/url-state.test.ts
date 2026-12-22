import { describe, expect, it } from 'vitest'
import {
  changeListingParams,
  parseListingParams,
  serializeListingParams,
  type ListingParams,
} from './url-state'

describe('parseListingParams / serializeListingParams', () => {
  it('round-trips a fully populated state', () => {
    const state: ListingParams = {
      filters: {
        q: 'Makati condo',
        listing_type: 'rent',
        property_type: 'condo',
        city: 'Makati',
        province: 'Metro Manila',
        min_price: 10000,
        max_price: 50000,
        bedrooms: 2,
        bathrooms: 1.5,
        furnishing: 'fully_furnished',
        property_condition: 'resale',
        is_featured: true,
      },
      sort: 'price_desc',
      page: 3,
    }

    const params = serializeListingParams(state)

    expect(parseListingParams(params)).toEqual(state)
    expect(params.get('featured')).toBe('true')
    expect(params.get('sort')).toBe('price_desc')
    expect(params.get('page')).toBe('3')
  })

  it('omits defaults and empty values', () => {
    const defaults: ListingParams = { filters: {}, sort: 'newest', page: 1 }
    expect(serializeListingParams(defaults).toString()).toBe('')

    const empty: ListingParams = {
      filters: { q: '   ', city: '  ', min_price: Number.NaN, max_price: -5 },
      sort: 'newest',
      page: 1,
    }
    expect(serializeListingParams(empty).toString()).toBe('')
    expect(parseListingParams(new URLSearchParams())).toEqual(defaults)
  })

  it('ignores unknown enum values and invalid numbers, caps q and keeps high pages', () => {
    const longQ = 'a'.repeat(150)
    const parsed = parseListingParams(
      new URLSearchParams({
        q: longQ,
        listing_type: 'bogus',
        property_type: 'mansion',
        city: '  Makati  ',
        province: '   ',
        min_price: '-10',
        max_price: 'not-a-number',
        bedrooms: '',
        bathrooms: '2.5',
        furnishing: 'gold_plated',
        property_condition: 'fixer_upper',
        featured: 'maybe',
        sort: 'random',
        page: '999',
      }),
    )

    expect(parsed.filters.q).toBe('a'.repeat(100))
    expect(parsed.filters.listing_type).toBeUndefined()
    expect(parsed.filters.property_type).toBeUndefined()
    expect(parsed.filters.city).toBe('Makati')
    expect(parsed.filters.province).toBeUndefined()
    expect(parsed.filters.min_price).toBeUndefined()
    expect(parsed.filters.max_price).toBeUndefined()
    expect(parsed.filters.bedrooms).toBeUndefined()
    expect(parsed.filters.bathrooms).toBe(2.5)
    expect(parsed.filters.furnishing).toBeUndefined()
    expect(parsed.filters.property_condition).toBeUndefined()
    expect(parsed.filters.is_featured).toBeUndefined()
    expect(parsed.sort).toBe('newest')
    expect(parsed.page).toBe(999)
  })

  it('normalizes invalid pages to 1', () => {
    expect(parseListingParams(new URLSearchParams('page=0')).page).toBe(1)
    expect(parseListingParams(new URLSearchParams('page=-3')).page).toBe(1)
    expect(parseListingParams(new URLSearchParams('page=abc')).page).toBe(1)
    expect(parseListingParams(new URLSearchParams('page=2.7')).page).toBe(1)
    expect(parseListingParams(new URLSearchParams('page=2')).page).toBe(2)
  })

  it('treats blank numeric params as absent but keeps zero', () => {
    const blank = parseListingParams(
      new URLSearchParams({ min_price: '  ', max_price: '', bedrooms: '\t', bathrooms: ' ' }),
    )
    expect(blank.filters).toEqual({})

    const zero = parseListingParams(new URLSearchParams({ min_price: '0', bedrooms: '0' }))
    expect(zero.filters).toEqual({ min_price: 0, bedrooms: 0 })
  })

  it('round-trips page numbers above the old 10-page cap', () => {
    const state: ListingParams = { filters: {}, sort: 'newest', page: 42 }
    expect(parseListingParams(serializeListingParams(state)).page).toBe(42)
  })
})

describe('changeListingParams', () => {
  it('resets the page when a filter changes and drops removed filters', () => {
    const state: ListingParams = {
      filters: { city: 'Makati', q: 'condo' },
      sort: 'price_desc',
      page: 3,
    }

    const added = changeListingParams(state, { filters: { listing_type: 'rent' } })
    expect(added).toEqual({
      filters: { city: 'Makati', q: 'condo', listing_type: 'rent' },
      sort: 'price_desc',
      page: 1,
    })
    expect(serializeListingParams(added).get('page')).toBeNull()

    const removed = changeListingParams(added, { filters: { city: undefined } })
    expect(removed.filters).toEqual({ q: 'condo', listing_type: 'rent' })
    expect(removed.page).toBe(1)
  })

  it('resets the page when the sort changes', () => {
    const state: ListingParams = { filters: {}, sort: 'newest', page: 4 }
    expect(changeListingParams(state, { sort: 'price_asc' })).toEqual({
      filters: {},
      sort: 'price_asc',
      page: 1,
    })
  })
})
