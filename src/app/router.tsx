import { createBrowserRouter } from 'react-router-dom'
import { AdminRoute } from '@/app/admin-route'

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <main className="mx-auto max-w-3xl p-8">
        <h1 className="text-2xl font-semibold">Matea</h1>
        <p className="text-slate-600">Property listings coming soon.</p>
      </main>
    ),
  },
  {
    path: '/admin/*',
    element: <AdminRoute />,
  },
])
