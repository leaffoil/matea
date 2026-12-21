import { Navigate, Route, Routes } from 'react-router-dom'
import { LoginPage } from '@/features/auth/login-page'
import { RequireAdmin } from '@/features/auth/require-admin'
import { InquiriesPage } from '@/features/inquiries/inquiries-page'
import { AdminLayout } from './admin-layout'
import { CreatePropertyPage } from './create-property-page'
import { DashboardPage } from './dashboard-page'
import { EditPropertyPage } from './edit-property-page'
import { PropertiesPage } from './properties-page'
import { PropertyPreviewPage } from './property-preview-page'

export default function AdminApp() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="properties/:id/preview" element={<PropertyPreviewPage />} />
      <Route element={<RequireAdmin />}>
        <Route element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="properties" element={<PropertiesPage />} />
          <Route path="properties/new" element={<CreatePropertyPage />} />
          <Route path="properties/:id/edit" element={<EditPropertyPage />} />
          <Route path="inquiries" element={<InquiriesPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  )
}
