import { formatPrice } from '@/features/properties/utils/format'
import {
  FURNISHING_TYPES,
  LISTING_TYPES,
  PROPERTY_CONDITIONS,
  PROPERTY_TYPES,
  normalizePriceRange,
  pickFurnishingType,
  pickListingType,
  pickPropertyCondition,
  pickPropertyType,
  toNonNegativeNumber,
  type PublicPropertySort,
} from './filters'
import {
  CONDITION_LABELS,
  FURNISHING_LABELS,
  LISTING_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
  SORT_LABELS,
} from './labels'
import type { ListingFilters, ListingParams } from './url-state'

const focusClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const fieldClass = `min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 shadow-sm sm:text-sm ${focusClass}`
const labelClass = 'block text-sm font-medium text-slate-700'
const buttonClass = `motion-button inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 ${focusClass}`
const primaryButtonClass = `motion-button inline-flex min-h-11 items-center justify-center rounded-md bg-brand-green-dark px-4 py-2 text-sm font-medium text-white hover:bg-brand-green-darker ${focusClass}`

const MINIMUM_OPTIONS = [1, 2, 3, 4, 5] as const
const SORTS: PublicPropertySort[] = ['newest', 'price_asc', 'price_desc']

function numberInput(value: string): number | undefined {
  if (value.trim() === '') return undefined
  return toNonNegativeNumber(value)
}

type FilterPanelProps = {
  state: ListingParams
  keyword: string
  onKeywordChange: (value: string) => void
  onFilterChange: (patch: Partial<ListingFilters>) => void
  onSortChange: (sort: PublicPropertySort) => void
  onClearAll: () => void
  cities: string[]
  canClear: boolean
  onClose?: () => void
  className?: string
}

export function ListingFilterPanel({
  state,
  keyword,
  onKeywordChange,
  onFilterChange,
  onSortChange,
  onClearAll,
  cities,
  canClear,
  onClose,
  className = '',
}: FilterPanelProps) {
  const selectedCity = state.filters.city
  const cityOptions =
    selectedCity && !cities.includes(selectedCity) ? [...cities, selectedCity] : cities
  const priceRangeSwapped = normalizePriceRange(
    state.filters.min_price,
    state.filters.max_price,
  ).swapped

  return (
    <form
      id="listing-filters"
      aria-label="Property filters"
      onSubmit={(event) => event.preventDefault()}
      className={`space-y-4 rounded-lg border border-slate-200 bg-white p-4 ${className}`}
    >
      <div className="space-y-1">
        <label htmlFor="filter-keyword" className={labelClass}>
          Keyword
        </label>
        <input
          id="filter-keyword"
          type="search"
          value={keyword}
          maxLength={100}
          onChange={(event) => onKeywordChange(event.target.value)}
          placeholder="Search title, city or area"
          className={fieldClass}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="filter-listing-type" className={labelClass}>
          Listing type
        </label>
        <select
          id="filter-listing-type"
          value={state.filters.listing_type ?? ''}
          onChange={(event) =>
            onFilterChange({ listing_type: pickListingType(event.target.value) })
          }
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
        <label htmlFor="filter-property-type" className={labelClass}>
          Property type
        </label>
        <select
          id="filter-property-type"
          value={state.filters.property_type ?? ''}
          onChange={(event) =>
            onFilterChange({ property_type: pickPropertyType(event.target.value) })
          }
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

      <div className="space-y-1">
        <label htmlFor="filter-city" className={labelClass}>
          City
        </label>
        <select
          id="filter-city"
          value={selectedCity ?? ''}
          onChange={(event) => onFilterChange({ city: event.target.value || undefined })}
          className={fieldClass}
        >
          <option value="">Any city</option>
          {cityOptions.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="filter-min-price" className={labelClass}>
            Min price
          </label>
          <input
            id="filter-min-price"
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            value={state.filters.min_price ?? ''}
            onChange={(event) => onFilterChange({ min_price: numberInput(event.target.value) })}
            placeholder="0"
            className={fieldClass}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="filter-max-price" className={labelClass}>
            Max price
          </label>
          <input
            id="filter-max-price"
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            value={state.filters.max_price ?? ''}
            onChange={(event) => onFilterChange({ max_price: numberInput(event.target.value) })}
            placeholder="Any"
            className={fieldClass}
          />
        </div>
      </div>

      {priceRangeSwapped ? (
        <p role="status" className="text-xs font-medium text-amber-700">
          Min price is greater than max price. Showing listings between the two values.
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="filter-bedrooms" className={labelClass}>
            Bedrooms
          </label>
          <select
            id="filter-bedrooms"
            value={state.filters.bedrooms != null ? String(state.filters.bedrooms) : ''}
            onChange={(event) => onFilterChange({ bedrooms: numberInput(event.target.value) })}
            className={fieldClass}
          >
            <option value="">Any</option>
            {MINIMUM_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value}+
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="filter-bathrooms" className={labelClass}>
            Bathrooms
          </label>
          <select
            id="filter-bathrooms"
            value={state.filters.bathrooms != null ? String(state.filters.bathrooms) : ''}
            onChange={(event) => onFilterChange({ bathrooms: numberInput(event.target.value) })}
            className={fieldClass}
          >
            <option value="">Any</option>
            {MINIMUM_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value}+
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="filter-furnishing" className={labelClass}>
          Furnishing
        </label>
        <select
          id="filter-furnishing"
          value={state.filters.furnishing ?? ''}
          onChange={(event) =>
            onFilterChange({ furnishing: pickFurnishingType(event.target.value) })
          }
          className={fieldClass}
        >
          <option value="">Any</option>
          {FURNISHING_TYPES.map((value) => (
            <option key={value} value={value}>
              {FURNISHING_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1">
        <label htmlFor="filter-condition" className={labelClass}>
          Condition
        </label>
        <select
          id="filter-condition"
          value={state.filters.property_condition ?? ''}
          onChange={(event) =>
            onFilterChange({ property_condition: pickPropertyCondition(event.target.value) })
          }
          className={fieldClass}
        >
          <option value="">Any</option>
          {PROPERTY_CONDITIONS.map((value) => (
            <option key={value} value={value}>
              {CONDITION_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <label
        htmlFor="filter-featured"
        className="flex min-h-11 items-center gap-2 text-sm font-medium text-slate-700"
      >
        <input
          id="filter-featured"
          type="checkbox"
          checked={state.filters.is_featured === true}
          onChange={(event) =>
            onFilterChange({ is_featured: event.target.checked ? true : undefined })
          }
          className={`h-5 w-5 rounded border-slate-300 text-slate-900 ${focusClass}`}
        />
        Featured only
      </label>

      <div className="space-y-1">
        <label htmlFor="filter-sort" className={labelClass}>
          Sort by
        </label>
        <select
          id="filter-sort"
          value={state.sort}
          onChange={(event) => onSortChange(event.target.value as PublicPropertySort)}
          className={fieldClass}
        >
          {SORTS.map((value) => (
            <option key={value} value={value}>
              {SORT_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        onClick={onClearAll}
        disabled={!canClear}
        className={`w-full ${buttonClass}`}
      >
        Clear all
      </button>

      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          className={`w-full lg:hidden ${primaryButtonClass}`}
        >
          Show results
        </button>
      ) : null}
    </form>
  )
}

type Chip = { key: string; label: string; patch: Partial<ListingFilters> }

export function ActiveFilterChips({
  filters,
  onRemove,
}: {
  filters: ListingFilters
  onRemove: (patch: Partial<ListingFilters>) => void
}) {
  const chips: Chip[] = []

  if (filters.q) chips.push({ key: 'q', label: `Keyword: ${filters.q}`, patch: { q: undefined } })
  if (filters.listing_type) {
    chips.push({
      key: 'listing_type',
      label: `Listing type: ${LISTING_TYPE_LABELS[filters.listing_type]}`,
      patch: { listing_type: undefined },
    })
  }
  if (filters.property_type) {
    chips.push({
      key: 'property_type',
      label: `Property type: ${PROPERTY_TYPE_LABELS[filters.property_type]}`,
      patch: { property_type: undefined },
    })
  }
  if (filters.city) {
    chips.push({ key: 'city', label: `City: ${filters.city}`, patch: { city: undefined } })
  }
  if (filters.province) {
    chips.push({
      key: 'province',
      label: `Province: ${filters.province}`,
      patch: { province: undefined },
    })
  }
  if (filters.min_price != null) {
    chips.push({
      key: 'min_price',
      label: `Min price: ${formatPrice(filters.min_price)}`,
      patch: { min_price: undefined },
    })
  }
  if (filters.max_price != null) {
    chips.push({
      key: 'max_price',
      label: `Max price: ${formatPrice(filters.max_price)}`,
      patch: { max_price: undefined },
    })
  }
  if (filters.bedrooms != null) {
    chips.push({
      key: 'bedrooms',
      label: `Bedrooms: ${filters.bedrooms}+`,
      patch: { bedrooms: undefined },
    })
  }
  if (filters.bathrooms != null) {
    chips.push({
      key: 'bathrooms',
      label: `Bathrooms: ${filters.bathrooms}+`,
      patch: { bathrooms: undefined },
    })
  }
  if (filters.furnishing) {
    chips.push({
      key: 'furnishing',
      label: `Furnishing: ${FURNISHING_LABELS[filters.furnishing]}`,
      patch: { furnishing: undefined },
    })
  }
  if (filters.property_condition) {
    chips.push({
      key: 'property_condition',
      label: `Condition: ${CONDITION_LABELS[filters.property_condition]}`,
      patch: { property_condition: undefined },
    })
  }
  if (filters.is_featured) {
    chips.push({
      key: 'is_featured',
      label: 'Featured only',
      patch: { is_featured: undefined },
    })
  }

  if (chips.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Active filters">
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex max-w-full min-w-0 items-center rounded-full border border-slate-300 bg-white pl-3 text-sm text-slate-700"
        >
          <span className="break-all">{chip.label}</span>
          <button
            type="button"
            onClick={() => onRemove(chip.patch)}
            aria-label={`Remove ${chip.label}`}
            className={`motion-button inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 ${focusClass}`}
          >
            <span aria-hidden="true">×</span>
          </button>
        </span>
      ))}
    </div>
  )
}
