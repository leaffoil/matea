import { describe, it, expect } from 'vitest'
import { propertySchema, maybePublishWarning } from './schema'

function validValues(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Test Property',
    description: 'Nice place',
    listing_type: 'sale' as const,
    property_type: 'house_and_lot' as const,
    status: 'draft' as const,
    price: 1000000,
    price_period: undefined,
    furnishing: undefined,
    property_condition: undefined,
    bedrooms: 3,
    bathrooms: 2,
    parking_slots: 1,
    floor_area_sqm: 100,
    lot_area_sqm: 150,
    province: 'Cebu',
    city: 'Cebu City',
    barangay: 'Mabolo',
    area_name: 'Mountain View',
    latitude: 10.31,
    longitude: 123.89,
    amenities: [],
    youtube_video_id: '',
    ...overrides,
  }
}

describe('propertySchema', () => {
  it('accepts valid base values (sale, in PH)', () => {
    const result = propertySchema.safeParse(validValues())
    expect(result.success).toBe(true)
  })

  // rent requires price_period
  it('rent requires price_period', () => {
    const result = propertySchema.safeParse(
      validValues({ listing_type: 'rent', price_period: undefined }),
    )
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes('price_period'))).toBe(true)
    }
  })

  it('rent accepts price_period', () => {
    const result = propertySchema.safeParse(
      validValues({ listing_type: 'rent', price_period: 'monthly' }),
    )
    expect(result.success).toBe(true)
  })

  // sale forbids price_period
  it('sale forbids price_period', () => {
    const result = propertySchema.safeParse(
      validValues({ listing_type: 'sale', price_period: 'monthly' }),
    )
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.includes('price_period'))).toBe(true)
    }
  })

  it('property_condition is optional and accepts the allowed values', () => {
    for (const condition of ['brand_new', 'resale', 'pre_selling', 'under_construction']) {
      expect(propertySchema.safeParse(validValues({ property_condition: condition })).success).toBe(
        true,
      )
    }
    expect(propertySchema.safeParse(validValues({ property_condition: '' })).success).toBe(true)
    expect(propertySchema.safeParse(validValues({ property_condition: 'used' })).success).toBe(
      false,
    )
  })

  // lat/lng both-or-neither
  it('lat without lng is rejected', () => {
    const result = propertySchema.safeParse(validValues({ latitude: 10.31, longitude: undefined }))
    expect(result.success).toBe(false)
  })

  it('lng without lat is rejected', () => {
    const result = propertySchema.safeParse(validValues({ latitude: undefined, longitude: 123.89 }))
    expect(result.success).toBe(false)
  })

  it('both undefined is accepted', () => {
    const result = propertySchema.safeParse(
      validValues({ latitude: undefined, longitude: undefined }),
    )
    expect(result.success).toBe(true)
  })

  it('accepts canonical keys and unrecognized saved amenities', () => {
    const result = propertySchema.safeParse(
      validValues({
        amenities: [
          'clubhouse',
          'Basketball court',
          'Green spaces',
          'Wide concrete roads',
          'Underground drainage',
        ],
      }),
    )
    expect(result.success).toBe(true)
  })

  // Outside Philippines rejected
  it('outside Philippines is rejected', () => {
    // lat too far north/south
    const north = propertySchema.safeParse(validValues({ latitude: 30, longitude: 121 }))
    expect(north.success).toBe(false)

    const south = propertySchema.safeParse(validValues({ latitude: 0, longitude: 121 }))
    expect(south.success).toBe(false)

    // lng too far west
    const west = propertySchema.safeParse(validValues({ latitude: 14, longitude: 110 }))
    expect(west.success).toBe(false)
  })

  it('inside Philippines is accepted', () => {
    const cebu = propertySchema.safeParse(validValues({ latitude: 10.31, longitude: 123.89 }))
    expect(cebu.success).toBe(true)

    const manila = propertySchema.safeParse(validValues({ latitude: 14.59, longitude: 121.0 }))
    expect(manila.success).toBe(true)
  })

  // Empty numeric inputs become null (we treat undefined as null in handlers)
  it('price undefined is allowed by schema (optional)', () => {
    const result = propertySchema.safeParse(validValues({ price: undefined }))
    expect(result.success).toBe(true)
  })

  it('enforces numeric limits and increments', () => {
    expect(propertySchema.safeParse(validValues({ bedrooms: 50 })).success).toBe(true)
    expect(propertySchema.safeParse(validValues({ bedrooms: 51 })).success).toBe(false)
    expect(propertySchema.safeParse(validValues({ bedrooms: 1.5 })).success).toBe(false)
    expect(propertySchema.safeParse(validValues({ bathrooms: 2.5 })).success).toBe(true)
    expect(propertySchema.safeParse(validValues({ bathrooms: 2.3 })).success).toBe(false)
    expect(propertySchema.safeParse(validValues({ bathrooms: 50.5 })).success).toBe(false)
    expect(propertySchema.safeParse(validValues({ parking_slots: 51 })).success).toBe(false)
    expect(propertySchema.safeParse(validValues({ parking_slots: 1.5 })).success).toBe(false)
    expect(propertySchema.safeParse(validValues({ floor_area_sqm: 1000000 })).success).toBe(true)
    expect(propertySchema.safeParse(validValues({ floor_area_sqm: 1000001 })).success).toBe(false)
    expect(propertySchema.safeParse(validValues({ lot_area_sqm: 100000000 })).success).toBe(true)
    expect(propertySchema.safeParse(validValues({ lot_area_sqm: 100000001 })).success).toBe(false)
  })

  // Publish rule
  it('publish warning when active without city', () => {
    expect(maybePublishWarning('active', '', 'Mountain View', 1000000)).toBe(
      'City is required for active listings',
    )
    expect(maybePublishWarning('active', null, 'Mountain View', 1000000)).toBe(
      'City is required for active listings',
    )
  })

  it('publish warning when active without area_name', () => {
    expect(maybePublishWarning('active', 'Cebu City', '', 1000000)).toBe(
      'Area name is required for active listings',
    )
    expect(maybePublishWarning('active', 'Cebu City', null, 1000000)).toBe(
      'Area name is required for active listings',
    )
  })

  it('publish warning when active without price > 0', () => {
    expect(maybePublishWarning('active', 'Cebu City', 'Mountain View', 0)).toBe(
      'Price must be greater than 0 for active listings',
    )
    expect(maybePublishWarning('active', 'Cebu City', 'Mountain View', null)).toBe(
      'Price must be greater than 0 for active listings',
    )
  })

  it('no publish warning for draft', () => {
    expect(maybePublishWarning('draft', '', '', null)).toBeNull()
  })

  it('no publish warning for active with all fields', () => {
    expect(maybePublishWarning('active', 'Cebu City', 'Mountain View', 1000000)).toBeNull()
  })
})
