import { Link, useSearchParams } from 'react-router-dom'
import { useProperties, type PropertyListItem } from '@/features/properties/api'
import { formatDate, formatPrice } from '@/features/properties/utils/format'

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'sold', label: 'Sold' },
  { value: 'rented', label: 'Rented' },
  { value: 'archived', label: 'Archived' },
] as const

type StatusFilter = (typeof STATUS_OPTIONS)[number]['value']

const BADGE_CLASSES: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  active: 'bg-green-100 text-green-800',
  reserved: 'bg-amber-100 text-amber-800',
  sold: 'bg-blue-100 text-blue-800',
  rented: 'bg-indigo-100 text-indigo-800',
  archived: 'bg-slate-200 text-slate-600',
}

function StatusBadge({ status }: { status: string }) {
  const label = status.charAt(0).toUpperCase() + status.slice(1)
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
        BADGE_CLASSES[status] ?? 'bg-slate-100 text-slate-700'
      }`}
    >
      {label}
    </span>
  )
}

function PropertySummary({ property }: { property: PropertyListItem }) {
  return (
    <div>
      <div className="font-medium text-slate-900">{property.title}</div>
      <div className="text-sm text-slate-500">
        {[property.area_name, property.city].filter(Boolean).join(', ') || 'Location not set'}
      </div>
    </div>
  )
}

export function PropertiesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = searchParams.get('status')
  const status: StatusFilter = STATUS_OPTIONS.some((option) => option.value === statusParam)
    ? (statusParam as StatusFilter)
    : 'all'

  const properties = useProperties(status === 'all' ? undefined : status)

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">Properties</h1>
        <Link
          to="/admin/properties/new"
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Add property
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="status-filter" className="text-sm font-medium text-slate-700">
          Status
        </label>
        <select
          id="status-filter"
          value={status}
          onChange={(event) => {
            const value = event.target.value
            setSearchParams(value === 'all' ? {} : { status: value })
          }}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 shadow-sm"
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <p className="text-sm text-slate-500">Only Active listings appear on the public site.</p>

      {properties.isPending ? <p className="text-slate-500">Loading properties…</p> : null}

      {properties.isError ? (
        <div className="space-y-3">
          <p className="text-slate-700">
            Couldn't load properties. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => void properties.refetch()}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Retry
          </button>
        </div>
      ) : null}

      {properties.data && properties.data.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 p-8 text-center">
          <p className="text-slate-600">No properties yet.</p>
          <Link
            to="/admin/properties/new"
            className="mt-3 inline-block rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Add property
          </Link>
        </div>
      ) : null}

      {properties.data && properties.data.length > 0 ? (
        <>
          <div className="hidden overflow-x-auto rounded-md border border-slate-200 bg-white md:block">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Property</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {properties.data.map((property) => (
                  <tr key={property.id}>
                    <td className="px-4 py-3">
                      <PropertySummary property={property} />
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatPrice(property.price, property.price_period)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={property.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(property.updated_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link
                          to={`/admin/properties/${property.id}/preview`}
                          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Preview
                        </Link>
                        <Link
                          to={`/admin/properties/${property.id}/edit`}
                          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {properties.data.map((property) => (
              <li key={property.id} className="rounded-md border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <PropertySummary property={property} />
                  <StatusBadge status={property.status} />
                </div>
                <p className="mt-2 text-sm text-slate-700">
                  {formatPrice(property.price, property.price_period)}
                </p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">
                    Updated {formatDate(property.updated_at)}
                  </span>
                  <div className="flex gap-2">
                    <Link
                      to={`/admin/properties/${property.id}/preview`}
                      className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Preview
                    </Link>
                    <Link
                      to={`/admin/properties/${property.id}/edit`}
                      className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Edit
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  )
}
