import { createBrowserRouter, Link } from 'react-router-dom'
import { AdminRoute } from '@/app/admin-route'
import { PublicListingPage } from '@/features/public/public-listing-page'
import { PublicLayout } from '@/features/public/public-layout'
import { PublicPropertyPage } from '@/features/public/public-property-page'
import { PrivacyNotice } from '@/features/public/privacy-page'

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <PublicLayout>
        <section className="max-w-2xl space-y-4 py-8">
          <h1 className="text-3xl font-semibold text-slate-900">Matea</h1>
          <p className="text-slate-600">
            Find properties for sale and rent across the Philippines.
          </p>
          <Link
            to="/properties"
            className="inline-flex rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            Browse properties
          </Link>
        </section>
      </PublicLayout>
    ),
  },
  {
    path: '/properties',
    element: <PublicListingPage />,
  },
  {
    path: '/properties/:slug',
    element: <PublicPropertyPage />,
  },
  {
    path: '/admin/*',
    element: <AdminRoute />,
  },
  {
    path: '/privacy',
    element: (
      <PublicLayout>
        <PrivacyNotice />
      </PublicLayout>
    ),
  },
])
