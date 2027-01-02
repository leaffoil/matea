import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { amenityLabel, type AmenityKey } from '@/features/properties/amenities'
import { AgentCard, AgentCardSkeleton } from './agent-card'
import { usePublicProperty, type PublicPropertyDetail } from './api'
import { isNewListing, listingPrice } from './helpers'
import { InquiryForm } from './inquiry-form'
import { hasContactActions } from './contact'
import { MobileContactBar } from './mobile-contact-bar'
import {
  conditionLabel,
  FURNISHING_LABELS,
  LISTING_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
} from './labels'
import { PropertyGallery } from './property-gallery'
import { PublicLayout } from './public-layout'

const focusClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const primaryButton = `motion-button inline-flex min-h-11 items-center justify-center rounded-md bg-brand-green-dark px-4 py-2 text-sm font-medium text-white hover:bg-brand-green-darker disabled:cursor-not-allowed disabled:opacity-60 ${focusClass}`
const secondaryButton = `motion-button inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 ${focusClass}`

const numberFormatter = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 2 })

function locationLine(property: PublicPropertyDetail): string {
  const parts = [property.area_name, property.barangay, property.city, property.province]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
  return Array.from(new Set(parts)).join(', ')
}

type SpecKind = 'bedrooms' | 'bathrooms' | 'parking' | 'floorArea' | 'lotArea'
type Spec = { kind: SpecKind; label: string; value: string }

function specsFor(property: PublicPropertyDetail): Spec[] {
  const specs: Array<Spec | null> = [
    property.bedrooms != null
      ? { kind: 'bedrooms', label: 'Bedrooms', value: String(property.bedrooms) }
      : null,
    property.bathrooms != null
      ? { kind: 'bathrooms', label: 'Bathrooms', value: String(property.bathrooms) }
      : null,
    property.parking_slots != null
      ? {
          kind: 'parking',
          label: 'Parking',
          value: `${property.parking_slots} ${property.parking_slots === 1 ? 'slot' : 'slots'}`,
        }
      : null,
    property.floor_area_sqm != null
      ? {
          kind: 'floorArea',
          label: 'Floor area',
          value: `${numberFormatter.format(property.floor_area_sqm)} sqm`,
        }
      : null,
    property.lot_area_sqm != null
      ? {
          kind: 'lotArea',
          label: 'Lot area',
          value: `${numberFormatter.format(property.lot_area_sqm)} sqm`,
        }
      : null,
  ]
  return specs.filter((spec): spec is Spec => spec !== null)
}

function specGridClass(count: number): string {
  if (count <= 1) return 'grid-cols-1'
  if (count === 2) return 'grid-cols-2'
  if (count === 3) return 'grid-cols-2 md:grid-cols-3'
  if (count === 4) return 'grid-cols-2 md:grid-cols-4'
  return 'grid-cols-2 md:grid-cols-3 lg:grid-cols-5'
}

function SpecIcon({ kind }: { kind: SpecKind }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      {kind === 'bedrooms' ? (
        <>
          <path d="M2 4v16" />
          <path d="M2 8h18a2 2 0 0 1 2 2v10" />
          <path d="M2 17h20" />
          <path d="M6 8v9" />
        </>
      ) : null}
      {kind === 'bathrooms' ? (
        <>
          <path d="M4 12h16v2a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-2Z" />
          <path d="M6 12V5a2 2 0 0 1 4 0v1" />
          <path d="M8 19v2M16 19v2" />
        </>
      ) : null}
      {kind === 'parking' ? (
        <>
          <path d="M5 17h14" />
          <path d="M6 17l1.5-5.5h9L18 17" />
          <path d="M4 17v2h3v-2M17 17v2h3v-2" />
          <path d="M8 14h8" />
        </>
      ) : null}
      {kind === 'floorArea' ? (
        <>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M4 10h16M10 4v16" />
        </>
      ) : null}
      {kind === 'lotArea' ? (
        <>
          <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z" />
          <path d="M9 3v15M15 6v15" />
        </>
      ) : null}
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0 text-brand-green-dark"
    >
      <path d="m5 12 4 4L19 6" />
    </svg>
  )
}

function backTarget(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from
  if (typeof from === 'string' && /^\/properties(?:\?|$)/.test(from)) return from
  return '/properties'
}

async function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  document.body.removeChild(textarea)
  if (!copied) throw new Error('Copy failed')
}

function ShareSection() {
  const [message, setMessage] = useState<string | null>(null)

  const copyLink = async () => {
    try {
      await copyToClipboard(window.location.href)
      setMessage('Link copied.')
    } catch {
      setMessage("Couldn't copy the link. Copy it from the address bar instead.")
    }
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-base font-semibold text-slate-900">Share</h2>
      <button
        type="button"
        onClick={() => void copyLink()}
        className={`mt-3 w-full ${secondaryButton}`}
      >
        Copy link
      </button>
      <p role="status" aria-live="polite" className="mt-2 min-h-[1.25rem] text-sm text-slate-600">
        {message}
      </p>
    </section>
  )
}

function DetailSkeleton() {
  return (
    <PublicLayout>
      <div aria-busy="true" className="space-y-6">
        <p role="status" className="sr-only">
          Loading listing…
        </p>
        <div className="h-5 w-36 animate-pulse rounded bg-slate-200" />
        <div className="space-y-3">
          <div className="h-8 w-3/4 animate-pulse rounded bg-slate-200 sm:h-9" />
          <div className="h-9 w-40 animate-pulse rounded bg-slate-200" />
          <div className="h-5 w-64 max-w-full animate-pulse rounded bg-slate-200" />
          <div className="flex flex-wrap gap-2">
            <div className="h-5 w-20 animate-pulse rounded-full bg-slate-200" />
            <div className="h-5 w-16 animate-pulse rounded-full bg-slate-200" />
            <div className="h-5 w-24 animate-pulse rounded-full bg-slate-200" />
          </div>
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-8">
            <div className="space-y-3">
              <div className="aspect-[4/3] w-full animate-pulse rounded-lg bg-slate-200" />
              <div className="flex items-center justify-between gap-3">
                <div className="h-11 w-11 animate-pulse rounded-full bg-slate-200" />
                <div className="h-5 w-12 animate-pulse rounded bg-slate-200" />
                <div className="h-11 w-11 animate-pulse rounded-full bg-slate-200" />
              </div>
              <div className="flex gap-2 overflow-hidden">
                {Array.from({ length: 4 }, (_, index) => (
                  <div
                    key={index}
                    className="h-16 w-24 shrink-0 animate-pulse rounded-md bg-slate-200"
                  />
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <div className="h-6 w-36 animate-pulse rounded bg-slate-200" />
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} className="space-y-2">
                    <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
                    <div className="h-7 w-16 animate-pulse rounded bg-slate-200" />
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <div className="h-6 w-28 animate-pulse rounded bg-slate-200" />
              <div className="space-y-2">
                <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-11/12 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
              </div>
            </div>
            <div className="space-y-3">
              <div className="h-6 w-28 animate-pulse rounded bg-slate-200" />
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className="h-7 w-24 animate-pulse rounded-full bg-slate-200" />
                ))}
              </div>
            </div>
          </div>
          <aside className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="h-5 w-16 animate-pulse rounded bg-slate-200" />
              <div className="mt-3 h-11 w-full animate-pulse rounded-md bg-slate-200" />
              <div className="mt-2 h-5 w-24 animate-pulse rounded bg-slate-200" />
            </div>
            <AgentCardSkeleton />
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="h-5 w-48 max-w-full animate-pulse rounded bg-slate-200" />
              <div className="mt-3 space-y-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className="space-y-1">
                    <div className="h-4 w-14 animate-pulse rounded bg-slate-200" />
                    <div className="h-11 w-full animate-pulse rounded-md bg-slate-200" />
                  </div>
                ))}
                <div className="space-y-1">
                  <div className="h-4 w-16 animate-pulse rounded bg-slate-200" />
                  <div className="h-32 w-full animate-pulse rounded-md bg-slate-200" />
                </div>
                <div className="h-10 w-full animate-pulse rounded bg-slate-200" />
                <div className="h-11 w-full animate-pulse rounded-md bg-slate-200" />
              </div>
            </div>
          </aside>
        </div>
      </div>
    </PublicLayout>
  )
}

export function PublicPropertyPage() {
  const { slug } = useParams<{ slug: string }>()
  const routerLocation = useLocation()
  const [formFocused, setFormFocused] = useState(false)
  const propertyQuery = usePublicProperty(slug)
  const property = propertyQuery.data
  const title = property?.title?.trim() || 'Property'
  const place = property ? locationLine(property) : ''

  useEffect(() => {
    if (propertyQuery.isPending) return
    if (propertyQuery.isError) {
      document.title = 'Unable to load listing | Matea'
      return
    }
    if (!property) {
      document.title = 'Listing not available | Matea'
      return
    }

    const listingTitle = property.title?.trim() || 'Property'
    document.title = `${listingTitle} | Matea`

    const listingPlace = locationLine(property)
    const description = (
      property.description?.trim() ||
      (listingPlace ? `${listingTitle} in ${listingPlace}` : listingTitle)
    )
      .replace(/\s+/g, ' ')
      .slice(0, 160)

    let meta = document.head.querySelector('meta[name="description"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('name', 'description')
      document.head.appendChild(meta)
    }
    meta.setAttribute('content', description)
  }, [property, propertyQuery.isError, propertyQuery.isPending])

  if (propertyQuery.isPending) return <DetailSkeleton />

  if (propertyQuery.isError) {
    return (
      <PublicLayout>
        <section role="alert" className="mx-auto max-w-2xl space-y-4 py-8">
          <h1 className="text-2xl font-semibold text-slate-900">Couldn't load this listing</h1>
          <p className="text-slate-600">Check your connection and try again.</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void propertyQuery.refetch()}
              className={primaryButton}
            >
              Retry
            </button>
            <Link to="/properties" className={secondaryButton}>
              Back to properties
            </Link>
          </div>
        </section>
      </PublicLayout>
    )
  }

  if (!property) {
    return (
      <PublicLayout>
        <section className="mx-auto max-w-2xl space-y-4 py-8">
          <h1 className="text-2xl font-semibold text-slate-900">
            This listing is no longer available
          </h1>
          <p className="text-slate-600">It may have been sold, rented, or removed.</p>
          <Link to="/properties" className={primaryButton}>
            Browse properties
          </Link>
        </section>
      </PublicLayout>
    )
  }

  const specs = specsFor(property)
  const amenities = property.amenities ?? []
  const condition = conditionLabel(property.property_condition)
  const propertyId = property.id
  const agentId = property.agent_id
  const from = backTarget(routerLocation.state)
  const canInquire = Boolean(propertyId && agentId)
  const showContactBar = hasContactActions(property.agent, canInquire)

  const badges = [
    isNewListing(property.published_at)
      ? { label: 'New Listing', className: 'bg-emerald-600 text-white' }
      : null,
    property.is_featured ? { label: 'Featured', className: 'bg-amber-500 text-white' } : null,
    condition ? { label: condition, className: 'bg-slate-900 text-white' } : null,
  ].filter((badge): badge is { label: string; className: string } => badge !== null)

  return (
    <PublicLayout reserveBottomBar={showContactBar}>
      <div className="space-y-6">
        <Link
          to={from}
          className={`inline-flex rounded-md text-sm font-medium text-slate-700 hover:text-slate-900 ${focusClass}`}
        >
          &larr; Back to properties
        </Link>

        <header className="space-y-3">
          <h1 className="break-words text-2xl font-semibold text-slate-900 sm:text-3xl">{title}</h1>
          <p className="text-3xl font-bold text-brand-green-dark">{listingPrice(property)}</p>
          <p className="text-slate-600">{place || 'Location not available'}</p>

          <div className="flex flex-wrap gap-2">
            {badges.map((badge) => (
              <span
                key={badge.label}
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}
              >
                {badge.label}
              </span>
            ))}
            {property.listing_type ? (
              <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
                {LISTING_TYPE_LABELS[property.listing_type]}
              </span>
            ) : null}
            {property.property_type ? (
              <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
                {PROPERTY_TYPE_LABELS[property.property_type]}
              </span>
            ) : null}
            {property.furnishing ? (
              <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
                {FURNISHING_LABELS[property.furnishing]}
              </span>
            ) : null}
          </div>
        </header>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-8">
            <PropertyGallery
              images={property.images}
              title={property.title}
              videoId={property.youtube_video_id}
            />

            <section data-reveal className="space-y-3">
              <h2 className="text-lg font-semibold text-slate-900">Property details</h2>
              {specs.length > 0 ? (
                <dl
                  className={`grid gap-3 rounded-lg border border-slate-200 bg-white p-4 ${specGridClass(specs.length)}`}
                >
                  {specs.map((spec, index) => (
                    <div
                      key={spec.kind}
                      className={
                        specs.length > 1 && specs.length % 2 === 1 && index === specs.length - 1
                          ? 'max-md:col-span-2'
                          : undefined
                      }
                    >
                      <dt className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                        <span className="text-brand-green-dark">
                          <SpecIcon kind={spec.kind} />
                        </span>
                        {spec.label}
                      </dt>
                      <dd className="mt-1 text-xl font-semibold text-slate-900">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-slate-600">No property details provided.</p>
              )}
            </section>

            <section data-reveal className="space-y-3">
              <h2 className="text-lg font-semibold text-slate-900">Description</h2>
              {property.description?.trim() ? (
                <p className="max-w-prose whitespace-pre-line break-words text-slate-700">
                  {property.description}
                </p>
              ) : (
                <p className="text-sm text-slate-600">No description provided.</p>
              )}
            </section>

            {amenities.length > 0 ? (
              <section data-reveal className="space-y-3">
                <h2 className="text-lg font-semibold text-slate-900">Amenities</h2>
                <ul className="flex flex-wrap gap-2 text-sm text-slate-700">
                  {amenities.map((key) => (
                    <li
                      key={key}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1"
                    >
                      <CheckIcon />
                      {amenityLabel(key as AmenityKey)}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <aside data-reveal className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <ShareSection />
            <AgentCard agent={property.agent} />
            {propertyId && agentId ? (
              <div
                onFocusCapture={() => setFormFocused(true)}
                onBlurCapture={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setFormFocused(false)
                  }
                }}
              >
                <InquiryForm propertyId={propertyId} agentId={agentId} title={title} />
              </div>
            ) : (
              <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
                Inquiries are unavailable for this listing.
              </p>
            )}
          </aside>
        </div>
      </div>
      <MobileContactBar agent={property.agent} canInquire={canInquire} hidden={formFocused} />
    </PublicLayout>
  )
}
