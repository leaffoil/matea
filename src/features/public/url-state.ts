import { MAX_PAGE } from './constants'
import {
  normalizeKeyword,
  pickFurnishingType,
  pickListingType,
  pickPropertyCondition,
  pickPropertyType,
  toNonNegativeNumber,
  type PublicPropertyFilters,
  type PublicPropertySort,
} from './filters'

export type ListingFilters = Omit<PublicPropertyFilters, 'sort'>

export type ListingParams = {
  filters: ListingFilters
  sort: PublicPropertySort
  page: number
}

export const DEFAULT_LISTING_SORT: PublicPropertySort = 'newest'

const SORTS: readonly PublicPropertySort[] = ['newest', 'price_asc', 'price_desc']

function isSort(value: unknown): value is PublicPropertySort {
  return typeof value === 'string' && (SORTS as readonly string[]).includes(value)
}

function clampPage(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1
  return Math.min(Math.max(Math.trunc(value), 1), MAX_PAGE)
}

function parsePageParam(raw: string | null): number {
  if (raw === null) return 1
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return 1
  return clampPage(Number.parseInt(trimmed, 10))
}

function parseNumberParam(raw: string | null): number | undefined {
  if (raw === null) return undefined
  const trimmed = raw.trim()
  if (trimmed === '') return undefined
  return toNonNegativeNumber(trimmed)
}

function parseTextParam(raw: string | null): string | undefined {
  if (raw === null) return undefined
  const trimmed = raw.trim()
  return trimmed ? trimmed : undefined
}

export function parseListingParams(params: URLSearchParams): ListingParams {
  const filters: ListingFilters = {}

  const q = normalizeKeyword(params.get('q'))
  if (q) filters.q = q

  const listingType = pickListingType(params.get('listing_type'))
  if (listingType) filters.listing_type = listingType

  const propertyType = pickPropertyType(params.get('property_type'))
  if (propertyType) filters.property_type = propertyType

  const city = parseTextParam(params.get('city'))
  if (city) filters.city = city

  const province = parseTextParam(params.get('province'))
  if (province) filters.province = province

  const minPrice = parseNumberParam(params.get('min_price'))
  if (minPrice !== undefined) filters.min_price = minPrice

  const maxPrice = parseNumberParam(params.get('max_price'))
  if (maxPrice !== undefined) filters.max_price = maxPrice

  const bedrooms = parseNumberParam(params.get('bedrooms'))
  if (bedrooms !== undefined) filters.bedrooms = bedrooms

  const bathrooms = parseNumberParam(params.get('bathrooms'))
  if (bathrooms !== undefined) filters.bathrooms = bathrooms

  const furnishing = pickFurnishingType(params.get('furnishing'))
  if (furnishing) filters.furnishing = furnishing

  const propertyCondition = pickPropertyCondition(params.get('property_condition'))
  if (propertyCondition) filters.property_condition = propertyCondition

  if (params.get('featured') === 'true') filters.is_featured = true

  const rawSort = params.get('sort')
  const sort = isSort(rawSort) ? rawSort : DEFAULT_LISTING_SORT

  return { filters, sort, page: parsePageParam(params.get('page')) }
}

export function serializeListingParams(state: ListingParams): URLSearchParams {
  const params = new URLSearchParams()

  const q = normalizeKeyword(state.filters.q)
  if (q) params.set('q', q)

  const listingType = pickListingType(state.filters.listing_type)
  if (listingType) params.set('listing_type', listingType)

  const propertyType = pickPropertyType(state.filters.property_type)
  if (propertyType) params.set('property_type', propertyType)

  const city = typeof state.filters.city === 'string' ? state.filters.city.trim() : ''
  if (city) params.set('city', city)

  const province = typeof state.filters.province === 'string' ? state.filters.province.trim() : ''
  if (province) params.set('province', province)

  const minPrice = toNonNegativeNumber(state.filters.min_price)
  if (minPrice !== undefined) params.set('min_price', String(minPrice))

  const maxPrice = toNonNegativeNumber(state.filters.max_price)
  if (maxPrice !== undefined) params.set('max_price', String(maxPrice))

  const bedrooms = toNonNegativeNumber(state.filters.bedrooms)
  if (bedrooms !== undefined) params.set('bedrooms', String(bedrooms))

  const bathrooms = toNonNegativeNumber(state.filters.bathrooms)
  if (bathrooms !== undefined) params.set('bathrooms', String(bathrooms))

  const furnishing = pickFurnishingType(state.filters.furnishing)
  if (furnishing) params.set('furnishing', furnishing)

  const propertyCondition = pickPropertyCondition(state.filters.property_condition)
  if (propertyCondition) params.set('property_condition', propertyCondition)

  if (state.filters.is_featured === true) params.set('featured', 'true')

  const sort = isSort(state.sort) ? state.sort : DEFAULT_LISTING_SORT
  if (sort !== DEFAULT_LISTING_SORT) params.set('sort', sort)

  const page = clampPage(state.page)
  if (page > 1) params.set('page', String(page))

  return params
}

// Any filter or sort change resets pagination to page 1.
export function changeListingParams(
  state: ListingParams,
  change: { filters?: Partial<ListingFilters>; sort?: PublicPropertySort },
): ListingParams {
  const merged = { ...state.filters, ...(change.filters ?? {}) }
  const filters = Object.fromEntries(
    Object.entries(merged).filter(([, value]) => value !== undefined),
  ) as ListingFilters
  return {
    filters,
    sort: change.sort !== undefined && isSort(change.sort) ? change.sort : state.sort,
    page: 1,
  }
}
