import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './auth-context'
import { useCurrentAgent } from './use-current-agent'

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center p-8 text-slate-500">Loading…</div>
  )
}

function NoAccessScreen() {
  const { signOut } = useAuth()

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold text-slate-900">No access</h1>
      <p className="max-w-md text-slate-600">
        This account does not have an active agent profile. Contact the site administrator if you
        think this is a mistake.
      </p>
      <button
        type="button"
        onClick={() => void signOut()}
        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
      >
        Sign out
      </button>
    </main>
  )
}

function ErrorScreen({ refetch }: { refetch: () => void }) {
  const { signOut } = useAuth()

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold text-slate-900">Couldn't load your account</h1>
      <p className="max-w-md text-slate-600">
        Check your connection and try again.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Retry
        </button>
        <button
          type="button"
          onClick={() => void signOut()}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Sign out
        </button>
      </div>
    </main>
  )
}

// Cosmetic UX only. The database RLS policies are the real access control.
export function RequireAdmin() {
  const { session, loading } = useAuth()
  const {
    data: agent,
    isPending,
    isError,
    refetch,
  } = useCurrentAgent()
  const location = useLocation()

  if (loading) return <LoadingScreen />

  if (!session) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/admin/login?next=${next}`} replace />
  }

  if (isPending) return <LoadingScreen />

  if (isError) return <ErrorScreen refetch={refetch} />

  if (!agent || !agent.is_active) return <NoAccessScreen />

  return <Outlet />
}