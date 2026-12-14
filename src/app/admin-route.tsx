import { lazy, Suspense } from 'react'

const AdminApp = lazy(() => import('@/features/admin/admin-app'))

export function AdminRoute() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center p-8 text-slate-500">
          Loading…
        </div>
      }
    >
      <AdminApp />
    </Suspense>
  )
}
