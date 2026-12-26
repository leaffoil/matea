import { Link, useParams } from 'react-router-dom'
import { useAuth } from '@/features/auth/auth-context'
import { useCurrentAgent } from '@/features/auth/use-current-agent'
import { amenityLabel, type AmenityKey } from '@/features/properties/amenities'
import { canPreviewProperty, useProperty } from '@/features/properties/api'
import { useImages } from '@/features/properties/media/api'
import { useSignedImageUrls } from '@/features/properties/media/use-signed-image'
import { formatPrice } from '@/features/properties/utils/format'
import { youtubeEmbedUrl } from '@/features/public/youtube'
import { AdminLayout } from './admin-layout'
import { PropertyNotFound } from './property-not-found'

function label(value: string | null | undefined): string {
  if (!value) return '—'
  return value.charAt(0).toUpperCase() + value.slice(1).replaceAll('_', ' ')
}

export function PropertyPreviewPage() {
  const { id } = useParams<{ id: string }>()
  const { session, loading } = useAuth()
  const agentQuery = useCurrentAgent()
  const agent = session && !loading && agentQuery.data?.is_active ? agentQuery.data : undefined
  const property = useProperty(agent && id ? id : undefined)
  const isOwner = canPreviewProperty(property.data, agent?.id)
  const imagesQuery = useImages(isOwner ? property.data?.id : undefined)
  const imageUrls = useSignedImageUrls(
    (imagesQuery.data ?? []).map((image) => image.storage_path),
    'owner',
  )

  if (loading || (session && agentQuery.isPending)) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-slate-500">
        Loading property…
      </div>
    )
  }

  if (!session || !agent || !id || property.isPending) {
    if (session && agent && id && property.isPending) {
      return (
        <div className="flex min-h-screen items-center justify-center p-8 text-slate-500">
          Loading property…
        </div>
      )
    }
    return (
      <main className="mx-auto max-w-3xl p-8">
        <PropertyNotFound />
      </main>
    )
  }

  if (property.isError) {
    return (
      <main className="mx-auto max-w-3xl p-8">
        <div className="space-y-3">
          <p className="text-slate-700">
            Couldn't load this property. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => void property.refetch()}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Retry
          </button>
        </div>
      </main>
    )
  }

  if (!property.data || !isOwner) {
    return (
      <main className="mx-auto max-w-3xl p-8">
        <PropertyNotFound />
      </main>
    )
  }

  const data = property.data
  const images = imagesQuery.data ?? []
  const youtubeId = data.youtube_video_id?.trim() ?? ''
  const youtubeUrl = youtubeEmbedUrl(youtubeId)
  const location = [data.area_name, data.barangay, data.city, data.province]
    .filter(Boolean)
    .join(', ')

  return (
    <AdminLayout>
      <section className="space-y-6">
        {data.status !== 'active' ? (
          <p
            role="status"
            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900"
          >
            Preview, not public
          </p>
        ) : null}

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm text-slate-500">Preview</p>
            <h1 className="text-2xl font-semibold text-slate-900">{data.title}</h1>
            <p className="text-sm text-slate-600">Status: {label(data.status)}</p>
          </div>
          <div className="flex gap-2">
            <Link
              to={`/admin/properties/${data.id}/edit`}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Edit
            </Link>
            <Link
              to="/admin/properties"
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Back to properties
            </Link>
          </div>
        </div>

        <p className="text-xl font-semibold text-slate-900">
          {formatPrice(data.price, data.price_period)}
        </p>
        <p className="text-slate-700">{location || 'Location not set'}</p>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">Photos</h2>
          {imagesQuery.isPending ? (
            <p className="text-sm text-slate-500">Loading photos…</p>
          ) : imagesQuery.isError ? (
            <p className="text-sm text-slate-700">Couldn't load photos.</p>
          ) : images.length === 0 ? (
            <p className="text-sm text-slate-600">No photos yet.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((image) =>
                imageUrls[image.storage_path] ? (
                  <img
                    key={image.id}
                    src={imageUrls[image.storage_path]}
                    alt={image.alt_text ?? 'Property photo'}
                    loading="lazy"
                    className="h-48 w-full rounded-md object-cover"
                  />
                ) : (
                  <div
                    key={image.id}
                    className="h-48 w-full animate-pulse rounded-md bg-slate-200"
                    aria-hidden="true"
                  />
                ),
              )}
            </div>
          )}
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">Description</h2>
          <p className="whitespace-pre-line text-slate-700">
            {data.description || 'No description yet.'}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900">Details</h2>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Listing type</dt>
              <dd className="text-slate-900">{label(data.listing_type)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Property type</dt>
              <dd className="text-slate-900">{label(data.property_type)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Furnishing</dt>
              <dd className="text-slate-900">{label(data.furnishing)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Property condition</dt>
              <dd className="text-slate-900">{label(data.property_condition)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Bedrooms / Bathrooms / Parking</dt>
              <dd className="text-slate-900">
                {data.bedrooms ?? '—'} / {data.bathrooms ?? '—'} / {data.parking_slots ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Floor area / Lot area (sqm)</dt>
              <dd className="text-slate-900">
                {data.floor_area_sqm ?? '—'} / {data.lot_area_sqm ?? '—'}
              </dd>
            </div>
            {data.latitude != null && data.longitude != null ? (
              <div>
                <dt className="text-slate-500">Coordinates</dt>
                <dd className="text-slate-900">
                  {data.latitude}, {data.longitude}
                </dd>
              </div>
            ) : null}
          </dl>
        </section>

        {data.amenities.length > 0 ? (
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900">Amenities</h2>
            <ul className="flex flex-wrap gap-2">
              {data.amenities.map((amenity) => (
                <li
                  key={amenity}
                  className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700"
                >
                  {amenityLabel(amenity as AmenityKey)}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {youtubeUrl ? (
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900">Video</h2>
            <iframe
              src={youtubeUrl}
              title={`${data.title} video`}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="aspect-video w-full rounded-lg border border-slate-200"
            />
            <a
              href={`https://www.youtube.com/watch?v=${youtubeId}`}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-blue-700 underline"
            >
              Watch on YouTube
            </a>
          </section>
        ) : null}
      </section>
    </AdminLayout>
  )
}
