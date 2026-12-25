import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AgentCard } from './agent-card'
import { usePublicAgentContact, usePublicHomeListings } from './api'
import { HOME_LISTING_LIMIT } from './constants'
import {
  LISTING_TYPES,
  PROPERTY_TYPES,
  normalizeKeyword,
  pickListingType,
  pickPropertyType,
  type ListingType,
  type PropertyType,
} from './filters'
import { LISTING_TYPE_LABELS, PROPERTY_TYPE_LABELS } from './labels'
import { PropertyCard, PropertyCardSkeleton } from './property-card'
import { PublicLayout } from './public-layout'
import {
  changeListingParams,
  DEFAULT_LISTING_SORT,
  serializeListingParams,
  type ListingFilters,
} from './url-state'

const HOME_VALUE_LINE = 'Find properties for sale and rent across the Philippines.'

const focusClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const fieldClass = `w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm ${focusClass}`
const labelClass = 'block text-sm font-medium text-slate-700'
const primaryButton = `motion-button inline-flex items-center justify-center rounded-md bg-brand-green-dark px-4 py-2 text-sm font-medium text-white hover:bg-brand-green-darker disabled:cursor-not-allowed disabled:opacity-60 ${focusClass}`

function HomeSearchForm() {
  const navigate = useNavigate()
  const [keyword, setKeyword] = useState('')
  const [listingType, setListingType] = useState<ListingType | ''>('')
  const [propertyType, setPropertyType] = useState<PropertyType | ''>('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const filters: ListingFilters = {}
    const q = normalizeKeyword(keyword)
    if (q) filters.q = q
    const pickedListingType = pickListingType(listingType)
    if (pickedListingType) filters.listing_type = pickedListingType
    const pickedPropertyType = pickPropertyType(propertyType)
    if (pickedPropertyType) filters.property_type = pickedPropertyType

    const params = serializeListingParams(
      changeListingParams(
        { filters: {}, sort: DEFAULT_LISTING_SORT, page: 1 },
        { filters },
      ),
    )
    const search = params.toString()
    navigate(search ? `/properties?${search}` : '/properties')
  }

  return (
    <form
      aria-label="Search properties"
      onSubmit={handleSubmit}
      className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end"
    >
      <div className="space-y-1 sm:col-span-2 lg:col-span-1">
        <label htmlFor="home-keyword" className={labelClass}>
          Keyword
        </label>
        <input
          id="home-keyword"
          type="search"
          value={keyword}
          maxLength={100}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="Search title, city or area"
          className={fieldClass}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="home-listing-type" className={labelClass}>
          Listing type
        </label>
        <select
          id="home-listing-type"
          value={listingType}
          onChange={(event) => setListingType(event.target.value as ListingType | '')}
          className={fieldClass}
        >
          <option value="">Any</option>
          {LISTING_TYPES.map((value) => (
            <option key={value} value={value}>
              {LISTING_TYPE_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label htmlFor="home-property-type" className={labelClass}>
          Property type
        </label>
        <select
          id="home-property-type"
          value={propertyType}
          onChange={(event) => setPropertyType(event.target.value as PropertyType | '')}
          className={fieldClass}
        >
          <option value="">Any</option>
          {PROPERTY_TYPES.map((value) => (
            <option key={value} value={value}>
              {PROPERTY_TYPE_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <button type="submit" className={primaryButton}>
        Search properties
      </button>
    </form>
  )
}

function HomeListings() {
  const listingsQuery = usePublicHomeListings()
  const data = listingsQuery.data
  const heading =
    data?.mode === 'featured'
      ? 'Featured properties'
      : data?.mode === 'latest'
        ? 'Latest properties'
        : 'Properties'

  return (
    <section aria-labelledby="home-listings-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2
          id="home-listings-heading"
          className="text-xl font-semibold text-slate-900 sm:text-2xl"
        >
          {heading}
        </h2>
        <Link
          to="/properties"
          className={`rounded-md text-sm font-medium text-slate-700 hover:text-slate-900 hover:underline ${focusClass}`}
        >
          View all properties
        </Link>
      </div>

      {listingsQuery.isError ? (
        <div role="alert" className="rounded-lg border border-slate-200 bg-white p-8 text-center">
          <p className="text-slate-700">
            Couldn't load properties. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => void listingsQuery.refetch()}
            className={`mt-4 ${primaryButton}`}
          >
            Retry
          </button>
        </div>
      ) : !data ? (
        <div aria-busy="true" className="space-y-3">
          <p role="status" className="sr-only">
            Loading properties…
          </p>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: HOME_LISTING_LIMIT }, (_, index) => (
              <PropertyCardSkeleton key={index} />
            ))}
          </div>
        </div>
      ) : data.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-slate-700">No properties are listed right now.</p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((property, index) => (
            <PropertyCard key={property.id ?? property.slug ?? index} property={property} />
          ))}
        </div>
      )}
    </section>
  )
}

function HomeContact() {
  const agentQuery = usePublicAgentContact()
  const agent = agentQuery.data

  return (
    <section
      aria-labelledby="home-contact-heading"
      className="mx-auto w-full max-w-2xl space-y-3"
    >
      <h2
        id="home-contact-heading"
        className="text-center text-xl font-semibold text-slate-900 sm:text-2xl"
      >
        Contact
      </h2>

      {agentQuery.isError ? (
        <div role="alert" className="rounded-lg border border-slate-200 bg-white p-6 text-center">
          <p className="text-slate-700">
            Couldn't load contact details. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => void agentQuery.refetch()}
            className={`mt-4 ${primaryButton}`}
          >
            Retry
          </button>
        </div>
      ) : agentQuery.isPending ? (
        <div
          aria-busy="true"
          className="rounded-lg border border-slate-200 bg-white p-4"
        >
          <p role="status" className="sr-only">
            Loading contact details…
          </p>
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className="h-16 w-16 animate-pulse rounded-full bg-slate-200"
            />
            <div aria-hidden="true" className="h-5 w-40 animate-pulse rounded bg-slate-200" />
          </div>
          <div aria-hidden="true" className="mt-4 grid grid-cols-2 gap-2">
            <div className="h-9 animate-pulse rounded bg-slate-200" />
            <div className="h-9 animate-pulse rounded bg-slate-200" />
          </div>
        </div>
      ) : agent ? (
        <AgentCard agent={agent} title="Agent" />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
          Contact details are not available right now.
        </div>
      )}

      <p className="text-center text-sm text-slate-600">
        <Link
          to="/privacy"
          className={`rounded-md underline hover:text-slate-900 ${focusClass}`}
        >
          Privacy Notice
        </Link>
      </p>
    </section>
  )
}

export function PublicHomePage() {
  useEffect(() => {
    document.title = 'Matea | Real Estate Listings'
  }, [])

  return (
    <PublicLayout hideHeader>
      <div className="space-y-10 py-2 sm:space-y-12">
        <section aria-labelledby="home-heading" className="space-y-5">
          <div className="max-w-2xl space-y-3">
            <h1
              id="home-heading"
              className="flex items-center gap-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
            >
              <img
                src="/matea-logo.png"
                alt=""
                width={278}
                height={256}
                className="h-9 w-auto shrink-0 sm:h-10"
              />
              <span>Matea</span>
            </h1>
            <p className="text-base text-slate-600 sm:text-lg">{HOME_VALUE_LINE}</p>
          </div>
          <HomeSearchForm />
        </section>

        <HomeListings />
        <HomeContact />
      </div>
    </PublicLayout>
  )
}
