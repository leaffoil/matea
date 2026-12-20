import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { usePublicCities, usePublicProperties } from './api'
import { DEFAULT_PAGE_SIZE, MAX_PAGE } from './constants'
import { normalizeKeyword, type PublicPropertyFilters, type PublicPropertySort } from './filters'
import { ActiveFilterChips, ListingFilterPanel } from './listing-filters'
import { PropertyCard, PropertyCardSkeleton } from './property-card'
import { PublicLayout } from './public-layout'
import {
  changeListingParams,
  DEFAULT_LISTING_SORT,
  parseListingParams,
  serializeListingParams,
  type ListingFilters,
} from './url-state'

const focusClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const primaryButton = `rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60 ${focusClass}`
const secondaryButton = `rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 ${focusClass}`

export function PublicListingPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const state = parseListingParams(searchParams)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [keyword, setKeyword] = useState(state.filters.q ?? '')
  const [syncedQ, setSyncedQ] = useState(state.filters.q)

  // Reset the draft input when the URL keyword changes externally (chip remove,
  // clear all, back/forward) without adding an effect-driven state sync.
  if (syncedQ !== state.filters.q) {
    setSyncedQ(state.filters.q)
    setKeyword(state.filters.q ?? '')
  }

  const queryFilters: PublicPropertyFilters = { ...state.filters, sort: state.sort }
  const properties = usePublicProperties(queryFilters, state.page, DEFAULT_PAGE_SIZE)
  const citiesQuery = usePublicCities()
  const cities = citiesQuery.data ?? []

  const applyChange = (change: {
    filters?: Partial<ListingFilters>
    sort?: PublicPropertySort
  }) => {
    setSearchParams((previous) =>
      serializeListingParams(changeListingParams(parseListingParams(previous), change)),
    )
  }

  const clearFilters = () => {
    setKeyword('')
    setSearchParams(
      serializeListingParams({ filters: {}, sort: DEFAULT_LISTING_SORT, page: 1 }),
    )
  }

  useEffect(() => {
    const next = normalizeKeyword(keyword) ?? undefined
    if (next === state.filters.q) return
    const timer = window.setTimeout(() => {
      setSearchParams((previous) => {
        const current = parseListingParams(previous)
        return serializeListingParams(changeListingParams(current, { filters: { q: next } }))
      })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [keyword, state.filters.q, setSearchParams])

  useEffect(() => {
    document.title = state.filters.city ? `Properties in ${state.filters.city} | Matea` : 'Properties | Matea'
  }, [state.filters.city])

  function goToPage(nextPage: number) {
    setSearchParams(serializeListingParams({ ...state, page: nextPage }))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const data = properties.data
  const maxVisibleResults = MAX_PAGE * DEFAULT_PAGE_SIZE
  const activeFilterCount = Object.keys(state.filters).length
  const hasChanges =
    activeFilterCount > 0 || state.sort !== DEFAULT_LISTING_SORT || state.page > 1
  const currentPage = data?.page ?? state.page
  const totalPages = data ? Math.min(data.totalPages, MAX_PAGE) : 0
  const isPageOutOfRange = Boolean(
    data && data.items.length === 0 && data.total > 0 && data.page > totalPages,
  )

  return (
    <PublicLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Properties</h1>
            <p className="mt-1 text-sm text-slate-600">
              Browse active listings for sale and rent.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-controls="listing-filters"
            className={`${secondaryButton} lg:hidden`}
          >
            {filtersOpen ? 'Hide filters' : 'Filters'}
            {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <ListingFilterPanel
            state={state}
            keyword={keyword}
            onKeywordChange={setKeyword}
            onFilterChange={(patch) => applyChange({ filters: patch })}
            onSortChange={(sort) => applyChange({ sort })}
            onClearAll={clearFilters}
            cities={cities}
            canClear={hasChanges}
            className={`${filtersOpen ? 'block' : 'hidden'} lg:sticky lg:top-6 lg:block lg:self-start`}
          />

          <div className="min-w-0 space-y-4">
            <ActiveFilterChips
              filters={state.filters}
              onRemove={(patch) => applyChange({ filters: patch })}
            />

            <div
              className="space-y-4"
              aria-busy={properties.isFetching ? true : undefined}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p aria-live="polite" className="text-sm font-medium text-slate-700">
                  {data
                    ? `${data.total} ${data.total === 1 ? 'property' : 'properties'}`
                    : properties.isError
                      ? 'Unable to load properties'
                      : 'Loading properties…'}
                </p>
                {properties.isFetching && data ? (
                  <span className="text-xs text-slate-500" aria-hidden="true">
                    Updating…
                  </span>
                ) : null}
              </div>

              {data && data.total > maxVisibleResults ? (
                <p className="text-sm text-slate-600">
                  Showing the first {maxVisibleResults} results. Refine your search to see more.
                </p>
              ) : null}

              {properties.isError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-slate-200 bg-white p-8 text-center"
                >
                  <p className="text-slate-700">
                    Couldn't load properties. Check your connection and try again.
                  </p>
                  <button
                    type="button"
                    onClick={() => void properties.refetch()}
                    className={`mt-4 ${primaryButton}`}
                  >
                    Retry
                  </button>
                </div>
              ) : !data ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 6 }, (_, index) => (
                    <PropertyCardSkeleton key={index} />
                  ))}
                </div>
              ) : data.items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
                  {isPageOutOfRange ? (
                    <>
                      <p className="text-slate-700">No listings on this page.</p>
                      <button
                        type="button"
                        onClick={() => goToPage(1)}
                        className={`mt-4 ${secondaryButton}`}
                      >
                        Go to page 1
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-slate-700">No properties match your filters.</p>
                      <button
                        type="button"
                        onClick={clearFilters}
                        className={`mt-4 ${secondaryButton}`}
                      >
                        Clear filters
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {data.items.map((property, index) => (
                    <PropertyCard
                      key={property.id ?? property.slug ?? index}
                      property={property}
                    />
                  ))}
                </div>
              )}
            </div>

            {data && !properties.isError && data.items.length > 0 && totalPages > 1 ? (
              <nav
                aria-label="Pagination"
                className="flex flex-wrap items-center justify-center gap-2 pt-2"
              >
                <button
                  type="button"
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className={secondaryButton}
                >
                  Previous
                </button>
                {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                  (pageNumber) => (
                    <button
                      key={pageNumber}
                      type="button"
                      onClick={() => goToPage(pageNumber)}
                      aria-current={pageNumber === currentPage ? 'page' : undefined}
                      className={`rounded-md border px-3 py-2 text-sm font-medium ${
                        pageNumber === currentPage
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      } ${focusClass}`}
                    >
                      {pageNumber}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  className={secondaryButton}
                >
                  Next
                </button>
              </nav>
            ) : null}
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}
