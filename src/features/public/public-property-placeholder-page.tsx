import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { PublicLayout } from './public-layout'

export function PublicPropertyPlaceholderPage() {
  useEffect(() => {
    document.title = 'Listing details | Matea'
  }, [])

  return (
    <PublicLayout>
      <section className="mx-auto max-w-2xl space-y-4 py-8">
        <h1 className="text-2xl font-semibold text-slate-900">Listing details coming soon</h1>
        <p className="text-slate-600">We're working on the full property details page.</p>
        <Link
          to="/properties"
          className="inline-flex rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
        >
          Back to properties
        </Link>
      </section>
    </PublicLayout>
  )
}
