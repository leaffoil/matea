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

// Reuse the admin/storage client URL builder so public and admin photos share
// the same bucket and URL shape.
export { getPublicImageUrl as publicImageUrl } from '@/features/properties/media/api'
