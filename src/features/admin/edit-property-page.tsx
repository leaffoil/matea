import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PhotosSection } from '@/features/properties/media/photos-section'
import type { PropertyDetail } from '@/features/properties/api'
import { useProperty, useUpdateProperty } from '@/features/properties/api'
import { SharedForm } from '@/features/properties/shared-form'
import type { PropertyFormInput } from '@/features/properties/schema'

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
    amenities: row.amenities as PropertyFormInput['amenities'],
    youtube_video_id: row.youtube_video_id ? `https://youtu.be/${row.youtube_video_id}` : null,
  }
}

export function EditPropertyPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isNew = searchParams.get('new') === '1'
  const property = useProperty(id)
  const updateProperty = useUpdateProperty(id)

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

  if (!property.data) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold text-slate-900">Property not found</h1>
        <p className="text-slate-700">
          This listing does not exist or you do not have access to it.
        </p>
        <Link
          to="/admin/properties"
          className="inline-block rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Back to properties
        </Link>
      </div>
    )
  }

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Edit property</h1>
      {isNew ? (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Listing saved. Add photos below.
        </p>
      ) : null}
      <SharedForm
        key={property.data.id}
        defaultValues={toFormValues(property.data)}
        saveLabel="Save changes"
        onSave={async (values) => {
          await updateProperty.mutateAsync(values)
          navigate('/admin/properties')
        }}
        onCancel={() => navigate('/admin/properties')}
      />
      <PhotosSection propertyId={property.data.id} />
    </section>
  )
}
