import { Constants } from '@/types/database'
import type { Database } from '@/types/database'

export type ListingType = Database['public']['Enums']['listing_type']
export type PropertyType = Database['public']['Enums']['property_type']
export type FurnishingType = Database['public']['Enums']['furnishing_type']

// properties.property_condition is text with a CHECK constraint, not a PG enum,
// so its allowed values are mirrored here (see migration 20261219000003_property_condition.sql).
export const PROPERTY_CONDITIONS = [
  'brand_new',
  'resale',
  'pre_selling',
  'under_construction',
] as const
export type PropertyCondition = (typeof PROPERTY_CONDITIONS)[number]

export const LISTING_TYPES = Constants.public.Enums.listing_type
export const PROPERTY_TYPES = Constants.public.Enums.property_type
export const FURNISHING_TYPES = Constants.public.Enums.furnishing_type

export type PublicPropertySort = 'newest' | 'price_asc' | 'price_desc'

export type PublicPropertyFilters = {
  q?: string
  listing_type?: ListingType
  property_type?: PropertyType
  city?: string
  province?: string
  min_price?: number
  max_price?: number
  bedrooms?: number
  bathrooms?: number
  furnishing?: FurnishingType
  property_condition?: PropertyCondition
  is_featured?: boolean
  sort?: PublicPropertySort
}

const MAX_KEYWORD_LENGTH = 100

function isOneOf<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
}

export function normalizeKeyword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  return trimmed.slice(0, MAX_KEYWORD_LENGTH)
}

// Escape LIKE metacharacters so user input matches literally instead of acting
// as a wildcard. Order matters: escape backslashes before % _ and *.
export function escapeLikePattern(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .replace(/\*/g, '\\*')
}

// PostgREST .or() treats commas and parentheses as delimiters, so user input
// could otherwise inject extra filters. Strip them (and quotes) before wrapping
// the value in %...% for ilike.
export function sanitizeKeyword(raw: unknown): string | null {
  const keyword = normalizeKeyword(raw)
  if (!keyword) return null
  const stripped = keyword
    .replace(/[,()"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return stripped || null
}

export function keywordToLikePattern(raw: unknown): string | null {
  const keyword = sanitizeKeyword(raw)
  if (!keyword) return null
  return `%${escapeLikePattern(keyword)}%`
}

export function toNonNegativeNumber(value: unknown): number | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return undefined
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
  }
  const parsed = typeof value === 'number' ? value : NaN
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

export function normalizePriceRange(
  minPrice: unknown,
  maxPrice: unknown,
): { minPrice?: number; maxPrice?: number; swapped: boolean } {
  const min = toNonNegativeNumber(minPrice)
  const max = toNonNegativeNumber(maxPrice)
  if (min !== undefined && max !== undefined && min > max) {
    return { minPrice: max, maxPrice: min, swapped: true }
  }
  return { minPrice: min, maxPrice: max, swapped: false }
}

export function pickListingType(value: unknown): ListingType | undefined {
  return isOneOf(LISTING_TYPES, value) ? value : undefined
}

export function pickPropertyType(value: unknown): PropertyType | undefined {
  return isOneOf(PROPERTY_TYPES, value) ? value : undefined
}

export function pickFurnishingType(value: unknown): FurnishingType | undefined {
  return isOneOf(FURNISHING_TYPES, value) ? value : undefined
}

export function pickPropertyCondition(value: unknown): PropertyCondition | undefined {
  return isOneOf(PROPERTY_CONDITIONS, value) ? value : undefined
}
