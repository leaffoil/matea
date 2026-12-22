import { useState } from 'react'
import { useCurrentAgent } from '@/features/auth/use-current-agent'
import type { Database } from '@/types/database'
import {
  useDeleteImage,
  useImages,
  useReorderImages,
  useUpdateAltText,
  useUploadImage,
} from './api'
import { useSignedImageUrl } from './use-signed-image'

type ImageRow = Database['public']['Tables']['property_images']['Row']

type UploadItem = {
  status: 'waiting' | 'processing' | 'done' | 'error'
  message?: string
}

type PhotoCardProps = {
  image: ImageRow
  index: number
  total: number
  reorderPending: boolean
  deletePending: boolean
  altPending: boolean
  confirmingDelete: boolean
  onMove: (index: number, delta: number) => void
  onMakeCover: (index: number) => void
  onAskDelete: (id: string | null) => void
  onConfirmDelete: (image: ImageRow) => void
  onSaveAlt: (id: string, altText: string) => Promise<void>
}

function PhotoCard({
  image,
  index,
  total,
  reorderPending,
  deletePending,
  altPending,
  confirmingDelete,
  onMove,
  onMakeCover,
  onAskDelete,
  onConfirmDelete,
  onSaveAlt,
}: PhotoCardProps) {
  const [altText, setAltText] = useState(image.alt_text ?? '')
  const savedAlt = image.alt_text ?? ''
  const altChanged = altText.trim() !== savedAlt
  const imageUrl = useSignedImageUrl(image.storage_path, 'owner')

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-md bg-slate-100">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={image.alt_text ?? 'Property photo'}
              loading="lazy"
              width={160}
              height={120}
              className="h-24 w-32 object-cover"
            />
          ) : (
            <div className="h-24 w-32 animate-pulse bg-slate-200" aria-hidden="true" />
          )}
          {index === 0 ? (
            <span className="absolute left-1 top-1 rounded bg-slate-900 px-1.5 py-0.5 text-xs font-medium text-white">
              Cover
            </span>
          ) : null}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onMove(index, -1)}
              disabled={index === 0 || reorderPending}
              className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Move earlier
            </button>
            <button
              type="button"
              onClick={() => onMove(index, 1)}
              disabled={index === total - 1 || reorderPending}
              className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Move later
            </button>
            <button
              type="button"
              onClick={() => onMakeCover(index)}
              disabled={index === 0 || reorderPending}
              className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Make cover
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`alt-${image.id}`} className="text-xs font-medium text-slate-700">
              Alt text
            </label>
            <input
              id={`alt-${image.id}`}
              type="text"
              value={altText}
              maxLength={200}
              onChange={(event) => setAltText(event.target.value)}
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-900 shadow-sm focus:border-slate-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void onSaveAlt(image.id, altText).catch(() => undefined)}
              disabled={!altChanged || altPending}
              className="rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Save alt
            </button>
          </div>

          {confirmingDelete ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-700">Delete this photo?</span>
              <button
                type="button"
                onClick={() => onConfirmDelete(image)}
                disabled={deletePending}
                className="rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Yes, delete
              </button>
              <button
                type="button"
                onClick={() => onAskDelete(null)}
                disabled={deletePending}
                className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAskDelete(image.id)}
              disabled={deletePending}
              className="rounded-md border border-red-300 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </li>
  )
}

export function PhotosSection({ propertyId }: { propertyId: string }) {
  const { data: agent } = useCurrentAgent()
  const imagesQuery = useImages(propertyId)
  const uploadImage = useUploadImage(propertyId, agent?.id)
  const deleteImage = useDeleteImage(propertyId)
  const reorderImages = useReorderImages(propertyId)
  const updateAltText = useUpdateAltText(propertyId)

  const [uploading, setUploading] = useState(false)
  const [uploadItems, setUploadItems] = useState<UploadItem[]>([])
  const [uploadNotice, setUploadNotice] = useState<string | null>(null)
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null)

  if (imagesQuery.isPending) {
    return <p className="text-sm text-slate-500">Loading photos…</p>
  }

  if (imagesQuery.isError) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-slate-700">
          Couldn't load photos. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => void imagesQuery.refetch()}
          className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
        >
          Retry
        </button>
      </div>
    )
  }

  const images = imagesQuery.data
  const atLimit = images.length >= 20
  const reorderPending = reorderImages.isPending
  const imageError =
    reorderImages.error instanceof Error
      ? reorderImages.error.message
      : deleteImage.error instanceof Error
        ? deleteImage.error.message
        : updateAltText.error instanceof Error
          ? updateAltText.error.message
          : null

  async function handleFiles(selected: FileList | null) {
    if (!selected || selected.length === 0) return

    const remaining = Math.max(0, 20 - images.length)
    const files = Array.from(selected).slice(0, remaining)
    if (files.length < selected.length) {
      setUploadNotice('A listing can have at most 20 photos.')
    } else {
      setUploadNotice(null)
    }
    if (files.length === 0) return

    setUploading(true)
    setUploadItems(files.map(() => ({ status: 'waiting' })))

    for (let index = 0; index < files.length; index += 1) {
      setUploadItems((items) =>
        items.map((item, itemIndex) =>
          itemIndex === index ? { status: 'processing' } : item,
        ),
      )
      try {
        await uploadImage.mutateAsync(files[index])
        setUploadItems((items) =>
          items.map((item, itemIndex) =>
            itemIndex === index ? { status: 'done' } : item,
          ),
        )
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Couldn't upload photo. Check your connection and try again."
        setUploadItems((items) =>
          items.map((item, itemIndex) =>
            itemIndex === index ? { status: 'error', message } : item,
          ),
        )
      }
    }

    setUploading(false)
  }

  function moveImage(index: number, delta: number) {
    const target = index + delta
    if (target < 0 || target >= images.length) return
    const next = images.map((image) => image.id)
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    reorderImages.mutate(next)
  }

  function makeCover(index: number) {
    if (index === 0) return
    const next = images.map((image) => image.id)
    const [moved] = next.splice(index, 1)
    reorderImages.mutate([moved, ...next])
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Photos</h2>
        <span className="text-sm text-slate-600">{images.length} of 20 photos</span>
      </div>

      <div className="space-y-2">
        <p className="text-sm text-slate-700">
          Before uploading, check each photo for house numbers, street signs, documents, and other
          identifying details. Photos are resized and stripped of location data automatically.
        </p>
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={atLimit || uploading}
          onChange={(event) => {
            const selected = event.target.files
            void handleFiles(selected)
            event.target.value = ''
          }}
          aria-label="Upload photos"
          className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        />
        {atLimit ? (
          <p className="text-sm text-slate-600">This listing already has 20 photos.</p>
        ) : null}
        {uploadNotice ? <p className="text-sm text-red-600">{uploadNotice}</p> : null}
        {uploadItems.length > 0 ? (
          <ul className="space-y-1 text-sm">
            {uploadItems.map((item, index) => (
              <li key={index} className={item.status === 'error' ? 'text-red-600' : 'text-slate-600'}>
                Photo {index + 1}:{' '}
                {item.status === 'waiting'
                  ? 'Waiting'
                  : item.status === 'processing'
                    ? 'Processing…'
                    : item.status === 'done'
                      ? 'Uploaded'
                      : item.message}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {imageError ? <p className="text-sm text-red-600">{imageError}</p> : null}

      {images.length === 0 ? (
        <p className="text-sm text-slate-600">No photos yet.</p>
      ) : (
        <ul className="space-y-3">
          {images.map((image, index) => (
            <PhotoCard
              key={image.id}
              image={image}
              index={index}
              total={images.length}
              reorderPending={reorderPending}
              deletePending={deleteImage.isPending}
              altPending={updateAltText.isPending}
              confirmingDelete={confirmingDeleteId === image.id}
              onMove={moveImage}
              onMakeCover={makeCover}
              onAskDelete={setConfirmingDeleteId}
              onConfirmDelete={(target) => {
                deleteImage.mutate(
                  { id: target.id, storage_path: target.storage_path },
                  {
                    onSuccess: () => setConfirmingDeleteId(null),
                  },
                )
              }}
              onSaveAlt={async (id, altText) => {
                await updateAltText.mutateAsync({ id, altText })
              }}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
