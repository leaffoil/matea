import { Link } from 'react-router-dom'
import { formatPrice } from '@/features/properties/utils/format'
import type { PublicPropertyListResult } from './api'
import { isNewListing, publicImageUrl } from './helpers'
import { conditionLabel } from './labels'

export type PublicPropertyListItem = PublicPropertyListResult['items'][number]

const cardLinkClass =
  'group flex h-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'

function listingPrice(property: PublicPropertyListItem): string {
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

function factsFor(property: PublicPropertyListItem): string[] {
  const facts: string[] = []
  if (property.bedrooms != null) {
    facts.push(`${property.bedrooms} ${property.bedrooms === 1 ? 'bed' : 'beds'}`)
  }
  if (property.bathrooms != null) {
    facts.push(`${property.bathrooms} ${property.bathrooms === 1 ? 'bath' : 'baths'}`)
  }
  if (property.floor_area_sqm != null) facts.push(`${property.floor_area_sqm} sqm`)
  return facts
}

export function PropertyCard({ property }: { property: PublicPropertyListItem }) {
  const location = [property.area_name, property.city].filter(Boolean).join(', ')
  const facts = factsFor(property)
  const condition = conditionLabel(property.property_condition)
  const isNew = isNewListing(property.published_at)
  const slug = property.slug ?? property.id ?? ''
  const cover = property.cover_image_path ? publicImageUrl(property.cover_image_path) : null

  return (
    <Link to={`/properties/${encodeURIComponent(slug)}`} className={cardLinkClass}>
      <div className="relative overflow-hidden bg-slate-100">
        {cover ? (
          <img
            src={cover}
            alt={property.title ? `${property.title} cover photo` : 'Property cover photo'}
            loading="lazy"
            className="aspect-[4/3] w-full object-cover"
          />
        ) : (
          <div className="flex aspect-[4/3] w-full items-center justify-center bg-slate-100 text-sm text-slate-500">
            No photo available
          </div>
        )}
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {isNew ? (
            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white">
              New Listing
            </span>
          ) : null}
          {property.is_featured ? (
            <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-medium text-white">
              Featured
            </span>
          ) : null}
          {condition ? (
            <span className="rounded-full bg-slate-900/80 px-2 py-0.5 text-xs font-medium text-white">
              {condition}
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1 p-4">
        <h2 className="break-words text-base font-semibold text-slate-900 group-hover:underline">
          {property.title ?? 'Untitled listing'}
        </h2>
        <p className="text-lg font-semibold text-slate-900">{listingPrice(property)}</p>
        <p className="text-sm text-slate-600">{location || 'Location not available'}</p>
        {facts.length > 0 ? (
          <p className="mt-1 text-sm text-slate-600">{facts.join(' · ')}</p>
        ) : null}
      </div>
    </Link>
  )
}

export function PropertyCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-lg border border-slate-200 bg-white"
    >
      <div className="aspect-[4/3] animate-pulse bg-slate-200" />
      <div className="space-y-3 p-4">
        <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
        <div className="h-5 w-1/2 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200" />
      </div>
    </div>
  )
}
