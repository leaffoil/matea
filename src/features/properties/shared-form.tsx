import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { youtubeEmbedUrl } from '@/features/public/youtube'
import { AMENITY_KEYS, amenityLabel, isAmenityKey } from './amenities'
import {
  propertySchema,
  maybePublishWarning,
  type PropertyFormInput,
  type PropertyFormValues,
} from './schema'
import { PUBLISH_INCOMPLETE_MESSAGE, SAVE_ERROR_MESSAGE, VIDEO_SAVE_ERROR_MESSAGE } from './errors'
import { maybeWarnHouseLot } from './utils/location-warning'
import { extractYoutubeId } from './utils/youtube'
import type { SavedPropertyRow } from './api'

const inputClass =
  'mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-slate-500 focus:outline-none'
const labelClass = 'block text-sm font-medium text-slate-700'

function toNullableNumber(value: unknown) {
  if (value === '' || value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isNaN(parsed) ? null : parsed
}

function findErrorMessage(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  if (typeof record.message === 'string' && record.message) return record.message
  for (const nested of Object.values(record)) {
    const message = findErrorMessage(nested)
    if (message) return message
  }
  return null
}

type SharedFormProps = {
  defaultValues?: Partial<PropertyFormInput>
  onSave: (values: PropertyFormValues) => Promise<SavedPropertyRow>
  onSaved?: (saved: SavedPropertyRow, videoId: string | null) => void
  onSaveMismatch?: (saved: SavedPropertyRow, videoId: string | null) => void
  onFieldChange?: () => void
  onCancel?: () => void
  saveLabel?: string
}

export function SharedForm({
  defaultValues,
  onSave,
  onSaved,
  onSaveMismatch,
  onFieldChange,
  onCancel,
  saveLabel,
}: SharedFormProps) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PropertyFormInput, unknown, PropertyFormValues>({
    resolver: zodResolver(propertySchema),
    defaultValues: {
      listing_type: 'sale',
      property_type: 'house_and_lot',
      status: 'draft',
      amenities: [],
      ...defaultValues,
    },
  })

  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [savedVideoId, setSavedVideoId] = useState<string | null>(() =>
    extractYoutubeId(defaultValues?.youtube_video_id ?? ''),
  )

  const listingType = useWatch({ control, name: 'listing_type' })
  const status = useWatch({ control, name: 'status' }) ?? 'draft'
  const city = useWatch({ control, name: 'city' })
  const areaName = useWatch({ control, name: 'area_name' })
  const description = useWatch({ control, name: 'description' })
  const price = useWatch({ control, name: 'price' })
  const amenities = useWatch({ control, name: 'amenities' }) ?? []
  const youtubeValue = useWatch({ control, name: 'youtube_video_id' })
  const youtubeText = typeof youtubeValue === 'string' ? youtubeValue.trim() : ''
  const youtubeId = extractYoutubeId(youtubeText)
  const youtubeEmbed = youtubeId ? youtubeEmbedUrl(youtubeId) : null
  const youtubeInvalid = youtubeText !== '' && !youtubeEmbed
  const isSavedVideo = youtubeId !== null && youtubeId === savedVideoId
  const unknownAmenities = amenities.filter((amenity) => !isAmenityKey(amenity))

  // Sale listings never carry a price period.
  useEffect(() => {
    if (listingType === 'sale') setValue('price_period', null)
  }, [listingType, setValue])

  const publishWarning = maybePublishWarning(status, city, areaName, price)
  const locationWarning = maybeWarnHouseLot(areaName ?? undefined, description ?? undefined)

  const toggleAmenity = (key: (typeof AMENITY_KEYS)[number]) => {
    const next = amenities.includes(key)
      ? amenities.filter((item) => item !== key)
      : [...amenities, key]
    setValue('amenities', next, { shouldDirty: true })
  }

  const removeUnknownAmenity = (amenity: string) => {
    setValue(
      'amenities',
      amenities.filter((item) => item !== amenity),
      { shouldDirty: true },
    )
    handleFieldChange()
  }

  const onSubmit = handleSubmit(
    async (values) => {
      setSaveError(null)
      setSaveMessage(null)
      setValidationError(null)
      const expectedVideoId = values.youtube_video_id
        ? extractYoutubeId(values.youtube_video_id)
        : null

      try {
        const saved = await onSave(values)
        if (!saved) {
          setSaveError(SAVE_ERROR_MESSAGE)
          return
        }
        if (saved.youtube_video_id !== expectedVideoId) {
          setSaveError(VIDEO_SAVE_ERROR_MESSAGE)
          onSaveMismatch?.(saved, expectedVideoId)
          return
        }
        const previousVideoId = savedVideoId
        setSavedVideoId(expectedVideoId)
        setSaveMessage(
          expectedVideoId ? 'Video saved' : previousVideoId ? 'Video removed' : 'Changes saved',
        )
        onSaved?.(saved, expectedVideoId)
      } catch (error) {
        // Never surface raw errors, form data, or session details.
        setSaveError(
          error instanceof Error && error.message === PUBLISH_INCOMPLETE_MESSAGE
            ? PUBLISH_INCOMPLETE_MESSAGE
            : SAVE_ERROR_MESSAGE,
        )
      }
    },
    (formErrors) => {
      const message = findErrorMessage(formErrors)
      setValidationError(
        message
          ? `Please fix this before saving: ${message}`
          : 'Please fix the form before saving.',
      )
    },
  )

  const handleFieldChange = () => {
    setSaveMessage(null)
    setValidationError(null)
    onFieldChange?.()
  }

  const youtubeField = register('youtube_video_id')

  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      onChange={handleFieldChange}
      className="space-y-8"
      noValidate
    >
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Basics</h2>

        <div>
          <label htmlFor="title" className={labelClass}>
            Title
          </label>
          <input id="title" className={inputClass} maxLength={120} {...register('title')} />
          {errors.title ? (
            <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="description" className={labelClass}>
            Description
          </label>
          <textarea
            id="description"
            rows={4}
            maxLength={5000}
            className={inputClass}
            {...register('description')}
          />
          {errors.description ? (
            <p className="mt-1 text-sm text-red-600">{errors.description.message}</p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="listing_type" className={labelClass}>
              Listing type
            </label>
            <select id="listing_type" className={inputClass} {...register('listing_type')}>
              <option value="sale">For sale</option>
              <option value="rent">For rent</option>
            </select>
          </div>

          <div>
            <label htmlFor="property_type" className={labelClass}>
              Property type
            </label>
            <select id="property_type" className={inputClass} {...register('property_type')}>
              <option value="house_and_lot">House and lot</option>
              <option value="condo">Condo</option>
              <option value="townhouse">Townhouse</option>
              <option value="lot">Lot</option>
              <option value="commercial">Commercial</option>
              <option value="apartment">Apartment</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label htmlFor="status" className={labelClass}>
              Status
            </label>
            <select id="status" className={inputClass} {...register('status')}>
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="reserved">Reserved</option>
              <option value="sold">Sold</option>
              <option value="rented">Rented</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div>
            <label htmlFor="furnishing" className={labelClass}>
              Furnishing
            </label>
            <select id="furnishing" className={inputClass} {...register('furnishing')}>
              <option value="">Not specified</option>
              <option value="unfurnished">Unfurnished</option>
              <option value="semi_furnished">Semi-furnished</option>
              <option value="fully_furnished">Fully furnished</option>
            </select>
          </div>

          <div>
            <label htmlFor="property_condition" className={labelClass}>
              Property condition
            </label>
            <select
              id="property_condition"
              className={inputClass}
              {...register('property_condition')}
            >
              <option value="">Not specified</option>
              <option value="brand_new">Brand new</option>
              <option value="resale">Resale</option>
              <option value="pre_selling">Pre-selling</option>
              <option value="under_construction">Under construction</option>
            </select>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Price</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="price" className={labelClass}>
              Price (PHP)
            </label>
            <input
              id="price"
              type="number"
              min={0}
              step="any"
              className={inputClass}
              {...register('price', { setValueAs: toNullableNumber })}
            />
            {errors.price ? (
              <p className="mt-1 text-sm text-red-600">{errors.price.message}</p>
            ) : null}
          </div>

          {listingType === 'rent' ? (
            <div>
              <label htmlFor="price_period" className={labelClass}>
                Price period
              </label>
              <select id="price_period" className={inputClass} {...register('price_period')}>
                <option value="">Select a period</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
              {errors.price_period ? (
                <p className="mt-1 text-sm text-red-600">{errors.price_period.message}</p>
              ) : null}
            </div>
          ) : null}
        </div>

        <p className="text-xs text-slate-500">
          Use the full amount in pesos, for example 4500000 for ₱4,500,000.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Details</h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="bedrooms" className={labelClass}>
              Bedrooms
            </label>
            <input
              id="bedrooms"
              type="number"
              min={0}
              step="1"
              className={inputClass}
              {...register('bedrooms', { setValueAs: toNullableNumber })}
            />
            {errors.bedrooms ? (
              <p className="mt-1 text-sm text-red-600">{errors.bedrooms.message}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="bathrooms" className={labelClass}>
              Bathrooms
            </label>
            <input
              id="bathrooms"
              type="number"
              min={0}
              step="0.5"
              className={inputClass}
              {...register('bathrooms', { setValueAs: toNullableNumber })}
            />
            {errors.bathrooms ? (
              <p className="mt-1 text-sm text-red-600">{errors.bathrooms.message}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="parking_slots" className={labelClass}>
              Parking slots
            </label>
            <input
              id="parking_slots"
              type="number"
              min={0}
              step="1"
              className={inputClass}
              {...register('parking_slots', { setValueAs: toNullableNumber })}
            />
            {errors.parking_slots ? (
              <p className="mt-1 text-sm text-red-600">{errors.parking_slots.message}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="floor_area_sqm" className={labelClass}>
              Floor area (sqm)
            </label>
            <input
              id="floor_area_sqm"
              type="number"
              min={0}
              step="any"
              className={inputClass}
              {...register('floor_area_sqm', { setValueAs: toNullableNumber })}
            />
            {errors.floor_area_sqm ? (
              <p className="mt-1 text-sm text-red-600">{errors.floor_area_sqm.message}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="lot_area_sqm" className={labelClass}>
              Lot area (sqm)
            </label>
            <input
              id="lot_area_sqm"
              type="number"
              min={0}
              step="any"
              className={inputClass}
              {...register('lot_area_sqm', { setValueAs: toNullableNumber })}
            />
            {errors.lot_area_sqm ? (
              <p className="mt-1 text-sm text-red-600">{errors.lot_area_sqm.message}</p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Location</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="province" className={labelClass}>
              Province
            </label>
            <input id="province" className={inputClass} {...register('province')} />
          </div>
          <div>
            <label htmlFor="city" className={labelClass}>
              City or municipality
            </label>
            <input id="city" className={inputClass} {...register('city')} />
            {errors.city ? (
              <p className="mt-1 text-sm text-red-600">{errors.city.message}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="barangay" className={labelClass}>
              Barangay
            </label>
            <input id="barangay" className={inputClass} {...register('barangay')} />
          </div>
          <div>
            <label htmlFor="area_name" className={labelClass}>
              Subdivision or area name
            </label>
            <input id="area_name" className={inputClass} {...register('area_name')} />
            {errors.area_name ? (
              <p className="mt-1 text-sm text-red-600">{errors.area_name.message}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="latitude" className={labelClass}>
              Latitude
            </label>
            <input
              id="latitude"
              type="number"
              step="0.001"
              className={inputClass}
              {...register('latitude', { setValueAs: toNullableNumber })}
            />
            {errors.latitude ? (
              <p className="mt-1 text-sm text-red-600">{errors.latitude.message}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="longitude" className={labelClass}>
              Longitude
            </label>
            <input
              id="longitude"
              type="number"
              step="0.001"
              className={inputClass}
              {...register('longitude', { setValueAs: toNullableNumber })}
            />
            {errors.longitude ? (
              <p className="mt-1 text-sm text-red-600">{errors.longitude.message}</p>
            ) : null}
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Provide both coordinates or neither. Coordinates must be inside the Philippines.
        </p>

        {locationWarning ? (
          <p className="rounded-md border border-yellow-300 bg-yellow-50 px-3 py-2 text-sm text-yellow-800">
            {locationWarning}
          </p>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Amenities</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {AMENITY_KEYS.map((key) => (
            <label key={key} className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={amenities.includes(key)}
                onChange={() => toggleAmenity(key)}
                className="h-4 w-4 rounded border-slate-300"
              />
              {amenityLabel(key)}
            </label>
          ))}
        </div>
        {unknownAmenities.length > 0 ? (
          <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-600">Other saved amenities</p>
            <ul className="flex flex-wrap gap-2">
              {unknownAmenities.map((amenity) => (
                <li
                  key={amenity}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700"
                >
                  <span>{amenity}</span>
                  <button
                    type="button"
                    onClick={() => removeUnknownAmenity(amenity)}
                    aria-label={`Remove ${amenity}`}
                    className="text-xs font-medium text-red-600 hover:text-red-700"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Video</h2>
        <div>
          <label htmlFor="youtube_video_id" className={labelClass}>
            YouTube link or video ID
          </label>
          <input
            id="youtube_video_id"
            className={inputClass}
            aria-invalid={youtubeInvalid || undefined}
            aria-describedby={
              youtubeInvalid
                ? 'youtube-video-error youtube-video-help'
                : youtubeEmbed
                  ? 'youtube-video-status youtube-video-help'
                  : 'youtube-video-help'
            }
            {...youtubeField}
          />
          {youtubeInvalid ? (
            <p id="youtube-video-error" role="alert" className="mt-1 text-sm text-red-600">
              This doesn't look like a YouTube link
            </p>
          ) : null}
          {youtubeEmbed ? (
            <div className="mt-3 space-y-2">
              <p
                id="youtube-video-status"
                role="status"
                aria-live="polite"
                className="flex flex-wrap items-center gap-2 text-sm text-slate-700"
              >
                <span className="font-medium text-emerald-700">Video link recognized</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    isSavedVideo ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {isSavedVideo ? 'Saved' : 'Not saved yet'}
                </span>
              </p>
              <iframe
                src={youtubeEmbed}
                title="Video preview"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="aspect-video w-full rounded-lg border border-slate-200"
              />
            </div>
          ) : null}
          <div className="mt-2 flex flex-wrap items-start justify-between gap-2">
            <p id="youtube-video-help" className="text-xs text-slate-500">
              Paste the full YouTube link. You can also paste the 11-character video ID.
            </p>
            {youtubeText ? (
              <button
                type="button"
                onClick={() => {
                  setValue('youtube_video_id', '', { shouldDirty: true, shouldValidate: true })
                  handleFieldChange()
                }}
                className="shrink-0 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Remove video
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {publishWarning ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {publishWarning}
        </p>
      ) : null}

      {saveError ? (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {saveError}
        </p>
      ) : null}

      {saveMessage ? (
        <p
          role="status"
          className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {saveMessage}
        </p>
      ) : null}

      {validationError ? (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {validationError}
        </p>
      ) : null}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Saving…' : (saveLabel ?? 'Save property')}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  )
}
