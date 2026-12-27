import { useNavigate } from 'react-router-dom'
import { useCurrentAgent } from '@/features/auth/use-current-agent'
import { useCreateProperty } from '@/features/properties/api'
import { SAVE_ERROR_MESSAGE, VIDEO_SAVE_ERROR_MESSAGE } from '@/features/properties/errors'
import { SharedForm } from '@/features/properties/shared-form'

export function CreatePropertyPage() {
  const navigate = useNavigate()
  const { data: agent, isPending, isError, refetch } = useCurrentAgent()
  const createProperty = useCreateProperty(agent?.id)

  if (isPending) return <p className="text-slate-500">Loading your account…</p>

  if (isError) {
    return (
      <div className="space-y-3">
        <p className="text-slate-700">
          Couldn't load your account. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Retry
        </button>
      </div>
    )
  }

  if (!agent) {
    return <p className="text-slate-700">This account does not have an active agent profile.</p>
  }

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Add property</h1>
      <SharedForm
        saveLabel="Save property"
        onSave={async (values) => {
          const created = await createProperty.mutateAsync(values)
          if (!created) throw new Error(SAVE_ERROR_MESSAGE)
          return created
        }}
        onSaved={(saved, videoId) =>
          navigate(`/admin/properties/${saved.id}/edit?new=1`, {
            state: { videoSaved: videoId !== null },
          })
        }
        onSaveMismatch={(saved) =>
          navigate(`/admin/properties/${saved.id}/edit?new=1`, {
            state: { videoError: VIDEO_SAVE_ERROR_MESSAGE },
          })
        }
        onCancel={() => navigate('/admin/properties')}
      />
    </section>
  )
}
