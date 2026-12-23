import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  useDeleteProperty,
  usePropertyInquiryCount,
  useRemovePropertyPhotos,
  type PropertyDetail,
} from '@/features/properties/api'
import {
  DELETE_ERROR,
  INQUIRY_COUNT_ERROR,
} from '@/features/properties/errors'

type DeletableProperty = Pick<PropertyDetail, 'id' | 'title' | 'status' | 'agent_id'>

const focusClass =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'
const dangerButton = `rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 ${focusClass}`
const secondaryButton = `rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 ${focusClass}`

function inquirySummary(count: number): string {
  if (count === 0) {
    return '0 inquiries are linked to this listing, so no inquiry will lose its listing link.'
  }
  if (count === 1) {
    return '1 inquiry is linked to this listing and will lose its listing link.'
  }
  return `${count} inquiries are linked to this listing and will lose their listing link.`
}

export function DeleteListingAction({ property }: { property: DeletableProperty }) {
  const navigate = useNavigate()
  const deletable = property.status === 'draft' || property.status === 'archived'
  const inquiryCount = usePropertyInquiryCount(deletable ? property.id : undefined)
  const deleteProperty = useDeleteProperty()
  const removePhotos = useRemovePropertyPhotos()

  const [confirming, setConfirming] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [retryError, setRetryError] = useState<string | null>(null)
  const [cleanupFailure, setCleanupFailure] = useState<{
    agentId: string
    listingId: string
    remainingPaths: string[]
  } | null>(null)

  const countReady =
    !inquiryCount.isPending && !inquiryCount.isError && inquiryCount.data !== undefined

  async function handleDelete() {
    setDeleteError(null)
    try {
      const result = await deleteProperty.mutateAsync({
        id: property.id,
        agentId: property.agent_id,
        status: property.status,
      })
      if (result.status === 'deleted') {
        navigate('/admin/properties')
        return
      }
      setConfirming(false)
      setCleanupFailure({
        agentId: property.agent_id,
        listingId: result.listingId,
        remainingPaths: result.remainingPaths,
      })
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : DELETE_ERROR)
    }
  }

  async function handleRetryCleanup() {
    if (!cleanupFailure) return
    setRetryError(null)
    try {
      const remainingPaths = await removePhotos.mutateAsync({
        agentId: cleanupFailure.agentId,
        propertyId: cleanupFailure.listingId,
        paths: cleanupFailure.remainingPaths,
      })
      if (remainingPaths.length === 0) {
        navigate('/admin/properties')
        return
      }
      setCleanupFailure({ ...cleanupFailure, remainingPaths })
    } catch {
      setRetryError("Couldn't retry photo cleanup. Check your connection and try again.")
    }
  }

  return (
    <section
      aria-labelledby="delete-listing-heading"
      className="space-y-3 rounded-lg border border-red-200 bg-white p-4"
    >
      <h2 id="delete-listing-heading" className="text-lg font-semibold text-slate-900">
        Delete listing
      </h2>

      {!deletable ? (
        <p className="text-sm text-slate-600">Archive this listing before deleting it.</p>
      ) : cleanupFailure ? (
        <div role="alert" className="space-y-3 text-sm text-red-800">
          <p>
            The listing was deleted, but some photos couldn't be removed from Storage. Remove the
            remaining files manually or retry.
          </p>
          <p>
            Listing ID: <code className="break-all font-mono">{cleanupFailure.listingId}</code>
          </p>
          <div>
            <p className="font-medium">Remaining file paths:</p>
            <ul className="mt-1 list-inside list-disc space-y-1">
              {cleanupFailure.remainingPaths.map((path) => (
                <li key={path} className="break-all font-mono">
                  {path}
                </li>
              ))}
            </ul>
          </div>
          {retryError ? <p>{retryError}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={removePhotos.isPending}
              onClick={() => void handleRetryCleanup()}
              className={secondaryButton}
            >
              {removePhotos.isPending ? 'Retrying…' : 'Retry cleanup'}
            </button>
          </div>
        </div>
      ) : confirming ? (
        <div className="space-y-3">
          <p className="font-medium text-slate-900">
            Delete “{property.title}”? This cannot be undone.
          </p>
          {inquiryCount.isPending ? (
            <p className="text-sm text-slate-600">Counting linked inquiries…</p>
          ) : inquiryCount.isError ? (
            <div role="alert" className="space-y-2 text-sm text-red-700">
              <p>{INQUIRY_COUNT_ERROR}</p>
              <button
                type="button"
                onClick={() => void inquiryCount.refetch()}
                className={secondaryButton}
              >
                Retry count
              </button>
            </div>
          ) : (
            <p className="text-sm text-slate-600">{inquirySummary(inquiryCount.data ?? 0)}</p>
          )}
          {deleteError ? (
            <p role="alert" className="text-sm text-red-700">
              {deleteError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={deleteProperty.isPending || !countReady}
              onClick={() => void handleDelete()}
              className={dangerButton}
            >
              {deleteProperty.isPending ? 'Deleting…' : 'Yes, delete listing'}
            </button>
            <button
              type="button"
              disabled={deleteProperty.isPending}
              onClick={() => {
                setConfirming(false)
                setDeleteError(null)
              }}
              className={secondaryButton}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={`rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 ${focusClass}`}
        >
          Delete listing
        </button>
      )}
    </section>
  )
}
