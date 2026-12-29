import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PhotosSection } from '@/features/properties/media/photos-section'
import type { PropertyDetail, PropertyStatus } from '@/features/properties/api'
import { useProperty, useSetPropertyStatus, useUpdateProperty } from '@/features/properties/api'
import { normalizeAmenitiesForForm } from '@/features/properties/amenities'
import { SharedForm } from '@/features/properties/shared-form'
import type { PropertyFormInput } from '@/features/properties/schema'
import { PUBLISH_INCOMPLETE_MESSAGE, STATUS_ERROR_MESSAGE } from '@/features/properties/errors'
import { DeleteListingAction } from './delete-listing-action'
import { PropertyNotFound } from './property-not-found'

function toFormValues(row: PropertyDetail): PropertyFormInput {
  return {
    title: row.title,
    description: row.description,
    listing_type: row.listing_type,
    property_type: row.property_type,
    status: row.status,
    price: row.price,
    price_period: row.price_period as PropertyFormInput['price_period'],
    furnishing: row.furnishing,
    property_condition: row.property_condition as PropertyFormInput['property_condition'],
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    parking_slots: row.parking_slots,
    floor_area_sqm: row.floor_area_sqm,
    lot_area_sqm: row.lot_area_sqm,
    province: row.province,
    city: row.city,
    barangay: row.barangay,
    area_name: row.area_name,
    latitude: row.latitude,
    longitude: row.longitude,
    amenities: normalizeAmenitiesForForm(row.amenities),
    youtube_video_id: row.youtube_video_id ? `https://youtu.be/${row.youtube_video_id}` : null,
  }
}

export function EditPropertyPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const isNew = searchParams.get('new') === '1'
  const routeState = location.state as { videoSaved?: boolean; videoError?: string } | null
  const [videoSaved, setVideoSaved] = useState(Boolean(routeState?.videoSaved))
  const [videoError, setVideoError] = useState<string | null>(
    typeof routeState?.videoError === 'string' ? routeState.videoError : null,
  )
  const property = useProperty(id)
  const updateProperty = useUpdateProperty(id)
  const setStatus = useSetPropertyStatus()

  async function changeStatus(status: PropertyStatus) {
    if (!property.data) return
    try {
      await setStatus.mutateAsync({ id: property.data.id, status })
    } catch {
      // The mutation state renders an error below.
    }
  }

  const statusError = setStatus.isError
    ? setStatus.error instanceof Error && setStatus.error.message === PUBLISH_INCOMPLETE_MESSAGE
      ? PUBLISH_INCOMPLETE_MESSAGE
      : STATUS_ERROR_MESSAGE
    : null

  if (property.isPending) return <p className="text-slate-500">Loading property…</p>

  if (property.isError) {
    return (
      <div className="space-y-3">
        <p className="text-slate-700">
          Couldn't load this property. Check your connection and try again.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void property.refetch()}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Retry
          </button>
          <Link
            to="/admin/properties"
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Back to properties
          </Link>
        </div>
      </div>
    )
  }

  if (!property.data) return <PropertyNotFound />

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">Edit property</h1>
        <div className="flex flex-wrap items-center gap-2">
          {property.data.status === 'archived' ? (
            <>
              <button
                type="button"
                disabled={setStatus.isPending}
                onClick={() => void changeStatus('active')}
                className="rounded-md border border-emerald-300 px-4 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Restore to active
              </button>
              <button
                type="button"
                disabled={setStatus.isPending}
                onClick={() => void changeStatus('draft')}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Restore to draft
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={setStatus.isPending}
              onClick={() => void changeStatus('archived')}
              className="rounded-md border border-amber-300 px-4 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Archive
            </button>
          )}
          <Link
            to={`/admin/properties/${property.data.id}/preview`}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Preview
          </Link>
        </div>
      </div>
      {statusError ? (
        <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          {statusError}
        </p>
      ) : null}
      {isNew ? (
        <p
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          Listing saved. Add photos below.
        </p>
      ) : null}
      {videoSaved ? (
        <p
          role="status"
          className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          Video saved
        </p>
      ) : null}
      {videoError ? (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {videoError}
        </p>
      ) : null}
      <SharedForm
        key={property.data.id}
        defaultValues={toFormValues(property.data)}
        saveLabel="Save changes"
        onSave={async (values) => updateProperty.mutateAsync(values)}
        onSaved={() => {
          setVideoSaved(false)
          setVideoError(null)
        }}
        onSaveMismatch={() => {
          setVideoSaved(false)
          setVideoError(null)
        }}
        onFieldChange={() => {
          setVideoSaved(false)
          setVideoError(null)
        }}
        onCancel={() => navigate('/admin/properties')}
      />
      <PhotosSection propertyId={property.data.id} />
      <DeleteListingAction property={property.data} />
    </section>
  )
}
