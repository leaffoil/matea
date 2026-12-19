import { describe, it, expect } from 'vitest'
import { PUBLIC_PROPERTY_COLUMNS, canPreviewProperty, toInsertPayload, toRowPayload } from './api'
import type { PropertyFormValues } from './schema'

function baseValues(overrides: Partial<PropertyFormValues> = {}): PropertyFormValues {
  return {
    title: 'Test Property',
    description: null,
    listing_type: 'sale',
    property_type: 'house_and_lot',
    status: 'draft',
    price: 1000000,
    price_period: null,
    furnishing: null,
    property_condition: null,
    bedrooms: null,
    bathrooms: null,
    parking_slots: null,
    floor_area_sqm: null,
    lot_area_sqm: null,
    province: null,
    city: null,
    barangay: null,
    area_name: null,
    latitude: null,
    longitude: null,
    amenities: [],
    youtube_video_id: null,
    ...overrides,
  }
}

describe('toRowPayload', () => {
  it('rounds coordinates to 3 decimals', () => {
    const payload = toRowPayload(baseValues({ latitude: 10.31569, longitude: 123.88541 }))
    expect(payload.latitude).toBe(10.316)
    expect(payload.longitude).toBe(123.885)
  })

  it('keeps null coordinates as null', () => {
    const payload = toRowPayload(baseValues())
    expect(payload.latitude).toBeNull()
    expect(payload.longitude).toBeNull()
  })

  it('converts a YouTube URL to the 11-char id and drops invalid URLs', () => {
    expect(
      toRowPayload(baseValues({ youtube_video_id: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }))
        .youtube_video_id,
    ).toBe('dQw4w9WgXcQ')
    expect(
      toRowPayload(baseValues({ youtube_video_id: 'https://evil.example/watch?v=dQw4w9WgXcQ' }))
        .youtube_video_id,
    ).toBeNull()
    expect(toRowPayload(baseValues({ youtube_video_id: 'dQw4w9WgXcQ' })).youtube_video_id).toBe(
      'dQw4w9WgXcQ',
    )
  })

  it('forces price_period to null for sale listings', () => {
    const payload = toRowPayload(
      baseValues({
        listing_type: 'sale',
        price_period: 'monthly' as PropertyFormValues['price_period'],
      }),
    )
    expect(payload.price_period).toBeNull()
  })

  it('keeps price_period for rentals', () => {
    const payload = toRowPayload(baseValues({ listing_type: 'rent', price_period: 'yearly' }))
    expect(payload.price_period).toBe('yearly')
  })

  it('includes optional property_condition and defaults it to null', () => {
    expect(toRowPayload(baseValues()).property_condition).toBeNull()
    expect(toRowPayload(baseValues({ property_condition: 'resale' })).property_condition).toBe(
      'resale',
    )
  })

  it('turns empty and whitespace strings into null', () => {
    const payload = toRowPayload(
      baseValues({
        title: '  Test Property  ',
        description: '   ',
        province: '',
        city: '   ',
        barangay: '',
        area_name: '',
      }),
    )
    expect(payload.title).toBe('Test Property')
    expect(payload.description).toBeNull()
    expect(payload.province).toBeNull()
    expect(payload.city).toBeNull()
    expect(payload.barangay).toBeNull()
    expect(payload.area_name).toBeNull()
  })
})

describe('published_at ownership', () => {
  it('omits published_at from update payloads', () => {
    expect('published_at' in toRowPayload(baseValues({ status: 'active' }))).toBe(false)
  })

  it('omits published_at from insert payloads, including active listings', () => {
    const payload = toInsertPayload(baseValues({ status: 'active' }), 'agent-id')
    expect('published_at' in payload).toBe(false)
    expect(payload.agent_id).toBe('agent-id')
  })
})

describe('canPreviewProperty', () => {
  const property = { agent_id: 'owner-id' }

  it('allows only the owning agent', () => {
    expect(canPreviewProperty(property, 'owner-id')).toBe(true)
    expect(canPreviewProperty(property, 'other-id')).toBe(false)
  })

  it('denies missing properties or agents', () => {
    expect(canPreviewProperty(null, 'owner-id')).toBe(false)
    expect(canPreviewProperty(undefined, 'owner-id')).toBe(false)
    expect(canPreviewProperty(property, undefined)).toBe(false)
    expect(canPreviewProperty(property, null)).toBe(false)
  })
})

describe('PUBLIC_PROPERTY_COLUMNS', () => {
  it('excludes latitude and longitude', () => {
    const columns = PUBLIC_PROPERTY_COLUMNS.split(',')
    expect(columns).not.toContain('latitude')
    expect(columns).not.toContain('longitude')
  })
})
