import type {
  FurnishingType,
  ListingType,
  PropertyCondition,
  PropertyType,
  PublicPropertySort,
} from './filters'

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  sale: 'For sale',
  rent: 'For rent',
}

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  house_and_lot: 'House and lot',
  condo: 'Condo',
  townhouse: 'Townhouse',
  lot: 'Lot',
  commercial: 'Commercial',
  apartment: 'Apartment',
  other: 'Other',
}

export const FURNISHING_LABELS: Record<FurnishingType, string> = {
  unfurnished: 'Unfurnished',
  semi_furnished: 'Semi-furnished',
  fully_furnished: 'Fully furnished',
}

export const CONDITION_LABELS: Record<PropertyCondition, string> = {
  brand_new: 'Brand new',
  resale: 'Resale',
  pre_selling: 'Pre-selling',
  under_construction: 'Under construction',
}

export const SORT_LABELS: Record<PublicPropertySort, string> = {
  newest: 'Newest',
  price_asc: 'Price: Low to High',
  price_desc: 'Price: High to Low',
}

export function conditionLabel(value: string | null | undefined): string | null {
  if (!value) return null
  if (value in CONDITION_LABELS) return CONDITION_LABELS[value as PropertyCondition]
  return value.charAt(0).toUpperCase() + value.slice(1).replaceAll('_', ' ')
}
