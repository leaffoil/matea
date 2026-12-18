import { Link } from 'react-router-dom'

export function PropertyNotFound() {
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold text-slate-900">Property not found</h1>
      <p className="text-slate-700">This listing does not exist or you do not have access to it.</p>
      <Link
        to="/admin/properties"
        className="inline-block rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
      >
        Back to properties
      </Link>
    </div>
  )
}
