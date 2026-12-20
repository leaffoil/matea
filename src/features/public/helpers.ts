import { formatPrice } from '@/features/properties/utils/format'
import { NEW_LISTING_DAYS } from './constants'

const DAY_MS = 24 * 60 * 60 * 1000

// A listing is new when published within the last NEW_LISTING_DAYS days. The
// exact boundary counts as new (diff <= 14 days). Future dates are not new.
export function isNewListing(
  publishedAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!publishedAt) return false
  const published = new Date(publishedAt).getTime()
  if (Number.isNaN(published)) return false
  const diff = now.getTime() - published
  return diff >= 0 && diff <= NEW_LISTING_DAYS * DAY_MS
}

type PriceFields = {
  price: number | null
  listing_type: string | null
  price_period: string | null
}

export function listingPrice(property: PriceFields): string {
  const base = formatPrice(property.price)
  if (property.price == null || property.listing_type !== 'rent') return base
  const period =
    property.price_period === 'monthly'
      ? 'month'
      : property.price_period === 'yearly'
        ? 'year'
        : (property.price_period ?? 'month')
  return `${base}/${period}`
}

// Reuse the admin/storage client URL builder so public and admin photos share
// the same bucket and URL shape.
export { getPublicImageUrl as publicImageUrl } from '@/features/properties/media/api'
