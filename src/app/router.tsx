import { createBrowserRouter } from 'react-router-dom'
import { AdminRoute } from '@/app/admin-route'
import { PublicHomePage } from '@/features/public/public-home-page'
import { PublicListingPage } from '@/features/public/public-listing-page'
import { PublicLayout } from '@/features/public/public-layout'
import { PublicPropertyPage } from '@/features/public/public-property-page'
import { PrivacyNotice } from '@/features/public/privacy-page'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <PublicHomePage />,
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
