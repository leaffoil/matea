import { z } from 'zod'
import { AMENITY_KEYS } from './amenities'
import { extractYoutubeId } from './utils/youtube'

export const PROPERTY_TYPES = [
  'house_and_lot',
  'condo',
  'townhouse',
  'lot',
  'commercial',
  'apartment',
  'other',
] as const

export const PROPERTY_STATUSES = [
  'draft',
  'active',
  'reserved',
  'sold',
  'rented',
  'archived',
] as const

export const LISTING_TYPES = ['sale', 'rent'] as const

export const PRICE_PERIODS = ['monthly', 'quarterly', 'yearly'] as const

export const FURNISHING_TYPES = ['unfurnished', 'semi_furnished', 'fully_furnished'] as const

const emptyToNull = (value: unknown) => (value === '' || value === undefined ? null : value)

export const propertySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .max(120, 'Title must be 120 characters or fewer'),
    description: z
      .string()
      .max(5000, 'Description must be 5000 characters or fewer')
      .optional()
      .nullable(),
    listing_type: z.enum(LISTING_TYPES).default('sale'),
    property_type: z.enum(PROPERTY_TYPES).default('house_and_lot'),
    status: z.enum(PROPERTY_STATUSES).default('draft'),
    price: z
      .number()
      .min(0, 'Price cannot be negative')
      .max(999999999999, 'Price is too large')
      .optional()
      .nullable(),
    price_period: z.preprocess(emptyToNull, z.enum(PRICE_PERIODS).optional().nullable()),
    furnishing: z.preprocess(emptyToNull, z.enum(FURNISHING_TYPES).optional().nullable()),
    bedrooms: z.number().min(0, 'Bedrooms cannot be negative').optional().nullable(),
    bathrooms: z.number().min(0, 'Bathrooms cannot be negative').optional().nullable(),
    parking_slots: z
      .number()
      .int()
      .min(0, 'Parking slots cannot be negative')
      .optional()
      .nullable(),
    floor_area_sqm: z.number().min(0, 'Floor area cannot be negative').optional().nullable(),
    lot_area_sqm: z.number().min(0, 'Lot area cannot be negative').optional().nullable(),
    province: z.string().optional().nullable(),
    city: z.string().optional().nullable(),
    barangay: z.string().optional().nullable(),
    area_name: z.string().optional().nullable(),
    latitude: z.number().optional().nullable(),
    longitude: z.number().optional().nullable(),
    amenities: z.array(z.enum(AMENITY_KEYS)).optional(),
    youtube_video_id: z.string().optional().nullable(),
    slug: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    // Latitude and longitude must both be present or both absent.
    const hasLat = data.latitude !== undefined && data.latitude !== null
    const hasLng = data.longitude !== undefined && data.longitude !== null
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Latitude and longitude must be provided together.',
        path: ['latitude'],
      })
    }

    // Coordinates must fall inside the Philippines.
    if (hasLat && hasLng) {
      const lat = data.latitude as number
      const lng = data.longitude as number
      if (lat < 4.5 || lat > 21.5 || lng < 116 || lng > 127) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            'That pin is outside the Philippines. Check that latitude and longitude are not swapped.',
          path: ['latitude'],
        })
      }
    }

    // Rentals need a price period; sale listings must not carry one.
    if (data.listing_type === 'rent' && !data.price_period) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Price period is required for rentals.',
        path: ['price_period'],
      })
    }
    if (data.listing_type === 'sale' && data.price_period) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Price period must be empty for sale listings.',
        path: ['price_period'],
      })
    }

    // Publishing needs enough information to be useful and safe to show.
    if (data.status === 'active') {
      if (!data.city || data.city.trim() === '') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'City is required for active listings',
          path: ['city'],
        })
      }
      if (!data.area_name || data.area_name.trim() === '') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Area name is required for active listings',
          path: ['area_name'],
        })
      }
      if (data.price === null || data.price === undefined || data.price <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Price must be greater than 0 for active listings',
          path: ['price'],
        })
      }
    }

    // A non-empty YouTube field must resolve to a video ID.
    if (data.youtube_video_id && !extractYoutubeId(data.youtube_video_id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Enter a valid YouTube link or 11-character video ID.',
        path: ['youtube_video_id'],
      })
    }
  })

// Validator helpers shared by forms and tests.
export function validateLatLngTogether(
  lat: number | null | undefined,
  lng: number | null | undefined,
): boolean {
  const hasLat = lat !== null && lat !== undefined
  const hasLng = lng !== null && lng !== undefined
  return hasLat === hasLng
}

export function validateInPhilippines(
  lat: number | null | undefined,
  lng: number | null | undefined,
): boolean {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return true
  return lat >= 4.5 && lat <= 21.5 && lng >= 116 && lng <= 127
}

export function validatePricePeriodRequirements(
  listing_type: string | null | undefined,
  price_period: string | null | undefined,
): boolean {
  if (!listing_type) return true
  if (listing_type === 'rent' && (!price_period || price_period === '')) return false
  if (listing_type === 'sale' && price_period && price_period !== '') return false
  return true
}

export function maybePublishWarning(
  status: string,
  city: string | null | undefined,
  area_name: string | null | undefined,
  price: number | null | undefined,
): string | null {
  if (status !== 'active') return null
  if (!city || city.trim() === '') return 'City is required for active listings'
  if (!area_name || area_name.trim() === '') return 'Area name is required for active listings'
  if (price === null || price === undefined || price <= 0) {
    return 'Price must be greater than 0 for active listings'
  }
  return null
}

export function validateSlug(slug: string | undefined): boolean {
  if (!slug) return true
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
}

export type PropertyFormInput = z.input<typeof propertySchema>
export type PropertyFormValues = z.output<typeof propertySchema>
