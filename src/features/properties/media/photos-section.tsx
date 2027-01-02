import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from 'react'
import { useCurrentAgent } from '@/features/auth/use-current-agent'
import type { Database } from '@/types/database'
import {
  useDeleteImage,
  useImages,
  useReorderImages,
  useUpdateAltText,
  useUploadImage,
} from './api'
import { readImageDimensions } from './process-image'
import { useSignedImageUrl } from './use-signed-image'

type ImageRow = Database['public']['Tables']['property_images']['Row']

type UploadItem = {
  status: 'waiting' | 'processing' | 'done' | 'error'
  message?: string
}

type LowResolutionPhoto = {
  name: string
  width: number
  height: number
}

type PendingUploadWarning = {
  files: File[]
  fromPaste: boolean
  lowResolution: LowResolutionPhoto[]
}

const MAX_PHOTOS = 20
const MIN_RECOMMENDED_EDGE = 1000
const NOTICE_PASTE_LINK = 'Copy the image itself, not its link.'
const NOTICE_DROP_LINK = "Couldn't get the image. Use Copy image and press Ctrl+V instead."
const NOTICE_UPLOADING = 'Please wait for the current upload to finish.'

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

function filesFromTransfer(data: DataTransfer): File[] {
  const files: File[] = []
  if (data.items && data.items.length > 0) {
    for (const item of Array.from(data.items)) {
      if (item.kind !== 'file') continue
      const file = item.getAsFile()
      if (file) files.push(file)
    }
  }
  if (files.length > 0) return files
  return data.files ? Array.from(data.files) : []
}

function isFileDrag(data: DataTransfer | null): boolean {
  if (!data) return false
  if ((data.files?.length ?? 0) > 0) return true
  return Array.from(data.types ?? []).includes('Files')
}

function hasLinkOrHtml(data: DataTransfer): boolean {
  const types = Array.from(data.types ?? [])
  if (types.includes('text/html') || types.includes('text/uri-list')) return true
  const text = typeof data.getData === 'function' ? data.getData('text/plain') : ''
  return /^https?:\/\//i.test(text.trim())
}

function hasPhotoDrag(data: DataTransfer | null): boolean {
  if (isFileDrag(data)) return true
  if (!data) return false
  const types = Array.from(data.types ?? [])
  return types.includes('text/html') || types.includes('text/uri-list')
}

function renamePastedFile(file: File): File {
  const extension =
    file.type === 'image/jpeg'
      ? 'jpg'
      : file.type === 'image/png'
        ? 'png'
        : file.type === 'image/webp'
          ? 'webp'
          : 'img'
  const name = `pasted-${crypto.randomUUID()}.${extension}`
  return new File([file], name, { type: file.type, lastModified: file.lastModified })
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
  const [pendingWarning, setPendingWarning] = useState<PendingUploadWarning | null>(null)
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)

  const uploadingRef = useRef(false)
  const dragDepthRef = useRef(0)
  const handleFilesRef = useRef<
    (files: File[], options?: { fromPaste?: boolean }) => Promise<void>
  >(async () => {})

  const images = imagesQuery.data ?? []

  async function runUpload(files: File[]) {
    uploadingRef.current = true
    setUploading(true)
    setUploadItems(files.map(() => ({ status: 'waiting' })))

    try {
      for (let index = 0; index < files.length; index += 1) {
        setUploadItems((items) =>
          items.map((item, itemIndex) => (itemIndex === index ? { status: 'processing' } : item)),
        )
        try {
          await uploadImage.mutateAsync(files[index])
          setUploadItems((items) =>
            items.map((item, itemIndex) => (itemIndex === index ? { status: 'done' } : item)),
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
    } finally {
      uploadingRef.current = false
      setUploading(false)
    }
  }

  async function handleFiles(selected: File[], options: { fromPaste?: boolean } = {}) {
    if (selected.length === 0) return
    if (uploadingRef.current) {
      setUploadNotice(NOTICE_UPLOADING)
      return
    }

    setPendingWarning(null)
    const remaining = Math.max(0, MAX_PHOTOS - images.length)
    const files = selected.slice(0, remaining)
    if (files.length < selected.length) {
      setUploadNotice('A listing can have at most 20 photos.')
    } else {
      setUploadNotice(null)
    }
    if (files.length === 0) return

    uploadingRef.current = true
    const lowResolution = (
      await Promise.all(
        files.map(async (file) => {
          const dimensions = await readImageDimensions(file)
          if (
            !dimensions ||
            Math.max(dimensions.width, dimensions.height) >= MIN_RECOMMENDED_EDGE
          ) {
            return null
          }
          return {
            name: file.name || 'Pasted image',
            width: dimensions.width,
            height: dimensions.height,
          }
        }),
      )
    ).filter((photo): photo is LowResolutionPhoto => photo !== null)
    uploadingRef.current = false

    if (lowResolution.length > 0) {
      setPendingWarning({
        files,
        fromPaste: Boolean(options.fromPaste),
        lowResolution,
      })
      return
    }

    await runUpload(options.fromPaste ? files.map(renamePastedFile) : files)
  }

  function uploadLowResolutionAnyway() {
    const pending = pendingWarning
    if (!pending) return
    setPendingWarning(null)
    const files = pending.fromPaste ? pending.files.map(renamePastedFile) : pending.files
    void runUpload(files)
  }

  useEffect(() => {
    handleFilesRef.current = handleFiles
  })

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const data = event.clipboardData
      if (!data) return
      const files = filesFromTransfer(data)
      if (files.length > 0) {
        event.preventDefault()
        void handleFilesRef.current(files, { fromPaste: true })
        return
      }
      if (isEditableTarget(event.target)) return
      if (hasLinkOrHtml(data)) {
        event.preventDefault()
        setUploadNotice(NOTICE_PASTE_LINK)
      }
    }

    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [])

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

  const atLimit = images.length >= MAX_PHOTOS
  const reorderPending = reorderImages.isPending
  const imageError =
    reorderImages.error instanceof Error
      ? reorderImages.error.message
      : deleteImage.error instanceof Error
        ? deleteImage.error.message
        : updateAltText.error instanceof Error
          ? updateAltText.error.message
          : null

  function handleDragEnter(event: ReactDragEvent<HTMLElement>) {
    const data = event.dataTransfer
    if (!hasPhotoDrag(data)) return
    if (isEditableTarget(event.target) && !isFileDrag(data)) return
    event.preventDefault()
    dragDepthRef.current += 1
    setDragActive(true)
  }

  function handleDragOver(event: ReactDragEvent<HTMLElement>) {
    const data = event.dataTransfer
    if (!hasPhotoDrag(data)) return
    if (isEditableTarget(event.target) && !isFileDrag(data)) return
    event.preventDefault()
    if (data) data.dropEffect = 'copy'
    setDragActive(true)
  }

  function handleDragLeave() {
    if (dragDepthRef.current === 0) return
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setDragActive(false)
  }

  function handleDrop(event: ReactDragEvent<HTMLElement>) {
    const data = event.dataTransfer
    const files = data ? filesFromTransfer(data) : []
    if (files.length > 0) {
      event.preventDefault()
      dragDepthRef.current = 0
      setDragActive(false)
      void handleFiles(files)
      return
    }
    if (isEditableTarget(event.target)) return
    if (!hasPhotoDrag(data)) return
    event.preventDefault()
    dragDepthRef.current = 0
    setDragActive(false)
    if (data && hasLinkOrHtml(data)) setUploadNotice(NOTICE_DROP_LINK)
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
    <section
      className={`space-y-4 rounded-lg ${
        dragActive ? 'bg-slate-50 p-3 ring-2 ring-slate-900 ring-offset-2' : ''
      }`}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Photos</h2>
        <span className="text-sm text-slate-600">{images.length} of 20 photos</span>
      </div>

      <div className="space-y-2">
        <p className="text-sm text-slate-700">
          Before uploading, check each photo for house numbers, street signs, documents, and other
          identifying details. Photos are resized and stripped of location data automatically.
        </p>
        <p className="text-sm text-slate-600">Drag photos here, or paste an image (Ctrl+V)</p>
        {dragActive ? (
          <p className="text-sm font-medium text-slate-900">Drop photos here to upload.</p>
        ) : null}
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={atLimit || uploading}
          onChange={(event) => {
            const selected = event.target.files
            void handleFiles(selected ? Array.from(selected) : [])
            event.target.value = ''
          }}
          aria-label="Upload photos"
          className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        />
        {atLimit ? (
          <p className="text-sm text-slate-600">This listing already has 20 photos.</p>
        ) : null}
        {uploadNotice ? <p className="text-sm text-red-600">{uploadNotice}</p> : null}
        {pendingWarning ? (
          <div
            role="alert"
            className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3"
          >
            <p className="text-sm font-medium text-amber-900">
              {pendingWarning.lowResolution.length === 1
                ? 'Low-resolution photo'
                : 'Low-resolution photos'}
            </p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-amber-900">
              {pendingWarning.lowResolution.map((photo) => (
                <li key={`${photo.name}-${photo.width}-${photo.height}`}>
                  {photo.name}: {photo.width} × {photo.height} px
                </li>
              ))}
            </ul>
            <p className="text-sm text-amber-900">
              The longest edge is under 1000 px, so the image may look blurry on the live site.
              Upload anyway?
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={uploadLowResolutionAnyway}
                className="rounded-md bg-amber-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-800"
              >
                Upload anyway
              </button>
              <button
                type="button"
                onClick={() => setPendingWarning(null)}
                className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-100"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}
        {uploadItems.length > 0 ? (
          <ul className="space-y-1 text-sm">
            {uploadItems.map((item, index) => (
              <li
                key={index}
                className={item.status === 'error' ? 'text-red-600' : 'text-slate-600'}
              >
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
